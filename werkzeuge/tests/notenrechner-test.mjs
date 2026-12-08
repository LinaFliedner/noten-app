// Automatische Tests: Notenrechner (Bepunktung, Englisch-Anteile, Punkte → Note, Datenformat 18).
// Nur erfundene Daten. Starten:  node werkzeuge/tests/notenrechner-test.mjs
globalThis.self = globalThis;
const nr = await import("../../js/speicher/notenrechner.js");
const f = await import("../../js/speicher/format.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const z = { einstellungen: {} };

// ---------- AFB ----------
const p = nr.neuePlanung({ id: "p" });
p.gesamt = 60;
gleich("60 Punkte → AFB 18 / 30 / 12", nr.afbPlan(p).zeilen.map((a) => a.soll), [18, 30, 12]);
gleich("… Summe genau 60", nr.afbPlan(p).zeilen.reduce((x, a) => x + a.soll, 0), 60);
gleich("AFB II = 25 eingetippt → Gesamt 50", nr.gesamtAusAfb(p, "II", 25), 50);
p.gesamt = 47;
gleich("47 Punkte → ganze Punkte 14 / 24 / 9 (Summe 47)", nr.afbPlan(p).zeilen.map((a) => a.soll), [14, 24, 9]);
// Grundregel: ganze Zahlen, Summe nie größer oder kleiner – für alle Gesamtpunktzahlen 1 … 300
let alleOk = true;
for (let g = 1; g <= 300; g++) {
  p.gesamt = g;
  const t = nr.afbPlan(p).zeilen.map((a) => a.soll);
  if (t.some((x) => !Number.isInteger(x)) || t.reduce((x, y) => x + y, 0) !== g) alleOk = false;
}
gleich("AFB: für 1 … 300 Punkte immer ganze Zahlen mit genauer Summe", alleOk, true);
gleich("Verteilen mit krummen Anteilen (33/33/34 von 10)", nr.verteilen(10, [33, 33, 34]), [3, 3, 4]);
p.gesamt = 60;
p.aufgaben = [{ id: "a", name: "1", afb: "I", punkte: 10 }, { id: "b", name: "2", afb: "II", punkte: 20 }, { id: "c", name: "3", afb: "I", punkte: 8 }];
gleich("Ist-Stand aus Aufgaben", nr.afbIst(p), { ist: { I: 18, II: 20, III: 0 }, summe: 38 });

// ---------- Englisch: verbindliche Tabelle der Schule (100 Punkte Rest) ----------
const tabelle = { "5-6": [43, 43], 7: [43, 43], 8: [54, 67], 9: [67, 100], 10: [82, 150] };
for (const [jg, [g, e]] of Object.entries(tabelle)) {
  const pl = nr.neuePlanung({ id: "e" });
  pl.englisch.jahrgang = jg;
  pl.englisch.rest = 100;
  pl.englisch.kurs = "G";
  const rg = nr.englischRechnung(pl).schreiben;
  pl.englisch.kurs = "E";
  const re = nr.englischRechnung(pl).schreiben;
  gleich(`Klasse ${jg}: G ${g} / E ${e}`, [rg, re], [g, e]);
}
const pe = nr.neuePlanung({ id: "e" });
pe.englisch.jahrgang = "9";
pe.englisch.kurs = "E";
pe.englisch.rest = 64;
const re = nr.englischRechnung(pe);
gleich("Klasse 9 E, Rest 64 → Schreibteil 64, Gesamt 128, Inhalt/Sprache 26/38 (Standard 40/60)", [re.schreiben, re.gesamt, re.inhalt, re.sprache], [64, 128, 26, 38]);
gleich("Sprache 38 → Wortschatz/Grammatik/Rechtschreibung 13/13/12", [re.wortschatz, re.grammatik, re.rechtschreibung], [13, 13, 12]);
// Prüfbeispiel aus dem Nachtrag: 73 P. andere Aufgaben, Schreibanteil 40 % → 49 · Inhalt 20 · Sprache 29 (10 · 10 · 9) · Gesamt 122
const pb = nr.neuePlanung({ id: "pb" });
Object.assign(pb.englisch, { jahrgang: "8", kurs: "E", rest: 73 });
const rb = nr.englischRechnung(pb);
gleich("Prüfbeispiel 73 P. / 40 %", ["prozent", "schreiben", "inhalt", "sprache", "wortschatz", "grammatik", "rechtschreibung", "gesamt"].map((x) => rb[x]), [40, 49, 20, 29, 10, 10, 9, 122]);
gleich("Standard 40/60 für alle Jahrgänge und Sek II", [...nr.JAHRGAENGE_SCHREIBEN.map((j) => nr.inhaltStandard({ englisch: { jahrgang: j } })), nr.inhaltStandard({ sekII: true, englisch: { jahrgang: "sek2" } })], [40, 40, 40, 40, 40, 40]);
gleich("Neue Planung: Inhalt = Standard (nicht gespeichert)", nr.neuePlanung({ id: "n" }).englisch.inhalt, null);
pb.englisch.inhalt = 50;
gleich("„ändern“: Abweichung nur für diese Arbeit (50 → 25/24)", [nr.englischRechnung(pb).inhalt, nr.englischRechnung(pb).sprache, nr.englischRechnung(pb).inhaltAbweichend], [25, 24, true]);
let englischOk = true;
for (const jg of nr.JAHRGAENGE_SCHREIBEN) for (const kurs of ["G", "E"]) for (let rest = 1; rest <= 200; rest++) for (const inh of [40, 50, 55]) {
  const t = nr.neuePlanung({ id: "t" });
  Object.assign(t.englisch, { jahrgang: jg, kurs, rest, inhalt: inh });
  const r = nr.englischRechnung(t);
  const ganzOk = [r.schreiben, r.inhalt, r.sprache, r.wortschatz, r.grammatik, r.rechtschreibung].every(Number.isInteger);
  if (!ganzOk || r.inhalt + r.sprache !== r.schreiben || r.wortschatz + r.grammatik + r.rechtschreibung !== r.sprache || r.gesamt !== rest + r.schreiben) englischOk = false;
}
gleich("Englisch: alle Teile ganze Zahlen, Summen immer genau (alle Klassen, Rest 1 … 200)", englischOk, true);
gleich("G/E erst ab Klasse 8 verschieden", nr.JAHRGAENGE_SCHREIBEN.map((j) => nr.mitKursWahl(j)), [false, false, true, true, true]);
gleich("Ohne Rest kein Ergebnis", nr.englischRechnung(nr.neuePlanung({ id: "x" })).schreiben, null);
const ps2 = nr.neuePlanung({ id: "s", sekII: true });
ps2.englisch.rest = 60;
gleich("Sek II: freier Anteil (40 %) → 40 Punkte, Inhalt/Sprache 16/24, Sprache 8/8/8", ["schreiben", "inhalt", "sprache", "wortschatz", "grammatik", "rechtschreibung"].map((x) => nr.englischRechnung(ps2)[x]), [40, 16, 24, 8, 8, 8]);

// ---------- Punkte → Note: verbindliche Tabellen der Schule ----------
const k = await import("../../js/speicher/korrekturen.js");
// Tabelle Sek I (100 Punkte): Note, gerundet von, gerundet bis
const tabelleI = [["1+", 97, 100], ["1", 92, 96], ["1−", 87, 91], ["2+", 83, 86], ["2", 78, 82], ["2−", 73, 77], ["3+", 69, 72], ["3", 64, 68], ["3−", 59, 63], ["4+", 55, 58], ["4", 50, 54], ["4−", 45, 49], ["5+", 36, 44], ["5", 27, 35], ["5−", 20, 26], ["6", 0, 19]];
const tabelleII = [[15, 95, 100], [14, 90, 94], [13, 85, 89], [12, 80, 84], [11, 75, 79], [10, 70, 74], [9, 65, 69], [8, 60, 64], [7, 55, 59], [6, 50, 54], [5, 45, 49], [4, 40, 44], [3, 33, 39], [2, 27, 32], [1, 20, 26], [0, 0, 19]];
p.gesamt = 100;
p.tendenzen = true;
gleich("Sek I: Tabelle der Schule Zeile für Zeile (100 Punkte)", nr.schluesselTabelle(z, p).map((r) => [r.note, r.abPunkte, r.bisPunkte]), tabelleI);
const s2 = nr.neuePlanung({ id: "q", sekII: true });
s2.gesamt = 100;
gleich("Sek II: Tabelle der Schule Zeile für Zeile (100 Punkte)", nr.schluesselTabelle(z, s2).map((r) => [r.note, r.abPunkte, r.bisPunkte]), tabelleII);
// Kaufmännisch gerundet bei anderen Gesamtpunktzahlen
p.gesamt = 60;
const t60 = nr.schluesselTabelle(z, p);
gleich("60 Punkte: 1+ ab RUNDEN(58,2) = 58, 5− ab 12, 6 bis 11", [t60[0].abPunkte, t60[14].abPunkte, t60[15].bisPunkte], [58, 12, 11]);
gleich("60 Punkte: 58 → 1+ (96,7 %), 57 → 1", [nr.noteFuerPunkte(z, p, 58).note, nr.noteFuerPunkte(z, p, 57).note], ["1+", "1"]);
p.gesamt = 50;
gleich("50 Punkte: 1+ ab RUNDEN(48,5) = 49 (ab ,5 aufrunden)", nr.schluesselTabelle(z, p)[0].abPunkte, 49);
// Für viele Gesamtpunktzahlen: lückenlos, ganze Zahlen, „bis“ = nächste Grenze − 1, gleiche Note wie die zentrale Berechnung
let lueckenlos = true;
for (const [plan, name] of [[p, "I"], [s2, "II"]]) for (let g = 10; g <= 150; g++) {
  plan.gesamt = g;
  const t = nr.schluesselTabelle(z, plan).filter((r) => r.abPunkte !== null);
  if (t[0].bisPunkte !== g || t[t.length - 1].abPunkte !== 0) lueckenlos = false;
  for (let i = 1; i < t.length; i++) if (t[i].bisPunkte !== t[i - 1].abPunkte - 1) lueckenlos = false;
  for (const r of t) {
    const gr = k.punktGrenze({ rundung: "kaufmaennisch" }, r.abProzent, g);
    if (r.abPunkte !== gr && !(r.abProzent === 0)) lueckenlos = false;
    if (!Number.isInteger(r.abPunkte) || !Number.isInteger(r.bisPunkte)) lueckenlos = false;
  }
}
gleich("10 … 150 Punkte: Grenzen = RUNDEN(Gesamt × Prozent), lückenlos, ganze Zahlen", lueckenlos, true);
p.tendenzen = false;
p.gesamt = 100;
gleich("Ohne Tendenzen: ganze Noten ab 87/73/59/45/20/0", nr.schluesselTabelle(z, p).map((r) => [r.note, r.abPunkte]), [["1", 87], ["2", 73], ["3", 59], ["4", 45], ["5", 20], ["6", 0]]);
s2.gesamt = 100;
gleich("Ungültige Punkte → kein Ergebnis", [nr.noteFuerPunkte(z, s2, 101), nr.noteFuerPunkte(z, s2, -1)], [null, null]);
// Korrektur: neue Korrekturen nutzen den Schulschlüssel, ältere Schlüssel rechnen unverändert
const neuK = k.neueKorrektur({ einstellungen: {} }, { jahrgang: "8" });
gleich("Neue Korrektur: Schulschlüssel, kaufmännisch, mit Tendenzen", [neuK.rundung, neuK.tendenzen, neuK.schluessel.length], ["kaufmaennisch", true, 16]);
const mitAufg = { ...neuK, aufgaben: [{ id: "a", max: 40 }, { id: "b", max: 20 }] };
gleich("Korrektur mit Aufgaben: 58 von 60 → 1+ wie im Notenrechner", k.berechnung(mitAufg, false, { punkte: { a: 40, b: 18 } }).note, "1+");
const alt = { schluessel: k.SCHLUESSEL_SEK1, tendenzen: false, aufgaben: [{ id: "a", max: 60 }] };
gleich("Alter Schlüssel (ohne Rundungsangabe) rechnet wie bisher", k.berechnung(alt, false, { punkte: { a: 52 } }).note, "2");

// ---------- Übernahme und Datenformat ----------
let n = 0;
gleich("Als Korrektur-Aufgaben", nr.alsKorrekturAufgaben(p, () => "id" + ++n), [{ id: "id1", name: "1", max: 10 }, { id: "id2", name: "2", max: 20 }, { id: "id3", name: "3", max: 8 }]);
gleich("Datenformat 17 → 18: leere Planungsliste", f.aufAktuellenStand({ formatVersion: 17, einstellungen: {}, kurse: [] }).notenrechner, []);
gleich("Neuer Zustand hat Planungsliste", f.neuerZustand(new Date()).notenrechner, []);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
