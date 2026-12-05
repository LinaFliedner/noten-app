// Automatische Sperre nach Nichtbenutzung oder Zeit im Hintergrund.
// Beim Wechsel in den Hintergrund wird sofort alles verdeckt (App-Umschalter zeigt keine Daten).
import * as tresor from "../speicher/tresor.js";

export const AUTO_SPERRE_STUFEN = [1, 5, 15, 30];
const STANDARD_MINUTEN = 5;

let letzteAktivitaet = Date.now();
let imHintergrundSeit = null;

function minuten() {
  try {
    return tresor.daten().einstellungen.autoSperreMinuten || STANDARD_MINUTEN;
  } catch {
    return STANDARD_MINUTEN;
  }
}

const abgelaufen = (seit) => Date.now() - seit > minuten() * 60000;

export function starteAutosperre() {
  const aktiv = () => (letzteAktivitaet = Date.now());
  for (const art of ["pointerdown", "keydown", "wheel", "touchstart", "scroll"]) {
    window.addEventListener(art, aktiv, { passive: true, capture: true });
  }

  setInterval(() => {
    if (tresor.istEntsperrt() && document.visibilityState === "visible" && abgelaufen(letzteAktivitaet)) tresor.sperren();
  }, 10000);

  const verdecken = () => {
    document.body.classList.add("verdeckt");
    if (imHintergrundSeit === null) imHintergrundSeit = Date.now();
  };
  const aufdecken = () => {
    if (imHintergrundSeit !== null && tresor.istEntsperrt() && abgelaufen(imHintergrundSeit)) tresor.sperren();
    imHintergrundSeit = null;
    letzteAktivitaet = Date.now();
    document.body.classList.remove("verdeckt");
  };

  document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? verdecken() : aufdecken()));
  window.addEventListener("pagehide", verdecken);
  window.addEventListener("pageshow", () => document.visibilityState === "visible" && aufdecken());
}
