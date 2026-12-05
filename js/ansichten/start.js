// Startseite: Begrüßung mit Datum, Status der Wochensicherung, Platz für spätere Inhalte.
import { h, ueberschrift, textlink } from "../kern/dom.js";
import { jetzt, datumLang, gruss } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import { wochensicherungFaellig, wochensicherungText } from "../funktionen/wochensicherung.js";

export async function zeigeStart(ziel) {
  const heute = jetzt();
  ziel.append(
    ueberschrift("Start", gruss(heute)),
    h("p", { class: "datumzeile" }, "Heute ist ", h("mark", { class: "textmarker" }, datumLang(heute)))
  );

  const [zuletzt, faellig] = await Promise.all([tresor.letzteWochensicherung(), wochensicherungFaellig()]);
  if (!ziel.isConnected) return;

  ziel.append(
    h(
      "div",
      { class: "raster" },
      h(
        "section",
        { class: "karte" },
        ueberschrift("Jetzt", "Unterricht", "h2"),
        h("div", { class: "platzhalter-flaeche" }, "Hier erscheint später deine aktuelle Stunde, zum Beispiel „Jetzt: 8A Englisch“.")
      ),
      h(
        "section",
        { class: "karte" + (faellig ? " karte-pastell-butter" : "") },
        ueberschrift("Sicherung", "Wochensicherung", "h2"),
        h("p", {}, wochensicherungText(zuletzt)),
        h("p", { class: "leise klein" }, faellig ? "Die Wochensicherung ist fällig." : "Alles gesichert für diese Woche."),
        h("div", { class: "aktionen" }, textlink("Zur Sicherung", () => (location.hash = "#/einstellungen")))
      )
    )
  );
}
