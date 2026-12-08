// Automatische Tests: Termine aus Teacher Workspace ohne Doppelungen (Auftrag 16, Teil G).
// Nur erfundene Daten. Starten:  node werkzeuge/tests/termine-test.mjs
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const tw = await import("../../js/speicher/tw.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [{ id: "eigen1", name: "Herbstferien", von: "2026-10-12", bis: "2026-10-24" }], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  return z;
}
const datei = (freieZeiten, termine, geloescht = []) => ({ erstellt: "2026-12-08T10:00:00Z", schuljahr: { id: "tw-sj", name: "2026/27" }, kurse: [], stundenraster: [], stundenplaene: [], freieZeiten, termine, ausfaelle: [], klassenarbeiten: [], geloescht });
const herbst = (id) => ({ id, art: "ferien", name: "Herbstferien", von: "2026-10-12", bis: "2026-10-24" });
const termin = (id, titel = "Elternsprechtag") => ({ id, titel, art: "sonstiges", datum: "2026-11-20", ende: "2026-11-20", ganztaegig: true, von: "", bis: "", kursId: null, sperrt: false });
const anwenden = (z, d) => tw.anwenden(z, "sj", d, { jetztIso: "2026-12-08T10:00:00Z" });

// Datei zweimal einlesen → beim zweiten Mal keine Neuerungen
let z = stand();
const d1 = datei([herbst("h1")], [termin("t1")]);
anwenden(z, d1);
gleich("Zweites Einlesen derselben Datei: keine Neuerungen", tw.vorschau(z, z.schuljahre[0], d1).nichtsZuTun, true);
// Andere ID, gleicher Inhalt → derselbe Eintrag (verknüpft), nicht neu
const d2 = datei([herbst("h2")], [termin("t2", "  ELTERNSPRECHTAG ")]);
const v2 = tw.vorschau(z, z.schuljahre[0], d2);
gleich("Andere ID, gleicher Inhalt: nicht neu (nur die Schreibweise des Titels gilt als Änderung)", [v2.summe.neu, v2.summe.geaendert], [0, 1]);
anwenden(z, d2);
gleich("… nur einmal vorhanden, jetzt mit der neuen ID", [Object.keys(z.tw.jahre.sj.freieZeiten), Object.keys(z.tw.jahre.sj.termine)], [["h2"], ["t2"]]);
// Doppelt in derselben Datei → nur einmal
z = stand();
anwenden(z, datei([herbst("a"), herbst("b")], []));
gleich("Doppelt in einer Datei: nur einmal übernommen", Object.keys(z.tw.jahre.sj.freieZeiten).length, 1);
// Gelöscht
anwenden(z, datei([], [], [{ art: "freieZeiten", id: "a" }]));
gleich("ID in „geloescht“ → entfernt", Object.keys(z.tw.jahre.sj.freieZeiten).length, 0);
// Vorhandene Doppelungen aufräumen: zwei Herbstferien mit verschiedenen IDs + eigene Herbstferien
z = stand();
z.tw = tw.leererBereich();
z.tw.jahre.sj = { freieZeitenAktiv: true, freieZeiten: { x1: herbst("x1"), x2: herbst("x2") }, termine: { t1: termin("t1"), t2: termin("t2") }, stundenplaene: {}, ausfaelle: {}, klassenarbeiten: {} };
const funde = tw.doppelteFinden(z);
gleich("Aufräumen findet: Herbstferien doppelt, Termin doppelt, eigene Herbstferien", [...new Set(funde.map((x) => x.art))].sort(), ["eigeneFerien", "freieZeiten", "termine"]);
gleich("Vor der Bestätigung wird nichts gelöscht", [Object.keys(z.tw.jahre.sj.freieZeiten).length, z.schuljahre[0].ferien.length], [2, 1]);
const kopie = structuredClone(z);
tw.doppelteEntfernen(kopie, funde);
gleich("Nach Bestätigung: je ein Eintrag, eigene doppelte Ferien weg", [Object.keys(kopie.tw.jahre.sj.freieZeiten).length, Object.keys(kopie.tw.jahre.sj.termine).length, kopie.schuljahre[0].ferien.length], [1, 1, 0]);
gleich("Danach keine Doppelungen mehr", tw.doppelteFinden(kopie).length, 0);
// Noteneintragung erkennen
gleich("Noteneintragung: Art oder Titel", [tw.istNoteneintragung({ art: "noteneintragung", titel: "x" }), tw.istNoteneintragung({ titel: "Notenschluss Q1" }), tw.istNoteneintragung({ titel: "Noten eintragen bis 12 Uhr" }), tw.istNoteneintragung({ titel: "Zeugniskonferenz" })], [true, true, true, false]);
// Eigene Noteneintragung + gleiche aus TW → verknüpft (nur ein Termin)
z = stand();
z.eigeneTermine = [{ id: "e1", art: "noteneintragung", titel: "Noteneintragung", datum: "2027-01-22" }];
anwenden(z, datei([], [{ ...termin("n1", "Noteneintragung HJ 1"), datum: "2027-01-22", ende: "2027-01-22" }]));
gleich("Eigene Noteneintragung mit TW-Termin verknüpft", z.eigeneTermine[0].twId, "n1");

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
