// ===================================================================
// Aufgaben für Teacher Workspace – die EINE Stelle, an der die Aufgaben-Datei entsteht (Auftrag 11).
//
// Die Noten-App hat keine eigene To-do-Liste. Aufgaben werden aus den Daten BERECHNET:
//   • Korrekturen mit Rückgabetermin  → „Korrektur 8A Englisch – Klassenarbeit 2 zurückgeben“
//                                        erledigt, sobald die Korrektur abgeschlossen ist
//   • Wiedervorlagen der Klassenleitung → „Wiedervorlage Gespräch 8A“ (nie mit Namen)
// Jede Aufgabe hat eine feste ID (aus der ID der Korrektur bzw. des Gesprächs), damit Teacher Workspace
// sie wiedererkennt. Gespeichert wird nur der Stand der letzten Übergabe (z.tw.aufgaben.stand), um zu
// erkennen, was seitdem neu, geändert, erledigt oder gelöscht ist.
// In der Datei stehen keine Schülerdaten: keine Namen, keine Noten, keine Kontakte.
// ===================================================================
import * as m from "./modell.js";
import { bereich, twVonKurs, FORMAT, VERSION, RICHTUNG_AUS } from "./tw.js";

export const einstellungen = (z) => ({ korrekturen: true, wiedervorlagen: true, ...(bereich(z).aufgaben || {}) });

/** Alle Aufgaben, die die Noten-App gerade erzeugen würde (offene und erledigte). */
export function berechnen(z) {
  const e = einstellungen(z);
  const liste = [];
  if (e.korrekturen)
    for (const l of z.leistungen || []) {
      // Jede Korrektur ergibt eine Aufgabe – ohne Rückgabetermin eben ohne Datum (Nachtrag „Korrektur schnell anlegen“)
      if (!l.korrektur) continue;
      const k = m.kurs(z, l.kurs);
      if (!k) continue;
      liste.push({
        id: `na-aufgabe-korrektur-${l.id}`,
        art: "korrektur",
        text: `Korrektur ${k.name} – ${l.titel || "Leistung"} zurückgeben`,
        faelligAm: l.korrektur.rueckgabe || null,
        twKursId: twVonKurs(z, k.id),
        erledigt: l.korrektur.abgeschlossen === true,
      });
    }
  if (e.wiedervorlagen)
    for (const g of z.gespraeche || []) {
      if (!g.wiedervorlage) continue;
      const kl = (z.klassen || []).find((x) => x.id === g.klasse);
      if (!kl) continue;
      liste.push({
        id: `na-aufgabe-wiedervorlage-${g.id}`,
        art: "wiedervorlage",
        text: `Wiedervorlage Gespräch ${kl.bezeichnung}`,
        faelligAm: g.wiedervorlage,
        twKursId: null,
        erledigt: !!g.erledigt,
      });
    }
  // Ohne Datum ans Ende
  return liste.sort((a, b) => (a.faelligAm || "9999").localeCompare(b.faelligAm || "9999") || a.id.localeCompare(b.id));
}

const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Was gehört in die nächste Übergabe?
 *   aufgaben:  alle offenen + die seit der letzten Übergabe erledigten
 *   geloescht: übergebene Aufgaben, die es nicht mehr gibt
 *   neuOderGeaendert: Anzahl seit der letzten Übergabe neuer, geänderter, erledigter oder gelöschter Aufgaben
 */
export function naechsteUebergabe(z) {
  const stand = (bereich(z).aufgaben || {}).stand || {};
  const jetzt = berechnen(z);
  const ids = new Set(jetzt.map((a) => a.id));
  const aufgaben = jetzt.filter((a) => !a.erledigt || (stand[a.id] && !stand[a.id].erledigt));
  const geloescht = Object.keys(stand).filter((id) => !ids.has(id));
  const neuOderGeaendert = aufgaben.filter((a) => !stand[a.id] || !gleich(stand[a.id], a)).length + geloescht.length;
  return { aufgaben, geloescht, neuOderGeaendert, alle: jetzt };
}

/**
 * Erstellt die Aufgaben-Datei (Format B) und den neuen Stand.
 * → { text, dateiname, stand, anzahl }   Der Stand wird erst nach erfolgreicher Übergabe gespeichert.
 */
export function dateiErstellen(z, zeitpunkt) {
  const { aufgaben, geloescht, alle } = naechsteUebergabe(z);
  const erstellt = isoMitZone(zeitpunkt);
  const inhalt = {
    format: FORMAT,
    version: VERSION,
    richtung: RICHTUNG_AUS,
    erstellt,
    aufgaben: aufgaben.map(({ id, art, text, faelligAm, twKursId, erledigt }) => ({ id, art, text, faelligAm, twKursId, erledigt })),
    geloescht: geloescht.map((id) => ({ typ: "aufgabe", id, geloeschtAm: erstellt })),
  };
  // Neuer Stand: alle aktuellen Aufgaben (auch erledigte – sie werden dann nicht noch einmal übergeben)
  const stand = Object.fromEntries(alle.map((a) => [a.id, a]));
  return { text: JSON.stringify(inhalt, null, 2), dateiname: `noten-app-aufgaben_${m.isoDatum(zeitpunkt)}.json`, stand, anzahl: inhalt.aufgaben.length + inhalt.geloescht.length, erstellt };
}

/** Nach erfolgreicher Übergabe (innerhalb von tresor.aendern). */
export function uebergabeMerken(d, stand, erstellt) {
  if (!d.tw) return;
  d.tw.aufgaben = { ...einstellungen(d), ...(d.tw.aufgaben || {}), stand, letzteUebergabe: erstellt };
}

/** ISO 8601 mit Zeitzone, z. B. 2026-12-06T08:30:00+01:00 */
export function isoMitZone(d) {
  const zwei = (n) => String(Math.abs(n)).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  return `${m.isoDatum(d)}T${zwei(d.getHours())}:${zwei(d.getMinutes())}:${zwei(d.getSeconds())}${off >= 0 ? "+" : "-"}${zwei(Math.floor(Math.abs(off) / 60))}:${zwei(Math.abs(off) % 60)}`;
}
