// Bewerten: das Pop-up am Platz, Markierungen, sofortiges Speichern mit Rückgängig.
// Genutzt von Schnellbewertung (Sitzplan und Liste) und Verlauf.
import { h, anhaengen, ersetze, textlink, eingabe } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { leistungZeichen, leistungBeschriftung, fehltZeichen } from "./leistungsanzeige.js";
import { LEISTUNGEN, eintragVon, neuerEintrag, aufraeumen, leistungText, fehlt, verspaetet } from "../speicher/bewertung.js";
import { beobachtungenAbschnitt, beobachtetZeichen } from "./beobachten.js";
import * as stempel from "../speicher/stempel.js";

// ---------- Speichern mit Rückgängig ----------
const verlauf = [];
let rueckgaengigLeiste = null;
tresor.beiSperre(() => {
  verlauf.length = 0;
  if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
  puffer = null;
});

// ---------- Modus „nur mit Speichern“ (Nachtrag 09.12.): Arbeitskopie einer Stunde ----------
// Alle Änderungen (Smileys, fehlt, Material, Bemerkungen, TPU) gehen in die Arbeitskopie. Erst „Speichern“
// schreibt sie in die Daten. Die Arbeitskopie liegt verschlüsselt als Gerätewert „sb-puffer“ (nicht in der
// Sicherung), damit beim Schließen der App nichts verloren geht – sie zählt aber erst nach „Speichern“.
const PUFFER = "sb-puffer";
let puffer = null; // { stunde, eintrag, basis (JSON des gespeicherten Stands) }
let pufferTakt = null;
export const speicherModus = () => ((tresor.daten().einstellungen || {}).schnellbewertungSpeichern === "klick" ? "klick" : "auto");
const gleicheStunde = (a, b) => !!a && !!b && a.kennung === b.kennung && a.schuljahr === b.schuljahr;
export const pufferAktiv = (stunde) => !!puffer && gleicheStunde(puffer.stunde, stunde);
const kopie = (e) => (e ? structuredClone(e) : null);

/** Arbeitskopie für diese Stunde beginnen (oder einen gesicherten Entwurf dieser Stunde fortsetzen). */
export async function pufferStarten(stunde) {
  if (pufferAktiv(stunde)) return;
  const basis = eintragVon(tresor.daten(), stunde);
  puffer = { stunde, eintrag: kopie(basis), basis: JSON.stringify(basis || null) };
  try {
    const alt = await tresor.geraetWertLesen(PUFFER);
    if (alt && alt.schuljahr === stunde.schuljahr && alt.kennung === stunde.kennung && puffer && gleicheStunde(puffer.stunde, stunde)) puffer.eintrag = alt.eintrag;
  } catch {
    /* kein Entwurf */
  }
}
export function pufferBeenden() {
  puffer = null;
}
/** Der Stand, den die Schnellbewertung zeigt: Arbeitskopie oder gespeicherter Eintrag. */
export function aktuellerEintrag(stunde) {
  return pufferAktiv(stunde) ? puffer.eintrag : eintragVon(tresor.daten(), stunde);
}
export const ungespeichert = (stunde) => pufferAktiv(stunde) && JSON.stringify(puffer.eintrag || null) !== puffer.basis;
function pufferSichern() {
  clearTimeout(pufferTakt);
  const p = puffer;
  pufferTakt = setTimeout(() => {
    if (!tresor.istEntsperrt()) return;
    const wert = p && JSON.stringify(p.eintrag || null) !== p.basis ? { schuljahr: p.stunde.schuljahr, kennung: p.stunde.kennung, eintrag: p.eintrag } : null;
    tresor.geraetWertSchreiben(PUFFER, wert).catch((f) => protokolliere("Entwurf Schnellbewertung", f));
  }, 300);
}
/** Arbeitskopie speichern (fn kann zusätzlich etwas setzen, z. B. „abgeschlossen“). */
export async function pufferSpeichern(stunde, fn = (e) => e) {
  if (!pufferAktiv(stunde)) return false;
  if (nurLesen(stunde)) return meldung("Archiviert – nur lesen."), false;
  try {
    const neu = aufraeumen(fn(kopie(puffer.eintrag) || neuerEintrag(stunde)));
    await tresor.unterrichtAendern(stunde.schuljahr, stunde.kennung, () => neu);
    puffer.eintrag = kopie(eintragVon(tresor.daten(), stunde));
    puffer.basis = JSON.stringify(puffer.eintrag || null);
    verlauf.length = 0;
    pufferSichern();
    return true;
  } catch (fehler) {
    protokolliere("Speichern", fehler);
    meldung("Das hat nicht geklappt. Deine Eingaben sind noch da.", { fehler: true });
    return false;
  }
}
/** Arbeitskopie auf den gespeicherten Stand zurücksetzen. */
export function pufferVerwerfen(stunde) {
  if (!pufferAktiv(stunde)) return;
  puffer.eintrag = kopie(eintragVon(tresor.daten(), stunde));
  puffer.basis = JSON.stringify(puffer.eintrag || null);
  verlauf.length = 0;
  pufferSichern();
}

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
export async function aendern(stunde, fn, text, danach = () => {}, { dauer = 5000 } = {}) {
  if (nurLesen(stunde)) {
    meldung("Archiviert – nur lesen.");
    return false;
  }
  if (pufferAktiv(stunde)) {
    // Modus „nur mit Speichern“: nur die Arbeitskopie ändern
    const vorher = kopie(puffer.eintrag);
    puffer.eintrag = aufraeumen(fn(kopie(puffer.eintrag) || neuerEintrag(stunde)));
    verlauf.push({ stunde, vorher, text, puffer: true });
    if (verlauf.length > 50) verlauf.shift();
    pufferSichern();
    zeigeRueckgaengig(text, danach, dauer);
    danach();
    return true;
  }
  const vorher = eintragVon(tresor.daten(), stunde);
  try {
    const ok = await tresor.unterrichtAendern(stunde.schuljahr, stunde.kennung, (e) => aufraeumen(fn(e || neuerEintrag(stunde))));
    if (!ok) return false;
    verlauf.push({ stunde, vorher, text });
    if (verlauf.length > 50) verlauf.shift();
    zeigeRueckgaengig(text, danach, dauer);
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
  if (letzte.puffer) {
    if (pufferAktiv(letzte.stunde)) puffer.eintrag = letzte.vorher;
    pufferSichern();
    if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
    meldung(`Rückgängig: ${letzte.text}`);
    return danach();
  }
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

function zeigeRueckgaengig(text, danach, dauer = 5000) {
  if (rueckgaengigLeiste) rueckgaengigLeiste.remove();
  const leiste = dauerMeldung([h("span", {}, text), h("button", { type: "button", class: "textlink", onclick: () => rueckgaengig(danach) }, "Rückgängig")], "rueckgaengig-leiste");
  rueckgaengigLeiste = leiste;
  setTimeout(() => leiste.remove(), dauer);
}

// ---------- Markierungen auf Platz / Zeile ----------
/** Kleine Markierungen für Liste und Verlauf: graues X für „fehlt“ oder Smiley, dazu „Material fehlt“. */
export function markierung(p) {
  if (!p) return null;
  const teile = [];
  if (fehlt(p)) teile.push(fehltZeichen());
  else if (p.leistung) teile.push(h("span", { class: "mk-leistung" }, leistungZeichen(p.leistung)));
  if (p.material) teile.push(h("span", { class: "mk-material", title: "Material fehlt", "aria-label": "Material fehlt" }, symbol("material")));
  if (verspaetet(p)) teile.push(verspaetungZeichen());
  return teile.length ? h("span", { class: "markierung" }, teile) : null;
}

/**
 * Inhalt eines Sitzplatzes in der Schnellbewertung (unter dem Namen): ein fester Bereich für den Smiley
 * (ohne Bewertung ein dezenter Platzhalter, bei „fehlt“ ein graues X – nichts springt)
 * und unten links klein „Material fehlt“.
 */
export function platzMarkierung(p = {}, { beobachtet = false, tpu = null } = {}) {
  return h(
    "span",
    { class: "sb-platz" },
    // TPU-Kürzel (nur wenn sichtbar geschaltet): klein, dunkelgrau, oben rechts
    tpu ? tpuKuerzel(tpu, "sb-ecke oben-rechts") : null,
    // Nachtrag 15.12.: Verspätung – kleines „V“ oben links (dunkelgrau, feiner Rahmen, keine Warnfarbe)
    verspaetet(p) ? h("span", { class: "sb-ecke oben-links" }, verspaetungZeichen()) : null,
    h("span", { class: "sb-smiley-feld" }, fehlt(p) ? fehltZeichen() : p.leistung ? leistungZeichen(p.leistung) : null),
    p.material ? h("span", { class: "sb-ecke unten-links", title: "Material fehlt", "aria-label": "Material fehlt" }, symbol("material")) : null,
    // Beobachtung in dieser Stunde: neutraler Stift unten rechts (kein Hinweis auf Stärke/Entwicklungsbereich)
    beobachtet ? h("span", { class: "sb-ecke unten-rechts" }, beobachtetZeichen()) : null
  );
}

export const fehltKlasse = (p) => (fehlt(p) ? "fehlt" : "");
/** „V“ für Verspätung (Nachtrag 15.12.) – wie das TPU-Kürzel: schlicht, dunkelgrau, feiner Rahmen. */
export const verspaetungZeichen = () => h("span", { class: "v-kuerzel", title: "Verspätung", "aria-label": "verspätet" }, "V");

/** Kürzel „T“ / „TP“ / „TPU“ – schlicht, dunkelgrau, feiner Rahmen (keine Warnfarbe). */
export const tpuKuerzel = (stufe, klasse = "") => h("span", { class: `tpu-kuerzel ${klasse}`.trim(), title: `Verwarnung: ${stufe}`, "aria-label": `Verwarnung ${stufe}` }, stufe);

// ---------- Das Pop-up am Platz ----------
/**
 * person: { id, anzeige }. Ein Tipp auf einen Smiley speichert sofort und schließt.
 * Erneuter Tipp auf den gewählten Smiley entfernt die Bewertung. „fehlt“ entfernt eine Leistung.
 */
export function bewertungsPopup(stunde, person, anker, danach) {
  const popup = oeffnePopup({ kicker: "", titel: person.anzeige, anker });
  popup.fenster.classList.add("bewertungs-popup");
  const akt = () => (aktuellerEintrag(stunde)?.eintraege || {})[person.id] || {};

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
  const e = aktuellerEintrag(s);
  if (s.ausfallTw)
    return [{ text: "Doch stattgefunden", symbolName: "haken", aktion: () => aendern(s, (x) => ((x.stattgefunden = true), (x.ausgefallen = false), x), `${name}: doch stattgefunden`, danach) }];
  if (e && e.ausgefallen) return [{ text: "Doch stattgefunden", symbolName: "haken", aktion: () => aendern(s, (x) => ((x.ausgefallen = false), x), `${name}: doch stattgefunden`, danach) }];
  const liste = [{ text: "Stunde ist ausgefallen", symbolName: "schliessen", aktion: () => aendern(s, (x) => ((x.ausgefallen = true), (x.stattgefunden = false), x), `${name}: ausgefallen`, danach) }];
  if (s.ausfallTwRoh && e && e.stattgefunden)
    liste.push({ text: `Doch ausgefallen (Teacher Workspace${s.ausfallTwRoh.grund ? `: ${s.ausfallTwRoh.grund}` : ""})`, symbolName: "verbindung", aktion: () => aendern(s, (x) => ((x.stattgefunden = false), x), `${name}: wie in Teacher Workspace`, danach) });
  return liste;
}
