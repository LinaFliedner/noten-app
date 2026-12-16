// Automatische Tests: Listen (Auftrag 14) – EVA-Berechnung, Notenberechnung, Umwandlung, Datenformat.
// Nur erfundene Daten. Starten:  node werkzeuge/tests/listen-test.mjs
globalThis.self = globalThis;
const li = await import("../../js/speicher/listen.js");
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const n = await import("../../js/speicher/noten.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = typeof soll === "number" ? Math.abs(ist - soll) < 0.005 : JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

function stand(jahrgang = "8") {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-06-25", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "8A Englisch", jahrgang, kursart: "Hauptfach", farbe: "course-06", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "eva", name: "EVA / OLZ / Hausaufgaben", prozent: 100, art: "eva" }] } }];
  z.personen = ["a", "b", "c"].map((id) => ({ id, vorname: id.toUpperCase(), nachname: "Test", klassen: { sj: "8A" } }));
  z.zugehoerigkeiten = ["a", "b", "c"].map((id) => ({ id: "z" + id, kurs: "k", person: id, seit: "2026-08-03", bis: null }));
  z.klassen = [{ id: "kl", schuljahr: "sj", bezeichnung: "8A", farbe: "course-03", dienste: { liste: [] } }];
  return z;
}

// ---------- EVA-Berechnung ----------
const z = stand();
const eva = li.neueListe({ kurs: "k", art: "eva", titel: "EVA Oktober", datum: "2026-10-05", spalten: ["E1", "E2", "E3"] });
z.listen.push(eva);
const [s1, s2, s3] = eva.spalten.map((s) => s.id);
li.setzen(z, eva.id, s1, "a", { status: "ok" });
li.setzen(z, eva.id, s2, "a", { status: "nach" });
li.setzen(z, eva.id, s3, "a", { status: "nicht" });
const ea = li.erfuellung(z, "k", "a", "2026-08-03", "2027-01-31");
gleich("100 % + 45 % + 0 % → 48,33 %", ea.quote * 100, 48.33);
gleich("… → Notenwert 3,58", ea.notenwert, 3.583);
li.setzen(z, eva.id, s1, "b", { status: "gut" });
gleich("Leer zählt nicht (nur ★ = 100 %) → 1,0", li.erfuellung(z, "k", "b", "2026-08-03", "2027-01-31").notenwert, 1);
li.setzen(z, eva.id, s1, "c", { status: "nicht" });
gleich("0 % → 6,0", li.erfuellung(z, "k", "c", "2026-08-03", "2027-01-31").notenwert, 6);
gleich("Ganz leer → keine Note", li.erfuellung(z, "k", "x", "2026-08-03", "2027-01-31").notenwert, null);
gleich("Anteile unverändert (✓ 100, ✓★ 100, N 45, U 10, – 0 %)", Object.fromEntries(li.STATUS.eva.map((s) => [s[0], s[3]])), { ok: 1, nicht: 0, nach: 0.45, gut: 1, unv: 0.1 });
z.listen[0].spalten[0].gewicht = 2;
gleich("Gewicht je Spalte (2×100 + 45 + 0) / 4", li.erfuellung(z, "k", "a", "2026-08-03", "2027-01-31").quote * 100, 61.25);
z.listen[0].spalten[0].gewicht = 1;
gleich("Sek II: Punkte = 17 − 3 × Notenwert (0–15)", [li.punkteAus(1), li.punkteAus(3.583), li.punkteAus(6)].map((x) => Math.round(x * 100) / 100), [14, 6.25, 0]);
gleich("Liste im 2. Halbjahr zählt im 1. Halbjahr nicht", li.erfuellung(z, "k", "a", "2027-02-01", "2027-06-25").notenwert, null);

// ---------- Zentrale Notenberechnung ----------
const e1 = n.berechneKurs(z, "k", "h1");
gleich("Bereichsnote in der zentralen Berechnung", e1.personen.get("a").bereiche.eva.wert, 3.583);
gleich("… und in der Gesamtnote (nur EVA)", e1.personen.get("a").gesamt.wert, 3.583);
gleich("Keine zusätzlichen Leistungen angelegt", z.leistungen.length, 0);
const zII = stand("Q1");
zII.listen.push(structuredClone(eva));
gleich("Sek II: Bereichsnote in Punkten", n.berechneKurs(zII, "k", "h1").personen.get("a").bereiche.eva.wert, 6.25);
// Festgelegte Zeugnisnote bleibt
const zZ = structuredClone(z);
zZ.zeugnis = { k: { h1: { a: "4" } } };
li.setzen(zZ, eva.id, s3, "a", { status: "ok" });
gleich("Festgelegte Zeugnisnote bleibt unverändert", zZ.zeugnis.k.h1.a, "4");
// Klassenleitungsliste ohne Note
const kl = li.neueListe({ klasse: "kl", art: "eva", titel: "Klassen-EVA", datum: "2026-10-05" });
z.listen.push(kl);
li.setzen(z, kl.id, kl.spalten[0].id, "a", { status: "nicht" });
gleich("Klassenleitungslisten erzeugen keine Note", li.erfuellung(z, "k", "a", "2026-08-03", "2027-01-31").quote * 100, 48.33);

// ---------- Lernverhalten (nur berechnet) ----------
const lv1 = li.lernverhalten(z, "a", { kurse: ["k"] });
const lv2 = li.lernverhalten(z, "a", { kurse: ["k"] });
gleich("Lernverhalten aus Listen: ok +1/+1, nach −1/0, nicht −2/−1", [lv1.zuverlaessigkeit, lv1.arbeitshaltung], [-2, 0]);
gleich("… nach mehrfachem Abfragen nicht vervielfacht", [lv2.zuverlaessigkeit, lv2.arbeitshaltung], [-2, 0]);

// ---------- Abhaken und Sonstige Liste ----------
const ab = li.neueListe({ kurs: "k", art: "abhaken", titel: "Mappe" });
gleich("Abhaken-Kreislauf leer → ✓ → V → MV → leer", [null, "ok", "v", "mv"].map((s) => li.naechsterStatus(ab, s)), ["ok", "v", "mv", null]);
gleich("EVA-Kreislauf leer → ✓ → – → N → ✓★ → U → leer (Nachtrag 16.12.)", [null, "ok", "nicht", "nach", "gut", "unv"].map((s) => li.naechsterStatus(eva, s)), ["ok", "nicht", "nach", "gut", "unv", null]);
const so = li.neueListe({ kurs: "k", art: "sonstige", titel: "Gruppen", kategorien: ["Rot", "Blau"], mehrfach: true });
z.listen.push(so);
const [kR, kB] = so.kategorien.map((k) => k.id);
li.kategorieUmschalten(z, so.id, "a", kR);
li.kategorieUmschalten(z, so.id, "a", kB);
gleich("Mehrfachauswahl", li.kategorienVon(z.listen.at(-1), "a").length, 2);
z.listen.at(-1).mehrfach = false;
li.kategorieUmschalten(z, so.id, "b", kR);
li.kategorieUmschalten(z, so.id, "b", kB);
gleich("Einzelauswahl ersetzt", li.kategorienVon(z.listen.at(-1), "b"), [kB]);
gleich("Kategorien sind keine Noten", li.erfuellung(z, "k", "b", "2026-08-03", "2027-01-31", { nurListe: so.id }).quote, null);
gleich("Alle übrigen als ✓", li.alleUebrigen(z, eva.id, s2, ["a", "b", "c"]), 2);
li.setzen(z, eva.id, s2, "c", { status: null });
gleich("Eintrag leeren → zählt nicht mehr", li.statusVon(z.listen[0], s2, "c"), null);

// ---------- Umwandlung und Datenformat ----------
const alt = {
  formatVersion: 15, einstellungen: {}, kurse: [{ id: "k", noten: { schriftlich: 50, bereiche: [{ id: "muendlich", art: "muendlich", prozent: 100 }] } }],
  listen: [{ id: "L", kurs: "k", titel: "Ausflug", frist: "2026-12-10", spalten: [{ id: "S", titel: "Geld", frist: null }], eintraege: { S: { a: { zustand: "abgegeben" }, b: { zustand: "verspaetet" }, c: { zustand: "entfaellt", notiz: "krank" } } } }],
};
const neu = f.aufAktuellenStand(structuredClone(alt));
gleich("Datenformat aktuell", neu.formatVersion, f.FORMAT_VERSION);
gleich("Abhakliste aus Auftrag 12 → „Abhaken“", [neu.listen[0].art, neu.listen[0].datum, neu.listen[0].eintraege.S], ["abhaken", "2026-12-10", { a: { status: "ok" }, b: { status: "ok", text: "verspätet" }, c: { text: "entfällt · krank" } }]);
gleich("Bestehende Kurse: EVA-Bereich und Sonstige Leistungen mit 0 %", neu.kurse[0].noten.bereiche.map((b) => `${b.id}:${b.prozent}`), ["muendlich:100", "sonstige:0", "eva:0"]);
gleich("Sicherung aus Version 1 läuft durch", f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} }).formatVersion, f.FORMAT_VERSION);
gleich("Neue Kurse: Mündlich, Tests, Sonstige Leistungen, EVA", f.standardNoten({ jahrgang: "8", kursart: "Hauptfach" }).bereiche.map((b) => b.prozent), [50, 15, 15, 20]);
const z2 = structuredClone(z);
m.personLoeschen(z2, "a");
gleich("Person löschen entfernt ihre Einträge", li.statusVon(z2.listen[0], s1, "a"), null);
const z3 = structuredClone(z);
m.kursLoeschen(z3, "k");
gleich("Kurs löschen entfernt seine Listen (Klassenliste bleibt)", z3.listen.map((l) => l.titel), ["Klassen-EVA"]);

// ---------- Kurs einzeln archivieren (Nachtrag) ----------
const zA = stand();
gleich("Aktiver Kurs ist beschreibbar", m.kursNurLesen(zA, zA.kurse[0]), false);
zA.kurse[0].archiviert = true;
gleich("Archivierter Kurs: nur lesen", m.kursNurLesen(zA, zA.kurse[0]), true);
gleich("… nicht in der Kursliste des Jahres", m.kurseImJahr(zA, "sj").length, 0);
gleich("… aber mit Archiv abrufbar", m.kurseImJahr(zA, "sj", { mitArchiv: true }).length, 1);
gleich("… nicht unter den Kursen einer Person", m.kurseVon(zA, "a", "sj").length, 0);
let gesperrt = false;
try { m.pruefeKursBeschreibbar(zA, zA.kurse[0]); } catch { gesperrt = true; }
gleich("… Änderungen werden abgewiesen", gesperrt, true);
zA.listen.push(structuredClone(eva));
gleich("… Daten bleiben erhalten (Note weiter berechenbar)", n.berechneKurs(zA, "k", "h1").personen.get("a").bereiche.eva.wert, 3.583);
delete zA.kurse[0].archiviert;
gleich("Wieder aktivieren", m.kurseImJahr(zA, "sj").length, 1);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
