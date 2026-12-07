// Automatische Tests: Reihenfolge der Sternen-Karte und Zeitstempel der Noten (nur erfundene Daten).
// Starten:  node werkzeuge/tests/sterne-test.mjs
globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ setAttribute() {}, set innerHTML(v) {} }) };
const n = await import("../../js/speicher/noten.js");
const korr = await import("../../js/speicher/korrekturen.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const l = { id: "l", kurs: "k", bereich: "schriftlich", eintraege: {}, korrektur: { aufgabenAn: false } };
korr.noteSetzen(l, "a", "2");
gleich("Erste Note bekommt einen Zeitpunkt", typeof l.eintraege.a.benotet, "string");
const t0 = l.eintraege.a.benotet;
korr.noteSetzen(l, "a", "3");
gleich("Note ändern behält den Zeitpunkt (Stern bleibt an seiner Stelle)", l.eintraege.a.benotet, t0);
n.eintragSetzen(l, "b", { nachschreiben: true });
const tb = l.eintraege.b.benotet;
korr.noteSetzen(l, "b", "1");
gleich("Nachschreiben → Note: derselbe (gestrichelte) Stern wird gefüllt", [l.eintraege.b.benotet === tb, !!l.eintraege.b.nachschreiben], [true, false]);
n.eintragSetzen(l, "a", { note: null });
gleich("Note entfernt → kein Zeitpunkt mehr (Stern wieder offen)", l.eintraege.a.benotet, undefined);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
