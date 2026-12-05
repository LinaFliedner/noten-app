// Offline-Helfer anmelden und dezent auf neue Versionen hinweisen.
// Die App lädt NIE von selbst neu – erst, wenn „jetzt aktualisieren“ getippt wird.
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { dauerMeldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";

let angefordert = false;
let hinweisElement = null;

function zeigeHinweis(registrierung) {
  if (hinweisElement && hinweisElement.isConnected) return;
  hinweisElement = dauerMeldung(
    [
      h(
        "button",
        {
          type: "button",
          class: "textlink",
          onclick: () => {
            const wartend = registrierung.waiting;
            if (!wartend) return location.reload();
            angefordert = true;
            wartend.postMessage("noten-app:aktivieren");
          },
        },
        "Neue Version verfügbar – jetzt aktualisieren",
        symbol("pfeil")
      ),
      h(
        "button",
        { type: "button", class: "symbolknopf", "aria-label": "Später", onclick: () => hinweisElement.remove() },
        symbol("schliessen")
      ),
    ],
    "update-hinweis"
  );
}

export async function starteUpdates() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (angefordert) location.reload();
  });
  try {
    const registrierung = await navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" });
    const pruefen = () => {
      if (registrierung.waiting && navigator.serviceWorker.controller) zeigeHinweis(registrierung);
    };
    pruefen();
    registrierung.addEventListener("updatefound", () => {
      const neu = registrierung.installing;
      if (neu) neu.addEventListener("statechange", () => neu.state === "installed" && pruefen());
    });
    const nachsehen = () => registrierung.update().catch(() => {});
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && nachsehen());
    setInterval(nachsehen, 60 * 60 * 1000);
  } catch (fehler) {
    protokolliere("Offline-Helfer", fehler);
  }
}
