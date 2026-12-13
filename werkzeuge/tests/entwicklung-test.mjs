// Automatische Tests: „So hast du dich entwickelt“ und Ziele (Nachtrag 13.12., Fassung 2). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const en = await import("../../js/speicher/entwicklung.js");
const ns = await import("../../js/speicher/notensperre.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const frisch = (z) => JSON.parse(JSON.stringify(z));
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 50, art: "muendlich" }, { id: "tests", name: "Tests", prozent: 50, art: "frei" }] } }];
  z.personen = ["a", "b"].map((id) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), klassen: {}, kontakte: [] }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-01", bis: null }));
  z.unterricht = { sj: {} };
  z.leistungen = [];
  z.listen = [];
  return z;
}
let z;
const stunde = (iso) => (z.unterricht.sj[`k|${iso}|1`] = z.unterricht.sj[`k|${iso}|1`] || { kurs: "k", datum: iso, stunden: [1], eintraege: {} });
const smiley = (iso, pid, stufe, extra = {}) => (stunde(iso).eintraege[pid] = { ...(stunde(iso).eintraege[pid] || {}), leistung: String(stufe), ...extra });
const bid = (text) => z.beobachtungsBibliothek.eintraege.find((x) => x.text === text).id;
const bem = (iso, pid, text, i = 0) => {
  const e = stunde(iso);
  e.beobachtungen = e.beobachtungen || {};
  e.beobachtungen[pid] = [...(e.beobachtungen[pid] || []), { id: `${iso}-${i}-${text}`, eintrag: bid(text) }];
};
const leistung = (id, titel, datum, typ, note, bereich = "tests") => z.leistungen.push({ id, kurs: "k", bereich, typ, titel, datum, gewicht: 1, eintraege: { a: { note } } });
const plus = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const H1 = { person: "a", zeitraum: "h1", von: "2026-08-01", bis: "2027-01-31" };

// ---------- Test 1: Testkind mit vier Verbesserungen ----------
z = stand();
const q1 = [3, 3, 3, 4, 3, 3, 3, 3, 3, 3]; // Ø 3,1
const q2 = [2, 2, 2, 3, 2, 2, 2, 2, 2, 3]; // Ø 2,2
q1.forEach((s, i) => smiley(plus("2026-08-17", i * 7), "a", s, i < 5 ? { material: true } : {}));
q2.forEach((s, i) => smiley(plus("2026-11-09", i * 7), "a", s, i === 0 ? { material: true } : {}));
["2026-08-24", "2026-09-07", "2026-09-21"].forEach((t, i) => bem(t, "a", "ruft rein", i));
leistung("v2", "Vok-Test 2", "2026-10-01", "voka", "4");
leistung("v3", "Vok-Test 3", "2026-12-01", "voka", "2");
z = frisch(z);
let r = en.berechne(z, { ...H1, kurs: z.kurse[0] });
const texte = r.saetze.map((x) => x.text);
gleich("Mitarbeit ↗ deutlich", texte.includes("Deine Mitarbeit hat sich im zweiten Quartal deutlich verbessert – du bist viel öfter aktiv dabei als im ersten Quartal."), true);
gleich("Material ↗ mit Häufigkeitswörtern", texte.includes("Im ersten Quartal fehlte dein Material häufig, im zweiten Quartal nur noch einmal."), true);
gleich("Vokabeltest ↗ „von einer 4 auf eine 2“", texte.includes("Im Vok-Test 3 hast du dich gegenüber dem letzten Test von einer 4 auf eine 2 verbessert."), true);
gleich("Reinrufen ↗", texte.includes("Früher hast du öfter hineingerufen – inzwischen meldest du dich und wartest, bis du drankommst."), true);
gleich("Alle in Gruppe ↗", r.saetze.filter((x) => x.gruppe === "auf").length >= 4, true);
gleich("Abschluss bei deutlich mehr ↗", r.abschluss && r.abschluss.text, "Du bist auf einem guten Weg – mach weiter so!");
gleich("Keine Durchschnitte, Prozente oder TPU-Stufen im Satz", texte.some((t) => /Ø|%|\d,\d|\bTPU\b|\bTP\b/.test(t)), false);
gleich("Auslöser mit Zahlen nur für die Lehrkraft", r.saetze.find((x) => x.schluessel === "e|materialBesser").ausloeser, "Material fehlt: 5× → 1×");

// ---------- Test 2: höchstens 8, höchstens 2 je Bereich, Reihenfolge der Gruppen ----------
z = stand();
q1.forEach((s, i) => smiley(plus("2026-08-17", i * 7), "a", 2));
q2.forEach((s, i) => smiley(plus("2026-11-09", i * 7), "a", 4, { material: true }));
for (const [i, t] of ["lässt sich leicht ablenken", "ruft rein", "stört die Gruppenarbeit", "arbeitet oberflächlich", "Hefter unvollständig", "beteiligt sich selten"].entries()) {
  bem(plus("2026-11-10", i), "a", t, 1);
  bem(plus("2026-11-17", i), "a", t, 2);
}
["hilft anderen", "arbeitet gut im Team"].forEach((t, i) => (bem(plus("2026-11-24", i), "a", t, 3), bem(plus("2026-12-01", i), "a", t, 4)));
leistung("t1", "Test 1", "2026-09-10", "test", "4");
leistung("t2", "Test 2", "2026-10-10", "test", "3");
leistung("t3", "Test 3", "2026-12-10", "test", "2");
z = frisch(z);
r = en.berechne(z, { ...H1, kurs: z.kurse[0] });
const proBereich = {};
for (const x of r.saetze) proBereich[x.bereich] = (proBereich[x.bereich] || 0) + 1;
const RANG = { auf: 0, stabil: 1, ab: 2 };
gleich("Höchstens 8 Sätze", r.saetze.length <= 8, true);
gleich("Höchstens 2 je Bereich", Math.max(...Object.values(proBereich)) <= 2, true);
gleich("Gruppen sortiert ↗ → ↘", r.saetze.every((x, i) => !i || RANG[r.saetze[i - 1].gruppe] <= RANG[x.gruppe]), true);
// Test 5: Testreihe 4, 3, 2
gleich("Testreihe 4, 3, 2 → von Test zu Test besser", r.alle.some((x) => x.text === "Deine Test-Ergebnisse werden von Test zu Test besser."), true);
// Test 6: Verschlechterung → Tipp
const tipps = en.tippsZu(z, r.saetze, { daten: { mitarbeitSchlechter: { tipp: "TIPP-M" }, hausaufgabenSchwach: { tipp: "" }, evaSchwach: { tipp: "" }, materialFehlt: { tipp: "TIPP-MAT" } } }, "TIPP-TPU");
gleich("Zu ↘ passende Tipps (Mitarbeit, Material, Bemerkungen)", ["TIPP-M", "TIPP-MAT"].every((t) => tipps.some((x) => x.text === t)) && tipps.length >= 3, true);

// ---------- Test 4: EVA 55 % → 92 % → „fast immer“ ----------
z = stand();
const eva = (id, datum, stati) => z.listen.push({ id, kurs: "k", art: "eva", titel: "EVA", datum, quartal: null, spalten: stati.map((_, i) => ({ id: `${id}${i}`, titel: `${i}`, gewicht: 1, datum: plus(datum, i) })), eintraege: Object.fromEntries(stati.map((st, i) => [`${id}${i}`, { a: { status: st } }])) });
eva("e1", "2026-09-01", ["ok", "nicht", "ok", "nach", "ok", "nicht"]); // ≈ 57 %
eva("e2", "2026-11-16", ["ok", "ok", "ok", "ok", "gut", "nach"]); // ≈ 91 %
z = frisch(z);
r = en.berechne(z, { ...H1, kurs: z.kurse[0] });
gleich("EVA ↗ mit „fast immer“", r.saetze.map((x) => x.text).includes("Deine Aufgaben in der Lernzeit erledigst du inzwischen fast immer – ein großer Schritt nach vorn."), true);

// ---------- Häufigkeits- und Quotenwörter ----------
gleich("Häufigkeitswörter", [0, 1, 2, 3, 4, 5, 9].map((x) => en.haeufigWort(x)), ["kein einziges Mal", "einmal", "zweimal", "mehrmals", "mehrmals", "häufig", "häufig"]);
gleich("Quotenwörter", [0.95, 0.9, 0.75, 0.55, 0.3].map((x) => en.quoteWort(x)), ["fast immer", "fast immer", "meistens", "oft, aber nicht immer", "nur manchmal"]);

// ---------- Test 7/8: Ziele ----------
z = stand();
q1.forEach((s, i) => smiley(plus("2026-08-17", i * 4), "a", 3));
["2026-08-20", "2026-09-03", "2026-09-24", "2026-10-08"].forEach((t, i) => bem(t, "a", "lässt sich leicht ablenken", i));
["2026-09-17", "2026-09-24"].forEach((t, i) => bem(t, "a", "hilft anderen", i));
leistung("x1", "Test 1", "2026-09-20", "test", "5");
z = frisch(z);
const Q1 = { person: "a", zeitraum: "q1", von: "2026-08-01", bis: "2026-10-31", kurs: z.kurse[0] };
const vs = en.zielVorschlaege(z, Q1);
gleich("3–5 Vorschläge", vs.length >= 3 && vs.length <= 5, true);
gleich("Ziele zu Ablenkung, Test und Stärke", ["ablenkung", "test", "staerkeHelfen"].every((k) => vs.some((x) => x.katalog === k)), true);
let d = frisch(z);
const ziel = en.zielVereinbaren(d, { person: "a", kurs: d.kurse[0], zeitraum: "q1", text: vs.find((x) => x.katalog === "ablenkung").text, katalog: "ablenkung" }, new Date("2026-10-20T10:00:00Z"));
en.zielVereinbaren(d, { person: "a", kurs: d.kurse[0], zeitraum: "q1", text: "Ich lese jede Woche ein Kapitel.", katalog: null }, new Date("2026-10-20T10:00:00Z"));
let zweimal = false;
try {
  en.zielVereinbaren(d, { person: "a", kurs: d.kurse[0], zeitraum: "q1", text: "Drittes Ziel", katalog: null });
} catch {
  zweimal = true;
}
gleich("Gespeichert für Q2, höchstens zwei", [ziel.fuer, d.ziele.length, zweimal], ["q2", 2, true]);
// Im Q2: Ablenkung nur einmal → erreicht; eigenes Ziel → von Hand
bem("2026-11-20", "a", "lässt sich leicht ablenken", 9);
d = frisch(d);
gleich("Q2: Vorschlag „erreicht“ (Prüfmerkmal erfüllt), eigenes Ziel von Hand", [en.zielPruefen(d, d.ziele[0]), en.zielPruefen(d, d.ziele[1])], ["erreicht", null]);
const Q2 = { person: "a", zeitraum: "q2", von: "2026-11-01", bis: "2027-01-31", kurs: d.kurse[0] };
gleich("Satz „erreicht“ in der Entwicklung", en.berechne(d, Q2).saetze.some((x) => x.text === `Dein Ziel „${ziel.text.replace(/\.$/, "")}“ hast du erreicht – super!`), true);
en.zielBewerten(d, ziel.id, "teilweise");
d = frisch(d);
gleich("Geändert auf „teilweise“ → passender Satz", en.berechne(d, Q2).saetze.some((x) => x.text.startsWith("An deinem Ziel „")), true);
gleich("Im Halbjahr gelten die Ziele für Q2", en.zieleFuer(d, "a", "k", "h1").length, 2);

// ---------- Datenformat 28 → 29 ----------
const alt = { ...stand(), formatVersion: 28 };
delete alt.ziele;
delete alt.einstellungen.entwicklung;
alt.rueckmeldungen = { "a|k|q1": { gut: [], noch: [], tipp: [] } };
const neu = f.aufAktuellenStand(alt);
gleich("Format 29: ziele [], eigene Texte {}, Rückmeldungen unverändert", [neu.formatVersion, neu.ziele, neu.einstellungen.entwicklung, neu.rueckmeldungen["a|k|q1"].gut], [f.FORMAT_VERSION, [], {}, []]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
