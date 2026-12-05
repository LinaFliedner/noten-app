// Welches Schuljahr gerade angezeigt wird: das aktive (Standard) oder ein archiviertes (nur lesen).
// Das ist nur eine Ansichts-Einstellung und wird nicht gespeichert.
import { h, textlink, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import { schuljahr, aktivesSchuljahr, schuljahreSortiert } from "../speicher/modell.js";

let angezeigt = null;
const beiWechselListe = new Set();

tresor.beiSperre(() => {
  angezeigt = null;
});

/** Das angezeigte Schuljahr (oder null, wenn noch keines angelegt ist). */
export function angezeigtesSchuljahr() {
  const z = tresor.daten();
  return (angezeigt && schuljahr(z, angezeigt)) || aktivesSchuljahr(z);
}

/** true, wenn ein archiviertes Schuljahr angezeigt wird: dann ist alles schreibgeschützt. */
export function nurLesen() {
  const sj = angezeigtesSchuljahr();
  return !!(sj && sj.archiviert);
}

export function zeigeSchuljahr(id) {
  angezeigt = id;
  for (const f of beiWechselListe) f();
}

export function beiSchuljahrWechsel(f) {
  beiWechselListe.add(f);
}

/** Dezentes Band oben auf jeder Seite im Archiv. */
export function archivBand() {
  if (!nurLesen()) return null;
  const sj = angezeigtesSchuljahr();
  return h(
    "div",
    { class: "archiv-band", role: "status" },
    symbol("archiv"),
    h("span", {}, `Schuljahr ${sj.name} · Archiviert – nur lesen`),
    textlink("Zum aktiven Schuljahr", () => zeigeSchuljahr(null), { klasse: "textlink-leise" })
  );
}

/** Kasten oben in der Seitenleiste: Schuljahr mit Umschalter. */
export function schuljahrKasten() {
  const sj = angezeigtesSchuljahr();
  if (!sj) {
    return h(
      "a",
      { class: "schuljahr-kasten", href: "#/schuljahr" },
      h("span", { class: "schuljahr-kicker" }, "Schuljahr"),
      h("span", { class: "schuljahr-name" }, "noch nicht angelegt")
    );
  }
  return h(
    "button",
    {
      type: "button",
      class: "schuljahr-kasten" + (sj.archiviert ? " archiviert" : ""),
      "aria-label": `Schuljahr ${sj.name} – wechseln`,
      onclick: (e) => schuljahrWaehlen(e.currentTarget),
    },
    h("span", { class: "schuljahr-kicker" }, sj.archiviert ? "Archiv" : "Schuljahr"),
    h("span", { class: "schuljahr-name" }, sj.name, symbol("unten"))
  );
}

function schuljahrWaehlen(anker) {
  const z = tresor.daten();
  const aktuell = angezeigtesSchuljahr();
  const popup = oeffnePopup({ kicker: "Schuljahr", titel: "Anzeigen", anker });
  anhaengen(popup.koerper, 
    h(
      "ul",
      { class: "liste auswahl-liste" },
      schuljahreSortiert(z).map((s) =>
        h(
          "li",
          {},
          h(
            "button",
            {
              type: "button",
              class: "auswahl-zeile",
              "aria-current": s.id === aktuell.id ? "true" : null,
              onclick: () => {
                popup.schliessen();
                zeigeSchuljahr(s.archiviert ? s.id : null);
              },
            },
            h("span", {}, s.name),
            h("span", { class: "klein leise" }, s.archiviert ? "Archiv – nur lesen" : "aktiv")
          )
        )
      )
    )
  );
  anhaengen(popup.fuss, 
    textlink("Schuljahre verwalten", () => {
      popup.schliessen();
      location.hash = "#/schuljahr";
    })
  );
}
