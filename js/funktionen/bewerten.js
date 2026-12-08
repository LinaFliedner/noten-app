// Bewerten: das Pop-up am Platz, Markierungen, sofortiges Speichern mit Rückgängig.
// Genutzt von Schnellbewertung (Sitzplan und Liste) und Verlauf.
import { h, anhaengen, ersetze, textlink, eingabe } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { leistungZeichen, leistungBeschriftung, fehltZeichen } from "./leistungsanzeige.js";
import { LEISTUNGEN, eintragVon, neuerEintrag, aufraeumen, leistungText, fehlt } from "../speicher/bewertung.js";
import { beobachtungenAbschnitt, beobachtetZeichen } from "./beobachten.js";
import * as stempel from "../speicher/stempel.js";

// ---------- Speichern mit Rückgängig ----------
const verlauf = [];
let rueckgaengigLeiste = null;
tresor.beiSperre(() => {
  verlauf.length = 0;
  if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
});

const nurLesen = (stunde) => {
  const z = tresor.daten();
  const sj = m.schuljahr(z, stunde.schuljahr);
  const k = stunde.kurs ? m.kurs(z, stunde.kurs) : null;
  return !sj || !!sj.archiviert || !!(k && k.archiviert);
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
/** Kleine Markierungen für Liste und Verlauf: graues X für „fehlt“ oder Smiley, dazu „Material fehlt“. */
export function markierung(p) {
  if (!p) return null;
  const teile = [];
  if (fehlt(p)) teile.push(fehltZeichen());
  else if (p.leistung) teile.push(h("span", { class: "mk-leistung" }, leistungZeichen(p.leistung)));
  if (p.material) teile.push(h("span", { class: "mk-material", title: "Material fehlt", "aria-label": "Material fehlt" }, symbol("material")));
  return teile.length ? h("span", { class: "markierung" }, teile) : null;
}

/**
 * Inhalt eines Sitzplatzes in der Schnellbewertung (unter dem Namen): ein fester Bereich für den Smiley
 * (ohne Bewertung ein dezenter Platzhalter, bei „fehlt“ ein graues X – nichts springt)
 * und unten links klein „Material fehlt“.
 */
export function platzMarkierung(p = {}, { beobachtet = false } = {}) {
  return h(
    "span",
    { class: "sb-platz" },
    h("span", { class: "sb-smiley-feld" }, fehlt(p) ? fehltZeichen() : p.leistung ? leistungZeichen(p.leistung) : h("span", { class: "sb-smiley-platzhalter", "aria-hidden": "true" })),
    p.material ? h("span", { class: "sb-ecke unten-links", title: "Material fehlt", "aria-label": "Material fehlt" }, symbol("material")) : null,
    // Beobachtung in dieser Stunde: neutraler Stift unten rechts (kein Hinweis auf Stärke/Entwicklungsbereich)
    beobachtet ? h("span", { class: "sb-ecke unten-rechts" }, beobachtetZeichen()) : null
  );
}

export const fehltKlasse = (p) => (fehlt(p) ? "fehlt" : "");

// ---------- Das Pop-up am Platz ----------
/**
 * person: { id, anzeige }. Ein Tipp auf einen Smiley speichert sofort und schließt.
 * Erneuter Tipp auf den gewählten Smiley entfernt die Bewertung. „fehlt“ entfernt eine Leistung.
 */
export function bewertungsPopup(stunde, person, anker, danach) {
  const popup = oeffnePopup({ kicker: "", titel: person.anzeige, anker });
  popup.fenster.classList.add("bewertungs-popup");
  const akt = () => (eintragVon(tresor.daten(), stunde)?.eintraege || {})[person.id] || {};

  function zeichne() {
    const p = akt();
    const leistung = h(
      "div",
      { class: "leistungs-knoepfe", role: "group", "aria-label": "Leistung" },
      LEISTUNGEN.map(([wert]) =>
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
              // dieselbe Logik wie die Stempelleiste
              await aendern(stunde, (e) => stempel.tippen(e, person.id, { art: "leistung", wert }), `${person.anzeige}: ${neu ? leistungText(neu) : "Bewertung entfernt"}`, danach);
            },
          },
          leistungZeichen(wert)
        )
      )
    );
    const fehltKnopf = h(
      "button",
      {
        type: "button",
        class: "anwesenheits-knopf",
        "aria-pressed": String(fehlt(p)),
        onclick: async () => {
          const neu = !fehlt(p);
          popup.schliessen();
          await aendern(stunde, (e) => stempel.setzen(e, person.id, { art: "fehlt" }, neu), `${person.anzeige}: ${neu ? `fehlt${p.leistung ? " (Bewertung entfernt)" : ""}` : "anwesend"}`, danach);
        },
      },
      symbol("schliessen"),
      fehlt(p) ? "fehlt – zurücknehmen" : "fehlt"
    );
    const material = h(
      "label",
      { class: "schalter-zeile material-zeile" },
      h("span", { class: "schalter-text" }, "Material fehlt", h("span", { class: "klein leise" }, "Arbeitsverhalten – zählt nie zur Leistung")),
      h("input", {
        type: "checkbox",
        role: "switch",
        checked: !!p.material,
        onchange: async (ev) => {
          await aendern(stunde, (e) => stempel.setzen(e, person.id, { art: "material" }, ev.target.checked), `${person.anzeige}: Material ${ev.target.checked ? "fehlt" : "da"}`, danach);
        },
      }),
      h("span", { class: "schalter", "aria-hidden": "true" })
    );
    ersetze(
      popup.koerper,
      fehlt(p) ? h("p", { class: "klein leise" }, "Fehlt – keine Leistungsbewertung.") : leistung,
      h("div", { class: "anwesenheits-knoepfe" }, fehltKnopf),
      material,
      // Beobachtungen: eigenes Fach, keine Leistung („fehlt“ schließt sie nicht aus)
      beobachtungenAbschnitt(stunde, person, danach, { schliessen: () => popup.schliessen(), lesen: nurLesen(stunde) })
    );
  }
  zeichne();
  return popup;
}

/**
 * Menüeinträge „ausgefallen / doch stattgefunden“ für eine Stunde (Woche, Heute, „Wie lief's heute?“, Schnellbewertung).
 * Ausfall aus Teacher Workspace ist nur voreingestellt: „Doch stattgefunden“ merkt sich die App an der Stunde
 * (stattgefunden: true) – spätere Übernahmen überschreiben das nie. Nichts wird gelöscht.
 */
export function ausfallAktionen(s, name, danach = () => {}) {
  const e = eintragVon(tresor.daten(), s);
  if (s.ausfallTw)
    return [{ text: "Doch stattgefunden", symbolName: "haken", aktion: () => aendern(s, (x) => ((x.stattgefunden = true), (x.ausgefallen = false), x), `${name}: doch stattgefunden`, danach) }];
  if (e && e.ausgefallen) return [{ text: "Doch stattgefunden", symbolName: "haken", aktion: () => aendern(s, (x) => ((x.ausgefallen = false), x), `${name}: doch stattgefunden`, danach) }];
  const liste = [{ text: "Stunde ist ausgefallen", symbolName: "schliessen", aktion: () => aendern(s, (x) => ((x.ausgefallen = true), (x.stattgefunden = false), x), `${name}: ausgefallen`, danach) }];
  if (s.ausfallTwRoh && e && e.stattgefunden)
    liste.push({ text: `Doch ausgefallen (Teacher Workspace${s.ausfallTwRoh.grund ? `: ${s.ausfallTwRoh.grund}` : ""})`, symbolName: "verbindung", aktion: () => aendern(s, (x) => ((x.stattgefunden = false), x), `${name}: wie in Teacher Workspace`, danach) });
  return liste;
}
