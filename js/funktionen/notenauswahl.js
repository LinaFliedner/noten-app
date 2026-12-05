// Gemeinsame Bausteine der Notenverwaltung: Notenauswahl (Chips), Speichern mit Rückgängig.
import { h, ersetze } from "../kern/dom.js";
import { meldung, dauerMeldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";

/**
 * Notenauswahl: Sek I Chips 1–6 und daneben + / − (erst Note, dann optional Tendenz; erneutes Tippen entfernt),
 * Sek II Chips 0–15 in zwei Reihen. beiWahl(neuerWert | null).
 */
export function notenAuswahl(sekII, wert, beiWahl, { gesperrt = false, kompakt = false } = {}) {
  const el = h("span", { class: "noten-auswahl" + (kompakt ? " kompakt" : "") + (sekII ? " punkte" : "") });
  const chip = (text, gedrueckt, aktion, label = text) => h("button", { type: "button", class: "chip noten-chip", "aria-pressed": String(gedrueckt), "aria-label": label, disabled: gesperrt, onclick: aktion }, text);
  if (sekII) {
    const reihe = (von, bis) => h("span", { class: "noten-reihe" }, Array.from({ length: bis - von + 1 }, (_, i) => von + i).map((p) => chip(String(p), wert === p, () => beiWahl(wert === p ? null : p), `${p} Punkte`)));
    ersetze(el, reihe(0, 7), reihe(8, 15));
    return el;
  }
  const s = wert === null || wert === undefined ? "" : String(wert);
  const basis = s.charAt(0);
  const tendenz = s.slice(1);
  ersetze(
    el,
    h("span", { class: "noten-reihe" }, ["1", "2", "3", "4", "5", "6"].map((n) => chip(n, basis === n, () => beiWahl(s === n ? null : n), `Note ${n}`))),
    h(
      "span",
      { class: "noten-reihe tendenz" },
      // Tendenz nur zu 1–5 (die 6 hat keine Tendenz); erneutes Tippen nimmt sie zurück
      chip("+", tendenz === "+", () => (basis && basis !== "6" ? beiWahl(tendenz === "+" ? basis : basis + "+") : null), "Tendenz plus"),
      chip("−", tendenz === "−", () => (basis && basis !== "6" ? beiWahl(tendenz === "−" ? basis : basis + "−") : null), "Tendenz minus")
    )
  );
  return el;
}

// ---------- Speichern mit Rückgängig (für Notenänderungen) ----------
let leiste = null;
tresor.beiSperre(() => leiste && leiste.remove());

/** fn verändert den Datenbestand (in tresor.aendern). Danach kurz „Rückgängig“. */
export async function notenAendern(fn, text, danach = () => {}) {
  const vorher = tresor.daten();
  try {
    const ok = await tresor.aendern(fn);
    if (!ok) return false;
    zeigeRueckgaengig(text, vorher, danach);
    danach();
    return true;
  } catch (fehler) {
    protokolliere("Noten speichern", fehler);
    meldung(fehler && fehler.code === "ARCHIVIERT" ? "Archiviert – nur lesen." : "Das hat nicht geklappt. Bitte noch einmal tippen.", { fehler: true });
    return false;
  }
}

function zeigeRueckgaengig(text, vorher, danach) {
  if (leiste) leiste.remove();
  const el = dauerMeldung(
    [
      h("span", {}, text),
      h(
        "button",
        {
          type: "button",
          class: "textlink",
          onclick: async () => {
            el.remove();
            // Nur Noten-Teile zurücksetzen (Leistungen, Überschreibungen, Zeugnis) – alles andere bleibt
            await tresor.aendern((d) => {
              d.leistungen = structuredClone(vorher.leistungen || []);
              d.ueberschreibungen = structuredClone(vorher.ueberschreibungen || {});
              d.zeugnis = structuredClone(vorher.zeugnis || {});
            });
            meldung(`Rückgängig: ${text}`);
            danach();
          },
        },
        "Rückgängig"
      ),
    ],
    "rueckgaengig-leiste"
  );
  leiste = el;
  setTimeout(() => el.remove(), 5000);
}
