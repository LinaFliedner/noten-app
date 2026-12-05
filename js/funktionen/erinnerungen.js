// Erinnerungen nach dem Entsperren – alle in EINEM Pop-up.
// Spätere Bereiche melden hier weitere Erinnerungen an (z. B. „Stunde bewerten“):
//
//   registriereErinnerung({
//     id: "stunde-bewerten",
//     istFaellig: async () => true/false,
//     inhalt: ({ erledigt }) => Element,   // erledigt() aufrufen, wenn die Erinnerung abgearbeitet ist
//   });
import { h, textlink } from "../kern/dom.js";
import { oeffnePopup } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";

const quellen = [];

export function registriereErinnerung(quelle) {
  if (!quellen.some((q) => q.id === quelle.id)) quellen.push(quelle);
}

export async function zeigeFaelligeErinnerungen() {
  const faellig = [];
  for (const quelle of quellen) {
    try {
      if (await quelle.istFaellig()) faellig.push(quelle);
    } catch (fehler) {
      protokolliere("Erinnerung prüfen", fehler);
    }
  }
  if (!faellig.length) return;

  const popup = oeffnePopup({ kicker: "Erinnerung", titel: "Für heute" });
  let offen = faellig.length;
  for (const quelle of faellig) {
    const inhalt = quelle.inhalt({
      erledigt() {
        offen -= 1;
        if (offen <= 0) setTimeout(() => popup.schliessen(), 1600);
      },
    });
    popup.koerper.append(h("section", { class: "erinnerung" }, inhalt));
  }
  popup.fuss.append(textlink("Später", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}
