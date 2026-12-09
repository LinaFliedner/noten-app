// Detailfenster zu einem TPU-Eintrag (Nachtrag TPU): Stufe, Anlass, Notiz, „weitergegeben“, entfernen.
// Gespeichert wird über bewerten.aendern – also nach der Einstellung der Schnellbewertung (automatisch oder
// in die Arbeitskopie bei „nur mit Speichern“). Keine Namen, Anlässe oder Notizen in Logs.
import { h, knopfHaupt, textlink, anhaengen, chipAuswahl, eingabe, feld } from "../kern/dom.js";
import { oeffnePopup } from "../kern/popup.js";
import { symbol } from "../kern/symbole.js";
import { jetzt } from "../kern/zeit.js";
import * as tpu from "../speicher/tpu.js";
import { aendern, aktuellerEintrag } from "./bewerten.js";

/** person: { id, anzeige } */
export function tpuDetail(stunde, person, danach = () => {}) {
  const alt = tpu.vonStunde(aktuellerEintrag(stunde), person.id) || { stufe: "", anlass: "", notiz: "", weitergegeben: false };
  const w = { stufe: alt.stufe || "", weitergegeben: !!alt.weitergegeben };
  const popup = oeffnePopup({ kicker: "TPU", titel: person.anzeige });
  popup.fenster.classList.add("tpu-popup");
  const anlass = eingabe("text", alt.anlass || "", { maxlength: "120", placeholder: "optional, kurz", "aria-label": "Anlass", autocomplete: "off" });
  const notiz = h("textarea", { rows: "2", maxlength: "500", placeholder: "optional", "aria-label": "Notiz" });
  notiz.value = alt.notiz || "";
  const haken = h("input", { type: "checkbox", checked: w.weitergegeben, onchange: (ev) => (w.weitergegeben = ev.target.checked) });
  anhaengen(
    popup.koerper,
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Stufe"), chipAuswahl([["", "Keine"], ["T", "T"], ["TP", "TP"], ["TPU", "TPU"]], w.stufe, (v) => (w.stufe = v), { beschriftung: "Stufe", klasse: "chips-klein" })),
    feld("Anlass", anlass),
    feld("Notiz", notiz),
    h("label", { class: "haken-zeile" }, haken, h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, "weitergegeben (z. B. an Klassen- oder Stufenleitung)")),
    h("p", { class: "klein leise" }, "Verwarnungen sind keine Noten und keine Fehlzeiten. Sie zählen nur im Regelverhalten.")
  );
  const speichern = () => {
    const zeit = jetzt().toISOString();
    popup.schliessen();
    aendern(
      stunde,
      (e) => {
        tpu.stufeSetzen(e, person.id, w.stufe, zeit);
        if (w.stufe) tpu.angabenSetzen(e, person.id, { anlass: anlass.value, notiz: notiz.value, weitergegeben: w.weitergegeben }, zeit);
        return e;
      },
      `${person.anzeige}: ${w.stufe || "keine Verwarnung"}`,
      danach
    );
  };
  anhaengen(
    popup.fuss,
    knopfHaupt("Speichern", speichern),
    alt.stufe ? textlink("Entfernen", () => ((w.stufe = ""), speichern()), { pfeil: false, klasse: "textlink-warnung", symbolName: "loeschen" }) : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  return popup;
}
