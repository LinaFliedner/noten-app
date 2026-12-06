// Automatische Tests der Beobachtungen (nur erfundene Daten).
// Starten:  node werkzeuge/tests/beobachtungen-test.mjs
globalThis.self = globalThis; // die App-Dateien erwarten „self“ (Browser)
const bo = await import("../../js/speicher/beobachtungen.js");
const f = await import("../../js/speicher/format.js");
const n = await import("../../js/speicher/noten.js");
const b = await import("../../js/speicher/bewertung.js");
const m = await import("../../js/speicher/modell.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// ---------- Startausstattung und Umwandlung ----------
const start = bo.startBibliothek();
gleich("10 Kategorien in der richtigen Reihenfolge (+ „Allgemein“ für die Stempel ＋/△)", start.kategorien.map((k) => k.name), ["Arbeitshaltung und Leistungsbereitschaft", "Zuverlässigkeit", "Selbstständigkeit", "Organisation", "Umgang mit Material und Medien", "Mündliche Beteiligung", "Kreativität", "Sozialverhalten", "Regelverhalten", "Persönliche Entwicklung", "Allgemein"]);
gleich("44 Kurzbeobachtungen (24 Stärken, 20 Entwicklungsbereiche) + 2 feste Bemerkungen", [start.eintraege.length, start.eintraege.filter((e) => e.art === "staerke").length, start.eintraege.filter((e) => e.art === "entwicklung").length], [46, 25, 21]);
const v5 = { formatVersion: 5, einstellungen: { noten: { halbe: "zugunsten", smileyPunkte: { "1": 14, "2": 11, "3": 8, "4": 5, "5": 2 } } }, kurse: [], unterricht: { sj: { s: { kurs: "k", datum: "2026-09-01", stunden: [1], eintraege: { a: { leistung: "2" } } } } } };
const v7 = f.aufAktuellenStand(structuredClone(v5));
gleich("Sicherung aus Version 5 → aktuell mit Startausstattung", [v7.formatVersion === f.FORMAT_VERSION ? "aktuell" : v7.formatVersion, v7.beobachtungsBibliothek.kategorien.length, v7.beobachtungsBibliothek.eintraege.length], ["aktuell", 11, 46]);
gleich("Unterrichtseinträge bleiben unverändert", v7.unterricht.sj.s.eintraege.a, { leistung: "2" });
gleich("Standard-Einstellungen", v7.einstellungen.beobachtungen, { schwelle: 2, lehrkraftName: "", unterschrift: "aus", haeufig: "auto" });
const mitBib = f.aufAktuellenStand({ formatVersion: 6, einstellungen: {}, kurse: [], unterricht: {}, beobachtungsBibliothek: { kategorien: [{ id: "x", name: "Eigene" }], eintraege: [] } });
gleich("Vorhandene Bibliothek wird nicht überschrieben (nur „Allgemein“ kommt dazu)", mitBib.beobachtungsBibliothek.kategorien.map((k) => k.name), ["Eigene", "Allgemein"]);
const v12 = f.aufAktuellenStand({ formatVersion: 12, einstellungen: {}, kurse: [], unterricht: {}, beobachtungsBibliothek: { kategorien: [{ id: "x", name: "Eigene" }], eintraege: [{ id: "e1", kategorie: "x", art: "staerke", text: "eigen" }] } });
gleich("Version 12 → 13: feste Bemerkungen ergänzt, eigene bleiben", v12.beobachtungsBibliothek.eintraege.map((e) => e.id), ["e1", "bemerkung-positiv", "bemerkung-negativ"]);
gleich("Feste Bemerkung lässt sich nicht löschen", (() => { try { bo.eintragLoeschen(structuredClone(v12), "bemerkung-positiv"); return "gelöscht"; } catch (x) { return x.message; } })(), "FEST");
const v1 = f.aufAktuellenStand({ formatVersion: 1, einstellungen: { autoSperreMinuten: 5 } });
gleich("Sicherung aus Version 1 läuft bis zum aktuellen Format durch", [v1.formatVersion === f.FORMAT_VERSION, v1.beobachtungsBibliothek.eintraege.length], [true, 46]);

// ---------- Erfundener Kurs ----------
function datenstand() {
  const z = f.neuerZustand(new Date("2026-09-01T08:00:00Z"));
  const sj = { id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [] };
  z.schuljahre = [sj];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "Testkurs", jahrgang: "8", kursart: "Hauptfach", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }] } }];
  z.personen = ["a", "b", "c"].map((id) => ({ id, vorname: id, nachname: id, klassen: {} }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, belegung: null, seit: "2026-08-01", bis: null }));
  const stunde = (datum, eintraege) => ({ kurs: "k", datum, stunden: [1], eintraege });
  z.unterricht = { sj: { "k|2026-09-10|1": stunde("2026-09-10", { a: { leistung: "2" }, b: { leistung: "3" } }), "k|2026-11-20|1": stunde("2026-11-20", { a: { leistung: "1" } }), "k|2026-11-27|1": stunde("2026-11-27", {}) } };
  return z;
}
let z = datenstand();
const eid = (text) => z.beobachtungsBibliothek.eintraege.find((e) => e.text === text).id;
const HILFT = eid("hilft anderen");
const ABLENKEN = eid("lässt sich leicht ablenken");
const KONZ = eid("arbeitet konzentriert");

// Noten vorher
const notenVorher = JSON.stringify([...n.berechneKurs(structuredClone(z), "k", "h1").personen.entries()]);

// ---------- Hinzufügen (eine Speicherung, mehrere Personen) ----------
let e = structuredClone(z.unterricht.sj["k|2026-09-10|1"]);
let r = bo.hinzufuegen(e, ["a", "b"], HILFT, { zusatz: " bei der Stationenarbeit ", zeit: "2026-09-10T08:10:00Z" });
gleich("Für zwei Personen gespeichert", r, { neu: ["a", "b"], doppelt: [] });
r = bo.hinzufuegen(e, ["a", "c"], HILFT);
gleich("Doppelte in derselben Stunde verhindert", r, { neu: ["c"], doppelt: ["a"] });
gleich("Zusatz gekürzt gespeichert", e.beobachtungen.a[0].zusatz, "bei der Stationenarbeit");
bo.hinzufuegen(e, ["a"], ABLENKEN);
z.unterricht.sj["k|2026-09-10|1"] = b.aufraeumen(e);
// Stunde nur mit Beobachtung (ohne Smiley) bleibt erhalten
const nurBeob = structuredClone(z.unterricht.sj["k|2026-11-27|1"]);
bo.hinzufuegen(nurBeob, ["c"], KONZ);
const leer = b.aufraeumen(nurBeob);
gleich("Stunde nur mit Beobachtung bleibt erhalten", !!leer && !!leer.beobachtungen.c, true);
z.unterricht.sj["k|2026-11-27|1"] = leer;
gleich("Beobachtung zählt nicht als „bewertet“", b.hatEintraege(leer), false);
const e2 = structuredClone(z.unterricht.sj["k|2026-11-20|1"]);
bo.hinzufuegen(e2, ["a"], HILFT);
bo.hinzufuegen(e2, ["a"], KONZ);
z.unterricht.sj["k|2026-11-20|1"] = b.aufraeumen(e2);

// ---------- Zentrale Auswertung ----------
gleich("Alle Beobachtungen chronologisch", bo.alle(z).map((x) => x.datum), ["2026-09-10", "2026-09-10", "2026-09-10", "2026-09-10", "2026-11-20", "2026-11-20", "2026-11-27"]);
const za = bo.zaehlen(z, bo.filtern(z, { person: "a" }));
const sozial = z.beobachtungsBibliothek.kategorien.find((k) => k.name === "Sozialverhalten").id;
const arbeit = z.beobachtungsBibliothek.kategorien.find((k) => k.name === "Arbeitshaltung und Leistungsbereitschaft").id;
gleich("Je Kategorie: Sozialverhalten ＋2", za.kategorien.get(sozial), { staerke: 2, entwicklung: 0 });
gleich("Je Kategorie: Arbeitshaltung ＋1 △1", za.kategorien.get(arbeit), { staerke: 1, entwicklung: 1 });
gleich("Häufigste zuerst", za.eintraege.map((x) => [x.eintrag === HILFT ? "hilft" : x.eintrag === KONZ ? "konz" : "ablenken", x.anzahl]), [["hilft", 2], ["konz", 1], ["ablenken", 1]]);
gleich("Filter Zeitraum (1. Quartal)", bo.filtern(z, { person: "a", von: "2026-08-01", bis: "2026-10-15" }).length, 2);
gleich("Personen ohne Beobachtung im Zeitraum", bo.ohneBeobachtung(z, "k", "2026-11-01", "2026-11-30").map((p) => p.id), ["b"]);
const ent = bo.quartalsEntwicklung(z, z.schuljahre[0], "2026-12-07", { person: "a" });
gleich("Entwicklung über Quartale (hilft anderen: Q1 1×, Q2 1×)", ent.find((x) => x.eintrag === HILFT).quartale, [1, 1]);
gleich("Nur ein Quartal begonnen → keine Entwicklung", bo.quartalsEntwicklung(z, z.schuljahre[0], "2026-09-20", { person: "a" }), []);

// ---------- Vorauswahl (Schwelle) ----------
const v2 = bo.vorauswahl(z, { person: "a", schwelle: 2 });
gleich("Schwelle 2: nur „hilft anderen“ vorausgewählt", [...v2.staerke, ...v2.entwicklung].filter((x) => x.gewaehlt).map((x) => x.eintrag === HILFT), [true]);
const v1s = bo.vorauswahl(z, { person: "a", schwelle: 1 });
gleich("Schwelle 1: alle drei vorausgewählt", [...v1s.staerke, ...v1s.entwicklung].filter((x) => x.gewaehlt).length, 3);
gleich("Getrennt nach Stärken / Entwicklungsbereichen", [v1s.staerke.length, v1s.entwicklung.length], [2, 1]);

// ---------- „Häufig“-Leiste ----------
gleich("Häufig: meistgenutzte zuerst, auf 8 aufgefüllt", [bo.haeufig(z)[0].id === HILFT, bo.haeufig(z).length], [true, 8]);
z.einstellungen.beobachtungen.haeufig = [ABLENKEN];
gleich("Häufig: feste Auswahl", bo.haeufig(z).map((x) => x.id === ABLENKEN), [true]);
z.einstellungen.beobachtungen.haeufig = "auto";

// ---------- Bibliothek bearbeiten ----------
const d = structuredClone(z);
bo.eintragSetzen(d, HILFT, { text: "unterstützt andere" });
gleich("Umbenennen wirkt auf frühere Beobachtungen", bo.alle(d).filter((x) => bo.eintragText(d, x.eintrag) === "unterstützt andere").length, 4);
let geworfen = false;
try {
  bo.eintragLoeschen(d, HILFT);
} catch {
  geworfen = true;
}
gleich("Verwendete Kurzbeobachtung nicht löschbar", geworfen, true);
bo.eintragSetzen(d, HILFT, { ausgeblendet: true });
gleich("Ausgeblendet: nicht mehr auswählbar, frühere bleiben", [bo.auswaehlbar(d, bo.eintrag(d, HILFT)), bo.alle(d).filter((x) => x.eintrag === HILFT).length], [false, 4]);
const neu = bo.eintragAnlegen(d, sozial, "staerke", "Testeintrag");
gleich("Neuer Eintrag hinter den Stärken der Kategorie", bo.eintraegeVon(d, sozial, "staerke", { alle: true }).map((x) => x.text).slice(-1), ["Testeintrag"]);
bo.eintragLoeschen(d, neu.id);
gleich("Unbenutzter Eintrag gelöscht", !!bo.eintrag(d, neu.id), false);
const kneu = bo.kategorieAnlegen(d, "Testkategorie");
bo.eintragAnlegen(d, kneu.id, "entwicklung", "Unbenutzt");
bo.kategorieLoeschen(d, kneu.id);
gleich("Unbenutzte Kategorie samt Einträgen gelöscht", [!!bo.kategorie(d, kneu.id), d.beobachtungsBibliothek.eintraege.some((x) => x.text === "Unbenutzt")], [false, false]);
geworfen = false;
try {
  bo.kategorieLoeschen(d, sozial);
} catch {
  geworfen = true;
}
gleich("Verwendete Kategorie nicht löschbar", geworfen, true);

// ---------- Entfernen, Zusatz, Person löschen ----------
const e3 = structuredClone(z.unterricht.sj["k|2026-09-10|1"]);
const id = e3.beobachtungen.a[0].id;
bo.zusatzAendern(e3, "a", id, "neu");
gleich("Zusatz ändern", e3.beobachtungen.a[0].zusatz, "neu");
bo.entfernen(e3, "a", id);
gleich("Eintrag entfernen", e3.beobachtungen.a.length, 1);
const d2 = structuredClone(z);
m.personLoeschen(d2, "c");
gleich("Person löschen entfernt auch ihre Beobachtungen", bo.alle(d2).some((x) => x.person === "c"), false);
gleich("Sicherungsvorschau zählt Beobachtungen", f.zusammenfassung(z).find(([k]) => k === "Beobachtungen")[1], "7");

// ---------- Beobachtungen fließen nie in Noten ein ----------
const notenNachher = JSON.stringify([...n.berechneKurs(structuredClone(z), "k", "h1").personen.entries()]);
gleich("Notenberechnung vorher/nachher gleich", notenNachher === notenVorher, true);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
