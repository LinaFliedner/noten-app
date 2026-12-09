// Automatische Tests: Sitzplan als Bild (Nachtrag 09.12.). Nur erfundene Daten.
globalThis.self = globalThis;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const sb = await import("../../js/funktionen/sitzplanbild.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const p = { vorname: "Testkind", nachname: "Muster-Beispiel" };
gleich("Namensformate", [sb.nameIm("vorname", p), sb.nameIm("voll", p), sb.nameIm("nachname", p)], ["Testkind", "Testkind Muster-Beispiel", "Muster-Beispiel, Testkind"]);
gleich("Standard", sb.STANDARD, { ansicht: "lehrkraft", namen: "voll", tische: "holz", format: "png" });
gleich("Dateiname ohne Personennamen", sb.dateiName("8A Englisch", "R 204", "2026-12-09", "png"), "sitzplan_8A-Englisch_R-204_2026-12-09.png");
gleich("Dateiname mit Umlauten", sb.dateiName("Q1 Biologie LK", "Physikraum Süd", "2026-11-02", "pdf"), "sitzplan_Q1-Biologie-LK_Physikraum-Sud_2026-11-02.pdf");
// Raum: zwei Doppeltische in Reihe 0 und 2, Pult vorne rechts
const ergebnis = {
  tische: [{ id: "t1", x: 1, y: 1, richtung: "h", typ: "doppel", plaetze: ["a", "b"] }, { id: "t2", x: 1, y: 3, richtung: "h", typ: "doppel", plaetze: ["c", "d"] }],
  pult: { x: 4, y: 0, richtung: "h" },
  plaetze: [{ id: "a", x: 1, y: 1, person: { id: "p1" } }, { id: "b", x: 2, y: 1, person: null }, { id: "c", x: 1, y: 3, person: { id: "p2" } }, { id: "d", x: 2, y: 3, person: null }],
};
const l = sb.geometrie(ergebnis, "lehrkraft");
gleich("Lehrkraft: Tafel oben, ganzer Plan (4 × 4 Zellen)", [l.tafelUnten, l.spalten, l.reihen, l.plaetze[0]], [false, 5, 4, { x: 0, y: 1, person: "p1" }]);
const k = sb.geometrie(ergebnis, "klasse");
gleich("Klasse: um 180° gedreht, Tafel unten", [k.tafelUnten, k.plaetze[0], k.pult], [true, { x: 4, y: 2, person: "p1" }, { x: 0, y: 3, b: 2, t: 1 }]);
// PDF: Grundstruktur
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const pdf = new TextDecoder("latin1").decode(new Uint8Array(await sb.pdfAusJpeg(jpeg, 2400, 1500).arrayBuffer()));
gleich("PDF: A4 quer, eine Seite, Bild eingebettet", [pdf.startsWith("%PDF-1.4"), pdf.includes("/MediaBox [0 0 841.89 595.28]"), pdf.includes("/Count 1"), pdf.includes("/DCTDecode"), pdf.trimEnd().endsWith("%%EOF")], [true, true, true, true, true]);
const xref = Number(pdf.match(/startxref\n(\d+)/)[1]);
gleich("PDF: Querverweis zeigt auf die Tabelle", pdf.slice(xref, xref + 4), "xref");
const off = Number(pdf.match(/xref\n0 6\n0000000000 65535 f \n(\d{10})/)[1]);
gleich("PDF: Objekt 1 an der richtigen Stelle", pdf.slice(off, off + 7), "1 0 obj");
const m = pdf.match(/(\d+\.\d+) 0 0 (\d+\.\d+) (\d+\.\d+) (\d+\.\d+) cm/).slice(1).map(Number);
gleich("PDF: Rand mindestens 1 cm", m[2] >= 28.3 && m[3] >= 28.3 && m[0] + 2 * m[2] <= 841.9 && m[1] + 2 * m[3] <= 595.3, true);
console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
