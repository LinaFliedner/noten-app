// Bepunktungstabelle für Word kopieren (Auftrag 16, Teil F).
// 16 gleich breite Spalten über die ganze Breite, drei Zeilen (Noten · Notenpunkte grau · Punktbereiche).
// In die Zwischenablage kommen zwei Formate: text/html (Inline-Stile, wie Word sie versteht) und text/plain (Tabulatoren).
// Keine Schülerdaten. Farben kommen aus dem Farbblock der Stil-Datei (--druck-schwarz, --word-grau, --word-weiss).
import { h } from "../kern/dom.js";
import { meldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";

export const WORD_STANDARD = { schrift: "Calibri", groesse: 10, groesseBereich: 9, punkteZeile: true };
export const wordEinstellungen = (z) => ({ ...WORD_STANDARD, ...((z && z.einstellungen && z.einstellungen.wordTabelle) || {}) });

const farbe = (name, ersatz) => (getComputedStyle(document.documentElement).getPropertyValue(name) || "").trim() || ersatz;
const schutz = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** HTML der Tabelle (Word-taugliche Angaben: border-collapse, Breiten in Prozent, Rahmen 0,5 pt). */
export function wordHtml(zeilen, e, farben) {
  const schrift = `font-family:'${schutz(e.schrift).replace(/'/g, "")}',sans-serif`;
  const rahmen = `border:0.5pt solid ${farben.schwarz}`;
  const zelle = (text, { fett = false, grau = false, groesse = e.groesse } = {}) =>
    `<td width="6.25%" style="width:6.25%;${rahmen};padding:1pt 2pt;text-align:center;vertical-align:middle;${schrift};font-size:${groesse}pt;${fett ? "font-weight:bold;" : ""}background:${grau ? farben.grau : farben.weiss};mso-pattern:auto">${schutz(text)}</td>`;
  const reihe = (werte, opt) => `<tr>${werte.map((w) => zelle(w, opt)).join("")}</tr>`;
  return (
    `<table width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;table-layout:fixed;${rahmen}">` +
    reihe(zeilen.noten, { fett: true }) +
    (e.punkteZeile ? reihe(zeilen.punkte, { fett: true, grau: true }) : "") +
    reihe(zeilen.bereiche, { groesse: e.groesseBereich }) +
    `</table>`
  );
}

/** Ersatz als Text: Tabulator-getrennt, eine Zeile pro Tabellenzeile. */
export function wordText(zeilen, e) {
  return [zeilen.noten, e.punkteZeile ? zeilen.punkte : null, zeilen.bereiche].filter(Boolean).map((r) => r.join("\t")).join("\n");
}

/**
 * Kopiert die Tabelle. MUSS direkt im Tipp-Ereignis aufgerufen werden (sonst blockiert Safari).
 * Weg 1: navigator.clipboard.write mit ClipboardItem (HTML + Text). Weg 2: unsichtbare Tabelle auswählen und kopieren.
 */
export function wordTabelleKopieren(zeilen, e) {
  const farben = { schwarz: farbe("--druck-schwarz", "black"), grau: farbe("--word-grau", "silver"), weiss: farbe("--word-weiss", "white") };
  const html = wordHtml(zeilen, e, farben);
  const text = wordText(zeilen, e);
  const fertig = () => meldung("Tabelle kopiert – in Word einfügen");
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      const eintrag = new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) });
      navigator.clipboard.write([eintrag]).then(fertig, () => ersatzKopieren(html) && fertig());
      return;
    }
  } catch (f) {
    protokolliere("Tabelle kopieren", f);
  }
  if (ersatzKopieren(html)) fertig();
  else meldung("Kopieren hat nicht geklappt.", { fehler: true });
}

function ersatzKopieren(html) {
  const bereich = h("div", { class: "kopier-ablage", "aria-hidden": "true", contenteditable: "true" });
  bereich.innerHTML = html;
  document.body.append(bereich);
  const auswahl = window.getSelection();
  const r = document.createRange();
  r.selectNodeContents(bereich);
  auswahl.removeAllRanges();
  auswahl.addRange(r);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  auswahl.removeAllRanges();
  bereich.remove();
  return ok;
}
