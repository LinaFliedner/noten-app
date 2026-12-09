// Automatische Tests: „Welcher Sitzplan gilt?“ (Nachtrag „Sitzplan überall verknüpfen“). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const sp = await import("../../js/speicher/sitzplan.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const raum = (id, name, tische = true) => ({
  id, name, breite: 6, tiefe: 4, pult: null, geloescht: false,
  tische: tische ? [
    { id: `${id}-t1`, typ: "doppel", x: 0, y: 1, richtung: "h", plaetze: [`${id}-a`, `${id}-b`] },
    { id: `${id}-t2`, typ: "doppel", x: 3, y: 1, richtung: "h", plaetze: [`${id}-c`, `${id}-d`] },
    { id: `${id}-t3`, typ: "doppel", x: 0, y: 2, richtung: "h", plaetze: [`${id}-e`, `${id}-f`] },
  ] : [],
});
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01" }];
  z.raeume = [raum("c108a", "C 108"), raum("c108b", "C108"), raum("b204", "B204"), raum("leer", "D301", false)];
  for (const x of ["A", "B", "C", "D", "E"]) {
    const p = m.neuePerson({ vorname: "Testkind", nachname: x });
    p.id = "p" + x;
    z.personen.push(p);
    m.inKursAufnehmen(z, "k", p.id, "2026-08-01");
  }
  return z;
}
const v = (id, datum, belegung) => ({ id, gespeichert: `${datum}T08:00:00.000Z`, belegung });

// 1. Plan in „C 108“, Stunde in „C108“ (anderer Raum gleichen Namens)
let z = stand();
z.sitzplaene = [{ id: "s1", kurs: "k", raum: "c108a", versionen: [v("v1", "2026-09-01", { "c108a-a": "pA", "c108a-b": "pB" })] }];
let e = sp.sitzplanFuer("k", { raum: "c108b", datum: "2026-12-08" }, z);
gleich("„C 108“ = „C108“: Plan wird gefunden", [e.status, e.raum.id, e.andererRaum], ["ok", "c108a", false]);
gleich("Raumnamen: Leerzeichen, Bindestrich, Groß/klein egal", ["C108", "C 108", "c-108"].map(sp.raumSchluessel), ["c108", "c108", "c108"]);

// Stunde vor dem ersten Plan → der erste Plan gilt
e = sp.sitzplanFuer("k", { raum: "c108a", datum: "2026-08-20" }, z);
gleich("Stunde vor dem ersten Plan: erster Plan gilt", [e.status, e.version.id], ["ok", "v1"]);
// Version am Datum
z.sitzplaene[0].versionen.push(v("v2", "2026-11-01", { "c108a-a": "pB", "c108a-b": "pA" }));
gleich("Version, die am Tag gilt", [sp.sitzplanFuer("k", { raum: "c108a", datum: "2026-10-01" }, z).version.id, sp.sitzplanFuer("k", { raum: "c108a", datum: "2026-12-08" }, z).version.id], ["v1", "v2"]);

// 2. Plan nur in B204, Stunde in D301 (ohne Tische)
z = stand();
z.sitzplaene = [{ id: "s2", kurs: "k", raum: "b204", versionen: [v("w1", "2026-09-01", { "b204-a": "pA", "b204-b": "pB", "b204-c": "pC", "b204-e": "pD" })] }];
e = sp.sitzplanFuer("k", { raum: "leer", datum: "2026-12-08" }, z);
gleich("Plan aus anderem Raum wird gezeigt, mit Zielraum", [e.status, e.raum.name, e.andererRaum, e.stundenRaum.name], ["ok", "B204", true, "D301"]);
gleich("Editor (ohne Ausweichen) zeigt den eigenen Raum", sp.sitzplanFuer("k", { raum: "leer", ausweichen: false }, z).status, "kein-sitzplan");
const belegung = Object.fromEntries(e.plaetze.filter((p) => p.person).map((p) => [p.id, p.person.id]));
const r = sp.planFuerRaumUebernehmen(z, "k", "b204", "leer", belegung, new Date("2026-12-08T09:00:00"));
gleich("Übernehmen: Tische kopiert, 4 Personen übertragen", [r.tischeKopiert, r.uebertragen, z.raeume.find((x) => x.id === "leer").tische.length], [true, 4, 3]);
e = sp.sitzplanFuer("k", { raum: "leer", datum: "2026-12-08" }, z);
gleich("Danach eigener Plan für D301, gleiche Reihenfolge", [e.status, e.andererRaum, e.raum.name, e.plaetze.filter((p) => p.person).map((p) => p.person.id)], ["ok", false, "D301", ["pA", "pB", "pC", "pD"]]);
gleich("Plan in B204 bleibt unverändert", z.sitzplaene.find((s) => s.id === "s2").versionen.length, 1);

// 3. Kurs ohne Plan
z = stand();
e = sp.sitzplanFuer("k", { raum: "b204", datum: "2026-12-08" }, z);
gleich("Ohne Plan: kein-sitzplan, Tische des Raums da, alle ohne Platz", [e.status, e.tische.length, e.ohnePlatz.length], ["kein-sitzplan", 3, 5]);

// 4./5. Neue Version (Generator „Als Sitzplan übernehmen“ / Anpassen „Fertig“) gilt sofort, Historie bleibt
z = stand();
z.sitzplaene = [{ id: "s3", kurs: "k", raum: "b204", versionen: [v("x1", "2026-09-01", { "b204-a": "pA", "b204-b": "pB" })] }];
const getauscht = sp.belegungTauschen({ "b204-a": "pA", "b204-b": "pB" }, "b204-a", "b204-b");
gleich("Tauschen", getauscht, { "b204-a": "pB", "b204-b": "pA" });
gleich("Auf leeren Platz setzen", sp.personSetzen({ "b204-a": "pA" }, "pA", "b204-c"), { belegung: { "b204-c": "pA" }, verdraengt: null });
sp.neueVersion(z, "k", "b204", getauscht, new Date("2026-12-08T09:00:00"));
e = sp.sitzplanFuer("k", { raum: "b204", datum: "2026-12-08" }, z);
gleich("Neue Version ab heute, alte in der Historie", [e.version.belegung["b204-a"], e.versionen, sp.sitzplanFuer("k", { raum: "b204", datum: "2026-12-01" }, z).version.id], ["pB", 2, "x1"]);

// 6. Reihenfolge „nach Sitzplan“: vorne links bis hinten rechts, ohne Platz am Ende
const rang = sp.sitzReihenfolge(sp.sitzplanFuer("k", { raum: "b204", datum: "2026-12-08" }, z), "hinten");
gleich("Reihenfolge nach Sitzplan", [...rang.keys()], ["pB", "pA"]);

// 8. Bestehende Daten: Format unverändert
gleich("Datenformat mindestens 23 (seit TPU)", f.FORMAT_VERSION >= 23, true);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
