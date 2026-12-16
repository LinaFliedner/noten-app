// Automatische Tests: Fehlzeiten-Warnung, Monatskästen (Nachtrag 16.12.). Nur erfundene Daten.
globalThis.self = globalThis;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const f = await import("../../js/speicher/format.js");
const fz = await import("../../js/speicher/fehlzeiten.js");
const rm = await import("../../js/speicher/rueckmeldung.js");
const en = await import("../../js/speicher/entwicklung.js");
const jr = await import("../../js/funktionen/journal.js");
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
// Montags 1. Stunde laut Stundenplan
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [{ id: "p", gueltigAb: "2026-08-01", felder: { "1-1": { kurs: "k" } } }] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 100, art: "muendlich" }] } }];
  z.personen = ["a", "b"].map((id) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), klassen: {}, kontakte: [] }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-01", bis: null }));
  z.unterricht = { sj: {} };
  return z;
}
// 19 Montage ab 03.08.: 16 erfasst, 3 ohne Erfassung; dazu 1 ausgefallene Stunde (erfasst, zählt nicht)
function mitFehlen(anzahl) {
  const z = stand();
  for (let i = 0; i < 19; i++) {
    const iso = plus("2026-08-03", i * 7);
    if (i >= 16 && i < 19) continue; // ohne Erfassung
    z.unterricht.sj[`k|${iso}|1`] = { kurs: "k", datum: iso, stunden: [1], eintraege: { a: i < anzahl ? { anwesenheit: "f" } : { leistung: "2" }, b: { leistung: "3", verspaetet: true } } };
  }
  z.unterricht.sj[`k|${plus("2026-08-03", 19 * 7)}|1`] = { kurs: "k", datum: plus("2026-08-03", 19 * 7), stunden: [1], ausgefallen: true, eintraege: { a: { anwesenheit: "f" } } };
  return frisch(z);
}
const VON = "2026-08-01";
const BIS = "2026-12-14";
const HEUTE = "2026-12-14";
let z = mitFehlen(9);
let r = fz.fuerPerson(z, "k", "a", VON, BIS, HEUTE);
gleich("16 erfasst, 9 × fehlt → Warnung (56 %), 3 ohne Erfassung, Ausfall zählt nicht", [r.gehalten, r.fehlt, Math.round(r.quote * 100), r.stufe, r.ohne], [16, 9, 56, "warnung", 3]);
gleich("Info-Text", fz.infoText(r, "im 1. Halbjahr"), "Fehlt in 9 von 16 erfassten Stunden (56 %) im 1. Halbjahr. Stunden ohne Erfassung: 3.");
z = mitFehlen(5);
r = fz.fuerPerson(z, "k", "a", VON, BIS, HEUTE);
gleich("5 × fehlt → Hinweis (31 %)", [Math.round(r.quote * 100), r.stufe], [31, "hinweis"]);
gleich("Verspätungen sind keine Fehlzeit", fz.fuerPerson(z, "k", "b", VON, BIS, HEUTE).stufe, "unauffaellig");
gleich("Weniger als 6 erfasste Stunden → keine Stufe", fz.fuerPerson(z, "k", "a", VON, "2026-09-01", HEUTE).stufe, null);
// Doppelstunde zählt als zwei
const zd = stand();
for (let i = 0; i < 4; i++) zd.unterricht.sj[`k|${plus("2026-08-03", i * 7)}|1`] = { kurs: "k", datum: plus("2026-08-03", i * 7), stunden: [1, 2], eintraege: { a: i < 2 ? { anwesenheit: "f" } : { leistung: "2" } } };
r = fz.fuerPerson(frisch(zd), "k", "a", VON, "2026-08-31", HEUTE);
gleich("Doppelstunden zählen doppelt", [r.gehalten, r.fehlt, r.stufe], [8, 4, "warnung"]);
// Grenzwerte einstellbar
z = mitFehlen(5);
z.einstellungen.noten.fehlzeiten = { an: true, hinweis: 10, warnung: 30 };
gleich("Grenzwerte 10 / 30 % → aus Hinweis wird Warnung", fz.fuerPerson(frisch(z), "k", "a", VON, BIS, HEUTE).stufe, "warnung");
z.einstellungen.noten.fehlzeiten = { an: false };
gleich("Aus → keine Stufe", fz.fuerPerson(frisch(z), "k", "a", VON, BIS, HEUTE).stufe, null);

// Rückmeldung: Satz und Tipp
const vs = (zz) => rm.vorschlaege(zz, { person: "a", kurse: ["k"], von: VON, bis: BIS });
let v = vs(mitFehlen(9));
gleich("Warnung → Satz „sehr viel Unterricht verpasst“ und Tipp", [v.noch.some((x) => x.schluessel === "d|fehlzeitWarnung"), v.tipp.some((x) => x.schluessel === "dt|fehlzeitWarnung")], [true, true]);
v = vs(mitFehlen(5));
gleich("Hinweis → Satz „öfter gefehlt“", v.noch.some((x) => x.schluessel === "d|fehlzeitHinweis"), true);
// Zielvorschlag ab Hinweis-Stufe
z = mitFehlen(5);
gleich("Zielvorschlag „Ich bin in jeder Stunde da …“", en.zielVorschlaege(z, { person: "a", kurs: z.kurse[0], zeitraum: "h1", von: VON, bis: "2027-01-31" }).some((x) => x.katalog === "anwesenheit"), true);

// Monatskästen
const sp = [{ datum: "2026-11-23" }, { datum: "2026-11-30" }, { datum: "2026-12-07" }, { datum: null }];
gleich("Läufe: November (2), Dezember (1), ohne Datum (1)", jr.monatsLaeufe(sp).map((x) => [x.monat, x.anzahl]), [["2026-11", 2], ["2026-12", 1], [null, 1]]);
gleich("Monatsnamen lang / kurz", [jr.monatsName("2026-12-07", 2), jr.monatsName("2026-12-07", 1)], ["Dezember 2026", "Dez. 26"]);

// Datenformat 30 → 31
const alt = { ...stand(), formatVersion: 30 };
delete alt.einstellungen.noten.fehlzeiten;
gleich("Format 31 mit Standard 25 / 50 %", [f.aufAktuellenStand(alt).formatVersion, f.aufAktuellenStand(alt).einstellungen.noten.fehlzeiten], [f.FORMAT_VERSION, { an: true, hinweis: 25, warnung: 50 }]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
