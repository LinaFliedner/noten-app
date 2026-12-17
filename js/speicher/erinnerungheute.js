// ===================================================================
// Erinnerung „Wie lief's heute?“ – die Regeln an EINER Stelle (ohne Oberfläche, gut testbar).
//
// - Nur die Stunden von heute (optional zusätzlich die von gestern noch offenen), nie ältere Tage.
// - Ein Stern pro Unterrichtsstunde (Doppelstunde = ein Stern), nur Stunden, die schon vorbei sind.
// - Zustand jedes Sterns kommt aus dem zentralen Stundenstatus (bewertung.stundenStatus).
// - Von selbst höchstens einmal am Tag, nach dem Ende der letzten Stunde; nach „Später“ höchstens
//   noch ein weiteres Mal, frühestens 2 Stunden später. „Heute nicht mehr erinnern“ beendet den Tag.
//
// Tageswerte (nur auf dem Gerät, verschlüsselt): { "<JJJJ-MM-TT>": { anzahl, zuletzt (ms), nichtMehr } }
// ===================================================================
import * as m from "./modell.js";
import * as b from "./bewertung.js";
import { stundenAm } from "./unterricht.js";

export const ABSTAND_ZWEITE_ANZEIGE_MS = 2 * 60 * 60 * 1000;
export const HINWEIS_ANZAHL = 3; // „Stern antippen zum Bewerten“ nur bei den ersten drei Malen
export const AUFBEWAHREN_TAGE = 14;

const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
function plusTage(iso, n) {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + n);
  return m.isoDatum(d);
}

/** Einstellung (Datenformat 19): { an, zeitraum: "heute" | "heute-gestern" }. */
export const einstellungVon = (z) => ({ an: true, zeitraum: "heute", ...((z.einstellungen && z.einstellungen.erinnerungBewerten) || {}) });

/** Stern-Zustand aus dem zentralen Stundenstatus: offen · halb (Zwischenstand) · voll (eingetragen) · ohne (ohne Bewertung) · ausgefallen. */
export function sternZustand(status) {
  return { offen: "offen", angefangen: "halb", eingetragen: "voll", ohneBewertung: "ohne", ausgefallen: "ausgefallen" }[status] || "offen";
}

/**
 * Sterne eines Tages: [{ stunde, kurs, zustand, text }] in der Reihenfolge des Stundenplans.
 * Nur Stunden, deren Ende vorbei ist; Kurse mit ausgeschalteter Erinnerung und archivierte Kurse fehlen.
 */
export function sterneAm(z, iso, jetzt) {
  const liste = [];
  for (const s of b.stundenEinesTages(z, iso).stunden) {
    const k = m.kurs(z, s.kurs);
    if (!k || k.archiviert || k.ohneErinnerung) continue;
    if (!b.istVorbei(s, jetzt)) continue;
    const nr = s.stunden.length > 1 ? `${s.stunden[0]}.–${s.stunden[s.stunden.length - 1]}. Std.` : `${s.stunden[0]}. Std.`;
    const zustand = sternZustand(b.stundenStatus(z, s));
    liste.push({ stunde: s, kurs: k, zustand, text: nr, ...(zustand === "ohne" ? { ohneText: b.ohneBewertungText(b.eintragVon(z, s)) } : {}) });
  }
  return liste;
}

/** Noch zu bewerten? (offen oder Zwischenstand) */
export const nochOffen = (stern) => stern.zustand === "offen" || stern.zustand === "halb";
/** Alle erledigt? (eingetragen oder ausgefallen) */
export const alleErledigt = (sterne) => sterne.length > 0 && !sterne.some(nochOffen);

/** Hat der Tag Unterricht? (kein Wochenende, keine Ferien, kein freier Tag, mindestens eine Stunde) */
export function hatUnterricht(z, iso) {
  const t = stundenAm(iso, z);
  return t.art === "unterricht" && b.stundenEinesTages(z, iso).stunden.length > 0;
}

/** Ende der letzten Stunde des Tages ("HH:MM") oder null. */
export function letztesEnde(z, iso) {
  const enden = b.stundenEinesTages(z, iso).stunden.map((s) => s.bis).filter(Boolean).sort();
  return enden.length ? enden[enden.length - 1] : null;
}

/** Was zeigt die Erinnerung? → { heute: [Stern], gestern: [Stern] (nur noch offene) } */
export function inhalt(z, jetzt) {
  const heute = m.isoDatum(jetzt);
  const e = einstellungVon(z);
  return {
    heute: sterneAm(z, heute, jetzt),
    gestern: e.zeitraum === "heute-gestern" ? sterneAm(z, plusTage(heute, -1), jetzt).filter(nochOffen) : [],
  };
}

/** Soll die Erinnerung jetzt VON SELBST erscheinen? tageswerte = gespeicherte Tageswerte (Gerät). */
export function automatischFaellig(z, jetzt, tageswerte = {}) {
  const e = einstellungVon(z);
  if (!e.an) return false;
  const heute = m.isoDatum(jetzt);
  if (!hatUnterricht(z, heute)) return false;
  const ende = letztesEnde(z, heute);
  if (!ende || hhmm(jetzt) < ende) return false;
  if (!sterneAm(z, heute, jetzt).some(nochOffen)) return false;
  const t = tageswerte[heute] || {};
  if (t.nichtMehr) return false;
  const anzahl = t.anzahl || 0;
  if (anzahl === 0) return true;
  return anzahl === 1 && !!t.zuletzt && jetzt.getTime() - t.zuletzt >= ABSTAND_ZWEITE_ANZEIGE_MS;
}

/** Automatische Anzeige merken (gibt neue Tageswerte zurück, ältere als 14 Tage entfernt). */
export function angezeigt(tageswerte, jetzt) {
  const heute = m.isoDatum(jetzt);
  const t = tageswerte[heute] || {};
  return aufraeumen({ ...tageswerte, [heute]: { ...t, anzahl: (t.anzahl || 0) + 1, zuletzt: jetzt.getTime() } }, jetzt);
}

/** „Heute nicht mehr erinnern“. */
export function nichtMehrHeute(tageswerte, jetzt) {
  const heute = m.isoDatum(jetzt);
  return aufraeumen({ ...tageswerte, [heute]: { ...(tageswerte[heute] || {}), nichtMehr: true } }, jetzt);
}

/** Tageswerte älter als 14 Tage entfernen. */
export function aufraeumen(tageswerte, jetzt) {
  const grenze = plusTage(m.isoDatum(jetzt), -AUFBEWAHREN_TAGE);
  return Object.fromEntries(Object.entries(tageswerte || {}).filter(([tag]) => tag >= grenze));
}
