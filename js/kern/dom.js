// Kleine Bausteine, aus denen alle Ansichten zusammengesetzt werden.
import { symbol } from "./symbole.js";

/** Erzeugt ein Element: h("p", { class: "leise" }, "Text", kind, ...) */
export function h(tag, attribute = {}, ...kinder) {
  const el = document.createElement(tag);
  for (const [name, wert] of Object.entries(attribute || {})) {
    if (wert === null || wert === undefined || wert === false) continue;
    if (name === "class") el.className = wert;
    // Inline-Stile über CSSOM setzen (die Sicherheitsregeln der Seite verbieten style-Attribute)
    else if (name === "style") el.style.cssText = String(wert);
    else if (name.startsWith("on") && typeof wert === "function") el.addEventListener(name.slice(2), wert);
    else if (wert === true) el.setAttribute(name, "");
    else el.setAttribute(name, String(wert));
  }
  anhaengen(el, ...kinder);
  return el;
}

/** Ersetzt den Inhalt eines Elements; leere Teile (null, false) werden übersprungen. */
export function ersetze(el, ...kinder) {
  el.replaceChildren();
  anhaengen(el, ...kinder);
}

/** Hängt Kinder an; leere Teile (null, false) werden übersprungen. */
export function anhaengen(el, ...kinder) {
  for (const kind of kinder.flat(Infinity)) {
    if (kind === null || kind === undefined || kind === false) continue;
    el.append(kind instanceof Node ? kind : document.createTextNode(String(kind)));
  }
}

/** Überschrift im App-Stil: Kicker (Sue Ellen Francisco), Titel (Homemade Apple), grauer Schwung. */
export function ueberschrift(kicker, titel, ebene = "h1") {
  return h(
    "header",
    { class: "kopf" },
    kicker ? h("div", { class: "kicker" }, kicker) : null,
    h(ebene, { class: "titel" }, titel),
    h("span", { class: "schwung", "aria-hidden": "true" })
  );
}

/** Die eine helle Hauptaktion eines Bereichs. */
// Speichern/Sichern bekommt überall dasselbe Disketten-Symbol (Auftrag 16, Teil B)
const SPEICHERN = /speicher|sicher(n|ung)\b|sichern/i;
const speicherSymbol = (text, symbolName) => symbolName || (typeof text === "string" && SPEICHERN.test(text) && !/zurück|wiederherstell|einlesen/i.test(text) ? "diskette" : null);

export function knopfHaupt(text, beiKlick, { symbolName = null, breit = false } = {}) {
  symbolName = speicherSymbol(text, symbolName);
  return h(
    "button",
    { type: "button", class: "knopf-haupt" + (breit ? " knopf-breit" : ""), onclick: beiKlick },
    symbolName ? symbol(symbolName) : null,
    text
  );
}

/** Textlink mit optionalem Pfeil. */
export function textlink(text, beiKlick, { pfeil = true, klasse = "", symbolName = null } = {}) {
  symbolName = speicherSymbol(text, symbolName);
  if (symbolName === "diskette") pfeil = false;
  return h(
    "button",
    { type: "button", class: ("textlink " + klasse).trim(), onclick: beiKlick },
    symbolName ? symbol(symbolName) : null,
    text,
    pfeil ? symbol("pfeil") : null
  );
}

export function hinweis(text, { art = "", symbolName = "info" } = {}) {
  return h("div", { class: ("hinweis " + art).trim() }, symbol(symbolName), h("div", {}, text));
}

/** Häkchen-Zeile (statt System-Checkbox). */
export function hakenZeile(text, beiAenderung) {
  const eingabe = h("input", { type: "checkbox", onchange: (e) => beiAenderung(e.target.checked) });
  return h("label", { class: "haken-zeile" }, eingabe, h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, text));
}

/** Beschriftetes Eingabefeld: <label> Text + Feld (+ kleine Hilfe). */
export function feld(beschriftung, eingabe, hilfe = "") {
  return h("label", { class: "feld" }, h("span", { class: "feld-name" }, beschriftung), eingabe, hilfe ? h("span", { class: "klein leise" }, hilfe) : null);
}

/** Ein-/Aus-Schalter mit Text. */
export function schalter(text, an, beiAenderung, { hilfe = "", gesperrt = false } = {}) {
  const eingabe = h("input", { type: "checkbox", role: "switch", checked: !!an, disabled: gesperrt, onchange: (e) => beiAenderung(e.target.checked) });
  return h(
    "label",
    { class: "schalter-zeile" + (gesperrt ? " gesperrt" : "") },
    h("span", { class: "schalter-text" }, text, hilfe ? h("span", { class: "klein leise" }, hilfe) : null),
    eingabe,
    h("span", { class: "schalter", "aria-hidden": "true" })
  );
}

/** Auswahl als Chips (eine Option). optionen: [[wert, text], …] oder [text, …] */
export function chipAuswahl(optionen, wert, beiWahl, { beschriftung = "", gesperrt = false, klasse = "" } = {}) {
  const gruppe = h("div", { class: ("chips " + klasse).trim(), role: "group", "aria-label": beschriftung || null });
  const liste = optionen.map((o) => (Array.isArray(o) ? o : [o, o]));
  function zeichne(aktuell) {
    gruppe.replaceChildren(
      ...liste.map(([w, text]) =>
        h(
          "button",
          {
            type: "button",
            class: "chip",
            "aria-pressed": String(w === aktuell),
            disabled: gesperrt,
            onclick: () => {
              zeichne(w);
              beiWahl(w);
            },
          },
          text
        )
      )
    );
  }
  zeichne(wert);
  return gruppe;
}

/** Datum- oder Zeitfeld mit Startwert. */
export function eingabe(typ, wert = "", attribute = {}) {
  const el = h("input", { type: typ, ...attribute });
  el.value = wert || "";
  return el;
}

/** Ruft fn erst auf, wenn eine Weile nichts mehr getippt wurde. */
export function verzoegert(fn, ms = 500) {
  let t = null;
  const aufruf = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  aufruf.sofort = (...args) => {
    clearTimeout(t);
    fn(...args);
  };
  return aufruf;
}

/** Textfelder mit data-wachsen wachsen mit dem Text (für spätere Bereiche). */
document.addEventListener("input", (e) => {
  const feld = e.target;
  if (feld instanceof HTMLTextAreaElement && feld.hasAttribute("data-wachsen")) {
    feld.style.height = "auto";
    feld.style.height = feld.scrollHeight + "px";
  }
});
