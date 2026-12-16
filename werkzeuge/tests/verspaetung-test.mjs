// Automatische Tests: „V“ für Verspätung (Nachtrag 15.12.). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const b = await import("../../js/speicher/bewertung.js");
const n = await import("../../js/speicher/noten.js");
const st = await import("../../js/speicher/stempel.js");
const rm = await import("../../js/speicher/rueckmeldung.js");
const en = await import("../../js/speicher/entwicklung.js");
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
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 100, art: "muendlich" }] } }];
  z.personen = ["a", "b"].map((id) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), klassen: {}, kontakte: [] }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-01", bis: null }));
  z.unterricht = { sj: {} };
  return z;
}
const plus = (iso, k) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + k);
  return d.toISOString().slice(0, 10);
};
let z = stand();
const neu = (iso) => (z.unterricht.sj[`k|${iso}|1`] = z.unterricht.sj[`k|${iso}|1`] || { kurs: "k", datum: iso, stunden: [1], eintraege: {} });

// 1. Werkzeug: an / aus
let e = b.neuerEintrag({ kurs: "k", datum: "2026-09-01", stunden: [1] });
st.tippen(e, "a", { art: "verspaetet" });
gleich("Tipp setzt V", b.verspaetet(e.eintraege.a), true);
st.tippen(e, "a", { art: "verspaetet" });
gleich("Zweiter Tipp entfernt V (aufgeräumt)", b.aufraeumen(e), null);
// 2. fehlt ↔ V schließen sich aus; Smiley trotz V
e = b.neuerEintrag({ kurs: "k", datum: "2026-09-01", stunden: [1] });
st.tippen(e, "a", { art: "verspaetet" });
st.tippen(e, "a", { art: "leistung", wert: "2" });
gleich("Smiley trotz V", [e.eintraege.a.leistung, b.verspaetet(e.eintraege.a)], ["2", true]);
st.tippen(e, "a", { art: "fehlt" });
gleich("„fehlt“ → V entfällt", [b.fehlt(e.eintraege.a), b.verspaetet(e.eintraege.a), b.aufraeumen(e).eintraege.a.verspaetet], [true, false, undefined]);
st.tippen(e, "a", { art: "verspaetet" });
gleich("V → „fehlt“ entfällt", [b.fehlt(e.eintraege.a), b.verspaetet(e.eintraege.a)], [false, true]);

// 4. Noten und Mitarbeit mit und ohne V identisch
z = stand();
for (let i = 0; i < 8; i++) neu(plus("2026-09-01", i * 7)).eintraege.a = { leistung: String(1 + (i % 3)) };
const ohne = n.berechneKurs(frisch(z), "k", "q1").personen.get("a").gesamt.wert;
for (let i = 0; i < 8; i++) z.unterricht.sj[`k|${plus("2026-09-01", i * 7)}|1`].eintraege.a.verspaetet = true;
const mit = n.berechneKurs(frisch(z), "k", "q1").personen.get("a").gesamt.wert;
const summen = b.summen(frisch(z), "k", "2026-08-01", "2026-10-31").fuer("a");
gleich("Note mit und ohne V gleich; keine Fehlzeit", [ohne === mit, summen.fehlt], [true, 0]);

// 5. Rückmeldesätze
const satz = (zz) => {
  const v = rm.vorschlaege(frisch(zz), { person: "a", kurse: ["k"], von: "2026-08-01", bis: "2027-01-31" });
  return [...v.gut, ...v.noch, ...v.tipp].map((x) => x.schluessel);
};
z = stand();
for (let i = 0; i < 20; i++) neu(plus("2026-09-01", i * 3)).eintraege.a = { leistung: "3" };
gleich("0 V bei 20 Stunden → „immer pünktlich“", satz(z).includes("d|puenktlich"), true);
for (let i = 0; i < 3; i++) z.unterricht.sj[`k|${plus("2026-09-01", i * 3)}|1`].eintraege.a.verspaetet = true;
gleich("3 V → „mehrmals“ plus Tipp", ["d|verspaetet34", "dt|verspaetet34"].every((k) => satz(z).includes(k)), true);
for (let i = 3; i < 6; i++) z.unterricht.sj[`k|${plus("2026-09-01", i * 3)}|1`].eintraege.a.verspaetet = true;
gleich("6 V → Satz „häufig“", satz(z).includes("d|verspaetet5"), true);
z.unterricht.sj[`k|${plus("2026-09-01", 0)}|1`].beobachtungen = { a: [{ id: "x1", eintrag: z.beobachtungsBibliothek.eintraege.find((x) => x.text === "ist pünktlich und vorbereitet").id }, { id: "x2", eintrag: z.beobachtungsBibliothek.eintraege.find((x) => x.text === "ist pünktlich und vorbereitet").id }] };
for (const k of Object.keys(z.unterricht.sj)) delete z.unterricht.sj[k].eintraege.a.verspaetet;
gleich("Bemerkung „ist pünktlich und vorbereitet“ gewinnt bei 0 V", satz(z).includes("d|puenktlich"), false);

// 6. Entwicklung: Q1 5 V, Q2 1 V
z = stand();
for (let i = 0; i < 10; i++) neu(plus("2026-08-17", i * 7)).eintraege.a = { leistung: "3", ...(i < 5 ? { verspaetet: true } : {}) };
for (let i = 0; i < 8; i++) neu(plus("2026-11-09", i * 7)).eintraege.a = { leistung: "3", ...(i === 0 ? { verspaetet: true } : {}) };
z = frisch(z);
const H1 = { person: "a", zeitraum: "h1", von: "2026-08-01", bis: "2027-01-31", kurs: z.kurse[0] };
gleich("Entwicklung „häufig … nur noch einmal“", en.berechne(z, H1).saetze.some((x) => x.text === "Im ersten Quartal kamst du häufig zu spät, im zweiten Quartal nur noch einmal – du bist deutlich pünktlicher geworden."), true);

// 7. Zielvorschlag ab 3 V und Prüfmerkmal
z = stand();
for (let i = 0; i < 10; i++) neu(plus("2026-08-17", i * 7)).eintraege.a = { leistung: "3", ...(i % 3 === 0 ? { verspaetet: true } : {}) };
z = frisch(z);
const Q1 = { person: "a", zeitraum: "q1", von: "2026-08-01", bis: "2026-10-31", kurs: z.kurse[0] };
gleich("Zielvorschlag „pünktlich“ ab 3 V", en.zielVorschlaege(z, Q1).some((x) => x.katalog === "puenktlich"), true);
const d = frisch(z);
const ziel = en.zielVereinbaren(d, { person: "a", kurs: d.kurse[0], zeitraum: "q1", text: "Ich bin zu Stundenbeginn pünktlich an meinem Platz.", katalog: "puenktlich" });
for (let i = 0; i < 6; i++) d.unterricht.sj[`k|${plus("2026-11-09", i * 7)}|1`] = { kurs: "k", datum: plus("2026-11-09", i * 7), stunden: [1], eintraege: { a: { leistung: "2", ...(i === 0 ? { verspaetet: true } : {}) } } };
gleich("Q2 mit 1 V → „erreicht“", en.zielPruefen(frisch(d), ziel), "erreicht");

// Datenformat 29 → 30
const alt = { ...stand(), formatVersion: 29 };
gleich("Format 30, Daten unverändert", [f.aufAktuellenStand(alt).formatVersion, Object.keys(f.aufAktuellenStand(alt).unterricht.sj).length], [f.FORMAT_VERSION, 0]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
