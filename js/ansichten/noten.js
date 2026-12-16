// Notenverwaltung: Übersicht (#/noten), Notenseite eines Kurses (#/noten/<Kurs>) und Schnelleingabe (#/leistung/<id>).
// Alle Noten kommen aus der zentralen Berechnung noten.berechneKurs() – keine Ansicht rechnet selbst.
// Gespeichert wird nur bei einer Eingabe (ein Tipp = eine Speicherung), nie beim Öffnen oder Umschalten.
import { fehlzeitSymbol } from "../funktionen/fehlzeitanzeige.js";
import { fehlzeitVon } from "../funktionen/notensperrung.js";
import * as bw from "../speicher/bewertung.js";
import { monatsZellen } from "../funktionen/journal.js";
import * as qu from "../funktionen/quartale.js";
import * as nm from "../funktionen/notenmarke.js";
import * as mk from "../funktionen/merkmale.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, chipAuswahl, hakenZeile } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import { schloss, sperrAbschnitt, alleSperrenPopup, uebernahmePopup } from "../funktionen/notensperrung.js";
import * as lt from "../speicher/leistungstypen.js";
import * as korr from "../speicher/korrekturen.js";
import { korrekturAnlegenPopup } from "./korrekturen.js";
import { sitzplanFuer, sitzReihenfolge } from "../speicher/sitzplan.js";
import { blickrichtung } from "./sitzplanansicht.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { ohneSchuljahr } from "./kurse.js";
import { notenAuswahl, notenAendern, notenKnopf } from "../funktionen/notenauswahl.js";
import { druckeNoten } from "../funktionen/notendruck.js";
import { notenTracker } from "./notentracker.js";

const auswahl = { zeitraum: null, sortierung: "alpha", ansicht: "tracker", trackerSortierung: "alpha" };
tresor.beiSperre(() => (auswahl.zeitraum = null));
const heuteIso = () => m.isoDatum(jetzt());
const VORSCHLAEGE = ["Tests", "Vokabeltests", "Sonstige Leistungen", "Hefter / Mappe"];

/** Text eines Werts (Sek I Tendenz, Sek II Punkte). */
const kurz = (e, x) => n.wertKurz(e.sekII, x, e.halbe);
const lang = (e, x) => n.wertText(e.sekII, x, e.halbe);
const eingabeText = (wert) => (wert === undefined || wert === null || wert === "" ? "" : String(wert));
const zeitraumName = (k) => (n.ZEITRAEUME.find(([x]) => x === k) || [k, k])[1];

function standardZeitraum(z, kurs) {
  return auswahl.zeitraum || n.zeitraumAm(m.schuljahr(z, kurs.schuljahr), heuteIso(), { halbjahr: true });
}

// =====================================================================
// Übersicht: Karten pro Kurs
// =====================================================================
export function zeigeNoten(ziel, { param, eingebettet = false }) {
  if (param) return notenSeite(ziel, param, { eingebettet });
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Noten");
  const z = tresor.daten();
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  const zr = auswahl.zeitraum || n.zeitraumAm(sj, heuteIso(), { halbjahr: true });
  anhaengen(
    ziel,
    ueberschrift(`Schuljahr ${sj.name}`, "Noten"),
    kurse.length
      ? h(
          "div",
          { class: "kurs-raster" },
          kurse.map((k) => {
            const offen = n.offeneNachschreiben(z, k.id);
            const anzahl = (z.leistungen || []).filter((l) => l.kurs === k.id).length;
            return h(
              "a",
              { class: `kurs-karte kf-${k.farbe}`, href: `#/noten/${k.id}` },
              h("span", { class: "kurs-karte-name" }, k.name),
              h("span", { class: "kurs-karte-art" }, `${zeitraumName(zr)} · ${m.istSekII(k) ? "Punkte" : "Noten mit Tendenz"}`),
              h("span", { class: "kurs-karte-fuss" }, h("span", {}, anzahl === 1 ? "1 Leistung" : `${anzahl} Leistungen`), offen ? h("span", { class: "ohne-platz-marke" }, `${offen} nachschreiben`) : null)
            );
          })
        )
      : h("section", { class: "karte" }, h("p", {}, "In diesem Schuljahr gibt es noch keine Kurse."))
  );
}

// =====================================================================
// Notenseite eines Kurses
// =====================================================================
function notenSeite(ziel, kursId, { eingebettet = false } = {}) {
  const z = tresor.daten();
  const kurs = m.kurs(z, kursId);
  if (!kurs) return anhaengen(ziel, ueberschrift("Noten", "Nicht gefunden"));
  const lesen = m.kursNurLesen(z, kurs);
  document.title = `Noten ${kurs.name} · Grade Garden`;
  const bereich = h("div", { class: "noten-bereich" });
  const kopfAktionen = h("div", { class: "aktionen" });

  anhaengen(
    ziel,
    eingebettet ? null : h("div", { class: "aktionen" }, textlink(`Zum Kurs ${kurs.name}`, () => (location.hash = `#/kurse/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    eingebettet ? h("div", { class: "reiter-aktionen" }, kopfAktionen) : h("div", { class: "seitenkopf" }, ueberschrift("Noten", kurs.name), kopfAktionen),
    bereich
  );

  function zeichne() {
    const zd = tresor.daten();
    const k = m.kurs(zd, kursId);
    const zr = standardZeitraum(zd, k);
    const e = n.berechneKurs(zd, kursId, zr);
    // Filter (Nachtrag 09.12.): gilt für Tracker und Tabelle, solange man im Kurs ist
    const allePersonen = [...e.personen.keys()].map((id) => m.person(zd, id)).filter(Boolean);
    const filter = mk.filterBedienung(zd, `kurs:${k.id}`, allePersonen, { kurs: k, zeitraum: zr, sj: m.schuljahr(zd, k.schuljahr) }, zeichne);
    const sichtbar = new Set(filter.gefiltert(allePersonen).map((p) => p.id));
    ersetze(
      kopfAktionen,
      lesen ? null : textlink("Gewichtung", () => gewichtungPopup(k, zeichne), { symbolName: "bearbeiten", pfeil: false, klasse: "textlink-leise" }),
      textlink("PDF", () => druckeNoten(zd, k.id, zr), { symbolName: "datei", pfeil: false, klasse: "textlink-leise" }),
      lesen ? null : knopfHaupt("Leistung", () => leistungPopup(k, null, zeichne), { symbolName: "hinzufuegen" })
    );
    ersetze(
      bereich,
      h(
        "div",
        { class: "noten-leiste" },
        // Auftrag 12: Tracker (Standard) oder die bestehende Tabelle
        chipAuswahl([["tracker", "Tracker"], ["tabelle", "Tabelle"]], auswahl.ansicht, (w) => ((auswahl.ansicht = w), zeichne()), { beschriftung: "Ansicht", klasse: "chips-klein" }),
        chipAuswahl(n.ZEITRAEUME, zr, (w) => ((auswahl.zeitraum = w), zeichne()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
        h("span", { class: "klein leise" }, `${m.datumDeutsch(e.von)} – ${m.datumDeutsch(e.bis)}` + (zr === "h2" && k.noten && k.noten.jahr === "jahr" ? " · ganzes Schuljahr" : "")),
        auswahl.ansicht === "tracker"
          ? chipAuswahl([["alpha", "A–Z"], ["sitzplan", "Nach Sitzplan"]], auswahl.trackerSortierung, (w) => ((auswahl.trackerSortierung = w), zeichne()), { beschriftung: "Reihenfolge", klasse: "chips-klein" })
          : null,
        auswahl.ansicht === "tracker" && auswahl.trackerSortierung === "sitzplan" && sitzplanFuer(k.id).status !== "ok" ? h("span", { class: "klein leise" }, "Noch kein Sitzplan – alphabetisch sortiert") : null,
        filter.knopf
      ),
      filter.leiste,
      auswahl.ansicht === "tracker" ? notenTracker(e, lesen, zeichne, { notePopup, detailPopup, leistungPopup }, { sortierung: auswahl.trackerSortierung, sichtbar: mk.filterAktiv(mk.filterVon(`kurs:${k.id}`)) ? sichtbar : null }) : notenTabelle(e, lesen, zeichne, mk.filterAktiv(mk.filterVon(`kurs:${k.id}`)) ? sichtbar : null)
    );
  }
  zeichne();
}

// ---------- Notentabelle ----------
function notenTabelle(e, lesen, zeichne, sichtbar = null) {
  const z = tresor.daten();
  const k = e.kurs;
  let personen = m.personenSortiert([...e.personen.keys()].map((id) => m.person(z, id)).filter(Boolean));
  if (!personen.length) return h("section", { class: "karte" }, h("p", {}, "Noch niemand in diesem Kurs."));
  if (sichtbar) personen = personen.filter((p) => sichtbar.has(p.id));
  const schriftAnteil = Number(k.noten.schriftlich) || 0;
  const nachDatum = (a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0);
  const gruppen = [];
  if (schriftAnteil > 0) gruppen.push({ id: "schriftlich", name: e.sekII ? "Klausuren" : "Schriftlich", leistungen: e.leistungen.filter((l) => l.bereich === "schriftlich").sort(nachDatum), ergebnis: "schriftlich" });
  for (const b of e.bereiche) gruppen.push({ id: b.id, name: b.name, muendlich: b.art === "muendlich", leistungen: b.art === "muendlich" ? [] : e.leistungen.filter((l) => l.bereich === b.id).sort(nachDatum), ergebnis: b.id });
  const zeugnis = e.zeitraum === "h1" || e.zeitraum === "h2";
  // Nachtrag 11.12.: Halbjahr → ▸ im Kopf „Gesamt“ klappt Q1/Q2 (bzw. Q3/Q4) links daneben auf (Zustand gemerkt)
  const quartale = zeugnis && qu.quartaleOffen() ? qu.quartalsErgebnisse(z, k.id, e.zeitraum) : [];

  // Kopf: Gruppenzeile + Spaltenzeile
  const gruppenZeile = h("tr", { class: "nt-gruppen" }, h("th", { class: "vl-name" }, ""));
  const spaltenZeile = h("tr", {}, h("th", { class: "vl-name" }, "Name"));
  // Nachtrag 16.12.: Monatszeile (Kästen) und Linie an Quartalsgrenzen über den Leistungsspalten
  const sjT = m.schuljahr(z, k.schuljahr);
  const zrT = sjT ? bw.zeitraeume(sjT) : null;
  const qBeginne = zrT ? [zrT.q2[0], zrT.q3[0], zrT.q4[0]] : [];
  const monatsZeile = h("tr", { class: "nt-monate" }, h("th", { class: "vl-name" }, ""));
  const qGrenzeVon = new Set();
  for (const g of gruppen) {
    let vor = null;
    const spaltenM = g.leistungen.map((l) => {
      const grenze = !!(vor && qBeginne.some((q) => vor < q && l.datum >= q));
      if (grenze) qGrenzeVon.add(l.id);
      vor = l.datum || vor;
      return { datum: l.datum || null, quartalsGrenze: grenze };
    });
    monatsZeile.append(...monatsZellen([...spaltenM, { datum: null }], 1));
  }
  for (const g of gruppen) {
    const breite = g.leistungen.length + 1;
    gruppenZeile.append(h("th", { colspan: String(breite), class: `nt-gruppe kf-${k.farbe}` }, g.name));
    for (const l of g.leistungen)
      spaltenZeile.append(
        h(
          "th",
          { class: qGrenzeVon.has(l.id) ? "jr-qgrenze" : null },
          h(
            "button",
            { type: "button", class: "nt-kopf", disabled: lesen, onclick: (ev) => leistungMenue(ev.currentTarget, k, l, zeichne) },
            l.titel,
            l.typ && lt.typ(z, l.typ) && lt.typ(z, l.typ).name !== l.titel ? h("small", { class: "nt-typ" }, lt.typ(z, l.typ).name) : null,
            h("small", {}, `${m.tagMonat(l.datum)}${l.gewicht !== 1 ? ` · ×${String(l.gewicht).replace(".", ",")}` : ""}`),
            korrekturMarke(z, l)
          )
        )
      );
    spaltenZeile.append(h("th", { class: "nt-ergebnis" }, g.muendlich ? "aus Schnellb." : "Ø"));
  }
  gruppenZeile.append(h("th", { colspan: String((zeugnis ? 3 : 2) + quartale.length), class: "nt-gruppe nt-summen" }, "Ergebnis"));
  monatsZeile.append(h("th", { colspan: String((zeugnis ? 3 : 2) + quartale.length), class: "jr-monat" }));
  spaltenZeile.append(
    h("th", { class: "nt-ergebnis" }, "SoMi"),
    ...quartale.map((x) => h("th", { class: "nt-ergebnis nt-quartal" }, x.name)),
    h("th", { class: "nt-ergebnis" }, zeugnis ? h("button", { type: "button", class: "nt-klapp", "aria-expanded": String(!!quartale.length), title: quartale.length ? "Quartale zuklappen" : "Quartale aufklappen", onclick: async () => (await qu.quartaleUmschalten(), zeichne()) }, h("span", { "aria-hidden": "true" }, quartale.length ? "▾ " : "▸ "), "Gesamt") : "Gesamt", lesen ? null : h("button", { type: "button", class: "textlink textlink-leise nt-alle", title: `Alle Noten von ${zeitraumName(e.zeitraum)} als eingetragen markieren`, onclick: () => alleSperrenPopup(e, zeichne) }, symbol("schloss"), " alle eintragen"))
  );
  if (zeugnis)
    spaltenZeile.append(
      h("th", { class: "nt-ergebnis" }, "Zeugnis", lesen ? null : h("button", { type: "button", class: "textlink textlink-leise nt-alle", onclick: () => alleUebernehmen(e, zeichne) }, "alle übernehmen"))
    );

  const zeilen = personen.map((p) => {
    const r = e.personen.get(p.id);
    // Nachtrag 16.12.: Fehlzeiten-Symbol neben dem Namen (Antippen: Einzelheiten)
    const fzr = fehlzeitVon(z, e, p.id);
    const tr = h("tr", {}, h("th", { class: "vl-name", scope: "row" }, h("a", { href: `#/schueler/${p.id}` }, `${p.nachname}, ${p.vorname}`), fehlzeitSymbol(fzr, { name: `${p.vorname} ${p.nachname}`, zeitraum: e.zeitraum }), mk.angabenZeile(z, k, p)));
    for (const g of gruppen) {
      for (const l of g.leistungen) {
        const ein = (l.eintraege || {})[p.id] || {};
        const gesperrt = g.id === "schriftlich" && e.sekII && !n.schreibtKlausur(z, r.belegung);
        tr.append(
          h(
            "td",
            { class: (gesperrt ? "nt-aus" : "") + (qGrenzeVon.has(l.id) ? " jr-qgrenze" : "") },
            gesperrt
              ? "–"
              : h("button", { type: "button", class: "vl-zelle", disabled: lesen, onclick: (ev) => notePopup(k, l, p, ev.currentTarget, zeichne) }, ein.nb ? h("span", { class: "klein leise" }, "NB") : ein.nachschreiben && !eingabeText(ein.note) ? h("span", { class: "nt-offen" }, "nachschr.") : [eingabeText(ein.note), e.sekII && eingabeText(ein.note) && nm.einstellungen().sek2Note ? h("small", { class: "np-entsprechung nt-entsprechung" }, nm.minus(nm.noteZuPunkten(ein.note))) : null])
          )
        );
      }
      const t = g.id === "schriftlich" ? r.schriftlich : r.bereiche[g.id];
      tr.append(ergebnisZelle(e, p, g.id, t, g.muendlich ? (t.anzahl ? ` (${t.anzahl})` : "") : "", zeichne, lesen));
    }
    tr.append(
      ergebnisZelle(e, p, "somi", r.somi, "", zeichne, lesen),
      ...quartale.map((x) => {
        const rq = x.e.personen.get(p.id);
        const leer = !rq || (!rq.gesperrt && (rq.gesamt.wert === null || rq.gesamt.wert === undefined));
        return h("td", { class: "nt-quartal-zelle" }, leer ? h("span", { class: "leise" }, "–") : ergebnisZelle(x.e, p, "gesamt", rq.gesamt, "", zeichne, lesen).firstChild);
      }),
      ergebnisZelle(e, p, "gesamt", r.gesamt, r.gesamt.vorlaeufig ? " vorl." : "", zeichne, lesen, true)
    );
    // Warnung: Hinweis an der Zeitraumnote
    if (fzr.stufe === "warnung") tr.lastElementChild.append(h("span", { class: "nt-fz-gesamt", title: "Hohe Fehlzeiten – Bewertungsgrundlage prüfen." }, "Fehlzeiten prüfen"));
    if (zeugnis)
      tr.append(
        h(
          "td",
          { class: "nt-ergebnis" },
          h("button", { type: "button", class: "vl-zelle nt-zeugnis", disabled: lesen, onclick: (ev) => (r.gesperrt ? detailPopup(e, p, "gesamt", zeichne, lesen) : zeugnisPopup(e, p, ev.currentTarget, zeichne)) }, r.zeugnis !== null ? h("strong", {}, String(r.zeugnis)) : r.vorschlag !== null ? h("span", { class: "nt-vorschlag" }, String(r.vorschlag)) : "", r.gesperrt && (r.zeugnis !== null || r.vorschlag !== null) ? schloss(r, { fuerMich: false }) : null)
        )
      );
    return tr;
  });

  return h(
    "div",
    { class: "formular" },
    h("div", { class: "vl-rahmen nt-rahmen" }, h("table", { class: "vl-tabelle nt-tabelle" }, h("thead", {}, gruppenZeile, monatsZeile, spaltenZeile), h("tbody", {}, zeilen, sichtbar ? durchschnittZeile(e, personen, gruppen, zeugnis, quartale.length) : null))),
    h("p", { class: "klein leise" }, "Zelle antippen zum Ändern · Spaltenkopf: Leistung bearbeiten · Ergebnis antippen: Berechnung ansehen und überschreiben · ✎ = überschrieben · vorl. = ohne schriftliche Leistung · grau = Vorschlag")
  );
}

/** „Durchschnitt Auswahl“ bei aktivem Filter (nur Anzeige; Gesamt, SoMi, schriftlich). */
function durchschnittZeile(e, personen, gruppen, zeugnis, quartalSpalten = 0) {
  const mittel = (f) => {
    const w = personen.map((p) => f(e.personen.get(p.id))).filter((x) => x !== null && x !== undefined);
    return w.length ? kurz(e, w.reduce((a0, x) => a0 + x, 0) / w.length) : "";
  };
  const zellen = [];
  for (const g of gruppen) {
    for (let i = 0; i < g.leistungen.length; i++) zellen.push(h("td", {}, ""));
    zellen.push(h("td", { class: "nt-ergebnis" }, mittel((r) => (g.id === "schriftlich" ? r.schriftlich.wert : r.bereiche[g.id].wert))));
  }
  zellen.push(h("td", { class: "nt-ergebnis" }, mittel((r) => r.somi.wert)), ...Array.from({ length: quartalSpalten }, () => h("td", {}, "")), h("td", { class: "nt-ergebnis nt-gesamt" }, mittel((r) => r.gesamt.wert)));
  if (zeugnis) zellen.push(h("td", {}, ""));
  return h("tr", { class: "nt-durchschnitt" }, h("th", { class: "vl-name", scope: "row" }, `Durchschnitt Auswahl (${personen.length})`), zellen);
}

/** Kleines Korrektur-Symbol mit Fortschritt im Spaltenkopf einer verfolgten Leistung. */
function korrekturMarke(z, l) {
  if (!korr.istVerfolgt(l)) return null;
  const f = korr.fortschritt(z, l);
  return h("small", { class: "nt-korrektur", title: l.korrektur.abgeschlossen ? "Korrektur abgeschlossen" : "Korrektur läuft" }, symbol("korrekturen"), ` ${f.korrigiert}/${f.gesamt}`);
}

function ergebnisZelle(e, p, teilId, t, zusatz, zeichne, lesen, stark = false) {
  const r = e.personen.get(p.id);
  const gesperrt = teilId === "gesamt" && r && r.gesperrt;
  const wert = gesperrt ? r.gesperrt.anzeige : t.wert === null || t.wert === undefined ? "" : kurz(e, t.wert);
  return h(
    "td",
    { class: "nt-ergebnis" + (stark ? " nt-gesamt" : "") },
    h(
      "button",
      { type: "button", class: "vl-zelle", onclick: () => detailPopup(e, p, teilId, zeichne, lesen), title: "Berechnung ansehen" },
      wert,
      gesperrt ? schloss(r) : null,
      !gesperrt && t.ueberschrieben ? h("span", { class: "nt-markierung", title: t.ueberschrieben.geaendert ? "überschrieben – berechnete Note hat sich geändert" : "überschrieben" }, t.ueberschrieben.geaendert ? " ✎•" : " ✎") : null,
      zusatz ? h("small", { class: "leise" }, zusatz) : null,
      t.wenigGrundlage ? h("small", { class: "leise", title: "wenig Grundlage" }, " ·") : null
    )
  );
}

// ---------- Einzelne Note ändern (Tabelle) ----------
export function notePopup(k, l, p, anker, zeichne) {
  const sekII = m.istSekII(k);
  const popup = oeffnePopup({ kicker: l.titel, titel: `${p.vorname} ${p.nachname}`, anker });
  const ein = () => ((m.kurs(tresor.daten(), k.id) && (tresor.daten().leistungen.find((x) => x.id === l.id) || {}).eintraege) || {})[p.id] || {};
  const setzen = (aenderung, text) =>
    notenAendern((d) => {
      m.pruefeKursBeschreibbar(d, k);
      const ld = d.leistungen.find((x) => x.id === l.id);
      // die EINE Schreibstelle (auch für den Korrekturtracker): Note, NB, nachschreiben
      if ("note" in aenderung && aenderung.note !== null && ld.korrektur) korr.noteSetzen(ld, p.id, aenderung.note);
      else n.eintragSetzen(ld, p.id, aenderung);
    }, text, () => (popup.schliessen(), zeichne()));
  // Die eine Notenauswahl: ein Tipp = fertige Note (Pop-up schließt erst danach)
  const e0 = ein();
  popup.fenster.classList.add("noten-popup");
  anhaengen(
    popup.koerper,
    e0.nb ? h("p", { class: "klein leise" }, "Zurzeit: NB – nicht bewertbar") : e0.nachschreiben && !e0.note ? h("p", { class: "klein leise" }, "Zurzeit: fehlt – schreibt nach") : null,
    notenAuswahl(sekII, e0.note ?? null, (w) => setzen({ note: w, nb: null, nachschreiben: null }, `${p.vorname}: ${w}${sekII ? " Punkte" : ""}`), {
      extras: {
        nachschreiben: () => setzen({ nachschreiben: !e0.nachschreiben, note: null, nb: null }, `${p.vorname}: ${e0.nachschreiben ? "nachschreiben zurückgenommen" : "nachschreiben"}`),
        nb: () => setzen({ nb: !e0.nb, note: null, nachschreiben: null }, `${p.vorname}: ${e0.nb ? "NB zurückgenommen" : "NB"}`),
        entfernen: () => setzen({ note: null, nb: null, nachschreiben: null }, `${p.vorname}: Note entfernt`),
      },
    })
  );
}

// ---------- Detailansicht einer Person mit Überschreiben ----------
/** gespraech = true: nur ansehen, ohne Gründe für Überschreibungen (Gesprächsansicht der Schülerseite). */
export function detailPopup(e, p, fokus, zeichne = () => {}, lesen = false, { gespraech = false } = {}) {
  if (gespraech) lesen = true;
  const z = tresor.daten();
  const r = e.personen.get(p.id);
  if (!r) return;
  const popup = oeffnePopup({ kicker: `${e.kurs.name} · ${zeitraumName(e.zeitraum)}`, titel: `${p.vorname} ${p.nachname}`, breit: true });
  const zeile = (name, wert) => h("li", {}, h("span", {}, name), h("span", { class: "wert" }, wert));
  const teilBlock = (teilId, titel, t, details) =>
    h(
      "section",
      { class: "nt-detail" + (teilId === fokus ? " fokus" : "") },
      h("div", { class: "nt-detail-kopf" }, h("strong", {}, titel), h("span", {}, t.wert === null || t.wert === undefined ? "keine Note" : lang(e, t.wert))),
      t.ueberschrieben
        ? h(
            "p",
            { class: "klein" },
            `✎ überschrieben (berechnet: ${t.berechnet === null || t.berechnet === undefined ? "keine" : lang(e, t.berechnet)})`,
            t.ueberschrieben.grund && !gespraech ? ` · Grund: ${t.ueberschrieben.grund}` : "",
            t.ueberschrieben.geaendert && !gespraech ? h("span", { class: "nt-hinweis" }, ` · berechnete Note hat sich geändert (damals ${t.ueberschrieben.damals})`) : ""
          )
        : null,
      details,
      lesen ? null : teilId === "gesamt" && r.gesperrt ? h("p", { class: "klein leise" }, "✎ Überschreiben: Erst Sperre aufheben.") : ueberschreibenLinks(e, p, teilId, t, popup, zeichne)
    );

  const blocks = [];
  // Nachtrag 11.12.: Halbjahr – die beiden Quartalsnoten als erste Zeile (so kommt die Halbjahresnote zustande)
  if (qu.quartaleVon(e.zeitraum))
    blocks.push(h("section", { class: "nt-detail nt-quartale" }, h("div", { class: "nt-detail-kopf" }, h("strong", {}, "Quartale"), h("span", {}, qu.quartaleText(z, e.kurs.id, e.zeitraum, p.id, { mitZeichen: !gespraech })))));
  // Schriftlich
  if ((Number(e.kurs.noten.schriftlich) || 0) > 0)
    blocks.push(
      teilBlock(
        "schriftlich",
        e.sekII ? "Klausuren" : "Schriftlich",
        r.schriftlich,
        r.schriftlich.zaehlt === false
          ? h("p", { class: "klein leise" }, `Belegung ${r.belegung || "fehlt"}: schreibt keine Klausuren – 100 % sonstige Mitarbeit.`)
          : h("ul", { class: "liste nt-liste" }, r.schriftlich.details.length ? r.schriftlich.details.map((d) => zeile(`${d.titel} (Gewicht ${d.gewicht})`, d.wert === null ? (d.eintrag && d.eintrag.nb ? "NB – zählt nicht" : d.eintrag && d.eintrag.nachschreiben ? "nachschreiben – zählt nicht" : "keine Note – zählt nicht") : eingabeText(d.eintrag.note))) : h("li", { class: "liste-leer" }, "Keine schriftliche Leistung im Zeitraum."))
      )
    );
  // Bereiche
  for (const b of e.bereiche) {
    const t = r.bereiche[b.id];
    const v = r.verteilung.find((x) => x.id === b.id);
    blocks.push(
      teilBlock(
        b.id,
        `${b.name} · ${v.zaehlt ? `zählt ${komma(v.wirklich)} %` : "zählt nicht (keine Note)"}${v.zaehlt && Math.abs(v.wirklich - v.gesetzt) > 0.01 ? ` (eingestellt ${v.gesetzt} %)` : ""}`,
        t,
        b.art === "muendlich"
          ? h("p", { class: "klein" }, t.anzahl ? `aus ${t.anzahl} Bewertungen der Schnellbewertung${t.wenigGrundlage ? " – wenig Grundlage" : ""}` : "Noch keine Bewertung in der Schnellbewertung.")
          : b.art === "eva"
            ? h("div", {}, h("p", { class: "klein" }, t.quote === null || t.quote === undefined ? "Noch kein Eintrag in den EVA-, OLZ- oder Hausaufgaben-Listen (leer zählt nicht)." : `Erfüllung ${komma(t.quote * 100)} % → Notenwert 6 − 5 × Quote`), h("ul", { class: "liste nt-liste" }, t.details.map((d) => zeile(`${d.titel} (Gewicht ${d.gewicht})`, kurz(e, d.wert)))))
            : h("ul", { class: "liste nt-liste" }, t.details.length ? t.details.map((d) => zeile(`${d.titel} (Gewicht ${d.gewicht})`, d.wert === null ? "zählt nicht" : eingabeText(d.eintrag.note))) : h("li", { class: "liste-leer" }, "Keine Leistung im Zeitraum."))
      )
    );
  }
  blocks.push(teilBlock("somi", "Sonstige Mitarbeit", r.somi, h("p", { class: "klein leise" }, "Gewichteter Durchschnitt der Bereiche mit Note. Leere Bereiche zählen nicht – ihr Anteil wird verteilt.")));
  blocks.push(
    teilBlock(
      "gesamt",
      "Gesamt",
      r.gesamt,
      h(
        "p",
        { class: "klein" },
        r.gesamt.anteilSchriftlich && !r.gesamt.vorlaeufig && !r.gesamt.ohneSomi ? `${komma(r.gesamt.anteilSchriftlich)} % schriftlich + ${komma(100 - r.gesamt.anteilSchriftlich)} % sonstige Mitarbeit` : "nur sonstige Mitarbeit",
        r.gesamt.vorlaeufig ? h("strong", {}, " · vorläufig, ohne schriftliche Leistung") : "",
        r.gesamt.ohneSomi ? " · ohne sonstige Mitarbeit" : "",
        r.vorschlag !== null ? ` · Zeugnisvorschlag: ${r.vorschlag}${e.sekII ? " P." : ""}` : "",
        r.gesamt.wert !== null && r.gesamt.wert !== undefined ? ` · Rundung: ${e.sekII ? "kaufmännisch" : `x,50 ${e.halbe === "zugunsten" ? "zugunsten" : "rechnerisch"}`}` : ""
      )
    )
  );
  // „Note eingetragen“: Sperren / Aufheben (in der Gesprächsansicht nur das Schloss, kein Abweichungshinweis)
  blocks.push(gespraech ? (r.gesperrt ? h("p", { class: "klein" }, symbol("schloss"), ` Note eingetragen: ${r.gesperrt.anzeige}`) : null) : sperrAbschnitt(e, p, r, { lesen, danach: () => (popup.schliessen(), zeichne()) }));
  popup.koerper.append(...blocks.filter(Boolean));
}

const komma = (x) => (Math.round(x * 10) / 10).toString().replace(".", ",");

function ueberschreibenLinks(e, p, teilId, t, popup, zeichne) {
  const bereich = h("div", { class: "aktionen" });
  const pfad = (d) => {
    d.ueberschreibungen = d.ueberschreibungen || {};
    const k = (d.ueberschreibungen[e.kurs.id] = d.ueberschreibungen[e.kurs.id] || {});
    const zr = (k[e.zeitraum] = k[e.zeitraum] || {});
    return (zr[p.id] = zr[p.id] || {});
  };
  const fertig = () => {
    popup.schliessen();
    zeichne();
  };
  function formular() {
    const wert = t.ueberschrieben ? t.ueberschrieben.wert : null;
    const grund = eingabe("text", t.ueberschrieben ? t.ueberschrieben.grund : "", { placeholder: "Grund (optional, nur für dich)", autocomplete: "off" });
    // Die eine Notenauswahl: Grund zuerst (optional), dann ein Tipp auf die Note = gespeichert
    ersetze(
      bereich,
      h(
        "div",
        { class: "formular nt-ueberschreiben" },
        grund,
        h("p", { class: "klein leise" }, "Tippe auf die neue Note – sie wird sofort gespeichert."),
        notenAuswahl(e.sekII, wert, (w) =>
          notenAendern((d) => {
            m.pruefeKursBeschreibbar(d, e.kurs);
            pfad(d)[teilId] = { wert: w, grund: grund.value.trim(), berechnet: n.wertKurz(e.sekII, t.berechnet, e.halbe) };
          }, "Note überschrieben", fertig)
        ),
        h("div", { class: "aktionen" }, textlink("Abbrechen", () => ersetze(bereich, links()), { pfeil: false, klasse: "textlink-leise" }))
      )
    );
  }
  const links = () => [
    textlink(t.ueberschrieben ? "Überschreibung ändern" : "Überschreiben", formular, { symbolName: "bearbeiten", pfeil: false, klasse: "textlink-leise" }),
    t.ueberschrieben
      ? textlink("Überschreibung entfernen", () =>
          notenAendern((d) => {
            m.pruefeKursBeschreibbar(d, e.kurs);
            delete pfad(d)[teilId];
          }, "Überschreibung entfernt", fertig), { pfeil: false, klasse: "textlink-warnung" })
      : null,
  ];
  ersetze(bereich, links());
  return bereich;
}

/** „+ eigener Typ“: Name, Bereich (schriftlich / Tests / Sonstige Leistungen), Gewichtung. */
function eigenerTypPopup(k, danach) {
  const popup = oeffnePopup({ kicker: "Leistungstyp", titel: "Eigener Typ" });
  const name = eingabe("text", "", { placeholder: "z. B. Hörverstehen", autocomplete: "off" });
  let bereich = "somi";
  const gewicht = eingabe("number", "1", { min: 0.5, max: 10, step: 0.5, inputmode: "decimal" });
  anhaengen(
    popup.koerper,
    feld("Name", name),
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Bereich"), chipAuswahl([["schriftlich", m.istSekII(k) ? "Klausuren (schriftlich)" : "schriftlich"], ["somi", "Tests"], ["sonstige", "Sonstige Leistungen"]], bereich, (w) => (bereich = w), { klasse: "chips-klein" })),
    feld("Standardgewichtung", gewicht)
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Anlegen", async () => {
      if (!name.value.trim()) return name.focus();
      let neu = null;
      await tresor.aendern((d) => void (neu = lt.typAnlegen(d, { name: name.value, stufe: lt.stufeVon(k), bereich, gewicht: Number(gewicht.value) || 1 })));
      popup.schliessen();
      danach(neu);
    }, { symbolName: "hinzufuegen" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  name.focus({ preventScroll: true });
}

// ---------- Zeugnisnote ----------
function zeugnisPopup(e, p, anker, zeichne) {
  const r = e.personen.get(p.id);
  const popup = oeffnePopup({ kicker: `Zeugnis · ${zeitraumName(e.zeitraum)}`, titel: `${p.vorname} ${p.nachname}`, anker });
  const setzen = (wert, text) =>
    notenAendern((d) => {
      m.pruefeKursBeschreibbar(d, e.kurs);
      d.zeugnis = d.zeugnis || {};
      const k = (d.zeugnis[e.kurs.id] = d.zeugnis[e.kurs.id] || {});
      const hj = (k[e.zeitraum] = k[e.zeitraum] || {});
      if (wert === null) delete hj[p.id];
      else hj[p.id] = wert;
    }, text, () => (popup.schliessen(), zeichne()));
  anhaengen(
    popup.koerper,
    h("p", {}, r.vorschlag !== null ? `Vorschlag: ${r.vorschlag}${e.sekII ? " Punkte" : ""} (aus ${lang(e, r.gesamt.wert)})` : "Noch kein Vorschlag (keine Noten im Zeitraum)."),
    r.zeugnis !== null ? h("p", { class: "klein" }, `Festgelegt: ${r.zeugnis}`) : null,
    // Die eine Notenauswahl, nur ganze Noten (Zeugnisse haben keine Tendenzen); gespeichert wird wie bisher eine Zahl
    notenAuswahl(e.sekII, r.zeugnis, (w) => setzen(Number(w), `Zeugnisnote ${w}`), { ganze: true })
  );
  popup.fenster.classList.add("noten-popup");
  anhaengen(
    popup.fuss,
    r.vorschlag !== null && r.zeugnis !== r.vorschlag ? knopfHaupt("Vorschlag übernehmen", () => setzen(r.vorschlag, `Zeugnisnote ${r.vorschlag} übernommen`)) : null,
    r.zeugnis !== null ? textlink("Zeugnisnote entfernen", () => setzen(null, "Zeugnisnote entfernt"), { pfeil: false, klasse: "textlink-warnung" }) : null
  );
}

function alleUebernehmen(e, zeichne) {
  const offen = [...e.personen.entries()].filter(([, r]) => r.zeugnis === null && r.vorschlag !== null);
  const popup = oeffnePopup({ kicker: `Zeugnis · ${zeitraumName(e.zeitraum)}`, titel: "Alle Vorschläge übernehmen?" });
  popup.koerper.append(
    h("p", {}, offen.length ? `${offen.length} Vorschläge werden als Zeugnisnote übernommen. Bereits festgelegte Zeugnisnoten bleiben unverändert.` : "Es gibt keine offenen Vorschläge."),
    h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt. Du kannst jede Note danach einzeln ändern.")
  );
  if (offen.length)
    anhaengen(
      popup.fuss,
      knopfHaupt("Alle übernehmen", async () => {
        try {
          await tresor.sicherungspunktAnlegen("Vor „Vorschläge für alle übernehmen“");
        } catch (f) {
          protokolliere("Sicherungspunkt", f);
        }
        await notenAendern((d) => {
          m.pruefeKursBeschreibbar(d, e.kurs);
          d.zeugnis = d.zeugnis || {};
          const k = (d.zeugnis[e.kurs.id] = d.zeugnis[e.kurs.id] || {});
          const hj = (k[e.zeitraum] = k[e.zeitraum] || {});
          for (const [pid, r] of offen) hj[pid] = r.vorschlag;
        }, `${offen.length} Zeugnisnoten übernommen`, () => (popup.schliessen(), zeichne()));
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
}

// =====================================================================
// Gewichtung des Kurses
// =====================================================================
export function gewichtungPopup(k, zeichne) {
  const z = tresor.daten();
  const sekII = m.istSekII(k);
  const vorlage = structuredClone(k.noten);
  const popup = oeffnePopup({ kicker: k.name, titel: "Gewichtung", breit: true });
  const hatLeistungen = (id) => (z.leistungen || []).some((l) => l.kurs === k.id && l.bereich === id);
  // Nachtrag 16.12.: Projekte, Präsentationen … die noch unter „Tests“ liegen – beim Speichern verschieben.
  const falsch = lt.falschEinsortiert(z, k);
  let verschieben = false;

  function zeichneInhalt() {
    const sichtbar = vorlage.bereiche.filter((b) => !b.ausgeblendet);
    const summe = sichtbar.reduce((s, b) => s + (Number(b.prozent) || 0), 0);
    const schriftFeld = eingabe("number", String(vorlage.schriftlich), { min: 0, max: 100, inputmode: "numeric", "aria-label": "Anteil schriftlich in Prozent", oninput: (ev) => ((vorlage.schriftlich = Math.max(0, Math.min(100, Number(ev.target.value) || 0))), beispiel()) });
    const beispielText = h("p", { class: "klein leise" });
    function beispiel() {
      const s = vorlage.schriftlich;
      beispielText.textContent = s === 0 ? "Die Gesamtnote besteht nur aus der sonstigen Mitarbeit." : `Beispiel: ${sekII ? "Klausuren 9 P. und SoMi 12 P." : "Schriftlich 3,0 und SoMi 2,0"} ergeben ${sekII ? komma((s / 100) * 9 + (1 - s / 100) * 12) + " P." : komma((s / 100) * 3 + (1 - s / 100) * 2)}.`;
    }
    beispiel();
    ersetze(
      popup.koerper,
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, `${sekII ? "Klausuren" : "Schriftliche Leistungen"} – Anteil an der Gesamtnote`),
        h("div", { class: "eingabe-mit-knopf" }, schriftFeld, h("span", {}, "%"), h("span", { class: "klein leise" }, `Sonstige Mitarbeit: ${100 - vorlage.schriftlich} %`)),
        sekII ? h("span", { class: "klein leise" }, "Wer keine Klausuren schreibt (Standard: GKM), zählt automatisch zu 100 % sonstige Mitarbeit.") : null,
        beispielText
      ),
      h("span", { class: "feld-name" }, "Bereiche der sonstigen Mitarbeit"),
      h(
        "ul",
        { class: "liste nt-bereiche" },
        vorlage.bereiche.map((b) =>
          h(
            "li",
            { class: b.ausgeblendet ? "ausgeblendet" : "" },
            b.art === "muendlich" ? h("span", {}, b.name, h("br"), h("small", { class: "leise" }, "automatisch aus der Schnellbewertung")) : b.art === "eva" ? h("span", {}, b.name, h("br"), h("small", { class: "leise" }, "automatisch aus den Listen (EVA, OLZ, Hausaufgaben)")) : b.sonstige ? h("span", {}, eingabe("text", b.name, { "aria-label": "Name des Bereichs", oninput: (ev) => (b.name = ev.target.value) }), h("small", { class: "leise" }, "Projekte, Präsentationen, Portfolios …")) : eingabe("text", b.name, { "aria-label": "Name des Bereichs", oninput: (ev) => (b.name = ev.target.value) }),
            h("span", { class: "eingabe-mit-knopf" }, eingabe("number", String(b.prozent), { min: 0, max: 100, inputmode: "numeric", disabled: b.ausgeblendet, "aria-label": `${b.name} in Prozent`, onchange: (ev) => ((b.prozent = Math.max(0, Math.min(100, Number(ev.target.value) || 0))), zeichneInhalt()) }), "%"),
            h(
              "span",
              { class: "aktionen" },
              b.art === "muendlich" || b.art === "eva" ? null : textlink(b.ausgeblendet ? "einblenden" : "ausblenden", () => ((b.ausgeblendet = !b.ausgeblendet), zeichneInhalt()), { pfeil: false, klasse: "textlink-leise" }),
              b.art === "muendlich" || b.art === "eva" || b.sonstige || hatLeistungen(b.id) ? null : textlink("löschen", () => ((vorlage.bereiche = vorlage.bereiche.filter((x) => x !== b)), zeichneInhalt()), { pfeil: false, klasse: "textlink-warnung" })
            )
          )
        )
      ),
      falsch.length && vorlage.bereiche.some((b) => b.sonstige)
        ? hinweis(
            h(
              "span",
              {},
              verschieben
                ? `${falsch.length === 1 ? "1 Leistung wird" : `${falsch.length} Leistungen werden`} beim Speichern nach „${vorlage.bereiche.find((b) => b.sonstige).name}“ verschoben. Bitte die Prozente prüfen. `
                : `${falsch.length === 1 ? "1 Leistung" : `${falsch.length} Leistungen`} (${[...new Set(falsch.map((l) => (lt.typ(z, l.typ) || {}).name).filter(Boolean))].join(", ")}) ${falsch.length === 1 ? "liegt" : "liegen"} noch unter ${[...new Set(falsch.map((l) => (vorlage.bereiche.find((b) => b.id === l.bereich) || {}).name).filter(Boolean))].join(", ") || "einem anderen Bereich"}. `,
              textlink(verschieben ? "doch nicht verschieben" : `nach „${vorlage.bereiche.find((b) => b.sonstige).name}“ verschieben`, () => ((verschieben = !verschieben), zeichneInhalt()), { pfeil: false })
            ),
            { art: "hinweis-butter" }
          )
        : null,
      h("p", { class: "nt-summe" + (summe === 100 ? "" : " falsch") }, `Summe: ${summe} %`, summe === 100 ? " ✓" : " – muss 100 % ergeben"),
      h(
        "div",
        { class: "aktionen" },
        textlink("Ausgleichen (auf 100 %)", () => {
          if (!summe) return;
          let rest = 100;
          sichtbar.forEach((b, i) => {
            const neu = i === sichtbar.length - 1 ? rest : Math.round(((Number(b.prozent) || 0) / summe) * 100);
            b.prozent = neu;
            rest -= neu;
          });
          zeichneInhalt();
        }, { pfeil: false, klasse: "textlink-leise" }),
        textlink("Vorschlag: mündlich 60 %, Rest gleich verteilt", () => {
          const andere = sichtbar.filter((b) => b.art !== "muendlich");
          let rest = andere.length ? 40 : 0;
          for (const b of sichtbar) if (b.art === "muendlich") b.prozent = andere.length ? 60 : 100;
          andere.forEach((b, i) => {
            const neu = i === andere.length - 1 ? rest : Math.round(40 / andere.length);
            b.prozent = neu;
            rest -= neu;
          });
          zeichneInhalt();
        }, { pfeil: false, klasse: "textlink-leise" })
      ),
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, "Bereich hinzufügen"),
        h(
          "div",
          { class: "chips chips-klein" },
          VORSCHLAEGE.filter((v) => !vorlage.bereiche.some((b) => b.name === v || (v === "Sonstige Leistungen" && b.sonstige))).map((v) => h("button", { type: "button", class: "chip", onclick: () => (vorlage.bereiche.push({ id: m.neueId(), name: v, prozent: 0, art: "frei", ...(v === "Sonstige Leistungen" ? { sonstige: true } : {}), ausgeblendet: false }), zeichneInhalt()) }, "+ " + v)),
          h("button", { type: "button", class: "chip", onclick: () => (vorlage.bereiche.push({ id: m.neueId(), name: "Eigener Bereich", prozent: 0, art: "frei", ausgeblendet: false }), zeichneInhalt()) }, "+ eigener Bereich")
        )
      ),
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, "Jahreszeugnis: Was geht in die Berechnung des 2. Halbjahres ein?"),
        chipAuswahl([["hj2", "nur 2. Halbjahr"], ["jahr", "ganzes Schuljahr"]], vorlage.jahr || "hj2", (w) => (vorlage.jahr = w), { klasse: "chips-klein" })
      )
    );
    ersetze(
      popup.fuss,
      knopfHaupt("Gewichtung speichern", async () => {
        const s = vorlage.bereiche.filter((b) => !b.ausgeblendet).reduce((x, b) => x + (Number(b.prozent) || 0), 0);
        if (s !== 100) return meldung("Die Bereiche müssen zusammen 100 % ergeben.", { fehler: true });
        if (vorlage.bereiche.some((b) => !b.name.trim())) return meldung("Jeder Bereich braucht einen Namen.", { fehler: true });
        try {
          await tresor.aendern((d) => {
            m.pruefeKursBeschreibbar(d, k);
            d.kurse.find((x) => x.id === k.id).noten = vorlage;
            const so = vorlage.bereiche.find((b) => b.sonstige);
            if (verschieben && so && !so.ausgeblendet) {
              const ids = new Set(falsch.map((l) => l.id));
              for (const l of d.leistungen || []) if (ids.has(l.id)) l.bereich = so.id;
            }
          });
        } catch (f) {
          protokolliere("Gewichtung", f);
          return meldung("Das hat nicht geklappt.", { fehler: true });
        }
        popup.schliessen();
        meldung("Gewichtung gespeichert.");
        zeichne();
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }
  zeichneInhalt();
}

// =====================================================================
// Leistung anlegen / bearbeiten / löschen
// =====================================================================
function leistungMenue(anker, k, l, zeichne) {
  aktionsMenue(anker, l.titel, [
    { text: "Noten eintragen", symbolName: "bearbeiten", aktion: () => (location.hash = `#/leistung/${l.id}`) },
    l.bereich === "schriftlich"
      ? korr.istVerfolgt(l)
        ? { text: "Korrektur öffnen", symbolName: "korrekturen", aktion: () => (location.hash = `#/korrekturen/${l.id}`) }
        : { text: "Als Korrektur verfolgen", symbolName: "korrekturen", aktion: () => korrekturAnlegenPopup({ kursId: k.id, leistungId: l.id }) }
      : null,
    { text: "Leistung bearbeiten", symbolName: "einstellungen", aktion: () => leistungPopup(k, l, zeichne) },
    { text: "Leistung löschen", symbolName: "loeschen", warnung: true, aktion: () => leistungLoeschen(k, l, zeichne) },
  ]);
}

export function leistungPopup(k, l, zeichne) {
  const sekII = m.istSekII(k);
  const popup = oeffnePopup({ kicker: k.name, titel: l ? "Leistung bearbeiten" : "Neue Leistung" });
  const bereiche = [...((Number(k.noten.schriftlich) || 0) > 0 ? [["schriftlich", sekII ? "Klausur" : "Klassenarbeit (schriftlich)"]] : []), ...k.noten.bereiche.filter((b) => b.art !== "muendlich" && b.art !== "eva" && !b.ausgeblendet).map((b) => [b.id, b.name])];
  let bereich = l ? l.bereich : bereiche[0] ? bereiche[0][0] : null;
  let typId = l ? l.typ || "" : "";
  const titel = eingabe("text", l ? l.titel : "", { placeholder: "z. B. Klassenarbeit 2 oder Vokabeltest Unit 3", autocomplete: "off" });
  const datum = eingabe("date", l ? l.datum : heuteIso());
  const gewicht = eingabe("number", String(l ? l.gewicht : 1), { min: 0.5, max: 10, step: 0.5, inputmode: "decimal" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  // Leistungstyp (Nachtrag 09.12.): setzt Bereich und Gewichtung vor – beides bleibt änderbar
  const bereichOrt = h("div", {});
  const zeichneBereich = () =>
    ersetze(bereichOrt, bereiche.length ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Bereich"), chipAuswahl(bereiche, bereich, (w) => (bereich = w), { klasse: "chips-klein" })) : hinweis("Es gibt noch keinen Bereich für Einzelleistungen. Lege unter „Gewichtung“ einen Bereich an."));
  zeichneBereich();
  const typWahl = h("select", { class: "nr-auswahl-kompakt", "aria-label": "Leistungstyp" });
  const typOptionen = () => {
    const zd = tresor.daten();
    ersetze(
      typWahl,
      h("option", { value: "" }, "ohne Typ"),
      lt.typenFuer(zd, k).map((t) => h("option", { value: t.id, selected: t.id === typId }, t.name)),
      typId && !lt.typenFuer(zd, k).some((t) => t.id === typId) && lt.typ(zd, typId) ? h("option", { value: typId, selected: true }, lt.typ(zd, typId).name) : null,
      h("option", { value: "__eigen" }, "+ eigener Typ …"),
      l ? null : h("option", { value: "__vergeben" }, sekII ? "Quartals-/Halbjahresnote (bereits vergeben) …" : "Quartals-/Halbjahresnote (bereits vergeben) …")
    );
  };
  typOptionen();
  typWahl.addEventListener("change", () => {
    const w = typWahl.value;
    if (w === "__vergeben") {
      popup.schliessen();
      return uebernahmePopup(k, zeichne);
    }
    if (w === "__eigen") {
      typWahl.value = typId;
      return eigenerTypPopup(k, (neu) => {
        typId = neu.id;
        typOptionen();
        typAnwenden(neu);
      });
    }
    typId = w;
    const t = lt.typ(tresor.daten(), w);
    if (t) typAnwenden(t);
  });
  function typAnwenden(t) {
    const b0 = lt.bereichFuer(k, t);
    if (b0 && bereiche.some(([id]) => id === b0)) bereich = b0;
    gewicht.value = String(t.gewicht || 1);
    if (!titel.value.trim()) titel.value = t.name;
    zeichneBereich();
  }
  popup.koerper.append(
    h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Leistungstyp"), typWahl),
    bereichOrt,
    feld("Titel", titel),
    h("div", { class: "formular-zeile" }, feld("Datum (bestimmt den Zeitraum)", datum), feld("Gewicht", gewicht, "Standard 1, z. B. 2 für einen großen Test")),
    status
  );
  anhaengen(
    popup.fuss,
    knopfHaupt(l ? "Speichern" : "Anlegen und Noten eintragen", async () => {
      if (!bereich) return (status.textContent = "Bitte einen Bereich wählen.");
      if (!titel.value.trim()) return (status.textContent = "Bitte einen Titel eingeben.");
      if (!datum.value) return (status.textContent = "Bitte ein Datum wählen.");
      const g = Number(gewicht.value) || 1;
      const id = l ? l.id : m.neueId();
      try {
        await tresor.aendern((d) => {
          m.pruefeKursBeschreibbar(d, k);
          d.leistungen = d.leistungen || [];
          const typ = typId && !typId.startsWith("__") ? typId : undefined;
          if (l) {
            const ziel = d.leistungen.find((x) => x.id === l.id);
            Object.assign(ziel, { bereich, titel: titel.value.trim(), datum: datum.value, gewicht: g });
            if (typ) ziel.typ = typ;
            else delete ziel.typ;
          } else d.leistungen.push({ id, kurs: k.id, bereich, titel: titel.value.trim(), datum: datum.value, gewicht: g, eintraege: {}, ...(typ ? { typ } : {}) });
        });
      } catch (f) {
        protokolliere("Leistung", f);
        return (status.textContent = "Das hat nicht geklappt.");
      }
      popup.schliessen();
      if (l) zeichne();
      else location.hash = `#/leistung/${id}`;
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  titel.focus({ preventScroll: true });
}

function leistungLoeschen(k, l, zeichne) {
  const anzahl = Object.values(l.eintraege || {}).filter((e) => eingabeText(e.note)).length;
  const popup = oeffnePopup({ kicker: k.name, titel: "Leistung löschen?" });
  anhaengen(
    popup.koerper,
    h("p", {}, `„${l.titel}“ vom ${m.datumDeutsch(l.datum)} wird gelöscht.`),
    hinweis(`${anzahl === 1 ? "Eine eingetragene Note geht" : `${anzahl} eingetragene Noten gehen`} damit verloren. Vorher wird automatisch ein Sicherungspunkt angelegt.`, { art: "hinweis-warm" }),
    korr.istVerfolgt(l) ? hinweis("Die zugehörige Korrektur (Korrekturstände, Aufgabenpunkte, Rückgabetermin) wird mitgelöscht.", { art: "hinweis-warm" }) : null
  );
  const knopf = knopfHaupt("Leistung endgültig löschen", async () => {
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Löschen einer Leistung");
      await tresor.aendern((d) => {
        m.pruefeKursBeschreibbar(d, k);
        d.leistungen = d.leistungen.filter((x) => x.id !== l.id);
      });
    } catch (f) {
      protokolliere("Leistung löschen", f);
      knopf.disabled = false;
      return meldung("Das hat nicht geklappt. Es wurde nichts gelöscht.", { fehler: true });
    }
    popup.schliessen();
    meldung("Leistung gelöscht.");
    zeichne();
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

// =====================================================================
// Schnelleingabe (#/leistung/<id>)
// =====================================================================
export function zeigeSchnelleingabe(ziel, { param }) {
  const z = tresor.daten();
  const l0 = (z.leistungen || []).find((x) => x.id === param);
  if (!l0) return anhaengen(ziel, ueberschrift("Leistung", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diese Leistung gibt es nicht mehr.")));
  const k = m.kurs(z, l0.kurs);
  const sekII = m.istSekII(k);
  const lesen = m.kursNurLesen(z, k);
  const bereichName = l0.bereich === "schriftlich" ? (sekII ? "Klausur" : "Klassenarbeit") : (k.noten.bereiche.find((b) => b.id === l0.bereich) || {}).name || "Leistung";
  const status = h("p", { class: "sb-status" });
  const liste = h("ul", { class: "sb-liste ne-liste" });
  const statistik = h("div", {});
  document.title = `${l0.titel} · Grade Garden`;

  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink(`Zur Notentabelle ${k.name}`, () => (location.hash = `#/noten/${k.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    h(
      "section",
      { class: `karte kurs-kopf kf-${k.farbe}` },
      h("div", { class: "kurs-kopf-oben" }, ueberschrift(`${bereichName} · ${m.datumDeutsch(l0.datum)}${l0.gewicht !== 1 ? ` · Gewicht ${l0.gewicht}` : ""}`, l0.titel), lesen ? null : h("button", { type: "button", class: "symbolknopf", "aria-label": "Leistung bearbeiten", onclick: () => leistungPopup(k, l0, () => neuZeichnenAnOrt()) }, symbol("bearbeiten")))
    ),
    h("div", { class: "sb-zeile" }, chipAuswahl([["alpha", "alphabetisch"], ["sitzplan", "nach Sitzplan"]], auswahl.sortierung, (w) => ((auswahl.sortierung = w), zeichne()), { klasse: "chips-klein" }), status),
    liste,
    statistik
  );

  function zeichne() {
    const zd = tresor.daten();
    const l = zd.leistungen.find((x) => x.id === param);
    if (!l) return;
    let personen = m.personenSortiert(m.mitgliederVon(zd, k.id));
    if (auswahl.sortierung === "sitzplan") {
      const sp = sitzplanFuer(k.id);
      if (sp.status === "ok") {
        const rang = sitzReihenfolge(sp, blickrichtung());
        const r = (p) => (rang.has(p.id) ? rang.get(p.id) : 1e6);
        personen = [...personen].sort((a, b) => r(a) - r(b));
      }
    }
    // Wer schreibt mit? – die EINE Personenauswahl (auch vom Korrekturtracker genutzt)
    const teilnahme = n.schriftlichTeilnehmer(zd, k.id);
    const mitIds = new Set(teilnahme.mit.map((p) => p.id));
    const fehltBelegung = new Set(teilnahme.belegungFehlt.map((p) => p.id));
    const zaehltNicht = (p) => sekII && l.bereich === "schriftlich" && !mitIds.has(p.id);
    let eingetragen = 0, nach = 0, nb = 0, gesamt = 0;
    for (const p of personen) {
      if (zaehltNicht(p)) continue;
      gesamt += 1;
      const e = l.eintraege[p.id] || {};
      if (eingabeText(e.note)) eingetragen += 1;
      else if (e.nachschreiben) nach += 1;
      if (e.nb) nb += 1;
    }
    ersetze(status, `${eingetragen} von ${gesamt} eingetragen · ${nach} nachschreiben · ${nb} NB`);

    const speichern = (p, aenderung, text) =>
      notenAendern((d) => {
        m.pruefeKursBeschreibbar(d, k);
        const ld = d.leistungen.find((x) => x.id === l.id);
        if ("note" in aenderung && aenderung.note !== null && ld.korrektur) korr.noteSetzen(ld, p.id, aenderung.note);
        else n.eintragSetzen(ld, p.id, aenderung);
      }, text, zeichne);

    ersetze(
      liste,
      personen.map((p) => {
        const e = l.eintraege[p.id] || {};
        if (zaehltNicht(p)) return h("li", { class: "fehlt" }, h("span", { class: "sb-name" }, h("span", {}, h("strong", {}, p.nachname), `, ${p.vorname}`)), h("span", { class: "klein leise" }, fehltBelegung.has(p.id) ? "Belegung fehlt – bitte im Kurs festlegen" : "schreibt keine Klausur (Belegung)"));
        return h(
          "li",
          {},
          h("span", { class: "sb-name" }, h("span", {}, h("strong", {}, p.nachname), `, ${p.vorname}`), e.nb ? h("span", { class: "klassen-marke" }, "NB") : null, e.nachschreiben && !eingabeText(e.note) ? h("span", { class: "nt-offen" }, "nachschreiben") : null, e.notiz ? h("span", { class: "klein leise", title: e.notiz }, "Notiz") : null),
          e.nb
            ? h("span", { class: "klein leise" }, "nicht bewertbar")
            : notenKnopf(sekII, e.note ?? null, {
                titel: `${p.vorname} ${p.nachname}`,
                kicker: l.titel,
                gesperrt: lesen,
                beiWahl: (w) => speichern(p, { note: w, nb: null, nachschreiben: null }, `${p.vorname}: ${w}${sekII ? " Punkte" : ""}`),
                extras: {
                  nachschreiben: () => speichern(p, { nachschreiben: true, note: null, nb: null }, `${p.vorname}: nachschreiben`),
                  nb: () => speichern(p, { nb: true, note: null, nachschreiben: null }, `${p.vorname}: NB`),
                  entfernen: () => speichern(p, { note: null, nb: null, nachschreiben: null }, `${p.vorname}: Note entfernt`),
                },
              }),
          lesen
            ? null
            : h(
                "button",
                {
                  type: "button",
                  class: "symbolknopf",
                  "aria-label": `Weitere Möglichkeiten: ${p.vorname} ${p.nachname}`,
                  onclick: (ev) =>
                    aktionsMenue(ev.currentTarget, `${p.vorname} ${p.nachname}`, [
                      { text: e.nb ? "NB zurücknehmen" : "NB – nicht bewertbar", symbolName: "schliessen", aktion: () => speichern(p, { nb: !e.nb, note: null, nachschreiben: null }, `${p.vorname}: ${e.nb ? "NB zurückgenommen" : "NB"}`) },
                      { text: e.nachschreiben ? "Nachschreiben zurücknehmen" : "fehlt – nachschreiben", symbolName: "uhr", aktion: () => speichern(p, { nachschreiben: !e.nachschreiben, note: null, nb: null }, `${p.vorname}: ${e.nachschreiben ? "zurückgenommen" : "nachschreiben"}`) },
                      { text: e.notiz ? "Notiz ändern" : "Notiz", symbolName: "bearbeiten", aktion: () => notizPopup(p, e.notiz || "", (t) => speichern(p, { notiz: t }, `${p.vorname}: Notiz gespeichert`)) },
                    ]),
                },
                symbol("mehr")
              )
        );
      })
    );

    // Notenspiegel und Durchschnitt (Klassenarbeiten / Klausuren)
    if (l.bereich === "schriftlich") {
      const s = n.notenspiegel(zd, l);
      ersetze(
        statistik,
        h(
          "section",
          { class: "karte" },
          ueberschrift("Statistik", "Notenspiegel", "h2"),
          h("div", { class: "notenspiegel" }, s.reihen.map(([r, a]) => h("div", { class: "ns-spalte" }, h("span", { class: "ns-balken", style: `height:${s.anzahl ? Math.max(4, (a / s.anzahl) * 120) : 4}px` }), h("strong", {}, String(a)), h("small", {}, sekII ? r + " P." : r)))),
          h("p", {}, s.durchschnitt === null ? "Noch keine Noten." : `Durchschnitt: ${sekII ? komma(s.durchschnitt) + " P." : (Math.round(s.durchschnitt * 100) / 100).toFixed(2).replace(".", ",")} · ${s.anzahl} Noten`)
        )
      );
    } else statistik.replaceChildren();
  }

  function notizPopup(p, text, speichern) {
    const popup = oeffnePopup({ kicker: "Notiz", titel: `${p.vorname} ${p.nachname}` });
    const feldText = h("textarea", { rows: "3", "data-wachsen": true, placeholder: "kurze Notiz (nur für dich)" });
    feldText.value = text;
    popup.koerper.append(feldText);
    anhaengen(popup.fuss, knopfHaupt("Speichern", () => (popup.schliessen(), speichern(feldText.value.trim()))), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  zeichne();
}
