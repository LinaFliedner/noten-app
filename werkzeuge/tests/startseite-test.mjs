// Automatische Tests: Auftrag 15 – Kurs-Kürzel, zentraler Stundenstatus, Datenformat 17.
// Nur erfundene Daten. Starten:  node werkzeuge/tests/startseite-test.mjs
globalThis.self = globalThis;
const m = await import("../../js/speicher/modell.js");
const f = await import("../../js/speicher/format.js");
const b = await import("../../js/speicher/bewertung.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// ---------- Kürzel ----------
const kurse = [
  ["8A Englisch", "Englisch", "8"],
  ["6C Mathematik", "Mathematik", "6"],
  ["EF Biologie GK", "Biologie", "EF"],
  ["Q1 Deutsch GK", "Deutsch", "Q1"],
  ["8A Erdkunde", "Erdkunde", "8"],
].map(([name, fach, jahrgang], i) => ({ id: "k" + i, schuljahr: "sj", name, fach, jahrgang }));
const mitKuerzel = m.kuerzelErgaenzen(kurse);
gleich("Vorschläge: Klasse/Stufe + Fach", mitKuerzel.map((k) => k.kuerzel), ["8A E", "6C M", "EF B", "Q1 D", "8A Er"]);
gleich("Höchstens 5 Zeichen", mitKuerzel.every((k) => k.kuerzel.length <= m.KUERZEL_LAENGE), true);
gleich("Eigenes Kürzel bleibt", m.kuerzelErgaenzen([{ ...kurse[0], kuerzel: "Eng" }])[0].kuerzel, "Eng");
gleich("Ohne Kürzel: berechnet (nie leer)", m.kuerzelVon({ name: "Kunst", fach: "Kunst", jahrgang: "7" }), "7 K");

// ---------- Datenformat 17 ----------
const alt = { formatVersion: 16, einstellungen: {}, kurse: structuredClone(kurse) };
const neu = f.aufAktuellenStand(alt);
gleich("Umwandlung 16 → 17 ergänzt Kürzel ohne Verlust", [neu.formatVersion, neu.kurse.map((k) => k.kuerzel), neu.kurse.map((k) => k.name)], [f.FORMAT_VERSION, ["8A E", "6C M", "EF B", "Q1 D", "8A Er"], kurse.map((k) => k.name)]);
gleich("Alte Sicherung (Version 1) läuft durch", f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} }).formatVersion, f.FORMAT_VERSION);

// ---------- Zentraler Stundenstatus ----------
const z = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-06-25", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
z.kurse = [{ id: "k", schuljahr: "sj", name: "8A Englisch", jahrgang: "8", kursart: "Hauptfach", farbe: "course-06" }];
z.personen = ["a", "b", "c"].map((id) => ({ id, vorname: id, nachname: "Test", klassen: {} }));
z.zugehoerigkeiten = ["a", "b", "c"].map((id) => ({ id: "z" + id, kurs: "k", person: id, seit: "2026-08-03", bis: null }));
const stunde = { kennung: "s1", kurs: "k", datum: "2026-12-08", stunden: [5, 6], schuljahr: "sj" };
const setze = (e) => ((z.unterricht = { sj: e ? { s1: e } : {} }), b.stundenStatus(z, stunde));
gleich("Ohne Eintrag: offen", setze(null), "offen");
gleich("Ein Smiley: angefangen", setze({ eintraege: { a: { leistung: "2" } } }), "angefangen");
gleich("Nur Material fehlt: angefangen", setze({ eintraege: { a: { material: true } } }), "angefangen");
gleich("Nur Beobachtung: angefangen", setze({ eintraege: {}, beobachtungen: { a: ["x"] } }), "angefangen");
gleich("Alle Smiley oder fehlt: eingetragen", setze({ eintraege: { a: { leistung: "2" }, b: { anwesenheit: "f" }, c: { leistung: "1" } } }), "eingetragen");
gleich("Stunde abschließen: eingetragen", setze({ eintraege: { a: { leistung: "2" } }, abgeschlossen: true }), "eingetragen");
gleich("Ohne Bewertung: eigener Zustand", setze({ eintraege: {}, ohneBewertung: { grund: "film", text: "", behalten: false } }), "ohneBewertung");
gleich("Ausgefallen geht vor", setze({ eintraege: { a: { leistung: "2" } }, ausgefallen: true }), "ausgefallen");
gleich("Zwischenstand: 2 von 3", (setze({ eintraege: { a: { leistung: "2" }, b: { anwesenheit: "f" } } }), b.bewertungsStand(z, stunde)), { erledigt: 2, gesamt: 3 });
gleich("Wieder öffnen: abgeschlossen wird entfernt", b.aufraeumen({ eintraege: { a: { leistung: "2" } }, abgeschlossen: false }).abgeschlossen, undefined);
gleich("Nur abgeschlossen bleibt gespeichert", !!b.aufraeumen({ eintraege: {}, abgeschlossen: true }), true);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
