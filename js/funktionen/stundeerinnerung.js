// Erinnerung „Stunde bewerten“ – ein Abschnitt im bestehenden Erinnerungs-Pop-up (kein zweites Pop-up).
// Offene Stunden kommen aus bewertung.offeneStunden() (die wiederum nur die zentrale Stundenabfrage nutzt).
import { h, ersetze } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { aktionsMenue } from "../kern/popup.js";
import { jetzt, vorTagen } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as b from "../speicher/bewertung.js";
import { aendern } from "./bewerten.js";
import { adresseVon } from "../ansichten/schnellbewertung.js";

const einstellung = () => tresor.daten().einstellungen.erinnerungBewerten || { an: true, tage: 7 };

export function offene() {
  const e = einstellung();
  return e.an ? b.offeneStunden(tresor.daten(), jetzt(), e.tage) : [];
}

export const stundeBewertenErinnerung = {
  id: "stunde-bewerten",
  istFaellig: async () => offene().length > 0,
  inhalt: ({ erledigt }) => {
    const liste = h("ul", { class: "erinnerung-stunden" });
    const titel = h("p", { class: "erinnerung-titel" });
    function zeichne() {
      const stunden = offene();
      titel.textContent = stunden.length ? `Stunde bewerten (${stunden.length})` : "Stunde bewerten – alles erledigt";
      if (!stunden.length) {
        ersetze(liste);
        return erledigt();
      }
      const z = tresor.daten();
      ersetze(
        liste,
        stunden.map((s) => {
          const k = m.kurs(z, s.kurs);
          const wann = vorTagen(m.ausIso(s.datum));
          const nr = b.stundenText(s, { mitTag: false }).split(" · ")[1];
          return h(
            "li",
            {},
            h("a", { class: `kurs-chip kf-${k.farbe} erinnerung-stunde`, href: adresseVon(s) }, `${k.name} · ${wann === "heute" || wann === "gestern" ? wann : b.stundenText(s).split(" · ")[0]}, ${nr}`),
            h("button", { type: "button", class: "chip chip-leise", onclick: () => aendern(s, (e) => ((e.ausgefallen = true), e), `${k.name}: ausgefallen`, zeichne) }, symbol("schliessen"), "Ausgefallen"),
            h(
              "button",
              {
                type: "button",
                class: "symbolknopf",
                "aria-label": "Weitere Möglichkeiten",
                onclick: (ev) =>
                  aktionsMenue(ev.currentTarget, k.name, [
                    { text: "Keine Bewertung nötig", symbolName: "haken", aktion: () => aendern(s, (e) => ((e.keineBewertung = true), e), `${k.name}: keine Bewertung nötig`, zeichne) },
                  ]),
              },
              symbol("mehr")
            )
          );
        })
      );
    }
    zeichne();
    return [titel, h("p", { class: "klein leise" }, "Antippen öffnet die Schnellbewertung dieser Stunde."), liste];
  },
};
