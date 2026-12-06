// Verlauf (#/verlauf/<Kurs>) eines Kurses. Fehlzeiten werden in Untis geführt, hier nur „fehlt“ (graues X).
// Keine Notenumrechnung, kein Durchschnitt – nur Anzahlen. Leer = nicht bewertet.
import { h, ersetze, anhaengen, ueberschrift, textlink, schalter, chipAuswahl } from "../kern/dom.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as b from "../speicher/bewertung.js";
import { leistungZaehlung } from "../funktionen/leistungsanzeige.js";
import { markierung, bewertungsPopup, aendern } from "../funktionen/bewerten.js";
import { adresseVon } from "./schnellbewertung.js";

const wahl = { verlauf: "quartal" };

function kursKopf(ziel, kurs, titel) {
  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink(`Zum Kurs ${kurs.name}`, () => (location.hash = `#/kurse/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    ueberschrift(kurs.name, titel)
  );
}

/** Personen für Tabellen: aktuelle Mitglieder + alle, die im Zeitraum Einträge haben. */
function personenMitEintraegen(z, kurs, eintraege) {
  const ids = new Set(m.mitgliedschaften(z, kurs.id).map((zu) => zu.person));
  for (const e of eintraege) for (const pid of Object.keys(e.eintraege)) ids.add(pid);
  return m.personenSortiert([...ids].map((id) => m.person(z, id)).filter(Boolean));
}

/** Unterrichtsstunde zu einem gespeicherten Eintrag. */
function stundeZu(z, e) {
  return b.unterrichtsstunde(z, e.kurs, e.datum, e.stunden[0]) || b.zusaetzlicheStunde(z, e.kurs, e.datum, e.stunden);
}

// =====================================================================
// Verlauf
// =====================================================================
export function zeigeVerlauf(ziel, { param, eingebettet = false }) {
  const z = tresor.daten();
  const kurs = m.kurs(z, param);
  if (!kurs) return anhaengen(ziel, ueberschrift("Verlauf", "Nicht gefunden"));
  const sj = m.schuljahr(z, kurs.schuljahr);
  if (!eingebettet) kursKopf(ziel, kurs, "Verlauf");
  const heute = m.isoDatum(jetzt());
  const bereich = h("div", {});
  anhaengen(
    ziel,
    h(
      "div",
      { class: "aktionen" },
      chipAuswahl(
        [
          ["quartal", "Dieses Quartal"],
          ["halbjahr", "Dieses Halbjahr"],
          ["jahr", "Ganzes Schuljahr"],
        ],
        wahl.verlauf,
        (w) => ((wahl.verlauf = w), zeichne()),
        { beschriftung: "Zeitraum", klasse: "chips-klein" }
      ),
      textlink("Schnellbewertung", () => (location.hash = `#/schnellbewertung`), { klasse: "textlink-leise" })
    ),
    bereich
  );

  function zeichne() {
    const zd = tresor.daten();
    const [von, bisZ] = b.aktuellerZeitraum(sj, heute, wahl.verlauf);
    const bis = bisZ < heute ? bisZ : heute;
    const stunden = von <= bis ? b.stundenDesKurses(zd, kurs.id, von, bis) : [];
    const eintraege = b.eintraegeDesKurses(zd, kurs.id, von, bis);
    const personen = personenMitEintraegen(zd, kurs, eintraege);
    const summen = b.summen(zd, kurs.id, von, bis);
    const eintragFuer = new Map(stunden.map((s) => [s.kennung, b.eintragVon(zd, s)]));

    const kopf = h(
      "tr",
      {},
      h("th", { class: "vl-name" }, "Name"),
      stunden.map((s) => {
        const e = eintragFuer.get(s.kennung);
        return h(
          "th",
          { class: b.istAusgefallen(e, s) ? "vl-aus" : "" },
          h("a", { href: adresseVon(s), title: "In der Schnellbewertung öffnen" }, m.tagMonat(s.datum)),
          h("small", {}, b.istAusgefallen(e, s) ? "×" : b.stundenText(s, { mitTag: false }).split(" · ")[1].replace(" Std.", ""))
        );
      }),
      h("th", { class: "vl-summe" }, "Mitarbeit")
    );
    const zeilen = personen.map((p) => {
      const s = summen.fuer(p.id);
      return h(
        "tr",
        {},
        h("th", { class: "vl-name", scope: "row" }, h("a", { href: `#/schueler/${p.id}` }, `${p.nachname}, ${p.vorname}`)),
        stunden.map((st) => {
          const e = eintragFuer.get(st.kennung);
          if (b.istAusgefallen(e, st)) return h("td", { class: "vl-aus" }, "×");
          const daten = e && e.eintraege[p.id];
          return h(
            "td",
            {},
            h("button", {
              type: "button",
              class: "vl-zelle",
              "aria-label": `${p.vorname} ${p.nachname}, ${m.tagMonat(st.datum)}`,
              onclick: (ev) => bewertungsPopup(st, { id: p.id, anzeige: `${p.vorname} ${p.nachname}` }, ev.currentTarget, zeichne),
            }, markierung(daten))
          );
        }),
        h("td", { class: "vl-summe" }, leistungZaehlung(s.leistung) || "–")
      );
    });
    ersetze(
      bereich,
      h("p", { class: "klein leise" }, `${m.datumDeutsch(von)} – ${m.datumDeutsch(bis < von ? von : bis)} · ${stunden.length} Stunden · Zelle antippen zum Ändern · Leer = nicht bewertet`),
      personen.length && stunden.length
        ? h("div", { class: "vl-rahmen" }, h("table", { class: "vl-tabelle" }, h("thead", {}, kopf), h("tbody", {}, zeilen)))
        : h("p", { class: "liste-leer" }, "In diesem Zeitraum gibt es noch keine Stunden.")
    );
  }
  zeichne();
}

/** Kurzübersicht für die Schülerseite (aktuelles Halbjahr) und Einträge des ganzen Schuljahres. */
export function mitarbeitUebersicht(z, person, sj) {
  const heute = m.isoDatum(jetzt());
  const [von, bis] = b.aktuellerZeitraum(sj, heute, "halbjahr");
  return m.kurseVon(z, person.id, sj.id).map((k) => {
    const s = b.summen(z, k.id, von, bis).fuer(person.id);
    const alle = b.eintraegeDesKurses(z, k.id, sj.beginn, sj.ende).filter((e) => e.eintraege[person.id]);
    return { kurs: k, summe: s, eintraege: alle };
  });
}
