// Bewerten: das Pop-up am Platz, Markierungen, sofortiges Speichern mit Rückgängig.
// Genutzt von Schnellbewertung (Sitzplan und Liste) und Verlauf.
import { h, anhaengen, ersetze, textlink, eingabe } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { leistungZeichen, leistungBeschriftung } from "./leistungsanzeige.js";
import { LEISTUNGEN, VERSPAETUNG_MINUTEN, eintragVon, neuerEintrag, aufraeumen, personAendern, leistungText } from "../speicher/bewertung.js";

// ---------- Speichern mit Rückgängig ----------
const verlauf = [];
let rueckgaengigLeiste = null;
tresor.beiSperre(() => {
  verlauf.length = 0;
  if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
});

const nurLesen = (stunde) => {
  const sj = m.schuljahr(tresor.daten(), stunde.schuljahr);
  return !sj || sj.archiviert;
};

/**
 * Eine Änderung an einer Unterrichtsstunde – genau eine Speicherung.
 * fn(eintrag) bekommt eine bearbeitbare Kopie (oder einen neuen Eintrag) und gibt ihn zurück.
 */
export async function aendern(stunde, fn, text, danach = () => {}) {
  if (nurLesen(stunde)) {
    meldung("Archiviert – nur lesen.");
    return false;
  }
  const vorher = eintragVon(tresor.daten(), stunde);
  try {
    const ok = await tresor.unterrichtAendern(stunde.schuljahr, stunde.kennung, (e) => aufraeumen(fn(e || neuerEintrag(stunde))));
    if (!ok) return false;
    verlauf.push({ stunde, vorher, text });
    if (verlauf.length > 50) verlauf.shift();
    zeigeRueckgaengig(text, danach);
    danach();
    return true;
  } catch (fehler) {
    protokolliere("Bewerten", fehler);
    meldung("Das hat nicht geklappt. Bitte noch einmal tippen.", { fehler: true });
    return false;
  }
}

/** Letzte Änderung rückgängig machen (eine Speicherung). */
export async function rueckgaengig(danach = () => {}) {
  const letzte = verlauf.pop();
  if (!letzte) return meldung("Es gibt nichts rückgängig zu machen.");
  try {
    await tresor.unterrichtAendern(letzte.stunde.schuljahr, letzte.stunde.kennung, () => (letzte.vorher ? structuredClone(letzte.vorher) : null));
    if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
    meldung(`Rückgängig: ${letzte.text}`);
    danach();
  } catch (fehler) {
    protokolliere("Rückgängig", fehler);
    meldung("Das hat nicht geklappt.", { fehler: true });
  }
}

export const kannRueckgaengig = () => verlauf.length > 0;

function zeigeRueckgaengig(text, danach) {
  if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
  const leiste = dauerMeldung([h("span", {}, text), h("button", { type: "button", class: "textlink", onclick: () => rueckgaengig(danach) }, "Rückgängig")], "rueckgaengig-leiste");
  rueckgaengigLeiste = leiste;
  setTimeout(() => leiste.remove(), 5000);
}

// ---------- Markierungen auf Platz / Zeile ----------
/** Kleine Markierungen für eine Person: Leistung, Fehlen, Verspätung, Material. */
export function markierung(p) {
  if (!p) return null;
  const teile = [];
  if (p.anwesenheit === "e" || p.anwesenheit === "u") teile.push(h("span", { class: "mk-fehlt" }, "x", h("small", {}, p.anwesenheit)));
  if (p.leistung) teile.push(h("span", { class: "mk-leistung" }, leistungZeichen(p.leistung)));
  if (p.anwesenheit === "v") teile.push(h("span", { class: "mk-spaet", title: `${p.minuten} Minuten verspätet` }, symbol("uhr"), String(p.minuten || "")));
  if (p.material) teile.push(h("span", { class: "mk-material", title: "Material fehlt" }, symbol("material")));
  return teile.length ? h("span", { class: "markierung" }, teile) : null;
}

/**
 * Inhalt eines Sitzplatzes in der Schnellbewertung (unter dem Namen):
 * ein fester Bereich für den Smiley (ohne Bewertung ein dezenter Platzhalter – nichts springt)
 * und kleine Zeichen in den unteren Ecken: links „Material fehlt“, rechts „x e/u“ oder Verspätung.
 */
export function platzMarkierung(p = {}) {
  const fehlt = p.anwesenheit === "e" || p.anwesenheit === "u";
  return h(
    "span",
    { class: "sb-platz" },
    h("span", { class: "sb-smiley-feld" }, p.leistung && !fehlt ? leistungZeichen(p.leistung) : h("span", { class: "sb-smiley-platzhalter" + (fehlt ? " leer" : ""), "aria-hidden": "true" })),
    p.material ? h("span", { class: "sb-ecke unten-links", title: "Material fehlt", "aria-label": "Material fehlt" }, symbol("material")) : null,
    fehlt
      ? h("span", { class: "sb-ecke unten-rechts mk-fehlt", "aria-label": p.anwesenheit === "e" ? "fehlt entschuldigt" : "fehlt unentschuldigt" }, "x", h("small", {}, p.anwesenheit))
      : p.anwesenheit === "v"
        ? h("span", { class: "sb-ecke unten-rechts mk-spaet", "aria-label": `${p.minuten} Minuten verspätet` }, symbol("uhr"), String(p.minuten || ""))
        : null
  );
}

export const fehltKlasse = (p) => (p && (p.anwesenheit === "e" || p.anwesenheit === "u") ? "fehlt" : "");

// ---------- Das Pop-up am Platz ----------
/**
 * person: { id, anzeige }. Ein Tipp auf ++ … −− speichert sofort und schließt.
 * Erneuter Tipp auf das gewählte Symbol entfernt die Bewertung.
 */
export function bewertungsPopup(stunde, person, anker, danach) {
  const popup = oeffnePopup({ kicker: "", titel: person.anzeige, anker });
  popup.fenster.classList.add("bewertungs-popup");
  const akt = () => (eintragVon(tresor.daten(), stunde)?.eintraege || {})[person.id] || {};

  function zeichne() {
    const p = akt();
    const fehlt = p.anwesenheit === "e" || p.anwesenheit === "u";
    const leistung = h(
      "div",
      { class: "leistungs-knoepfe", role: "group", "aria-label": "Leistung" },
      LEISTUNGEN.map(([wert, text]) =>
        h(
          "button",
          {
            type: "button",
            class: "leistungs-knopf",
            "aria-pressed": String(p.leistung === wert),
            "aria-label": leistungBeschriftung(wert),
            onclick: async () => {
              const neu = p.leistung === wert ? null : wert;
              popup.schliessen();
              await aendern(stunde, (e) => personAendern(e, person.id, "leistung", neu), `${person.anzeige}: ${neu ? leistungText(neu) : "Bewertung entfernt"}`, danach);
            },
          },
          leistungZeichen(wert)
        )
      )
    );
    const anwesenheit = h(
      "div",
      { class: "anwesenheits-knoepfe", role: "group", "aria-label": "Anwesenheit" },
      [
        ["e", "x entschuldigt"],
        ["u", "x unentschuldigt"],
      ].map(([wert, text]) =>
        h(
          "button",
          {
            type: "button",
            class: "anwesenheits-knopf",
            "aria-pressed": String(p.anwesenheit === wert),
            onclick: async () => {
              const neu = p.anwesenheit === wert ? null : wert;
              popup.schliessen();
              const hinweis = neu && p.leistung ? " (Leistung entfernt)" : "";
              await aendern(stunde, (e) => personAendern(e, person.id, "anwesenheit", neu), `${person.anzeige}: ${neu ? `fehlt ${neu === "e" ? "entschuldigt" : "unentschuldigt"}${hinweis}` : "anwesend"}`, danach);
            },
          },
          text
        )
      ),
      h(
        "button",
        { type: "button", class: "anwesenheits-knopf", "aria-pressed": String(p.anwesenheit === "v"), onclick: () => minutenZeigen() },
        symbol("uhr"),
        p.anwesenheit === "v" ? `verspätet ${p.minuten} Min.` : "verspätet"
      )
    );
    const minuten = h("div", { class: "minuten-bereich" });
    function minutenZeigen() {
      const mehr = eingabe("number", "", { min: 1, max: 240, inputmode: "numeric", placeholder: "Min.", "aria-label": "Minuten" });
      const setzen = async (n) => {
        await aendern(stunde, (e) => personAendern(e, person.id, "anwesenheit", "v", n), `${person.anzeige}: ${n} Min. verspätet`, danach);
        zeichne(); // Pop-up bleibt offen, damit direkt eine Leistung gesetzt werden kann
      };
      ersetze(
        minuten,
        h(
          "div",
          { class: "chips chips-klein" },
          VERSPAETUNG_MINUTEN.map((n) => h("button", { type: "button", class: "chip", "aria-pressed": String(p.anwesenheit === "v" && p.minuten === n), onclick: () => setzen(n) }, String(n))),
          h("span", { class: "eingabe-mit-knopf" }, mehr, h("button", { type: "button", class: "chip", onclick: () => Number(mehr.value) > 0 && setzen(Math.round(Number(mehr.value))) }, "mehr"))
        ),
        p.anwesenheit === "v" ? textlink("Verspätung entfernen", async () => {
          await aendern(stunde, (e) => personAendern(e, person.id, "anwesenheit", null), `${person.anzeige}: pünktlich`, danach);
          zeichne();
        }, { pfeil: false, klasse: "textlink-leise" }) : null
      );
    }
    const material = h(
      "label",
      { class: "schalter-zeile material-zeile" },
      h("span", { class: "schalter-text" }, "Material fehlt", h("span", { class: "klein leise" }, "Arbeitsverhalten – zählt nie zur Leistung")),
      h("input", {
        type: "checkbox",
        role: "switch",
        checked: !!p.material,
        onchange: async (ev) => {
          await aendern(stunde, (e) => personAendern(e, person.id, "material", ev.target.checked), `${person.anzeige}: Material ${ev.target.checked ? "fehlt" : "da"}`, danach);
        },
      }),
      h("span", { class: "schalter", "aria-hidden": "true" })
    );
    ersetze(popup.koerper, fehlt ? h("p", { class: "klein leise" }, "Fehlt – keine Leistungsbewertung.") : leistung, anwesenheit, minuten, material);
  }
  zeichne();
  return popup;
}
