// Automatische Tests: Quartalsnote (bereits vergeben), Leistungstypen, Angaben/Filter, Belegung (Nachtrag 09.12.).
// Nur erfundene Daten.
globalThis.self = globalThis;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const n = await import("../../js/speicher/noten.js");
const ns = await import("../../js/speicher/notensperre.js");
const lt = await import("../../js/speicher/leistungstypen.js");
const mk = await import("../../js/funktionen/merkmale.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const frisch = (z) => JSON.parse(JSON.stringify(z));
function stand({ jahrgang = "8", kursart = "Hauptfach", bereiche = [{ id: "muendlich", name: "Mündlich", prozent: 50, art: "muendlich" }, { id: "tests", name: "Tests", prozent: 50, art: "frei" }], schriftlich = 0 } = {}) {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "Testkurs", jahrgang, kursart, farbe: "course-01", noten: { schriftlich, jahr: "hj2", bereiche } }];
  z.personen = ["a", "b", "c", "d", "e"].map((id, i) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), geschlecht: i % 2 ? "w" : "m", klassen: { sj: i < 3 ? "8A" : "8B" }, kontakte: [] }));
  z.zugehoerigkeiten = z.personen.map((p, i) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-01", bis: null, ...(i < 2 ? { niveau: "G" } : { niveau: "E" }) }));
  z.unterricht = { sj: {} };
  return z;
}
const smiley = (z, datum, pid, stufe) => {
  const k = `k|${datum}|1`;
  (z.unterricht.sj[k] = z.unterricht.sj[k] || { kurs: "k", datum, stunden: [1], eintraege: {} }).eintraege[pid] = { leistung: String(stufe) };
};

// 1. Quartalsnote (bereits vergeben)
let z = stand();
smiley(z, "2026-09-10", "a", 1); // Q1 berechnet wäre 1
smiley(z, "2026-11-20", "a", 3); // Q2
let d = frisch(z);
const anzahl = ns.uebernehmen(d, "k", "q1", Object.fromEntries(["a", "b", "c", "d", "e"].map((p) => [p, { anzeige: "2−" }])), new Date("2026-10-20T10:00:00Z"));
z = frisch(d);
let e = n.ergebnisFuer(z, "k", "q1", "a");
gleich("5 übernommen; Zeitraumnote = eingetragene Note, gesperrt, „übernommen“", [anzahl, e.gesperrt.anzeige, e.gesamt.wert, e.gesperrt.uebernommen, e.gesperrt.abweichung], [5, "2−", 2.3, true, false]);
gleich("Halbjahr: Durchschnitt aus übernommener Q1 (2,3) und berechneter Q2 (3)", n.ergebnisFuer(z, "k", "h1", "a").gesamt.wert, (2.3 + 3) / 2);
gleich("Halbjahr ohne Q2-Noten: übernommene Note allein", n.ergebnisFuer(z, "k", "h1", "b").gesamt.wert, 2.3);
d = frisch(z);
ns.aufheben(d, "k", "q1", "a", new Date());
z = frisch(d);
gleich("Sperre aufgehoben → wieder berechnet", n.ergebnisFuer(z, "k", "q1", "a").gesamt.wert, 1);

// 2. Leistungstypen
z = stand();
const projekt = lt.typenFuer(z, z.kurse[0]).find((t) => t.name === "Projekt");
gleich("Sek I: Startausstattung (11 Typen), Projekt Gewicht 2", [lt.typenFuer(z, z.kurse[0]).length, projekt.gewicht], [11, 2]);
gleich("Projekt → Bereich „Tests“ (sonstige Mitarbeit) im Kurs", lt.bereichFuer(z.kurse[0], projekt), "tests");
z.leistungen = [{ id: "p1", kurs: "k", bereich: "tests", typ: projekt.id, titel: "Projekt", datum: "2026-09-15", gewicht: 2, eintraege: { a: { note: "1" } } }, { id: "t1", kurs: "k", bereich: "tests", titel: "Test", datum: "2026-09-16", gewicht: 1, eintraege: { a: { note: "4" } } }];
gleich("Gewichtung fließt in die zentrale Berechnung ((1×2 + 4) / 3 = 2)", n.ergebnisFuer(z, "k", "q1", "a").bereiche.tests.wert, 2);
d = frisch(z);
const hv = lt.typAnlegen(d, { name: "Hörverstehen", stufe: "I", bereich: "somi", gewicht: 1 });
lt.typSetzen(d, hv.id, { name: "Hörverstehen 2" });
lt.typSetzen(d, hv.id, { ausgeblendet: true });
gleich("Eigener Typ: angelegt, umbenannt, ausgeblendet", [lt.typ(d, hv.id).name, lt.typenFuer(d, d.kurse[0]).some((t) => t.id === hv.id)], ["Hörverstehen 2", false]);
gleich("Benutzter Typ nicht löschbar, unbenutzter schon", [lt.typLoeschen(d, projekt.id), lt.typLoeschen(d, hv.id)], [false, true]);
gleich("Sek II: Klausur, Facharbeit …", lt.typenFuer(z, { jahrgang: "Q1" }).map((t) => t.name), ["Klausur", "Facharbeit", "Projekt", "Präsentation/Referat", "Protokoll", "Sonstiges"]);

// 4. Angaben unter dem Namen
z = stand();
gleich("Sek I: „G · 8A“", mk.angabenText(z, z.kurse[0], z.personen[0], z.zugehoerigkeiten[0]), "G · 8A");
const z2 = stand({ jahrgang: "Q1", kursart: "Leistungskurs" });
z2.personen[0].klassen.sj = "Q1-2";
z2.zugehoerigkeiten[0].belegung = "LK1";
gleich("Sek II: „LK1 · Q1-2“", mk.angabenText(z2, z2.kurse[0], z2.personen[0], z2.zugehoerigkeiten[0]), "LK1 · Q1-2");

// 5. Filter: G und w; Leistung; Status
z = stand();
smiley(z, "2026-09-10", "a", 5);
smiley(z, "2026-09-10", "b", 1);
const props = (p) => mk.eigenschaften(z, p, { kurs: z.kurse[0], zeitraum: "q1", sj: z.schuljahre[0] });
const filter = (wahl) => z.personen.filter((p) => mk.passt({ wahl }, props(p))).map((p) => p.id);
gleich("G und w → nur b", filter({ niveau: new Set(["G"]), geschlecht: new Set(["w"]) }), ["b"]);
gleich("E oder G (innerhalb einer Gruppe „oder“)", filter({ niveau: new Set(["E", "G"]) }).length, 5);
gleich("Leistung 5–6 → a", filter({ leistung: new Set(["56"]) }), ["a"]);
gleich("Leistung „noch keine Note“", filter({ leistung: new Set(["keine"]) }), ["c", "d", "e"]);
gleich("Klasse 8B", filter({ klasse: new Set(["8B"]) }), ["d", "e"]);
d = frisch(z);
ns.sperren(d, z, "k", "q1", ["b"], new Date());
const zs = frisch(d);
gleich("Status „noch nicht eingetragen“", zs.personen.filter((p) => mk.passt({ wahl: { status: new Set(["offen"]) } }, mk.eigenschaften(zs, p, { kurs: zs.kurse[0], zeitraum: "q1", sj: zs.schuljahre[0] }))).map((p) => p.id), ["a", "c", "d", "e"]);

// 8. Belegung: Migration und Klausuren
const alt = { ...stand({ jahrgang: "Q1", kursart: "Grundkurs", schriftlich: 50 }), formatVersion: 25 };
alt.zugehoerigkeiten[0].belegung = "Schriftlich";
alt.zugehoerigkeiten[1].belegung = "Mündlich";
alt.zugehoerigkeiten[2].belegung = "S";
alt.zugehoerigkeiten[3].belegung = "M";
alt.zugehoerigkeiten[4].belegung = "AB4";
delete alt.einstellungen.noten.leistungstypen;
delete alt.einstellungen.noten.klausuren;
const neu = f.aufAktuellenStand(alt);
gleich("Migration: Schriftlich/S → GKS, Mündlich/M → GKM, AB4 bleibt", neu.zugehoerigkeiten.map((x) => x.belegung), ["GKS", "GKM", "GKS", "GKM", "AB4"]);
gleich("Klausuren schreiben wie bisher (alle außer GKM)", n.schriftlichTeilnehmer(neu, "k").mit.map((p) => p.id), ["a", "c", "e"]);
neu.einstellungen.noten.klausuren = { ...neu.einstellungen.noten.klausuren, AB4: false };
gleich("Einstellung: AB4 schreibt keine Klausur", n.schriftlichTeilnehmer(frisch(neu), "k").mit.map((p) => p.id), ["a", "c"]);
gleich("Format 26 mit Leistungstypen", [neu.formatVersion, neu.einstellungen.noten.leistungstypen.length > 10], [f.FORMAT_VERSION, true]);
gleich("Neue Person im LK: Belegung LK1", (() => {
  const zz = frisch(stand({ jahrgang: "Q1", kursart: "Leistungskurs" }));
  m.inKursAufnehmen(zz, "k", "neu", "2026-09-01");
  return zz.zugehoerigkeiten.find((x) => x.person === "neu").belegung;
})(), "LK1");

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
