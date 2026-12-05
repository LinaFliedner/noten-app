// ===================================================================
// Die EINE Anzeige einer Leistungsstufe: Smiley (Standard) oder Ziffer (1 · 2 · 3 · 4 · 5).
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
import { LEISTUNGEN, ALTE_ZWISCHENSTUFEN, istAlteZwischenstufe, leistungText } from "../speicher/bewertung.js";

const NAMEN = { "1": "sehr gut, 1", "2": "gut, 2", "3": "befriedigend, 3", "4": "ausreichend, 4", "5": "mangelhaft, 5", "2-3": "alte Zwischenstufe 2 bis 3", "3-4": "alte Zwischenstufe 3 bis 4" };
// Reihenfolge für „Anzahl je Smiley“ (alte Zwischenstufen nur, solange sie noch nicht umgewandelt sind)
const REIHENFOLGE = [...LEISTUNGEN, ...ALTE_ZWISCHENSTUFEN].sort((a, b) => a[2] - b[2]).map(([k]) => k);

// Deine eigenen Bilder (lokal, im Offline-Speicher): assets/smileys/smiley-1.png … smiley-5.png.
// Angezeigt höchstens in Originalgröße. Alte Zwischenstufen haben kein Bild und erscheinen als Ziffer.
const bildPfad = (wert) => `assets/smileys/smiley-${wert}.png`;

export const darstellung = () => (tresor.istEntsperrt() && tresor.daten().einstellungen.leistungDarstellung === "ziffern" ? "ziffern" : "smileys");

/** Unsichtbare Beschriftung für Bedienungshilfen, z. B. „sehr gut, 1“. */
export const leistungBeschriftung = (wert) => NAMEN[String(wert)] || "";

/** Ein Zeichen für eine Leistungsstufe (Smiley oder Symbol, je nach Einstellung). */
export function leistungZeichen(wert, { klasse = "" } = {}) {
  if (!wert || !NAMEN[String(wert)]) return null;
  wert = String(wert);
  const el = h("span", { class: (`leistung-zeichen stufe-${wert} ` + klasse).trim(), role: "img", "aria-label": leistungBeschriftung(wert), title: leistungBeschriftung(wert) });
  if (darstellung() === "ziffern" || istAlteZwischenstufe(wert)) {
    el.classList.add("als-symbol");
    el.append(h("span", { "aria-hidden": "true" }, leistungText(wert)));
    return el;
  }
  el.append(h("img", { src: bildPfad(wert), alt: "", class: "smiley-bild", draggable: "false" }));
  return el;
}

/** „Anzahl je Smiley“: Zeichen mit Anzahl für alle vorkommenden Stufen. */
export function leistungZaehlung(anzahl) {
  const teile = REIHENFOLGE.filter((k) => anzahl[k]).map((k) => h("span", { class: "leistung-anzahl" }, leistungZeichen(k, { klasse: "klein" }), String(anzahl[k])));
  return teile.length ? h("span", { class: "leistung-zaehlung" }, teile) : null;
}

/** Graues X für „fehlt“ – an Stelle des Smileys (Sitzplatz, Liste, Verlauf). */
export function fehltZeichen({ klasse = "" } = {}) {
  return h("span", { class: ("fehlt-zeichen " + klasse).trim(), role: "img", "aria-label": "fehlt", title: "fehlt" }, symbol("schliessen"));
}
