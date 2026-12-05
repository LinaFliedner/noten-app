// Großes, gut tippbares Ziffernfeld für den Code. Auf dem Mac geht auch die Tastatur.
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { obersterPopup } from "../kern/popup.js";

export const MIN_CODE_LAENGE = 6;
const MAX_CODE_LAENGE = 12;

/**
 * onFertig(code) wird mit dem eingegebenen Code aufgerufen (nach „OK“ oder Enter).
 * Rückgabe: { element, fehler(text), hinweis(text), sperren(an), leeren() }
 */
export function codefeld({ onFertig, okText = "OK", minLaenge = MIN_CODE_LAENGE } = {}) {
  let code = "";
  let beschaeftigt = false;
  let gesperrt = false;
  let warVerbunden = false;

  const punkte = h("div", { class: "code-punkte", "aria-hidden": "true" });
  const ansage = h("span", { class: "nur-vorlesen", "aria-live": "polite" });
  const status = h("p", { class: "code-status", role: "status" });
  const okKnopf = h("button", { type: "button", class: "taste taste-ok", onclick: absenden }, okText);
  const loeschKnopf = h(
    "button",
    { type: "button", class: "taste taste-leise", "aria-label": "Letzte Ziffer löschen", onclick: loeschen },
    symbol("zuruecktaste")
  );
  const ziffernKnoepfe = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((z) =>
    h("button", { type: "button", class: "taste", onclick: () => eingabe(z) }, z)
  );
  const tastenfeld = h("div", { class: "tastenfeld" }, ziffernKnoepfe.slice(0, 9), loeschKnopf, ziffernKnoepfe[9], okKnopf);
  const element = h("div", { class: "codefeld" }, punkte, ansage, status, tastenfeld);

  function zeichnen() {
    const anzahl = Math.max(minLaenge, code.length);
    punkte.replaceChildren(...Array.from({ length: anzahl }, (_, i) => h("span", { class: i < code.length ? "voll" : "" })));
    ansage.textContent = `${code.length} Ziffern eingegeben`;
    const aus = beschaeftigt || gesperrt;
    for (const b of [...ziffernKnoepfe, loeschKnopf]) b.disabled = aus;
    okKnopf.disabled = aus || code.length < minLaenge;
  }

  function eingabe(ziffer) {
    if (beschaeftigt || gesperrt || code.length >= MAX_CODE_LAENGE) return;
    code += ziffer;
    if (status.classList.contains("fehler")) setzeStatus("");
    zeichnen();
  }

  function loeschen() {
    if (beschaeftigt || gesperrt) return;
    code = code.slice(0, -1);
    zeichnen();
  }

  async function absenden() {
    if (beschaeftigt || gesperrt || code.length < minLaenge) return;
    const eingegeben = code;
    beschaeftigt = true;
    setzeStatus("Einen Moment …");
    zeichnen();
    try {
      await onFertig(eingegeben);
    } finally {
      beschaeftigt = false;
      if (status.textContent === "Einen Moment …") setzeStatus("");
      zeichnen();
    }
  }

  function setzeStatus(text, istFehler = false) {
    status.textContent = text;
    status.classList.toggle("fehler", istFehler);
  }

  function aufTaste(e) {
    if (!element.isConnected) {
      if (warVerbunden) document.removeEventListener("keydown", aufTaste);
      return;
    }
    warVerbunden = true;
    const oben = obersterPopup();
    if (oben && !oben.contains(element)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      eingabe(e.key);
    } else if (e.key === "Backspace") {
      e.preventDefault();
      loeschen();
    } else if (e.key === "Enter") {
      e.preventDefault();
      absenden();
    }
  }
  document.addEventListener("keydown", aufTaste);

  zeichnen();

  return {
    element,
    fehler(text) {
      code = "";
      setzeStatus(text, true);
      zeichnen();
      element.classList.remove("wackeln");
      void element.offsetWidth;
      element.classList.add("wackeln");
    },
    hinweis(text) {
      setzeStatus(text);
    },
    sperren(an) {
      gesperrt = an;
      zeichnen();
    },
    leeren() {
      code = "";
      zeichnen();
    },
  };
}
