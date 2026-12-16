// Druckansicht DIN A4 hoch (für PDFs). Seit Nachtrag 16.12. zuerst als Vorschau. Nichts wird gespeichert.
import { h } from "../kern/dom.js";
import { druckVorschau } from "./druckvorschau.js";

export function druckenHoch(inhalt, klasse = "", titel = "Vorschau") {
  return druckVorschau(h("div", { class: klasse }, inhalt), { hoch: true, titel });
}
