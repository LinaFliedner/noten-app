// Schuljahr: Zeitraum, Halbjahre, Ferien und freie Tage, Stundenraster, Archiv.
import { h, ersetze, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, hakenZeile, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import { neueId, schuljahrVorschlag, aktivesSchuljahr, schuljahreSortiert, datumDeutsch, tagMonat, ausIso, kurseImJahr } from "../speicher/modell.js";
import { angezeigtesSchuljahr, nurLesen, zeigeSchuljahr } from "./schuljahrwahl.js";
import * as tw from "../speicher/tw.js";
import { twZeichen } from "../funktionen/twzeichen.js";

const FERIEN_NAMEN = ["Herbstferien", "Weihnachtsferien", "Osterferien", "Pfingstferien", "Sommerferien"];
const FREIE_NAMEN = ["Beweglicher Ferientag", "Pädagogischer Tag", "Feiertag"];
const RASTER_VORSCHLAG = [
  ["07:55", "08:40"],
  ["08:45", "09:30"],
  ["09:50", "10:35"],
  ["10:40", "11:25"],
  ["11:45", "12:30"],
  ["12:35", "13:20"],
  ["13:50", "14:35"],
  ["14:35", "15:20"],
];

const minuten = (hhmm) => {
  const [a, b] = hhmm.split(":").map(Number);
  return a * 60 + b;
};
const zeile = (name, wert) => h("li", {}, h("span", {}, name), h("span", { class: "wert" }, wert));
const fehlerZeile = () => h("p", { class: "klein fehlertext", role: "status" });

// =====================================================================
// Seite
// =====================================================================
export function zeigeSchuljahre(ziel, { neuZeichnen }) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr();

  if (!sj) {
    anhaengen(ziel, 
      ueberschrift("Willkommen", "Dein Schuljahr"),
      h(
        "section",
        { class: "karte karte-pastell-butter" },
        ueberschrift("Erster Schritt", "Schuljahr anlegen", "h2"),
        h("p", {}, "Kurse, Schülerinnen und Schüler und der Stundenplan gehören immer zu einem Schuljahr. Lege zuerst dein aktuelles Schuljahr an."),
        h("div", { class: "aktionen" }, knopfHaupt("Schuljahr anlegen", () => schuljahrAnlegen({ erstes: true, danach: neuZeichnen }), { symbolName: "hinzufuegen" }))
      )
    );
    return;
  }

  const lesen = nurLesen();
  anhaengen(ziel, ueberschrift(`Schuljahr ${sj.name}`, "Mein Schuljahr"));

  // ---------- Zeitraum ----------
  const zeitraum = h(
    "section",
    { class: "karte" },
    ueberschrift("Zeitraum", "Halbjahre", "h2"),
    h(
      "ul",
      { class: "liste" },
      zeile("1. Halbjahr", `${datumDeutsch(sj.beginn)} – ${datumDeutsch(vorTag(sj.halbjahr2))}`),
      zeile("2. Halbjahr", `${datumDeutsch(sj.halbjahr2)} – ${datumDeutsch(sj.ende)}`)
    ),
    lesen ? null : h("div", { class: "aktionen" }, textlink("Zeitraum bearbeiten", () => schuljahrBearbeiten(sj, neuZeichnen), { symbolName: "bearbeiten", pfeil: false }))
  );

  // ---------- Stundenraster ----------
  const raster = h(
    "section",
    { class: "karte" },
    ueberschrift("Uhrzeiten", "Stundenraster", "h2"),
    sj.stundenraster.length ? rasterListe(sj.stundenraster) : h("p", { class: "liste-leer" }, "Noch keine Stunden festgelegt."),
    tw.jahr(tresor.daten(), sj.id) && tw.jahr(tresor.daten(), sj.id).raster ? h("p", { class: "klein leise" }, "Zuletzt aus Teacher Workspace übernommen ", twZeichen(), ". Eine neue Übernahme ersetzt es wieder.") : null,
    lesen ? null : h("div", { class: "aktionen" }, textlink(sj.stundenraster.length ? "Stundenraster bearbeiten" : "Stundenraster festlegen", () => rasterBearbeiten(sj, neuZeichnen), { symbolName: "bearbeiten", pfeil: false }))
  );

  // ---------- Ferien und freie Tage ----------
  const eintraege = [
    ...sj.ferien.map((f) => ({ art: "ferien", sort: f.von, f })),
    ...sj.freieTage.map((f) => ({ art: "frei", sort: f.datum, f })),
  ].sort((a, b) => a.sort.localeCompare(b.sort));
  const ausTw = tw.freieZeitenAktiv(tresor.daten(), sj);
  const ferien = ausTw
    ? h(
        "section",
        { class: "karte" },
        ueberschrift("Unterrichtsfrei", "Ferien und freie Tage", "h2"),
        hinweis("Ferien und freie Tage kommen aus Teacher Workspace und werden dort gepflegt. Deine früher hier eingetragenen bleiben gespeichert, gelten aber nicht mehr."),
        h(
          "ul",
          { class: "liste" },
          tw.freieZeitenListe(tresor.daten(), sj).map((f) =>
            h(
              "li",
              {},
              h("span", {}, f.name, " ", twZeichen(), h("br"), h("span", { class: "klein leise" }, f.von === f.bis ? `${wochentagKurz(f.von)} ${datumDeutsch(f.von)} · ${tw.artName(f.artTw)}` : `${tagMonat(f.von)} – ${datumDeutsch(f.bis)}${f.art === "frei" ? ` · ${tw.artName(f.artTw)}` : ""}`))
            )
          )
        )
      )
    : h(
    "section",
    { class: "karte" },
    ueberschrift("Unterrichtsfrei", "Ferien und freie Tage", "h2"),
    eintraege.length
      ? h(
          "ul",
          { class: "liste" },
          eintraege.map(({ art, f }) =>
            h(
              "li",
              {},
              h(
                "span",
                {},
                f.name,
                h("br"),
                h("span", { class: "klein leise" }, art === "ferien" ? `${tagMonat(f.von)} – ${datumDeutsch(f.bis)}` : `${wochentagKurz(f.datum)} ${datumDeutsch(f.datum)} · freier Tag`)
              ),
              lesen
                ? null
                : h(
                    "button",
                    { type: "button", class: "symbolknopf", "aria-label": `${f.name} bearbeiten`, onclick: () => (art === "ferien" ? ferienPopup(sj, f, neuZeichnen) : freierTagPopup(sj, f, neuZeichnen)) },
                    symbol("bearbeiten")
                  )
            )
          )
        )
      : h("p", { class: "liste-leer" }, "Noch keine Ferien eingetragen."),
    lesen
      ? null
      : h(
          "div",
          { class: "aktionen" },
          textlink("Ferien eintragen", () => ferienPopup(sj, null, neuZeichnen), { symbolName: "hinzufuegen", pfeil: false }),
          textlink("Freien Tag eintragen", () => freierTagPopup(sj, null, neuZeichnen), { symbolName: "hinzufuegen", pfeil: false })
        )
  );

  // ---------- Alle Schuljahre ----------
  const alle = h(
    "section",
    { class: "karte" },
    ueberschrift("Archiv", "Alle Schuljahre", "h2"),
    h(
      "ul",
      { class: "liste" },
      schuljahreSortiert(z).map((s) =>
        h(
          "li",
          {},
          h("span", {}, s.name, h("br"), h("span", { class: "klein leise" }, s.archiviert ? `archiviert · ${kurseImJahr(z, s.id, { mitArchiv: true }).length} Kurse` : "aktiv")),
          s.archiviert
            ? h(
                "span",
                { class: "aktionen" },
                s.id === sj.id ? h("span", { class: "klein leise" }, "wird angezeigt") : textlink("Ansehen", () => zeigeSchuljahr(s.id)),
                textlink("Wieder aktivieren", () => reaktivieren(s, neuZeichnen), { pfeil: false, klasse: "textlink-leise" })
              )
            : s.id !== sj.id
              ? textlink("Ansehen", () => zeigeSchuljahr(null))
              : null
        )
      )
    ),
    h("div", { class: "aktionen" }, knopfHaupt("Neues Schuljahr anlegen", () => schuljahrAnlegen({ erstes: false, danach: neuZeichnen }), { symbolName: "hinzufuegen" }))
  );

  anhaengen(ziel, h("div", { class: "raster" }, zeitraum, raster), h("div", { class: "raster" }, ferien, alle));
}

function vorTag(iso) {
  const d = ausIso(iso);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const wochentagKurz = (iso) => ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][ausIso(iso).getDay()];

/** Stundenraster als Liste, Pausen als Abstand. */
export function rasterListe(stunden) {
  const teile = [];
  stunden.forEach((s, n) => {
    const vorher = stunden[n - 1];
    if (vorher) {
      const pause = minuten(s.von) - minuten(vorher.bis);
      if (pause >= 10) teile.push(h("li", { class: "pause-zeile" }, h("span", {}, `Pause · ${pause} Min.`)));
    }
    teile.push(zeile(`${s.nr}. Stunde`, `${s.von} – ${s.bis}`));
  });
  return h("ul", { class: "liste raster-liste" }, teile);
}

// =====================================================================
// Schuljahr anlegen (erstes oder neues) und bearbeiten
// =====================================================================
export function schuljahrAnlegen({ erstes = false, danach = () => {} } = {}) {
  const z = tresor.daten();
  const bisher = aktivesSchuljahr(z);
  let vorschlag = schuljahrVorschlag(jetzt());
  if (bisher && vorschlag.beginn <= bisher.ende) {
    const naechster = ausIso(bisher.ende);
    naechster.setDate(naechster.getDate() + 1);
    vorschlag = schuljahrVorschlag(naechster);
  }
  const popup = oeffnePopup({ kicker: erstes ? "Willkommen" : "Schuljahr", titel: erstes ? "Erstes Schuljahr" : "Neues Schuljahr" });
  let rasterUebernehmen = !!(bisher && bisher.stundenraster.length);

  const felder = zeitraumFelder(vorschlag);
  const status = fehlerZeile();
  ersetze(
    popup.koerper,
    erstes ? h("p", {}, "Schön, dass du da bist! Lege zuerst dein aktuelles Schuljahr an. Die Daten sind schon vorausgefüllt – prüfe sie kurz.") : null,
    felder.element,
    !erstes && bisher
      ? hinweis(`Das Schuljahr ${bisher.name} wird dabei archiviert. Es bleibt vollständig einsehbar, aber nur zum Lesen. Kurse werden nicht automatisch übernommen – du kannst sie einzeln „aus dem Vorjahr übernehmen“.`, { art: "hinweis-butter" })
      : null,
    !erstes && bisher && bisher.stundenraster.length
      ? (() => {
          const zeileHaken = hakenZeile(`Stundenraster (Uhrzeiten) aus ${bisher.name} übernehmen`, (an) => (rasterUebernehmen = an));
          zeileHaken.querySelector("input").checked = true;
          return zeileHaken;
        })()
      : null,
    status
  );
  anhaengen(popup.fuss, 
    knopfHaupt(rasterUebernehmen || !erstes ? "Anlegen" : "Weiter", async () => {
      const werte = felder.lesen(status);
      if (!werte) return;
      if (z.schuljahre.some((s) => s.name === werte.name)) return (status.textContent = "Ein Schuljahr mit diesem Namen gibt es schon.");
      if (rasterUebernehmen) return anlegen(werte, bisher.stundenraster);
      rasterSchritt(popup, RASTER_VORSCHLAG.map(([von, bis], n) => ({ nr: n + 1, von, bis })), (raster) => anlegen(werte, raster), true);
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );

  async function anlegen(werte, raster) {
    const id = neueId();
    try {
      await tresor.aendern((d) => {
        const alt = d.schuljahre.find((s) => s.id === d.aktivesSchuljahr);
        if (alt) alt.archiviert = true;
        d.schuljahre.push({
          id,
          ...werte,
          archiviert: false,
          ferien: [],
          freieTage: [],
          stundenraster: structuredClone(raster),
          stundenplaene: [{ id: neueId(), gueltigAb: werte.beginn, felder: {} }],
        });
        d.aktivesSchuljahr = id;
      });
    } catch (fehler) {
      protokolliere("Schuljahr anlegen", fehler);
      meldung("Das hat nicht geklappt. Bitte versuche es noch einmal.", { fehler: true });
      return;
    }
    popup.schliessen();
    zeigeSchuljahr(null);
    if (erstes) {
      const fertig = oeffnePopup({ kicker: "Fertig", titel: `Schuljahr ${werte.name}` });
      anhaengen(fertig.koerper, 
        h("p", {}, "Dein Schuljahr ist angelegt. So geht es weiter:"),
        h(
          "ol",
          { class: "schritte-liste" },
          h("li", {}, "Ferien und freie Tage eintragen (Seite „Schuljahr“)"),
          h("li", {}, "Kurse anlegen"),
          h("li", {}, "Schülerinnen und Schüler hinzufügen"),
          h("li", {}, "Stundenplan ausfüllen")
        )
      );
      anhaengen(fertig.fuss, 
        knopfHaupt("Ferien eintragen", () => {
          fertig.schliessen();
          location.hash = "#/schuljahr";
          danach();
        }),
        textlink("Später", () => {
          fertig.schliessen();
          danach();
        }, { pfeil: false, klasse: "textlink-leise" })
      );
    } else {
      meldung(`Schuljahr ${werte.name} angelegt.`);
      danach();
    }
  }
}

function zeitraumFelder(werte) {
  const name = eingabe("text", werte.name, { autocomplete: "off", placeholder: "z. B. 2026/27" });
  const beginn = eingabe("date", werte.beginn);
  const halbjahr2 = eingabe("date", werte.halbjahr2);
  const ende = eingabe("date", werte.ende);
  return {
    element: h(
      "div",
      { class: "formular" },
      feld("Name", name),
      h("div", { class: "formular-zeile" }, feld("Beginn", beginn), feld("Ende", ende)),
      feld("2. Halbjahr beginnt am", halbjahr2)
    ),
    lesen(status) {
      const w = { name: name.value.trim(), beginn: beginn.value, halbjahr2: halbjahr2.value, ende: ende.value };
      status.textContent = "";
      if (!w.name) status.textContent = "Bitte gib einen Namen ein, z. B. „2026/27“.";
      else if (!w.beginn || !w.ende || !w.halbjahr2) status.textContent = "Bitte fülle alle Daten aus.";
      else if (!(w.beginn < w.halbjahr2 && w.halbjahr2 <= w.ende)) status.textContent = "Das 2. Halbjahr muss zwischen Beginn und Ende des Schuljahres beginnen.";
      else return w;
      return null;
    },
  };
}

function schuljahrBearbeiten(sj, neuZeichnen) {
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: "Zeitraum" });
  const felder = zeitraumFelder(sj);
  const status = fehlerZeile();
  anhaengen(popup.koerper, felder.element, status);
  anhaengen(popup.fuss, 
    knopfHaupt("Speichern", async () => {
      const w = felder.lesen(status);
      if (!w) return;
      if (tresor.daten().schuljahre.some((s) => s.id !== sj.id && s.name === w.name)) return (status.textContent = "Ein Schuljahr mit diesem Namen gibt es schon.");
      await tresor.aendern((d) => {
        const s = d.schuljahre.find((x) => x.id === sj.id);
        Object.assign(s, w);
        // Der erste Stundenplan gilt immer ab Schuljahresbeginn.
        const erster = [...s.stundenplaene].sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb))[0];
        if (erster && erster.gueltigAb > w.beginn) erster.gueltigAb = w.beginn;
      });
      popup.schliessen();
      neuZeichnen();
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

// =====================================================================
// Stundenraster
// =====================================================================
function rasterBearbeiten(sj, neuZeichnen) {
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: "Stundenraster" });
  const start = sj.stundenraster.length ? sj.stundenraster : RASTER_VORSCHLAG.map(([von, bis], n) => ({ nr: n + 1, von, bis }));
  rasterSchritt(popup, start, async (raster) => {
    await tresor.aendern((d) => {
      d.schuljahre.find((x) => x.id === sj.id).stundenraster = raster;
    });
    popup.schliessen();
    neuZeichnen();
  }, !sj.stundenraster.length);
}

/** Eingabe des Stundenrasters im Pop-up. Ruft fertig(raster) mit geprüften Werten auf. */
function rasterSchritt(popup, startwerte, fertig, istVorschlag) {
  const zeilen = startwerte.map((s) => ({ ...s }));
  const liste = h("div", { class: "raster-eingabe" });
  const status = fehlerZeile();

  function zeichne() {
    ersetze(
      liste,
      zeilen.map((s, n) =>
        h(
          "div",
          { class: "raster-eingabe-zeile" },
          h("span", { class: "raster-nr" }, `${n + 1}.`),
          eingabe("time", s.von, { "aria-label": `${n + 1}. Stunde von`, onchange: (e) => (zeilen[n].von = e.target.value) }),
          h("span", { class: "leise" }, "–"),
          eingabe("time", s.bis, { "aria-label": `${n + 1}. Stunde bis`, onchange: (e) => (zeilen[n].bis = e.target.value) })
        )
      )
    );
  }

  function plus() {
    if (zeilen.length >= 12) return;
    const letzte = zeilen[zeilen.length - 1];
    const von = letzte ? plusMinuten(letzte.bis, 5) : "08:00";
    zeilen.push({ von, bis: plusMinuten(von, 45) });
    zeichne();
  }

  zeichne();
  ersetze(
    popup.koerper,
    h("p", {}, "Trage die Uhrzeiten deiner Stunden ein. Pausen ergeben sich aus dem Abstand zwischen den Stunden."),
    istVorschlag ? hinweis("Das ist ein Vorschlag – bitte an die Zeiten deiner Schule anpassen.", { art: "hinweis-butter" }) : null,
    liste,
    h(
      "div",
      { class: "aktionen" },
      textlink("Stunde hinzufügen", plus, { symbolName: "hinzufuegen", pfeil: false }),
      textlink("Letzte Stunde entfernen", () => {
        if (zeilen.length > 1) zeilen.pop();
        zeichne();
      }, { pfeil: false, klasse: "textlink-leise" })
    ),
    status
  );
  ersetze(popup.fuss, 
    knopfHaupt("Speichern", () => {
      status.textContent = "";
      for (const [n, s] of zeilen.entries()) {
        if (!s.von || !s.bis || s.von >= s.bis) return (status.textContent = `Bitte prüfe die ${n + 1}. Stunde: „von“ muss vor „bis“ liegen.`);
        if (n > 0 && s.von < zeilen[n - 1].bis) return (status.textContent = `Die ${n + 1}. Stunde beginnt, bevor die ${n}. Stunde endet.`);
      }
      fertig(zeilen.map((s, n) => ({ nr: n + 1, von: s.von, bis: s.bis })));
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function plusMinuten(hhmm, m) {
  const gesamt = Math.min(minuten(hhmm || "08:00") + m, 23 * 60 + 59);
  return `${String(Math.floor(gesamt / 60)).padStart(2, "0")}:${String(gesamt % 60).padStart(2, "0")}`;
}

// =====================================================================
// Ferien und freie Tage
// =====================================================================
function namensFeld(wert, vorschlaege) {
  const name = eingabe("text", wert, { autocomplete: "off" });
  const chips = h(
    "div",
    { class: "chips chips-klein" },
    vorschlaege.map((v) => h("button", { type: "button", class: "chip", onclick: () => (name.value = v) }, v))
  );
  return { name, element: h("div", { class: "formular" }, feld("Name", name), chips) };
}

function ferienPopup(sj, ferien, neuZeichnen) {
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: ferien ? "Ferien bearbeiten" : "Ferien eintragen" });
  const n = namensFeld(ferien ? ferien.name : "", FERIEN_NAMEN);
  const von = eingabe("date", ferien ? ferien.von : "", { min: sj.beginn, max: sj.ende });
  const bis = eingabe("date", ferien ? ferien.bis : "", { min: sj.beginn, max: sj.ende });
  von.addEventListener("change", () => {
    if (!bis.value || bis.value < von.value) bis.value = von.value;
  });
  const status = fehlerZeile();
  anhaengen(popup.koerper, n.element, h("div", { class: "formular-zeile" }, feld("Erster Ferientag", von), feld("Letzter Ferientag", bis)), status);
  anhaengen(popup.fuss, 
    knopfHaupt("Speichern", async () => {
      const w = { name: n.name.value.trim(), von: von.value, bis: bis.value };
      if (!w.name) return (status.textContent = "Bitte gib einen Namen ein.");
      if (!w.von || !w.bis || w.von > w.bis) return (status.textContent = "Bitte wähle den ersten und den letzten Ferientag.");
      if (w.bis < sj.beginn || w.von > sj.ende) return (status.textContent = "Diese Ferien liegen außerhalb des Schuljahres.");
      await tresor.aendern((d) => {
        const s = d.schuljahre.find((x) => x.id === sj.id);
        if (ferien) Object.assign(s.ferien.find((f) => f.id === ferien.id), w);
        else s.ferien.push({ id: neueId(), ...w });
      });
      popup.schliessen();
      neuZeichnen();
    }),
    ferien ? loeschLink(popup, sj, "ferien", ferien, neuZeichnen) : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function freierTagPopup(sj, tag, neuZeichnen) {
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: tag ? "Freien Tag bearbeiten" : "Freier Tag" });
  const n = namensFeld(tag ? tag.name : "", FREIE_NAMEN);
  const datum = eingabe("date", tag ? tag.datum : "", { min: sj.beginn, max: sj.ende });
  const status = fehlerZeile();
  anhaengen(popup.koerper, n.element, feld("Datum", datum), status);
  anhaengen(popup.fuss, 
    knopfHaupt("Speichern", async () => {
      const w = { name: n.name.value.trim(), datum: datum.value };
      if (!w.name) return (status.textContent = "Bitte gib einen Namen ein.");
      if (!w.datum) return (status.textContent = "Bitte wähle ein Datum.");
      if (w.datum < sj.beginn || w.datum > sj.ende) return (status.textContent = "Dieser Tag liegt außerhalb des Schuljahres.");
      await tresor.aendern((d) => {
        const s = d.schuljahre.find((x) => x.id === sj.id);
        if (tag) Object.assign(s.freieTage.find((f) => f.id === tag.id), w);
        else s.freieTage.push({ id: neueId(), ...w });
      });
      popup.schliessen();
      neuZeichnen();
    }),
    tag ? loeschLink(popup, sj, "freieTage", tag, neuZeichnen) : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function loeschLink(popup, sj, liste, eintrag, neuZeichnen) {
  return textlink(
    "Löschen",
    async () => {
      await tresor.aendern((d) => {
        const s = d.schuljahre.find((x) => x.id === sj.id);
        s[liste] = s[liste].filter((f) => f.id !== eintrag.id);
      });
      popup.schliessen();
      meldung(`„${eintrag.name}“ wurde gelöscht.`);
      neuZeichnen();
    },
    { pfeil: false, klasse: "textlink-warnung", symbolName: "loeschen" }
  );
}

// =====================================================================
// Archiviertes Schuljahr wieder aktivieren
// =====================================================================
function reaktivieren(s, neuZeichnen) {
  const aktiv = aktivesSchuljahr(tresor.daten());
  const popup = oeffnePopup({ kicker: "Archiv", titel: "Wieder aktivieren?" });
  anhaengen(popup.koerper, 
    h("p", {}, `Das Schuljahr ${s.name} wird wieder das aktive Schuljahr. Du kannst es dann wieder bearbeiten.`),
    aktiv ? hinweis(`Das Schuljahr ${aktiv.name} wird dafür archiviert (nur lesen). Es geht nichts verloren, und du kannst es jederzeit wieder aktivieren.`, { art: "hinweis-butter" }) : null
  );
  anhaengen(popup.fuss, 
    knopfHaupt("Wieder aktivieren", async () => {
      await tresor.aendern((d) => {
        for (const x of d.schuljahre) x.archiviert = x.id !== s.id;
        d.aktivesSchuljahr = s.id;
      });
      popup.schliessen();
      zeigeSchuljahr(null);
      meldung(`${s.name} ist jetzt das aktive Schuljahr.`);
      neuZeichnen();
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}
