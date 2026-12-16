// Karte „Rückmeldung“ auf der Schülerseite (Notengespräch, Nachtrag 09.12.): drei Bereiche mit Sätzen aus dem
// Katalog. Normale Ansicht: Auslöser klein darunter, abwählen, ändern, anderen Satz wählen, „+ eigener Satz“
// (gespeichert pro Person, Kurs und Zeitraum). Gesprächsansicht: nur die gewählten Sätze – ohne Auslöser und Zahlen.
// Rechnung: speicher/rueckmeldung.js. Keine Textgenerierung, keine Namen oder Noten in Logs.
import * as fz from "../speicher/fehlzeiten.js";
import { entwicklungsBereiche } from "./entwicklungskarte.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as rm from "../speicher/rueckmeldung.js";

const ZEICHEN = { gut: "+", noch: "−" };
const zeichenVon = (bereich) =>
  bereich === "tipp"
    ? h("span", { class: "rm-zeichen rm-pfeil", "aria-hidden": "true" }, symbol("pfeil"))
    : h("span", { class: `rm-zeichen rm-${bereich}`, "aria-hidden": "true" }, ZEICHEN[bereich]);

/** p: Person, kurs, zeitraum (q1…h2), von/bis: Grenzen. */
export function rueckmeldeKarte(p, kurs, zeitraum, von, bis, { gespraech = false, lesen = false } = {}) {
  const karte = h("section", { class: "karte rm-karte" });
  const opt = () => ({ person: p.id, kursId: kurs.id, zeitraum, kurse: [kurs.id], von, bis });

  async function speichern(a) {
    try {
      await tresor.aendern((d) => void rm.auswahlSetzen(d, p.id, kurs.id, zeitraum, a));
    } catch (f) {
      protokolliere("Rückmeldung speichern", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    zeichne();
  }

  function zeichne() {
    // Nachtrag 13.12.: Entwicklung, Ziel-Rückblick und Ziele (eigene Bereiche); Tipps zu ↘-Sätzen in die dritte Spalte
    const ew = entwicklungsBereiche(p, kurs, zeitraum, von, bis, { gespraech, lesen, neu: zeichne, rmEinst: rm.einstellungen(tresor.daten()), tpuTipp: rm.TPU_TIPP });
    const a = rm.anzeige(tresor.daten(), { ...opt(), zusatzTipps: ew.tipps });
    const spalte = ([bereich, titel]) => {
      const liste = a[bereich];
      const sichtbar = gespraech ? liste.filter((x) => x.an) : liste;
      return h(
        "div",
        { class: `rm-spalte rm-${bereich}` },
        h("div", { class: "rm-kopf" }, zeichenVon(bereich), h("span", { class: "kicker" }, titel)),
        sichtbar.length
          ? h(
              "ul",
              { class: "rm-liste" },
              sichtbar.map((x) =>
                h(
                  "li",
                  { class: "rm-satz" + (x.an ? "" : " aus") },
                  gespraech || lesen
                    ? h("span", {}, x.text)
                    : h(
                        "label",
                        { class: "rm-zeile" },
                        h("input", { type: "checkbox", checked: x.an, "aria-label": "Satz verwenden", onchange: (ev) => ((x.an = ev.target.checked), speichern(a)) }),
                        h("span", { class: "rm-text" }, x.text)
                      ),
                  gespraech || lesen
                    ? null
                    : h(
                        "div",
                        { class: "rm-unter" },
                        x.ausloeser ? h("span", { class: "rm-ausloeser" }, x.neutral ? "neutraler Satz" : x.eigen ? "eigener Satz" : x.ausloeser.startsWith("zu: ") ? `Tipp ${x.ausloeser}` : `Vorgeschlagen wegen: ${x.ausloeser}`) : null,
                        x.pruefen ? h("span", { class: "rm-pruefen" }, "Satz prüfen") : null,
                        h("button", { type: "button", class: "textlink textlink-leise", onclick: () => aendernPopup(a, bereich, x) }, "ändern")
                      )
                )
              )
            )
          : h("p", { class: "klein leise" }, gespraech ? "–" : "Noch kein Vorschlag – eigenen Satz ergänzen?"),
        gespraech || lesen ? null : h("div", { class: "aktionen" }, textlink("+ eigener Satz", () => aendernPopup(a, bereich, null), { pfeil: false, klasse: "textlink-leise" }))
      );
    };
    ersetze(
      karte,
      ueberschrift("Notenbesprechung", "Rückmeldung", "h2"),
      // Nachtrag 16.12.: Hinweisbalken zu Fehlzeiten – nur in meiner Ansicht, nie in der Gesprächsansicht
      gespraech ? null : fehlzeitBalken(),
      h("div", { class: "rm-spalten" }, rm.BEREICHE.map(spalte)),
      ...ew.knoten,
      gespraech || lesen
        ? null
        : h(
            "div",
            { class: "aktionen rm-fuss" },
            h("span", { class: "klein leise" }, a.gespeichert ? "Deine Auswahl ist gespeichert." : "Vorschläge aus Schnellbewertung, Listen und Bemerkungen – du entscheidest."),
            a.gespeichert ? textlink("Vorschläge neu laden", () => neuLaden(), { pfeil: false, klasse: "textlink-leise" }) : null
          )
    );
  }

  function fehlzeitBalken() {
    const r = fz.fuerPerson(tresor.daten(), kurs.id, p.id, von, bis, bis);
    if (r.stufe !== "warnung" && r.stufe !== "hinweis") return null;
    const text = r.stufe === "warnung"
      ? `Achtung: hohe Fehlzeiten im Zeitraum (${r.fehlt} von ${r.gehalten} erfassten Stunden). Bewertungsgrundlage prüfen.`
      : `Hinweis: erhöhte Fehlzeiten im Zeitraum (${r.fehlt} von ${r.gehalten} erfassten Stunden).`;
    return h("div", { class: "fz-balken", role: "note" }, symbol(r.stufe === "warnung" ? "warnung" : "uhr"), h("div", {}, h("p", { class: "fz-balken-text" }, text), h("p", { class: "klein leise" }, fz.UNTIS_HINWEIS)));
  }

  async function neuLaden() {
    try {
      await tresor.aendern((d) => void rm.auswahlLoeschen(d, p.id, kurs.id, zeitraum));
    } catch (f) {
      protokolliere("Rückmeldung", f);
    }
    zeichne();
  }

  /** Satz ändern, durch einen Katalogsatz ersetzen oder eigenen Satz anlegen (x = null). */
  function aendernPopup(a, bereich, x) {
    const titel = rm.BEREICHE.find(([b]) => b === bereich)[1];
    const popup = oeffnePopup({ kicker: titel, titel: x ? "Satz ändern" : "Eigener Satz", breit: true });
    const feld = h("textarea", { rows: "3", maxlength: "300", "aria-label": "Satz" });
    feld.value = x ? x.text : "";
    const katalog = rm.katalog(tresor.daten()).filter((k) => k.bereich === bereich);
    const uebernehmen = (text, schluessel = null) => {
      popup.schliessen();
      if (x) {
        x.text = text;
        if (schluessel) x.schluessel = schluessel;
        x.geaendert = true;
        x.an = true;
      } else a[bereich].push({ schluessel: `eigen|${Date.now()}`, text, an: true, eigen: !schluessel ? true : undefined, ...(schluessel ? { schluessel } : {}) });
      speichern(a);
    };
    anhaengen(
      popup.koerper,
      feld,
      h(
        "details",
        { class: "rm-katalog" },
        h("summary", {}, "Anderen Satz aus dem Katalog wählen"),
        h("ul", { class: "rm-katalog-liste" }, katalog.map((k) => h("li", {}, h("button", { type: "button", class: `rm-katalog-satz rm-${bereich}`, onclick: () => uebernehmen(k.text, k.schluessel) }, k.text, h("small", { class: "leise" }, ` · ${k.quelle}`)))))
      )
    );
    anhaengen(
      popup.fuss,
      knopfHaupt("Übernehmen", () => feld.value.trim() && uebernehmen(feld.value.trim()), { symbolName: "haken" }),
      x ? textlink("Entfernen", () => (popup.schliessen(), (a[bereich] = a[bereich].filter((y) => y !== x)), speichern(a)), { pfeil: false, klasse: "textlink-warnung" }) : null,
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  zeichne();
  return karte;
}
