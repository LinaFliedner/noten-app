// Automatische Tests des Korrekturtrackers (nur erfundene Daten).
// Starten:  node werkzeuge/tests/korrektur-test.mjs
globalThis.self = globalThis; // die App-Dateien erwarten „self“ (Browser)
const korr = await import("../../js/speicher/korrekturen.js");
const n = await import("../../js/speicher/noten.js");
const f = await import("../../js/speicher/format.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// ---------- Notenschlüssel ----------
const sek1 = { schluessel: korr.SCHLUESSEL_SEK1, tendenzen: false };
gleich("Sek I ohne Tendenzen: 87 % → 1, 86,9 % → 2, 45 % → 4, 17 % → 6", [87, 86.9, 45, 17].map((p) => korr.noteAusProzent(sek1, false, p)), ["1", "2", "4", "6"]);
const sek1t = { schluessel: korr.SCHLUESSEL_SEK1, tendenzen: true };
// Note 2: 73–87 % → Drittel 4,67: 73–77,67 „2−“, 77,67–82,33 „2“, ab 82,33 „2+“
gleich("Sek I mit Tendenzen: 74 → 2−, 80 → 2, 85 → 2+, 99 → 1+, 10 → 6", [74, 80, 85, 99, 10].map((p) => korr.noteAusProzent(sek1t, false, p)), ["2−", "2", "2+", "1+", "6"]);
const sek2 = { schluessel: korr.SCHLUESSEL_SEK2 };
gleich("Sek II: 95 → 15, 87,5 → 13, 39 → 4, 38,9 → 3, 19,9 → 0", [95, 87.5, 39, 38.9, 19.9].map((p) => korr.noteAusProzent(sek2, true, p)), [15, 13, 4, 3, 0]);

// ---------- Erfundene Kurse ----------
function datenstand() {
  const z = f.neuerZustand(new Date("2026-09-01T08:00:00Z"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [{ id: "f", name: "Weihnachten", von: "2026-12-21", bis: "2027-01-05" }], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [
    { id: "k1", schuljahr: "sj", name: "8A", jahrgang: "8", kursart: "Hauptfach", noten: { schriftlich: 50, jahr: "hj2", bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }] } },
    { id: "k2", schuljahr: "sj", name: "Q1 LK", jahrgang: "Q1", kursart: "Leistungskurs", noten: { schriftlich: 50, jahr: "hj2", bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }] } },
  ];
  z.personen = ["a", "b", "c", "d", "e"].map((id) => ({ id, vorname: id.toUpperCase(), nachname: id, klassen: {} }));
  const zu = (kurs, person, belegung = null) => ({ id: kurs + person, kurs, person, belegung, seit: "2026-08-01", bis: null });
  z.zugehoerigkeiten = [zu("k1", "a"), zu("k1", "b"), zu("k1", "c"), zu("k2", "a", "LK1"), zu("k2", "b", "Schriftlich"), zu("k2", "c", "Mündlich"), zu("k2", "d", null), zu("k2", "e", "AB3")];
  z.leistungen = [
    { id: "ka", kurs: "k1", bereich: "schriftlich", titel: "KA 1", datum: "2026-11-20", gewicht: 1, eintraege: { a: { note: "2" } } },
    { id: "kl", kurs: "k2", bereich: "schriftlich", titel: "Klausur", datum: "2026-12-03", gewicht: 1, eintraege: {} },
  ];
  return z;
}
let z = datenstand();
const ka = () => z.leistungen.find((l) => l.id === "ka");
const kl = () => z.leistungen.find((l) => l.id === "kl");
ka().korrektur = korr.neueKorrektur(z, z.kurse[0], { rueckgabe: "2026-12-18" });
kl().korrektur = korr.neueKorrektur(z, z.kurse[1], { aufgabenAn: true });

// ---------- Personenauswahl ----------
gleich("Sek I: alle Kursmitglieder", korr.teilnehmer(z, ka()).liste.map((p) => p.id), ["a", "b", "c"]);
const t2 = korr.teilnehmer(z, kl());
gleich("Sek II: nur LK1/LK2/AB3/AB4/Schriftlich", t2.liste.map((p) => p.id), ["a", "b", "e"]);
gleich("Sek II: „Mündlich“ nicht dabei, fehlende Belegung gesondert", [t2.muendlich.map((p) => p.id), t2.belegungFehlt.map((p) => p.id)], [["c"], ["d"]]);
gleich("Schnelleingabe nutzt dieselbe Auswahl", n.schriftlichTeilnehmer(z, "k2").mit.map((p) => p.id), ["a", "b", "e"]);
kl().korrektur.ausgenommen = ["b"];
gleich("Herausgenommen zählt nicht", [korr.teilnehmer(z, kl()).liste.map((p) => p.id), korr.fortschritt(z, kl()).gesamt], [["a", "e"], 2]);
kl().korrektur.ausgenommen = [];
gleich("Wieder aufgenommen", korr.fortschritt(z, kl()).gesamt, 3);

// ---------- Stände (abgelesen, nicht doppelt gespeichert) ----------
gleich("Vorhandene Note → korrigiert, sonst offen", ["a", "b", "c"].map((p) => korr.stand(ka().eintraege[p])), ["korrigiert", "offen", "offen"]);
n.eintragSetzen(ka(), "b", { korrektur: { angefangen: true } });
gleich("Kreis antippen → angefangen", korr.stand(ka().eintraege.b), "angefangen");
korr.noteSetzen(ka(), "b", "3+");
gleich("Note eintragen → korrigiert, Note steht in der Leistung", [korr.stand(ka().eintraege.b), ka().eintraege.b.note], ["korrigiert", "3+"]);
n.eintragSetzen(ka(), "b", { note: null });
gleich("Note entfernen → angefangen", korr.stand(ka().eintraege.b), "angefangen");
n.eintragSetzen(ka(), "c", { nachschreiben: true });
gleich("fehlt – nachschreiben", korr.stand(ka().eintraege.c), "nachschreiben");
korr.noteSetzen(ka(), "c", "4");
gleich("Nachgeschrieben: korrigiert + Vermerk, „nachschreiben“ endet", [korr.stand(ka().eintraege.c), !!ka().eintraege.c.korrektur.nachgeschrieben, !!ka().eintraege.c.nachschreiben], ["korrigiert", true, false]);
n.eintragSetzen(ka(), "b", { nb: true, note: null, nachschreiben: null });
gleich("NB", korr.stand(ka().eintraege.b), "nb");
const fo = korr.fortschritt(z, ka());
gleich("Fortschritt", [fo.korrigiert, fo.nb, fo.offen, fo.fertig, fo.nachgeschrieben], [2, 1, 0, true, 1]);
// Notenberechnung liest dieselbe Note (keine Kopie)
gleich("Notenspiegel nutzt die Noten der Leistung", n.notenspiegel(z, ka()).anzahl, 2);

// ---------- Aufgabenpunkte ----------
const K = kl().korrektur;
K.aufgaben = [{ id: "1a", name: "1a", max: 4 }, { id: "1b", name: "1b", max: 6 }, { id: "2", name: "2", max: 10 }];
gleich("Summe der möglichen Punkte", korr.maxPunkte(K), 20);
korr.punkteSetzen(kl(), "a", "1a", 3.5, true);
gleich("Teilweise ausgefüllt → angefangen, noch keine Note", [korr.stand(kl().eintraege.a), kl().eintraege.a.note === undefined], ["angefangen", true]);
korr.punkteSetzen(kl(), "a", "1b", 5, true);
korr.punkteSetzen(kl(), "a", "2", 9, true);
gleich("Alle ausgefüllt (17,5/20 = 87,5 %) → 13 P. in die Leistung", [kl().eintraege.a.note, korr.stand(kl().eintraege.a)], [13, "korrigiert"]);
for (const [a, w] of [["1a", 2], ["1b", 3], ["2", 6]]) korr.punkteSetzen(kl(), "e", a, w, true);
gleich("55 % → 7 P.", kl().eintraege.e.note, 7);
korr.noteSetzen(kl(), "e", 8);
gleich("Überschreiben: Note 8, berechnet bleibt 7", [kl().eintraege.e.note, kl().eintraege.e.korrektur.berechnet, kl().eintraege.e.korrektur.ueberschrieben], [8, 7, true]);
// Schlüssel ändern: 13 P. erst ab 88 % (= RUNDEN(17,6) = 18 P.) → a (17,5) wird 12; 7 P. erst ab 58 % (= 12 P.) → e (11) wird 6
// (neue Korrekturen nutzen den Schulschlüssel: Punktgrenzen kaufmännisch gerundet)
const neuK = { ...K, schluessel: K.schluessel.map((s) => (s.note === 13 ? { ...s, ab: 88 } : s.note === 7 ? { ...s, ab: 58 } : s)) };
gleich("Rückfrage zählt nur Betroffene ohne Überschreibung", korr.neuberechnungBetrifft(kl(), true, neuK), 1);
kl().korrektur = neuK;
korr.neuBerechnen(kl(), true);
gleich("Neu berechnet; Überschriebene unverändert", [kl().eintraege.a.note, kl().eintraege.e.note, kl().eintraege.e.korrektur.berechnet], [12, 8, 6]);
korr.ueberschreibungEntfernen(kl(), "e");
gleich("Überschreibung entfernen → berechnete Note gilt", kl().eintraege.e.note, 6);
korr.punkteSetzen(kl(), "a", "2", null, true);
gleich("Punkte gelöscht → Note entfernt, angefangen", [kl().eintraege.a.note === undefined, korr.stand(kl().eintraege.a)], [true, "angefangen"]);

// ---------- Termine ----------
const t = korr.termin(z, kl(), "2026-12-07");
gleich("Ohne Rückgabetermin → kein Termin", t, null);
kl().korrektur.rueckgabe = "2026-12-23";
const t3 = korr.termin(z, kl(), "2026-12-07");
// 07.12.–22.12.: 16 Tage, davon 21. und 22.12. Ferien → 14 Korrekturtage; offen: a (angefangen) + b (offen) = 2
gleich("Tempo: Ferien ausgelassen, Wochenenden zählen", [t3.nochTage, t3.korrekturTage, t3.offen, t3.proTag], [16, 14, 2, 1]);
gleich("Überfällig, wenn Termin vorbei und noch offen", korr.termin(z, kl(), "2026-12-24").ueberfaellig, true);
kl().korrektur.abgeschlossen = true;
gleich("Abgeschlossen → nicht überfällig, nicht mehr offen", [korr.termin(z, kl(), "2026-12-24").ueberfaellig, korr.offeneKorrekturen(z, "sj").map((l) => l.id)], [false, ["ka"]]);
kl().korrektur.abgeschlossen = "nachschreiben";
gleich("„nachschreiben offen“ bleibt in der Übersicht", korr.offeneKorrekturen(z, "sj").map((l) => l.id).includes("kl"), true);
kl().korrektur.abgeschlossen = false;

// ---------- Drittel-Hinweis und Nachschreiber ----------
const z3 = datenstand();
z3.leistungen[0].eintraege = { a: { note: "5" }, b: { note: "2" }, c: { note: "6" } };
gleich("Sek I: 2 von 3 unter ausreichend → Hinweis", korr.drittelUnterAusreichend(z3, z3.leistungen[0]), true);
z3.leistungen[0].eintraege = { a: { note: "4−" }, b: { note: "2" }, c: { note: "5+" } };
gleich("Sek I: genau ein Drittel → kein Hinweis", korr.drittelUnterAusreichend(z3, z3.leistungen[0]), false);
z3.leistungen[1].eintraege = { a: { note: 4 }, b: { note: 10 }, e: { note: 3 } };
gleich("Sek II: unter 5 Punkten zählt", korr.drittelUnterAusreichend(z3, z3.leistungen[1]), true);
z3.leistungen[0].eintraege = { a: { nachschreiben: true } };
gleich("Nachschreiber-Übersicht", korr.nachschreiber(z3, "sj").map((x) => `${x.kurs.name}:${x.person.id}`), ["8A:a"]);

// ---------- Datenformat ----------
const v6 = { formatVersion: 6, einstellungen: {}, kurse: [], unterricht: {}, leistungen: [{ id: "x", kurs: "k", bereich: "schriftlich", titel: "T", datum: "2026-09-01", gewicht: 1, eintraege: { a: { note: "2" } } }] };
const v8 = f.aufAktuellenStand(structuredClone(v6));
gleich("Sicherung aus Version 6 → aktuell, Leistungen unverändert", [v8.formatVersion === f.FORMAT_VERSION, v8.leistungen[0].eintraege.a, v8.leistungen[0].korrektur === undefined], [true, { note: "2" }, true]);
gleich("Leere Vorlagen für den Notenschlüssel", v8.einstellungen.korrektur, { vorlageSekI: null, vorlageSekII: null });
gleich("Sicherungsvorschau zählt Korrekturen", f.zusammenfassung(z).find(([k]) => k === "Korrekturen")[1], "2");
z.einstellungen.korrektur.vorlageSekI = { schluessel: [{ note: 1, ab: 90 }, { note: 6, ab: 0 }], tendenzen: true };
gleich("Eigene Vorlage für neue Korrekturen", [korr.neueKorrektur(z, z.kurse[0]).schluessel[0].ab, korr.neueKorrektur(z, z.kurse[0]).tendenzen], [90, true]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
