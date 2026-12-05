// Hinweis im normalen Safari-Tab auf dem iPad: „So legst du die App auf den Home-Bildschirm“.
// Erscheint bei jedem Start, solange die App nicht vom Home-Bildschirm läuft. Nicht auf dem Mac.
import { h, hinweis, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup } from "../kern/popup.js";
import { istIpadOderIphone, laeuftVomHomeBildschirm } from "../kern/geraet.js";

export function installHinweisNoetig() {
  return istIpadOderIphone() && !laeuftVomHomeBildschirm();
}

export function zeigeInstallHinweis() {
  if (!installHinweisNoetig()) return;
  const popup = oeffnePopup({ kicker: "Tipp", titel: "Auf den Home-Bildschirm" });
  const schritt = (nr, text, sym) =>
    h("li", {}, h("span", {}, `${nr}. ${text}`), sym ? h("span", { class: "wert" }, symbol(sym)) : null);
  popup.koerper.append(
    h("p", {}, "Lege die Noten-App auf deinen Home-Bildschirm. Nur so bleiben deine Daten dauerhaft sicher gespeichert."),
    h(
      "ol",
      { class: "liste" },
      schritt(1, "Tippe in Safari oben auf das Teilen-Symbol.", "teilen"),
      schritt(2, "Wähle „Zum Home-Bildschirm“.", "hinzufuegen"),
      schritt(3, "Öffne die App ab jetzt über das neue Symbol.", null)
    ),
    hinweis("Wichtig: Die App auf dem Home-Bildschirm hat einen eigenen Speicher. Richte sie dort ein, nicht hier im Safari-Tab.", {
      art: "hinweis-butter",
    })
  );
  popup.fuss.append(textlink("Verstanden", () => popup.schliessen(), { pfeil: false }));
}
