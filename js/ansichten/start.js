// Startseite: Begrüßung mit Datum, „Heute“ (aus der zentralen Stunden-Abfrage), Wochensicherung.
import { h, ueberschrift, textlink, knopfHaupt, anhaengen, ersetze } from "../kern/dom.js";
import { jetzt, datumLang, gruss, uhrzeit } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { stundenAm, laufendeStunde, bloecke } from "../speicher/unterricht.js";
import { wochensicherungFaellig, wochensicherungText } from "../funktionen/wochensicherung.js";

export async function zeigeStart(ziel) {
  const heute = jetzt();
  anhaengen(ziel, 
    ueberschrift("Start", gruss(heute)),
    h("p", { class: "datumzeile" }, "Heute ist ", h("mark", { class: "textmarker" }, datumLang(heute)))
  );

  const heuteKarte = h("section", { class: "karte" });
  zeichneHeute(heuteKarte);

  const [zuletzt, faellig] = await Promise.all([tresor.letzteWochensicherung(), wochensicherungFaellig()]);
  if (!ziel.isConnected) return;

  anhaengen(ziel, 
    h(
      "div",
      { class: "raster" },
      heuteKarte,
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

  // Jede Minute aktualisieren, damit „Jetzt“ zur laufenden Stunde wandert.
  const takt = setInterval(() => {
    if (!heuteKarte.isConnected || !tresor.istEntsperrt()) return clearInterval(takt);
    zeichneHeute(heuteKarte);
  }, 60000);
}

function zeichneHeute(karte) {
  const z = tresor.daten();
  const jetztZeit = jetzt();
  const tag = stundenAm(jetztZeit);
  const kopf = ueberschrift("Heute", "Unterricht", "h2");
  let inhalt;

  if (!z.schuljahre.length) {
    inhalt = [
      h("p", {}, "Lege zuerst dein Schuljahr an. Danach erscheinen hier deine heutigen Stunden."),
      h("div", { class: "aktionen" }, knopfHaupt("Schuljahr anlegen", () => (location.hash = "#/schuljahr"), { symbolName: "hinzufuegen" })),
    ];
  } else if (tag.art === "ausserhalb") {
    inhalt = [h("p", { class: "heute-frei" }, "Heute liegt außerhalb des Schuljahres.")];
  } else if (tag.art === "ferien" || tag.art === "frei") {
    inhalt = [h("p", { class: "heute-frei" }, tag.name), h("p", { class: "klein leise" }, tag.art === "ferien" ? "Ferien – kein Unterricht." : "Unterrichtsfreier Tag.")];
  } else if (tag.art === "wochenende") {
    inhalt = [h("p", { class: "heute-frei" }, "Wochenende – kein Unterricht.")];
  } else if (!tag.stunden.length) {
    inhalt = [
      h("p", { class: "heute-frei" }, "Heute hast du keinen Unterricht."),
      !tag.schuljahr.stundenraster.length || !Object.keys((tag.plan && tag.plan.felder) || {}).length
        ? h("div", { class: "aktionen" }, textlink("Stundenplan ausfüllen", () => (location.hash = "#/stundenplan")))
        : null,
    ];
  } else {
    const zeit = `${String(jetztZeit.getHours()).padStart(2, "0")}:${String(jetztZeit.getMinutes()).padStart(2, "0")}`;
    const laufend = laufendeStunde(tag.stunden, zeit);
    inhalt = [
      h(
        "ul",
        { class: "heute-liste" },
        bloecke(tag.stunden).map((block) => {
          const k = m.kurs(z, block[0].kurs);
          const istJetzt = laufend && block.some((s) => s.nr === laufend.nr);
          const vorbei = block[block.length - 1].bis <= zeit;
          const nummern = block.length > 1 ? `${block[0].nr}.–${block[block.length - 1].nr}.` : `${block[0].nr}.`;
          return h(
            "li",
            {},
            h(
              "a",
              { class: `heute-stunde kf-${k.farbe}` + (istJetzt ? " jetzt" : "") + (vorbei && !istJetzt ? " vorbei" : ""), href: `#/kurse/${k.id}` },
              h("span", { class: "heute-zeit" }, h("strong", {}, `${nummern} Std.`), h("span", {}, `${block[0].von} – ${block[block.length - 1].bis}`)),
              h("span", { class: "heute-kurs" }, k.name),
              istJetzt ? h("span", { class: "jetzt-marke" }, "Jetzt") : null
            )
          );
        })
      ),
      h("p", { class: "klein leise" }, `Stand: ${uhrzeit(jetztZeit)} Uhr`),
    ];
  }
  ersetze(karte, kopf, inhalt);
}
