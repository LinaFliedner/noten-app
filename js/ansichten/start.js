// Startseite: Begrüßung mit Datum, „Heute“ (aus der zentralen Stunden-Abfrage), Wochensicherung.
import { h, ueberschrift, textlink, knopfHaupt, anhaengen, ersetze } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import * as bw from "../speicher/bewertung.js";
import { raum as raumVon } from "../speicher/raeume.js";
import { aendern } from "../funktionen/bewerten.js";
import { adresseVon } from "./schnellbewertung.js";
import { zeigeFaelligeErinnerungen } from "../funktionen/erinnerungen.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import { jetzt, datumLang, gruss, uhrzeit } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { stundenAm } from "../speicher/unterricht.js";
import { wochensicherungFaellig, wochensicherungText } from "../funktionen/wochensicherung.js";
import * as korr from "../speicher/korrekturen.js";
import { korrekturKarte } from "./korrekturen.js";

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
      offenKarte(),
      korrekturenKarte(),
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
  } else {
    // Unterrichtsstunden von heute (Doppelstunden als ein Block) – aus der zentralen Abfrage
    const stunden = bw.stundenEinesTages(z, jetztZeit).stunden;
    if (!stunden.length) {
      inhalt = [
        h("p", { class: "heute-frei" }, "Heute hast du keinen Unterricht."),
        !tag.schuljahr.stundenraster.length || !Object.keys((tag.plan && tag.plan.felder) || {}).length
          ? h("div", { class: "aktionen" }, textlink("Stundenplan ausfüllen", () => (location.hash = "#/stundenplan")))
          : null,
      ];
    } else {
      const zeit = `${String(jetztZeit.getHours()).padStart(2, "0")}:${String(jetztZeit.getMinutes()).padStart(2, "0")}`;
      const laufend = stunden.find((s) => s.von <= zeit && zeit < s.bis);
      const jetztBlock = laufend
        ? (() => {
            const k = m.kurs(z, laufend.kurs);
            const r = laufend.raum && raumVon(z, laufend.raum);
            return h(
              "div",
              { class: `jetzt-karte kf-${k.farbe}` },
              h("span", { class: "jetzt-marke" }, "Jetzt"),
              h("span", { class: "jetzt-text" }, `${k.name}${r ? ` · Raum ${r.name}` : ""}`),
              knopfHaupt("Schnellbewertung", () => (location.hash = adresseVon(laufend)), { symbolName: "schnellbewertung" })
            );
          })()
        : null;
      inhalt = [
        jetztBlock,
        h(
          "ul",
          { class: "heute-liste" },
          stunden.map((s) => {
            const k = m.kurs(z, s.kurs);
            const e = bw.eintragVon(z, s);
            const aus = !!(e && e.ausgefallen);
            const istJetzt = laufend && laufend.kennung === s.kennung;
            const vorbei = s.bis <= zeit && !istJetzt;
            const nummern = s.stunden.length > 1 ? `${s.stunden[0]}.–${s.stunden[s.stunden.length - 1]}.` : `${s.stunden[0]}.`;
            return h(
              "li",
              { class: "heute-zeile" },
              h(
                "a",
                { class: `heute-stunde kf-${k.farbe}` + (istJetzt ? " jetzt" : "") + (vorbei ? " vorbei" : "") + (aus ? " ausgefallen" : ""), href: adresseVon(s), title: "Schnellbewertung" },
                h("span", { class: "heute-zeit" }, h("strong", {}, `${nummern} Std.`), h("span", {}, `${s.von} – ${s.bis}`)),
                h("span", { class: "heute-kurs" }, k.name),
                bw.hatEintraege(e) && !aus ? h("span", { class: "heute-haken", title: "Schon bewertet" }, symbol("haken")) : null,
                istJetzt ? h("span", { class: "jetzt-marke" }, "Jetzt") : null,
                h("span", { class: "heute-pfeil" }, symbol("pfeil"))
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "symbolknopf heute-aus" + (aus ? " aktiv" : ""),
                  "aria-label": aus ? `${k.name}: doch nicht ausgefallen` : `${k.name}: Stunde fiel aus`,
                  title: aus ? "Doch nicht ausgefallen" : "Ausgefallen",
                  onclick: () => aendern(s, (x) => ((x.ausgefallen = !aus), x), aus ? `${k.name}: nicht ausgefallen` : `${k.name}: ausgefallen`, neuZeichnenAnOrt),
                },
                symbol("schliessen")
              )
            );
          })
        ),
        h("p", { class: "klein leise" }, `Stand: ${uhrzeit(jetztZeit)} Uhr · Antippen öffnet die Schnellbewertung`),
      ];
    }
  }
  ersetze(karte, kopf, inhalt);
}

/** Karte „Korrekturen“: bis zu 3 dringendste offene Korrekturen – nur, wenn etwas offen ist. */
function korrekturenKarte() {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  if (!sj) return null;
  const offen = korr.offeneKorrekturen(z, sj.id);
  if (!offen.length) return null;
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Korrekturen", "Auf dem Stapel", "h2"),
    h("div", { class: "kt-start" }, offen.slice(0, 3).map((l) => korrekturKarte(z, l, { klein: true }))),
    offen.length > 3 ? h("div", { class: "aktionen" }, textlink(`Alle ${offen.length} Korrekturen`, () => (location.hash = "#/korrekturen"))) : null
  );
}

/** Karte „Noch nicht bewertet“ – nur, wenn etwas offen ist. Öffnet das Erinnerungs-Pop-up. */
function offenKarte() {
  const z = tresor.daten();
  const e = z.einstellungen.erinnerungBewerten || { an: true, tage: 7 };
  if (!e.an) return null;
  const offen = bw.offeneStunden(z, jetzt(), e.tage).length;
  if (!offen) return null;
  return h(
    "section",
    { class: "karte karte-pastell-butter" },
    ueberschrift("Erinnerung", "Noch nicht bewertet", "h2"),
    h("p", {}, offen === 1 ? "1 Stunde ist noch nicht bewertet." : `${offen} Stunden sind noch nicht bewertet.`),
    h("div", { class: "aktionen" }, textlink("Ansehen", () => zeigeFaelligeErinnerungen()))
  );
}
