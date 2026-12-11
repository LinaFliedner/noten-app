// Gemeinsame Bausteine der Notenverwaltung: die eine Notenauswahl (Raster), Speichern mit Rückgängig.
import * as nm from "./notenmarke.js";
import { h, anhaengen, textlink } from "../kern/dom.js";
import { meldung, dauerMeldung, oeffnePopup } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";

// =====================================================================
// Die EINE Notenauswahl (Nachtrag „Noten mit Tendenz direkt auswählbar“):
// alle Noten als einzelne, gleich große Knöpfe – ein Tipp = fertige Note. Kein Zwischenschritt.
// Sek I: 1+ 1 1− … 5+ 5 5− und 6 · Sek II: 15 … 0 (4 × 4). Gespeicherte Werte wie bisher ("2−", 11).
// =====================================================================
const SEK1 = [1, 2, 3, 4, 5].map((n) => [`${n}+`, `${n}`, `${n}−`]).concat([["6"]]);
const SEK1_GANZ = [["1", "2", "3"], ["4", "5", "6"]];
const SEK2 = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => 15 - r * 4 - c));

/** Werte vergleichen ("2-" und "2−" gelten als gleich, Zahlen und Ziffern auch). */
const gleich = (a, b) => a !== null && a !== undefined && String(a).replace("-", "−") === String(b).replace("-", "−");

/**
 * Notenauswahl als Raster. beiWahl(wert) bei jedem Tipp (fertige Note).
 * Optionen: gesperrt · ganze (nur ganze Noten, z. B. Zeugnis) · extras { nachschreiben, nb, entfernen } (kleine Links darunter).
 */
export function notenAuswahl(sekII, wert, beiWahl, { gesperrt = false, ganze = false, extras = null } = {}) {
  const reihen = sekII ? SEK2 : ganze ? SEK1_GANZ : SEK1;
  const knopf = (w) =>
    h(
      "button",
      {
        type: "button",
        class: "noten-knopf" + (gleich(wert, w) ? " gewaehlt" : ""),
        "aria-pressed": String(gleich(wert, w)),
        "aria-label": sekII ? `${w} Punkte` : `Note ${w}`,
        disabled: gesperrt,
        onclick: () => beiWahl(w),
      },
      sekII ? h("span", { class: "noten-knopf-punkte" }, String(w)) : String(w).replace(/-/g, "−"),
      // Sek II: Note zu den Punkten klein grau (zentral aus noten.js; Einstellung „Note unter Sek-II-Punkten“)
      sekII && nm.einstellungen().sek2Note ? h("small", { class: "noten-knopf-note" }, nm.minus(nm.noteZuPunkten(w))) : null
    );
  const raster = h("div", { class: "noten-raster" + (sekII ? " punkte" : "") }, reihen.map((r) => h("div", { class: "noten-raster-reihe" }, r.map(knopf))));
  const zusatz =
    extras && !gesperrt
      ? h(
          "div",
          { class: "noten-extras" },
          // Nachtrag 11.12.: Abgabestatus statt Note (Korrektur)
          extras.mitgeschrieben ? h("button", { type: "button", class: "chip chip-klein" + (extras.status === "mitgeschrieben" ? " gewaehlt" : ""), "aria-pressed": String(extras.status === "mitgeschrieben"), onclick: extras.mitgeschrieben }, "mitgeschrieben") : null,
          extras.fehlt ? h("button", { type: "button", class: "chip chip-klein" + (extras.status === "fehlt" ? " gewaehlt" : ""), "aria-pressed": String(extras.status === "fehlt"), onclick: extras.fehlt }, "fehlt") : null,
          extras.nachschreiben ? textlink("nachschreiben", extras.nachschreiben, { pfeil: false, klasse: "textlink-leise" }) : null,
          extras.nb ? textlink("NB", extras.nb, { pfeil: false, klasse: "textlink-leise" }) : null,
          extras.entfernen && wert !== null && wert !== undefined && wert !== "" ? textlink("Note entfernen", extras.entfernen, { pfeil: false, klasse: "textlink-warnung" }) : null
        )
      : null;
  return h("div", { class: "noten-auswahl" }, raster, zusatz);
}

/**
 * Pop-up mit der Notenauswahl. Schließt sich NUR nach einer Wahl (Note, nachschreiben, NB, entfernen),
 * über × oder beim Tippen daneben. beiWahl(wert) bekommt die fertige Note.
 */
export function notenWahlPopup({ kicker = "", titel = "", anker = null, sekII, wert, beiWahl, extras = null, ganze = false, oben = null }) {
  const popup = oeffnePopup({ kicker, titel, anker });
  const zu = (fn) => () => (popup.schliessen(), fn());
  const x = extras ? Object.fromEntries(Object.entries(extras).filter(([, f]) => f).map(([k2, f]) => [k2, zu(f)])) : null;
  anhaengen(popup.koerper, oben, notenAuswahl(sekII, wert, (w) => (popup.schliessen(), beiWahl(w)), { extras: x, ganze }));
  popup.fenster.classList.add("noten-popup");
  return popup;
}

/** Kompakter Knopf (z. B. in Listen): zeigt die Note und öffnet die Notenauswahl im Pop-up. */
export function notenKnopf(sekII, wert, { titel, kicker = "", beiWahl, extras = null, gesperrt = false }) {
  const leer = wert === null || wert === undefined || wert === "";
  const el = h(
    "button",
    { type: "button", class: "noten-knopf noten-knopf-klein" + (leer ? " leer" : ""), disabled: gesperrt, "aria-label": `${titel}: ${leer ? "noch keine Note" : sekII ? `${wert} Punkte` : `Note ${wert}`} – Note wählen` },
    leer ? "–" : String(wert)
  );
  el.addEventListener("click", () => notenWahlPopup({ kicker, titel, anker: el, sekII, wert, beiWahl, extras }));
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
