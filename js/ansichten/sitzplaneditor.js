// Sitzplan-Editor (#/sitzplan/<Kurs>/<Raum>/<Platz zum Hervorheben>).
// Startet IMMER mit dem Ergebnis der zentralen Funktion sitzplanFuer().
// Alle Änderungen sind ein Entwurf. Gespeichert wird nur bei „Sitzplan speichern“ (neue Version).
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt, datumMitTag, uhrzeit } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { ziehenAktivieren } from "../kern/ziehen.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { aktiveRaeume } from "../speicher/raeume.js";
import { sitzplanFuer, raeumeDesKurses, neueVersion } from "../speicher/sitzplan.js";
import { sitzplanAnsicht, blickUmschalter } from "./sitzplanansicht.js";
import { editorAnmelden, wartenderEntwurf, entwurfErledigt } from "../funktionen/entwurf.js";

const datumDe = (iso) => m.datumDeutsch(iso.slice(0, 10));

export function zeigeSitzplanEditor(ziel, { params }) {
  const [kursId, raumParam, hervorheben] = params;
  const z = tresor.daten();
  const kurs = m.kurs(z, kursId);
  if (!kurs) {
    anhaengen(ziel, ueberschrift("Sitzplan", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Kurs gibt es nicht mehr.")));
    return;
  }
  const lesen = m.schuljahr(z, kurs.schuljahr).archiviert;
  const start = sitzplanFuer(kurs.id, { raum: raumParam || null });
  document.title = `Sitzplan ${kurs.name} · Noten-App`;

  const zurueck = h("div", { class: "aktionen" }, textlink(`Zum Kurs ${kurs.name}`, () => (location.hash = `#/kurse/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }));

  // ---------- Noch kein Raum ----------
  if (start.status === "kein-raum") {
    const raeume = aktiveRaeume(z);
    anhaengen(
      ziel,
      zurueck,
      ueberschrift("Sitzplan", kurs.name),
      h(
        "section",
        { class: "karte karte-pastell-butter" },
        h("p", {}, "Für diesen Kurs ist noch kein Raum festgelegt. In welchem Raum soll der Sitzplan gelten?"),
        raeume.length
          ? h("div", { class: "chips" }, raeume.map((r) => h("button", { type: "button", class: "chip", onclick: () => (location.hash = `#/sitzplan/${kurs.id}/${r.id}`) }, r.name)))
          : h("p", { class: "klein leise" }, "Es gibt noch keine Räume."),
        h("p", { class: "klein leise" }, "Tipp: Auf der Kursseite kannst du einen Standardraum festlegen."),
        h("div", { class: "aktionen" }, textlink("Räume verwalten", () => (location.hash = "#/sitzplaene/raeume")))
      )
    );
    return;
  }

  const raum = start.raum;
  const schluessel = `${kurs.id}|${raum.id}`;
  const namen = new Map([...start.plaetze.filter((p) => p.person).map((p) => [p.person.id, p.person]), ...start.ohnePlatz.map((p) => [p.id, p])]);
  const gueltigePlaetze = new Set(start.plaetze.map((p) => p.id));

  const ausErgebnis = (e) => Object.fromEntries(e.plaetze.filter((p) => p.person).map((p) => [p.id, p.person.id]));
  const bereinigen = (b) => {
    const neu = {};
    const gesehen = new Set();
    for (const [platz, pid] of Object.entries(b || {})) if (gueltigePlaetze.has(platz) && namen.has(pid) && !gesehen.has(pid)) (neu[platz] = pid), gesehen.add(pid);
    return neu;
  };

  let basis = JSON.stringify(ausErgebnis(start));
  const geparkt = wartenderEntwurf("sitzplan", schluessel);
  let belegung = geparkt ? bereinigen(geparkt.belegung) : ausErgebnis(start);
  let stand = start; // zuletzt gespeicherter Stand (für Versionen-Anzeige)
  const geaendert = () => JSON.stringify(sortiert(belegung)) !== JSON.stringify(sortiert(JSON.parse(basis)));
  const sortiert = (b) => Object.fromEntries(Object.entries(b).sort(([a], [c]) => a.localeCompare(c)));

  // Ergebnis der zentralen Funktion mit dem Entwurf darüber (für die Anzeige)
  function mitEntwurf() {
    const gesetzt = new Set(Object.values(belegung));
    return {
      ...start,
      plaetze: start.plaetze.map((p) => ({ ...p, person: belegung[p.id] ? namen.get(belegung[p.id]) : null })),
      ohnePlatz: [...namen.values()].filter((p) => !gesetzt.has(p.id)).sort((a, b) => a.anzeige.localeCompare(b.anzeige, "de")),
      frei: start.plaetze.filter((p) => !belegung[p.id]).map((p) => p.id),
    };
  }

  // ---------- Grundgerüst ----------
  const kopfAktionen = h("div", { class: "aktionen" });
  const statusZeile = h("p", { class: "sitzplan-status" });
  const werkzeuge = h("div", { class: "sitzplan-werkzeuge" });
  const fehlend = h("div", {});
  const flaeche = h("div", { class: "sp-arbeitsflaeche" });
  const raumWahl = h("div", { class: "sitzplan-raumwahl" });
  const speichernKnopf = knopfHaupt("Sitzplan speichern", () => speichern(), { symbolName: "haken" });

  anhaengen(
    ziel,
    zurueck,
    h("div", { class: "seitenkopf" }, ueberschrift(`Sitzplan · ${raum.name}`, kurs.name), lesen ? null : h("div", { class: "aktionen" }, kopfAktionen, speichernKnopf)),
    raumWahl,
    statusZeile,
    werkzeuge,
    fehlend,
    flaeche
  );

  if (!lesen)
    editorAnmelden({
      art: "sitzplan",
      schluessel,
      istGeaendert: geaendert,
      inhalt: () => ({ belegung }),
      speichern,
      texte: { speichern: "Sitzplan speichern", verwerfen: "Entwurf verwerfen", frage: "Der Sitzplan hat Änderungen, die noch nicht gespeichert sind." },
    });

  // Raumauswahl: Kurs in Kursfarbe + Räume des Kurses
  const raeume = raeumeDesKurses(z, kurs);
  if (!raeume.some((r) => r.id === raum.id)) raeume.push(raum);
  ersetze(
    raumWahl,
    h("span", { class: `kurs-chip kf-${kurs.farbe}` }, kurs.name),
    raeume.length > 1
      ? h(
          "div",
          { class: "chips chips-klein", role: "group", "aria-label": "Raum" },
          raeume.map((r) => h("button", { type: "button", class: "chip", "aria-pressed": String(r.id === raum.id), onclick: () => r.id !== raum.id && (location.hash = `#/sitzplan/${kurs.id}/${r.id}`) }, r.name))
        )
      : h("span", { class: "raum-marke" }, symbol("sitzplaene"), raum.name),
    lesen ? h("span", { class: "klein leise" }, "Archiviert – nur lesen") : null
  );

  // ---------- Zeichnen ----------
  function zeichne() {
    const e = mitEntwurf();
    const platziert = e.plaetze.filter((p) => p.person).length;
    const gesamt = namen.size;
    ersetze(statusZeile, 
      h("span", {}, `${platziert} von ${gesamt} platziert · ${e.ohnePlatz.length} ohne Platz · ${e.frei.length} ${e.frei.length === 1 ? "Platz" : "Plätze"} frei`),
      !lesen && geaendert() ? h("span", { class: "entwurf-hinweis" }, "Entwurf – noch nicht gespeichert") : null,
      stand.gespeichert
        ? textlink(`Gespeichert am ${datumDe(stand.gespeichert)}` + (stand.versionen > 1 ? ` · ${stand.versionen - 1} frühere ${stand.versionen === 2 ? "Version" : "Versionen"}` : ""), versionenPopup, { pfeil: false, klasse: "textlink-leise" })
        : h("span", { class: "klein leise" }, "Noch nie gespeichert")
    );
    const zuWenig = gesamt - start.plaetze.length;
    ersetze(fehlend, zuWenig > 0 ? hinweis(`Es fehlen ${zuWenig} ${zuWenig === 1 ? "Platz" : "Plätze"}. Bearbeite den Raum oder lasse Personen ohne Platz.`, { art: "hinweis-butter" }) : null);
    ersetze(
      werkzeuge,
      blickUmschalter(zeichne),
      lesen
        ? null
        : h(
            "div",
            { class: "aktionen" },
            textlink("Zufällig verteilen", zufaellig, { symbolName: "tauschen", pfeil: false }),
            textlink("Alle Plätze leeren", leerenPopup, { symbolName: "loeschen", pfeil: false, klasse: "textlink-warnung" })
          )
    );

    const hochkant = window.matchMedia("(max-width: 900px), (orientation: portrait)").matches;
    const ansicht = sitzplanAnsicht(e, {
      modus: lesen ? "anzeige" : "editor",
      kursFarbe: kurs.farbe,
      passend: true,
      reserve: hochkant ? 190 : 40,
      hervorheben: hervorheben || null,
      beiPlatzTipp: lesen ? (p) => p.person && (location.hash = `#/schueler/${p.person.id}`) : (p, el) => platzPopup(p, el),
    });
    const ohne = h(
      "section",
      { class: "ohne-platz" + (lesen ? "" : " ablage"), "data-ablage": lesen ? null : "ohne" },
      h("h2", { class: "ohne-platz-titel" }, `Ohne Platz (${e.ohnePlatz.length})`),
      e.ohnePlatz.length
        ? h("div", { class: "namens-kaertchen" }, e.ohnePlatz.map((p) => h("span", { class: `namenskarte kf-${kurs.farbe}`, "data-person": p.id, "data-ziehen": lesen ? null : "" }, p.anzeige, p.hinweis ? h("span", { class: "hinweis-punkt" }) : null)))
        : h("p", { class: "klein leise" }, "Alle haben einen Platz.")
    );
    ersetze(flaeche, h("div", { class: "sp-raster-bereich" }, ansicht), ohne);
  }

  // ---------- Bedienung ----------
  function setzen(platzId, personId, vonPlatz = null) {
    const vorher = platzId ? belegung[platzId] : null;
    // Person von ihrem bisherigen Platz nehmen
    for (const [pl, pid] of Object.entries(belegung)) if (pid === personId) delete belegung[pl];
    if (!platzId) return;
    belegung[platzId] = personId;
    // Ziel war belegt: tauschen (oder nach „Ohne Platz“, wenn die Person von dort kam)
    if (vorher && vorher !== personId && vonPlatz) belegung[vonPlatz] = vorher;
  }

  function platzPopup(platz, el) {
    const e = mitEntwurf();
    const popup = oeffnePopup({ kicker: platz.person ? "Platz" : "Freier Platz", titel: platz.person ? platz.person.anzeige : "Wer sitzt hier?", anker: el });
    popup.koerper.append(
      e.ohnePlatz.length
        ? h(
            "div",
            { class: "chips chips-klein" },
            e.ohnePlatz.map((p) =>
              h("button", { type: "button", class: `kurs-chip kf-${kurs.farbe}`, onclick: () => (setzen(platz.id, p.id), popup.schliessen(), zeichne()) }, p.anzeige)
            )
          )
        : h("p", { class: "klein leise" }, "Niemand ohne Platz.")
    );
    anhaengen(
      popup.fuss,
      platz.person ? textlink("Platz frei lassen", () => (delete belegung[platz.id], popup.schliessen(), zeichne()), { pfeil: false, symbolName: "loeschen", klasse: "textlink-warnung" }) : null,
      platz.person ? textlink("Schülerseite", () => (popup.schliessen(), (location.hash = `#/schueler/${platz.person.id}`))) : null
    );
  }

  function zufaellig() {
    const e = mitEntwurf();
    const mischen = (a) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const frei = mischen([...e.frei]);
    const personen = mischen(e.ohnePlatz.map((p) => p.id));
    if (!personen.length) return meldung("Alle haben schon einen Platz.");
    if (!frei.length) return meldung("Es ist kein Platz mehr frei.");
    personen.slice(0, frei.length).forEach((pid, n) => (belegung[frei[n]] = pid));
    zeichne();
  }

  function leerenPopup() {
    const popup = oeffnePopup({ kicker: "Sitzplan", titel: "Alle Plätze leeren?" });
    popup.koerper.append(h("p", {}, "Alle Personen kommen nach „Ohne Platz“. Das ist nur ein Entwurf – gespeichert wird erst mit „Sitzplan speichern“."));
    anhaengen(popup.fuss, knopfHaupt("Alle Plätze leeren", () => ((belegung = {}), popup.schliessen(), zeichne()), { symbolName: "loeschen" }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  async function speichern() {
    try {
      await tresor.aendern((d) => void neueVersion(d, kurs.id, raum.id, belegung, jetzt()));
    } catch (fehler) {
      protokolliere("Sitzplan speichern", fehler);
      meldung("Das hat nicht geklappt. Dein Entwurf ist noch da.", { fehler: true });
      return false;
    }
    entwurfErledigt();
    stand = sitzplanFuer(kurs.id, { raum: raum.id });
    basis = JSON.stringify(ausErgebnis(stand));
    belegung = ausErgebnis(stand);
    meldung("Sitzplan gespeichert.");
    zeichne();
    return true;
  }

  function versionenPopup() {
    const d = tresor.daten();
    const sp = d.sitzplaene.find((s) => s.kurs === kurs.id && s.raum === raum.id);
    if (!sp) return;
    const popup = oeffnePopup({ kicker: `${kurs.name} · ${raum.name}`, titel: "Versionen" });
    const liste = [...sp.versionen].reverse();
    popup.koerper.append(
      h(
        "ul",
        { class: "liste" },
        liste.map((v, n) => {
          const zeit = new Date(v.gespeichert);
          return h(
            "li",
            {},
            h("span", {}, `${datumMitTag(zeit)}, ${uhrzeit(zeit)} Uhr`, h("br"), h("span", { class: "klein leise" }, n === 0 ? "aktuell gültig" : `${Object.keys(v.belegung).length} Plätze belegt`)),
            textlink("Ansehen", () => versionAnsehen(v, n === 0))
          );
        })
      )
    );
  }

  function versionAnsehen(v, istAktuell) {
    const ergebnis = sitzplanFuer(kurs.id, { raum: raum.id, version: v.id });
    const zeit = new Date(v.gespeichert);
    const popup = oeffnePopup({ kicker: `Version vom ${datumMitTag(zeit)}, ${uhrzeit(zeit)} Uhr`, titel: kurs.name, breit: true });
    popup.koerper.append(
      sitzplanAnsicht(ergebnis, { modus: "anzeige", kursFarbe: kurs.farbe }),
      ergebnis.ohnePlatz.length ? h("p", { class: "klein leise" }, `Ohne Platz: ${ergebnis.ohnePlatz.map((p) => p.anzeige).join(", ")}`) : null
    );
    if (!lesen && !istAktuell)
      anhaengen(
        popup.fuss,
        knopfHaupt("Als neuen Entwurf übernehmen", () => {
          belegung = bereinigen(ausErgebnis(ergebnis));
          popup.schliessen();
          meldung("Als Entwurf übernommen – noch nicht gespeichert.");
          zeichne();
        })
      );
  }

  // ---------- Ziehen ----------
  if (!lesen)
    ziehenAktivieren(flaeche, {
      greifbar: ".sp-platz.besetzt, .namenskarte[data-ziehen]",
      beginnen(el) {
        const person = el.dataset.person;
        if (!person) return null;
        return { person, von: el.dataset.platz || null };
      },
      ablegen({ person, von }, _x, _y, ziel) {
        if (!ziel) return zeichne();
        if (ziel.dataset.ablage === "ohne") {
          if (von) delete belegung[von];
        } else if (ziel.dataset.platz && ziel.dataset.platz !== von) setzen(ziel.dataset.platz, person, von);
        zeichne();
      },
      abbrechen: () => zeichne(),
    });

  zeichne();
  if (geparkt) meldung("Dein Entwurf ist wieder da – noch nicht gespeichert.");
}
