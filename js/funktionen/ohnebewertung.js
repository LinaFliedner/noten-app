// „Ohne Bewertung abschließen“ (Nachtrag 17.12.): Stunde hat stattgefunden, gilt als erledigt, ohne Smileys.
// Ein Fenster für Schnellbewertung, Heute/Woche und „Wie lief's heute?“. Grund optional (ein Chip) + kurzer Text.
// Gespeichert wird über bewerten.aendern (eine Speicherung, mit „Rückgängig“). Nichts an Teacher Workspace.
import { h, knopfHaupt, textlink, feld, eingabe, chipAuswahl, hinweis, anhaengen } from "../kern/dom.js";
import { oeffnePopup } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import * as bw from "../speicher/bewertung.js";
import * as tw from "../speicher/tw.js";
import { aendern, aktuellerEintrag } from "./bewerten.js";

const TEST_TYPEN = new Set(["test", "voka", "lzk"]);

/** Gibt es an diesem Tag für den Kurs eine Klassenarbeit oder einen Test? → Grund „klassenarbeit“ vorauswählen. */
export function klassenarbeitAmTag(z, stunde) {
  if (tw.klassenarbeitenAm(z, stunde.datum, stunde.kurs).length) return true;
  return (z.leistungen || []).some((l) => l.kurs === stunde.kurs && l.datum === stunde.datum && (l.bereich === "schriftlich" || l.korrektur || TEST_TYPEN.has(l.typ) || /test|arbeit|klausur/i.test(l.titel || "")));
}

/** Menüeintrag für lange Druck-Menüs (Heute, Woche, „Wie lief's heute?“). */
export function ohneBewertungAktion(stunde, name, danach = () => {}) {
  const e = aktuellerEintrag(stunde);
  if (e && e.ausgefallen) return null;
  if (e && e.ohneBewertung) return { text: "Doch bewerten", symbolName: "schnellbewertung", aktion: () => dochBewerten(stunde, name, danach) };
  return { text: "Ohne Bewertung abschließen", symbolName: "haken", aktion: () => ohneBewertungPopup(stunde, name, danach) };
}

export function dochBewerten(stunde, name, danach = () => {}, { speichern = null } = {}) {
  if (speichern) return speichern((x) => bw.ohneBewertungAufheben(x));
  return aendern(stunde, (x) => bw.ohneBewertungAufheben(x), `${name}: wird bewertet`, danach);
}

/** Das Fenster: Grund-Chips, kurzer Text, ggf. Rückfrage zu vorhandenen Smileys, „Abschließen“. */
export function ohneBewertungPopup(stunde, name, danach = () => {}, { anker = null, speichern = null } = {}) {
  const z = tresor.daten();
  const e = aktuellerEintrag(stunde);
  const vorhanden = bw.smileyAnzahl(e);
  let grund = klassenarbeitAmTag(z, stunde) ? "klassenarbeit" : "";
  let behalten = true;
  const popup = oeffnePopup({ kicker: name, titel: "Ohne Bewertung abschließen", anker });
  const text = eingabe("text", "", { placeholder: "optional, z. B. Kapitel 3", maxlength: "80", autocomplete: "off", "aria-label": "Kurzer Text" });
  const chips = () =>
    chipAuswahl(bw.GRUENDE, grund, (w) => (grund = w), { klasse: "chips-klein", beschriftung: "Grund" });
  anhaengen(
    popup.koerper,
    h("p", { class: "klein leise" }, "Die Stunde hat stattgefunden und gilt als erledigt. Sie zählt nicht für die Mitarbeit. „fehlt“ und „V“ kannst du trotzdem setzen."),
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Grund (optional)"), chips()),
    feld("Kurzer Text", text),
    vorhanden
      ? h(
          "div",
          { class: "feld" },
          hinweis(`Bereits vergebene Bewertungen behalten? (${vorhanden === 1 ? "1 Smiley" : `${vorhanden} Smileys`})`, { art: "hinweis-butter" }),
          chipAuswahl([["ja", "Behalten"], ["nein", "Entfernen"]], "ja", (w) => (behalten = w === "ja"), { klasse: "chips-klein", beschriftung: "Bewertungen" }),
          h("span", { class: "klein leise" }, "Behaltene Smileys zählen für diese Kinder weiter.")
        )
      : null
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Abschließen", () => {
      popup.schliessen();
      const t = text.value;
      const fn = (x) => bw.ohneBewertungSetzen(x, { grund, text: t, behalten });
      if (speichern) return speichern(fn);
      aendern(stunde, fn, `${name}: ohne Bewertung abgeschlossen`, danach);
    }, { symbolName: "haken" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}
