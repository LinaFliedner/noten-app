// Automatische Tests: Anwesenheit am Tag der Arbeit, Arbeiten ohne Namen, Zuordnen (Nachtrag 11.12.). Nur erfundene Daten.
globalThis.self = globalThis;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, toggle() {} } }, createElement: () => ({ style: {}, setAttribute() {}, append() {}, addEventListener() {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), visibilityState: "visible" };
globalThis.window ??= globalThis;
globalThis.window.addEventListener ??= () => {};
globalThis.navigator ??= { userAgent: "node" };
const f = await import("../../js/speicher/format.js");
const n = await import("../../js/speicher/noten.js");
const korr = await import("../../js/speicher/korrekturen.js");
const ab = await import("../../js/speicher/abgabe.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const IDS = ["a", "b", "c", "d", "e"];
function stand({ mitStunde = false } = {}) {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "Testkurs", jahrgang: "8", kursart: "Hauptfach", farbe: "course-01", noten: { schriftlich: 50, jahr: "hj2", bereiche: [{ id: "m", name: "Mündlich", prozent: 100, art: "muendlich" }] } }];
  z.personen = IDS.map((id) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), klassen: { sj: "8A" }, kontakte: [] }));
  z.zugehoerigkeiten = IDS.map((id) => ({ id: "z" + id, kurs: "k", person: id, seit: "2026-08-01", bis: null }));
  z.unterricht = { sj: mitStunde ? { "k|2026-12-10|1": { kurs: "k", datum: "2026-12-10", stunden: [1], eintraege: {} } } : {} };
  const l = { id: "l", kurs: "k", bereich: "schriftlich", titel: "Arbeit", datum: "2026-12-10", gewicht: 1, eintraege: {}, korrektur: korr.neueKorrektur(z, z.kurse[0]) };
  z.leistungen = [l];
  return z;
}
const frisch = (z) => JSON.parse(JSON.stringify(z));
const anwenden = (z, aend) => {
  const plan = ab.anwesenheitPlan(z, z.leistungen[0], aend);
  plan.korrektur(z.leistungen[0].korrektur);
  for (const s of plan.stunden) {
    const neu = s.fn(structuredClone(z.unterricht.sj[s.stunde.kennung] || null));
    if (neu) z.unterricht.sj[s.stunde.kennung] = neu;
    else delete z.unterricht.sj[s.stunde.kennung];
  }
};

// Datenformat 27 → 28
const alt = { ...stand(), formatVersion: 27 };
alt.leistungen[0].korrektur = { aufgaben: [], stapel: [], ausgenommen: [], schluessel: [] };
alt.leistungen[0].eintraege = { a: { note: "2" } };
const neu = f.aufAktuellenStand(alt);
gleich("Format 28: Felder ergänzt, Noten unverändert", [neu.formatVersion, neu.leistungen[0].korrektur.anwesenheit, neu.leistungen[0].korrektur.ohneNamen, neu.leistungen[0].korrektur.eingesammelt, neu.leistungen[0].eintraege.a.note], [f.FORMAT_VERSION, {}, [], null, "2"]);

// Ohne Stunde: „fehlt“ in der Korrektur
let z = stand();
gleich("Ohne Anwesenheit: alle offen, nicht erfasst", [IDS.map((p) => ab.status(z, z.leistungen[0], p)), ab.anwesenheitErfasst(z, z.leistungen[0])], [IDS.map(() => "offen"), false]);
anwenden(z, ab.alleAnwesend(z, z.leistungen[0]));
anwenden(z, { b: "f", c: "f" });
gleich("Alle anwesend, zwei fehlen", IDS.map((p) => ab.status(z, z.leistungen[0], p)), ["mitgeschrieben", "fehlt", "fehlt", "mitgeschrieben", "mitgeschrieben"]);
anwenden(z, { c: "m" });
gleich("Zweiter Tipp → wieder mitgeschrieben", ab.status(z, z.leistungen[0], "c"), "mitgeschrieben");

// Mit Stunde: dieselbe Angabe wie in der Schnellbewertung
z = stand({ mitStunde: true });
anwenden(z, { b: "f" });
gleich("„fehlt“ steht in der Unterrichtsstunde (Schnellbewertung), nicht doppelt in der Korrektur", [z.unterricht.sj["k|2026-12-10|1"].eintraege.b.anwesenheit, z.leistungen[0].korrektur.anwesenheit.b], ["f", undefined]);
z.unterricht.sj["k|2026-12-10|1"].eintraege.d = { anwesenheit: "f" }; // in der Schnellbewertung gesetzt
gleich("Fehlt aus der Schnellbewertung → in der Korrektur „fehlt“", ab.status(z, z.leistungen[0], "d"), "fehlt");
anwenden(z, ab.alleAnwesend(z, z.leistungen[0]));
gleich("„Alle anwesend“ lässt Fehlende aus der Schnellbewertung stehen", [ab.status(z, z.leistungen[0], "d"), ab.status(z, z.leistungen[0], "a")], ["fehlt", "mitgeschrieben"]);
anwenden(z, { b: "m" });
gleich("Zurück auf mitgeschrieben entfernt „fehlt“ auch in der Stunde", z.unterricht.sj["k|2026-12-10|1"].eintraege.b, undefined);

// Fehlende → nachschreiben
let d = frisch(z);
gleich("Alle Fehlenden auf nachschreiben", [ab.fehlendeNachschreiben(d, d.leistungen[0]), d.leistungen[0].eintraege.d.nachschreiben, ab.status(d, d.leistungen[0], "d")], [1, true, "nachschreiben"]);

// Arbeit ohne Namen: zählt nicht
z = stand();
anwenden(z, ab.alleAnwesend(z, z.leistungen[0]));
anwenden(z, { e: "f" });
d = frisch(z);
["a", "b"].forEach((p) => korr.noteSetzen(d.leistungen[0], p, "2"));
const arb = ab.arbeitAnlegen(d.leistungen[0]);
ab.arbeitAendern(d.leistungen[0], arb.id, (s, id) => korr.noteSetzen(s, id, "3"));
z = frisch(d);
gleich("Arbeit ohne Namen: Nummer 1, Note 3, zählt nicht im Notenspiegel", [arb.nr, ab.ohneNamen(z.leistungen[0])[0].eintrag.note, n.notenspiegel(z, z.leistungen[0]).anzahl, ab.zaehlung(z, z.leistungen[0]).ohneNamen], [1, "3", 2, 1]);
let v = ab.vorschlag(z, z.leistungen[0]);
gleich("Vorschlag: c und d kommen in Frage, a/b/e nicht", [v.inFrage.map((p) => p.id), v.vielleicht.length, v.nicht.map((x) => `${x.person.id}:${x.grund}`)], [["c", "d"], 0, ["a:benotet", "b:benotet", "e:fehlt"]]);
d = frisch(z);
korr.noteSetzen(d.leistungen[0], "c", "4");
v = ab.vorschlag(d, d.leistungen[0]);
gleich("Nach einer weiteren Note: passt nur auf d", v.inFrage.map((p) => p.id), ["d"]);
// Zuordnen und rückgängig
const vl = ab.zuordnen(d.leistungen[0], arb.id, "d", new Date("2026-12-12T10:00:00Z"));
gleich("Zugeordnet: Note bei d, Arbeit weg, Vermerk", [d.leistungen[0].eintraege.d.note, ab.ohneNamen(d.leistungen[0]).length, d.leistungen[0].korrektur.verlauf.length, n.notenspiegel(d, d.leistungen[0]).anzahl], ["3", 0, 1, 4]);
gleich("Verlaufstext", ab.verlaufText(d, vl), "Ohne Namen 1: ohne Namen abgegeben, Testkind D zugeordnet am 12.12.2026");
ab.zuordnungZurueck(d.leistungen[0], vl.id, new Date("2026-12-12T11:00:00Z"));
gleich("Rückgängig: d ohne Note, Arbeit wieder da, Vermerk bleibt", [d.leistungen[0].eintraege.d, ab.ohneNamen(d.leistungen[0]).length, !!d.leistungen[0].korrektur.verlauf[0].zurueck], [undefined, 1, true]);
// Ohne erfasste Anwesenheit: alle unter „Vielleicht“
z = stand();
v = ab.vorschlag(z, z.leistungen[0]);
gleich("Ohne Anwesenheit: Hinweis, alle unter „Vielleicht“", [v.erfasst, v.inFrage.length, v.vielleicht.length], [false, 0, 5]);
// Eingesammelt
z.leistungen[0].korrektur.eingesammelt = 4;
anwenden(z, ab.alleAnwesend(z, z.leistungen[0]));
const zl = ab.zaehlung(z, z.leistungen[0]);
gleich("Eingesammelt 4 · mitgeschrieben 5", [zl.eingesammelt, zl.mitgeschrieben], [4, 5]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
