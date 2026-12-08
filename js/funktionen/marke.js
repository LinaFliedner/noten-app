// Marke „Grade Garden“ (Teil A, Auftrag 16): Pflanzen-Logo, Schriftzug wie im Logo und daneben der Sicherungsstern.
// Nur Anzeige. Interne Namen (Adresse /noten-app/, Speicher „noten-app“, Formate) bleiben unverändert.
import { h } from "../kern/dom.js";
import { sicherungsStern } from "./sicherung.js";

/** Bild mit WebP und PNG als Ersatz (lokal, offline im Cache). */
export function logoBild(name, { klasse = "", alt = "" } = {}) {
  return h(
    "picture",
    { class: klasse },
    h("source", { srcset: `assets/bilder/${name}.webp`, type: "image/webp" }),
    h("img", { src: `assets/bilder/${name}.png`, alt, decoding: "async" })
  );
}

/** Schriftzug „Grade“ (Handschrift) + „GARDEN“ (gesperrt) – wie im Logo. */
export const schriftzug = () => h("span", { class: "marke-schrift", "aria-label": "Grade Garden" }, h("span", { class: "marke-grade", "aria-hidden": "true" }, "Grade"), h("span", { class: "marke-garden", "aria-hidden": "true" }, "Garden"));

/** Kopfzeile der Seitenleiste bzw. der schmalen Oberleiste. */
export function marke({ mitStern = true } = {}) {
  return h("div", { class: "marke" }, logoBild("logo-pflanzen", { klasse: "marke-pflanzen" }), schriftzug(), mitStern ? sicherungsStern() : null);
}
