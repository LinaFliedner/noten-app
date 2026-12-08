// Automatische Tests: Auftrag 16 – Sicherungsregel, Übertragungs-Dateiname, Word-Tabelle, Generator-Mischung,
// Weiterarbeiten (gültige Stelle), Datenformat 20. Nur erfundene Daten („Testkind A“ …).
globalThis.self = globalThis;
// Kleine Ersatz-Umgebung für Module, die beim Laden auf „document“ zugreifen (es wird nichts angezeigt)
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const f = await import("../../js/speicher/format.js");
const nr = await import("../../js/speicher/notenrechner.js");
const sv = await import("../../js/speicher/sitzvorschlag.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
// ---------- B: Sicherung nötig? (Regel ohne Oberfläche, gleiche Formel wie in funktionen/sicherung.js) ----------
const TAG = 86400000;
const noetig = (zuletzt, aenderung, jetzt) => (!zuletzt ? true : !aenderung || aenderung <= zuletzt ? false : jetzt - zuletzt >= 3 * TAG);
const popup = (n, letztes, jetzt) => n && (!letztes || jetzt - letztes >= 3 * TAG);
const j = new Date("2026-12-08T12:00:00").getTime();
gleich("Änderung, letzte Sicherung 4 Tage alt → nötig", noetig(j - 4 * TAG, j - TAG, j), true);
gleich("Änderung, Sicherung 2 Tage alt → noch nicht", noetig(j - 2 * TAG, j - TAG, j), false);
gleich("Keine Änderung seit der Sicherung → nicht nötig", noetig(j - 10 * TAG, j - 11 * TAG, j), false);
gleich("Noch nie gesichert → nötig", noetig(null, null, j), true);
gleich("Pop-up: einmal, dann erst nach 3 Tagen wieder", [popup(true, null, j), popup(true, j, j + TAG), popup(true, j, j + 3 * TAG)], [true, false, true]);
// ---------- C: Dateiname ----------
const name = (d, g) => {
  const z = (n) => String(n).padStart(2, "0");
  return `grade-garden_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}_${String(g).toLowerCase()}.json`;
};
gleich("Übertragen: grade-garden_JJJJ-MM-TT_HHMM_<gerät>.json", name(new Date("2026-12-08T13:40:00"), "iPad"), "grade-garden_2026-12-08_1340_ipad.json");
// ---------- F: Word-Tabelle ----------
const z = { einstellungen: {} };
const s2 = nr.neuePlanung({ id: "q", sekII: true });
s2.gesamt = 100;
const w = nr.wordZeilen(z, s2);
gleich("Word: 16 Spalten in allen Zeilen", [w.noten.length, w.punkte.length, w.bereiche.length], [16, 16, 16]);
gleich("Word: Zeile 1 und 2", [w.noten.join(" "), w.punkte.join(" ")], ["1+ 1 1- 2+ 2 2- 3+ 3 3- 4+ 4 4- 5+ 5 5- 6", "15 14 13 12 11 10 9 8 7 6 5 4 3 2 1 0"]);
gleich("Word: Bereiche wie in der Vorlage (Sek II, 100 P.)", w.bereiche.join(" | "), "100 - 95 | 94 - 90 | 89 - 85 | 84 - 80 | 79 - 75 | 74 - 70 | 69 - 65 | 64 - 60 | 59 - 55 | 54 - 50 | 49 - 45 | 44 - 40 | 39 - 33 | 32 - 27 | 26 - 20 | 19 - 0");
const wt = await import("../../js/funktionen/wordtabelle.js");
if (wt) {
  const html = wt.wordHtml(w, wt.WORD_STANDARD, { schwarz: "black", grau: "silver", weiss: "white" });
  gleich("Word-HTML: 3 Zeilen, 48 Zellen, Rahmen 0,5 pt, Breite 100 %", [(html.match(/<tr>/g) || []).length, (html.match(/<td/g) || []).length, html.includes("0.5pt solid"), html.includes("width:100%")], [3, 48, true, true]);
  gleich("Ohne Notenpunkte-Zeile: 2 Zeilen", (wt.wordHtml(w, { ...wt.WORD_STANDARD, punkteZeile: false }, { schwarz: "a", grau: "b", weiss: "c" }).match(/<tr>/g) || []).length, 2);
  gleich("Text-Ersatz mit Tabulatoren", wt.wordText(w, wt.WORD_STANDARD).split("\n").length, 3);
}
// ---------- J: Generator mischt Jungen/Mädchen ----------
function problem(geschlecht, niveau, { hart = [] } = {}) {
  const S = 28; // 14 Zweiertische
  const rel = new Array(S * S).fill(0);
  for (let t = 0; t < S; t += 2) {
    rel[t * S + t + 1] = rel[(t + 1) * S + t] = 1 | 2;
  }
  const P = geschlecht.length;
  return {
    S, P, rel, seatIds: Array.from({ length: S }, (_, i) => "s" + i), reihe: Array.from({ length: S }, (_, i) => 1 + Math.floor(i / 8)), letzteReihe: 4,
    rand: Array(S).fill(false), gruppenGroesse: Array(S).fill(2), nebenListe: Array.from({ length: S }, (_, i) => [i % 2 ? i - 1 : i + 1]),
    personen: Array.from({ length: P }, (_, i) => "p" + i), namen: Array.from({ length: P }, (_, i) => "Testkind " + i),
    fix: Array(P).fill(-1), fixArt: Array(P).fill(""), hart, empf: [], wunsch: Array.from({ length: P }, () => []), gut: [], schlecht: [], wiederholt: [], frei: "gleichmaessig",
    mischen: { geschlecht: true, niveau: niveau.some(Boolean) }, geschlecht, niveau, gruppeVon: Array.from({ length: S }, (_, i) => i - (i % 2)),
  };
}
// 14 m, 12 w, 2 ohne Angabe
const g = [...Array(14).fill(1), ...Array(12).fill(2), 0, 0];
const pr = problem(g, Array(28).fill(0), { hart: [{ id: "r", art: "nichtNeben", p: [0, 14], stufe: "neben" }] });
const e = sv.suchen(pr, { seed: 7, zeitMs: 800 });
const b = sv.mischBericht(pr, e.pos);
gleich("14 m, 12 w, 2 ohne Angabe: höchstens 1 gleichgeschlechtliches Paar (14 Tische)", [b.tische, b.gemischt >= 13, b.ohneAngabe], [14, true, 2]);
gleich("Harte Regel „nicht nebeneinander“ nie verletzt", sv.auswerten(pr, e.pos, true).hartVerletzt.length, 0);
// Nur E-Angaben → passende Rückmeldung, kein Fehler
const nurE = problem(Array(28).fill(0), Array(28).fill(1));
nurE.mischen = { geschlecht: false, niveau: true };
const e2 = sv.suchen(nurE, { seed: 3, zeitMs: 300 });
const b2 = sv.mischBericht(nurE, e2.pos);
gleich("Nur E-Kurs-Angaben: kein Fehler, 0 gemischt, nichts ohne Angabe", [b2.gemischt, b2.ohneAngabe, b2.tische > 0], [0, 0, true]);
// ---------- Datenformat 20 ----------
const neu = f.aufAktuellenStand({ formatVersion: 19, einstellungen: {}, kurse: [], leistungen: [{ id: "l" }] });
gleich("Datenformat 20: eigene Termine ergänzt, nichts verloren", [neu.formatVersion, neu.eigeneTermine, neu.leistungen.length], [f.FORMAT_VERSION, [], 1]);
console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
