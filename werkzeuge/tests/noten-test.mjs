// Automatische Tests der zentralen Notenberechnung (nur erfundene Daten).
// Starten:  node werkzeuge/tests/noten-test.mjs
globalThis.self = globalThis; // die App-Dateien erwarten „self“ (Browser)
const n = await import("../../js/speicher/noten.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = typeof soll === "number" ? Math.abs(ist - soll) < 1e-9 : JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// ---------- Grundgerüst für erfundene Kurse ----------
function datenstand({ jahrgang = "8", kursart = "Hauptfach", bereiche, schriftlich = 50, belegungen = {}, leistungen = [], smileys = {}, einstellungen = {} }) {
  const sj = { id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [] };
  const kurs = { id: "k", schuljahr: "sj", name: "Testkurs", jahrgang, kursart, noten: { schriftlich, jahr: "hj2", bereiche } };
  const personen = ["a", "b"].map((id) => ({ id, vorname: id, nachname: id, klassen: {} }));
  const zugehoerigkeiten = personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, belegung: belegungen[p.id] || null, seit: "2026-08-01", bis: null }));
  const jahr = {};
  for (const [pid, liste] of Object.entries(smileys))
    liste.forEach((stufe, i) => {
      const kennung = `k|2026-09-${String(10 + i).padStart(2, "0")}|1`;
      jahr[kennung] = jahr[kennung] || { kurs: "k", datum: `2026-09-${String(10 + i).padStart(2, "0")}`, stunden: [1], eintraege: {} };
      jahr[kennung].eintraege[pid] = stufe === "fehlt" ? { anwesenheit: "f" } : { leistung: String(stufe) };
    });
  return { einstellungen: { noten: einstellungen }, schuljahre: [sj], kurse: [kurs], personen, zugehoerigkeiten, unterricht: { sj: jahr }, leistungen, ueberschreibungen: {}, zeugnis: {} };
}
const L = (id, bereich, noten, gewicht = 1, datum = "2026-09-20") => ({ id, kurs: "k", bereich, titel: id, datum, gewicht, eintraege: noten });

// ---------- Sek I: Rechenbeispiel aus dem Auftrag ----------
{
  const z = datenstand({
    bereiche: [
      { id: "muendlich", name: "Mündlich", prozent: 60, art: "muendlich" },
      { id: "voka", name: "Vokabeltests", prozent: 40, art: "frei" },
    ],
    leistungen: [L("KA1", "schriftlich", { a: { note: "2+" } }), L("KA2", "schriftlich", { a: { note: "3−" } }), L("V1", "voka", { a: { note: "2" } }), L("V2", "voka", { a: { note: "1" } })],
    smileys: { a: [1, 2, 2, 3] },
  });
  const e = n.ergebnisFuer(z, "k", "h1", "a");
  gleich("Sek I schriftlich (2+ und 3−)", e.schriftlich.wert, 2.5);
  gleich("Sek I mündlich (1, 2, 2, 3)", e.bereiche.muendlich.wert, 2.0);
  gleich("Sek I mündlich Anzahl", e.bereiche.muendlich.anzahl, 4);
  gleich("Sek I Vokabeltests (2, 1)", e.bereiche.voka.wert, 1.5);
  gleich("Sek I SoMi 60/40", e.somi.wert, 1.8);
  gleich("Sek I Gesamt 50/50", e.gesamt.wert, 2.15);
  gleich("Sek I Anzeige", n.wertText(false, e.gesamt.wert, "zugunsten"), "2 (2,15)");
  gleich("Sek I Zeugnisvorschlag", e.vorschlag, 2);
  gleich("Person ohne jede Note: keine Gesamtnote (nie 6)", n.ergebnisFuer(z, "k", "h1", "b").gesamt.wert, null);
}

// ---------- Leerer Bereich: Gewicht anteilig verteilt ----------
{
  const z = datenstand({
    bereiche: [
      { id: "muendlich", name: "Mündlich", prozent: 60, art: "muendlich" },
      { id: "tests", name: "Tests", prozent: 20, art: "frei" },
      { id: "hefter", name: "Hefter", prozent: 20, art: "frei" },
    ],
    leistungen: [L("T1", "tests", { a: { note: "4" } }), L("KA", "schriftlich", { a: { note: "3" } })],
    smileys: { a: [2, 2] },
  });
  const e = n.ergebnisFuer(z, "k", "h1", "a");
  gleich("Leerer Bereich: mündlich wirklich 75 %", e.verteilung.find((v) => v.id === "muendlich").wirklich, 75);
  gleich("Leerer Bereich: Tests wirklich 25 %", e.verteilung.find((v) => v.id === "tests").wirklich, 25);
  gleich("Leerer Bereich: SoMi = 0,75·2 + 0,25·4", e.somi.wert, 2.5);
}

// ---------- Keine schriftliche Leistung → vorläufig ----------
{
  const z = datenstand({ bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 100, art: "muendlich" }], smileys: { a: [3, 3, 4] } });
  const e = n.ergebnisFuer(z, "k", "q1", "a");
  gleich("Ohne Klassenarbeit: Gesamt = SoMi", e.gesamt.wert, 10 / 3);
  gleich("Ohne Klassenarbeit: vorläufig", e.gesamt.vorlaeufig, true);
}

// ---------- Nebenfach 0 % schriftlich ----------
{
  const z = datenstand({ kursart: "Nebenfach", schriftlich: 0, bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 100, art: "muendlich" }], smileys: { a: [2] } });
  const e = n.ergebnisFuer(z, "k", "h1", "a");
  gleich("Nebenfach: nicht vorläufig", e.gesamt.vorlaeufig, false);
  gleich("Nebenfach: wenig Grundlage bei 1 Bewertung", e.bereiche.muendlich.wenigGrundlage, true);
}

// ---------- Sek II ----------
{
  const z = datenstand({
    jahrgang: "Q1",
    kursart: "Grundkurs",
    bereiche: [
      { id: "muendlich", name: "Mündlich", prozent: 60, art: "muendlich" },
      { id: "praes", name: "Präsentation", prozent: 40, art: "frei" },
    ],
    belegungen: { a: "Schriftlich", b: "Mündlich" },
    leistungen: [L("K1", "schriftlich", { a: { note: 9 }, b: { note: 3 } }), L("K2", "schriftlich", { a: { note: 11 } }), L("P", "praes", { a: { note: 13 }, b: { note: 13 } })],
    smileys: { a: [2, 2, 3], b: [2, 2, 3] },
  });
  const a = n.ergebnisFuer(z, "k", "h1", "a");
  gleich("Sek II Klausuren (9, 11)", a.schriftlich.wert, 10);
  gleich("Sek II mündlich (11, 11, 8)", a.bereiche.muendlich.wert, 10);
  gleich("Sek II SoMi", a.somi.wert, 11.2);
  gleich("Sek II Gesamt", a.gesamt.wert, 10.6);
  gleich("Sek II Anzeige", n.wertText(true, a.gesamt.wert), "10,6 P. (2)");
  gleich("Sek II Vorschlag", a.vorschlag, 11);
  const b2 = n.ergebnisFuer(z, "k", "h1", "b");
  gleich("Sek II Belegung „Mündlich“: Klausur zählt nicht", b2.schriftlich.zaehlt, false);
  gleich("Sek II Belegung „Mündlich“: 100 % SoMi", b2.gesamt.wert, 11.2);
}

// ---------- Smiley-Punkte änderbar ----------
{
  const z = datenstand({ jahrgang: "EF", kursart: "Grundkurs", schriftlich: 0, bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }], smileys: { a: [1] }, einstellungen: { smileyPunkte: { "1": 15 } } });
  gleich("Sek II eigene Zuordnung Stufe 1 = 15", n.ergebnisFuer(z, "k", "h1", "a").gesamt.wert, 15);
}

// ---------- Zwischenstufen und „fehlt“ ----------
{
  const z = datenstand({ bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }], smileys: { a: ["2-3", "3-4", "fehlt"] } });
  const e = n.ergebnisFuer(z, "k", "h1", "a");
  gleich("Alte Zwischenstufen zählen bis zur Entscheidung wie bisher (2,5 und 3,5)", e.bereiche.muendlich.wert, 3);
  gleich("„fehlt“ zählt nicht zur Leistung", e.bereiche.muendlich.anzahl, 2);
  const z2 = datenstand({ jahrgang: "Q2", kursart: "Leistungskurs", schriftlich: 0, bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }], smileys: { a: ["2-3", "5"] } });
  gleich("Sek II: alte 2–3 = Mittel aus 2 und 3 (9,5), 5 = 2", n.ergebnisFuer(z2, "k", "h1", "a").gesamt.wert, 5.75);
}

// ---------- Umwandlung alter Daten (Version 4 → 5) ----------
{
  const f = await import("../../js/speicher/format.js");
  const alt = { formatVersion: 4, einstellungen: { leistungDarstellung: "symbole" }, kurse: [{ id: "k", jahrgang: "7", kursart: "Nebenfach" }], unterricht: { sj: { s: { kurs: "k", datum: "2026-09-01", stunden: [1], eintraege: { a: { leistung: "++" }, b: { leistung: "--", anwesenheit: "e" }, c: { leistung: "o", anwesenheit: "v", minuten: 10 }, d: { anwesenheit: "v", minuten: 5 } } } } } };
  const neu = f.aufAktuellenStand(alt);
  const e = neu.unterricht.sj.s.eintraege;
  gleich("Umwandlung ++ → 1", e.a.leistung, "1");
  gleich("Umwandlung entschuldigt → fehlt (ohne Leistung)", e.b, { anwesenheit: "f" });
  gleich("Umwandlung verspätet → Leistung bleibt, Verspätung weg", e.c, { leistung: "3" });
  gleich("Umwandlung nur verspätet → Eintrag entfällt", e.d, undefined);
  gleich("Umwandlung Darstellung Symbole → Ziffern", neu.einstellungen.leistungDarstellung, "ziffern");
  gleich("Umwandlung Nebenfach → 0 % schriftlich", neu.kurse[0].noten.schriftlich, 0);
}

// ---------- Rundung an den Grenzen ----------
gleich("2,17 → 2−", n.tendenzAus(2.17), "2−");
gleich("2,16 → 2", n.tendenzAus(2.16), "2");
gleich("1,83 → 2", n.tendenzAus(1.83), "2");
gleich("1,82 → 2+", n.tendenzAus(1.82), "2+");
gleich("2,50 zugunsten → 2−", n.tendenzAus(2.5, "zugunsten"), "2−");
gleich("2,50 rechnerisch → 3+", n.tendenzAus(2.5, "rechnerisch"), "3+");
gleich("Zeugnis 2,50 zugunsten → 2", n.ganzeNote(2.5, "zugunsten"), 2);
gleich("Zeugnis 2,50 rechnerisch → 3", n.ganzeNote(2.5, "rechnerisch"), 3);
gleich("Zeugnis 2,49 → 2", n.ganzeNote(2.49), 2);
gleich("10,5 P. → 11", n.ganzePunkte(10.5), 11);
gleich("10,49 P. → 10", n.ganzePunkte(10.49), 10);
gleich("Tendenzen: 2+ = 1,7", n.tendenzZahl("2+"), 1.7);
gleich("Tendenzen: 2− = 2,3", n.tendenzZahl("2−"), 2.3);
gleich("Tendenzen: 1+ = 0,7", n.tendenzZahl("1+"), 0.7);
gleich("Punkte 10 = 2−", n.entsprechung(10), "2−");

// ---------- NB und nachschreiben zählen nicht ----------
{
  const z = datenstand({
    bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }],
    leistungen: [L("KA1", "schriftlich", { a: { note: "2" } }), L("KA2", "schriftlich", { a: { nb: true } }), L("KA3", "schriftlich", { a: { nachschreiben: true } })],
  });
  gleich("NB und nachschreiben zählen nicht", n.ergebnisFuer(z, "k", "h1", "a").schriftlich.wert, 2);
}

// ---------- Gewicht einer Einzelleistung ----------
{
  const z = datenstand({ bereiche: [{ id: "t", name: "Tests", prozent: 100, art: "frei" }], leistungen: [L("T1", "t", { a: { note: "1" } }, 2), L("T2", "t", { a: { note: "4" } })] });
  gleich("Gewicht 2 zählt doppelt", n.ergebnisFuer(z, "k", "h1", "a").somi.wert, 2);
}

// ---------- Überschreibung ----------
{
  const z = datenstand({ bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }], smileys: { a: [2, 2, 2] } });
  z.ueberschreibungen = { k: { h1: { a: { muendlich: { wert: "1", grund: "Test", berechnet: "2" } } } } };
  const e = n.ergebnisFuer(z, "k", "h1", "a");
  gleich("Überschreibung gilt", e.bereiche.muendlich.wert, 1);
  gleich("Berechnete Note bleibt sichtbar", e.bereiche.muendlich.berechnet, 2);
  gleich("Unverändert berechnet → kein Hinweis", e.bereiche.muendlich.ueberschrieben.geaendert, false);
  z.unterricht.sj["k|2026-09-30|1"] = { kurs: "k", datum: "2026-09-30", stunden: [1], eintraege: { a: { leistung: 4 } } };
  const e2 = n.berechneKurs({ ...z }, "k", "h1").personen.get("a");
  gleich("Berechnung geändert → Hinweis", e2.bereiche.muendlich.ueberschrieben.geaendert, true);
}

// ---------- Ausgefallene Stunde und Fehlen zählen nicht ----------
{
  const z = datenstand({ bereiche: [{ id: "muendlich", name: "M", prozent: 100, art: "muendlich" }], smileys: { a: [1, 5] } });
  z.unterricht.sj["k|2026-09-11|1"].ausgefallen = true;
  gleich("Ausgefallene Stunde zählt nicht", n.ergebnisFuer(z, "k", "h1", "a").bereiche.muendlich.wert, 1);
}

// ---------- Fünf Stufen und alte Zwischenstufen (Version 5 → 6) ----------
{
  const f = await import("../../js/speicher/format.js");
  const b = await import("../../js/speicher/bewertung.js");
  gleich("Genau fünf Stufen", b.LEISTUNGEN.map(([k, , w]) => `${k}=${w}`), ["1=1", "2=2", "3=3", "4=4", "5=5"]);
  gleich("Standardpunkte Sek II ohne Zwischenstufen", f.STANDARD_SMILEY_PUNKTE, { "1": 14, "2": 11, "3": 8, "4": 5, "5": 2 });
  const alt = {
    formatVersion: 5,
    einstellungen: { leistungDarstellung: "smileys", noten: { halbe: "zugunsten", smileyPunkte: { "1": 15, "2": 11, "2-3": 9.5, "3": 8, "3-4": 6.5, "4": 5, "5": 2 } } },
    kurse: [],
    unterricht: { sj: { s1: { kurs: "k", datum: "2026-09-01", stunden: [1], eintraege: { a: { leistung: "2-3" }, b: { leistung: "3-4", material: true }, c: { leistung: "4" }, d: { anwesenheit: "f" } } }, s2: { kurs: "k", datum: "2026-09-02", stunden: [1], eintraege: { a: { leistung: "2-3" } } } }, sj2: { s3: { kurs: "k", datum: "2025-09-02", stunden: [1], eintraege: { a: { leistung: "1" } } } } },
  };
  const neu = f.aufAktuellenStand(structuredClone(alt));
  gleich("Format wird aktuell", neu.formatVersion, f.FORMAT_VERSION);
  gleich("Zwischenstufen werden NICHT still umgewandelt", neu.unterricht.sj.s1.eintraege.a.leistung, "2-3");
  gleich("Eigene Punkte bleiben, Zwischenstufen-Punkte entfallen", neu.einstellungen.noten.smileyPunkte, { "1": 15, "2": 11, "3": 8, "4": 5, "5": 2 });
  gleich("Anzahl wird gemeldet", b.zwischenstufenZaehlen(neu), { "2-3": 2, "3-4": 1, gesamt: 3 });
  const besser = b.zwischenstufenUmwandeln(neu.unterricht, "besser");
  gleich("Zur besseren Note: 2–3 → 2, 3–4 → 3", [besser.sj.s1.eintraege.a.leistung, besser.sj.s1.eintraege.b.leistung, besser.sj.s2.eintraege.a.leistung], ["2", "3", "2"]);
  gleich("Material und andere Einträge bleiben", [besser.sj.s1.eintraege.b.material, besser.sj.s1.eintraege.c.leistung, besser.sj.s1.eintraege.d.anwesenheit], [true, "4", "f"]);
  gleich("Nicht betroffenes Schuljahr bleibt dasselbe Objekt", besser.sj2 === neu.unterricht.sj2, true);
  gleich("Danach keine Zwischenstufen mehr", b.zwischenstufenZaehlen({ unterricht: besser }).gesamt, 0);
  const schlechter = b.zwischenstufenUmwandeln(neu.unterricht, "schlechter");
  gleich("Zur schlechteren Note: 2–3 → 3, 3–4 → 4", [schlechter.sj.s1.eintraege.a.leistung, schlechter.sj.s1.eintraege.b.leistung], ["3", "4"]);
  gleich("Ausgangsdaten unverändert", neu.unterricht.sj.s1.eintraege.a.leistung, "2-3");
  // Ältere Sicherung (Version 4) läuft durch alle Schritte bis 6
  const v4 = f.aufAktuellenStand({ formatVersion: 4, einstellungen: {}, kurse: [], unterricht: { sj: { s: { kurs: "k", datum: "2026-09-01", stunden: [1], eintraege: { a: { leistung: "+" } } } } } });
  gleich("Sicherung aus Version 4: + → 2, aktuelles Format", [v4.unterricht.sj.s.eintraege.a.leistung, v4.formatVersion], ["2", f.FORMAT_VERSION]);
}

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
