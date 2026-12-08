// Automatische Tests: Ausfälle aus Teacher Workspace (sperrende Termine, ausfaelle) – Nachtrag.
// Nur erfundene Daten. Starten:  node werkzeuge/tests/ausfall-test.mjs
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const b = await import("../../js/speicher/bewertung.js");
const tw = await import("../../js/speicher/tw.js");
const av = await import("../../js/speicher/twausfaelle.js");
const eh = await import("../../js/speicher/erinnerungheute.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const raster = [["08:00", "08:45"], ["08:50", "09:35"], ["09:50", "10:35"], ["10:40", "11:25"], ["11:40", "12:25"], ["12:30", "13:15"], ["13:30", "14:15"], ["14:20", "15:05"]].map(([von, bis], i) => ({ nr: i + 1, von, bis }));
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: raster, stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k1", schuljahr: "sj", name: "8A Englisch", kuerzel: "8A E", jahrgang: "8", kursart: "Hauptfach", farbe: "course-01" }, { id: "k2", schuljahr: "sj", name: "Q1 Bio", kuerzel: "Q1 B", jahrgang: "Q1", kursart: "Grundkurs", farbe: "course-02" }];
  z.personen = [{ id: "p", vorname: "Testkind", nachname: "A", klassen: {} }];
  z.zugehoerigkeiten = [{ id: "zu", kurs: "k1", person: "p", seit: "2026-08-03", bis: null }];
  const felder = {};
  for (const tag of [1, 2, 3, 4, 5]) { felder[`${tag}-1`] = { kurs: "k1" }; felder[`${tag}-2`] = { kurs: "k1" }; felder[`${tag}-3`] = { kurs: "k2" }; felder[`${tag}-7`] = { kurs: "k2" }; }
  z.schuljahre[0].stundenplaene = [{ id: "plan", gueltigAb: "2026-08-03", felder }];
  z.unterricht = { sj: {} };
  z.tw = tw.leererBereich();
  z.tw.kurse = { "tw-k1": { ziel: "k1" }, "tw-k2": { ziel: "k2" } };
  return z;
}
const datei = (termine = [], ausfaelle = [], geloescht = []) => ({ erstellt: "2026-12-08T10:00:00Z", schuljahr: { id: "x", name: "2026/27" }, kurse: [], stundenraster: [], stundenplaene: [], freieZeiten: [], termine, ausfaelle, klassenarbeiten: [], geloescht });
const termin = (id, o) => ({ id, titel: "Wandertag", art: "sonstiges", datum: "2026-12-10", ende: "2026-12-10", ganztaegig: true, von: "", bis: "", kursId: null, sperrt: true, stunden: [], ...o });
const aus = (z, iso) => b.stundenEinesTages(z, iso).stunden.map((s) => `${s.kurs}:${s.stunden.join("-")}:${s.ausfallTw ? s.ausfallTw.grund : "–"}`);
const ein = (z, d) => tw.anwenden(z, "sj", d, { jetztIso: "x" });

// 1. Ganztägig
let z = stand();
ein(z, datei([termin("t1")]));
gleich("1. Ganztägiger Wandertag: alle Stunden ausgefallen, Grund", aus(z, "2026-12-10"), ["k1:1-2:Wandertag", "k2:3:Wandertag", "k2:7:Wandertag"]);
gleich("1. Andere Tage normal", aus(z, "2026-12-09").every((x) => x.endsWith("–")), true);
// 2. Mit Uhrzeit 13:00–15:00
z = stand();
ein(z, datei([termin("t2", { ganztaegig: false, von: "13:00", bis: "15:00", titel: "Konferenz" })]));
gleich("2. 13:00–15:00: nur die überschneidenden Stunden", aus(z, "2026-12-10"), ["k1:1-2:–", "k2:3:–", "k2:7:Konferenz"]);
// 3. Mit kursId
z = stand();
ein(z, datei([termin("t3", { kursId: "tw-k1", titel: "Exkursion" })]));
gleich("3. kursId: nur dieser Kurs", aus(z, "2026-12-10"), ["k1:1-2:Exkursion", "k2:3:–", "k2:7:–"]);
// 4. Mehrtägig über ein Wochenende (Fr 11.12. – Mo 14.12.)
z = stand();
ein(z, datei([termin("t4", { datum: "2026-12-11", ende: "2026-12-14", titel: "Klassenfahrt" })]));
gleich("4. Mehrtägig: Fr und Mo ausgefallen, Wochenende hat keine Stunden", [aus(z, "2026-12-11")[0], aus(z, "2026-12-12").length, aus(z, "2026-12-14")[0], aus(z, "2026-12-15")[0]], ["k1:1-2:Klassenfahrt", 0, "k1:1-2:Klassenfahrt", "k1:1-2:–"]);
// Feld stunden
z = stand();
ein(z, datei([termin("t5", { stunden: [3], titel: "Sportfest" })]));
gleich("Feld stunden: genau diese Stunden", aus(z, "2026-12-10"), ["k1:1-2:–", "k2:3:Sportfest", "k2:7:–"]);
// 5. ausfaelle
z = stand();
ein(z, datei([], [{ id: "a1", kursId: "tw-k1", datum: "2026-12-10", stunden: [1, 2], grund: "Krank" }]));
gleich("5. Eintrag in ausfaelle: genau diese Stunden", aus(z, "2026-12-10"), ["k1:1-2:Krank", "k2:3:–", "k2:7:–"]);
// 6. Doch stattgefunden bleibt nach erneutem Einlesen
z = stand();
const d6 = datei([termin("t1")]);
ein(z, d6);
const s6 = b.stundenEinesTages(z, "2026-12-10").stunden[0];
z.unterricht.sj[s6.kennung] = { kurs: s6.kurs, datum: s6.datum, stunden: s6.stunden, eintraege: {}, stattgefunden: true };
ein(z, d6);
gleich("6. „Doch stattgefunden“ bleibt nach erneutem Einlesen", aus(z, "2026-12-10")[0], "k1:1-2:–");
gleich("6. … zählt dann als offen (nicht ausgefallen)", b.stundenStatus(z, b.stundenEinesTages(z, "2026-12-10").stunden[0]), "offen");
// 7. Verschoben
z = stand();
ein(z, datei([termin("t1")]));
ein(z, datei([termin("t1", { datum: "2026-12-17", ende: "2026-12-17" })]));
gleich("7. Verschoben: alter Tag normal, neuer Tag ausgefallen", [aus(z, "2026-12-10")[0], aus(z, "2026-12-17")[0]], ["k1:1-2:–", "k1:1-2:Wandertag"]);
// 8. Gelöscht bzw. sperrt false
ein(z, datei([], [], [{ art: "termine", id: "t1" }]));
gleich("8. Gelöscht: Ausfälle aufgehoben", aus(z, "2026-12-17")[0], "k1:1-2:–");
z = stand();
ein(z, datei([termin("t1")]));
ein(z, datei([termin("t1", { sperrt: false })]));
gleich("8. sperrt false: aufgehoben", aus(z, "2026-12-10")[0], "k1:1-2:–");
// 9. Stunde mit Zwischenstand bleibt, Hinweis in der Vorschau
z = stand();
const s9 = b.stundenEinesTages(z, "2026-12-10").stunden[0];
z.unterricht.sj[s9.kennung] = { kurs: s9.kurs, datum: s9.datum, stunden: s9.stunden, eintraege: { p: { leistung: "2" } } };
const v9 = av.ausfallVorschau(z, "sj", datei([termin("t1")]));
gleich("9. Vorschau: 2 neue Ausfälle, 1 Stunde mit Einträgen bleibt", [v9.neu.length, v9.bleibt.length, v9.bleibt[0].text, v9.sperrend], [2, 1, "8A E, Do 10.12., 1.–2. Std.", 1]);
gleich("9. Gruppen-Zeile", v9.gruppen.map((g) => g.text), ["Wandertag (Do 10.12.)"]);
ein(z, datei([termin("t1")]));
gleich("9. Nach dem Einlesen: Stunde mit Einträgen nicht ausgefallen, nichts gelöscht", [aus(z, "2026-12-10")[0], !!z.unterricht.sj[s9.kennung].eintraege.p], ["k1:1-2:–", true]);
// 10. Ausgefallen nicht offen, Sternenlinie grau
z = stand();
ein(z, datei([termin("t1")]));
const st = eh.sterneAm(z, "2026-12-10", new Date("2026-12-10T16:00:00"));
gleich("10. „Wie lief's heute?“: alle Sterne ausgefallen, keine Erinnerung", [st.map((x) => x.zustand), eh.automatischFaellig(z, new Date("2026-12-10T16:00:00"), {})], [["ausgefallen", "ausgefallen", "ausgefallen"], false]);
gleich("10. Nicht in den offenen Stunden", b.offeneStunden(z, new Date("2026-12-10T16:00:00"), 1).length, 0);
// 11. Dieselbe Datei zweimal
z = stand();
const d11 = datei([termin("t1")]);
ein(z, d11);
const v11 = av.ausfallVorschau(z, "sj", d11);
gleich("11. Zweimal dieselbe Datei: keine neuen Ausfälle, keine Neuerungen", [v11.neu.length, tw.vorschau(z, z.schuljahre[0], d11).nichtsZuTun], [0, true]);
// Datenformat 21
gleich("Datenformat 21, nichts verloren", f.aufAktuellenStand({ formatVersion: 20, einstellungen: {}, unterricht: { sj: { x: { stattgefunden: true } } } }).unterricht.sj.x.stattgefunden, true);
console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
