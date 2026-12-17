// Automatische Tests: „Ohne Bewertung abschließen“ und Korrektur-Archiv (Nachtrag 17.12.). Nur erfundene Daten.
// Starten:  node werkzeuge/tests/ohnebewertung-test.mjs
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const b = await import("../../js/speicher/bewertung.js");
const n = await import("../../js/speicher/noten.js");
const fz = await import("../../js/speicher/fehlzeiten.js");
const eh = await import("../../js/speicher/erinnerungheute.js");
const korr = await import("../../js/speicher/korrekturen.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const frisch = (z) => JSON.parse(JSON.stringify(z));
const plus = (iso, k) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + k);
  return d.toISOString().slice(0, 10);
};
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [{ id: "p", gueltigAb: "2026-08-01", felder: { "1-1": { kurs: "k" } } }] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 100, art: "muendlich" }] } }];
  z.personen = ["a", "b", "c"].map((id) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), klassen: {}, kontakte: [] }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-01", bis: null }));
  z.unterricht = { sj: {} };
  // 8 Montage mit Smileys (a: 2, b: 3, c: 4)
  for (let i = 0; i < 8; i++) {
    const iso = plus("2026-08-03", i * 7);
    z.unterricht.sj[`k|${iso}|1`] = { kurs: "k", datum: iso, stunden: [1], eintraege: { a: { leistung: "2" }, b: { leistung: "3" }, c: { leistung: "4" } } };
  }
  return z;
}
const STUNDE = { kennung: "k|2026-09-28|1", kurs: "k", datum: "2026-09-28", stunden: [1], schuljahr: "sj", von: "08:00", bis: "08:45" };
const mitarbeit = (z) => ["a", "b", "c"].map((p) => n.berechneKurs(frisch(z), "k", "h1").personen.get(p).bereiche.muendlich.wert);

// 1. Ohne Bewertung → eigener Zustand, erledigt
let z = stand();
const vorher = mitarbeit(z);
let e = b.ohneBewertungSetzen({ kurs: "k", datum: "2026-09-28", stunden: [1], eintraege: {} }, { grund: "film" });
z.unterricht.sj[STUNDE.kennung] = b.aufraeumen(e);
gleich("1. Zustand „ohneBewertung“, nicht offen", [b.stundenStatus(z, STUNDE), b.nochOffen(b.stundenStatus(z, STUNDE))], ["ohneBewertung", false]);
gleich("1. Beschriftung", b.ohneBewertungText(z.unterricht.sj[STUNDE.kennung]), "ohne Bewertung · Film");
gleich("1. Stern hell (Zustand „ohne“), keine Erinnerung", [eh.sternZustand("ohneBewertung"), eh.nochOffen({ zustand: "ohne" })], ["ohne", false]);
gleich("1. Mit eigenem Text", b.ohneBewertungText({ ohneBewertung: { grund: "film", text: "Kapitel 3" } }), "ohne Bewertung · Film – Kapitel 3");
gleich("1. Unbekannter Grund wird verworfen", b.ohneBewertungSetzen({ eintraege: {} }, { grund: "quatsch" }).ohneBewertung.grund, "");

// 4. Mitarbeit unverändert
gleich("4. Mitarbeit vorher = nachher", mitarbeit(z), vorher);

// 3. Smileys behalten / entfernen
z = stand();
const mitSmileys = { kurs: "k", datum: "2026-09-28", stunden: [1], eintraege: { a: { leistung: "5" }, b: { leistung: "5" }, c: { leistung: "5", anwesenheit: "f" } } };
gleich("3. Smileys gezählt", b.smileyAnzahl(mitSmileys), 3);
const behalten = b.ohneBewertungSetzen(frisch(mitSmileys), { grund: "film", behalten: true });
gleich("3. Behalten: Smileys bleiben, Kennzeichen behalten", [b.smileyAnzahl(behalten), behalten.ohneBewertung.behalten, b.ohneMitarbeit(behalten)], [3, true, false]);
z.unterricht.sj[STUNDE.kennung] = b.aufraeumen(behalten);
gleich("3. Behaltene Smileys zählen weiter (a: 2 → schlechter)", mitarbeit(z)[0] > vorher[0], true);
const entfernt = b.aufraeumen(b.ohneBewertungSetzen(frisch(mitSmileys), { grund: "film", behalten: false }));
gleich("3. Entfernen: keine Smileys, „fehlt“ bleibt", [b.smileyAnzahl(entfernt), b.fehlt(entfernt.eintraege.c), !!entfernt.eintraege.a], [0, true, false]);

// 4. Fehlzeiten: ohne Einträge zählt die Stunde nicht, mit „fehlt“ schon
z = stand();
z.unterricht.sj[STUNDE.kennung] = b.aufraeumen(b.ohneBewertungSetzen({ kurs: "k", datum: "2026-09-28", stunden: [1], eintraege: {} }, { grund: "ausflug" }));
const ohneFehlt = fz.fuerPerson(frisch(z), "k", "a", "2026-08-01", "2026-12-31", "2026-12-17");
z.unterricht.sj[STUNDE.kennung].eintraege = { a: { anwesenheit: "f" } };
const mitFehlt = fz.fuerPerson(frisch(z), "k", "a", "2026-08-01", "2026-12-31", "2026-12-17");
gleich("4. Fehlzeiten: ohne Einträge nicht erfasst, mit „fehlt“ erfasst", [ohneFehlt.gehalten, mitFehlt.gehalten, mitFehlt.fehlt], [8, 9, 1]);
gleich("4. Mitarbeit trotz „fehlt“-Eintrag unverändert", mitarbeit(z), vorher);

// 5. Doch bewerten
const wieder = b.aufraeumen(b.ohneBewertungAufheben(frisch(z.unterricht.sj[STUNDE.kennung])));
z.unterricht.sj[STUNDE.kennung] = wieder;
gleich("5. Doch bewerten → wieder offen (angefangen)", b.stundenStatus(z, STUNDE), "angefangen");
gleich("5. Ganz leere Stunde → Eintrag verschwindet", b.aufraeumen(b.ohneBewertungAufheben(b.ohneBewertungSetzen({ eintraege: {} }))), null);

// 9. Umstellung 32 → 33
const alt = { ...stand(), formatVersion: 32 };
alt.unterricht.sj["k|2026-08-03|1"].keineBewertung = true;
const neu = f.aufAktuellenStand(frisch(alt));
const u = neu.unterricht.sj["k|2026-08-03|1"];
gleich("9. Datenformat aktuell", neu.formatVersion, f.FORMAT_VERSION);
gleich("9. keineBewertung → ohneBewertung (Smileys bleiben gespeichert, zählen wie bisher nicht)", [u.keineBewertung, u.ohneBewertung, b.smileyAnzahl(u), b.ohneMitarbeit(u)], [undefined, { grund: "", text: "", behalten: false }, 3, true]);
const altMitarbeit = ["a", "b", "c"].map((p) => n.berechneKurs(frisch({ ...alt, formatVersion: f.FORMAT_VERSION, unterricht: { sj: Object.fromEntries(Object.entries(alt.unterricht.sj).filter(([k]) => k !== "k|2026-08-03|1")) } }), "k", "h1").personen.get(p).bereiche.muendlich.wert);
gleich("9. Noten nach der Umstellung unverändert", ["a", "b", "c"].map((p) => n.berechneKurs(neu, "k", "h1").personen.get(p).bereiche.muendlich.wert), altMitarbeit);

// 7./9. Korrektur-Archiv: abgeschlossen === true = im Archiv; „nachschreiben“ bleibt offen
z = stand();
const leistung = (id, abgeschlossen) => ({ id, kurs: "k", bereich: "schriftlich", titel: id, datum: "2026-09-10", gewicht: 1, eintraege: { a: { note: "2" } }, korrektur: { angelegt: "2026-09-10", rueckgabe: null, abgeschlossen, aufgabenAn: false, aufgaben: [], anwesenheit: {}, ohneNamen: [], verlauf: [], eingesammelt: null } });
z.leistungen = [leistung("KA1", true), leistung("KA2", "nachschreiben"), leistung("KA3", false)];
gleich("7. Offen: KA2 (nachschreiben) und KA3, nicht KA1", korr.offeneKorrekturen(frisch(z), "sj").map((l) => l.id).sort(), ["KA2", "KA3"]);
gleich("8. Archiv: Noten zählen weiter", n.berechneKurs(frisch(z), "k", "h1").personen.get("a").schriftlich !== undefined, true);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
