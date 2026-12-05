// ===================================================================
// Die EINE Anzeige einer Leistungsstufe: Smiley (Standard) oder Ziffer (1 · 2 · 2–3 · 3 · 3–4 · 4 · 5).
// Reine Darstellung – gespeichert wird immer nur die Stufe.
// Genutzt von: Pop-up am Sitzplatz, Sitzplatz, Liste, Verlauf (Zellen und Summen), Schülerseite.
//
// Smileys sind deine Bilder; in der Darstellung „Ziffern“ bleibt alles schwarz.
// Die Smileys unterscheiden sich auch ohne Farbe an der Mundform.
//   Dazu ein graues X für „fehlt“ (fehltZeichen).
// ===================================================================
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import * as tresor from "../speicher/tresor.js";
import { LEISTUNGEN, leistungText } from "../speicher/bewertung.js";

const NAMEN = { "1": "sehr gut, 1", "2": "gut, 2", "2-3": "zwischen 2 und 3", "3": "befriedigend, 3", "3-4": "zwischen 3 und 4", "4": "ausreichend, 4", "5": "mangelhaft, 5" };
const ZWISCHEN = new Set(["2-3", "3-4"]);

// Deine eigenen Bilder (lokal, im Offline-Speicher): assets/smileys/smiley-1.png, smiley-2.png, smiley-2-3.png,
// smiley-3.png, smiley-3-4.png, smiley-4.png, smiley-5.png. Angezeigt höchstens in Originalgröße.
const bildPfad = (wert) => `assets/smileys/smiley-${wert}.png`;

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
  el.append(h("img", { src: bildPfad(wert), alt: "", class: "smiley-bild", draggable: "false" }));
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
