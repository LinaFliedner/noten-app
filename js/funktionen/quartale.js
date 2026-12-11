// Halbjahresnote mit beiden Quartalen (Nachtrag 11.12.). Gemeinsam für Notentabelle, Schülerseite, Noten-Tracker
// und Berechnung. Alle Werte kommen aus der zentralen Notenberechnung noten.berechneKurs() – hier wird nichts gerechnet.
import { h } from "../kern/dom.js";
import * as tresor from "../speicher/tresor.js";
import * as n from "../speicher/noten.js";

export const QUARTALE = { h1: ["q1", "q2"], h2: ["q3", "q4"] };
export const quartaleVon = (zeitraum) => QUARTALE[zeitraum] || null;
const NAME = { q1: "Q1", q2: "Q2", q3: "Q3", q4: "Q4" };
export const quartalName = (q) => NAME[q] || q;

// Auf-/zugeklappt (Gerät, ohne Schülerdaten) – gilt für Notentabelle und Noten-Tracker
const SCHLUESSEL = "noten-quartale-offen";
export const quartaleOffen = () => !!tresor.ansichtVon(SCHLUESSEL);
export const quartaleUmschalten = async () => tresor.ansichtMerken(SCHLUESSEL, !quartaleOffen());

/** Ergebnisse der beiden Quartale eines Halbjahres: [{ q, name, e }] (e = berechneKurs). */
export function quartalsErgebnisse(z, kursId, zeitraum) {
  return (quartaleVon(zeitraum) || []).map((q) => ({ q, name: quartalName(q), e: n.berechneKurs(z, kursId, q) }));
}

/** Kurztext einer Quartalsnote für eine Person: eingetragene Note (Sperre) oder berechnete, sonst „–“. */
export function quartalText(e, pid) {
  const r = e.personen.get(pid);
  if (!r) return "–";
  if (r.gesperrt) return r.gesperrt.anzeige;
  const w = r.gesamt && r.gesamt.wert;
  return w === null || w === undefined ? "–" : n.wertKurz(e.sekII, w, e.halbe);
}

/** „Q1: 2− · Q2: 2“ (mit Zeichen für eingetragen / übernommen / überschrieben). */
export function quartaleText(z, kursId, zeitraum, pid, { mitZeichen = true } = {}) {
  return quartalsErgebnisse(z, kursId, zeitraum)
    .map(({ name, e }) => {
      const r = e.personen.get(pid);
      const zeichen = !mitZeichen ? "" : r && r.gesperrt ? (r.gesperrt.uebernommen ? " (übern.)" : " (eingetr.)") : r && r.gesamt && r.gesamt.ueberschrieben ? " ✎" : "";
      return `${name}: ${quartalText(e, pid)}${zeichen}`;
    })
    .join(" · ");
}

/** Aufklappbare Zeile „Quartale“ unter einer Halbjahresnote (Schülerseite). */
export function quartaleZeile(z, kursId, zeitraum, pid) {
  if (!quartaleVon(zeitraum)) return null;
  return h("details", { class: "qz-zeile" }, h("summary", {}, "Quartale"), h("span", { class: "klein" }, quartaleText(z, kursId, zeitraum, pid)));
}
