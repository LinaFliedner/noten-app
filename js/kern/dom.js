// Kleine Bausteine, aus denen alle Ansichten zusammengesetzt werden.
import { symbol } from "./symbole.js";

/** Erzeugt ein Element: h("p", { class: "leise" }, "Text", kind, ...) */
export function h(tag, attribute = {}, ...kinder) {
  const el = document.createElement(tag);
  for (const [name, wert] of Object.entries(attribute || {})) {
    if (wert === null || wert === undefined || wert === false) continue;
    if (name === "class") el.className = wert;
    else if (name.startsWith("on") && typeof wert === "function") el.addEventListener(name.slice(2), wert);
    else if (wert === true) el.setAttribute(name, "");
    else el.setAttribute(name, String(wert));
  }
  anhaengen(el, kinder);
  return el;
}

/** Ersetzt den Inhalt eines Elements; leere Teile (null, false) werden übersprungen. */
export function ersetze(el, ...kinder) {
  el.replaceChildren();
  anhaengen(el, kinder);
}

function anhaengen(el, kinder) {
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
export function knopfHaupt(text, beiKlick, { symbolName = null, breit = false } = {}) {
  return h(
    "button",
    { type: "button", class: "knopf-haupt" + (breit ? " knopf-breit" : ""), onclick: beiKlick },
    symbolName ? symbol(symbolName) : null,
    text
  );
}

/** Textlink mit optionalem Pfeil. */
export function textlink(text, beiKlick, { pfeil = true, klasse = "", symbolName = null } = {}) {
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

/** Textfelder mit data-wachsen wachsen mit dem Text (für spätere Bereiche). */
document.addEventListener("input", (e) => {
  const feld = e.target;
  if (feld instanceof HTMLTextAreaElement && feld.hasAttribute("data-wachsen")) {
    feld.style.height = "auto";
    feld.style.height = feld.scrollHeight + "px";
  }
});
