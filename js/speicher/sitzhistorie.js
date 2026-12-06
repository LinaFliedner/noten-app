// ===================================================================
// Sitzplan-Historie – nur GELESEN aus den gespeicherten Sitzplan-Versionen (Auftrag 3).
// Keine zweite Speicherung: Eine Version gilt vom Speichertag bis zum Speichertag der nächsten
// Version desselben Sitzplans (Kurs + Raum), die neueste bis heute.
// Die Nachbarn kommen ausschließlich aus der zentralen Funktion nachbarn.paare().
// ===================================================================
import * as m from "./modell.js";
import { raum as raumVon } from "./raeume.js";
import { paare, paarSchluessel } from "./nachbarn.js";

const tageZwischen = (von, bis) => Math.max(1, Math.round((m.ausIso(bis) - m.ausIso(von)) / 86400000));

/** Versionen eines Kurses mit Gültigkeitszeitraum: [{ sitzplan, raum, version, von, bis, tage, aktuell }] (neueste zuerst) */
export function versionenMitZeitraum(z, kursId, heute) {
  const liste = [];
  for (const sp of (z.sitzplaene || []).filter((s) => s.kurs === kursId)) {
    const raum = raumVon(z, sp.raum);
    const vs = [...sp.versionen].sort((a, b) => (a.gespeichert < b.gespeichert ? -1 : 1));
    vs.forEach((v, i) => {
      const von = v.gespeichert.slice(0, 10);
      const naechste = vs[i + 1];
      const bis = naechste ? naechste.gespeichert.slice(0, 10) : heute;
      liste.push({ sitzplan: sp, raum, version: v, von, bis, tage: tageZwischen(von, bis), aktuell: !naechste });
    });
  }
  return liste.sort((a, b) => (a.version.gespeichert < b.version.gespeichert ? 1 : -1));
}

const cache = new WeakMap();

/**
 * Alle Paare eines Kurses, die je direkt nebeneinander saßen:
 * Map(Paar-Schlüssel → { a, b, zeitraeume: [{ von, bis, tage, raum, versionId }], tage, zuletzt })
 */
export function paareDesKurses(z, kursId, heute) {
  let proStand = cache.get(z);
  if (!proStand) {
    proStand = new Map();
    if (Object.isFrozen(z)) cache.set(z, proStand);
  }
  const ck = `${kursId}|${heute}`;
  if (proStand.has(ck)) return proStand.get(ck);
  const ergebnis = new Map();
  for (const v of versionenMitZeitraum(z, kursId, heute)) {
    if (!v.raum) continue;
    for (const [a, b] of paare(v.raum, v.version.belegung)) {
      const k = paarSchluessel(a, b);
      if (!ergebnis.has(k)) ergebnis.set(k, { a, b, zeitraeume: [], tage: 0, zuletzt: "" });
      const p = ergebnis.get(k);
      p.zeitraeume.push({ von: v.von, bis: v.bis, tage: v.tage, raum: v.raum, versionId: v.version.id, aktuell: v.aktuell });
      p.tage += v.tage;
      if (v.bis > p.zuletzt) p.zuletzt = v.bis;
    }
  }
  for (const p of ergebnis.values()) p.zeitraeume.sort((x, y) => (x.von < y.von ? 1 : -1));
  proStand.set(ck, ergebnis);
  return ergebnis;
}

/** Frühere (und aktuelle) direkte Nachbarn einer Person in einem Kurs, neueste oben. */
export function nachbarnVon(z, kursId, personId, heute) {
  const liste = [];
  for (const p of paareDesKurses(z, kursId, heute).values()) {
    if (p.a !== personId && p.b !== personId) continue;
    const andere = p.a === personId ? p.b : p.a;
    for (const zr of p.zeitraeume) liste.push({ person: andere, ...zr });
  }
  return liste.sort((x, y) => (x.von < y.von ? 1 : -1));
}

/** Paare der letzten n gespeicherten Versionen eines Sitzplans (für „Abwechslung“). */
export function letztePaare(z, kursId, raumId, n) {
  if (!n) return [];
  const sp = (z.sitzplaene || []).find((s) => s.kurs === kursId && s.raum === raumId);
  const raum = raumVon(z, raumId);
  if (!sp || !raum) return [];
  const vs = [...sp.versionen].sort((a, b) => (a.gespeichert < b.gespeichert ? 1 : -1)).slice(0, n);
  const ergebnis = new Map();
  for (const v of vs) for (const [a, b] of paare(raum, v.belegung)) ergebnis.set(paarSchluessel(a, b), [a, b]);
  return [...ergebnis.values()];
}

/** Dauer in Worten: „3 Tage“, „2 Wochen“. */
export function dauerText(tage) {
  if (tage < 14) return tage === 1 ? "1 Tag" : `${tage} Tage`;
  const w = Math.round(tage / 7);
  return `${w} Wochen`;
}

/** Zeitraum kurz: „05.12.–19.01.“ */
export const zeitraumText = (von, bis) => `${m.tagMonat(von)}–${m.tagMonat(bis)}`;

// ---------- Paarbewertungen (gelten für das Paar, nicht für eine Version) ----------
//   z.sitzpaare = { "<a>|<b>": { verlauf: [{ datum, bewertung: "gut" | "neutral" | "schlecht", notiz }] } }
export const BEWERTUNGEN = { gut: { zeichen: "＋", text: "hat gut geklappt" }, neutral: { zeichen: "○", text: "neutral" }, schlecht: { zeichen: "△", text: "hat nicht gut geklappt" } };

export function bewertungVon(z, a, b) {
  const e = (z.sitzpaare || {})[paarSchluessel(a, b)];
  return e && e.verlauf && e.verlauf.length ? e.verlauf[e.verlauf.length - 1] : null;
}

export function bewerten(d, a, b, bewertung, notiz, datum) {
  d.sitzpaare = d.sitzpaare || {};
  const k = paarSchluessel(a, b);
  const alt = d.sitzpaare[k] || { verlauf: [] };
  const eintrag = { datum, bewertung };
  if (notiz && notiz.trim()) eintrag.notiz = notiz.trim();
  d.sitzpaare = { ...d.sitzpaare, [k]: { verlauf: [...alt.verlauf, eintrag] } };
}

/** War die bisherige (vorletzte) Version mindestens eine Woche gültig? Für die dezente Frage nach dem Speichern. */
export function bisherigeVersion(z, kursId, raumId) {
  const sp = (z.sitzplaene || []).find((s) => s.kurs === kursId && s.raum === raumId);
  if (!sp || sp.versionen.length < 2) return null;
  const vs = [...sp.versionen].sort((a, b) => (a.gespeichert < b.gespeichert ? -1 : 1));
  const alt = vs[vs.length - 2];
  const neu = vs[vs.length - 1];
  const tage = tageZwischen(alt.gespeichert.slice(0, 10), neu.gespeichert.slice(0, 10));
  return tage >= 7 ? { version: alt, tage } : null;
}
