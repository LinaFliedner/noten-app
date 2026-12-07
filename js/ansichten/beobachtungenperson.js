// Abschnitt „Beobachtungen“ auf der Schülerseite (zugeklappt). Nur Zählungen aus der zentralen Auswertung,
// keine Wertung durch die App. Beobachtungen erscheinen nie in Listen, Sitzplänen oder der Notentabelle.
import { h, ersetze, anhaengen, knopfHaupt, textlink, chipAuswahl } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as bo from "../speicher/beobachtungen.js";
import * as li from "../speicher/listen.js";
import { aendern } from "../funktionen/bewerten.js";
import { artZeichen } from "../funktionen/beobachten.js";
import { zaehlText, beobachtungsListe } from "./beobachtungen.js";

const wahl = { zeitraum: "halbjahr", kurs: "" };
tresor.beiSperre(() => Object.assign(wahl, { zeitraum: "halbjahr", kurs: "" }));

/** Unterrichtsstunde (für Speichern mit Rückgängig) zu einer Beobachtung. */
const stundeVon = (b) => ({ schuljahr: b.schuljahr, kennung: b.kennung, kurs: b.kurs, datum: b.datum, stunden: b.stunden });

export function beobachtungenInhalt(p, sj, { lesen = false } = {}) {
  const bereich = h("div", { class: "bo-person" });

  function zeichne() {
    const z = tresor.daten();
    const heute = m.isoDatum(jetzt());
    const [von, bis] = bo.zeitraum(sj, heute, wahl.zeitraum);
    const kurseImJahr = m.kurseVon(z, p.id, sj.id);
    // Kurse zur Auswahl: Kurse dieses Schuljahres + Kurse, in denen es Beobachtungen gibt (bei „alles“)
    const kursIds = new Set(kurseImJahr.map((k) => k.id));
    if (wahl.zeitraum === "alles") for (const b of bo.filtern(z, { person: p.id })) kursIds.add(b.kurs);
    const kurse = m.kurseSortiert([...kursIds].map((id) => m.kurs(z, id)).filter(Boolean));
    if (wahl.kurs && !kursIds.has(wahl.kurs)) wahl.kurs = "";
    const filterKurse = wahl.kurs ? [wahl.kurs] : wahl.zeitraum === "alles" ? null : [...kursIds];
    const liste = bo.filtern(z, { person: p.id, kurse: filterKurse, von, bis });
    const zaehlung = bo.zaehlen(z, liste);
    const entwicklung = wahl.zeitraum === "alles" ? [] : bo.quartalsEntwicklung(z, sj, heute, { person: p.id, kurse: filterKurse });
    const haeufigste = (art) => zaehlung.eintraege.filter((x) => x.art === art).slice(0, 8);

    ersetze(
      bereich,
      h(
        "div",
        { class: "bo-filter" },
        chipAuswahl(bo.ZEITRAEUME.map(([w, t]) => [w, w === "alles" ? "Alles" : `Dieses ${t}`.replace("Dieses Schuljahr", "Schuljahr")]), wahl.zeitraum, (w) => ((wahl.zeitraum = w), zeichne()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
        kurse.length > 1 ? chipAuswahl([["", "Alle Kurse"], ...kurse.map((k) => [k.id, k.name])], wahl.kurs, (w) => ((wahl.kurs = w), zeichne()), { beschriftung: "Kurs", klasse: "chips-klein" }) : null
      ),
      h("p", { class: "klein leise" }, `${bo.zeitraumText(sj, heute, wahl.zeitraum)} · ${liste.length === 1 ? "1 Beobachtung" : `${liste.length} Beobachtungen`}`),
      // Aus Listen (EVA, OLZ, Hausaufgaben): nur berechnet, nie als Beobachtung gespeichert – klar getrennt
      (() => {
        const lv = li.lernverhalten(z, p.id, { kurse: filterKurse, von: wahl.zeitraum === "alles" ? null : von, bis: wahl.zeitraum === "alles" ? null : bis });
        if (!lv.anzahl) return null;
        const zahl = (x) => (x > 0 ? `+${x}` : String(x));
        return h("div", { class: "bo-aus-listen" }, h("p", { class: "bo-gruppe-titel" }, "Aus Listen (EVA, OLZ, Hausaufgaben)"), h("ul", { class: "liste" }, h("li", {}, h("span", {}, "Zuverlässigkeit"), h("span", { class: "wert" }, zahl(lv.zuverlaessigkeit))), h("li", {}, h("span", {}, "Arbeitshaltung"), h("span", { class: "wert" }, zahl(lv.arbeitshaltung)))), h("p", { class: "klein leise" }, `aus ${lv.anzahl} Listeneinträgen · berechnet, nicht als Beobachtung gespeichert`));
      })(),
      liste.length
        ? [
            h("p", { class: "bo-gruppe-titel" }, "Je Kategorie"),
            h(
              "ul",
              { class: "liste bo-kategorien" },
              bo
                .kategorien(z, { alle: true })
                .filter((k) => zaehlung.kategorien.has(k.id))
                .map((k) => h("li", {}, h("span", {}, k.name), h("span", { class: "wert" }, zaehlText(zaehlung.kategorien.get(k.id)))))
            ),
            h(
              "div",
              { class: "bo-haeufigste" },
              ["staerke", "entwicklung"].map((art) =>
                h(
                  "div",
                  {},
                  h("p", { class: "bo-gruppe-titel" }, artZeichen(art), ` Häufigste ${bo.ARTEN[art].mehrzahl}`),
                  haeufigste(art).length
                    ? h("ul", { class: "liste" }, haeufigste(art).map((x) => h("li", {}, h("span", {}, bo.eintragText(z, x.eintrag)), h("span", { class: "wert" }, `${x.anzahl}×`))))
                    : h("p", { class: "klein leise" }, "keine")
                )
              )
            ),
            entwicklung.length
              ? h(
                  "details",
                  { class: "bo-entwicklung" },
                  h("summary", {}, "Entwicklung über die Quartale (nur zur Information)"),
                  h(
                    "ul",
                    { class: "liste" },
                    entwicklung.map((x) =>
                      h("li", {}, h("span", {}, artZeichen(x.art), " ", bo.eintragText(z, x.eintrag)), h("span", { class: "wert klein" }, x.quartale.map((n, i) => `${i + 1}. Quartal ${n}×`).join(" · ")))
                    )
                  )
                )
              : null,
            h(
              "details",
              { class: "bo-verlauf" },
              h("summary", {}, `Verlauf (${liste.length})`),
              beobachtungsListe(z, [...liste].reverse(), {
                mitKurs: true,
                aktionen: lesen ? null : (b) => h("button", { type: "button", class: "symbolknopf", "aria-label": "Beobachtung bearbeiten oder löschen", onclick: (ev) => eintragMenue(ev.currentTarget, z, b) }, symbol("mehr")),
              })
            ),
          ]
        : h("p", { class: "liste-leer" }, "In diesem Zeitraum noch keine Beobachtungen. Erfasst wird in der Schnellbewertung über „Beobachtung ＋“."),
      h("div", { class: "aktionen" }, knopfHaupt("Feedbackbogen erstellen", () => (location.hash = `#/feedback/person/${p.id}`), { symbolName: "datei" }))
    );
    // Verlauf nach dem Neuzeichnen offen lassen, wenn er offen war
    if (offenVerlauf) bereich.querySelector(".bo-verlauf")?.setAttribute("open", "");
  }

  let offenVerlauf = false;
  bereich.addEventListener("toggle", (e) => e.target.classList?.contains("bo-verlauf") && (offenVerlauf = e.target.open), true);

  function eintragMenue(anker, z, b) {
    const text = bo.eintragText(z, b.eintrag);
    aktionsMenue(anker, text, [
      { text: "Zusatz ändern", symbolName: "bearbeiten", aktion: () => zusatzPopup(b) },
      { text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => aendern(stundeVon(b), (e) => bo.entfernen(e, p.id, b.id), `Beobachtung gelöscht: ${text}`, zeichne) },
    ]);
  }

  function zusatzPopup(b) {
    const popup = oeffnePopup({ kicker: bo.eintragText(tresor.daten(), b.eintrag), titel: "Zusatz" });
    const feldEl = h("input", { type: "text", maxlength: "80", "aria-label": "Zusatz", placeholder: "z. B. bei der Stationenarbeit" });
    feldEl.value = b.zusatz || "";
    const ok = () => {
      popup.schliessen();
      aendern(stundeVon(b), (e) => bo.zusatzAendern(e, p.id, b.id, feldEl.value), "Zusatz geändert", zeichne);
    };
    feldEl.addEventListener("keydown", (e) => e.key === "Enter" && ok());
    anhaengen(popup.koerper, feldEl);
    anhaengen(popup.fuss, knopfHaupt("Speichern", ok), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  zeichne();
  return bereich;
}
