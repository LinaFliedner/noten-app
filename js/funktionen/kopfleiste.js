// Schlanker Kopf für Kurs- und Klassenseite (Auftrag 13) – EINE Komponente für beide.
//   Zeile 1: Name (Handschrift, dunkler Kurston) + Kicker auf derselben Zeile
//   Zeile 2: kleine graue Angaben (z. B. Zeiten · Anzahl · Raum), Teile dürfen antippbar sein
//   rechts:  kleiner Pillen-Knopf (z. B. ⚡ Schnellbewertung) und ✎
// Beim Scrollen bleibt eine noch schmalere Leiste oben stehen (Streifen, Name, Knopf).
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";

/**
 * teile: [String | { text, onclick, leer }]  (leer = gestrichelt unterstrichener Hinweis wie „Raum festlegen“)
 * knopf: { text, symbolName, onclick } | null      bearbeiten: Funktion | null
 */
export function schlankerKopf({ farbe, titel, kicker = "", teile = [], knopf = null, bearbeiten = null, bearbeitenText = "Bearbeiten", mehr = null }) {
  const zeile2 = [];
  teile.filter(Boolean).forEach((t, i) => {
    if (i) zeile2.push(h("span", { class: "kk-trenner", "aria-hidden": "true" }, " · "));
    if (typeof t === "string") zeile2.push(h("span", {}, t));
    else if (t.onclick) zeile2.push(h("button", { type: "button", class: "kk-link" + (t.leer ? " kk-leer" : ""), onclick: (ev) => t.onclick(ev.currentTarget) }, t.text));
    else zeile2.push(h("span", {}, t.text));
  });
  const marke = h("span", { class: "kk-marke", "aria-hidden": "true" });
  const kopf = h(
    "section",
    { class: `kk-kopf kf-${farbe}` },
    h(
      "div",
      { class: "kk-text" },
      h("div", { class: "kk-zeile1" }, h("h1", { class: "kk-titel" }, titel), kicker ? h("span", { class: "kk-kicker" }, kicker) : null),
      zeile2.length ? h("p", { class: "kk-zeile2" }, zeile2) : null
    ),
    h(
      "div",
      { class: "kk-rechts" },
      knopf
        ? h("button", { type: "button", class: "kk-knopf", onclick: knopf.onclick, "aria-label": knopf.text, title: knopf.text }, knopf.symbolName ? symbol(knopf.symbolName) : null, h("span", { class: "kk-knopf-text" }, knopf.text))
        : null,
      bearbeiten ? h("button", { type: "button", class: "symbolknopf kk-bearbeiten", "aria-label": bearbeitenText, onclick: bearbeiten }, symbol("bearbeiten")) : null,
      mehr ? h("button", { type: "button", class: "symbolknopf kk-mehr", "aria-label": "Weitere Aktionen", onclick: (ev) => mehr(ev.currentTarget) }, symbol("mehr")) : null
    )
  );
  // Schmale Leiste beim Scrollen: sobald die Markierung oberhalb des Kopfes aus dem Bild ist
  const beobachter = new IntersectionObserver(([e]) => {
    if (!marke.isConnected) return beobachter.disconnect();
    kopf.classList.toggle("kk-schmal", !e.isIntersecting && e.boundingClientRect.top < 0);
  });
  requestAnimationFrame(() => marke.isConnected && beobachter.observe(marke));
  return [marke, kopf];
}
