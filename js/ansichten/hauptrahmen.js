// Grundgerüst nach dem Entsperren: Seitenleiste + Inhaltsbereich.
// Neue Bereiche werden in BEREICHE eingetragen (ansicht: Funktion, die den Inhalt zeichnet).
// Adressen: #/kurse, #/kurse/<id>, #/schueler/<id> … – der Teil nach dem Bereich kommt als „param“ an.
import { h, ueberschrift } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { schliesseAllePopups } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import { zeigeStart } from "./start.js";
import { zeigeEinstellungen } from "./einstellungen.js";
import { zeigeKurse } from "./kurse.js";
import { zeigeSchueler } from "./schueler.js";
import { zeigeStundenplan } from "./stundenplan.js";
import { zeigeSchuljahre } from "./schuljahr.js";
import { zeigeSitzplaene } from "./sitzplaene.js";
import { zeigeSitzplanEditor } from "./sitzplaneditor.js";
import { zeigeRaumEditor } from "./raumeditor.js";
import { zeigeSchnellbewertung } from "./schnellbewertung.js";
import { zeigeVerlauf } from "./verlauf.js";
import { zeigeNoten, zeigeSchnelleingabe } from "./noten.js";
import { zeigeBeobachtungen } from "./beobachtungen.js";
import { zeigeFeedback } from "./feedback.js";
import { zeigeKorrekturen } from "./korrekturen.js";
import { zeigeSitzregeln } from "./sitzregeln.js";
import { zeigeSitzhistorie } from "./sitzhistorie.js";
import { editorOffen, editorAbmelden, darfVerlassen } from "../funktionen/entwurf.js";
import { registriereZeichnen } from "../kern/seite.js";
import { schuljahrKasten, archivBand, beiSchuljahrWechsel } from "./schuljahrwahl.js";

export const BEREICHE = [
  { id: "start", name: "Start", ansicht: zeigeStart },
  { id: "kurse", name: "Kurse", ansicht: zeigeKurse },
  { id: "schueler", name: "Schüler", ansicht: zeigeSchueler },
  { id: "stundenplan", name: "Stundenplan", ansicht: zeigeStundenplan },
  { id: "sitzplaene", name: "Sitzpläne", ansicht: zeigeSitzplaene },
  { id: "schnellbewertung", name: "Schnellbewertung", ansicht: zeigeSchnellbewertung },
  { id: "noten", name: "Noten", ansicht: zeigeNoten },
  { id: "beobachtungen", name: "Beobachtungen", ansicht: zeigeBeobachtungen },
  { id: "korrekturen", name: "Korrekturen", ansicht: zeigeKorrekturen },
  { id: "einstellungen", name: "Einstellungen", ansicht: zeigeEinstellungen },
];
// Seiten ohne eigenen Eintrag in der Seitenleiste
const WEITERE = [
  { id: "schuljahr", name: "Schuljahr", ansicht: zeigeSchuljahre },
  { id: "sitzplan", name: "Sitzplan", ansicht: zeigeSitzplanEditor, nav: "sitzplaene" },
  { id: "raum", name: "Raum", ansicht: zeigeRaumEditor, nav: "sitzplaene" },
  { id: "verlauf", name: "Verlauf", ansicht: zeigeVerlauf, nav: "kurse" },
  { id: "leistung", name: "Leistung", ansicht: zeigeSchnelleingabe, nav: "noten" },
  { id: "feedback", name: "Feedbackbogen", ansicht: zeigeFeedback, nav: "beobachtungen" },
  { id: "sitzregeln", name: "Regeln & Wünsche", ansicht: zeigeSitzregeln, nav: "sitzplaene" },
  { id: "sitzhistorie", name: "Sitzplan-Historie", ansicht: zeigeSitzhistorie, nav: "sitzplaene" },
];

let rahmen = null;
let aktuelleAdresse = "";

function adresse() {
  const [id = "", ...rest] = location.hash.replace(/^#\/?/, "").split("/");
  const bereich = BEREICHE.find((b) => b.id === id) || WEITERE.find((b) => b.id === id) || BEREICHE[0];
  const params = rest.map((t) => decodeURIComponent(t));
  return { bereich, param: params[0] || "", params };
}

function platzhalter(ziel, bereich) {
  ziel.append(
    ueberschrift("Bald", bereich.name),
    h("div", { class: "karte" }, h("p", {}, "Dieser Bereich folgt bald."))
  );
}

function zeichneInhalt() {
  if (!rahmen || !rahmen.element.isConnected || !tresor.istEntsperrt()) return;
  const { bereich, param, params } = adresse();
  aktuelleAdresse = location.hash;
  editorAbmelden();
  for (const link of rahmen.navigation.querySelectorAll("a")) {
    if (link.dataset.bereich === (bereich.nav || bereich.id)) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  rahmen.kasten.replaceChildren(schuljahrKasten());
  rahmen.element.classList.remove("leiste-offen");
  const innen = h("div", { class: "inhalt-innen" });
  rahmen.inhalt.replaceChildren(innen);
  const band = archivBand();
  if (band) innen.append(band);
  document.title = `${bereich.name} · Noten-App`;
  window.scrollTo(0, 0);
  (bereich.ansicht || ((z) => platzhalter(z, bereich)))(innen, { neuZeichnen: zeichneInhalt, param, params });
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
  const kasten = h("div", { class: "schuljahr-bereich" });
  const seitenleiste = h(
    "aside",
    { class: "seitenleiste" },
    marke,
    kasten,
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
  rahmen = { element, navigation, inhalt, kasten };
  ziel.replaceChildren(element);
  zeichneInhalt();
}

window.addEventListener("hashchange", () => {
  const neu = location.hash;
  if (neu === aktuelleAdresse) return;
  if (editorOffen()) {
    // Ungespeicherte Änderungen: Adresse zurücksetzen und nachfragen
    history.replaceState(null, "", aktuelleAdresse || "#/start");
    darfVerlassen(() => (location.hash = neu));
    return;
  }
  schliesseAllePopups();
  zeichneInhalt();
});
beiSchuljahrWechsel(() => darfVerlassen(() => zeichneInhalt()));
registriereZeichnen(zeichneInhalt);
