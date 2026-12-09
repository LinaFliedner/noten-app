// Schnellbewertung als großes Pop-up über der aktuellen Seite (Nachtrag 09.12.).
// Alle Wege zur Schnellbewertung (Seitenleiste, Blitze, Woche, Heute, „Wie lief's heute?“) setzen wie bisher eine
// Adresse „#/schnellbewertung/…“. Der Hauptrahmen fängt sie ab: Die Seite darunter bleibt (Adresse wird
// zurückgesetzt), die Schnellbewertung erscheint hier. Schließen: ×, Tipp daneben, Escape, nach unten wischen.
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { obersterPopup } from "../kern/popup.js";
import { neuZeichnenAnOrt, sbZustand } from "../kern/seite.js";
import * as tresor from "../speicher/tresor.js";

let fenster = null; // { hintergrund, inhalt, adresse, vorSchliessen, titelVorher }
let zeigeFn = null; // zeigeSchnellbewertung (wird vom Hauptrahmen gesetzt – vermeidet Ring-Importe)
const beiAenderung = new Set();

export function sbAnmelden(zeige) {
  zeigeFn = zeige;
}
export const sbOffen = () => !!fenster;
export const sbAdresse = () => (fenster ? fenster.adresse : null);
/** Wird gerufen, wenn sich Öffnen/Schließen/Stunde ändert (z. B. „Weiterarbeiten“ merkt sich das Pop-up). */
export const sbBeobachten = (fn) => beiAenderung.add(fn);
const melden = () => {
  sbZustand.adresse = sbAdresse();
  for (const f of beiAenderung) f();
};

/** Öffnet (oder aktualisiert) das Pop-up mit der Adresse „#/schnellbewertung/…“. */
export function sbOeffnen(adresse) {
  if (!zeigeFn) return;
  if (!fenster) bauen();
  fenster.adresse = adresse;
  fenster.vorSchliessen = null;
  zeichnen();
  melden();
}

function params() {
  return String(fenster.adresse).replace(/^#\/?schnellbewertung\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
}

function zeichnen() {
  const scroll = fenster.inhalt.scrollTop;
  const gleich = fenster.gezeichnet === fenster.adresse;
  fenster.inhalt.replaceChildren();
  fenster.gezeichnet = fenster.adresse;
  zeigeFn(fenster.inhalt, {
    params: params(),
    imFenster: true,
    neuZeichnen: () => fenster && zeichnen(),
    schliessen: () => sbSchliessen(),
    adresseSetzen: (adr) => {
      if (!fenster) return;
      fenster.adresse = adr;
      fenster.gezeichnet = adr;
      melden();
    },
    vorSchliessen: (fn) => fenster && (fenster.vorSchliessen = fn),
  });
  if (gleich) fenster.inhalt.scrollTop = scroll;
}

function bauen() {
  const inhalt = h("div", { class: "sb-fenster-inhalt" });
  const zu = h("button", { type: "button", class: "symbolknopf sb-fenster-zu", "aria-label": "Schnellbewertung schließen", onclick: () => sbSchliessen() }, symbol("schliessen"));
  const karte = h("div", { class: "sb-fenster", role: "dialog", "aria-modal": "true", "aria-label": "Schnellbewertung" }, zu, inhalt);
  const hintergrund = h("div", { class: "sb-fenster-hintergrund" }, karte);
  hintergrund.addEventListener("click", (ev) => ev.target === hintergrund && sbSchliessen());
  // Nach unten wischen (oben im Fenster beginnen, nur wenn ganz nach oben gescrollt)
  let start = null;
  karte.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType !== "touch" || inhalt.scrollTop > 0) return (start = null);
    const oben = karte.getBoundingClientRect().top;
    start = ev.clientY - oben < 90 ? { y: ev.clientY } : null;
  });
  karte.addEventListener("pointermove", (ev) => {
    if (!start) return;
    const dy = Math.max(0, ev.clientY - start.y);
    karte.style.transform = dy ? `translateY(${dy}px)` : "";
  });
  const ende = (ev) => {
    if (!start) return;
    const dy = ev.clientY - start.y;
    start = null;
    karte.style.transform = "";
    if (dy > 110) sbSchliessen();
  };
  karte.addEventListener("pointerup", ende);
  karte.addEventListener("pointercancel", () => ((start = null), (karte.style.transform = "")));
  document.body.append(hintergrund);
  document.documentElement.classList.add("sb-fenster-offen");
  fenster = { hintergrund, inhalt, adresse: null, vorSchliessen: null, titelVorher: document.title, gezeichnet: null };
}

/** Schließen. Gibt es ungespeicherte Änderungen (Modus „nur mit Speichern“), fragt vorSchliessen zuerst nach. */
export async function sbSchliessen({ ohneFrage = false } = {}) {
  if (!fenster) return;
  if (!ohneFrage && fenster.vorSchliessen) {
    const ok = await fenster.vorSchliessen();
    if (!ok) return;
  }
  const f = fenster;
  fenster = null;
  f.hintergrund.remove();
  document.documentElement.classList.remove("sb-fenster-offen");
  document.title = f.titelVorher;
  melden();
  neuZeichnenAnOrt(); // Seite darunter aktualisieren (z. B. Stand in Woche und Heute)
}

// Escape schließt das Pop-up, wenn kein anderes (kleineres) Pop-up darüber offen ist
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !ev.defaultPrevented && fenster && !obersterPopup()) {
    ev.preventDefault();
    sbSchliessen();
  }
});

// Sperre: Pop-up ohne Rückfrage schließen (ungespeicherte Eingaben liegen als Entwurf auf dem Gerät)
tresor.beiSperre(() => {
  if (!fenster) return;
  const f = fenster;
  fenster = null;
  sbZustand.adresse = null;
  f.hintergrund.remove();
  document.documentElement.classList.remove("sb-fenster-offen");
});
