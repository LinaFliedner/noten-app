// Druckvorschau (Nachtrag 16.12.): Vor dem Drucken bzw. Speichern als PDF erst die Seiten ansehen.
// Der Druckbereich (#druckbereich) liegt auf einem „Papier“ in einem Vollbild-Fenster. „Drucken“ und
// „Als PDF speichern“ öffnen beide das Druckmenü des Geräts (eine Web-App kann PDFs nicht anders erzeugen);
// beim Speichern steht dabei, wo „In Dateien sichern“ zu finden ist. Nichts wird gespeichert, nichts protokolliert.
import { h, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung } from "../kern/popup.js";

const MM = 96 / 25.4; // CSS-Pixel je Millimeter
export const SPEICHERN_HINWEIS = "Im Druckmenü auf Teilen tippen → „In Dateien sichern“. Am Computer: „Als PDF sichern“.";

let offen = null;

/**
 * Zeigt den Druckbereich als Vorschau. bereich: Element (bekommt id „druckbereich“).
 * hoch: DIN A4 hoch (sonst quer). titel: Überschrift im Kopf der Vorschau.
 */
export function druckVorschau(bereich, { hoch = false, titel = "Vorschau" } = {}) {
  if (offen) offen();
  document.getElementById("druckbereich")?.remove();
  bereich.id = "druckbereich";

  document.getElementById("druck-hoch")?.remove();
  const hochCss = hoch ? h("link", { rel: "stylesheet", href: "css/druck-hoch.css", id: "druck-hoch" }) : null;
  if (hochCss) document.head.append(hochCss);

  const papier = h("div", { class: "dv-papier" + (hoch ? " hoch" : "") }, bereich);
  const flaeche = h("div", { class: "dv-flaeche" }, papier);
  const zuKnopf = h("button", { type: "button", class: "symbolknopf", "aria-label": "Vorschau schließen", onclick: () => schliessen() }, symbol("schliessen"));
  const ebene = h(
    "div",
    { class: "dv-ebene", role: "dialog", "aria-modal": "true", "aria-label": `Druckvorschau: ${titel}`, tabindex: "-1" },
    h("div", { class: "dv-kopf" }, h("div", {}, h("div", { class: "dv-titel" }, titel), h("div", { class: "klein leise" }, `Vorschau · DIN A4 ${hoch ? "hoch" : "quer"} · Seitenumbrüche legt erst der Drucker genau fest.`)), zuKnopf),
    flaeche,
    h(
      "div",
      { class: "dv-fuss" },
      knopfHaupt("Drucken", () => drucken(), { symbolName: "datei" }),
      h("button", { type: "button", class: "knopf-haupt dv-zweit", onclick: () => (meldung(SPEICHERN_HINWEIS, { dauer: 6000 }), drucken()) }, symbol("teilen"), "Als PDF speichern"),
      textlink("Schließen", () => schliessen(), { pfeil: false, klasse: "textlink-leise" }),
      h("p", { class: "klein leise dv-hinweis" }, "Als PDF speichern: ", SPEICHERN_HINWEIS)
    )
  );
  document.body.append(ebene);
  document.documentElement.classList.add("druck-aktiv", "dv-offen");

  // Papier an die Bildschirmbreite anpassen (nur Bildschirm; beim Drucken gilt die volle Größe).
  const breiteMm = hoch ? 210 : 297;
  const einpassen = () => {
    const platz = flaeche.clientWidth - 32;
    papier.style.zoom = String(Math.min(1, platz / (breiteMm * MM)));
  };
  einpassen();
  window.addEventListener("resize", einpassen);

  const taste = (e) => e.key === "Escape" && schliessen();
  document.addEventListener("keydown", taste);
  window.addEventListener("hashchange", schliessen);

  function drucken() {
    // Beim Drucken setzt das Stylesheet die Vergrößerung auf 100 % zurück (@media print).
    const los = () => setTimeout(() => window.print(), 60);
    if (hochCss && !hochCss.sheet) {
      let gestartet = false;
      const einmal = () => !gestartet && ((gestartet = true), los());
      hochCss.addEventListener("load", einmal, { once: true });
      setTimeout(einmal, 600);
    } else los();
  }

  function schliessen() {
    if (offen !== schliessen) return;
    offen = null;
    ebene.remove();
    hochCss?.remove();
    document.documentElement.classList.remove("druck-aktiv", "dv-offen");
    window.removeEventListener("resize", einpassen);
    window.removeEventListener("hashchange", schliessen);
    document.removeEventListener("keydown", taste);
  }
  offen = schliessen;
  ebene.focus({ preventScroll: true });
  return { schliessen };
}
