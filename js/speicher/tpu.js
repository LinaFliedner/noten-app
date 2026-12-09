// ===================================================================
// TPU – gestufte Verwarnungen bei Unterrichtsstörungen (Nachtrag 09.12., Konzept aus KlassenKompass,
// hier neu und unabhängig umgesetzt). Die EINE Stelle für TPU-Daten:
//
//   unterricht[sj][kennung].tpu = { <Person-id>: { id, stufe: "T" | "TP" | "TPU", anlass, notiz,
//                                                  weitergegeben, erstellt, geaendert } }
//
// Kurs, Datum und Stunde kommen aus dem Unterrichtseintrag; Quartal/Halbjahr werden aus dem Datum berechnet.
// Pro Person und Stunde höchstens EIN Eintrag mit der aktuellen Stufe – Stufen ersetzen einander.
//
// Abgrenzung: TPU ist keine Leistung, keine Note, keine Fehlzeit. Notenberechnung, Smileys und „fehlt“
// lesen dieses Fach nie. Gewichte (−1 / −3 / −5) sind interne Verhaltenswerte nur für das Regelverhalten.
// Keine TPU-Angaben auf der Startseite, in Listen, beim Auslosen, in Exporten an Teacher Workspace oder in Logs.
// ===================================================================
import { zeitraeume } from "./bewertung.js";

export const STUFEN = ["T", "TP", "TPU"];
export const GEWICHT = { T: -1, TP: -3, TPU: -5 };
export const STUFEN_NAME = { T: "erste Verwarnung", TP: "zweite Verwarnung", TPU: "dritte Verwarnung / zeitweiser Unterrichtsausschluss" };

/** Keine → T → TP → TPU → Keine */
export function naechsteStufe(stufe) {
  const i = STUFEN.indexOf(stufe || "");
  return i < 0 ? "T" : i === STUFEN.length - 1 ? "" : STUFEN[i + 1];
}

export const vonStunde = (e, pid) => ((e && e.tpu) || {})[pid] || null;
const neueId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `tpu-${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * Stufe setzen (innerhalb einer Änderung am Unterrichtseintrag). "" entfernt den Eintrag.
 * Vorhandener Eintrag: gleiche ID, Anlass/Notiz/weitergegeben bleiben, nur Stufe und „geändert“ ändern sich.
 */
export function stufeSetzen(e, pid, stufe, zeit = new Date().toISOString()) {
  e.tpu = { ...(e.tpu || {}) };
  if (!stufe) {
    delete e.tpu[pid];
  } else {
    if (!STUFEN.includes(stufe)) throw new Error("Unbekannte Stufe");
    const alt = e.tpu[pid];
    e.tpu[pid] = alt ? { ...alt, stufe, geaendert: zeit } : { id: neueId(), stufe, anlass: "", notiz: "", weitergegeben: false, erstellt: zeit, geaendert: zeit };
  }
  if (!Object.keys(e.tpu).length) delete e.tpu;
  return e;
}
/** Ein Tipp mit dem TPU-Werkzeug: Stufe weiterschalten. */
export const weiterschalten = (e, pid, zeit) => stufeSetzen(e, pid, naechsteStufe((vonStunde(e, pid) || {}).stufe), zeit);
/** Anlass, Notiz, weitergegeben ändern (nur, wenn es einen Eintrag gibt). */
export function angabenSetzen(e, pid, { anlass, notiz, weitergegeben }, zeit = new Date().toISOString()) {
  const alt = vonStunde(e, pid);
  if (!alt) return e;
  e.tpu = { ...e.tpu, [pid]: { ...alt, ...(anlass !== undefined ? { anlass: String(anlass).trim() } : {}), ...(notiz !== undefined ? { notiz: String(notiz).trim() } : {}), ...(weitergegeben !== undefined ? { weitergegeben: !!weitergegeben } : {}), geaendert: zeit } };
  return e;
}

// ---------- Lesen ----------
/** Alle TPU-Einträge flach: [{ id, person, kurs, datum, stunden, schuljahr, kennung, stufe, anlass, notiz, weitergegeben }] */
export function alle(z) {
  const liste = [];
  for (const [sj, jahr] of Object.entries(z.unterricht || {}))
    for (const [kennung, e] of Object.entries(jahr))
      for (const [pid, t] of Object.entries(e.tpu || {}))
        liste.push({ ...t, person: pid, kurs: e.kurs, datum: e.datum, stunden: e.stunden || [], schuljahr: sj, kennung });
  return liste.sort((a, b) => (a.datum === b.datum ? (a.stunden[0] || 0) - (b.stunden[0] || 0) : a.datum < b.datum ? -1 : 1));
}

/** Gefiltert nach Person, Kurs(en) und Zeitraum [von, bis] (inklusive). Ohne Angabe: alle. */
export function filtern(z, { person = null, kurse = null, von = null, bis = null, nurOffen = false } = {}) {
  const ks = kurse && kurse.length ? new Set(kurse) : null;
  return alle(z).filter((t) => (!person || t.person === person) && (!ks || ks.has(t.kurs)) && (!von || t.datum >= von) && (!bis || t.datum <= bis) && (!nurOffen || !t.weitergegeben));
}

/** Ereignisanzahl (wie oft T, TP, TPU) – getrennt vom gewichteten Wert. */
export function zaehlen(liste) {
  const n = { T: 0, TP: 0, TPU: 0, gesamt: 0 };
  for (const t of liste) if (n[t.stufe] !== undefined) (n[t.stufe] += 1), (n.gesamt += 1);
  return n;
}
/** Gewichteter Verhaltenswert (Summe der Gewichte; nur intern, keine Note). */
export const verhaltenswert = (liste) => liste.reduce((s, t) => s + (GEWICHT[t.stufe] || 0), 0);

// ---------- Zeiträume ----------
export const ZEITRAEUME = [["q1", "Q1"], ["q2", "Q2"], ["h1", "1. HJ"], ["q3", "Q3"], ["q4", "Q4"], ["h2", "2. HJ"]];
/** [von, bis] eines Zeitraums im Schuljahr. */
export const zeitraumGrenzen = (sj, art) => (sj ? zeitraeume(sj)[art] || null : null);
/** Quartal, in dem ein Datum liegt („q1“ … „q4“). */
export function quartalVon(sj, iso) {
  const zr = zeitraeume(sj);
  return ["q1", "q2", "q3", "q4"].find((q) => zr[q][0] <= iso && iso <= zr[q][1]) || (iso < sj.beginn ? "q1" : "q4");
}

// ---------- Feedbackbogen: höchstens EIN Satz nach der Regel ----------
export const STANDARD_SAETZE = {
  TPU: "Es kam mehrfach dazu, dass du den Unterricht zeitweise verlassen musstest. Lass uns gemeinsam überlegen, was dir hilft, im Unterricht dabeizubleiben.",
  TP: "Du hast mehrfach eine zweite Verwarnung erhalten. Achte besonders darauf, nach einer ersten Erinnerung dein Verhalten sofort zu verändern.",
  T: "Du wurdest mehrfach an die Regeln erinnert. Versuche, Hinweise direkt umzusetzen, damit es bei einer Erinnerung bleibt.",
  allgemein: "Im Unterricht kam es wiederholt zu Störungen. Arbeite daran, Hinweise schneller anzunehmen und dich wieder auf die Aufgabe zu konzentrieren.",
};
/**
 * Regel: ≥3× TPU → TPU-Satz; sonst ≥3× TP → TP-Satz; sonst ≥3× T → T-Satz; sonst ≥3 Ereignisse → allgemein; sonst nichts.
 * → { art, satz, ausloeser } oder null. ausloeser z. B. „3× TP im Zeitraum“ (nur für den Editor, nie im PDF).
 */
export function feedbackVorschlag(n, saetze = STANDARD_SAETZE) {
  const s = { ...STANDARD_SAETZE, ...(saetze || {}) };
  for (const st of ["TPU", "TP", "T"]) if (n[st] >= 3) return { art: st, satz: s[st], ausloeser: `${n[st]}× ${st} im Zeitraum` };
  if (n.gesamt >= 3) return { art: "allgemein", satz: s.allgemein, ausloeser: `${n.gesamt} Verwarnungen im Zeitraum (${STUFEN.filter((x) => n[x]).map((x) => `${n[x]}× ${x}`).join(", ")})` };
  return null;
}

// ---------- Einstellungen ----------
export const STANDARD_EINSTELLUNGEN = { kuerzelImmer: false, gespraechAnzahl: false, saetze: { ...STANDARD_SAETZE }, zugeordnet: [] };
export const einstellungen = (z) => {
  const e = ((z && z.einstellungen) || {}).tpu || {};
  return { ...STANDARD_EINSTELLUNGEN, ...e, saetze: { ...STANDARD_SAETZE, ...(e.saetze || {}) }, zugeordnet: Array.isArray(e.zugeordnet) ? e.zugeordnet : [] };
};

// ---------- Keine Doppelzählung ----------
/**
 * Beobachtungen ohne Doppelzählung: Eine Bemerkung, die „zu TPU gehört“ (Einstellungen), zählt nicht,
 * wenn dieselbe Person in derselben Stunde einen TPU-Eintrag hat – dann zählt nur der TPU-Eintrag.
 * liste: Beobachtungen aus beobachtungen.alle()/filtern() ({ person, schuljahr, kennung, eintrag }).
 */
export function ohneDoppelte(z, liste) {
  const zugeordnet = new Set(einstellungen(z).zugeordnet);
  if (!zugeordnet.size) return liste;
  const u = z.unterricht || {};
  return liste.filter((b) => !(zugeordnet.has(b.eintrag) && (((u[b.schuljahr] || {})[b.kennung] || {}).tpu || {})[b.person]));
}
