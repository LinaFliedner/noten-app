// Note und Name unter dem Punkt (Nachtrag 09.12., „Note immer unter dem Punkt · vollständige Namen“).
// EINE gemeinsame Komponente für Sternen-Karte, kleine Korrektur-Karten, Noten-Tracker und Listen.
// Reihenfolge unter dem Punkt: Name · Note (fett) · Sek II: Note zu den Punkten klein grau · Aufgabenpunkte klein grau.
// Die Umrechnung Punkte → Note kommt aus der zentralen Notenlogik (noten.entsprechung).
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import * as tresor from "../speicher/tresor.js";
import * as n from "../speicher/noten.js";

export const einstellungen = () => {
  const e = (tresor.istEntsperrt() && (tresor.daten().einstellungen || {}).anzeige) || {};
  return { namensfolge: e.namensfolge === "nachname" ? "nachname" : "vorname", sek2Note: e.sek2Note !== false, aufgabenpunkte: e.aufgabenpunkte !== false };
};

/** Echtes Minuszeichen statt Bindestrich (2- → 2−). */
export const minus = (t) => String(t ?? "").replace(/-/g, "−");

/** Note zu Sek-II-Punkten (15 → 1+ … 0 → 6) – zentral aus noten.js; null, wenn keine ganze Punktzahl. */
export function noteZuPunkten(punkte) {
  const p = Number(punkte);
  if (punkte === null || punkte === undefined || punkte === "" || Number.isNaN(p)) return null;
  return n.entsprechung(Math.round(p));
}

/** Wie viele Zeilen braucht ein Text bei etwa `breite` Zeichen pro Zeile? Umbruch an Leerzeichen und nach Bindestrichen. */
export function zeilenBedarf(text, breite = 15) {
  const teile = String(text).split(/(?<=[ -])/);
  let zeilen = 1;
  let laenge = 0;
  for (const t of teile) {
    const l = t.trimEnd().length;
    if (laenge && laenge + l > breite) {
      zeilen += 1;
      laenge = 0;
    }
    zeilen += Math.floor(Math.max(0, l - 1) / breite); // ein einzelnes Wort länger als eine Zeile
    laenge += t.length;
  }
  return zeilen;
}

/**
 * Vollständiger Name (Einstellung „Namensreihenfolge“). Passt er nicht in zwei Zeilen (Feld ca. 110 px),
 * wird der Vorname zum Anfangsbuchstaben gekürzt („S. Müller-Lüdenscheidt“). Nie „…“.
 */
export function vollerName(p, { breite = 15 } = {}) {
  if (!p) return "";
  const { namensfolge } = einstellungen();
  const v = (p.vorname || "").trim();
  const nn = (p.nachname || "").trim();
  const voll = namensfolge === "nachname" ? [nn, v].filter(Boolean).join(", ") : [v, nn].filter(Boolean).join(" ");
  if (zeilenBedarf(voll, breite) <= 2 || !v || !nn) return voll;
  const kurz = `${v[0]}.`;
  return namensfolge === "nachname" ? `${nn}, ${kurz}` : `${kurz} ${nn}`;
}

/**
 * Stapel unter dem Punkt. eintrag: { note, nb, nachschreiben, korrektur } (Leistungseintrag) oder note direkt.
 * Optionen: sekII, name (Text), ueberschrieben, gesperrt, punkte ({ summe } bei Aufgabenpunkten), verdeckt (Auge zu).
 */
export function unterPunkt({ name = null, note = null, sonder = null, sekII = false, ueberschrieben = false, gesperrt = false, aufgabenpunkte = null, verdeckt = false } = {}) {
  const e = einstellungen();
  const hatNote = note !== null && note !== undefined && note !== "";
  return h(
    "span",
    { class: "np-unter" },
    name ? h("span", { class: "np-name" }, name) : null,
    !verdeckt && hatNote
      ? h("span", { class: "np-note" }, minus(note), ueberschrieben ? h("span", { class: "np-zeichen", title: "überschrieben" }, " ✎") : null, gesperrt ? h("span", { class: "np-zeichen np-schloss", title: "Note eingetragen" }, symbol("schloss")) : null)
      : null,
    !verdeckt && hatNote && sekII && e.sek2Note && noteZuPunkten(note) ? h("span", { class: "np-entsprechung" }, minus(noteZuPunkten(note))) : null,
    !verdeckt && !hatNote && sonder ? h("span", { class: "np-sonder" }, sonder) : null,
    !verdeckt && hatNote && aufgabenpunkte !== null && aufgabenpunkte !== undefined && e.aufgabenpunkte ? h("span", { class: "np-punkte" }, `${String(aufgabenpunkte).replace(".", ",")} P.`) : null
  );
}

/** Sonderstand eines Leistungseintrags als Text („NB“, „nachschr.“) oder null. */
export const sonderVon = (ein) => (!ein ? null : ein.nb ? "NB" : ein.nachschreiben ? "nachschr." : null);
