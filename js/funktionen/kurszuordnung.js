// Schülerinnen und Schüler einem Kurs zuordnen: Suche, Filter nach Klasse, „Ganze Klasse hinzufügen“.
import { h, ersetze, knopfHaupt, textlink, eingabe, chipAuswahl, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { schuelerAnlegenPopup } from "./schuelerimport.js";

export function schuelerHinzufuegenPopup(kurs, { danach = () => {} } = {}) {
  const popup = oeffnePopup({ kicker: kurs.name, titel: "Schüler hinzufügen", breit: true, beimSchliessen: () => geaendert && danach() });
  const sjId = kurs.schuljahr;
  let suche = "";
  let klasse = "";
  let geaendert = false;

  const suchfeld = eingabe("search", "", { placeholder: "Name suchen …", "aria-label": "Name suchen", autocomplete: "off" });
  const filterBereich = h("div", {});
  const ganzeKlasse = h("div", { class: "aktionen" });
  const liste = h("ul", { class: "personen-liste auswahl" });

  suchfeld.addEventListener("input", () => {
    suche = suchfeld.value.trim().toLocaleLowerCase("de");
    zeichneListe();
  });

  function zeichneFilter() {
    const klassen = m.klassenImJahr(tresor.daten(), sjId);
    ersetze(
      filterBereich,
      klassen.length
        ? chipAuswahl([["", "Alle"], ...klassen.map((k) => [k, k])], klasse, (k) => {
            klasse = k;
            zeichneListe();
          }, { beschriftung: "Nach Klasse filtern", klasse: "chips-klein" })
        : null
    );
  }

  function zeichneListe() {
    const z = tresor.daten();
    const imKurs = new Set(m.mitgliedschaften(z, kurs.id).map((zu) => zu.person));
    let personen = z.personen;
    if (klasse) personen = personen.filter((p) => m.klasseVon(p, sjId) === klasse);
    if (suche) personen = personen.filter((p) => `${p.vorname} ${p.nachname}`.toLocaleLowerCase("de").includes(suche) || `${p.nachname} ${p.vorname}`.toLocaleLowerCase("de").includes(suche));
    else if (!klasse) personen = personen.filter((p) => m.gehoertZumJahr(z, p, sjId));
    personen = m.personenSortiert(personen);

    const fehlend = klasse ? personen.filter((p) => !imKurs.has(p.id)) : [];
    ersetze(
      ganzeKlasse,
      klasse
        ? fehlend.length
          ? knopfHaupt(`Ganze Klasse ${klasse} hinzufügen (${fehlend.length})`, () => hinzufuegen(fehlend.map((p) => p.id)), { symbolName: "schueler" })
          : h("span", { class: "klein leise" }, `Alle aus ${klasse} sind schon im Kurs.`)
        : null
    );

    const sichtbar = personen.slice(0, 200);
    ersetze(
      liste,
      sichtbar.length
        ? sichtbar.map((p) => {
            const drin = imKurs.has(p.id);
            return h(
              "li",
              { class: drin ? "im-kurs" : "" },
              h("span", { class: "person-name" }, h("strong", {}, p.nachname), p.vorname ? `, ${p.vorname}` : ""),
              m.klasseVon(p, sjId) ? h("span", { class: "klassen-marke" }, m.klasseVon(p, sjId)) : null,
              drin
                ? h("span", { class: "im-kurs-marke" }, symbol("haken"), "im Kurs")
                : h("button", { type: "button", class: "chip", onclick: () => hinzufuegen([p.id]) }, symbol("hinzufuegen"), "Hinzufügen")
            );
          })
        : h("li", { class: "liste-leer" }, suche ? "Niemand gefunden. Lege die Person unten neu an." : "Noch keine Schülerinnen und Schüler angelegt.")
    );
    if (personen.length > sichtbar.length) anhaengen(liste, h("li", { class: "liste-leer" }, `… und ${personen.length - sichtbar.length} weitere. Bitte die Suche nutzen.`));
  }

  async function hinzufuegen(ids) {
    const heute = m.isoDatum(jetzt());
    try {
      await tresor.aendern((d) => {
        for (const id of ids) m.inKursAufnehmen(d, kurs.id, id, heute);
      });
      geaendert = true;
      if (ids.length > 1) meldung(`${ids.length} Personen hinzugefügt.`);
    } catch (fehler) {
      protokolliere("Kurs zuordnen", fehler);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    zeichneListe();
  }

  zeichneFilter();
  zeichneListe();
  anhaengen(popup.koerper, h("div", { class: "suchzeile" }, symbol("suche"), suchfeld), filterBereich, ganzeKlasse, liste);
  anhaengen(popup.fuss, 
    knopfHaupt("Fertig", () => popup.schliessen()),
    textlink("Liste einfügen", () => weiter("liste"), { symbolName: "liste", pfeil: false }),
    textlink("Neu anlegen", () => weiter("einzeln"), { symbolName: "hinzufuegen", pfeil: false })
  );

  function weiter(modus) {
    schuelerAnlegenPopup({
      modus,
      kursId: kurs.id,
      danach: () => {
        geaendert = true;
        if (popup.istOffen()) {
          zeichneFilter();
          zeichneListe();
        }
      },
    });
  }
}
