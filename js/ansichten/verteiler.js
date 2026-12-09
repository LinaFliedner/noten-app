// E-Mail-Verteiler (Werkzeuge → „E-Mail-Verteiler“, Nachtrag 09.12.)
//   #/verteiler                    Auswahl frei
//   #/verteiler/kurs/<Kurs-id>     von der Kursseite (Kurs vorgewählt)
//   #/verteiler/klasse/<Klassen-id> aus der Klassenleitung (Klasse vorgewählt)
// Die App verschickt keine Mails. Die Auswahl wird nicht gespeichert – es entsteht keine Verteilerliste und keine
// Kopie der Kontakte. Welche Adressen erlaubt sind, entscheidet allein speicher/verteiler.js.
// Kopiert wird nur auf ausdrücklichen Tipp. Keine Adressen oder Namen in Logs.
import * as mk from "../funktionen/merkmale.js";
import { h, ersetze, anhaengen, ueberschrift, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as kl from "../speicher/klassen.js";
import * as vt from "../speicher/verteiler.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";

export function zeigeVerteiler(ziel, { params = [] } = {}) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr();
  anhaengen(ziel, ueberschrift("Werkzeuge", "E-Mail-Verteiler"));
  if (!sj) return anhaengen(ziel, h("section", { class: "karte" }, h("p", {}, "Lege zuerst ein Schuljahr an.")));
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  const klassen = kl.meineKlassen(z, sj.id);
  const gruppen = [...kurse.map((k) => ({ wert: `kurs:${k.id}`, name: k.name, gruppe: "Kurse" })), ...klassen.map((k) => ({ wert: `klasse:${k.id}`, name: `Klasse ${k.bezeichnung}`, gruppe: "Klassenleitung" }))];
  if (!gruppen.length) return anhaengen(ziel, h("section", { class: "karte" }, h("p", {}, "Noch keine Kurse oder Klassen in diesem Schuljahr.")));

  const [vorArt, vorId] = params;
  const zustand = {
    quelle: vorArt && vorId && gruppen.some((g) => g.wert === `${vorArt}:${vorId}`) ? `${vorArt}:${vorId}` : gruppen[0].wert,
    art: "eltern",
    auswahl: new Set(),
    kopiert: false,
  };
  const personenDerQuelle = () => {
    const zd = tresor.daten();
    const [art, id] = zustand.quelle.split(":");
    if (art === "kurs") return m.personenSortiert(m.mitgliederVon(zd, id));
    const klasse = (zd.klassen || []).find((k) => k.id === id);
    return kl.mitglieder(zd, klasse);
  };
  const alleWaehlen = () => (zustand.auswahl = new Set(personenDerQuelle().map((p) => p.id)));
  alleWaehlen();

  const kopf = h("div", { class: "vt-kopf" });
  const liste = h("ul", { class: "vt-liste", role: "listbox", "aria-multiselectable": "true", "aria-label": "Schülerinnen und Schüler" });
  const ergebnis = h("div", { class: "vt-ergebnis" });
  const filterOrt = h("div", { class: "vt-filter" });
  anhaengen(ziel, h("section", { class: "karte vt-karte" }, kopf, filterOrt, h("div", { class: "vt-bereich" }, h("div", { class: "vt-links" }, liste), ergebnis)));

  function zeichneKopf() {
    const auswahl = h(
      "select",
      { class: "nr-auswahl-kompakt vt-quelle", "aria-label": "Kurs oder Klasse", onchange: (ev) => ((zustand.quelle = ev.target.value), alleWaehlen(), (zustand.kopiert = false), zeichne()) },
      ["Kurse", "Klassenleitung"].map((g) => {
        const teile = gruppen.filter((x) => x.gruppe === g);
        return teile.length ? h("optgroup", { label: g }, teile.map((x) => h("option", { value: x.wert, selected: x.wert === zustand.quelle }, x.name))) : null;
      })
    );
    const umschalter = h(
      "div",
      { class: "sb-umschalter", role: "group", "aria-label": "Empfänger" },
      [["eltern", "Eltern"], ["schueler", "Schüler"]].map(([w, t]) => h("button", { type: "button", class: "sb-umschalter-knopf", "aria-pressed": String(zustand.art === w), onclick: () => ((zustand.art = w), (zustand.kopiert = false), zeichne()) }, t))
    );
    ersetze(
      kopf,
      auswahl,
      umschalter,
      h("span", { class: "vt-alle" }, textlink("Alle", () => (alleWaehlen(), (zustand.kopiert = false), zeichne()), { pfeil: false, klasse: "textlink-leise" }), textlink("Keinen", () => ((zustand.auswahl = new Set()), (zustand.kopiert = false), zeichne()), { pfeil: false, klasse: "textlink-leise" }))
    );
  }

  function zeichne() {
    zeichneKopf();
    // Filter (Nachtrag 09.12.): engt die Liste ein; ausgewählt bleibt, wer sichtbar und angehakt ist
    const allePersonen = personenDerQuelle();
    const [art0, id0] = zustand.quelle.split(":");
    const kursObj = art0 === "kurs" ? m.kurs(tresor.daten(), id0) : null;
    const filter = mk.filterBedienung(tresor.daten(), zustand.quelle.replace(":", ":"), allePersonen, { kurs: kursObj, sj, ohneSensibel: true }, zeichne);
    filterOrt.replaceChildren(...[filter.knopf, filter.leiste].filter(Boolean));
    const personen = filter.gefiltert(allePersonen);
    const r = vt.verteiler(personen, [...zustand.auswahl], zustand.art);
    ersetze(
      liste,
      personen.length
        ? personen.map((p) => {
            const an = zustand.auswahl.has(p.id);
            const x = r.proPerson.get(p.id);
            return h(
              "li",
              {},
              h(
                "button",
                {
                  type: "button",
                  class: "vt-zeile" + (an ? " an" : ""),
                  role: "option",
                  "aria-selected": String(an),
                  onclick: () => {
                    if (an) zustand.auswahl.delete(p.id);
                    else zustand.auswahl.add(p.id);
                    zustand.kopiert = false;
                    zeichne();
                  },
                },
                h("span", { class: "vt-kreis", "aria-hidden": "true" }, an ? symbol("haken") : null),
                h(
                  "span",
                  { class: "vt-text" },
                  h("span", { class: "vt-name" }, h("strong", {}, p.nachname), p.vorname ? `, ${p.vorname}` : ""),
                  x.adressen.length ? h("span", { class: "vt-adressen" }, x.adressen.join(", ")) : h("span", { class: "vt-adressen leer" }, "Keine Adresse hinterlegt"),
                  x.pruefen.length ? h("span", { class: "vt-pruefen" }, "Adresse prüfen") : null
                )
              )
            );
          })
        : h("li", { class: "klein leise" }, "Hier ist noch niemand eingetragen.")
    );
    const feld = h("textarea", { class: "vt-text-feld", rows: "6", readonly: true, "aria-label": "Adressen zum Kopieren", "data-kein-entwurf": "" });
    feld.value = r.text;
    const kopieren = h(
      "button",
      { type: "button", class: "knopf-haupt vt-kopieren", disabled: !r.adressen.length, onclick: () => kopiere(r.text, feld) },
      symbol(zustand.kopiert ? "haken" : "kopieren"),
      zustand.kopiert ? "Kopiert" : "Adressen kopieren"
    );
    ersetze(
      ergebnis,
      h("p", { class: "vt-stand" }, `${r.ausgewaehlt} ausgewählt · ${r.adressen.length} ${r.adressen.length === 1 ? "Adresse" : "Adressen"} · ${r.ohneAdresse} ohne Adresse`),
      feld,
      h("div", { class: "aktionen" }, kopieren),
      h("p", { class: "klein leise" }, "Tipp: In das BCC-Feld einfügen, damit die Eltern ihre Adressen nicht gegenseitig sehen."),
      h("p", { class: "klein leise" }, "Die App verschickt keine Mails. Die Auswahl wird nicht gespeichert.")
    );
  }

  // Kopieren nur auf ausdrücklichen Tipp. Weg 1: Zwischenablage-Schnittstelle; Weg 2: markieren und kopieren.
  async function kopiere(text, feld) {
    if (!text) return;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      feld.focus();
      feld.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
    }
    if (!ok) return meldung("Kopieren hat nicht geklappt. Du kannst den Text im Feld markieren und kopieren.", { fehler: true });
    zustand.kopiert = true;
    zeichne();
  }

  zeichne();
}
