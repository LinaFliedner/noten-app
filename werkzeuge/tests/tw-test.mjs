// Automatische Tests: Übernahme aus Teacher Workspace und Aufgaben-Datei (nur erfundene Daten aus testdaten/).
// Starten:  node werkzeuge/tests/tw-test.mjs
globalThis.self = globalThis; // die App-Dateien erwarten „self“ (Browser)
const fs = await import("node:fs");
const tw = await import("../../js/speicher/tw.js");
const f = await import("../../js/speicher/format.js");
const u = await import("../../js/speicher/unterricht.js");
const b = await import("../../js/speicher/bewertung.js");
const a = await import("../../js/speicher/aufgaben.js");
const kl = await import("../../js/speicher/klassen.js");
const korr = await import("../../js/speicher/korrekturen.js");
const m = await import("../../js/speicher/modell.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const lies = (n) => fs.readFileSync(new URL(`../../testdaten/${n}`, import.meta.url), "utf8");
const DATEI1 = lies("teacher-workspace-fuer-noten-app_2026-12-06.json");
const DATEI2 = lies("teacher-workspace-fuer-noten-app_2026-12-08.json");

// ---------- Ausgangslage: eigenes Schuljahr mit eigenem Plan, eigenen Ferien, Kursen, Noten ----------
function grundstand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
  z.schuljahre = [
    {
      id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-06-25", halbjahr2: "2027-02-01", archiviert: false,
      ferien: [{ id: "eh", name: "Herbstferien (eigen)", von: "2026-10-12", bis: "2026-10-24" }],
      freieTage: [{ id: "ef", name: "Eigener freier Tag", datum: "2026-12-09" }],
      stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }, { nr: 2, von: "08:50", bis: "09:35" }, { nr: 3, von: "09:55", bis: "10:40" }],
      // eigener Plan: Montag 1.–2. Englisch 8A (mit eigenem Raum), Montag 3. Mathe
      stundenplaene: [{ id: "p-eigen", gueltigAb: "2026-08-03", felder: { "1-1": { kurs: "k8", raum: "r1" }, "1-2": { kurs: "k8", raum: "r1" }, "1-3": { kurs: "k6", raum: null } } }],
    },
  ];
  z.aktivesSchuljahr = "sj";
  z.raeume = [{ id: "r1", name: "204", geloescht: false, tische: [] }, { id: "r2", name: "Bio 1", geloescht: false, tische: [] }];
  z.kurse = [
    { id: "k8", schuljahr: "sj", name: "8A Englisch", fach: "Englisch", jahrgang: "8", kursart: "Hauptfach", farbe: "himmel", standardRaum: null },
    { id: "k6", schuljahr: "sj", name: "Mathe 6c", fach: "Mathematik", jahrgang: "6", kursart: "Hauptfach", farbe: "sand", standardRaum: null },
    { id: "k9", schuljahr: "sj", name: "9B Englisch", fach: "Englisch", jahrgang: "9", kursart: "E-Kurs", farbe: "minze", standardRaum: "r2" },
  ];
  z.personen = [{ id: "p1", vorname: "Erfunden", nachname: "Eins", klassen: { sj: "8A" } }];
  z.zugehoerigkeiten = [{ id: "zz", kurs: "k8", person: "p1", seit: "2026-08-12", bis: null }];
  z.leistungen = [{ id: "l-ka", kurs: "k8", bereich: "schriftlich", titel: "KA 2 (eigen)", datum: "2026-12-16", gewicht: 1, eintraege: { p1: { note: "2" } } }];
  z.unterricht = { sj: { "k8|2026-11-30|1": { kurs: "k8", datum: "2026-11-30", stunden: [1, 2], eintraege: { p1: { leistung: "2" } } } } };
  return z;
}
const anwenden = (z, datei, opt) => {
  const d = structuredClone(z);
  let n = 0;
  tw.anwenden(d, "sj", datei, { jetztIso: "2026-12-06T09:00:00.000Z", neueId: () => `neu-${++n}`, ...opt });
  return d;
};

// ---------- Prüfen ----------
gleich("Gültige Datei wird erkannt", tw.pruefen(DATEI1).ok, true);
gleich("Beschädigte Datei → Meldung", tw.pruefen(lies("fehler-beschaedigt.json")).ok, false);
gleich("Falsche Richtung → Meldung", tw.pruefen(lies("fehler-falsche-richtung.json")).meldung.includes("Aufgaben-Datei"), true);
gleich("Leere Zwischenablage → Meldung", tw.pruefen("").ok, false);
gleich("Anderes Format → Meldung", tw.pruefen('{"format":"etwas","version":1}').ok, false);
gleich("Neuere Version → Meldung", tw.pruefen(DATEI1.replace('"version": 1', '"version": 2')).meldung.includes("neueres Format"), true);
gleich("Unbekannte Felder werden ignoriert", tw.pruefen(DATEI1.replace('"titel": "Zeugniskonferenz"', '"titel": "Zeugniskonferenz", "farbeNeu": "rot"')).datei.termine[0].farbeNeu, undefined);

const z0 = grundstand();
const datei1 = tw.pruefen(DATEI1).datei;
gleich("Falsches Schuljahr → kein passendes Schuljahr", tw.passendesSchuljahr(z0, tw.pruefen(lies("fehler-falsches-schuljahr.json")).datei), null);
const sj = tw.passendesSchuljahr(z0, datei1);
gleich("Schuljahr 2026/27 passt", sj && sj.id, "sj");

// ---------- Kurse zuordnen ----------
gleich("Erste Übernahme: alle 5 Kurse offen", tw.offeneKurse(z0, datei1).length, 5);
const vergeben = new Set();
const vorschlaege = Object.fromEntries(datei1.kurse.map((k) => {
  const v = tw.vorschlag(z0, sj, k, vergeben);
  if (v) vergeben.add(v);
  return [k.id, v];
}));
gleich("Vorschläge nach Name, Fach und Stufe", vorschlaege, { "kurs-tw-8a-en": "k8", "kurs-tw-6c-ma": "k6", "kurs-tw-q1-de": null, "kurs-tw-9b-en": "k9", "kurs-tw-ag": null });
gleich("Kursfarbe: gleicher Wert = gleicher Token, sonst ähnlichster (#AFC9E0 → Blau)", [tw.aehnlichsteFarbe("#b0cdf2"), ["course-05", "course-14", "course-15"].includes(tw.aehnlichsteFarbe("#AFC9E0"))], ["course-05", true]);
const zuordnung = {
  "kurs-tw-8a-en": { aktion: "verknuepfen", kurs: "k8" },
  "kurs-tw-6c-ma": { aktion: "verknuepfen", kurs: "k6" },
  "kurs-tw-q1-de": { aktion: "neu" },
  "kurs-tw-9b-en": { aktion: "verknuepfen", kurs: "k9" },
  "kurs-tw-ag": { aktion: "aus" },
};

// ---------- Vorschau ----------
const v1 = tw.vorschau(z0, sj, datei1, zuordnung);
gleich("Vorschau: Neu je Art", Object.fromEntries(Object.entries(v1.arten).map(([k, x]) => [k, x.neu.length])), { stundenplaene: 2, freieZeiten: 5, termine: 5, ausfaelle: 2, klassenarbeiten: 3 });
gleich("Vorschau: Stundenraster-Unterschiede", v1.raster.aenderungen.length, 8);
gleich("Vorschau: eigene Ferien werden ersetzt (Anzahl)", v1.eigeneFerienErsetzt, 2);
gleich("Klassenarbeiten ohne schriftliche Leistung (8A hat schon eine am 16.12.)", v1.klassenarbeitenOhneLeistung.map((k) => k.id), ["ka-tw-6c-2", "ka-tw-q1-1"]);

// ---------- Übernehmen ----------
const z1 = anwenden(z0, datei1, { zuordnung, anlegen: ["ka-tw-6c-2", "ka-tw-8a-2"], standardNoten: f.standardNoten });
gleich("Neuer Kurs (ohne Schüler) für Q1 Deutsch", z1.kurse.filter((k) => k.name === "Q1 Deutsch GK").map((k) => [k.jahrgang, k.kursart]), [["Q1", "Grundkurs"]]);
gleich("Neuer Kurs hat keine Schüler", z1.zugehoerigkeiten.length, 1);
gleich("Verknüpfung dauerhaft gespeichert", tw.kursVonTw(z1, "kurs-tw-8a-en"), "k8");
gleich("„nicht übernehmen“ gemerkt", z1.tw.kurse["kurs-tw-ag"].aus, true);
gleich("Kursname und Farbe nicht überschrieben", [z1.kurse[1].name, z1.kurse[1].farbe], ["Mathe 6c", "sand"]);
gleich("Abweichung wird erkannt (Name)", tw.abweichung(z1, "kurs-tw-6c-ma").name, "6C Mathematik");
gleich("Schriftliche Leistung nur für 6C angelegt (8A hatte schon eine)", z1.leistungen.map((l) => `${l.kurs}:${l.titel}`), ["k8:KA 2 (eigen)", "k6:Klassenarbeit 2"]);
gleich("Bestehende Leistung unverändert", JSON.stringify(z1.leistungen[0]) === JSON.stringify(z0.leistungen[0]), true);
gleich("Schüler, Bewertungen unverändert", [JSON.stringify(z1.personen) === JSON.stringify(z0.personen), JSON.stringify(z1.unterricht) === JSON.stringify(z0.unterricht)], [true, true]);
gleich("Stundenraster ersetzt", z1.schuljahre[0].stundenraster.length, 8);
gleich("Eigene Ferien und Pläne bleiben gespeichert", [z1.schuljahre[0].ferien.length, z1.schuljahre[0].freieTage.length, z1.schuljahre[0].stundenplaene.length], [1, 1, 1]);

// ---------- Zentrale Stundenabfrage ----------
gleich("Übernommene Herbstferien gelten (17.10.–31.10.)", u.stundenAm("2026-10-26", z1).art, "ferien");
gleich("Eigene Herbstferien gelten nicht mehr (12.10.)", u.stundenAm("2026-10-12", z1).art, "unterricht");
gleich("Eigener freier Tag gilt nicht mehr (09.12.)", u.stundenAm("2026-12-09", z1).art, "unterricht");
gleich("Beweglicher Ferientag aus TW (11.12.)", [u.stundenAm("2026-12-11", z1).art, u.stundenAm("2026-12-11", z1).name], ["frei", "Beweglicher Ferientag"]);
gleich("Vor dem ersten „gültig ab“ (Mo 10.08.) gilt der eigene Plan", u.stundenAm("2026-08-10", z1).stunden.map((s) => `${s.nr}:${s.kurs}`), ["1:k8", "2:k8", "3:k6"]);
gleich("Ab „gültig ab“ gilt der übernommene Plan (Mo 30.11.)", u.stundenAm("2026-11-30", z1).stunden.map((s) => `${s.nr}:${s.kurs}`), ["1:k8", "2:k8", "3:k6", "5:" + z1.tw.kurse["kurs-tw-q1-de"].ziel]);
gleich("Nicht übernommener Kurs (Theater-AG) erscheint nicht (Do)", u.stundenAm("2026-12-03", z1).stunden.some((s) => s.nr === 7), false);
gleich("Zweiter Plan ab 01.02.", u.stundenAm("2027-02-02", z1).stunden.map((s) => `${s.nr}:${s.kurs}`), ["1:k6"]);
gleich("Raum: Raum der Noten-App mit gleichem Namen (204 → r1)", u.stundenAm("2026-11-30", z1).stunden[0].raum, "r1");
gleich("Raum ohne passenden Raum: Text aus TW", [u.stundenAm("2026-11-30", z1).stunden[2].raum, u.stundenAm("2026-11-30", z1).stunden[2].raumText], [null, "112"]);
gleich("Vergangene bewertete Stunde bleibt zugeordnet", b.eintragVon(z1, b.stundenEinesTages(z1, "2026-11-30").stunden[0]).eintraege.p1.leistung, "2");

// Eigener Raum je Feld bleibt bei neuer Übernahme erhalten
const z1r = structuredClone(z1);
tw.eigenerRaumSetzen(z1r, "plan-tw-1", 1, 3, "r2");
gleich("Eigener Raum gesetzt", u.stundenAm("2026-11-30", z1r).stunden[2].raum, "r2");

// ---------- Ausfälle ----------
const mo = b.stundenEinesTages(z1r, "2026-12-07").stunden.find((s) => s.kurs === "k8");
gleich("Ausfall aus TW: Block ausgefallen", [b.istAusgefallen(null, mo), mo.ausfallTw.grund], [true, "Projekttag"]);
const mathe = b.stundenEinesTages(z1r, "2026-12-07").stunden.find((s) => s.kurs === "k6");
gleich("Andere Stunde am gleichen Tag nicht ausgefallen", b.istAusgefallen(null, mathe), false);
gleich("Eigener Ausfall bleibt wirksam", b.istAusgefallen({ ausgefallen: true }, mathe), true);
gleich("Ausfall auch ohne Stunde (aus Eintrag) erkannt", b.istAusgefallen({ kurs: "k8", datum: "2026-12-07", stunden: [1, 2] }, null, z1r), true);
gleich("Erinnerung „Stunde bewerten“ ohne ausgefallene Stunde", b.offeneStunden(z1r, new Date("2026-12-07T18:00:00"), 1).map((s) => s.kurs).filter((k) => k.startsWith("k")), ["k6"]);

// ---------- Zweite Übernahme ----------
const v2gleich = tw.vorschau(z1r, sj, datei1);
gleich("Dieselbe Datei noch einmal: nichts zu tun", [v2gleich.nichtsZuTun, v2gleich.summe.neu, v2gleich.summe.geaendert, v2gleich.summe.geloescht], [true, 0, 0, 0]);
const z1b = anwenden(z1r, datei1, {});
gleich("… und die Daten bleiben gleich (außer Zeitpunkt)", JSON.stringify({ ...z1b, tw: { ...z1b.tw, letzteUebernahme: null } }) === JSON.stringify({ ...z1r, tw: { ...z1r.tw, letzteUebernahme: null } }), true);
gleich("Zweites Mal: keine Kurszuordnung nötig", tw.offeneKurse(z1b, datei1).length, 0);
const datei2 = tw.pruefen(DATEI2).datei;
const v2 = tw.vorschau(z1b, sj, datei2);
gleich("Geänderte Datei: nur Änderungen", [v2.summe.neu, v2.summe.geaendert, v2.summe.geloescht], [2, 1, 2]);
gleich("Gelöschte Klassenarbeit mit Leistung → nur Hinweis", v2.geloeschteMitLeistung.length, 0);
const z2 = anwenden(z1b, datei2, {});
gleich("Löschungen umgesetzt", [!!z2.tw.jahre.sj.termine["termin-tw-aufsicht"], !!z2.tw.jahre.sj.klassenarbeiten["ka-tw-q1-1"]], [false, false]);
gleich("Eigener Raum nach neuer Übernahme erhalten", u.stundenAm("2026-11-30", z2).stunden[2].raum, "r2");
gleich("Schriftliche Leistungen werden nie automatisch gelöscht", z2.leistungen.length, z1b.leistungen.length);
const alt = tw.pruefen(lies("aeltere-datei_2026-11-20.json")).datei;
gleich("Ältere Datei → Hinweis", tw.vorschau(z2, sj, alt).aelter, true);

// ---------- Klassenleitung, Korrektur-Tempo ----------
const k8a = kl.neueKlasse({ schuljahr: "sj", bezeichnung: "8A", start: "2026-08-17" });
gleich("Dienste pausieren in übernommenen Ferien", kl.wochePausiert(z2.schuljahre[0], "2026-10-19", z2), true);
gleich("… nicht in den (ersetzten) eigenen Ferien", kl.wochePausiert(z2.schuljahre[0], "2026-10-12", z2), false);
void k8a;

// ---------- Aufgaben-Datei ----------
const za = structuredClone(z2);
za.leistungen.push({ id: "l-korr", kurs: "k8", bereich: "schriftlich", titel: "Klassenarbeit 2", datum: "2026-12-16", gewicht: 1, eintraege: {}, korrektur: { rueckgabe: "2027-01-12", abgeschlossen: false } });
za.leistungen.push({ id: "l-ohne", kurs: "k6", bereich: "schriftlich", titel: "Test", datum: "2026-12-01", gewicht: 1, eintraege: {}, korrektur: { rueckgabe: null, abgeschlossen: false } });
za.klassen = [{ ...k8a, id: "kl8" }];
za.gespraeche = [{ id: "g1", klasse: "kl8", personen: ["p1"], datum: "2026-12-01", art: "eltern", inhalt: "Vertraulich", wiedervorlage: "2026-12-15", erledigt: false }];
const aufg = a.berechnen(za);
gleich("Jede Korrektur → Aufgabe (ohne Rückgabetermin ohne Datum, am Ende)", aufg.filter((x) => x.art === "korrektur").map((x) => [x.text, x.faelligAm, x.twKursId]), [["Korrektur 8A Englisch – Klassenarbeit 2 zurückgeben", "2027-01-12", "kurs-tw-8a-en"], ["Korrektur Mathe 6c – Test zurückgeben", null, "kurs-tw-6c-ma"]]);
gleich("Wiedervorlage ohne Namen", aufg.filter((x) => x.art === "wiedervorlage").map((x) => [x.text, x.twKursId]), [["Wiedervorlage Gespräch 8A", null]]);
const d1 = a.dateiErstellen(za, new Date("2026-12-06T08:30:00"));
const inhalt1 = JSON.parse(d1.text);
gleich("Aufgaben-Datei: Format, Richtung, Anzahl", [inhalt1.format, inhalt1.richtung, inhalt1.aufgaben.length, d1.dateiname], ["tw-noten-austausch", "noten-app->teacher-workspace", 3, "noten-app-aufgaben_2026-12-06.json"]);
gleich("Keine Schülerdaten in der Datei", ["Erfunden", "Eins", "Vertraulich", "p1", '"2"'].some((x) => d1.text.includes(x)), false);
gleich("Die Datei lässt sich nicht als Übernahme einlesen (Richtung)", tw.pruefen(d1.text).ok, false);
a.uebergabeMerken(za, d1.stand, d1.erstellt);
gleich("Nach der Übergabe: nichts Neues", a.naechsteUebergabe(za).neuOderGeaendert, 0);
za.leistungen.find((l) => l.id === "l-korr").korrektur.abgeschlossen = true;
const n2 = a.naechsteUebergabe(za);
gleich("Korrektur abgeschlossen → Aufgabe erledigt", [n2.neuOderGeaendert, n2.aufgaben.find((x) => x.art === "korrektur").erledigt], [1, true]);
za.gespraeche = [];
const d2 = JSON.parse(a.dateiErstellen(za, new Date("2026-12-07T08:30:00")).text);
gleich("Gelöschte Wiedervorlage → in „geloescht“", d2.geloescht.map((g) => g.id), ["na-aufgabe-wiedervorlage-g1"]);
a.uebergabeMerken(za, a.dateiErstellen(za, new Date("2026-12-07T08:30:00")).stand, "x");
gleich("Erledigte Aufgabe wird danach nicht noch einmal übergeben (nur die offene ohne Datum bleibt)", a.naechsteUebergabe(za).aufgaben.map((x) => x.id), ["na-aufgabe-korrektur-l-ohne"]);
za.leistungen = za.leistungen.filter((l) => l.id !== "l-ohne");
gleich("Korrektur gelöscht → in „geloescht“", JSON.parse(a.dateiErstellen(za, new Date("2026-12-08T08:30:00")).text).geloescht.map((g) => g.id), ["na-aufgabe-korrektur-l-ohne"]);
za.leistungen.find((l) => l.id === "l-korr").titel = "KA 2 (neu)";
za.tw.aufgaben.korrekturen = false;
gleich("Schalter „Korrekturen“ aus → keine Korrektur-Aufgaben", a.berechnen(za).length, 0);

// ---------- Datenformat ----------
gleich("Sicherung aus Version 11 → aktuell mit leerem Bereich", (() => {
  const neu = f.aufAktuellenStand({ formatVersion: 11, einstellungen: {}, kurse: [], klassen: [], gespraeche: [] });
  return [neu.formatVersion, Object.keys(neu.tw)];
})(), [f.FORMAT_VERSION, ["kurse", "jahre", "raeume", "letzteUebernahme", "aufgaben"]]);
gleich("Sicherung aus Version 1 läuft durch", f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} }).formatVersion, f.FORMAT_VERSION);
gleich("Ohne Teacher-Workspace-Daten: Stundenabfrage wie bisher", u.stundenAm("2026-10-12", z0).art, "ferien");
gleich("Sicherungsvorschau", f.zusammenfassung(z2).find(([k]) => k === "Teacher Workspace")[1].startsWith("4 verknüpfte Kurse"), true);
void korr;
void m;

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
