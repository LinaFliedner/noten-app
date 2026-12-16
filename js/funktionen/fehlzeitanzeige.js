// Anzeige der Fehlzeiten-Stufe (Nachtrag 16.12.): kleines Symbol (Hinweis: Uhr grau · Warnung: Warn-Symbol in
// Terracotta, keine Ampelfarbe) und Info-Fenster. Rechnung: speicher/fehlzeiten.js.
// Nicht in Sitzplan, Schnellbewertung, Auslosen oder Exporten. Keine Namen in Logs.
import { h, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup } from "../kern/popup.js";
import * as fz from "../speicher/fehlzeiten.js";

const TITEL = { hinweis: "Hinweis: Fehlzeiten", warnung: "Warnung: hohe Fehlzeiten" };

/** Symbol (null bei unauffällig / zu wenig Daten). Mit name + zeitraum ein Knopf, der das Info-Fenster öffnet. */
export function fehlzeitSymbol(r, { name = "", zeitraum = "", knopf = true } = {}) {
  if (!r || (r.stufe !== "hinweis" && r.stufe !== "warnung")) return null;
  const inhalt = symbol(r.stufe === "warnung" ? "warnung" : "uhr");
  const klasse = `fz-symbol fz-${r.stufe}`;
  if (!knopf) return h("span", { class: klasse, title: TITEL[r.stufe], "aria-label": TITEL[r.stufe] }, inhalt);
  return h(
    "button",
    {
      type: "button",
      class: klasse,
      title: TITEL[r.stufe],
      "aria-label": `${TITEL[r.stufe]} – Einzelheiten`,
      onclick: (ev) => {
        ev.stopPropagation();
        fehlzeitInfo(ev.currentTarget, r, { name, zeitraum });
      },
    },
    inhalt
  );
}

export function fehlzeitInfo(anker, r, { name = "", zeitraum = "" } = {}) {
  const popup = oeffnePopup({ kicker: TITEL[r.stufe] || "Fehlzeiten", titel: name || "Fehlzeiten", anker });
  anhaengen(
    popup.koerper,
    h("p", {}, fz.infoText(r, fz.ZEITRAUM_WORT[zeitraum] || "")),
    r.stufe === "warnung" ? h("p", { class: "fz-pruefen" }, "Hohe Fehlzeiten – Bewertungsgrundlage prüfen.") : null,
    h("p", { class: "klein leise" }, fz.UNTIS_HINWEIS)
  );
}
