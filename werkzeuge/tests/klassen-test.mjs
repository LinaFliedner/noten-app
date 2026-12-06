// Automatische Tests der Klassenleitung (nur erfundene Daten).
// Starten:  node werkzeuge/tests/klassen-test.mjs
globalThis.self = globalThis; // die App-Dateien erwarten „self“ (Browser)
const kl = await import("../../js/speicher/klassen.js");
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

const z = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-12", ende: "2027-07-02", halbjahr2: "2027-02-01", archiviert: false, ferien: [{ id: "h", name: "Herbstferien", von: "2026-10-12", bis: "2026-10-24" }], freieTage: [], stundenraster: [], stundenplaene: [] }];
z.aktivesSchuljahr = "sj";
const person = (id, vorname, klasse, geburtsdatum = "") => ({ id, vorname, nachname: id.toUpperCase(), geburtsdatum, klassen: klasse ? { sj: klasse } : {}, kontakte: [] });
z.personen = [person("a", "Anna", "8A", "2012-12-07"), person("b", "Ben", "8a ", "2012-12-12"), person("c", "Cem", "8A", "2013-02-29".replace("29", "28")), person("d", "Dana", "8A", "2012-12-05"), person("e", "Eli", "6C", "2014-12-06"), person("f", "Fio", "8A")];

// ---------- Mitglieder aus der Klassenangabe ----------
const k8 = kl.neueKlasse({ schuljahr: "sj", bezeichnung: "8A", start: "2026-08-17" });
const k6 = kl.neueKlasse({ schuljahr: "sj", bezeichnung: "6C" });
z.klassen = [k8, k6];
gleich("Mitglieder aus der Klassenangabe (Schreibweise egal)", kl.mitglieder(z, k8).map((p) => p.id), ["a", "b", "c", "d", "f"]);
gleich("Zwei Klassen im Schuljahr", kl.meineKlassen(z, "sj").map((k) => k.bezeichnung), ["6C", "8A"]);
m.setzeKlasse(z, "e", "sj", "8A");
gleich("Klasse in der Schülerverwaltung geändert → sofort Mitglied", kl.mitglieder(z, k8).map((p) => p.id).includes("e"), true);
m.setzeKlasse(z, "e", "sj", "6C");

// ---------- Geburtstage ----------
gleich("Alter am 07.12.2026", kl.alter(z.personen[0], "2026-12-07"), 14);
gleich("Tage bis zum Geburtstag", [kl.tageBisGeburtstag(z.personen[0], "2026-12-07"), kl.tageBisGeburtstag(z.personen[1], "2026-12-07"), kl.tageBisGeburtstag(z.personen[3], "2026-12-07")], [0, 5, 363]);
gleich("Montag: heute + Wochenende davor", kl.geburtstageFuerStart(z, "sj", "2026-12-07").map((x) => `${x.person.vorname}:${x.datum}`).sort(), ["Anna:2026-12-07", "Dana:2026-12-05", "Eli:2026-12-06"]);
gleich("Freitag: heute + kommendes Wochenende", kl.geburtstageFuerStart(z, "sj", "2026-12-11").map((x) => x.person.vorname), ["Ben"]);
gleich("Dienstag: nur heute", kl.geburtstageFuerStart(z, "sj", "2026-12-08").length, 0);

// ---------- Dienste ----------
k8.dienste.liste = [{ id: "buch", name: "Klassenbuch", anzahl: 1 }, { id: "tafel", name: "Tafel", anzahl: 2 }];
const woche = (montag) => kl.einteilung(z, k8, montag).dienste.map((x) => x.personen.map((p) => p.id).join("+")).join(" | ");
gleich("Woche 1 (Start)", woche("2026-08-17"), "a | b+c");
gleich("Woche 2: reihum weiter", woche("2026-08-24"), "d | f+a");
gleich("Niemand doppelt in einer Woche", ["2026-08-17", "2026-08-24", "2026-08-31"].every((w) => {
  const ids = kl.einteilung(z, k8, w).dienste.flatMap((x) => x.personen.map((p) => p.id));
  return new Set(ids).size === ids.length;
}), true);
gleich("Herbstferien: Woche pausiert", kl.einteilung(z, k8, "2026-10-12").pausiert, true);
const vorFerien = woche("2026-10-05");
gleich("Nach den Ferien geht es dort weiter, wo es vorher stand (Ferien zählen nicht)", kl.schulwochen(z.schuljahre[0], "2026-08-17", "2026-10-26") - kl.schulwochen(z.schuljahre[0], "2026-08-17", "2026-10-05"), 1);
gleich("… also nächste Einteilung nach den Ferien = Woche nach " + vorFerien, woche("2026-10-26") === woche("2026-10-05") ? "gleich" : "weiter", "weiter");
k8.dienste.wechsel = 2;
gleich("Alle 2 Wochen: zwei Wochen gleich", woche("2026-08-17") === woche("2026-08-24"), true);
k8.dienste.wechsel = 1;
k8.dienste.ausgenommen = ["a"];
gleich("Ausgenommene kommen nicht dran", woche("2026-08-17"), "b | c+d");
k8.dienste.ausgenommen = [];
k8.dienste.tausch = { "2026-08-24": { buch: ["c"] } };
gleich("Tausch gilt nur für diese eine Woche", [woche("2026-08-24"), woche("2026-08-31")], ["c | f+a", "b | c+d"]);
k8.dienste.reihenfolge = "gemischt";
k8.dienste.gemischt = ["f", "d", "c", "b", "a"];
k8.dienste.tausch = {};
gleich("Gemischte, feste Reihenfolge", woche("2026-08-17"), "f | d+c");
z.personen.push(person("g", "Gil", "8A"));
gleich("Neue Mitglieder reihen sich hinten ein", kl.dienstReihe(z, k8).map((p) => p.id), ["f", "d", "c", "b", "a", "g"]);

// ---------- Gespräche und Wiedervorlagen ----------
z.gespraeche = [
  { id: "g1", klasse: k8.id, personen: ["a"], datum: "2026-11-02", art: "eltern", wiedervorlage: "2026-12-07", erledigt: false, angelegt: "" },
  { id: "g2", klasse: k8.id, personen: ["a", "b"], datum: "2026-11-20", art: "schueler", wiedervorlage: "2026-12-20", erledigt: false, angelegt: "" },
  { id: "g3", klasse: k6.id, personen: ["e"], datum: "2026-11-21", art: "telefon", wiedervorlage: "2026-12-01", erledigt: true, angelegt: "" },
];
gleich("Wiedervorlagen: heute/überfällig, nicht erledigt", kl.wiedervorlagen(z, "2026-12-07").map((g) => g.id), ["g1"]);
gleich("Gespräche der Klasse, neueste oben", kl.gespraecheDerKlasse(z, k8.id).map((g) => g.id), ["g2", "g1"]);
gleich("Gespräche einer Person", kl.gespraecheVon(z, "b").map((g) => g.id), ["g2"]);
gleich("Vorschau beim Löschen", kl.gespraechVorschau(z, "a"), { geloescht: 1, angepasst: 1 });
const z2 = structuredClone(z);
m.personLoeschen(z2, "a");
gleich("Person löschen: eigenes Gespräch weg, gemeinsames bleibt ohne sie", z2.gespraeche.map((g) => `${g.id}:${g.personen.join("")}`), ["g2:b", "g3:e"]);

// ---------- Datenformat ----------
const v10 = { formatVersion: 10, einstellungen: {}, kurse: [], unterricht: {} };
const neu = f.aufAktuellenStand(structuredClone(v10));
gleich("Sicherung aus Version 10 → aktuell mit leeren Listen", [neu.formatVersion === f.FORMAT_VERSION, neu.klassen, neu.gespraeche], [true, [], []]);
gleich("Sicherung aus Version 1 läuft durch", f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} }).formatVersion === f.FORMAT_VERSION, true);
gleich("Sicherungsvorschau", f.zusammenfassung(z).find(([k]) => k.startsWith("Meine Klassen"))[1], "2 Klassen · 3 Gespräche");

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
