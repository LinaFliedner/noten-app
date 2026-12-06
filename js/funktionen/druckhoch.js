// Druckansicht DIN A4 hoch (für PDFs über „Drucken → Als PDF sichern“). Nichts wird gespeichert.
import { h } from "../kern/dom.js";

export function druckenHoch(inhalt, klasse = "") {
  document.getElementById("druckbereich")?.remove();
  const bereich = h("div", { id: "druckbereich", class: klasse }, inhalt);
  document.body.append(bereich);
  document.getElementById("druck-hoch")?.remove();
  const hoch = h("link", { rel: "stylesheet", href: "css/druck-hoch.css", id: "druck-hoch" });
  document.head.append(hoch);
  document.documentElement.classList.add("druck-aktiv");
  const aufraeumen = () => {
    document.documentElement.classList.remove("druck-aktiv");
    bereich.remove();
    hoch.remove();
    window.removeEventListener("afterprint", aufraeumen);
  };
  window.addEventListener("afterprint", aufraeumen);
  let gedruckt = false;
  const los = () => {
    if (gedruckt) return;
    gedruckt = true;
    setTimeout(() => window.print(), 60);
  };
  hoch.addEventListener("load", los);
  setTimeout(los, 600);
}
