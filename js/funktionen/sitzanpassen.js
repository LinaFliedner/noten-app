// „Anpassen“ eines Sitzplans direkt dort, wo er gezeigt wird (Nachtrag „Sitzplan überall verknüpfen“):
// Schnellbewertung und Sitzplan-Seite des Kurses. Grundlage ist immer das Ergebnis von sitzplanFuer().
// Zwei Personen nacheinander antippen tauscht ihre Plätze, Ziehen geht auch; leere Plätze lassen sich belegen;
// wer keinen Platz hat, steht in der Leiste „Noch ohne Platz“. Smileys sind hier ausgeblendet.
// „Fertig“ speichert eine neue Version (gültig ab heute) – die Historie bleibt, Rückgängig nimmt diese Version wieder weg.
import { h, ersetze, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung, dauerMeldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import { neueVersion, belegungTauschen, personSetzen } from "../speicher/sitzplan.js";
import { sitzplanAnsicht } from "../ansichten/sitzplanansicht.js";

/**
 * ergebnis: aus sitzplanFuer() (mit Raum). beiFertig(gespeichert: boolean), beiAbbrechen().
 * ansichtOptionen: werden an sitzplanAnsicht weitergegeben (passend, zuschnitt, maxZelle …).
 */
export function sitzplanAnpassen(ergebnis, { kurs, beiFertig = () => {}, beiAbbrechen = () => {}, ansichtOptionen = {} }) {
  const personen = new Map([...ergebnis.plaetze.filter((p) => p.person).map((p) => [p.person.id, p.person]), ...ergebnis.ohnePlatz.map((p) => [p.id, p])]);
  const start = Object.fromEntries(ergebnis.plaetze.filter((p) => p.person).map((p) => [p.id, p.person.id]));
  let belegung = { ...start };
  let auswahl = null; // { art: "platz", id } | { art: "person", id }
  let nachZiehen = false; // nach einem Ziehen den folgenden Klick nicht auswerten
  const hinweis = h("p", { class: "klein leise sa-hinweis", role: "status" });
  const flaeche = h("div", { class: "sa-flaeche" });
  const leiste = h("div", { class: "sa-ohne" });
  const geaendert = () => JSON.stringify(Object.entries(belegung).sort()) !== JSON.stringify(Object.entries(start).sort());

  const ohnePlatz = () => {
    const gesetzt = new Set(Object.values(belegung));
    return [...personen.values()].filter((p) => !gesetzt.has(p.id)).sort((a, b) => a.anzeige.localeCompare(b.anzeige, "de"));
  };
  const ergebnisJetzt = () => ({
    ...ergebnis,
    plaetze: ergebnis.plaetze.map((p) => ({ ...p, person: belegung[p.id] ? personen.get(belegung[p.id]) || null : null })),
  });

  function platzTippen(p) {
    if (nachZiehen) return void (nachZiehen = false);
    const pid = belegung[p.id];
    if (!auswahl) {
      if (!pid) return setzeHinweis("Tippe zuerst eine Person an – dann diesen freien Platz.");
      auswahl = { art: "platz", id: p.id };
      return zeichne("Jetzt den Platz oder die Person antippen, mit der getauscht werden soll.");
    }
    if (auswahl.art === "platz") {
      if (auswahl.id !== p.id) belegung = belegungTauschen(belegung, auswahl.id, p.id);
      auswahl = null;
      return zeichne(geaendert() ? "Getauscht. „Fertig“ speichert." : "");
    }
    // Person aus der Leiste auf diesen Platz
    belegung = personSetzen(belegung, auswahl.id, p.id).belegung;
    auswahl = null;
    zeichne("Platz vergeben. „Fertig“ speichert.");
  }

  function personTippen(id) {
    if (nachZiehen) return void (nachZiehen = false);
    if (auswahl && auswahl.art === "person" && auswahl.id === id) auswahl = null;
    else auswahl = { art: "person", id };
    zeichne(auswahl ? "Jetzt einen Platz antippen." : "");
  }

  function vomPlatzNehmen() {
    if (!auswahl || auswahl.art !== "platz") return;
    const neu = { ...belegung };
    delete neu[auswahl.id];
    belegung = neu;
    auswahl = null;
    zeichne("Vom Platz genommen.");
  }

  function setzeHinweis(text) {
    hinweis.textContent = text || "Zwei Personen nacheinander antippen tauscht ihre Plätze. Ziehen geht auch.";
  }

  // ---------- Ziehen (Finger oder Maus) ----------
  function ziehenErmoeglichen(wurzel) {
    let quelle = null; // { art, id, x, y, bewegt }
    wurzel.addEventListener("pointerdown", (ev) => {
      const platz = ev.target.closest("[data-platz]");
      const karte = ev.target.closest("[data-ohne]");
      if (platz && belegung[platz.dataset.platz]) quelle = { art: "platz", id: platz.dataset.platz, x: ev.clientX, y: ev.clientY, bewegt: false };
      else if (karte) quelle = { art: "person", id: karte.dataset.ohne, x: ev.clientX, y: ev.clientY, bewegt: false };
      else quelle = null;
    });
    wurzel.addEventListener("pointermove", (ev) => {
      if (!quelle) return;
      if (!quelle.bewegt && Math.hypot(ev.clientX - quelle.x, ev.clientY - quelle.y) > 12) {
        quelle.bewegt = true;
        wurzel.classList.add("sa-zieht");
      }
    });
    const ende = (ev) => {
      if (!quelle) return;
      const q = quelle;
      quelle = null;
      wurzel.classList.remove("sa-zieht");
      if (!q.bewegt) return;
      const ziel = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-platz]");
      nachZiehen = true;
      setTimeout(() => (nachZiehen = false), 350);
      if (!ziel) return;
      if (q.art === "platz" && ziel.dataset.platz !== q.id) belegung = belegungTauschen(belegung, q.id, ziel.dataset.platz);
      else if (q.art === "person") belegung = personSetzen(belegung, q.id, ziel.dataset.platz).belegung;
      auswahl = null;
      zeichne("Verschoben. „Fertig“ speichert.");
    };
    wurzel.addEventListener("pointerup", ende);
    wurzel.addEventListener("pointercancel", () => ((quelle = null), wurzel.classList.remove("sa-zieht")));
  }

  // ---------- Zeichnen ----------
  function zeichne(text) {
    setzeHinweis(text);
    const ansicht = sitzplanAnsicht(ergebnisJetzt(), {
      modus: "anpassen",
      kursFarbe: kurs.farbe,
      ...ansichtOptionen,
      beiPlatzTipp: (p) => platzTippen(p),
      platzKlasse: (p) => (auswahl && auswahl.art === "platz" && auswahl.id === p.id ? "sa-gewaehlt" : auswahl ? "sa-ziel" : ""),
    });
    ersetze(flaeche, h("div", { class: "sp-raster-bereich" }, ansicht));
    const ohne = ohnePlatz();
    ersetze(
      leiste,
      h("span", { class: "klein leise" }, "Noch ohne Platz:"),
      ohne.length
        ? ohne.map((p) =>
            h("button", { type: "button", class: `namenskarte kf-${kurs.farbe}` + (auswahl && auswahl.art === "person" && auswahl.id === p.id ? " sa-gewaehlt" : ""), "data-ohne": p.id, "aria-pressed": String(!!(auswahl && auswahl.id === p.id)), onclick: () => personTippen(p.id) }, p.anzeige)
          )
        : h("span", { class: "klein leise" }, "niemand"),
      auswahl && auswahl.art === "platz" ? textlink("Vom Platz nehmen", vomPlatzNehmen, { pfeil: false, klasse: "textlink-leise" }) : null
    );
  }

  async function fertig() {
    if (!geaendert()) return beiFertig(false);
    let neuId = null;
    let spId = null;
    try {
      await tresor.aendern((d) => {
        spId = neueVersion(d, kurs.id, ergebnis.raum.id, belegung, jetzt());
        const sp = d.sitzplaene.find((s) => s.id === spId);
        neuId = sp.versionen[sp.versionen.length - 1].id;
      });
    } catch (f) {
      protokolliere("Sitzplan anpassen", f);
      meldung("Das hat nicht geklappt. Bitte versuche es noch einmal.", { fehler: true });
      return;
    }
    const el = dauerMeldung(
      [
        h("span", {}, "Sitzplan gespeichert – gilt ab heute."),
        h("button", {
          type: "button", class: "textlink",
          onclick: async () => {
            el.remove();
            await tresor.aendern((d) => {
              const sp = d.sitzplaene.find((s) => s.id === spId);
              if (sp && sp.versionen.length && sp.versionen[sp.versionen.length - 1].id === neuId) sp.versionen.pop();
              if (sp && !sp.versionen.length) d.sitzplaene = d.sitzplaene.filter((s) => s !== sp);
            });
            meldung("Rückgängig: Sitzplan wie vorher.");
            beiFertig(true);
          },
        }, "Rückgängig"),
      ],
      "rueckgaengig-leiste"
    );
    setTimeout(() => el.remove(), 6000);
    beiFertig(true);
  }

  const wurzel = h(
    "div",
    { class: "sa-anpassen" },
    h(
      "div",
      { class: "sa-kopf" },
      h("strong", {}, symbol("bearbeiten"), " Sitzplan anpassen"),
      h("div", { class: "aktionen" }, knopfHaupt("Fertig", fertig, { symbolName: "haken" }), textlink("Abbrechen", () => beiAbbrechen(), { pfeil: false, klasse: "textlink-leise" }))
    ),
    hinweis,
    flaeche,
    leiste
  );
  ziehenErmoeglichen(wurzel);
  zeichne("");
  return wurzel;
}
