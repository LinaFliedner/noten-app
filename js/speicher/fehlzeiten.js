// ===================================================================
// Fehlzeiten-Hinweis und -Warnung (Nachtrag 16.12.). Rein rechnend.
//
// Grundlage: „fehlt“ aus der Schnellbewertung (dieselbe Angabe wie die Anwesenheit am Tag der Arbeit).
// Gehaltene Stunden = Stunden des Kurses im Zeitraum (bis heute), die nicht ausgefallen sind und für die
// Anwesenheit erfasst ist (Stunde hat Einträge oder ist abgeschlossen). Stunden ohne Erfassung zählen nicht –
// sie werden nur getrennt gezählt. Doppelstunden zählen als zwei Stunden. Verspätungen (V) sind keine Fehlzeit.
// Fehlquote = fehlt ÷ gehaltene Stunden; erst ab 6 gehaltenen Stunden gibt es eine Stufe.
// Nur in Grade Garden erfasst – maßgeblich sind die Fehlzeiten in Untis. Keine Namen in Logs.
// ===================================================================
import * as m from "./modell.js";
import { stundenDesKurses, eintragVon, istAusgefallen, fehlt } from "./bewertung.js";

export const STANDARD = { an: true, hinweis: 25, warnung: 50 };
export const MIN_STUNDEN = 6;
export const UNTIS_HINWEIS = "Nur in Grade Garden erfasste Stunden. Maßgeblich sind die Fehlzeiten in Untis.";

export function einstellungen(z) {
  const e = (((z && z.einstellungen) || {}).noten || {}).fehlzeiten || {};
  const hinweis = Number.isFinite(Number(e.hinweis)) ? Number(e.hinweis) : STANDARD.hinweis;
  const warnung = Number.isFinite(Number(e.warnung)) ? Number(e.warnung) : STANDARD.warnung;
  return { an: e.an !== false, hinweis, warnung: Math.max(warnung, hinweis) };
}

/** Stufe zu einer Fehlquote (0…1) und Stundenzahl: null (zu wenig Daten / aus) | "unauffaellig" | "hinweis" | "warnung". */
export function stufe(einst, gehalten, quote) {
  if (!einst.an || gehalten < MIN_STUNDEN || quote === null) return null;
  if (quote * 100 >= einst.warnung) return "warnung";
  if (quote * 100 >= einst.hinweis) return "hinweis";
  return "unauffaellig";
}

const cache = new WeakMap();
const min = (a, b) => (a < b ? a : b);

/**
 * Übersicht eines Kurses im Zeitraum (bis heute): Map(Person-id → { gehalten, fehlt, ohne, quote, stufe }).
 * Personen ohne Eintrag in erfassten Stunden gelten dort als anwesend.
 */
export function kursUebersicht(z, kursId, von, bis, heute) {
  const k = m.kurs(z, kursId);
  if (!k) return new Map();
  let proStand = cache.get(z);
  if (!proStand) {
    proStand = new Map();
    if (Object.isFrozen(z)) cache.set(z, proStand);
  }
  const ck = `${kursId}|${von}|${bis}|${heute}`;
  if (proStand.has(ck)) return proStand.get(ck);
  const ende = min(bis, heute);
  const stunden = von <= ende ? stundenDesKurses(z, kursId, von, ende) : [];
  let gehalten = 0;
  let ohne = 0;
  const fehltMap = new Map();
  for (const s of stunden) {
    const e = eintragVon(z, s);
    if (istAusgefallen(e, s)) continue;
    const anzahl = Math.max((s.stunden || [1]).length, ((e && e.stunden) || []).length); // Doppelstunde = 2
    const erfasst = !!(e && (Object.keys(e.eintraege || {}).length || e.abgeschlossen));
    if (!erfasst) {
      ohne += anzahl;
      continue;
    }
    gehalten += anzahl;
    for (const [pid, p] of Object.entries(e.eintraege || {})) if (fehlt(p)) fehltMap.set(pid, (fehltMap.get(pid) || 0) + anzahl);
  }
  const einst = einstellungen(z);
  const ergebnis = new Map();
  for (const p of m.mitgliederVon(z, kursId)) {
    const f = fehltMap.get(p.id) || 0;
    const quote = gehalten ? f / gehalten : null;
    ergebnis.set(p.id, { gehalten, fehlt: f, ohne, quote, stufe: stufe(einst, gehalten, quote) });
  }
  proStand.set(ck, ergebnis);
  return ergebnis;
}

/** Ergebnis für eine Person (oder ein leeres Ergebnis). */
export function fuerPerson(z, kursId, pid, von, bis, heute) {
  return kursUebersicht(z, kursId, von, bis, heute).get(pid) || { gehalten: 0, fehlt: 0, ohne: 0, quote: null, stufe: null };
}

/** Über mehrere Kurse (Klassenleitung: meine Kurse) zusammengezählt. */
export function ueberKurse(z, kursIds, pid, von, bis, heute) {
  let gehalten = 0;
  let f = 0;
  let ohne = 0;
  for (const k of kursIds) {
    const r = kursUebersicht(z, k, von, bis, heute).get(pid);
    if (!r) continue;
    gehalten += r.gehalten;
    f += r.fehlt;
    ohne += r.ohne;
  }
  const quote = gehalten ? f / gehalten : null;
  return { gehalten, fehlt: f, ohne, quote, stufe: stufe(einstellungen(z), gehalten, quote) };
}

export const prozent = (q) => `${Math.round((q || 0) * 100)} %`;
/** „Fehlt in 9 von 16 erfassten Stunden (56 %) im 1. Quartal. Stunden ohne Erfassung: 3.“ */
export function infoText(r, zeitraumWort) {
  return `Fehlt in ${r.fehlt} von ${r.gehalten} erfassten Stunden (${prozent(r.quote)})${zeitraumWort ? ` ${zeitraumWort}` : ""}.${r.ohne ? ` Stunden ohne Erfassung: ${r.ohne}.` : ""}`;
}
export const ZEITRAUM_WORT = { q1: "im 1. Quartal", q2: "im 2. Quartal", q3: "im 3. Quartal", q4: "im 4. Quartal", h1: "im 1. Halbjahr", h2: "im 2. Halbjahr" };
