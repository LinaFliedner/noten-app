// ===================================================================
// Die EINE Anzeige einer Leistungsstufe: Smiley (Standard) oder Ziffer (1 · 2 · 2–3 · 3 · 3–4 · 4 · 5).
// Reine Darstellung – gespeichert wird immer nur die Stufe.
// Genutzt von: Pop-up am Sitzplatz, Sitzplatz, Liste, Verlauf (Zellen und Summen), Schülerseite.
//
// Die Smileys sind eigene, schlichte Zeichnungen (Kreis mit Pastellfüllung, zwei Punktaugen, Mund).
// Die Farbe ist nur eine zusätzliche Hilfe; in der Darstellung „Ziffern“ bleibt alles schwarz.
// Sie unterscheiden sich vor allem am Mund, damit sie auch klein eindeutig sind:
//   Dazu ein graues X für „fehlt“ (fehltZeichen).
// ===================================================================
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import * as tresor from "../speicher/tresor.js";
import { LEISTUNGEN, leistungText } from "../speicher/bewertung.js";

const NAMEN = { "1": "sehr gut, 1", "2": "gut, 2", "2-3": "zwischen 2 und 3", "3": "befriedigend, 3", "3-4": "zwischen 3 und 4", "4": "ausreichend, 4", "5": "mangelhaft, 5" };
const ZWISCHEN = new Set(["2-3", "3-4"]);

// Deine eigenen Bilder: assets/smileys/smiley-1.png, smiley-2.png, smiley-2-3.png, smiley-3.png, smiley-3-4.png,
// smiley-4.png, smiley-5.png (unverändert, höchstens in Originalgröße angezeigt).
// Solange sie nicht im Projekt liegen, zeigt die App vorübergehend einfache gezeichnete Smileys.
// Zum Umstellen: true setzen und die sieben Dateien in die Offline-Liste (sw.js) eintragen.
const EIGENE_BILDER = false;

// Vorübergehende Ersatzzeichnung (nur bis die Bilder da sind)
const MUENDER = {
  "1": '<path d="M7.2 12.6h9.6c0 3.2-2.2 5.2-4.8 5.2s-4.8-2-4.8-5.2z"/>',
  "2": '<path d="M7.6 13.4c2.6 3.4 6.2 3.4 8.8 0"/>',
  "2-3": '<path d="M8 14.4c2.4 1.6 5.6 1.6 8 0"/>',
  "3": '<path d="M8.3 15.2h7.4"/>',
  "3-4": '<path d="M8.3 16c2.3-.9 5.1-.9 7.4 0"/>',
  "4": '<path d="M8.2 16.6c2.4-2 5.2-2 7.6 0"/>',
  "5": '<path d="M7.6 17.6c2.4-4 6.4-4 8.8 0"/>',
};
const AUGEN = '<circle cx="9" cy="9.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="15" cy="9.6" r="1.25" fill="currentColor" stroke="none"/>';

export const darstellung = () => (tresor.istEntsperrt() && tresor.daten().einstellungen.leistungDarstellung === "ziffern" ? "ziffern" : "smileys");

/** Unsichtbare Beschriftung für Bedienungshilfen, z. B. „sehr gut, 1“ oder „zwischen 2 und 3“. */
export const leistungBeschriftung = (wert) => NAMEN[String(wert)] || "";

/** Ein Zeichen für eine Leistungsstufe (Smiley oder Symbol, je nach Einstellung). */
export function leistungZeichen(wert, { klasse = "" } = {}) {
  if (!wert || !NAMEN[String(wert)]) return null;
  wert = String(wert);
  const el = h("span", { class: (`leistung-zeichen stufe-${wert}${ZWISCHEN.has(wert) ? " zwischen" : ""} ` + klasse).trim(), role: "img", "aria-label": leistungBeschriftung(wert), title: leistungBeschriftung(wert) });
  if (darstellung() === "ziffern") {
    el.classList.add("als-symbol");
    el.append(h("span", { "aria-hidden": "true" }, leistungText(wert)));
    return el;
  }
  if (EIGENE_BILDER) {
    el.append(h("img", { src: `assets/smileys/smiley-${wert}.png`, alt: "", class: "smiley-bild", draggable: "false" }));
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

/** Graues X für „fehlt“ – an Stelle des Smileys (Sitzplatz, Liste, Verlauf). */
export function fehltZeichen({ klasse = "" } = {}) {
  return h("span", { class: ("fehlt-zeichen " + klasse).trim(), role: "img", "aria-label": "fehlt", title: "fehlt" }, symbol("schliessen"));
}
