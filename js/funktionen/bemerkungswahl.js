// Pop-up „Bemerkungen“ für die Werkzeugleiste der Schnellbewertung (Nachtrag 09.12.).
// Oben: „nur − (ohne Text)“ · „nur + (ohne Text)“ und ein Suchfeld. Darunter die Kategorien zum Aufklappen
// („Häufig genutzt“ zuerst); in jeder Kategorie links − Entwicklungsbereiche, rechts + Stärken.
// Ein Tipp wählt die Bemerkung und schließt das Pop-up – danach werden die Personen angetippt.
// Bearbeitet wird die Liste weiterhin in den Einstellungen (Auftrag 6). Nichts wird hier gespeichert.
import { h, ersetze, anhaengen } from "../kern/dom.js";
import { oeffnePopup } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import * as bo from "../speicher/beobachtungen.js";

let zuletzt = "haeufig"; // zuletzt benutzte Kategorie (nur Arbeitsspeicher)
tresor.beiSperre(() => (zuletzt = "haeufig"));

/** waehlen(eintrag) wird mit dem gewählten Bibliothekseintrag aufgerufen. */
export function bemerkungenWahl({ waehlen }) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: "Bemerkungen", titel: "Bemerkung wählen", breit: true });
  popup.koerper.closest(".popup")?.classList.add("bw-popup");
  const nehmen = (e, kat) => {
    if (kat) zuletzt = kat;
    popup.schliessen();
    waehlen(e);
  };
  const such = h("input", { type: "search", class: "bw-suche", placeholder: "Bemerkung suchen …", "aria-label": "Bemerkung suchen", autocomplete: "off", "data-kein-entwurf": "" });
  const liste = h("div", { class: "bw-liste" });
  const fest = (id, text, art) => {
    const e = bo.eintrag(z, id);
    return e && bo.auswaehlbar(z, e) ? h("button", { type: "button", class: `chip bw-fest bem-${art}`, onclick: () => nehmen(e, null) }, text) : null;
  };

  const zeile = (e, kat) => h("button", { type: "button", class: `bw-zeile bem-${e.art}`, onclick: () => nehmen(e, kat) }, e.text);
  const spalten = (eintraege, kat) => {
    const neg = eintraege.filter((e) => e.art === "entwicklung");
    const pos = eintraege.filter((e) => e.art === "staerke");
    const spalte = (art, liste) =>
      h(
        "div",
        { class: `bw-spalte bw-${art}` },
        h("div", { class: "bw-spaltenkopf" }, h("span", { class: `bw-zeichen bo-${art}`, "aria-hidden": "true" }, bo.ARTEN[art].zeichen), bo.ARTEN[art].mehrzahl),
        liste.length ? liste.map((e) => zeile(e, kat)) : h("p", { class: "bw-leer" }, "–")
      );
    return h("div", { class: "bw-spalten" }, spalte("entwicklung", neg), spalte("staerke", pos));
  };
  const bereich = (id, name, eintraege, offen) => {
    const d = h("details", { class: "bw-kategorie", open: offen }, h("summary", {}, name, h("span", { class: "bw-anzahl" }, String(eintraege.length))), spalten(eintraege, id));
    return d;
  };

  function zeichne() {
    const suche = such.value.trim().toLocaleLowerCase("de");
    const kategorien = bo.kategorien(z).filter((k) => k.id !== "allgemein");
    const von = (k) => [...bo.eintraegeVon(z, k.id, "entwicklung"), ...bo.eintraegeVon(z, k.id, "staerke")].filter((e) => !bo.istFest(e.id));
    if (suche) {
      const treffer = kategorien.map((k) => ({ k, e: von(k).filter((x) => x.text.toLocaleLowerCase("de").includes(suche)) })).filter((x) => x.e.length);
      return ersetze(liste, treffer.length ? treffer.map(({ k, e }) => bereich(k.id, k.name, e, true)) : h("p", { class: "klein leise" }, "Keine Bemerkung gefunden."));
    }
    ersetze(
      liste,
      bereich("haeufig", "Häufig genutzt", bo.haeufig(z, 10), zuletzt === "haeufig"),
      kategorien.map((k) => bereich(k.id, k.name, von(k), zuletzt === k.id))
    );
  }
  such.addEventListener("input", zeichne);
  anhaengen(
    popup.koerper,
    h("div", { class: "bw-oben" }, h("div", { class: "chips chips-klein" }, fest(bo.BEMERKUNG_NEGATIV, "nur − (ohne Text)", "entwicklung"), fest(bo.BEMERKUNG_POSITIV, "nur + (ohne Text)", "staerke")), such),
    liste
  );
  zeichne();
  return popup;
}
