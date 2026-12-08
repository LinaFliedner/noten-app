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
gleich("Klasse 9 E, Rest 64 → Schreibteil 64, Gesamt 128, Inhalt/Sprache 32/32", [re.schreiben, re.gesamt, re.inhalt, re.sprache], [64, 128, 32, 32]);
gleich("Sprache 32 → Wortschatz/Grammatik/Rechtschreibung 11/11/10", [re.wortschatz, re.grammatik, re.rechtschreibung], [11, 11, 10]);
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

// ---------- Punkte → Note ----------
p.tendenzen = false;
gleich("Sek I ohne Tendenz: Schlüssel ab ganzen Punkten", nr.schluesselTabelle(z, p).map((r) => [r.note, r.abPunkte]), [["1", 53], ["2", 44], ["3", 36], ["4", 27], ["5", 11], ["6", 0]]);
gleich("Punkte → Note stimmt mit dem Schlüssel überein", nr.schluesselTabelle(z, p).every((r) => nr.noteFuerPunkte(z, p, r.abPunkte).note === r.note && (r.abPunkte === 0 || nr.noteFuerPunkte(z, p, r.abPunkte - 1).note !== r.note)), true);
p.tendenzen = true;
const mitT = nr.schluesselTabelle(z, p);
gleich("Sek I mit Tendenz: 16 Stufen", mitT.map((r) => r.note).join(" "), "1+ 1 1− 2+ 2 2− 3+ 3 3− 4+ 4 4− 5+ 5 5− 6");
gleich("… jede Stufe passt zu Punkte → Note", mitT.every((r) => nr.noteFuerPunkte(z, p, r.abPunkte).note === r.note), true);
gleich("42 von 60 → 3+ (70 %)", nr.noteFuerPunkte(z, p, 42).note, "3+");
gleich("41 von 60 → 3 (68,33 %)", nr.noteFuerPunkte(z, p, 41).note, "3");
gleich("Schlüssel: nur ganze Punkte", mitT.every((r) => Number.isInteger(r.abPunkte) && Number.isInteger(r.bisPunkte)), true);
const s2 = nr.neuePlanung({ id: "q", sekII: true });
s2.gesamt = 100;
gleich("Sek II: 15 … 0", nr.schluesselTabelle(z, s2).map((r) => r.note), [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
gleich("Sek II: 95 von 100 → 15, 94 → 14", [nr.noteFuerPunkte(z, s2, 95).note, nr.noteFuerPunkte(z, s2, 94).note], [15, 14]);
gleich("Ungültige Punkte → kein Ergebnis", [nr.noteFuerPunkte(z, s2, 101), nr.noteFuerPunkte(z, s2, -1)], [null, null]);

// ---------- Übernahme und Datenformat ----------
let n = 0;
gleich("Als Korrektur-Aufgaben", nr.alsKorrekturAufgaben(p, () => "id" + ++n), [{ id: "id1", name: "1", max: 10 }, { id: "id2", name: "2", max: 20 }, { id: "id3", name: "3", max: 8 }]);
gleich("Datenformat 17 → 18: leere Planungsliste", f.aufAktuellenStand({ formatVersion: 17, einstellungen: {}, kurse: [] }).notenrechner, []);
gleich("Neuer Zustand hat Planungsliste", f.neuerZustand(new Date()).notenrechner, []);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
