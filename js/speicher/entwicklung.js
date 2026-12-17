// ===================================================================
// „So hast du dich entwickelt“ und „Dein Ziel fürs nächste Quartal“ (Nachtrag 13.12., Fassung 2).
//
// Rein rechnend. Alle Sätze und Ziele stammen aus dem Katalog (entwicklungskatalog.js, bearbeitbar in den
// Einstellungen). Die App setzt nur festgelegte Platzhalter ein – KEINE Textgenerierung.
// Erlaubt im Satz: Titel eigener Tests/Arbeiten, eigene Noten, Häufigkeits- und Quotenwörter, Quartalsbezeichnungen.
// Nicht im Satz: Durchschnitte, Prozente, Gewichte, Punktsummen, Vergleiche mit anderen, TPU-Stufennamen.
// Auslöser (mit Zahlen) nur für die Lehrkraft – nie in Gesprächsansicht oder PDF. Keine Namen oder Noten in Logs.
//
// Gespeichert:
//   rueckmeldungen[<Person>|<Kurs>|<Zeitraum>].entwicklung = [{ schluessel, text, an, gruppe, eigen?, geaendert? }]
//   ziele = [{ id, person, kurs, schuljahr, von: "q1", fuer: "q2", text, katalog, vereinbart, auswertung? }]
//   einstellungen.entwicklung = { saetze: { id: text }, ziele: { id: text }, bemerkungen: { text: satz }, haeufig, quote }
// ===================================================================
import * as fz from "./fehlzeiten.js";
import * as m from "./modell.js";
import * as n from "./noten.js";
import * as b from "./bewertung.js";
import * as bo from "./beobachtungen.js";
import * as li from "./listen.js";
import * as tpu from "./tpu.js";
import * as lt from "./leistungstypen.js";
import * as K from "./entwicklungskatalog.js";

export const MAX_SAETZE = 8;
export const MAX_PRO_BEREICH = 2;
export const GRUPPEN = [
  ["auf", "↗ Das hat sich verbessert"],
  ["stabil", "→ Das ist stabil"],
  ["ab", "↘ Das ist schwieriger geworden"],
];
export const NAECHSTER = { q1: "q2", q2: "q3", h1: "q3", q3: "q4" };
const QUARTAL_WORT = { q1: "im ersten Quartal", q2: "im zweiten Quartal", q3: "im dritten Quartal", q4: "im vierten Quartal" };
const klein = (t) => String(t || "").trim().toLocaleLowerCase("de");
const gross = (t) => (t ? t.charAt(0).toLocaleUpperCase("de") + t.slice(1) : t);
const mittel = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null);
const hatNote = (e) => !!e && e.note !== undefined && e.note !== null && e.note !== "";
const minus = (t) => String(t ?? "").replace(/-/g, "−");

// ---------- Katalog mit eigenen Texten ----------
export function katalog(z) {
  const e = ((z && z.einstellungen) || {}).entwicklung || {};
  const saetze = {};
  for (const [id, s] of Object.entries(K.SAETZE)) saetze[id] = { ...s, text: (e.saetze || {})[id] ?? s.text };
  const ziele = {};
  for (const [id, s] of Object.entries(K.ZIELE)) ziele[id] = { ...s, text: (e.ziele || {})[id] ?? s.text };
  const bemerkungen = { ...K.BEMERKUNG_BESSER, ...(e.bemerkungen || {}) };
  return { saetze, ziele, bemerkungen, haeufig: { ...K.HAEUFIG, ...(e.haeufig || {}) }, quote: { ...K.QUOTE, ...(e.quote || {}) } };
}

/** Häufigkeitswort: 0 kein einziges Mal · 1 einmal · 2 zweimal · 3–4 mehrmals · ab 5 häufig */
export function haeufigWort(anzahl, kat = katalog(null)) {
  if (anzahl <= 0) return kat.haeufig[0];
  if (anzahl === 1) return kat.haeufig[1];
  if (anzahl === 2) return kat.haeufig[2];
  return anzahl <= 4 ? kat.haeufig.mehrmals : kat.haeufig.haeufig;
}
/** Quote in Worten: ab 90 % fast immer · 70–89 % meistens · 50–69 % oft, aber nicht immer · darunter nur manchmal */
export function quoteWort(q, kat = katalog(null)) {
  if (q >= 0.9) return kat.quote.fastImmer;
  if (q >= 0.7) return kat.quote.meistens;
  if (q >= 0.5) return kat.quote.oft;
  return kat.quote.manchmal;
}

/** Platzhalter einsetzen (nur festgelegte Platzhalter). Satzanfang groß. */
export function einsetzen(text, werte) {
  const t = String(text).replace(/\{(\w+)\}/g, (all, k) => (werte[k] !== undefined && werte[k] !== null ? String(werte[k]) : all));
  return gross(t.replace(/\s+/g, " ").trim());
}

// ---------- Zeitraum und Hälften ----------
/** { von, bis, haelften: [[v1,b1],[v2,b2]], qVorher, qJetzt, quartale: ["q1","q2"] | null, sj } */
export function zeitraumInfo(z, kurs, zeitraum, von, bis) {
  const sj = m.schuljahr(z, kurs.schuljahr);
  const zr = sj ? b.zeitraeume(sj) : {};
  const quartale = { h1: ["q1", "q2"], h2: ["q3", "q4"] }[zeitraum] || null;
  if (quartale && zr[quartale[0]] && zr[quartale[1]]) {
    return { sj, von, bis, quartale, haelften: [zr[quartale[0]], zr[quartale[1]]], qVorher: QUARTAL_WORT[quartale[0]], qJetzt: QUARTAL_WORT[quartale[1]] };
  }
  const mitte = m.isoDatum(new Date((m.ausIso(von).getTime() + m.ausIso(bis).getTime()) / 2));
  const d = m.ausIso(mitte);
  d.setDate(d.getDate() + 1);
  return { sj, von, bis, quartale: null, haelften: [[von, mitte], [m.isoDatum(d), bis]], qVorher: "in der ersten Hälfte des Quartals", qJetzt: "in der zweiten Hälfte des Quartals" };
}

// ---------- Daten je Zeitraum ----------
/** Schnellbewertung: Smiley-Werte je Stunde und „Material fehlt“ (Stunden mit „fehlt“ zählen nicht). */
export function schnellbewertung(z, kursId, pid, von, bis) {
  const werte = [];
  let material = 0;
  for (const e of b.eintraegeDesKurses(z, kursId, von, bis)) {
    if (b.istAusgefallen(e, null, z) || b.ohneMitarbeit(e)) continue;
    const p = (e.eintraege || {})[pid];
    if (!p || b.fehlt(p)) continue;
    if (p.material) material += 1;
    if (p.leistung && String(p.leistung) in b.STUFEN_WERT) werte.push({ datum: e.datum, wert: b.STUFEN_WERT[String(p.leistung)] });
  }
  return { werte, schnitt: mittel(werte.map((x) => x.wert)), anzahl: werte.length, material };
}

/** Listen-Quote einer Art („hausaufgaben“ | „eva“) mit Datum je Eintrag. */
export function listenEintraege(z, kursId, pid, von, bis, art) {
  const out = [];
  for (const d of li.erfuellung(z, kursId, pid, von, bis).details) {
    if (d.liste.art !== art) continue;
    const datum = d.spalte.datum || d.liste.datum || null;
    if (datum && (datum < von || datum > bis)) continue;
    out.push({ datum: datum || von, anteil: d.anteil, gewicht: d.gewicht });
  }
  return out;
}
const quoteAus = (l) => {
  const g = l.reduce((s, x) => s + x.gewicht, 0);
  return g ? l.reduce((s, x) => s + x.anteil * x.gewicht, 0) / g : null;
};

/** Bemerkungen (ohne Doppelzählung mit TPU) je Kurzbeobachtung: Map(id → Anzahl). */
export function bemerkungen(z, kursId, pid, von, bis) {
  const liste = tpu.ohneDoppelte(z, bo.filtern(z, { person: pid, kurse: [kursId], von, bis }));
  const map = new Map();
  for (const x of liste) map.set(x.eintrag, (map.get(x.eintrag) || 0) + 1);
  return map;
}
const zahlText = (z, map, text) => {
  for (const [id, a] of map) {
    const e = bo.eintrag(z, id);
    if (e && klein(e.text) === klein(text)) return a;
  }
  return 0;
};

/** Verwarnungen (TPU) im Zeitraum. */
export const verwarnungen = (z, kursId, pid, von, bis) => tpu.zaehlen(tpu.filtern(z, { person: pid, kurse: [kursId], von, bis })).gesamt;

/** Noten-Wert als Note (Sek I 1…6; Sek II Punkte → Note, nur für Kurve und Vergleiche). */
const alsNote = (sekII, w) => (w === null || w === undefined ? null : sekII ? Math.min(6, Math.max(1, (17 - w) / 3)) : w);

const TEST_IDS = new Set(["test", "voka", "lzk"]);
export function istTest(z, l) {
  if (l.bereich === "schriftlich") return false;
  if (!l.typ) return /test|kontrolle|lzk/i.test(l.titel || "");
  const t = lt.typ(z, l.typ);
  return TEST_IDS.has(l.typ) || (t && /test|kontrolle/i.test(t.name || ""));
}
const typName = (z, l) => {
  const t = l.typ && lt.typ(z, l.typ);
  return t ? t.name : "Test";
};

/** Leistungen der Person im Kurs (bis zum Zeitraumende), mit Note, nach Datum. */
export function leistungen(z, kurs, pid, bis) {
  const sekII = m.istSekII(kurs);
  return (z.leistungen || [])
    .filter((l) => l.kurs === kurs.id && l.datum && l.datum <= bis && hatNote((l.eintraege || {})[pid]))
    .sort((a, c) => (a.datum < c.datum ? -1 : a.datum > c.datum ? 1 : 0))
    .map((l) => {
      const e = l.eintraege[pid];
      const w = n.notenWert(sekII, e);
      return { l, titel: l.titel, datum: l.datum, note: minus(e.note), wert: w, alsNote: alsNote(sekII, w), art: l.bereich === "schriftlich" ? "arbeit" : istTest(z, l) ? "test" : "leistung", typ: l.typ || null, typName: typName(z, l) };
    });
}

// ---------- Wochenwerte (Kurve und Wende) ----------
const montag = (iso) => {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return m.isoDatum(d);
};
export function wochen(z, kursId, pid, von, bis) {
  const sb = schnellbewertung(z, kursId, pid, von, bis);
  const ha = listenEintraege(z, kursId, pid, von, bis, "hausaufgaben");
  const ev = listenEintraege(z, kursId, pid, von, bis, "eva");
  const map = new Map();
  const woche = (iso) => {
    const k = montag(iso);
    if (!map.has(k)) map.set(k, { woche: k, werte: [], ha: [], eva: [] });
    return map.get(k);
  };
  for (const x of sb.werte) woche(x.datum).werte.push(x.wert);
  for (const x of ha) woche(x.datum).ha.push(x);
  for (const x of ev) woche(x.datum).eva.push(x);
  const liste = [...map.values()].sort((a, c) => (a.woche < c.woche ? -1 : 1));
  // Mitarbeit: nur Wochen mit mindestens 2 bewerteten Stunden; geglättet (gleitender Durchschnitt über 3 Wochen)
  const mit = liste.filter((w) => w.werte.length >= 2).map((w) => ({ woche: w.woche, wert: mittel(w.werte) }));
  const geglaettet = mit.map((w, i) => ({ woche: w.woche, wert: mittel(mit.slice(Math.max(0, i - 1), i + 2).map((x) => x.wert)) }));
  return {
    mitarbeit: mit,
    geglaettet,
    hausaufgaben: liste.filter((w) => w.ha.length).map((w) => ({ woche: w.woche, quote: quoteAus(w.ha) })),
    eva: liste.filter((w) => w.eva.length).map((w) => ({ woche: w.woche, quote: quoteAus(w.eva) })),
  };
}

// ---------- Sätze ----------
/**
 * Alle zutreffenden Sätze → [{ schluessel, bereich, gruppe: "auf"|"stabil"|"ab", staerke, text, ausloeser, tipp?, anlass? }]
 * (gruppiert, je Bereich höchstens 2, insgesamt höchstens 8)
 */
export function berechne(z, { person, kurs, zeitraum, von, bis }) {
  const kat = katalog(z);
  const S = kat.saetze;
  const info = zeitraumInfo(z, kurs, zeitraum, von, bis);
  const [[v1, b1], [v2, b2]] = info.haelften;
  const sekII = m.istSekII(kurs);
  const pid = person;
  const werte = { q_vorher: info.qVorher, q_jetzt: info.qJetzt };
  const roh = [];
  const satz = (id, extra = {}) => einsetzen(S[id].text, { ...werte, ...extra });
  const neu = (bereich, gruppe, staerke, schluessel, text, ausloeser, weiteres = {}) => roh.push({ bereich, gruppe, staerke, schluessel, text, ausloeser, ...weiteres });

  // --- Mitarbeit ---
  const sb1 = schnellbewertung(z, kurs.id, pid, v1, b1);
  const sb2 = schnellbewertung(z, kurs.id, pid, v2, b2);
  const wo = wochen(z, kurs.id, pid, von, bis);
  if (sb1.anzahl >= 4 && sb2.anzahl >= 4) {
    const D = sb1.schnitt - sb2.schnitt;
    const aus = `Mitarbeit ${String(sb1.schnitt.toFixed(1)).replace(".", ",")} → ${String(sb2.schnitt.toFixed(1)).replace(".", ",")} (${sb1.anzahl} / ${sb2.anzahl} Stunden)`;
    const wochenwerte = wo.mitarbeit.map((x) => x.wert);
    const sd = wochenwerte.length >= 6 ? Math.sqrt(mittel(wochenwerte.map((x) => (x - mittel(wochenwerte)) ** 2))) : 0;
    if (D >= 0.7) neu("mitarbeit", "auf", D, "e|mitarbeitDeutlichBesser", satz("mitarbeitDeutlichBesser"), aus);
    else if (D >= 0.3) neu("mitarbeit", "auf", D, "e|mitarbeitLeichtBesser", satz("mitarbeitLeichtBesser"), aus);
    else if (D <= -0.7) neu("mitarbeit", "ab", -D, "e|mitarbeitDeutlichSchlechter", satz("mitarbeitDeutlichSchlechter"), aus, { tipp: "mitarbeit", anlass: "mitarbeit" });
    else if (D <= -0.3) neu("mitarbeit", "ab", -D, "e|mitarbeitLeichtSchlechter", satz("mitarbeitLeichtSchlechter"), aus, { tipp: "mitarbeit", anlass: "mitarbeit" });
    else if (sd >= 0.9) neu("mitarbeit", "stabil", 0.2, "e|mitarbeitSchwankend", satz("mitarbeitSchwankend"), `${aus} · stark schwankend`);
    else {
      const niveau = (sb1.schnitt + sb2.schnitt) / 2;
      if (niveau <= 2.0) neu("mitarbeit", "stabil", 0.3, "e|mitarbeitStabilGut", satz("mitarbeitStabilGut"), aus, { staerkeAnlass: "staerkeMitarbeit" });
      else if (niveau <= 3.5) neu("mitarbeit", "stabil", 0.1, "e|mitarbeitStabilMittel", satz("mitarbeitStabilMittel"), aus);
      else neu("mitarbeit", "stabil", 0.1, "e|mitarbeitStabilSchwach", satz("mitarbeitStabilSchwach"), aus, { anlass: "mitarbeit" });
    }
  }
  // Wende (mindestens 8 Wochen): erst schlechter, letzte 4 Wochen ≥ 0,5 besser als der Tiefpunkt – oder umgekehrt
  if (wo.mitarbeit.length >= 8) {
    const w = wo.mitarbeit.map((x) => x.wert);
    const vorne = w.slice(0, w.length - 4);
    const letzte = mittel(w.slice(-4));
    const tief = Math.max(...vorne);
    const hoch = Math.min(...vorne);
    const start = mittel(w.slice(0, 2));
    if (tief - start >= 0.3 && tief - letzte >= 0.5) neu("mitarbeit", "auf", tief - letzte, "e|mitarbeitWendeAuf", satz("mitarbeitWendeAuf"), "Mitarbeit: Tiefpunkt, danach wieder besser");
    else if (start - hoch >= 0.3 && letzte - hoch >= 0.5) neu("mitarbeit", "ab", letzte - hoch, "e|mitarbeitWendeAb", satz("mitarbeitWendeAb"), "Mitarbeit: Hochpunkt, danach schwächer", { tipp: "mitarbeit", anlass: "mitarbeit" });
  }

  // --- Klassenarbeiten / Klausuren, Tests, weitere Leistungen ---
  const alle = leistungen(z, kurs, pid, bis);
  const schritt = sekII ? 3 : 1;
  const gut = (x) => (sekII ? x.wert >= 10 : x.wert <= 2.3);
  const besser = (a, c) => (sekII ? c.wert - a.wert : a.wert - c.wert); // > 0: c besser als a
  const arbeiten = alle.filter((x) => x.art === "arbeit");
  if (arbeiten.length >= 2 && arbeiten[arbeiten.length - 1].datum >= von) {
    const [a, c] = arbeiten.slice(-2);
    const d = besser(a, c);
    const aus = `${a.titel}: ${a.note} → ${c.titel}: ${c.note}`;
    if (d >= schritt) neu("arbeiten", "auf", d / schritt, "e|arbeitBesser", satz("arbeitBesser", { test: c.titel, note_vorher: a.note, note_jetzt: c.note }), aus);
    else if (d <= -schritt) neu("arbeiten", "ab", -d / schritt, "e|arbeitSchlechter", satz("arbeitSchlechter", { test: c.titel, note_jetzt: c.note }), aus, { tipp: "test", anlass: "test" });
    else if (gut(a) && gut(c)) neu("arbeiten", "stabil", 0.3, "e|arbeitGleichGut", satz("arbeitGleichGut", { note_vorher: a.note, note_jetzt: c.note }), aus, { staerkeAnlass: "staerkeTests" });
    else neu("arbeiten", "stabil", 0.1, "e|arbeitGleich", satz("arbeitGleich"), aus);
  }
  const testTypen = new Map();
  for (const x of alle.filter((y) => y.art === "test")) {
    const k = x.typ || "test";
    if (!testTypen.has(k)) testTypen.set(k, []);
    testTypen.get(k).push(x);
  }
  for (const [typ, reihe] of testTypen) {
    if (reihe.length < 2 || reihe[reihe.length - 1].datum < von) continue;
    const [a, c] = reihe.slice(-2);
    const d = besser(a, c);
    const voka = typ === "voka" || /vokabel/i.test(c.typName);
    const aus = `${a.titel}: ${a.note} → ${c.titel}: ${c.note}`;
    const letzte3 = reihe.slice(-3);
    const reiheBesser = letzte3.length >= 3 && besser(letzte3[0], letzte3[1]) > 0 && besser(letzte3[1], letzte3[2]) > 0;
    if (reiheBesser) neu("tests", "auf", besser(letzte3[0], letzte3[2]) / schritt, `e|testReihe|${typ}`, satz("testReihe", { testtyp: c.typName }), letzte3.map((x) => `${x.titel}: ${x.note}`).join(" → "));
    if (d >= schritt) neu("tests", "auf", d / schritt, `e|testBesser|${typ}`, satz("testBesser", { test: c.titel, note_vorher: a.note, note_jetzt: c.note }), aus);
    else if (d <= -schritt) {
      neu("tests", "ab", -d / schritt, `e|testSchlechter|${typ}`, satz("testSchlechter", { test: c.titel, note_jetzt: c.note }), aus, { tipp: "test", anlass: voka ? "vokabel" : "test" });
      if (voka) neu("tests", "ab", -d / schritt - 0.01, "e|vokabelZusatz", satz("vokabelZusatz"), aus, { anlass: "vokabel" });
    } else if (gut(a) && gut(c)) neu("tests", "stabil", 0.3, `e|testKonstantGut|${typ}`, satz("testKonstantGut", { testtyp: c.typName }), aus, { staerkeAnlass: "staerkeTests" });
  }
  for (const x of alle.filter((y) => y.art === "leistung" && y.datum >= von)) {
    if (x.alsNote !== null && x.alsNote <= 2.3) neu("leistungen", "auf", 0.6, `e|leistungGelungen|${x.l.id}`, satz("leistungGelungen", { leistung: x.titel }), `${x.titel}: ${x.note}`);
    else if (x.alsNote !== null && x.alsNote >= 4) neu("leistungen", "ab", 0.6, `e|leistungSchwierig|${x.l.id}`, satz("leistungSchwierig", { leistung: x.titel }), `${x.titel}: ${x.note}`);
  }
  // Test-/Arbeitsziel: letzte Note 4 oder schlechter
  const letzteTA = [...alle].reverse().find((x) => x.art !== "leistung");
  const testSchwach = !!(letzteTA && letzteTA.alsNote !== null && letzteTA.alsNote >= 3.7 && letzteTA.datum >= von);

  // --- Quartale (nur Halbjahr): gesperrte Noten haben Vorrang ---
  if (info.quartale) {
    const qWert = (q) => {
      const e = n.berechneKurs(z, kurs.id, q);
      const r = e.personen.get(pid);
      if (!r) return null;
      if (r.gesperrt) return { wert: r.gesperrt.wert ?? n.notenWert(sekII, { note: r.gesperrt.anzeige }), text: r.gesperrt.anzeige };
      return r.gesamt.wert === null || r.gesamt.wert === undefined ? null : { wert: r.gesamt.wert, text: n.wertKurz(sekII, r.gesamt.wert, e.halbe) };
    };
    const a = qWert(info.quartale[0]);
    const c = qWert(info.quartale[1]);
    if (a && c && a.wert !== null && c.wert !== null) {
      const d = sekII ? c.wert - a.wert : a.wert - c.wert;
      const aus = `${info.quartale[0].toUpperCase()}: ${a.text} → ${info.quartale[1].toUpperCase()}: ${c.text}`;
      if (d >= schritt) neu("quartale", "auf", d / schritt, "e|quartalBesser", satz("quartalBesser"), aus);
      else if (d <= -schritt) neu("quartale", "ab", -d / schritt, "e|quartalSchlechter", satz("quartalSchlechter"), aus);
      else neu("quartale", "stabil", 0.05, "e|quartalGleich", satz("quartalGleich"), aus);
    }
  }

  // --- Hausaufgaben und EVA/OLZ (≥ 20 Prozentpunkte, je 3 Einträge) ---
  for (const [art, bereich, ids] of [["hausaufgaben", "hausaufgaben", ["hausaufgabenBesser", "hausaufgabenStabilGut", "hausaufgabenSchlechter"]], ["eva", "eva", ["evaBesser", "evaStabilGut", "evaSchlechter"]]]) {
    const l1 = listenEintraege(z, kurs.id, pid, v1, b1, art);
    const l2 = listenEintraege(z, kurs.id, pid, v2, b2, art);
    if (l1.length < 3 || l2.length < 3) continue;
    const q1 = quoteAus(l1);
    const q2 = quoteAus(l2);
    const aus = `${art === "eva" ? "EVA/OLZ" : "Hausaufgaben"} ${Math.round(q1 * 100)} % → ${Math.round(q2 * 100)} % (${l1.length} / ${l2.length} Einträge)`;
    if (q2 - q1 >= 0.2) neu(bereich, "auf", (q2 - q1) * 5, `e|${ids[0]}`, satz(ids[0], { quote_wort: quoteWort(q2, kat) }), aus, { thema: bereich });
    else if (q1 - q2 >= 0.2) neu(bereich, "ab", (q1 - q2) * 5, `e|${ids[2]}`, satz(ids[2]), aus, { tipp: bereich, anlass: bereich, thema: bereich });
    else if (q2 >= 0.9) neu(bereich, "stabil", 0.2, `e|${ids[1]}`, satz(ids[1], { quote_wort: quoteWort(q2, kat) }), aus, { thema: bereich });
  }

  // --- Material (zusammen ≥ 2): deutlich weniger = mindestens halbiert und ≥ 2 weniger ---
  const m1 = sb1.material;
  const m2 = sb2.material;
  if (m1 + m2 >= 2) {
    const aus = `Material fehlt: ${m1}× → ${m2}×`;
    if (m2 <= m1 / 2 && m1 - m2 >= 2) neu("material", "auf", (m1 - m2) / 2, "e|materialBesser", satz("materialBesser", { haeufig_vorher: haeufigWort(m1, kat), haeufig_jetzt: haeufigWort(m2, kat) }), aus);
    else if (m2 >= Math.max(2, m1 * 2) && m2 - m1 >= 2) neu("material", "ab", (m2 - m1) / 2, "e|materialSchlechter", satz("materialSchlechter", { haeufig_jetzt: haeufigWort(m2, kat) }), aus, { tipp: "material", anlass: "material" });
  } else if (sb1.anzahl + sb2.anzahl >= 8 && m1 + m2 === 0) neu("material", "stabil", 0.05, "e|materialStabilGut", satz("materialStabilGut"), "Material fehlt: 0×");

  // --- Bemerkungen je Kurzbeobachtung (zusammen ≥ 2) ---
  const be1 = bemerkungen(z, kurs.id, pid, v1, b1);
  const be2 = bemerkungen(z, kurs.id, pid, v2, b2);
  for (const id of new Set([...be1.keys(), ...be2.keys()])) {
    const e = bo.eintrag(z, id);
    if (!e || bo.istFest(e.id)) continue;
    const a = be1.get(id) || 0;
    const c = be2.get(id) || 0;
    if (a + c < 2) continue;
    const aus = `${e.text}: ${a}× → ${c}×`;
    const kategorie = bo.kategorie(z, e.kategorie);
    const thema = /hausaufgabe/i.test(e.text) ? "hausaufgaben" : null;
    const bereich = `bem|${e.kategorie}`;
    const anlass = K.BEMERKUNG_ZIEL[klein(e.text)] || null;
    if (e.art === "entwicklung") {
      if ((a > 0 && c === 0) || (a >= 2 && c <= a / 2)) {
        const t = kat.bemerkungen[klein(e.text)];
        if (t) neu(bereich, "auf", (a - c) / Math.max(1, a), `e|bem+|${id}`, einsetzen(t, werte), aus, { thema, bemerkung: true });
      } else if ((c > 0 && a === 0) || (c >= 2 && c >= a * 2)) {
        const s = e.rmSatz || "";
        if (s) neu(bereich, "ab", (c - a) / Math.max(1, c), `e|bem-|${id}`, einsetzen(S.entwicklungZuletzt.text + s, werte), aus, { thema, bemerkung: true, tippBemerkung: id, anlass });
      }
    } else {
      if ((c > 0 && a === 0) || (c >= 2 && c >= a * 2)) {
        if (e.rmSatz) neu(bereich, "auf", (c - a) / Math.max(1, c), `e|bem+s|${id}`, einsetzen(S.staerkeNeu.text + e.rmSatz, werte), aus, { thema, bemerkung: true, staerkeAnlass: anlass });
      } else if ((a > 0 && c === 0) || (a >= 2 && c <= a / 2)) {
        const ein = K.BEREICH_EINSETZUNG[klein(kategorie && kategorie.name)] || "Hier";
        neu(bereich, "ab", (a - c) / Math.max(1, a), `e|bem-s|${id}`, satz("staerkeWeg", { bereich: ein }), aus, { thema, bemerkung: true });
      }
    }
  }

  // --- Pünktlichkeit (Nachtrag 15.12.; zusammen ≥ 3, deutlich weniger = mindestens halbiert) ---
  const vz1 = b.verspaetungen(z, [kurs.id], pid, v1, b1).length;
  const vz2 = b.verspaetungen(z, [kurs.id], pid, v2, b2).length;
  if (vz1 + vz2 >= 3) {
    const aus = `Verspätungen: ${vz1}× → ${vz2}×`;
    if (vz2 < vz1 && vz2 <= vz1 / 2) neu("verspaetung", "auf", (vz1 - vz2) / 2, "e|verspaetungBesser", satz("verspaetungBesser", { haeufig_vorher: haeufigWort(vz1, kat), haeufig_jetzt: haeufigWort(vz2, kat) }), aus);
    else if (vz2 > vz1 && vz2 >= Math.max(2, vz1 * 2)) neu("verspaetung", "ab", (vz2 - vz1) / 2, "e|verspaetungSchlechter", satz("verspaetungSchlechter"), aus, { tipp: "verspaetung", anlass: "puenktlich" });
  }

  // --- Anwesenheit (Nachtrag 16.12.): nur bei deutlicher Veränderung (≥ 20 Prozentpunkte, je Hälfte ≥ 4 erfasste Stunden) ---
  const f1 = fz.fuerPerson(z, kurs.id, pid, v1, b1, b1);
  const f2 = fz.fuerPerson(z, kurs.id, pid, v2, b2, b2);
  if (f1.gehalten >= 4 && f2.gehalten >= 4) {
    const d = f1.quote - f2.quote;
    const aus = `Fehlzeiten: ${f1.fehlt}/${f1.gehalten} → ${f2.fehlt}/${f2.gehalten} erfasste Stunden`;
    if (d >= 0.2) neu("fehlzeit", "auf", d * 5, "e|fehlzeitBesser", satz("fehlzeitBesser"), aus);
    else if (d <= -0.2) neu("fehlzeit", "ab", -d * 5, "e|fehlzeitSchlechter", satz("fehlzeitSchlechter"), aus, { tipp: "fehlzeit", anlass: "anwesenheit" });
  }

  // --- Regelverhalten inkl. TPU (zusammen ≥ 3) ---
  const t1 = verwarnungen(z, kurs.id, pid, v1, b1);
  const t2 = verwarnungen(z, kurs.id, pid, v2, b2);
  if (t1 + t2 >= 3) {
    const aus = `Verwarnungen: ${t1}× → ${t2}×`;
    if (t2 <= t1 / 2 && t1 - t2 >= 2) neu("regel", "auf", (t1 - t2) / 2, "e|regelBesser", satz("regelBesser"), aus);
    else if (t2 >= Math.max(2, t1 * 2) && t2 - t1 >= 2) neu("regel", "ab", (t2 - t1) / 2, "e|regelSchlechter", satz("regelSchlechter"), aus, { tipp: "regel", anlass: "regel" });
  }

  // --- Ziel aus dem letzten Zeitraum ---
  for (const ziel of zieleFuer(z, pid, kurs.id, zeitraum)) {
    const st = zielStatus(z, ziel);
    if (!st) continue;
    const id = { erreicht: "zielErreicht", teilweise: "zielTeilweise", nicht: "zielNicht" }[st];
    neu(`ziel|${ziel.id}`, st === "nicht" ? "ab" : "auf", 5, `e|ziel|${ziel.id}`, satz(id, { ziel: ziel.text.replace(/\.$/, "") }), `Ziel: ${st === "erreicht" ? "erreicht" : st === "teilweise" ? "teilweise erreicht" : "noch nicht erreicht"}`);
  }

  // --- Doppelungen: Bemerkung mit Verhalten schlägt Quote ---
  const bemThemen = new Set(roh.filter((x) => x.bemerkung && x.thema).map((x) => x.thema));
  const ohneDoppel = roh.filter((x) => x.bemerkung || !x.thema || !bemThemen.has(x.thema));

  // --- Auswahl: je Bereich höchstens 2, Gruppen ↗ → ↘, nach Stärke, höchstens 8 ---
  const RANG = { auf: 0, stabil: 1, ab: 2 };
  const sortiert = [...ohneDoppel].sort((a, c) => RANG[a.gruppe] - RANG[c.gruppe] || c.staerke - a.staerke);
  const proBereich = new Map();
  const auswahl = [];
  for (const x of sortiert) {
    const k = proBereich.get(x.bereich) || 0;
    if (k >= MAX_PRO_BEREICH) continue;
    // Ziele des letzten Zeitraums zählen immer mit (eigener Bereich)
    proBereich.set(x.bereich, k + 1);
    auswahl.push(x);
  }
  // Höchstens 8: gleichmäßig über die Gruppen kürzen (stärkste behalten), Reihenfolge der Gruppen bleibt
  let ergebnis = auswahl;
  if (auswahl.length > MAX_SAETZE) {
    const behalten = new Set([...auswahl].sort((a, c) => c.staerke - a.staerke).slice(0, MAX_SAETZE));
    ergebnis = auswahl.filter((x) => behalten.has(x));
  }
  // Abschluss (optional): deutlich mehr ↗ als ↘
  const auf = ergebnis.filter((x) => x.gruppe === "auf").length;
  const ab = ergebnis.filter((x) => x.gruppe === "ab").length;
  const abschluss = auf >= ab + 2 ? { bereich: "abschluss", gruppe: "abschluss", staerke: 0, schluessel: "e|abschluss", text: satz("abschluss"), ausloeser: "mehr ↗ als ↘ (abwählbar)" } : null;
  return { saetze: ergebnis, abschluss, testSchwach, info, alle: roh };
}

/** Tipps (Rückmeldekatalog) zu den ↘-Sätzen – für „So kannst du dich verbessern“, sofern dort Platz ist. */
export function tippsZu(z, saetze, rmEinst, tpuTipp) {
  const kat = katalog(z);
  const tipps = [];
  for (const x of saetze) {
    if (x.gruppe !== "ab") continue;
    let t = null;
    if (x.tippBemerkung) {
      const e = bo.eintrag(z, x.tippBemerkung);
      if (e && e.rmTipp) t = { schluessel: `t|${e.id}`, text: e.rmTipp, ausloeser: `zu: ${e.text}` };
    } else if (x.tipp === "mitarbeit") t = { schluessel: "dt|mitarbeitSchlechter", text: rmEinst.daten.mitarbeitSchlechter.tipp, ausloeser: "zu: Mitarbeit schwächer" };
    else if (x.tipp === "hausaufgaben") t = { schluessel: "dt|hausaufgabenSchwach", text: rmEinst.daten.hausaufgabenSchwach.tipp, ausloeser: "zu: Hausaufgaben" };
    else if (x.tipp === "eva") t = { schluessel: "dt|evaSchwach", text: rmEinst.daten.evaSchwach.tipp, ausloeser: "zu: EVA/OLZ" };
    else if (x.tipp === "material") t = { schluessel: "dt|materialFehlt", text: rmEinst.daten.materialFehlt.tipp, ausloeser: "zu: Material" };
    else if (x.tipp === "regel") t = { schluessel: "tpu|tipp", text: tpuTipp, ausloeser: "zu: Verwarnungen" };
    else if (x.tipp === "fehlzeit" && rmEinst.daten.fehlzeitHinweis) t = { schluessel: "dt|fehlzeitHinweis", text: rmEinst.daten.fehlzeitHinweis.tipp, ausloeser: "zu: Fehlzeiten" };
    else if (x.tipp === "verspaetung" && rmEinst.daten.verspaetet34) t = { schluessel: "dt|verspaetet34", text: rmEinst.daten.verspaetet34.tipp, ausloeser: "zu: Verspätungen" };
    else if (x.tipp === "test") t = { schluessel: "e|tippTest", text: kat.saetze.tippTest.text, ausloeser: "zu: Tests" };
    if (t && t.text && !tipps.some((y) => y.schluessel === t.schluessel)) tipps.push({ ...t, anzahl: 1 });
  }
  return tipps;
}

// ---------- Auswahl der Lehrkraft (Sätze) ----------
const schluesselVon = (pid, kursId, zeitraum) => `${pid}|${kursId || "alle"}|${zeitraum}`;
/** Was gezeigt wird: gespeicherte Auswahl, sonst die Vorschläge (alle an). → { saetze: [S], gespeichert, vorschlag } */
export function anzeige(z, opt) {
  const v = berechne(z, opt);
  const gesp = ((z.rueckmeldungen || {})[schluesselVon(opt.person, opt.kurs.id, opt.zeitraum)] || {}).entwicklung;
  const vorschlag = [...v.saetze, ...(v.abschluss ? [v.abschluss] : [])];
  if (!gesp) return { saetze: vorschlag.map((x) => ({ ...x, an: true })), gespeichert: false, v };
  const finde = (s) => vorschlag.find((y) => y.schluessel === s) || v.alle.find((y) => y.schluessel === s);
  return { saetze: gesp.map((x) => ({ ...x, ausloeser: x.eigen ? "eigener Satz" : (finde(x.schluessel) || {}).ausloeser || (x.geaendert ? "geändert" : "") })), gespeichert: true, v };
}
export function auswahlSetzen(d, pid, kursId, zeitraum, saetze) {
  d.rueckmeldungen = d.rueckmeldungen || {};
  const k = schluesselVon(pid, kursId, zeitraum);
  const alt = d.rueckmeldungen[k] || { gut: null, noch: null, tipp: null };
  d.rueckmeldungen[k] = {
    ...alt,
    entwicklung: saetze.filter((x) => String(x.text || "").trim()).map((x) => ({ schluessel: x.schluessel, text: String(x.text).trim(), an: x.an !== false, gruppe: x.gruppe || "stabil", ...(x.eigen ? { eigen: true } : {}), ...(x.geaendert ? { geaendert: true } : {}) })),
  };
}
export function auswahlLoeschen(d, pid, kursId, zeitraum) {
  const k = schluesselVon(pid, kursId, zeitraum);
  if (d.rueckmeldungen && d.rueckmeldungen[k]) delete d.rueckmeldungen[k].entwicklung;
}

// ---------- Ziele ----------
export const zieleVon = (z, pid, kursId) => (z.ziele || []).filter((x) => x.person === pid && x.kurs === kursId);
/** Ziele, die für diesen Zeitraum gelten (Halbjahr: Ziele für eines seiner Quartale). */
export function zieleFuer(z, pid, kursId, zeitraum) {
  const qs = { h1: ["q1", "q2"], h2: ["q3", "q4"] }[zeitraum] || [zeitraum];
  return zieleVon(z, pid, kursId).filter((x) => qs.includes(x.fuer));
}
/** In diesem Zeitraum vereinbarte Ziele (für den nächsten Zeitraum). */
export const zieleAus = (z, pid, kursId, zeitraum) => zieleVon(z, pid, kursId).filter((x) => x.von === zeitraum);

/** Zahlen eines Zeitraums für die Zielprüfung. */
function zahlen(z, kurs, pid, von, bis) {
  const sb = schnellbewertung(z, kurs.id, pid, von, bis);
  const bem = bemerkungen(z, kurs.id, pid, von, bis);
  const q = (art) => quoteAus(listenEintraege(z, kurs.id, pid, von, bis, art));
  return { sb, bem, anz: (t) => zahlText(z, bem, t), ha: q("hausaufgaben"), eva: q("eva"), tpu: verwarnungen(z, kurs.id, pid, von, bis) };
}

/**
 * Vorschlag aus dem Prüfmerkmal: "erreicht" | "teilweise" | "nicht" | null (von Hand / zu wenig Daten).
 * Vergleich: Zeitraum des Ziels gegen den Zeitraum, in dem es vereinbart wurde.
 */
export function zielPruefen(z, ziel) {
  const kurs = m.kurs(z, ziel.kurs);
  const sj = kurs && m.schuljahr(z, kurs.schuljahr);
  if (!kurs || !sj || !ziel.katalog) return null;
  const zr = b.zeitraeume(sj);
  if (!zr[ziel.fuer] || !zr[ziel.von]) return null;
  const jetzt = zahlen(z, kurs, ziel.person, ...zr[ziel.fuer]);
  const vorher = zahlen(z, kurs, ziel.person, ...zr[ziel.von]);
  const hoechstens = (t, grenze = 1) => {
    const a = jetzt.anz(t);
    const v = vorher.anz(t);
    return a <= grenze ? "erreicht" : a < v ? "teilweise" : "nicht";
  };
  const quote = (a, v) => (a === null ? null : a >= 0.9 ? "erreicht" : v !== null && a - v >= 0.1 ? "teilweise" : "nicht");
  switch (ziel.katalog) {
    case "mitarbeit": {
      if (jetzt.sb.schnitt === null || vorher.sb.schnitt === null) return null;
      const d = vorher.sb.schnitt - jetzt.sb.schnitt;
      return d >= 0.5 || jetzt.anz("meldet sich häufig") >= 3 ? "erreicht" : d >= 0.2 ? "teilweise" : "nicht";
    }
    case "beteiligt": {
      const a = jetzt.anz("beteiligt sich selten");
      const nichtSchlechter = jetzt.sb.schnitt === null || vorher.sb.schnitt === null || jetzt.sb.schnitt <= vorher.sb.schnitt + 0.1;
      return a <= 1 && nichtSchlechter ? "erreicht" : a < vorher.anz("beteiligt sich selten") ? "teilweise" : "nicht";
    }
    case "reinrufen": return hoechstens("ruft rein");
    case "ablenkung": {
      const a = jetzt.anz("lässt sich leicht ablenken");
      const v = vorher.anz("lässt sich leicht ablenken");
      return a <= 1 && a <= v / 2 ? "erreicht" : a < v ? "teilweise" : "nicht";
    }
    case "beginnt": return hoechstens("beginnt Aufgaben erst nach Aufforderung");
    case "oberflaechlich": return hoechstens("arbeitet oberflächlich");
    case "hilfe": {
      const a = jetzt.anz("wartet auf Hilfe, statt es selbst zu versuchen") + jetzt.anz("braucht häufig Unterstützung beim Start");
      const v = vorher.anz("wartet auf Hilfe, statt es selbst zu versuchen") + vorher.anz("braucht häufig Unterstützung beim Start");
      return a <= 1 || jetzt.anz("löst Aufgaben selbstständig") >= 2 ? "erreicht" : a < v ? "teilweise" : "nicht";
    }
    case "hausaufgaben": return quote(jetzt.ha, vorher.ha);
    case "eva": return quote(jetzt.eva, vorher.eva);
    case "anwesenheit": {
      const a = fz.fuerPerson(z, kurs.id, ziel.person, ...zr[ziel.fuer], zr[ziel.fuer][1]);
      const v = fz.fuerPerson(z, kurs.id, ziel.person, ...zr[ziel.von], zr[ziel.von][1]);
      if (a.gehalten < fz.MIN_STUNDEN) return null;
      return a.quote < 0.25 ? "erreicht" : v.quote !== null && a.quote < v.quote ? "teilweise" : "nicht";
    }
    case "puenktlich": {
      const a = b.verspaetungen(z, [kurs.id], ziel.person, ...zr[ziel.fuer]).length;
      const v = b.verspaetungen(z, [kurs.id], ziel.person, ...zr[ziel.von]).length;
      return a <= 1 ? "erreicht" : a < v ? "teilweise" : "nicht";
    }
    case "material": return jetzt.sb.material <= 1 ? "erreicht" : jetzt.sb.material < vorher.sb.material ? "teilweise" : "nicht";
    case "hefter": {
      const a = jetzt.anz("Hefter unvollständig") + jetzt.anz("Arbeitsblätter fehlen");
      const v = vorher.anz("Hefter unvollständig") + vorher.anz("Arbeitsblätter fehlen");
      return a <= 1 ? "erreicht" : a < v ? "teilweise" : "nicht";
    }
    case "tablet": return hoechstens("nutzt Tablet/Handy für Unterrichtsfremdes");
    case "gruppe": return jetzt.anz("stört die Gruppenarbeit") <= 1 || jetzt.anz("arbeitet gut im Team") >= 2 ? "erreicht" : jetzt.anz("stört die Gruppenarbeit") < vorher.anz("stört die Gruppenarbeit") ? "teilweise" : "nicht";
    case "unfreundlich": return hoechstens("geht unfreundlich mit anderen um", 0);
    case "regel": {
      const a = jetzt.tpu + jetzt.anz("stört den Unterricht");
      const v = vorher.tpu + vorher.anz("stört den Unterricht");
      return a <= v / 2 ? "erreicht" : a < v ? "teilweise" : "nicht";
    }
    case "test":
    case "vokabel": {
      const alle = leistungen(z, kurs, ziel.person, zr[ziel.fuer][1]).filter((x) => x.art !== "leistung" && (ziel.katalog !== "vokabel" || x.typ === "voka" || /vokabel/i.test(x.typName)));
      const vorherL = alle.filter((x) => x.datum <= zr[ziel.von][1]).pop();
      const naechste = alle.find((x) => x.datum >= zr[ziel.fuer][0]);
      if (!naechste) return null;
      const sekII = m.istSekII(kurs);
      if (ziel.katalog === "vokabel" && naechste.alsNote !== null && naechste.alsNote <= 2.3) return "erreicht";
      if (!vorherL) return null;
      const d = sekII ? naechste.wert - vorherL.wert : vorherL.wert - naechste.wert;
      return d >= (sekII ? 3 : 1) ? "erreicht" : d > 0 ? "teilweise" : "nicht";
    }
    case "unsicher": return jetzt.anz("wirkt unsicher") <= 1 || jetzt.anz("traut sich mehr zu") >= 1 ? "erreicht" : jetzt.anz("wirkt unsicher") < vorher.anz("wirkt unsicher") ? "teilweise" : "nicht";
    case "kritik": return jetzt.anz("reagiert ablehnend auf Kritik") === 0 || jetzt.anz("nimmt Feedback an") >= 1 ? "erreicht" : jetzt.anz("reagiert ablehnend auf Kritik") < vorher.anz("reagiert ablehnend auf Kritik") ? "teilweise" : "nicht";
    case "staerkeHelfen": return jetzt.anz("hilft anderen") >= 2 ? "erreicht" : jetzt.anz("hilft anderen") === 1 ? "teilweise" : "nicht";
    case "staerkeIdeen": return jetzt.anz("bringt eigene Ideen ein") >= 2 ? "erreicht" : jetzt.anz("bringt eigene Ideen ein") === 1 ? "teilweise" : "nicht";
    default: return null; // „von Hand“
  }
}
/** Bestätigter Status (Lehrkraft) oder – noch nicht bestätigt – der Vorschlag. */
export const zielStatus = (z, ziel) => (ziel.auswertung && ziel.auswertung.status) || zielPruefen(z, ziel);

/**
 * Zielvorschläge (3–5): je ein Ziel zu den zwei wichtigsten Baustellen, ein Test-Ziel (letzte Note ≥ 4 oder ↘),
 * immer ein Ziel „Stärke ausbauen“. → [{ katalog, text, anlass, hinweis }]
 */
export function zielVorschlaege(z, { person, kurs, zeitraum, von, bis }, berechnet = berechne(z, { person, kurs, zeitraum, von, bis })) {
  const kat = katalog(z);
  const raus = [];
  const nimm = (id) => id && kat.ziele[id] && !raus.some((x) => x.katalog === id) && raus.push({ katalog: id, text: kat.ziele[id].text, anlass: kat.ziele[id].anlass, hinweis: kat.ziele[id].hinweis });
  // Baustellen: ↘-Sätze (nach Stärke) und häufigste „noch nicht“-Bemerkungen
  const baustellen = [];
  for (const x of berechnet.alle.filter((y) => y.gruppe === "ab" && y.anlass && y.anlass !== "test" && y.anlass !== "vokabel")) baustellen.push({ id: x.anlass, gewicht: 10 + x.staerke });
  // Baustellen zählen nur im jüngeren Teil des Zeitraums (zweite Hälfte bzw. zweites Quartal) –
  // was sich schon verbessert hat (↗), wird nicht vorgeschlagen.
  const [jv, jb] = berechnet.info.haelften[1];
  const verbessert = new Set(berechnet.alle.filter((y) => y.gruppe === "auf").map((y) => (y.schluessel.startsWith("e|bem+|") ? K.BEMERKUNG_ZIEL[klein((bo.eintrag(z, y.schluessel.slice(7)) || {}).text)] : y.bereich)));
  const bem = bemerkungen(z, kurs.id, person, jv, jb);
  for (const [id, a] of bem) {
    const e = bo.eintrag(z, id);
    if (!e || e.art !== "entwicklung") continue;
    const zid = K.BEMERKUNG_ZIEL[klein(e.text)];
    if (zid && !verbessert.has(zid)) baustellen.push({ id: zid, gewicht: a });
  }
  const sb = schnellbewertung(z, kurs.id, person, jv, jb);
  if (sb.anzahl >= 4 && sb.schnitt > 3.5 && !verbessert.has("mitarbeit")) baustellen.push({ id: "mitarbeit", gewicht: 3 });
  if (sb.material >= 2 && !verbessert.has("material")) baustellen.push({ id: "material", gewicht: sb.material });
  // Fehlzeiten: ab Hinweis-Stufe im Zeitraum
  const fzr = fz.fuerPerson(z, kurs.id, person, von, bis, bis);
  if ((fzr.stufe === "hinweis" || fzr.stufe === "warnung") && !verbessert.has("fehlzeit")) baustellen.push({ id: "anwesenheit", gewicht: fzr.stufe === "warnung" ? 20 : 8 });
  // Verspätungen: ab 3 im Zeitraum (nicht, wenn sie schon deutlich weniger geworden sind)
  const vGesamt = b.verspaetungen(z, [kurs.id], person, von, bis).length;
  if (vGesamt >= 3 && !verbessert.has("verspaetung")) baustellen.push({ id: "puenktlich", gewicht: vGesamt });
  baustellen.sort((a, c) => c.gewicht - a.gewicht);
  for (const x of baustellen) {
    if (raus.length >= 2) break;
    nimm(x.id);
  }
  // Test/Arbeit
  const testAb = berechnet.alle.find((y) => y.gruppe === "ab" && (y.anlass === "test" || y.anlass === "vokabel"));
  if (testAb) nimm(testAb.anlass);
  else if (berechnet.testSchwach) nimm("test");
  // Stärke ausbauen: deutlichste Stärke
  const staerken = [];
  for (const [id, a] of bemerkungen(z, kurs.id, person, von, bis)) {
    const e = bo.eintrag(z, id);
    const zid = e && e.art === "staerke" ? K.BEMERKUNG_ZIEL[klein(e.text)] : null;
    if (zid) staerken.push({ id: zid, gewicht: a });
  }
  for (const x of berechnet.alle) if (x.staerkeAnlass) staerken.push({ id: x.staerkeAnlass, gewicht: 1 + x.staerke });
  staerken.sort((a, c) => c.gewicht - a.gewicht);
  if (!staerken.length || !nimm(staerken[0].id)) nimm(sb.schnitt !== null && sb.schnitt <= 2.5 ? "staerkeMitarbeit" : "staerkeIdeen");
  // Mindestens 3: allgemeine Ziele ergänzen
  for (const id of ["mitarbeit", "test", "staerkeMitarbeit"]) if (raus.length < 3) nimm(id);
  return raus.slice(0, 5);
}

/** Ziel vereinbaren (innerhalb von tresor.aendern). Höchstens zwei je Person, Kurs und Zeitraum. */
export function zielVereinbaren(d, { person, kurs, zeitraum, text, katalog: katId = null }, zeit = new Date()) {
  const fuer = NAECHSTER[zeitraum];
  if (!fuer) throw new Error("KEIN_NAECHSTER");
  d.ziele = d.ziele || [];
  if (d.ziele.filter((x) => x.person === person && x.kurs === kurs.id && x.von === zeitraum).length >= 2) throw new Error("ZWEI_ZIELE");
  const ziel = { id: m.neueId(), person, kurs: kurs.id, schuljahr: kurs.schuljahr, von: zeitraum, fuer, text: String(text).trim(), katalog: katId, vereinbart: zeit.toISOString() };
  d.ziele.push(ziel);
  return ziel;
}
export function zielEntfernen(d, id) {
  d.ziele = (d.ziele || []).filter((x) => x.id !== id);
}
export function zielBewerten(d, id, status, zeit = new Date()) {
  const ziel = (d.ziele || []).find((x) => x.id === id);
  if (ziel) ziel.auswertung = status ? { status, zeit: zeit.toISOString() } : undefined;
  if (ziel && !ziel.auswertung) delete ziel.auswertung;
}
/** Aktuelles Ziel für die Zeile „Unser Ziel: …“ (Zeitraum, in dem das heutige Datum liegt). */
export function aktuelleZiele(z, pid, kursId, quartal) {
  return zieleVon(z, pid, kursId).filter((x) => x.fuer === quartal);
}
