// Automatische Tests: Bereich „Sonstige Leistungen“ (Nachtrag 16.12.). Nur erfundene Daten.
// Starten:  node werkzeuge/tests/sonstige-test.mjs
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const lt = await import("../../js/speicher/leistungstypen.js");
const n = await import("../../js/speicher/noten.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = typeof soll === "number" ? Math.abs(ist - soll) < 0.005 : JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// ---------- Umstellung 31 → 32 ----------
const alteTypen = f.standardLeistungstypen().map((t) => ({ ...t, bereich: t.bereich === "sonstige" ? "somi" : t.bereich }));
alteTypen.push({ id: "eigen", name: "Hörverstehen", stufe: "I", bereich: "somi", gewicht: 1, ausgeblendet: false });
alteTypen.find((t) => t.id === "plakat").bereich = "schriftlich"; // selbst geändert → bleibt
const alt = {
  formatVersion: 31,
  einstellungen: { noten: { leistungstypen: alteTypen } },
  schuljahre: [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-06-25", halbjahr2: "2027-02-01", ferien: [], freieTage: [] }],
  kurse: [
    { id: "k", schuljahr: "sj", name: "8A Englisch", jahrgang: "8", noten: { schriftlich: 50, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündliche Mitarbeit", prozent: 50, art: "muendlich" }, { id: "t", name: "Tests", prozent: 30, art: "frei" }, f.EVA_BEREICH(20)] } },
    { id: "k2", schuljahr: "sj", name: "8B Englisch", jahrgang: "8", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündliche Mitarbeit", prozent: 70, art: "muendlich" }, { id: "s", name: "Sonstige Leistungen", prozent: 30, art: "frei" }] } },
  ],
  personen: [{ id: "a", vorname: "A", nachname: "Test" }],
  zugehoerigkeiten: [{ id: "za", kurs: "k", person: "a", seit: "2026-08-03", bis: null }],
  leistungen: [
    { id: "L1", kurs: "k", bereich: "t", typ: "test", titel: "Test 1", datum: "2026-09-10", gewicht: 1, eintraege: { a: { note: "2" } } },
    { id: "L2", kurs: "k", bereich: "t", typ: "projekt1", titel: "Projekt", datum: "2026-09-20", gewicht: 2, eintraege: { a: { note: "4" } } },
  ],
};
const neu = f.aufAktuellenStand(structuredClone(alt));
gleich("Datenformat aktuell", neu.formatVersion, f.FORMAT_VERSION);
gleich("Kurs bekommt „Sonstige Leistungen“ mit 0 % vor EVA", neu.kurse[0].noten.bereiche.map((b) => `${b.name}:${b.prozent}${b.sonstige ? "*" : ""}`), ["Mündliche Mitarbeit:50", "Tests:30", "Sonstige Leistungen:0*", "EVA / OLZ / Hausaufgaben:20"]);
gleich("Vorhandener Bereich gleichen Namens wird gekennzeichnet (kein zweiter)", neu.kurse[1].noten.bereiche.map((b) => `${b.id}${b.sonstige ? "*" : ""}`), ["muendlich", "s*"]);
const typBereich = (id) => neu.einstellungen.noten.leistungstypen.find((t) => t.id === id).bereich;
gleich("Projekt, Präsentation, Portfolio → sonstige", ["projekt1", "praes1", "portfolio", "projekt2", "protokoll"].map(typBereich), ["sonstige", "sonstige", "sonstige", "sonstige", "sonstige"]);
gleich("Test, Vokabeltest bleiben Tests", ["test", "voka", "lzk"].map(typBereich), ["somi", "somi", "somi"]);
gleich("Selbst geänderte und eigene Typen bleiben", [typBereich("plakat"), typBereich("eigen")], ["schriftlich", "somi"]);
gleich("Vorhandene Leistungen bleiben im Bereich", neu.leistungen.map((l) => l.bereich), ["t", "t"]);
const vorher = n.berechneKurs({ ...structuredClone(alt), formatVersion: 32, einstellungen: neu.einstellungen }, "k", "h1").personen.get("a").gesamt.wert;
gleich("Gesamtnote unverändert", n.berechneKurs(neu, "k", "h1").personen.get("a").gesamt.wert, vorher);
gleich("Alte Sicherung (Version 1) läuft durch", f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} }).formatVersion, f.FORMAT_VERSION);

// ---------- Zuordnung beim Anlegen ----------
const kurs = neu.kurse[0];
gleich("Projekt → Sonstige Leistungen", lt.bereichFuer(kurs, lt.typ(neu, "projekt1")), "sonstige");
gleich("Test → Tests", lt.bereichFuer(kurs, lt.typ(neu, "test")), "t");
gleich("Klassenarbeit → schriftlich", lt.bereichFuer(kurs, lt.typ(neu, "ka")), "schriftlich");
gleich("Falsch einsortiert: das Projekt", lt.falschEinsortiert(neu, kurs).map((l) => l.id), ["L2"]);
const ohne = { ...kurs, noten: { ...kurs.noten, bereiche: kurs.noten.bereiche.map((b) => (b.sonstige ? { ...b, ausgeblendet: true } : b)) } };
gleich("Bereich ausgeblendet → Projekt fällt auf Tests zurück", lt.bereichFuer(ohne, lt.typ(neu, "projekt1")), "t");
const neuKurs = { jahrgang: "8", kursart: "Hauptfach" };
neuKurs.noten = f.standardNoten(neuKurs);
gleich("Neuer Kurs: Präsentation → Sonstige Leistungen", lt.bereichFuer(neuKurs, lt.typ(neu, "praes1")), "sonstige");
gleich("Neuer Kurs: Vokabeltest → Tests", lt.bereichFuer(neuKurs, lt.typ(neu, "voka")), neuKurs.noten.bereiche[1].id);

// Verschieben ändert die Note in den richtigen Bereich
const verschoben = structuredClone(neu);
verschoben.kurse[0].noten.bereiche = [{ id: "muendlich", name: "Mündliche Mitarbeit", prozent: 0, art: "muendlich" }, { id: "t", name: "Tests", prozent: 50, art: "frei" }, { ...f.SONSTIGE_BEREICH(50) }];
verschoben.leistungen.find((l) => l.id === "L2").bereich = "sonstige";
const r = n.berechneKurs(verschoben, "k", "h1").personen.get("a").bereiche;
gleich("Nach dem Verschieben: Tests 2, Sonstige Leistungen 4", [r.t.wert, r.sonstige.wert], [2, 4]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
