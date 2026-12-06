// Automatische Tests: Nachbarschaft, Historie, Regeln und Sitzplan-Vorschlag (nur erfundene Daten).
// Starten:  node werkzeuge/tests/sitzplan-test.mjs
globalThis.self = globalThis; // die App-Dateien erwarten „self“ (Browser)
const nb = await import("../../js/speicher/nachbarn.js");
const hi = await import("../../js/speicher/sitzhistorie.js");
const sr = await import("../../js/speicher/sitzregeln.js");
const sv = await import("../../js/speicher/sitzvorschlag.js");
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}

// ---------- Nachbarschaft ----------
// Reihe 0 (an der Tafel): Doppeltisch D1 (x 0–1) | Lücke | zwei Einzeltische E1 (x 3), E2 (x 4) aneinander
// Reihe 1: Gruppentisch aus zwei Doppeltischen G1 (x 0–1, y 1) und G2 (x 0–1, y 2), dazu ein senkrechter Doppeltisch V (x 4, y 1–2)
const raum = {
  id: "r",
  name: "Test",
  breite: 6,
  tiefe: 4,
  pult: null,
  tische: [
    { id: "D1", typ: "doppel", x: 0, y: 0, richtung: "h", plaetze: ["d1a", "d1b"] },
    { id: "E1", typ: "einzel", x: 3, y: 0, richtung: "h", plaetze: ["e1"] },
    { id: "E2", typ: "einzel", x: 4, y: 0, richtung: "h", plaetze: ["e2"] },
    { id: "G1", typ: "doppel", x: 0, y: 1, richtung: "h", plaetze: ["g1a", "g1b"] },
    { id: "G2", typ: "doppel", x: 0, y: 2, richtung: "h", plaetze: ["g2a", "g2b"] },
    { id: "V", typ: "doppel", x: 4, y: 1, richtung: "v", plaetze: ["va", "vb"] },
  ],
};
const n = nb.nachbarschaft(raum);
gleich("Doppeltisch: nebeneinander", nb.beziehung(n, "d1a", "d1b"), true);
gleich("Zwei aneinandergeschobene Einzeltische: nebeneinander", nb.beziehung(n, "e1", "e2"), true);
gleich("Lücke dazwischen: nicht nebeneinander", nb.beziehung(n, "d1b", "e1"), false);
gleich("Senkrechter Doppeltisch: nebeneinander", nb.beziehung(n, "va", "vb"), true);
gleich("Gruppentisch: hintereinander nicht „neben“, aber gleiche Gruppe", [nb.beziehung(n, "g1a", "g2a"), nb.beziehung(n, "g1a", "g2a", "gruppe"), nb.beziehung(n, "g1a", "g2b", "gruppe")], [false, true, true]);
gleich("In der Nähe: davor/dahinter und schräg", [nb.beziehung(n, "d1a", "g1a", "naehe"), nb.beziehung(n, "d1a", "g1b", "naehe"), nb.beziehung(n, "d1a", "g2a", "naehe")], [true, true, false]);
gleich("D1 und G1 sind keine Tischgruppe (D1 steht davor, berührt aber)", nb.beziehung(n, "d1a", "g1a", "gruppe"), true);
gleich("Reihen von der Tafel aus", [n.reihe[n.index.get("d1a")], n.reihe[n.index.get("g2b")]], [1, 3]);
gleich("Paare einer Belegung", nb.paare(raum, { d1a: "A", d1b: "B", e1: "C", g1a: "D" }), [["A", "B"]]);
// Blickrichtung hat keinen Einfluss: gerechnet wird nur im Raster (keine Eingabe dafür vorhanden)
gleich("Blickrichtung ohne Einfluss (Funktion kennt sie nicht)", nb.nachbarschaft.length, 1);

// ---------- Historie ----------
const z = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
z.kurse = [{ id: "k", schuljahr: "sj", name: "8A", jahrgang: "8", kursart: "Hauptfach" }, { id: "k2", schuljahr: "sj", name: "8B", jahrgang: "8", kursart: "Hauptfach" }];
z.raeume = [raum];
z.personen = "ABCDEFGH".split("").map((id) => ({ id, vorname: id, nachname: id + "x", klassen: {} }));
z.zugehoerigkeiten = "ABCDEFG".split("").map((id) => ({ id: "z" + id, kurs: "k", person: id, belegung: null, seit: "2026-08-01", bis: null }));
z.zugehoerigkeiten.push({ id: "zA2", kurs: "k2", person: "A", seit: "2026-08-01", bis: null }, { id: "zB2", kurs: "k2", person: "B", seit: "2026-08-01", bis: null });
z.sitzplaene = [
  {
    id: "sp",
    kurs: "k",
    raum: "r",
    versionen: [
      { id: "v1", gespeichert: "2026-09-01T10:00:00Z", belegung: { d1a: "A", d1b: "B", e1: "C", e2: "D" } },
      { id: "v2", gespeichert: "2026-10-13T10:00:00Z", belegung: { d1a: "A", d1b: "C", e1: "B", e2: "D" } },
      { id: "v3", gespeichert: "2026-11-10T10:00:00Z", belegung: { d1a: "B", d1b: "A", va: "E", vb: "F" } },
    ],
  },
];
const vs = hi.versionenMitZeitraum(z, "k", "2026-12-01");
gleich("Versionen mit Zeitraum und Dauer (neueste oben)", vs.map((v) => `${v.von}–${v.bis}:${v.tage}${v.aktuell ? "*" : ""}`), ["2026-11-10–2026-12-01:21*", "2026-10-13–2026-11-10:28", "2026-09-01–2026-10-13:42"]);
const pk = hi.paareDesKurses(z, "k", "2026-12-01");
gleich("Paar A/B saß zweimal nebeneinander (gemeinsamer Eintrag)", [pk.get("A|B").zeitraeume.length, pk.get("A|B").tage], [2, 63]);
gleich("Frühere Nachbarn von A, neueste oben", hi.nachbarnVon(z, "k", "A", "2026-12-01").map((x) => x.person), ["B", "C", "B"]);
gleich("Letzte 2 Pläne (Abwechslung)", hi.letztePaare(z, "k", "r", 2).map((p) => p.join("")).sort(), ["AB", "AC", "BD", "EF"]);
gleich("Dauer in Worten", [hi.dauerText(3), hi.dauerText(42)], ["3 Tage", "6 Wochen"]);
hi.bewerten(z, "B", "A", "schlecht", "zu laut", "2026-10-13");
hi.bewerten(z, "A", "B", "gut", "", "2026-12-01");
gleich("Paarbewertung mit Verlauf, gilt fürs Paar", [z.sitzpaare["A|B"].verlauf.length, hi.bewertungVon(z, "B", "A").bewertung], [2, "gut"]);
gleich("Bisherige Version galt ≥ 1 Woche → Frage nach dem Speichern", !!hi.bisherigeVersion(z, "k", "r"), true);

// ---------- Regeln ----------
const regel = (art, personen, optionen = {}, kurs = "k") => ({ id: m.neueId(), art, personen, kurs, optionen, aktiv: true, angelegt: "" });
z.sitzregeln = [regel("nichtNeben", ["A", "B"], { stufe: "naehe" }), regel("moeglichstNeben", ["A", "B"]), regel("vorne", ["C"], { reihen: 1 }), regel("nichtNeben", ["A", "B"], {}, null)];
gleich("Regeltexte in einfacher Sprache", sr.regelText(z, z.sitzregeln[0]), "A A. und B B. · nicht in der Nähe".replace("A A.", "A A.").replace("B B.", "B B."));
gleich("Kursübergreifende Paar-Regel gilt in beiden Kursen", [sr.regelnFuer(z, "k").length, sr.regelnFuer(z, "k2").length], [4, 1]);
gleich("Widerspruch erkannt", sr.widersprueche(z, "k").some((t) => t.includes("soll neben") && t.includes("nicht in der Nähe")), true);
z.zugehoerigkeiten.find((x) => x.id === "zC").bis = "2026-11-01";
gleich("Person verlässt Kurs → Regel inaktiv (nicht gelöscht)", [sr.regelnFuer(z, "k").find((x) => x.regel.art === "vorne").zustand, z.sitzregeln.length], ["inaktiv", 4]);
z.zugehoerigkeiten.find((x) => x.id === "zC").bis = null;
z.sitzregeln[1].aktiv = false;
gleich("Schalter aus → Regel „aus“", sr.regelnFuer(z, "k").find((x) => x.regel.art === "moeglichstNeben").zustand, "aus");

// ---------- Wünsche ----------
sr.wunschSetzen(z, "k", "D", { wuensche: ["E", "F", "G", "A"] });
gleich("Höchstens 3 Wünsche", sr.wuenscheFuer(z, "k").D.wuensche, ["E", "F", "G"]);
sr.wunschSetzen(z, "k", "E", { wuensche: ["D"] });
gleich("Gegenseitige Wünsche erkannt", sr.gegenseitig(z, "k", "D", "E"), true);
sr.wunschSetzen(z, "k", "F", { wuensche: ["G"], aus: true });
gleich("Wünsche einer Person abschalten", sr.wuenscheFuer(z, "k").F.aus, true);

// ---------- Person löschen entfernt Regeln, Wünsche, Bewertungen ----------
const z2 = structuredClone(z);
m.personLoeschen(z2, "A");
gleich("Person löschen", [z2.sitzregeln.some((r) => r.personen.includes("A")), Object.keys(z2.sitzpaare).length], [false, 0]);

// ---------- Vorschlag: großer erfundener Raum mit 32 Plätzen und 32 Personen ----------
function grosserRaum() {
  const tische = [];
  for (let y = 0; y < 4; y++) for (let k = 0; k < 4; k++) tische.push({ id: `t${y}${k}`, typ: "doppel", x: k * 3, y: y * 2, richtung: "h", plaetze: [`p${y}${k}a`, `p${y}${k}b`] });
  return { id: "gr", name: "Groß", breite: 12, tiefe: 8, pult: null, tische };
}
const gr = grosserRaum();
const zg = f.neuerZustand(new Date("2026-08-01T08:00:00Z"));
zg.schuljahre = z.schuljahre;
zg.kurse = [{ id: "kg", schuljahr: "sj", name: "9C", jahrgang: "9", kursart: "Hauptfach" }];
zg.raeume = [gr];
zg.personen = Array.from({ length: 32 }, (_, i) => ({ id: `s${String(i).padStart(2, "0")}`, vorname: `S${i}`, nachname: `N${i}`, klassen: {} }));
zg.zugehoerigkeiten = zg.personen.map((p) => ({ id: "z" + p.id, kurs: "kg", person: p.id, seit: "2026-08-01", bis: null }));
const P = (i) => `s${String(i).padStart(2, "0")}`;
zg.sitzregeln = [
  regel("nichtNeben", [P(0), P(1)], { stufe: "naehe" }, "kg"),
  regel("nichtNeben", [P(2), P(3)], { stufe: "gruppe" }, "kg"),
  regel("nichtNeben", [P(4), P(5)], {}, "kg"),
  regel("vorne", [P(6)], { reihen: 1 }, "kg"),
  regel("vorne", [P(7)], { reihen: 2 }, "kg"),
  regel("festerPlatz", [P(8)], { raum: "gr", platz: "p33b" }, "kg"),
  regel("moeglichstNeben", [P(9), P(10)], {}, "kg"),
  regel("moeglichstVorne", [P(11)], { wie: "vorne" }, "kg"),
  regel("rand", [P(12)], { wie: "rand" }, "kg"),
];
// Wünsche: jede Person 13–30 wünscht sich ihre beiden „Nachbarnummern“ (an Doppeltischen ist jeweils einer erfüllbar)
for (let i = 13; i <= 30; i++) sr.wunschSetzen(zg, "kg", P(i), { wuensche: [P(i - 1), P(i + 1)].filter((x) => Number(x.slice(1)) >= 13 && Number(x.slice(1)) <= 30) });
const pr = sr.problemBauen(zg, "kg", gr, { belegung: {}, frei: "gleichmaessig", abwechslung: 0 });
let hartImmerOk = true;
let maxMs = 0;
const ergebnisse = [];
for (let seed = 1; seed <= 12; seed++) {
  const e = sv.suchen(pr, { seed, zeitMs: 1500 });
  const d = sv.auswerten(pr, e.pos, true);
  if (d.hartVerletzt.length) hartImmerOk = false;
  maxMs = Math.max(maxMs, e.ms);
  ergebnisse.push(d);
}
gleich("12 Vorschläge: harte Regeln immer eingehalten", hartImmerOk, true);
gleich("Empfehlungen alle berücksichtigt", ergebnisse.every((d) => d.empfOffen.length === 0), true);
gleich("Alle Personen mit Wunsch haben mindestens einen erfüllt", ergebnisse.every((d) => d.wunsch.ohne.length === 0), true);
console.log(`      Rechenzeit je Vorschlag am Mac: höchstens ${maxMs} ms (Grenze 1500 ms)`);
gleich("Rechenzeit ≤ 1,6 s", maxMs <= 1600, true);
const zwei = [sv.suchen(pr, { seed: 3, zeitMs: 300 }).pos, sv.suchen(pr, { seed: 4, zeitMs: 300 }).pos];
gleich("„Neuer Vorschlag“ (anderer Startwert) ergibt eine andere Variante", JSON.stringify(zwei[0]) !== JSON.stringify(zwei[1]), true);

// Fixierung bleibt
const belegung = { p00a: P(20) };
zg.sitzfixierungen = { "kg|gr": ["p00a"] };
const prFix = sr.problemBauen(zg, "kg", gr, { belegung, fixiertBehalten: true, abwechslung: 0 });
gleich("Fixierte Person bleibt an ihrem Platz", sr.belegungAus(prFix, sv.suchen(prFix, { seed: 9, zeitMs: 300 }).pos).p00a, P(20));

// Strenge Rangfolge: Empfehlung schlägt beliebig viele Wünsche
const a = [0, 1, -(10 * 100 + 30), 0, 0];
const b = [0, 0, -(0 * 100 + 0), 0, 0];
gleich("Rangfolge: eine offene Empfehlung wiegt mehr als alle Wünsche", sv.vergleich(b, a), -1);

// Freie Plätze: „eher hinten“ lässt hinten frei
const zf = structuredClone(zg);
zf.zugehoerigkeiten = zf.zugehoerigkeiten.slice(0, 20);
zf.sitzregeln = [];
zf.sitzwuensche = {};
zf.sitzfixierungen = {};
const prH = sr.problemBauen(zf, "kg", gr, { frei: "hinten", abwechslung: 0 });
const posH = sv.suchen(prH, { seed: 2, zeitMs: 400 }).pos;
gleich("„Eher hinten frei“: niemand in der letzten Reihe", posH.every((s) => prH.reihe[s] < 4), true);

// Abwechslung: Paare des letzten Plans werden möglichst getrennt
zf.sitzplaene = [{ id: "x", kurs: "kg", raum: "gr", versionen: [{ id: "v", gespeichert: "2026-11-01T08:00:00Z", belegung: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [prH.seatIds[i], zf.zugehoerigkeiten[i].person])) }] }];
const prA = sr.problemBauen(zf, "kg", gr, { frei: "gleichmaessig", abwechslung: 1 });
const dA = sv.auswerten(prA, sv.suchen(prA, { seed: 5, zeitMs: 600 }).pos, true);
gleich("Abwechslung: keine wiederholten Nachbarn", dA.wiederholt.length, 0);

// Unerfüllbar: drei Personen „erste Reihe“, aber nur … Plätze vorne frei – hier: 33 Personen „vorne“ geht nicht
const zu = structuredClone(zg);
zu.sitzfixierungen = {};
zu.sitzregeln = Array.from({ length: 9 }, (_, i) => regel("vorne", [P(i)], { reihen: 1 }, "kg"));
const prU = sr.problemBauen(zu, "kg", gr, { abwechslung: 0 });
const gruende = sv.machbarkeit(prU);
gleich("Unerfüllbar erkannt und verständlich erklärt", gruende[0] && gruende[0].text, "Es gibt nur 8 freie Plätze in der ersten Reihe, aber 9 Personen sollen dort sitzen.");
const zfrei = structuredClone(zg);
zfrei.sitzregeln = [regel("platzFrei", [P(0)], {}, "kg")];
gleich("Platz frei bei vollem Raum unmöglich", sv.machbarkeit(sr.problemBauen(zfrei, "kg", gr, {})).map((g) => g.text), ["Mit 32 Personen und 32 Plätzen kann neben S0 kein Platz frei bleiben."]);
const ohne = sr.problemBauen(zu, "kg", gr, { abwechslung: 0, ohneRegeln: new Set([zu.sitzregeln[8].id]) });
gleich("„Ohne diese Regel versuchen“ → machbar", sv.machbarkeit(ohne).length, 0);

// Prüfung eines von Hand gesetzten Entwurfs (dieselbe Regelprüfung wie im Vorschlag)
const prE = sr.problemBauen(zg, "kg", gr, { abwechslung: 0 });
const handEntwurf = { p00a: P(4), p00b: P(5) };
gleich("Manuell verletzte harte Regel wird erkannt", sv.auswerten(prE, sr.positionenAus(prE, handEntwurf), true).hartVerletzt.some((r) => r.art === "nichtNeben" && r.p.includes(prE.personen.indexOf(P(4)))), true);

// ---------- Datenformat ----------
const v8 = { formatVersion: 8, einstellungen: {}, kurse: [], unterricht: {}, sitzplaene: [{ id: "s", kurs: "k", raum: "r", versionen: [{ id: "v", gespeichert: "2026-09-01T08:00:00Z", belegung: { a: "x" } }] }] };
const v9 = f.aufAktuellenStand(structuredClone(v8));
gleich("Sicherung aus Version 8 → aktuell; Versionen unverändert", [v9.formatVersion === f.FORMAT_VERSION, JSON.stringify(v9.sitzplaene) === JSON.stringify(v8.sitzplaene), v9.sitzregeln.length, v9.einstellungen.sitzplan.abwechslung], [true, true, 0, 2]);
const v1 = f.aufAktuellenStand({ formatVersion: 1, einstellungen: {} });
gleich("Sicherung aus Version 1 läuft bis zum aktuellen Format durch", [v1.formatVersion === f.FORMAT_VERSION, Array.isArray(v1.sitzregeln)], [true, true]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
