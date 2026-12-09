// Automatische Tests: Note unter dem Punkt · vollständige Namen (Nachtrag 09.12.). Nur erfundene Daten.
globalThis.self = globalThis;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const nm = await import("../../js/funktionen/notenmarke.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
// Sek II: Punkte → Note (zentral aus noten.js)
gleich("15 … 0 → 1+ … 6", Array.from({ length: 16 }, (_, i) => nm.noteZuPunkten(15 - i)), ["1+", "1", "1−", "2+", "2", "2−", "3+", "3", "3−", "4+", "4", "4−", "5+", "5", "5−", "6"]);
gleich("13 → 1−, 0 → 6, 15 → 1+", [nm.noteZuPunkten(13), nm.noteZuPunkten(0), nm.noteZuPunkten("15")], ["1−", "6", "1+"]);
gleich("Keine Punkte → keine Note", [nm.noteZuPunkten(null), nm.noteZuPunkten("")], [null, null]);
gleich("Echtes Minuszeichen", [nm.minus("3-"), nm.minus("2−")], ["3−", "2−"]);
// Namen: vollständig, Standard „Vorname Nachname“, sehr lang → Vorname abgekürzt (nie „…“)
gleich("Vollständiger Name", nm.vollerName({ vorname: "Testkind", nachname: "Muster" }), "Testkind Muster");
gleich("Doppelname, passt in zwei Zeilen → voll", nm.vollerName({ vorname: "Anna-Lena", nachname: "Schmidt-Berger" }), "Anna-Lena Schmidt-Berger");
gleich("Zu lang für zwei Zeilen → „S. Müller-Lüdenscheidt“", nm.vollerName({ vorname: "Sophie-Charlotte", nachname: "Müller-Lüdenscheidt" }), "S. Müller-Lüdenscheidt");
gleich("Zeilenbedarf", [nm.zeilenBedarf("Mia Albers"), nm.zeilenBedarf("Anna-Lena Schmidt-Berger"), nm.zeilenBedarf("Sophie-Charlotte Müller-Lüdenscheidt")], [1, 2, 4]);
gleich("Nie „…“", nm.vollerName({ vorname: "Sophie-Charlotte", nachname: "Müller-Lüdenscheidt" }).includes("…"), false);
gleich("Sonderstände", [nm.sonderVon({ nb: true }), nm.sonderVon({ nachschreiben: true }), nm.sonderVon({ note: "2" })], ["NB", "nachschr.", null]);
gleich("Einstellungen Standard", nm.einstellungen(), { namensfolge: "vorname", sek2Note: true, aufgabenpunkte: true });

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
