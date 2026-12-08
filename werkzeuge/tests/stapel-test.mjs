// Automatische Tests: Korrektur schnell anlegen und Noten direkt zuweisen (Stapel-Durchgang). Nur erfundene Daten.
globalThis.self = globalThis;
// Kleine Ersatz-Umgebung für Module, die beim Laden auf „document“ zugreifen (es wird nichts angezeigt)
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const f = await import("../../js/speicher/format.js");
const korr = await import("../../js/speicher/korrekturen.js");
const n = await import("../../js/speicher/noten.js");
const a = await import("../../js/speicher/aufgaben.js");
const kt = await import("../../js/funktionen/korrekturtracker.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
function stand(jahrgang = "8") {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "8A Englisch", jahrgang, kursart: "Hauptfach", farbe: "course-01", noten: f.standardNoten({ jahrgang, kursart: "Hauptfach" }) }];
  z.personen = ["A", "B", "C", "D", "E"].map((x) => ({ id: "p" + x, vorname: "Testkind", nachname: x, klassen: { sj: "8A" } }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-03", bis: null, belegung: jahrgang === "Q1" ? "S" : undefined }));
  z.leistungen = [{ id: "l", kurs: "k", bereich: "schriftlich", titel: "Klassenarbeit 2", datum: "2026-12-08", gewicht: 1, eintraege: {}, korrektur: korr.neueKorrektur(z, z.kurse[0], { angelegt: "x" }) }];
  return z;
}
const z = stand();
const l = () => z.leistungen[0];
const naechste = (nach, ausser) => (kt.naechsteOffenePerson(z, l(), nach, ausser) || {}).id || null;
gleich("2. Neue Korrektur ist eine schriftliche Leistung (in der Notentabelle)", [l().bereich, !!l().korrektur], ["schriftlich", true]);
gleich("4. Erste offene Person im Stapel", naechste(null), "pA");
korr.noteSetzen(l(), "pA", "2−");
gleich("4. Note „2−“ → korrigiert, Note in der Leistung, weiter zur nächsten", [korr.stand(l().eintraege.pA), l().eintraege.pA.note, naechste("pA")], ["korrigiert", "2−", "pB"]);
n.eintragSetzen(l(), "pB", { nachschreiben: true });
korr.noteSetzen(l(), "pC", "3");
gleich("5. „nachschreiben“ zählt nicht als offen; überspringen lässt aus", [naechste("pA"), naechste("pC", new Set(["pD"]))], ["pD", "pE"]);
korr.noteSetzen(l(), "pD", "1+");
const fo = korr.fortschritt(z, l());
gleich("5. Fortschritt stimmt (3 korrigiert, 1 nachschreiben, 1 offen)", [fo.korrigiert, fo.nachschreiben ?? fo.fehlt ?? null, fo.offen], [3, fo.nachschreiben ?? fo.fehlt ?? null, 1]);
gleich("Nach der letzten offenen Person: keine weitere", naechste("pE", new Set(["pE"])), null);
korr.noteSetzen(l(), "pA", "2");
gleich("7. Vorhandene Note ändern", l().eintraege.pA.note, "2");
// Sek II: Notenauswahl zeigt Punkte (Kurs ist Sek II)
const z2 = stand("Q1");
gleich("6. Sek-II-Kurs: Punkte 15–0 (istSekII)", (await import("../../js/speicher/modell.js")).istSekII(z2.kurse[0]), true);
// 9. Aufgabe für Teacher Workspace, auch ohne Rückgabetermin
const aufg = a.berechnen(z).filter((x) => x.art === "korrektur");
gleich("9. Jede Korrektur ergibt eine Aufgabe (ohne Rückgabe ohne Datum)", aufg.map((x) => [x.id, x.faelligAm, x.erledigt]), [["na-aufgabe-korrektur-l", null, false]]);
gleich("10. Keine Schülernamen im Aufgabentext", aufg.some((x) => /Testkind|pA/.test(x.text)), false);
console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
