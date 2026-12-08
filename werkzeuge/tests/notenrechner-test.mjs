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
gleich("… ohne Rest", nr.afbPlan(p).rest, 0);
gleich("AFB II = 25 eingetippt → Gesamt 50", nr.gesamtAusAfb(p, "II", 25), 50);
p.gesamt = 47;
gleich("47 Punkte → halbe Punkte 14 / 23,5 / 9,5", nr.afbPlan(p).zeilen.map((a) => a.soll), [14, 23.5, 9.5]);
p.gesamt = 43;
const plan43 = nr.afbPlan(p);
gleich("Rundungsrest wird offen gezeigt (43 → 13 + 21,5 + 8,5 = 43)", [plan43.zeilen.map((a) => a.soll), plan43.rest], [[13, 21.5, 8.5], 0]);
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
gleich("G/E erst ab Klasse 8 verschieden", nr.JAHRGAENGE_SCHREIBEN.map((j) => nr.mitKursWahl(j)), [false, false, true, true, true]);
gleich("Ohne Rest kein Ergebnis", nr.englischRechnung(nr.neuePlanung({ id: "x" })).schreiben, null);
const ps2 = nr.neuePlanung({ id: "s", sekII: true });
ps2.englisch.rest = 60;
gleich("Sek II: freier Anteil (40 %) → 40 Punkte, Inhalt/Sprache 16/24", [nr.englischRechnung(ps2).schreiben, nr.englischRechnung(ps2).inhalt, nr.englischRechnung(ps2).sprache], [40, 16, 24]);

// ---------- Punkte → Note ----------
p.tendenzen = false;
gleich("Sek I ohne Tendenz: Schlüssel ab Punkten", nr.schluesselTabelle(z, p).map((r) => [r.note, r.abPunkte]), [["1", 52.5], ["2", 44], ["3", 35.5], ["4", 27], ["5", 11], ["6", 0]]);
gleich("Punkte → Note stimmt mit dem Schlüssel überein", nr.schluesselTabelle(z, p).every((r) => nr.noteFuerPunkte(z, p, r.abPunkte).note === r.note && (r.abPunkte === 0 || nr.noteFuerPunkte(z, p, r.abPunkte - 0.5).note !== r.note)), true);
p.tendenzen = true;
const mitT = nr.schluesselTabelle(z, p);
gleich("Sek I mit Tendenz: 16 Stufen", mitT.map((r) => r.note).join(" "), "1+ 1 1− 2+ 2 2− 3+ 3 3− 4+ 4 4− 5+ 5 5− 6");
gleich("… jede Stufe passt zu Punkte → Note", mitT.every((r) => nr.noteFuerPunkte(z, p, r.abPunkte).note === r.note), true);
gleich("41,5 von 60 → 3+ (69,2 %)", nr.noteFuerPunkte(z, p, 41.5).note, "3+");
const s2 = nr.neuePlanung({ id: "q", sekII: true });
s2.gesamt = 100;
gleich("Sek II: 15 … 0", nr.schluesselTabelle(z, s2).map((r) => r.note), [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
gleich("Sek II: 95 von 100 → 15, 94,5 → 14", [nr.noteFuerPunkte(z, s2, 95).note, nr.noteFuerPunkte(z, s2, 94.5).note], [15, 14]);
gleich("Ungültige Punkte → kein Ergebnis", [nr.noteFuerPunkte(z, s2, 101), nr.noteFuerPunkte(z, s2, -1)], [null, null]);

// ---------- Übernahme und Datenformat ----------
let n = 0;
gleich("Als Korrektur-Aufgaben", nr.alsKorrekturAufgaben(p, () => "id" + ++n), [{ id: "id1", name: "1", max: 10 }, { id: "id2", name: "2", max: 20 }, { id: "id3", name: "3", max: 8 }]);
gleich("Datenformat 17 → 18: leere Planungsliste", f.aufAktuellenStand({ formatVersion: 17, einstellungen: {}, kurse: [] }).notenrechner, []);
gleich("Neuer Zustand hat Planungsliste", f.neuerZustand(new Date()).notenrechner, []);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
