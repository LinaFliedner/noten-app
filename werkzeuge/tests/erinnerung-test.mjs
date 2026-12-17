// Automatische Tests: Erinnerung „Wie lief's heute?“ (Regeln, Sterne, Tageswerte, Datenformat 19).
// Nur erfundene Daten („5b Englisch“, „Q1 Bio“, „Testkind A“). Starten:  node werkzeuge/tests/erinnerung-test.mjs
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const eh = await import("../../js/speicher/erinnerungheute.js");
const b = await import("../../js/speicher/bewertung.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// Schuljahr mit Raster 1–6; Dienstag (8.12.2026): 1.–2. 5b Englisch (Doppelstunde), 3. Q1 Bio, 4. 7a Mathe, 5. 6c Kunst
// Montag (7.12.): 1. 5b, 2. Q1, 3. 7a · Freitag (11.12.): 1. 5b, 2. Q1, 3. 7a, 4. 6c, 5. 9d, 6. 8e (6 Stunden)
const raster = [["08:00", "08:45"], ["08:50", "09:35"], ["09:50", "10:35"], ["10:40", "11:25"], ["11:40", "12:25"], ["12:30", "13:15"]].map(([von, bis], i) => ({ nr: i + 1, von, bis }));
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-03", ende: "2027-06-25", halbjahr2: "2027-02-01", archiviert: false, ferien: [{ von: "2026-12-21", bis: "2027-01-05", name: "Weihnachtsferien" }], freieTage: [], stundenraster: raster, stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  const kurse = ["5b Englisch", "Q1 Bio", "7a Mathe", "6c Kunst", "9d Physik", "8e Chemie"];
  z.kurse = kurse.map((name, i) => ({ id: "k" + i, schuljahr: "sj", name, jahrgang: "8", kursart: "Hauptfach", farbe: "course-0" + (i + 1) }));
  z.personen = ["A", "B"].map((x) => ({ id: "p" + x, vorname: "Testkind", nachname: x, klassen: {} }));
  z.zugehoerigkeiten = z.kurse.flatMap((k) => z.personen.map((p) => ({ id: k.id + p.id, kurs: k.id, person: p.id, seit: "2026-08-03", bis: null })));
  const felder = {};
  const setze = (tag, nr, k) => (felder[`${tag}-${nr}`] = { kurs: k, raum: null });
  setze(2, 1, "k0"); setze(2, 2, "k0"); setze(2, 3, "k1"); setze(2, 4, "k2"); setze(2, 5, "k3");
  setze(1, 1, "k0"); setze(1, 2, "k1"); setze(1, 3, "k2");
  ["k0", "k1", "k2", "k3", "k4", "k5"].forEach((k, i) => setze(5, i + 1, k));
  z.schuljahre[0].stundenplaene = [{ id: "plan", gueltigAb: "2026-08-03", felder }];
  z.unterricht = { sj: {} };
  return z;
}
const zeit = (iso, hm) => new Date(`${iso}T${hm}:00`);
const eintragen = (z, s, e) => (z.unterricht.sj[s.kennung] = { kurs: s.kurs, datum: s.datum, stunden: s.stunden, eintraege: {}, ...e });
const alle = { pA: { leistung: "2" }, pB: { anwesenheit: "f" } };

// 1. Vier Stunden (eine Doppelstunde = 1 Stern), zwei eingetragen
let z = stand();
const di = "2026-12-08";
const bl = b.stundenEinesTages(z, di).stunden;
eintragen(z, bl[0], { eintraege: alle });
eintragen(z, bl[1], { abgeschlossen: true });
let st = eh.sterneAm(z, di, zeit(di, "14:00"));
gleich("1. Doppelstunde = 1 Stern → 4 Sterne", st.length, 4);
gleich("1. … 2 gefüllt, 2 Umriss", st.map((s) => s.zustand), ["voll", "voll", "offen", "offen"]);
gleich("1. Texte unter den Sternen", st.map((s) => [s.kurs.name, s.text]), [["5b Englisch", "1.–2. Std."], ["Q1 Bio", "3. Std."], ["7a Mathe", "4. Std."], ["6c Kunst", "5. Std."]]);
// 2. Zwischenstand → halb
eintragen(z, bl[2], { eintraege: { pA: { leistung: "3" } } });
gleich("2. Zwischenstand → halber Stern", eh.sterneAm(z, di, zeit(di, "14:00"))[2].zustand, "halb");
// 4. Ausfall → grau gestrichelt; „Doch stattgefunden“ macht es rückgängig
eintragen(z, bl[3], { ausgefallen: true });
gleich("4. Ausgefallen", eh.sterneAm(z, di, zeit(di, "14:00"))[3].zustand, "ausgefallen");
z.unterricht.sj[bl[3].kennung].ausgefallen = false;
gleich("4. Doch stattgefunden → wieder offen", eh.sterneAm(z, di, zeit(di, "14:00"))[3].zustand, "offen");
// 5. Alle gefüllt bzw. ausgefallen → fertig
eintragen(z, bl[2], { eintraege: alle });
eintragen(z, bl[3], { ausgefallen: true });
gleich("5. Alle erledigt (ausgefallen zählt als erledigt)", eh.alleErledigt(eh.sterneAm(z, di, zeit(di, "14:00"))), true);
gleich("5. … dann keine automatische Erinnerung mehr", eh.automatischFaellig(z, zeit(di, "14:00"), {}), false);

// 6./7. Gestern 3 offen, heute 2 offen
z = stand();
const mo = "2026-12-07";
const dib = b.stundenEinesTages(z, di).stunden;
eintragen(z, dib[0], { eintraege: alle });
eintragen(z, dib[1], { ohneBewertung: { grund: "film", text: "", behalten: false } });
let inh = eh.inhalt(z, zeit(di, "14:00"));
gleich("6. Nur heute: 2 offene Sterne von heute, nichts von gestern", [inh.heute.filter(eh.nochOffen).length, inh.gestern.length], [2, 0]);
gleich("6. Gestrige Stunden bleiben im System offen (Woche)", b.stundenEinesTages(z, mo).stunden.map((s) => b.stundenStatus(z, s)), ["offen", "offen", "offen"]);
z.einstellungen.erinnerungBewerten = { an: true, zeitraum: "heute-gestern" };
inh = eh.inhalt(z, zeit(di, "14:00"));
gleich("7. „heute und gestern“: zweite Linie mit 3 Sternen", inh.gestern.length, 3);
gleich("7. Vorgestern (Sonntag/ältere Tage) nie", eh.inhalt(z, zeit("2026-12-09", "14:00")).gestern.every((s) => s.stunde.datum === di), true);

// 8. Vor dem Ende der letzten Stunde → keine automatische Erinnerung; danach ja
z = stand();
gleich("8. Vor Ende der letzten Stunde (12:00) → nein", eh.automatischFaellig(z, zeit(di, "12:00"), {}), false);
gleich("8. Nach Ende (12:30) → ja", eh.automatischFaellig(z, zeit(di, "12:30"), {}), true);
gleich("8. Nur vergangene Stunden als Sterne (10:00 → 1 Stern)", eh.sterneAm(z, di, zeit(di, "10:00")).length, 1);

// 9. „Später“ → nach 2 Stunden höchstens einmal erneut
let t = eh.angezeigt({}, zeit(di, "12:30"));
gleich("9. Direkt danach nicht erneut", eh.automatischFaellig(z, zeit(di, "13:30"), t), false);
gleich("9. Nach 2 Stunden erneut", eh.automatischFaellig(z, zeit(di, "14:30"), t), true);
t = eh.angezeigt(t, zeit(di, "14:30"));
gleich("9. Danach nicht mehr am selben Tag", eh.automatischFaellig(z, zeit(di, "18:00"), t), false);
// 10. „Heute nicht mehr erinnern“ → am selben Tag nicht, am nächsten Tag wieder
t = eh.nichtMehrHeute({}, zeit(di, "12:30"));
gleich("10. Heute nicht mehr", eh.automatischFaellig(z, zeit(di, "16:00"), t), false);
gleich("10. Nächster Tag (Mittwoch ohne Unterricht) → nein, Freitag nach der 6. → ja", [eh.automatischFaellig(z, zeit("2026-12-09", "16:00"), t), eh.automatischFaellig(z, zeit("2026-12-11", "13:20"), t)], [false, true]);
// 11. Wochenende, Ferien → nie
gleich("11. Samstag → nein", eh.automatischFaellig(z, zeit("2026-12-12", "16:00"), {}), false);
gleich("11. Ferientag (Montag 21.12.) → nein", eh.automatischFaellig(z, zeit("2026-12-21", "16:00"), {}), false);
// 12. Sechs Stunden → 6 Sterne in einer Linie
gleich("12. Freitag: 6 Sterne", eh.sterneAm(z, "2026-12-11", zeit("2026-12-11", "14:00")).length, 6);
// Aus-Schalter, Kurs ohne Erinnerung, archivierter Kurs
z.einstellungen.erinnerungBewerten = { an: false, zeitraum: "heute" };
gleich("Erinnerung aus → nie", eh.automatischFaellig(z, zeit(di, "14:00"), {}), false);
z = stand();
z.kurse[3].ohneErinnerung = true;
z.kurse[2].archiviert = true;
gleich("Kurs ohne Erinnerung / archiviert → kein Stern", eh.sterneAm(z, di, zeit(di, "14:00")).map((s) => s.kurs.name), ["5b Englisch", "Q1 Bio"]);
// Tageswerte nach 14 Tagen gelöscht
const alt = { "2026-11-20": { anzahl: 1 }, "2026-11-30": { anzahl: 2 }, [di]: { anzahl: 1 } };
gleich("Tageswerte älter als 14 Tage werden gelöscht", Object.keys(eh.aufraeumen(alt, zeit(di, "12:00"))), ["2026-11-30", di]);

// 16. Migration „14 Tage“ → „nur heute“, Bewertungen unverändert
const altStand = { formatVersion: 18, einstellungen: { erinnerungBewerten: { an: true, tage: 14 } }, unterricht: { sj: { x: { eintraege: { pA: { leistung: "2" } }, ausgefallen: true }, y: { eintraege: { pB: { leistung: "4" } }, abgeschlossen: true } } } };
const neu = f.aufAktuellenStand(structuredClone(altStand));
gleich("16. Einstellung jetzt „nur heute“", neu.einstellungen.erinnerungBewerten, { an: true, zeitraum: "heute" });
gleich("16. Bewertungen, Zwischenstände, Ausfälle unverändert", neu.unterricht, altStand.unterricht);
gleich("16. Aus bleibt aus", f.aufAktuellenStand({ formatVersion: 18, einstellungen: { erinnerungBewerten: { an: false, tage: 3 } } }).einstellungen.erinnerungBewerten, { an: false, zeitraum: "heute" });
gleich("Datenformat aktuell", neu.formatVersion, f.FORMAT_VERSION);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
