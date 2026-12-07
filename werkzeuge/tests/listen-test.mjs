// Automatische Tests: Abhaklisten und Datenformat 14 (nur erfundene Daten).
// Starten:  node werkzeuge/tests/listen-test.mjs
globalThis.self = globalThis;
const li = await import("../../js/speicher/listen.js");
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const n = await import("../../js/speicher/noten.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

const z = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-06-25", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
z.aktivesSchuljahr = "sj";
z.kurse = [{ id: "k", schuljahr: "sj", name: "8A Englisch", jahrgang: "8", kursart: "Hauptfach", noten: { schriftlich: 50, jahr: "hj2", bereiche: [] } }];
z.personen = ["a", "b", "c"].map((id) => ({ id, vorname: id.toUpperCase(), nachname: "Test", klassen: { sj: "8A" } }));
z.zugehoerigkeiten = ["a", "b", "c"].map((id) => ({ id: "z" + id, kurs: "k", person: id, seit: "2026-08-03", bis: null }));
const l = li.neueListe({ kurs: "k", titel: "Ausflug Zoo", frist: "2026-12-10", spalten: ["Einverständnis", "Geld"] });
z.listen.push(l);
const [s1, s2] = l.spalten.map((s) => s.id);

gleich("Personen aus dem Kurs abgelesen", li.personen(z, l).map((p) => p.id), ["a", "b", "c"]);
gleich("Tipp vor der Frist: offen → abgegeben → verspätet → entfällt → offen", ["offen", "abgegeben", "verspaetet", "entfaellt"].map((x) => li.naechster(x, false)), ["abgegeben", "verspaetet", "entfaellt", "offen"]);
gleich("Tipp nach der Frist: offen → verspätet → abgegeben", [li.naechster("offen", true), li.naechster("verspaetet", true)], ["verspaetet", "abgegeben"]);
li.setzen(z, l.id, s1, "a", { zustand: "abgegeben" });
li.setzen(z, l.id, s1, "b", { zustand: "entfaellt", notiz: "krank" });
gleich("Zählung (entfällt zählt nicht mit)", li.zaehlung(z, l, s1), { erledigt: 1, gesamt: 2, offen: 1 });
li.setzen(z, l.id, s1, "a", { zustand: "offen" });
gleich("Zurück auf offen → nichts gespeichert", z.listen[0].eintraege[s1].a, undefined);
gleich("Notiz bleibt", z.listen[0].eintraege[s1].b, { zustand: "entfaellt", notiz: "krank" });
gleich("Alle übrigen abhaken", li.alleUebrigen(z, l.id, s2, ["a", "b", "c"]), 3);
gleich("Startseite: fällig in ≤ 3 Tagen", li.faelligeListen(z, "sj", "2026-12-08").map((x) => [x.liste.titel, x.offen, x.frist]), [["Ausflug Zoo", 2, "2026-12-10"]]);
gleich("Startseite: noch nicht fällig (> 3 Tage)", li.faelligeListen(z, "sj", "2026-12-01").length, 0);
z.personen.push({ id: "d", vorname: "D", nachname: "Neu", klassen: {} });
m.inKursAufnehmen(z, "k", "d", "2026-12-01");
gleich("Neue Person erscheint mit offenen Kästchen", [li.personen(z, l).length, li.zustandVon(l, s1, "d")], [4, "offen"]);
const z2 = structuredClone(z);
m.personLoeschen(z2, "b");
gleich("Person löschen entfernt ihre Einträge", z2.listen[0].eintraege[s1].b, undefined);
const z3 = structuredClone(z);
m.kursLoeschen(z3, "k");
gleich("Kurs löschen entfernt seine Listen", z3.listen.length, 0);
gleich("Listen beeinflussen keine Note", JSON.stringify(n.berechneKurs(z, "k", "h1").personen.get("a")) === JSON.stringify(n.berechneKurs({ ...z, listen: [] }, "k", "h1").personen.get("a")), true);

// ---------- Datenformat ----------
const v14 = f.aufAktuellenStand({ formatVersion: 14, einstellungen: {}, kurse: [{ id: "k1", farbe: "salbei" }, { id: "k2", farbe: "butter" }, { id: "k3", farbe: "course-04" }], klassen: [{ id: "c1", farbe: "rose" }], beobachtungsBibliothek: { kategorien: [], eintraege: [] } });
gleich("Version 14 → 15: Farben werden Tokens", [v14.kurse.map((k) => k.farbe), v14.klassen[0].farbe], [["course-06", "course-09", "course-04"], "course-03"]);
gleich("… Zuordnung wird einmal angezeigt", v14.einstellungen.farbUmstellung.map((x) => `${x.alt}→${x.neu}`), ["salbei→course-06", "butter→course-09", "rose→course-03"]);
const v13 = f.aufAktuellenStand({ formatVersion: 13, einstellungen: { start: { notenImTracker: false } }, kurse: [], beobachtungsBibliothek: { kategorien: [], eintraege: [] } });
gleich("Version 13 → aktuell: leere Listen, Vorlagen, Journal-Zustand", [v13.formatVersion, v13.listen, v13.einstellungen.journal, v13.einstellungen.listenVorlagen.length], [f.FORMAT_VERSION, [], { auge: false, offen: {} }, 3]);
gleich("Sicherung aus Version 1 läuft durch", f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} }).formatVersion, f.FORMAT_VERSION);
gleich("Sicherungsvorschau zählt Abhaklisten", f.zusammenfassung(z).find(([k]) => k === "Abhaklisten")[1], "1");

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
