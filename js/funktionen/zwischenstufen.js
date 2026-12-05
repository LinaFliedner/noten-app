// Alte Zwischenstufen (2–3, 3–4) aus Version 0.5.x: Die App kennt nur noch fünf Stufen.
// Gespeicherte Zwischenstufen werden NICHT still umgewandelt. Nach dem Entsperren zeigt die
// Erinnerung, wie viele es sind; die Lehrkraft entscheidet „zur besseren“ oder „zur schlechteren Note“.
// Vorher legt die App einen Sicherungspunkt an. „Später“ lässt alles unverändert.
import { h, knopfHaupt } from "../kern/dom.js";
import { meldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import * as tresor from "../speicher/tresor.js";
import { zwischenstufenZaehlen, zwischenstufenUmwandeln } from "../speicher/bewertung.js";

const anzahlText = (n, wert) => `${n} × ${wert}`;

export const zwischenstufenErinnerung = {
  id: "zwischenstufen",
  istFaellig: async () => zwischenstufenZaehlen(tresor.daten()).gesamt > 0,
  inhalt: ({ erledigt }) => {
    const a = zwischenstufenZaehlen(tresor.daten());
    const teile = [a["2-3"] ? anzahlText(a["2-3"], "2–3") : null, a["3-4"] ? anzahlText(a["3-4"], "3–4") : null].filter(Boolean).join(", ");
    const status = h("p", { class: "klein leise", "aria-live": "polite" });
    const knoepfe = h("div", { class: "aktionen" });
    async function umwandeln(richtung) {
      for (const k of knoepfe.querySelectorAll("button")) k.disabled = true;
      try {
        await tresor.sicherungspunktAnlegen("Vor Umwandlung der Zwischenstufen");
        await tresor.aendern((d) => {
          d.unterricht = zwischenstufenUmwandeln(d.unterricht, richtung);
        });
        const text = `${a.gesamt} ${a.gesamt === 1 ? "Bewertung" : "Bewertungen"} umgewandelt.`;
        status.textContent = text;
        meldung(text);
        knoepfe.remove();
        neuZeichnenAnOrt();
        erledigt();
      } catch (fehler) {
        protokolliere("Zwischenstufen umwandeln", fehler);
        status.textContent = "Das hat nicht geklappt. Es wurde nichts verändert.";
        for (const k of knoepfe.querySelectorAll("button")) k.disabled = false;
      }
    }
    knoepfe.append(
      knopfHaupt("Zur besseren Note (2–3 → 2, 3–4 → 3)", () => umwandeln("besser")),
      knopfHaupt("Zur schlechteren Note (2–3 → 3, 3–4 → 4)", () => umwandeln("schlechter"))
    );
    return [
      h("p", { class: "erinnerung-titel" }, "Alte Zwischenstufen – wie umwandeln?"),
      h("p", {}, `Es gibt noch ${a.gesamt} ${a.gesamt === 1 ? "Bewertung" : "Bewertungen"} mit Zwischenstufe (${teile}). Die App kennt jetzt nur noch die Stufen 1 bis 5.`),
      h("p", { class: "klein leise" }, "Bis du entscheidest, bleibt alles unverändert und zählt wie bisher (2–3 = 2,5 · 3–4 = 3,5). Vor dem Umwandeln legt die App einen Sicherungspunkt an."),
      knoepfe,
      status,
    ];
  },
};
