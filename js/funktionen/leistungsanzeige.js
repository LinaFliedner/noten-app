// ===================================================================
// Die EINE Anzeige einer Leistungsstufe: Smiley (Standard) oder Symbol (++ · + · o · − · −−).
// Reine Darstellung – gespeichert wird immer nur die Stufe ("++", "+", "o", "-", "--").
// Genutzt von: Pop-up am Sitzplatz, Sitzplatz, Liste, Verlauf (Zellen und Summen), Schülerseite.
//
// Die Smileys sind eigene, schlichte Zeichnungen (Kreis mit Pastellfüllung, zwei Punktaugen, Mund).
// Die Farbe ist nur eine zusätzliche Hilfe; in der Darstellung „Symbole“ bleibt alles schwarz.
// Sie unterscheiden sich vor allem am Mund, damit sie auch klein eindeutig sind:
//   ++ offenes Lachen · + Lächeln · o gerader Mund · − leicht nach unten · −− deutlich nach unten
// ===================================================================
import { h } from "../kern/dom.js";
import * as tresor from "../speicher/tresor.js";
import { LEISTUNGEN, leistungText } from "../speicher/bewertung.js";

const NAMEN = { "++": "sehr gut", "+": "gut", o: "mittel", "-": "schwach", "--": "sehr schwach" };
// CSS-Klasse je Stufe (Füllfarbe aus der zentralen Stil-Datei: --smiley-…)
const STUFE = { "++": "sehr-gut", "+": "gut", o: "mittel", "-": "schwach", "--": "sehr-schwach" };

const MUENDER = {
  "++": '<path d="M7.2 12.6h9.6c0 3.2-2.2 5.2-4.8 5.2s-4.8-2-4.8-5.2z"/>',
  "+": '<path d="M7.6 13.4c2.6 3.4 6.2 3.4 8.8 0"/>',
  o: '<path d="M8.3 15.2h7.4"/>',
  "-": '<path d="M8.2 16.4c2.4-1.7 5.2-1.7 7.6 0"/>',
  "--": '<path d="M7.6 17.6c2.4-4 6.4-4 8.8 0"/>',
};
const AUGEN = '<circle cx="9" cy="9.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="15" cy="9.6" r="1.25" fill="currentColor" stroke="none"/>';

export const darstellung = () => (tresor.istEntsperrt() && tresor.daten().einstellungen.leistungDarstellung === "symbole" ? "symbole" : "smileys");

/** Unsichtbare Beschriftung für Bedienungshilfen, z. B. „sehr gut, ++“. */
export const leistungBeschriftung = (wert) => `${NAMEN[wert] || ""}, ${leistungText(wert)}`;

/** Ein Zeichen für eine Leistungsstufe (Smiley oder Symbol, je nach Einstellung). */
export function leistungZeichen(wert, { klasse = "" } = {}) {
  if (!wert || !NAMEN[wert]) return null;
  const el = h("span", { class: (`leistung-zeichen stufe-${STUFE[wert]} ` + klasse).trim(), role: "img", "aria-label": leistungBeschriftung(wert), title: leistungBeschriftung(wert) });
  if (darstellung() === "symbole") {
    el.classList.add("als-symbol");
    el.append(h("span", { "aria-hidden": "true" }, leistungText(wert)));
    return el;
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "smiley");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  // Kreis mit Pastellfüllung, Linien und Augen dunkel. Die Mundform allein reicht zum Unterscheiden.
  svg.innerHTML = `<circle class="smiley-flaeche" cx="12" cy="12" r="9.6"/>${AUGEN}${MUENDER[wert]}`;
  el.append(svg);
  return el;
}

/** „Anzahl je Smiley“: Zeichen mit Anzahl für alle vorkommenden Stufen. */
export function leistungZaehlung(anzahl) {
  const teile = LEISTUNGEN.filter(([k]) => anzahl[k]).map(([k]) => h("span", { class: "leistung-anzahl" }, leistungZeichen(k, { klasse: "klein" }), String(anzahl[k])));
  return teile.length ? h("span", { class: "leistung-zaehlung" }, teile) : null;
}
