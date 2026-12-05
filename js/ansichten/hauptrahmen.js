// Grundgerüst nach dem Entsperren: Seitenleiste + Inhaltsbereich.
// Neue Bereiche werden in BEREICHE eingetragen (ansicht: Funktion, die den Inhalt zeichnet).
import { h, ueberschrift } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import * as tresor from "../speicher/tresor.js";
import { zeigeStart } from "./start.js";
import { zeigeEinstellungen } from "./einstellungen.js";

export const BEREICHE = [
  { id: "start", name: "Start", ansicht: zeigeStart },
  { id: "kurse", name: "Kurse" },
  { id: "schueler", name: "Schüler" },
  { id: "stundenplan", name: "Stundenplan" },
  { id: "sitzplaene", name: "Sitzpläne" },
  { id: "schnellbewertung", name: "Schnellbewertung" },
  { id: "noten", name: "Noten" },
  { id: "beobachtungen", name: "Beobachtungen" },
  { id: "korrekturen", name: "Korrekturen" },
  { id: "einstellungen", name: "Einstellungen", ansicht: zeigeEinstellungen },
];

let rahmen = null;

function aktuellerBereich() {
  const id = location.hash.replace(/^#\/?/, "");
  return BEREICHE.find((b) => b.id === id) || BEREICHE[0];
}

function platzhalter(ziel, bereich) {
  ziel.append(
    ueberschrift("Bald", bereich.name),
    h("div", { class: "karte" }, h("p", {}, "Dieser Bereich folgt bald."))
  );
}

function zeichneInhalt() {
  if (!rahmen || !rahmen.element.isConnected || !tresor.istEntsperrt()) return;
  const bereich = aktuellerBereich();
  for (const link of rahmen.navigation.querySelectorAll("a")) {
    if (link.dataset.bereich === bereich.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  rahmen.element.classList.remove("leiste-offen");
  const innen = h("div", { class: "inhalt-innen" });
  rahmen.inhalt.replaceChildren(innen);
  document.title = `${bereich.name} · Noten-App`;
  window.scrollTo(0, 0);
  (bereich.ansicht || ((z) => platzhalter(z, bereich)))(innen, { neuZeichnen: zeichneInhalt });
}

export function zeigeHauptrahmen(ziel) {
  const navigation = h(
    "nav",
    { class: "navigation", "aria-label": "Bereiche" },
    BEREICHE.map((b) =>
      h(
        "a",
        { href: `#/${b.id}`, "data-bereich": b.id },
        symbol(b.id),
        h("span", {}, b.name),
        b.ansicht ? null : h("span", { class: "bald" }, "bald")
      )
    )
  );
  const marke = h("div", { class: "marke" }, h("img", { src: "icons/icon-180.png", alt: "" }), h("span", { class: "marke-name" }, "Noten-App"));
  const seitenleiste = h(
    "aside",
    { class: "seitenleiste" },
    marke,
    navigation,
    h(
      "div",
      { class: "seitenleiste-fuss" },
      h("button", { type: "button", onclick: () => tresor.sperren() }, symbol("schloss"), h("span", {}, "Jetzt sperren"))
    )
  );
  const inhalt = h("main", { class: "inhalt", id: "inhalt" });
  const element = h(
    "div",
    { class: "rahmen" },
    h(
      "header",
      { class: "oberleiste" },
      h(
        "button",
        { type: "button", class: "symbolknopf", "aria-label": "Menü öffnen", onclick: () => element.classList.add("leiste-offen") },
        symbol("menue")
      ),
      h("span", { class: "marke-name" }, "Noten-App")
    ),
    h("div", { class: "leiste-hintergrund", onclick: () => element.classList.remove("leiste-offen") }),
    seitenleiste,
    inhalt
  );
  rahmen = { element, navigation, inhalt };
  ziel.replaceChildren(element);
  zeichneInhalt();
}

window.addEventListener("hashchange", zeichneInhalt);
