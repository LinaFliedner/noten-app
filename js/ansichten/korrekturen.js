// Korrekturtracker:
//   #/korrekturen              Übersicht (offene Korrekturen nach Rückgabetermin, Nachschreiben) + Knopf „Archiv“
//   #/korrekturen/archiv       Archiv der abgeschlossenen Korrekturen (Nachtrag 17.12.; abgeschlossen === true)
//   #/korrekturen/<Leistung>   eine Korrektur: Liste links, Eingabe rechts
// Eine Korrektur IST die schriftliche Leistung aus der Notenverwaltung (keine Kopie). Noten, NB und
// „nachschreiben“ werden nur über die gemeinsame Schreibstelle (noten.eintragSetzen / korrekturen.*) geändert.
// Gespeichert wird einmal pro Eingabe, mit Rückgängig – nie beim Öffnen oder Blättern.
import * as mk from "../funktionen/merkmale.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, chipAuswahl, schalter } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { aufgabenUebergeben } from "./teacherworkspace.js";
import { korrekturTracker, korrekturVorschau, vorschauReihenfolge, stapelBenoten } from "../funktionen/korrekturtracker.js";
import { jetzt, datumKurz } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { ziehenAktivieren } from "../kern/ziehen.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as korr from "../speicher/korrekturen.js";
import * as bw from "../speicher/bewertung.js";
import * as tw from "../speicher/tw.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { ohneSchuljahr } from "./kurse.js";
import { notenAuswahl, notenAendern } from "../funktionen/notenauswahl.js";
import { wordTabelleKopieren, wordEinstellungen } from "../funktionen/wordtabelle.js";
import { langDruck } from "../funktionen/journal.js";
import { wordZeilen as nrWordZeilen } from "../speicher/notenrechner.js";
import { druckVorschau } from "../funktionen/druckvorschau.js";

const heuteIso = () => m.isoDatum(jetzt());
const komma = (x, stellen = 1) => (Math.round(x * 10 ** stellen) / 10 ** stellen).toString().replace(".", ",");
const wochentag = (iso) => ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][m.ausIso(iso).getDay()];
const notenText = (sekII, note) => (note === undefined || note === null || note === "" ? "" : sekII ? `${note} P.` : String(note));

const wahl = { reiter: "offen", sortierung: "alpha", person: null, leistung: null };
const archivWahl = { sj: null, kurs: "", quartal: "", suche: "" };
tresor.beiSperre(() => (Object.assign(wahl, { reiter: "offen", sortierung: "alpha", person: null, leistung: null }), Object.assign(archivWahl, { sj: null, kurs: "", quartal: "", suche: "" })));
const imArchiv = (l) => !!(l && l.korrektur && l.korrektur.abgeschlossen === true);
/** Knopf/Link „Archiv · 7“ (kurs: nur dieser Kurs). */
function archivKnopf(anzahl, { kursId = "", klein = false } = {}) {
  const oeffnen = () => (Object.assign(archivWahl, { kurs: kursId, quartal: "", suche: "" }), (location.hash = "#/korrekturen/archiv"));
  return klein
    ? textlink(`Archiv (${anzahl})`, oeffnen, { symbolName: "archiv", pfeil: false, klasse: "textlink-leise" })
    : h("button", { type: "button", class: "knopf-haupt kt-archiv-knopf", onclick: oeffnen, "aria-label": `Archiv, ${anzahl} abgeschlossene Korrekturen` }, symbol("archiv"), `Archiv · ${anzahl}`);
}

export function zeigeKorrekturen(ziel, { param, neuZeichnen }) {
  if (param === "archiv") return archivSeite(ziel, neuZeichnen);
  if (param) return korrekturSeite(ziel, param, neuZeichnen);
  return uebersicht(ziel, neuZeichnen);
}

// =====================================================================
// Rückgabe-Text und Karten
// =====================================================================
export function rueckgabeText(z, l) {
  const t = korr.termin(z, l, heuteIso());
  if (!t) return "ohne Rückgabetermin";
  const datum = `${wochentag(t.rueckgabe)}, ${m.tagMonat(t.rueckgabe)}`;
  if (t.ueberfaellig) return `Rückgabe war ${datum} · überfällig`;
  if (t.nochTage < 0) return `Rückgabe war ${datum}`;
  if (t.heute) return `Rückgabe heute (${datum})`;
  return `Rückgabe ${datum} · noch ${t.nochTage === 1 ? "1 Tag" : `${t.nochTage} Tage`}`;
}

function nachschreibOffen(z, l) {
  return korr.fortschritt(z, l).nachschreiben;
}

/** Karte einer Korrektur (Übersicht und Startseite). */
export function korrekturKarte(z, l, { klein = false } = {}) {
  const k = m.kurs(z, l.kurs);
  const f = korr.fortschritt(z, l);
  const t = korr.termin(z, l, heuteIso());
  const nach = f.nachschreiben;
  return h(
    "a",
    { class: `kurs-karte kt-karte kf-${k.farbe}` + (klein ? " kt-karte-klein" : ""), href: `#/korrekturen/${l.id}` },
    h("span", { class: "kurs-karte-name" }, l.titel),
    h("span", { class: "kurs-karte-art" }, `${k.name} · geschrieben ${m.tagMonat(l.datum)}`),
    h("span", { class: "kt-balken", "aria-hidden": "true" }, h("span", { class: "kt-balken-fuellung", style: `width:${f.gesamt ? Math.round(((f.korrigiert + f.nb) / f.gesamt) * 100) : 0}%` })),
    h(
      "span",
      { class: "kurs-karte-fuss" },
      h("span", {}, `${f.korrigiert}/${f.gesamt} korrigiert`),
      h("span", {}, rueckgabeText(z, l).replace(" · überfällig", "")),
      t && t.ueberfaellig ? h("span", { class: "ohne-platz-marke" }, "überfällig") : null,
      nach ? h("span", { class: "ohne-platz-marke" }, `${nach} nachschreiben${l.korrektur.abgeschlossen === "nachschreiben" ? " offen" : ""}`) : null
    )
  );
}

// =====================================================================
// Übersicht
// =====================================================================
function uebersicht(ziel, neuZeichnen) {
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Korrekturen");
  const z = tresor.daten();
  const offen = korr.offeneKorrekturen(z, sj.id);
  const fertig = korr.korrekturenIm(z, sj.id).filter((l) => l.korrektur.abgeschlossen === true);
  const nach = korr.nachschreiber(z, sj.id);
  anhaengen(
    ziel,
    h("div", { class: "seitenkopf" }, ueberschrift("Korrekturen", "Was noch auf dem Stapel liegt"), h("div", { class: "aktionen kt-kopf-knoepfe" }, archivKnopf(fertig.length), sj.archiviert ? null : knopfHaupt("Korrektur", () => korrekturAnlegenPopup({}), { symbolName: "hinzufuegen" }))),
    h("div", { class: "aktionen" }, chipAuswahl([["offen", `Offen (${offen.length})`], ["nachschreiben", `Nachschreiben (${nach.length})`]], wahl.reiter, (w) => ((wahl.reiter = w), neuZeichnen()), { beschriftung: "Ansicht", klasse: "chips-klein" }))
  );
  if (wahl.reiter === "nachschreiben") {
    anhaengen(
      ziel,
      h(
        "section",
        { class: "karte" },
        ueberschrift("Nur zur Übersicht", "Wer muss noch nachschreiben?", "h2"),
        nach.length
          ? h(
              "ul",
              { class: "liste" },
              nach.map((x) =>
                h(
                  "li",
                  {},
                  h("span", {}, h("strong", {}, m.listenName(x.person)), h("br"), h("span", { class: "klein leise" }, `${x.kurs.name} · ${x.leistung.titel} (${m.tagMonat(x.leistung.datum)})`)),
                  korr.istVerfolgt(x.leistung) ? textlink("Korrektur", () => (location.hash = `#/korrekturen/${x.leistung.id}`), { klasse: "textlink-leise" }) : textlink("Noten", () => (location.hash = `#/leistung/${x.leistung.id}`), { klasse: "textlink-leise" })
                )
              )
            )
          : h("p", { class: "liste-leer" }, "Niemand muss etwas nachschreiben.")
      )
    );
    return;
  }
  anhaengen(
    ziel,
    offen.length
      ? h("div", { class: "kurs-raster" }, offen.map((l) => korrekturKarte(z, l)))
      : h("section", { class: "karte" }, h("p", {}, "Keine offenen Korrekturen."), h("p", { class: "klein leise" }, "Lege eine Korrektur über „Korrektur“ an – oder in der Notentabelle beim Spaltenkopf einer Klassenarbeit bzw. Klausur über „Als Korrektur verfolgen“.")),
    fertig.length ? h("div", { class: "aktionen kt-archiv-zeile" }, archivKnopf(fertig.length, { klein: true })) : null
  );
}

// =====================================================================
// Archiv (Nachtrag 17.12.): abgeschlossene Korrekturen nach Kurs, neueste zuerst. Nur ansehen; Noten bleiben.
// =====================================================================
const QUARTALE = [["", "alle Quartale"], ["q1", "Q1"], ["q2", "Q2"], ["q3", "Q3"], ["q4", "Q4"]];
/** Gefilterte Archiv-Einträge (rein rechnend, auch für Tests). */
export function archivListe(z, { sj, kurs = "", quartal = "", suche = "" }) {
  const schuljahr = m.schuljahr(z, sj);
  const text = suche.trim().toLocaleLowerCase("de");
  return korr
    .korrekturenIm(z, sj)
    .filter((l) => imArchiv(l))
    .filter((l) => !kurs || l.kurs === kurs)
    .filter((l) => {
      if (!quartal || !schuljahr) return true;
      const zr = bw.zeitraeume(schuljahr)[quartal];
      return !!zr && zr[0] <= l.datum && l.datum <= zr[1];
    })
    .filter((l) => !text || String(l.titel || "").toLocaleLowerCase("de").includes(text))
    .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
}

function archivSeite(ziel, neuZeichnen) {
  const z = tresor.daten();
  const jahre = m.schuljahreSortiert(z);
  const aktiv = angezeigtesSchuljahr() || m.aktivesSchuljahr(z);
  if (!archivWahl.sj || !jahre.some((j) => j.id === archivWahl.sj)) archivWahl.sj = aktiv ? aktiv.id : (jahre[0] || {}).id;
  if (!archivWahl.sj) return ohneSchuljahr(ziel, "Korrekturen");
  document.title = "Archiv · Korrekturen · Grade Garden";
  const kurseMitArchiv = m.kurseSortiert(m.kurseImJahr(z, archivWahl.sj, { mitArchiv: true })).filter((k) => korr.korrekturenIm(z, archivWahl.sj).some((l) => l.kurs === k.id && imArchiv(l)));
  if (archivWahl.kurs && !kurseMitArchiv.some((k) => k.id === archivWahl.kurs)) archivWahl.kurs = "";
  const ergebnis = h("div", { class: "kt-archiv" });
  const zeichneErgebnis = () => {
    const liste = archivListe(tresor.daten(), archivWahl);
    const gruppen = kurseMitArchiv.map((k) => [k, liste.filter((l) => l.kurs === k.id)]).filter(([, ls]) => ls.length);
    ersetze(
      ergebnis,
      gruppen.length
        ? gruppen.map(([k, ls]) =>
            h(
              "section",
              { class: `karte kt-archiv-kurs kf-${k.farbe}` },
              h("h2", { class: "kt-archiv-kursname" }, h("span", { class: "kt-archiv-punkt", "aria-hidden": "true" }), k.name, h("span", { class: "klein leise" }, ` · ${ls.length}`)),
              h("ul", { class: "liste kt-archiv-liste" }, ls.map((l) => archivEintrag(z, l, k, neuZeichnen)))
            )
          )
        : h("section", { class: "karte" }, h("p", { class: "liste-leer" }, archivWahl.suche || archivWahl.kurs || archivWahl.quartal ? "Keine Korrektur passt zu den Filtern." : "Noch keine abgeschlossenen Korrekturen."))
    );
  };
  const suche = eingabe("search", archivWahl.suche, { placeholder: "Titel suchen", "aria-label": "Nach Titel suchen", autocomplete: "off", oninput: (ev) => ((archivWahl.suche = ev.target.value), zeichneErgebnis()) });
  const auswahl = (optionen, wert, beiWahl, label) =>
    h("select", { class: "nr-auswahl-kompakt", "aria-label": label, onchange: (ev) => beiWahl(ev.target.value) }, optionen.map(([w, t]) => h("option", { value: w, selected: w === wert }, t)));
  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink("Alle Korrekturen", () => (location.hash = "#/korrekturen"), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    h("div", { class: "seitenkopf" }, ueberschrift("Korrekturen", "Archiv")),
    h("p", { class: "klein leise" }, "Abgeschlossene Korrekturen. Archivieren ist kein Löschen – die Noten zählen unverändert in Notentabelle, Tracker und Berechnung."),
    h(
      "div",
      { class: "aktionen kt-archiv-filter" },
      jahre.length > 1 ? auswahl(jahre.map((j) => [j.id, `Schuljahr ${j.name}`]), archivWahl.sj, (w) => ((archivWahl.sj = w), (archivWahl.kurs = ""), neuZeichnen()), "Schuljahr") : null,
      auswahl([["", "alle Kurse"], ...kurseMitArchiv.map((k) => [k.id, k.name])], archivWahl.kurs, (w) => ((archivWahl.kurs = w), zeichneErgebnis()), "Kurs"),
      auswahl(QUARTALE, archivWahl.quartal, (w) => ((archivWahl.quartal = w), zeichneErgebnis()), "Quartal"),
      suche
    ),
    ergebnis
  );
  zeichneErgebnis();
}

function archivEintrag(z, l, k, neuZeichnen) {
  const s = n.notenspiegel(z, l);
  const sekII = s.sekII;
  const max = Math.max(1, ...s.reihen.map(([, a]) => a));
  const lesen = m.kursNurLesen(z, k);
  const menue = (anker) =>
    aktionsMenue(anker, l.titel, [
      { text: "Ansehen", symbolName: "korrekturen", aktion: () => (location.hash = `#/korrekturen/${l.id}`) },
      lesen ? null : { text: "Wieder öffnen", symbolName: "wiederherstellen", aktion: () => notenAendern((d) => void (d.leistungen.find((x) => x.id === l.id).korrektur.abgeschlossen = false), "Aus dem Archiv geholt – wieder offen", neuZeichnen) },
      { text: "Ergebnisse als PDF", symbolName: "datei", aktion: () => ergebnisseDrucken(l.id) },
    ]);
  return h(
    "li",
    { class: "kt-archiv-eintrag" },
    h(
      "a",
      { class: "kt-archiv-haupt", href: `#/korrekturen/${l.id}` },
      h("span", { class: "kt-archiv-titel" }, l.titel),
      h("span", { class: "klein leise" }, `geschrieben ${m.datumDeutsch(l.datum)}${l.korrektur.rueckgabe ? ` · Rückgabe ${m.datumDeutsch(l.korrektur.rueckgabe)}` : ""}`),
      h(
        "span",
        { class: "kt-archiv-werte" },
        h("span", { class: "kt-archiv-schnitt" }, s.durchschnitt === null ? "ohne Noten" : `Ø ${sekII ? `${komma(s.durchschnitt)} P.` : komma(s.durchschnitt, 2)}`),
        h(
          "span",
          { class: "kt-mini-spiegel", "aria-label": `Notenspiegel: ${s.reihen.map(([r, a]) => `${r}: ${a}`).join(", ")}` },
          s.reihen.map(([r, a]) => h("span", { class: "kt-mini-saeule" }, h("span", { class: "kt-mini-balken", style: `height:${Math.round((a / max) * 24)}px` }), h("span", { class: "kt-mini-zahl" }, String(a)), h("span", { class: "kt-mini-note" }, r)))
        )
      )
    ),
    h("button", { type: "button", class: "symbolknopf", "aria-label": `${l.titel}: weitere Möglichkeiten`, onclick: (ev) => menue(ev.currentTarget) }, symbol("mehr"))
  );
}

// =====================================================================
// Korrekturen eines Kurses (Reiter auf der Kursseite): offene oben, darunter „Archiv (3)“
// =====================================================================
/**
 * Korrekturen eines Kurses im Reiter „Noten“ (Auftrag 14): offene als Sternen-Karten oben, „＋ Korrektur“ als Textlink,
 * daneben „Archiv (3)“ für diesen Kurs. Ohne Korrekturen nur der kleine Link.
 */
export function kursKorrekturenKompakt(ziel, kurs, neu) {
  const z = tresor.daten();
  const lesen = m.kursNurLesen(z, kurs);
  const offen = korr.offeneKorrekturen(z, kurs.schuljahr, { mitArchiv: true }).filter((l) => l.kurs === kurs.id);
  const fertig = korr.korrekturenIm(z, kurs.schuljahr).filter((l) => l.kurs === kurs.id && l.korrektur.abgeschlossen === true);
  anhaengen(
    ziel,
    offen.length ? h("div", { class: "stv-raster" }, vorschauReihenfolge(z, offen).map((l) => korrekturVorschau(z, l, { neu }))) : null,
    h(
      "div",
      { class: "aktionen kurs-korrektur-zeile" },
      lesen ? null : textlink("Korrektur", () => korrekturAnlegenPopup({ kursId: kurs.id }), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }),
      fertig.length ? archivKnopf(fertig.length, { kursId: kurs.id, klein: true }) : null
    )
  );
}

export function kursKorrekturen(ziel, kurs) {
  const z = tresor.daten();
  const lesen = m.kursNurLesen(z, kurs);
  const alle = korr.korrekturenIm(z, kurs.schuljahr).filter((l) => l.kurs === kurs.id);
  const offen = korr.offeneKorrekturen(z, kurs.schuljahr, { mitArchiv: true }).filter((l) => l.kurs === kurs.id);
  const fertig = alle.filter((l) => l.korrektur.abgeschlossen === true);
  anhaengen(
    ziel,
    h("div", { class: "reiter-aktionen" }, lesen ? null : knopfHaupt("Korrektur", () => korrekturAnlegenPopup({ kursId: kurs.id }), { symbolName: "hinzufuegen" })),
    offen.length ? h("div", { class: "kurs-raster" }, offen.map((l) => korrekturKarte(z, l))) : h("section", { class: "karte" }, h("p", {}, "Keine offenen Korrekturen in diesem Kurs.")),
    fertig.length ? h("div", { class: "aktionen kt-archiv-zeile" }, archivKnopf(fertig.length, { kursId: kurs.id, klein: true })) : null
  );
}

// =====================================================================
// Korrektur anlegen
// =====================================================================
/**
 * „Neu auf dem Stapel“ (Nachtrag „Korrektur schnell anlegen“): wenige kompakte Felder.
 * Es entsteht eine normale Leistung (schriftlich bzw. ein eigener Bereich wie „Tests“) mit Korrekturdaten –
 * Noten stehen nur an einer Stelle. Danach öffnet sich sofort die Korrektur.
 */
export function korrekturAnlegenPopup({ kursId = null, leistungId = null } = {}) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr() || m.aktivesSchuljahr(z);
  const artenVon = (k) => {
    if (!k || !k.noten) return [];
    const sekII = m.istSekII(k);
    return [
      ...((Number(k.noten.schriftlich) || 0) > 0 ? [["schriftlich", sekII ? "Klausur" : "Klassenarbeit"]] : []),
      ...(k.noten.bereiche || []).filter((b) => b.art !== "muendlich" && b.art !== "eva" && !b.ausgeblendet).map((b) => [b.id, b.name]),
    ];
  };
  const kurse = sj ? m.kurseSortiert(m.kurseImJahr(z, sj.id)).filter((k) => artenVon(k).length) : [];
  let kurs = kursId || (kurse[0] && kurse[0].id) || null;
  let art = null;
  let bewertung = "note"; // „Note direkt“ (Standard) oder „punkte“ (mit Aufgabenpunkten)
  let vorhandeneZeigen = !!leistungId;
  let leistung = leistungId || null;
  const popup = oeffnePopup({ kicker: "Korrektur", titel: "Neu auf dem Stapel" });
  popup.fenster.classList.add("neue-korrektur");
  const titel = eingabe("text", "", { placeholder: "z. B. Klassenarbeit 2", autocomplete: "off", "aria-label": "Titel", enterkeyhint: "done" });
  const datum = eingabe("date", heuteIso(), { "aria-label": "Geschrieben am" });
  const rueckgabe = eingabe("date", "", { "aria-label": "Rückgabe bis" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  const bereich = h("div", { class: "formular nk-formular" });
  titel.addEventListener("keydown", (ev) => ev.key === "Enter" && (ev.preventDefault(), anlegen()));

  /** Klassenarbeitstermine aus Teacher Workspace für diesen Kurs, die noch keine Leistung haben (nächste zuerst). */
  function twVorschlaege(zd, k) {
    const twId = tw.twVonKurs(zd, k.id);
    if (!twId) return [];
    const alle = Object.values(tw.bereich(zd).jahre || {}).flatMap((j) => Object.values(j.klassenarbeiten || {}));
    return alle.filter((ka) => ka.kursId === twId && !tw.leistungZuKlassenarbeit(zd, ka)).sort((a, b) => Math.abs(new Date(a.datum) - new Date(heuteIso())) - Math.abs(new Date(b.datum) - new Date(heuteIso()))).slice(0, 2);
  }

  function zeichne() {
    const zd = tresor.daten();
    const k = kurs && m.kurs(zd, kurs);
    const arten = artenVon(k);
    if (!arten.some(([id]) => id === art)) art = arten[0] ? arten[0][0] : null;
    const vorhandene = k ? (zd.leistungen || []).filter((l) => l.kurs === k.id && !korr.istVerfolgt(l)).sort((a, b) => (a.datum < b.datum ? 1 : -1)) : [];
    const kursWahl = h("select", { class: "nr-auswahl-kompakt", "aria-label": "Kurs" }, kurse.map((x) => h("option", { value: x.id, selected: x.id === kurs }, x.name)));
    kursWahl.addEventListener("change", () => ((kurs = kursWahl.value), (leistung = null), zeichne()));
    const artWahl = h("select", { class: "nr-auswahl-kompakt", "aria-label": "Art" }, arten.map(([id, name]) => h("option", { value: id, selected: id === art }, name)));
    artWahl.addEventListener("change", () => (art = artWahl.value));
    ersetze(
      bereich,
      !kurse.length ? hinweis("Kein Kurs mit schriftlichem Anteil oder eigenem Leistungsbereich. Lege in der Notenverwaltung unter „Gewichtung“ einen fest.") : null,
      k
        ? twVorschlaege(zd, k).map((ka) =>
            h("button", { type: "button", class: "nk-vorschlag", onclick: () => ((titel.value = ka.titel || ""), (datum.value = ka.datum), (art = arten.some(([id]) => id === "schriftlich") ? "schriftlich" : art), zeichne(), titel.focus()) }, symbol("verbindung"), `${ka.titel || "Klassenarbeit"} vom ${m.tagMonat(ka.datum)} übernehmen?`)
          )
        : null,
      h("div", { class: "nk-zeile" }, h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Kurs"), kursWahl), arten.length ? h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Art"), artWahl) : null),
      vorhandeneZeigen
        ? h(
            "div",
            { class: "feld" },
            h("span", { class: "feld-name" }, "Vorhandene Arbeit"),
            vorhandene.length
              ? h("div", { class: "chips chips-klein" }, vorhandene.map((l) => h("button", { type: "button", class: "chip", "aria-pressed": String(l.id === leistung), onclick: () => ((leistung = l.id), zeichne()) }, `${l.titel} (${m.tagMonat(l.datum)})`)))
              : h("p", { class: "klein leise" }, "Keine Arbeit ohne Korrektur in diesem Kurs.")
          )
        : h("label", { class: "nk-titel" }, h("span", { class: "feld-name" }, "Titel"), titel),
      h(
        "div",
        { class: "nk-zeile" },
        vorhandeneZeigen ? null : h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Geschrieben am"), datum),
        h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Rückgabe bis"), rueckgabe)
      ),
      h("div", { class: "nk-zeile" }, h("span", { class: "nr-kompakt-feld" }, h("span", {}, "Bewertung")), chipAuswahl([["note", "Note direkt"], ["punkte", "mit Aufgabenpunkten"]], bewertung, (w) => (bewertung = w), { beschriftung: "Bewertung", klasse: "chips-klein" })),
      textlink(vorhandeneZeigen ? "Doch neu anlegen" : "Vorhandene Arbeit verwenden", () => ((vorhandeneZeigen = !vorhandeneZeigen), (leistung = null), zeichne()), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  async function anlegen() {
    const zd = tresor.daten();
    const k = kurs && m.kurs(zd, kurs);
    if (!k) return (status.textContent = "Bitte einen Kurs wählen.");
    if (vorhandeneZeigen && !leistung) return (status.textContent = "Bitte eine Arbeit wählen.");
    if (!vorhandeneZeigen && !titel.value.trim()) return (status.textContent = "Bitte einen Titel eingeben."), titel.focus();
    const id = vorhandeneZeigen ? leistung : m.neueId();
    const aufgabenAn = bewertung === "punkte";
    try {
      await tresor.aendern((d) => {
        m.pruefeKursBeschreibbar(d, k);
        d.leistungen = d.leistungen || [];
        if (!vorhandeneZeigen) d.leistungen.push({ id, kurs: k.id, bereich: art || "schriftlich", titel: titel.value.trim(), datum: datum.value || heuteIso(), gewicht: 1, eintraege: {} });
        const l = d.leistungen.find((x) => x.id === id);
        if (l.korrektur) throw new Error("SCHON_VERFOLGT");
        l.korrektur = korr.neueKorrektur(d, k, { rueckgabe: rueckgabe.value || null, aufgabenAn, angelegt: jetzt().toISOString() });
      });
    } catch (f) {
      if (f && f.message === "SCHON_VERFOLGT") return (status.textContent = "Für diese Arbeit gibt es schon eine Korrektur.");
      protokolliere("Korrektur anlegen", f);
      return (status.textContent = "Das hat nicht geklappt.");
    }
    popup.schliessen();
    location.hash = `#/korrekturen/${id}`;
    if (aufgabenAn) setTimeout(() => aufgabenPopup(id, () => neuZeichnenAnOrt()), 300);
  }

  zeichne();
  anhaengen(popup.koerper, bereich, status);
  anhaengen(popup.fuss, knopfHaupt("Speichern", () => anlegen(), { symbolName: "diskette" }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  setTimeout(() => titel.focus(), 60);
}

/** Langer Druck auf eine Zeile öffnet das Menü (angefangen, nachschreiben, NB, zurück auf offen). */
function mitLangDruck(zeile) {
  const mehr = zeile.querySelector(".symbolknopf");
  const name = zeile.querySelector(".kt-name");
  if (mehr && name) langDruck(name, () => mehr.click());
  return zeile;
}

// =====================================================================
// Eine Korrektur
// =====================================================================
function korrekturSeite(ziel, id, neuZeichnen) {
  const z0 = tresor.daten();
  const l0 = (z0.leistungen || []).find((x) => x.id === id);
  if (!l0 || !l0.korrektur)
    return anhaengen(ziel, ueberschrift("Korrekturen", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diese Korrektur gibt es nicht (mehr)."), h("div", { class: "aktionen" }, textlink("Zur Übersicht", () => (location.hash = "#/korrekturen")))));
  const k = m.kurs(z0, l0.kurs);
  const sekII = m.istSekII(k);
  const kursLesen = m.kursNurLesen(z0, k);
  const archiv = imArchiv(l0); // im Archiv: nur ansehen (Wieder öffnen über „…“)
  const lesen = kursLesen || archiv;
  if (wahl.leistung !== id) Object.assign(wahl, { leistung: id, person: null });
  document.title = `${l0.titel} · Korrektur · Grade Garden`;

  let kopf = h("section", { class: `karte kurs-kopf kf-${k.farbe}` });
  const hinweise = h("div", {});
  const liste = h("div", { class: "karte kt-liste-karte" });
  const eingabeBereich = h("div", { class: "karte kt-eingabe" });
  const unten = h("div", {});
  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink(archiv ? "Archiv" : "Alle Korrekturen", () => (location.hash = archiv ? "#/korrekturen/archiv" : "#/korrekturen"), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }), textlink(`Notentabelle ${k.name}`, () => (location.hash = `#/noten/${k.id}`), { pfeil: false, klasse: "textlink-leise" })),
    archiv ? hinweis(h("span", {}, "Im Archiv – nur zum Ansehen. Die Noten zählen unverändert. ", kursLesen ? null : textlink("Wieder öffnen", () => wiederOeffnen(), { pfeil: false })), { symbolName: "archiv" }) : null,
    kopf,
    hinweise,
    h("div", { class: "kt-raster" }, liste, eingabeBereich),
    unten
  );

  const leistung = () => (tresor.daten().leistungen || []).find((x) => x.id === id);
  const eintrag = (pid) => ((leistung() || {}).eintraege || {})[pid] || {};

  /** Eine Änderung an der Leistung (eine Speicherung, mit Rückgängig). */
  const speichern = (fn, text, danach = alles) =>
    notenAendern((d) => {
      m.pruefeKursBeschreibbar(d, k);
      fn(d.leistungen.find((x) => x.id === id), d);
    }, text, danach);

  function alles() {
    if (!leistung() || !leistung().korrektur) return neuZeichnen();
    zeichneKopf();
    zeichneListe();
    zeichneEingabe();
    zeichneUnten();
  }

  // ---------- Kopf ----------
  function zeichneKopf() {
    const z = tresor.daten();
    const l = leistung();
    const t = korr.termin(z, l, heuteIso());
    // Bullet-Journal-Kopf (Auftrag 12): derselbe Korrekturtracker wie auf der Startseite
    const karte = korrekturTracker(z, l, {
      neu: alles,
      ebene: "h1",
      mitLink: false,
      menue: h("button", { type: "button", class: "symbolknopf", "aria-label": "Weitere Aktionen", onclick: (ev) => kopfMenue(ev.currentTarget) }, symbol("mehr")),
      zusatz: h(
        "span",
        { class: "klein kt-j-zusatz" },
        `geschrieben ${m.datumDeutsch(l.datum)}${l.korrektur.abgeschlossen === true ? " · abgeschlossen" : ""}`,
        t && t.proTag && t.nochTage > 0 ? ` · ca. ${t.proTag} pro Tag bis zur Rückgabe` : "",
        lesen ? null : [" · ", textlink(l.korrektur.rueckgabe ? "Rückgabe ändern" : "Rückgabe festlegen", () => rueckgabePopup(), { pfeil: false, klasse: "textlink-leise kt-inline" })]
      ),
    });
    kopf.replaceWith(karte);
    kopf = karte;
  }

  function kopfMenue(anker) {
    const l = leistung();
    const k2 = l.korrektur;
    aktionsMenue(anker, l.titel, [
      lesen ? null : { text: k2.rueckgabe ? "Rückgabetermin ändern" : "Rückgabetermin festlegen", symbolName: "kalender", aktion: () => rueckgabePopup() },
      lesen ? null : { text: k2.aufgabenAn ? "Aufgaben und Notenschlüssel" : "Aufgabenpunkte verwenden", symbolName: "liste", aktion: () => aufgabenPopup(id, alles) },
      lesen || !k2.aufgabenAn ? null : { text: "Aufgabenpunkte ausschalten", symbolName: "schliessen", aktion: () => speichern((d) => (d.korrektur.aufgabenAn = false), "Aufgabenpunkte ausgeschaltet (Punkte bleiben gespeichert)") },
      { text: "Ergebnisse als PDF", symbolName: "datei", aktion: () => ergebnisseDrucken(id) },
      kursLesen ? null : k2.abgeschlossen ? { text: "Wieder öffnen", symbolName: "wiederherstellen", aktion: () => wiederOeffnen() } : { text: "Korrektur abschließen", symbolName: "haken", aktion: () => abschliessen() },
      lesen ? null : k2.abgeschlossen === "nachschreiben" ? { text: "Ganz abschließen (auch Nachschreiber)", symbolName: "haken", aktion: () => speichern((d) => (d.korrektur.abgeschlossen = true), "Ins Archiv verschoben", () => (location.hash = "#/korrekturen")) } : null,
      { text: "Zur Notentabelle", symbolName: "noten", aktion: () => (location.hash = `#/noten/${k.id}`) },
      { text: "Aufgaben an Teacher Workspace übergeben", symbolName: "verbindung", aktion: () => aufgabenUebergeben() },
      lesen ? null : { text: "Korrektur entfernen (Noten bleiben)", symbolName: "loeschen", warnung: true, aktion: () => korrekturEntfernen() },
    ]);
  }

  function rueckgabePopup() {
    const popup = oeffnePopup({ kicker: leistung().titel, titel: "Rückgabe geplant am" });
    const d = eingabe("date", leistung().korrektur.rueckgabe || "");
    popup.koerper.append(d);
    anhaengen(
      popup.fuss,
      knopfHaupt("Speichern", () => (popup.schliessen(), speichern((x) => (x.korrektur.rueckgabe = d.value || null), d.value ? `Rückgabe: ${m.datumDeutsch(d.value)}` : "Rückgabetermin entfernt"))),
      leistung().korrektur.rueckgabe ? textlink("Termin entfernen", () => (popup.schliessen(), speichern((x) => (x.korrektur.rueckgabe = null), "Rückgabetermin entfernt")), { pfeil: false, klasse: "textlink-leise" }) : null
    );
  }

  function wiederOeffnen() {
    speichern((d) => (d.korrektur.abgeschlossen = false), archiv ? "Aus dem Archiv geholt – wieder offen" : "Korrektur wieder geöffnet", () => neuZeichnen());
  }
  function abschliessen() {
    const z = tresor.daten();
    const f = korr.fortschritt(z, leistung());
    if (!f.nachschreiben) return speichern((d) => (d.korrektur.abgeschlossen = true), "Ins Archiv verschoben", () => (location.hash = "#/korrekturen"));
    const popup = oeffnePopup({ kicker: leistung().titel, titel: "Korrektur abschließen" });
    popup.koerper.append(h("p", {}, `${f.nachschreiben === 1 ? "1 Person muss" : `${f.nachschreiben} Personen müssen`} noch nachschreiben.`), h("p", { class: "klein leise" }, "Die Korrektur bleibt dann mit dem Hinweis „nachschreiben offen“ in der Übersicht sichtbar, bis du sie ganz abschließt."));
    anhaengen(
      popup.fuss,
      knopfHaupt("Abschließen, Nachschreiber offen lassen", () => (popup.schliessen(), speichern((d) => (d.korrektur.abgeschlossen = "nachschreiben"), "Abgeschlossen – nachschreiben offen"))),
      textlink("Ganz abschließen", () => (popup.schliessen(), speichern((d) => (d.korrektur.abgeschlossen = true), "Ins Archiv verschoben", () => (location.hash = "#/korrekturen"))), { pfeil: false }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  function korrekturEntfernen() {
    const popup = oeffnePopup({ kicker: leistung().titel, titel: "Korrektur entfernen?" });
    popup.koerper.append(h("p", {}, "Korrekturstände, Aufgabenpunkte, Notenschlüssel und Rückgabetermin werden entfernt. Die Leistung und alle Noten bleiben in der Notenverwaltung."), h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."));
    const kn = knopfHaupt("Korrektur entfernen", async () => {
      kn.disabled = true;
      try {
        await tresor.sicherungspunktAnlegen("Vor dem Löschen einer Korrektur");
        await tresor.aendern((d) => {
          m.pruefeKursBeschreibbar(d, k);
          const l = d.leistungen.find((x) => x.id === id);
          delete l.korrektur;
          for (const e of Object.values(l.eintraege || {})) {
            if (!e.korrektur) continue;
            // „nachgeschrieben“ bleibt als Vermerk erhalten, alles andere entfällt
            if (e.korrektur.nachgeschrieben) e.korrektur = { nachgeschrieben: true };
            else delete e.korrektur;
          }
        });
      } catch (f) {
        protokolliere("Korrektur entfernen", f);
        kn.disabled = false;
        return meldung("Das hat nicht geklappt.", { fehler: true });
      }
      popup.schliessen();
      meldung("Korrektur entfernt – die Noten bleiben.");
      location.hash = "#/korrekturen";
    }, { symbolName: "loeschen" });
    kn.classList.add("knopf-warnung");
    anhaengen(popup.fuss, kn, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  // ---------- Liste links ----------
  function standZeichen(st, nachgeschrieben = false) {
    const s = korr.STAENDE[st];
    return h("span", { class: `kt-stand kt-${st}`, title: s.name + (nachgeschrieben ? " (nachgeschrieben)" : ""), "aria-label": s.name }, st === "offen" || st === "angefangen" ? h("span", { class: "kt-kreis" }) : s.zeichen);
  }

  function zeichneListe() {
    const z = tresor.daten();
    const l = leistung();
    const personen = korr.reihenfolge(z, l, wahl.sortierung);
    if (!wahl.person || !personen.some((p) => p.id === wahl.person)) wahl.person = (personen.find((p) => ["offen", "angefangen"].includes(korr.stand(eintrag(p.id)))) || personen[0] || {}).id || null;
    const zeilen = personen.map((p) => {
      const e = eintrag(p.id);
      const st = korr.stand(e);
      const nachgeschrieben = !!(e.korrektur && e.korrektur.nachgeschrieben && st === "korrigiert");
      return mitLangDruck(h(
        "li",
        { class: "kt-zeile" + (p.id === wahl.person ? " gewaehlt" : ""), "data-person": p.id, "data-ablage": wahl.sortierung === "stapel" ? "zeile" : null },
        wahl.sortierung === "stapel" && !lesen ? h("span", { class: "kt-griff", "data-ziehen": p.id, "aria-label": "Ziehen zum Verschieben", title: "Ziehen zum Verschieben" }, symbol("menue")) : null,
        h(
          "button",
          {
            type: "button",
            class: "kt-stand-knopf",
            disabled: lesen,
            "aria-label": `${p.vorname} ${p.nachname}: ${korr.STAENDE[st].name} – antippen zum Benoten`,
            // Nachtrag: ein Tipp öffnet sofort die Notenauswahl (kein Zwischenschritt „angefangen“)
            onclick: () => stapelBenoten(l.id, { startPid: p.id, neu: alles }),
          },
          standZeichen(st, nachgeschrieben)
        ),
        h(
          "button",
          { type: "button", class: "kt-name", disabled: lesen, onclick: () => ((wahl.person = p.id), stapelBenoten(l.id, { startPid: p.id, neu: alles })) },
          h("strong", {}, p.nachname),
          `, ${p.vorname}`,
          nachgeschrieben ? h("small", { class: "leise" }, " · nachgeschrieben") : null,
          k ? mk.angabenZeile(z, k, p) : null,
          e.korrektur && e.korrektur.ueberschrieben ? h("small", { class: "leise", title: "Note überschrieben" }, " ✎") : null
        ),
        h("span", { class: "kt-note" }, st === "nb" ? "NB" : st === "nachschreiben" ? "nachschr." : notenText(sekII, e.note)),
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
                    st === "offen" ? { text: "angefangen", symbolName: "bearbeiten", aktion: () => speichern((d) => n.eintragSetzen(d, p.id, { korrektur: { ...(e.korrektur || {}), angefangen: true } }), `${p.vorname}: angefangen`) } : null,
                    st !== "offen" ? { text: "zurück auf offen", symbolName: "wiederherstellen", aktion: () => speichern((d) => (n.eintragSetzen(d, p.id, { note: null, nb: null, nachschreiben: null }), n.eintragSetzen(d, p.id, { korrektur: { ...((d.eintraege[p.id] || {}).korrektur || {}), angefangen: false } })), `${p.vorname}: offen`) } : null,
                    { text: e.nb ? "NB zurücknehmen" : "NB – nicht bewertbar", symbolName: "schliessen", aktion: () => speichern((d) => n.eintragSetzen(d, p.id, { nb: !e.nb, note: null, nachschreiben: null }), `${p.vorname}: ${e.nb ? "NB zurückgenommen" : "NB"}`) },
                    { text: e.nachschreiben ? "Nachschreiben zurücknehmen" : "fehlt – nachschreiben", symbolName: "uhr", aktion: () => speichern((d) => n.eintragSetzen(d, p.id, { nachschreiben: !e.nachschreiben, note: null, nb: null }), `${p.vorname}: ${e.nachschreiben ? "zurückgenommen" : "nachschreiben"}`) },
                    { text: "Aus dieser Korrektur herausnehmen", symbolName: "person", aktion: () => speichern((d) => (d.korrektur.ausgenommen = [...new Set([...(d.korrektur.ausgenommen || []), p.id])]), `${p.vorname} herausgenommen`) },
                  ]),
              },
              symbol("mehr")
            )
      ));
    });
    const naechste = naechsteOffene();
    ersetze(
      liste,
      h(
        "div",
        { class: "kt-liste-kopf" },
        chipAuswahl([["alpha", "alphabetisch"], ["stapel", "Stapelreihenfolge"]], wahl.sortierung, (w) => ((wahl.sortierung = w), zeichneListe()), { beschriftung: "Reihenfolge", klasse: "chips-klein" }),
        naechste ? textlink("Nächste offene", () => waehle(naechste.id), { klasse: "textlink-leise" }) : null
      ),
      wahl.sortierung === "stapel" && !lesen ? h("p", { class: "klein leise" }, "Am Griff ziehen, um die Reihenfolge an deinen Papierstapel anzupassen.") : null,
      personen.length ? h("ul", { class: "kt-liste" }, zeilen) : h("p", { class: "liste-leer" }, "Niemand zu korrigieren.")
    );
    if (wahl.sortierung === "stapel" && !lesen) stapelZiehen(liste.querySelector(".kt-liste"));
  }

  function stapelZiehen(ul) {
    if (!ul) return;
    ziehenAktivieren(ul, {
      greifbar: "[data-ziehen]",
      beginnen: (el) => ({ pid: el.dataset.ziehen, zeile: el.closest("li") }),
      bewegen: (daten, x, y, ziel) => {
        for (const li of ul.querySelectorAll(".ablage-ueber")) li.classList.remove("ablage-ueber");
        if (ziel && ziel !== daten.zeile) ziel.classList.add("ablage-ueber");
      },
      ablegen: (daten, x, y, ziel) => {
        for (const li of ul.querySelectorAll(".ablage-ueber")) li.classList.remove("ablage-ueber");
        if (!ziel || ziel === daten.zeile) return;
        const ids = [...ul.querySelectorAll("li[data-person]")].map((li) => li.dataset.person);
        const von = ids.indexOf(daten.pid);
        const nach = ids.indexOf(ziel.dataset.person);
        ids.splice(von, 1);
        ids.splice(nach, 0, daten.pid);
        speichern((d) => (d.korrektur.stapel = ids), "Stapelreihenfolge geändert");
      },
    });
  }

  function naechsteOffene() {
    const z = tresor.daten();
    const personen = korr.reihenfolge(z, leistung(), wahl.sortierung);
    const i = personen.findIndex((p) => p.id === wahl.person);
    const offen = (p) => ["offen", "angefangen"].includes(korr.stand(eintrag(p.id)));
    return [...personen.slice(i + 1), ...personen.slice(0, Math.max(0, i))].find(offen) || null;
  }

  function naechstePerson() {
    const personen = korr.reihenfolge(tresor.daten(), leistung(), wahl.sortierung);
    const i = personen.findIndex((p) => p.id === wahl.person);
    return personen[i + 1] || null;
  }

  function waehle(pid, { fokus = false } = {}) {
    wahl.person = pid;
    zeichneListe();
    zeichneEingabe();
    if (fokus) eingabeBereich.querySelector("input.kt-punkte")?.focus();
  }

  // ---------- Eingabe rechts ----------
  function zeichneEingabe() {
    const z = tresor.daten();
    const l = leistung();
    const p = wahl.person && m.person(z, wahl.person);
    if (!p) return ersetze(eingabeBereich, h("p", { class: "liste-leer" }, "Links eine Person wählen."));
    const e = eintrag(p.id);
    const st = korr.stand(e);
    const aufgaben = l.korrektur.aufgabenAn ? l.korrektur.aufgaben || [] : [];
    const naechste = naechsteOffene();
    const titel = h(
      "div",
      { class: "kt-eingabe-kopf" },
      h("div", {}, h("span", { class: "kicker" }, korr.STAENDE[st].name + (e.korrektur && e.korrektur.nachgeschrieben && st === "korrigiert" ? " · nachgeschrieben" : "")), h("h2", { class: "kt-person" }, `${p.vorname} ${p.nachname}`)),
      naechste ? knopfHaupt("Nächste offene", () => waehle(naechste.id, { fokus: true }), { symbolName: "pfeil" }) : null
    );
    const sonder = h(
      "div",
      { class: "chips chips-klein" },
      h("button", { type: "button", class: "chip", disabled: lesen, "aria-pressed": String(!!e.nb), onclick: () => speichern((d) => n.eintragSetzen(d, p.id, { nb: !e.nb, note: null, nachschreiben: null }), `${p.vorname}: ${e.nb ? "NB zurückgenommen" : "NB"}`) }, "NB – nicht bewertbar"),
      h("button", { type: "button", class: "chip", disabled: lesen, "aria-pressed": String(!!e.nachschreiben), onclick: () => speichern((d) => n.eintragSetzen(d, p.id, { nachschreiben: !e.nachschreiben, note: null, nb: null }), `${p.vorname}: ${e.nachschreiben ? "zurückgenommen" : "fehlt – nachschreiben"}`) }, "fehlt – nachschreiben")
    );
    const noteWahl = (beschriftung) =>
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, beschriftung),
        e.nb
          ? h("p", { class: "klein leise" }, "Nicht bewertbar – keine Note.")
          : notenAuswahl(sekII, e.note ?? null, (w) => speichern((d) => korr.noteSetzen(d, p.id, w), `${p.vorname}: ${notenText(sekII, w)}`), {
              gesperrt: lesen,
              extras: { entfernen: () => speichern((d) => korr.noteSetzen(d, p.id, null), `${p.vorname}: Note entfernt`) },
            })
      );

    if (!aufgaben.length) {
      ersetze(
        eingabeBereich,
        titel,
        l.korrektur.aufgabenAn ? hinweis("Noch keine Aufgaben festgelegt. Über „…“ oben → „Aufgaben und Notenschlüssel“.", { art: "hinweis-butter" }) : null,
        noteWahl(sekII ? "Punkte (0–15) – ein Tipp speichert" : "Note – ein Tipp speichert"),
        sonder
      );
      return;
    }

    // Mit Aufgabenpunkten: ein großes Zahlenfeld je Aufgabe
    const ergebnis = h("div", { class: "kt-ergebnis", "aria-live": "polite" });
    const felder = aufgaben.map((a, i) => {
      const wert = ((e.korrektur || {}).punkte || {})[a.id];
      const input = h("input", { type: "text", inputmode: "decimal", enterkeyhint: "next", class: "kt-punkte", "aria-label": `Aufgabe ${a.name}, höchstens ${komma(a.max)} Punkte`, disabled: lesen || e.nb || e.nachschreiben, autocomplete: "off" });
      input.value = wert === undefined ? "" : komma(wert, 2);
      const sichern = () => {
        const text = input.value.trim().replace(",", ".");
        const alt = ((eintrag(p.id).korrektur || {}).punkte || {})[a.id];
        const neu = text === "" ? null : Number(text);
        if (neu !== null && (Number.isNaN(neu) || neu < 0 || neu > Number(a.max) || Math.round(neu * 2) !== neu * 2)) {
          meldung(`Bitte 0 bis ${komma(a.max)} Punkte eingeben (halbe Punkte erlaubt).`, { fehler: true });
          input.value = alt === undefined ? "" : komma(alt, 2);
          return;
        }
        if ((alt === undefined && neu === null) || alt === neu) return;
        speichern((d) => korr.punkteSetzen(d, p.id, a.id, neu, sekII), `${p.vorname}: ${a.name} ${neu === null ? "leer" : komma(neu, 2) + " P."}`, () => {
          // Neu zeichnen, ohne den Fokus im gerade benutzten Feld zu verlieren
          const fokus = [...eingabeBereich.querySelectorAll("input.kt-punkte")].indexOf(document.activeElement);
          zeichneKopf();
          zeichneListe();
          zeichneEingabe();
          zeichneUnten();
          if (fokus >= 0) eingabeBereich.querySelectorAll("input.kt-punkte")[fokus]?.focus({ preventScroll: true });
        });
      };
      input.addEventListener("change", sichern);
      input.addEventListener("keydown", (ev) => {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        input.blur();
        const weiter = felder[i + 1];
        if (weiter) weiter.querySelector("input").focus();
        else {
          const nachste = naechstePerson();
          if (nachste) setTimeout(() => waehle(nachste.id, { fokus: true }), 50);
        }
      });
      return h("label", { class: "kt-aufgabe" }, h("span", { class: "kt-aufgabe-name" }, a.name), input, h("span", { class: "kt-aufgabe-max leise" }, `/ ${komma(a.max)}`));
    });

    function zeigeErgebnis() {
      const ek = eintrag(p.id);
      const b = korr.berechnung(leistung().korrektur, sekII, ek.korrektur);
      const ueb = ek.korrektur && ek.korrektur.ueberschrieben;
      ersetze(
        ergebnis,
        h("p", { class: "kt-summe" }, `Summe ${komma(b.summe, 2)} von ${komma(b.max, 2)}`, b.prozent !== null ? ` · ${komma(b.prozent)} %` : "", b.note !== null ? h("strong", {}, ` · Note laut Schlüssel: ${notenText(sekII, b.note)}`) : h("span", { class: "leise" }, ` · noch ${b.max ? aufgaben.length - b.ausgefuellt : 0} Aufgabe(n) offen`)),
        ueb ? h("p", { class: "klein" }, `✎ Überschrieben: ${notenText(sekII, ek.note)} (berechnet ${notenText(sekII, b.note) || "–"}) `, lesen ? null : textlink("Überschreibung entfernen", () => speichern((d) => korr.ueberschreibungEntfernen(d, p.id), `${p.vorname}: berechnete Note gilt`), { pfeil: false, klasse: "textlink-leise" })) : null
      );
    }
    zeigeErgebnis();
    ersetze(
      eingabeBereich,
      titel,
      e.nb || e.nachschreiben ? h("p", { class: "klein leise" }, e.nb ? "Nicht bewertbar." : "Fehlt – nachschreiben. Nimm „nachschreiben“ zurück, um Punkte einzutragen; eine Note setzt „nachgeschrieben“.") : null,
      h("div", { class: "kt-aufgaben" }, felder),
      ergebnis,
      h("details", { class: "kt-ueberschreiben" }, h("summary", {}, "Note überschreiben (z. B. Darstellungsleistung)"), noteWahl("Note von Hand – die berechnete bleibt sichtbar")),
      sonder
    );
  }

  // ---------- Unten: Hinweise, ausgenommene Personen, Ergebnis ----------
  function zeichneUnten() {
    const z = tresor.daten();
    const l = leistung();
    const t = korr.teilnehmer(z, l);
    const f = korr.fortschritt(z, l);
    ersetze(
      hinweise,
      t.belegungFehlt.length ? hinweis(`Belegung fehlt – bitte im Kurs festlegen: ${t.belegungFehlt.map((p) => m.anzeigeName(p)).join(", ")}. Sie werden erst mitgezählt, wenn die Belegung gesetzt ist.`, { art: "hinweis-butter" }) : null,
      l.korrektur.abgeschlossen === "nachschreiben" ? hinweis(`Abgeschlossen – ${f.nachschreiben} nachschreiben offen.`, { art: "hinweis-butter" }) : null
    );
    const s = n.notenspiegel(z, l);
    const drittel = korr.drittelUnterAusreichend(z, l);
    ersetze(
      unten,
      h(
        "section",
        { class: "karte" },
        ueberschrift(f.fertig ? "Alle korrigiert" : "Zwischenstand", "Notenspiegel", "h2"),
        h("div", { class: "notenspiegel" }, s.reihen.map(([r, a]) => h("div", { class: "ns-spalte" }, h("span", { class: "ns-balken", style: `height:${s.anzahl ? Math.max(4, (a / s.anzahl) * 120) : 4}px` }), h("strong", {}, String(a)), h("small", {}, sekII ? r + " P." : r)))),
        h("p", {}, s.durchschnitt === null ? "Noch keine Noten." : `Durchschnitt: ${sekII ? komma(s.durchschnitt) + " P." : komma(s.durchschnitt, 2)} · ${s.anzahl} Noten`),
        drittel ? hinweis("Mehr als ein Drittel unter „ausreichend“ – bitte prüfen, ob die Schulleitung informiert bzw. um Genehmigung gebeten werden muss.", { art: "hinweis-butter" }) : null,
        f.fertig && !l.korrektur.abgeschlossen && !lesen ? h("div", { class: "aktionen" }, knopfHaupt("Korrektur abschließen", () => abschliessen(), { symbolName: "haken" })) : null
      ),
      t.ausgenommen.length
        ? h(
            "section",
            { class: "karte" },
            ueberschrift("Nicht in dieser Korrektur", "Herausgenommen", "h2"),
            h(
              "ul",
              { class: "liste" },
              t.ausgenommen.map((p) => h("li", {}, h("span", {}, m.listenName(p)), lesen ? null : textlink("wieder aufnehmen", () => speichern((d) => (d.korrektur.ausgenommen = (d.korrektur.ausgenommen || []).filter((x) => x !== p.id)), `${p.vorname} wieder aufgenommen`), { pfeil: false, klasse: "textlink-leise" })))
            )
          )
        : null,
      sekII && t.muendlich.length ? h("p", { class: "klein leise" }, `Schreiben laut Belegung keine Klausur (z. B. GKM): ${t.muendlich.length}`) : null
    );
  }

  alles();
}

// =====================================================================
// Aufgaben und Notenschlüssel
// =====================================================================
export function aufgabenPopup(id, danach) {
  const z = tresor.daten();
  const l = z.leistungen.find((x) => x.id === id);
  const k = m.kurs(z, l.kurs);
  const sekII = m.istSekII(k);
  const entwurf = structuredClone(l.korrektur);
  entwurf.aufgaben = entwurf.aufgaben || [];
  const popup = oeffnePopup({ kicker: l.titel, titel: "Aufgaben und Notenschlüssel", breit: true });
  const bereich = h("div", { class: "formular" });
  const zahl = (wert, setzen, attr = {}) => {
    const el = h("input", { type: "text", inputmode: "decimal", class: "kt-zahl", ...attr });
    el.value = wert === undefined || wert === null ? "" : komma(wert, 2);
    el.addEventListener("change", () => {
      const w = Number(el.value.replace(",", "."));
      if (!Number.isNaN(w)) setzen(w);
      zeichne();
    });
    return el;
  };
  function zeichne() {
    const summe = korr.maxPunkte(entwurf);
    const schl = [...entwurf.schluessel].sort((a, b) => b.ab - a.ab);
    ersetze(
      bereich,
      h("h3", { class: "kt-unter" }, "Aufgaben"),
      entwurf.aufgaben.length
        ? h(
            "div",
            { class: "kt-aufgaben-bearbeiten" },
            entwurf.aufgaben.map((a, i) =>
              h(
                "div",
                { class: "kt-aufgabe-zeile" },
                (() => {
                  const name = h("input", { type: "text", maxlength: "20", "aria-label": "Name der Aufgabe", placeholder: `Aufgabe ${i + 1}` });
                  name.value = a.name;
                  name.addEventListener("input", () => (a.name = name.value));
                  return name;
                })(),
                zahl(a.max, (w) => (a.max = Math.max(0.5, Math.round(w * 2) / 2)), { "aria-label": `Höchstpunkte ${a.name}` }),
                h("span", { class: "leise" }, "P."),
                h("button", { type: "button", class: "symbolknopf", "aria-label": `Aufgabe ${a.name} entfernen`, onclick: () => (entwurf.aufgaben.splice(i, 1), zeichne()) }, symbol("schliessen"))
              )
            )
          )
        : h("p", { class: "klein leise" }, "Noch keine Aufgaben."),
      h(
        "div",
        { class: "aktionen" },
        textlink("Aufgabe hinzufügen", () => (entwurf.aufgaben.push({ id: m.neueId(), name: String(entwurf.aufgaben.length + 1), max: 10 }), zeichne()), { symbolName: "hinzufuegen", pfeil: false }),
        h("strong", {}, `Summe: ${komma(summe, 2)} Punkte`)
      ),
      h(
        "div",
        { class: "nr-kopf-zeile" },
        h("h3", { class: "kt-unter" }, sekII ? "Notenschlüssel (Notenpunkte ab … %)" : "Notenschlüssel (Note ab … %)"),
        summe
          ? textlink("Für Word kopieren", () => wordTabelleKopieren(nrWordZeilen(tresor.daten(), { sekII, gesamt: summe, tendenzen: true, schluesselEigen: { schluessel: entwurf.schluessel, rundung: entwurf.rundung } }), wordEinstellungen(tresor.daten())), { symbolName: "kopieren", pfeil: false, klasse: "textlink-leise" })
          : null
      ),
      h(
        "div",
        { class: "kt-schluessel" },
        schl.map((s) =>
          h(
            "label",
            { class: "kt-schluessel-zeile" },
            h("span", { class: "kt-schluessel-note" }, sekII ? `${s.note} P.` : `Note ${s.note}`),
            s.ab === 0 && s === schl[schl.length - 1] ? h("span", { class: "leise" }, "darunter") : [h("span", { class: "leise" }, "ab"), zahl(s.ab, (w) => (s.ab = Math.max(0, Math.min(100, w))), { "aria-label": `Prozent für ${s.note}` }), h("span", { class: "leise" }, "%")],
            summe ? h("small", { class: "leise" }, ` ≙ ${komma(korr.punktGrenze(entwurf, s.ab, summe), 1)} P.`) : null
          )
        )
      ),
      sekII ? null : schalter("Tendenzen (+ / −)", entwurf.tendenzen, (an) => ((entwurf.tendenzen = an), zeichne()), { hilfe: schl.some((x) => /[+−-]$/.test(String(x.note))) ? "Grenzen laut Schulschlüssel (1+, 1, 1− … einzeln). Aus: nur ganze Noten." : "Jede Notenspanne wird in drei gleich große Teile geteilt: +, glatt, −." }),
      entwurf.rundung === "kaufmaennisch" ? h("p", { class: "klein leise" }, "Punktgrenzen kaufmännisch auf ganze Punkte gerundet (wie in der Tabelle der Schule).") : h("p", { class: "klein leise" }, "Älterer Schlüssel: Grenzen genau nach Prozent. „Schulschlüssel laden“ stellt auf die Tabelle der Schule um."),
      h(
        "div",
        { class: "aktionen" },
        textlink("Schulschlüssel laden", () => (Object.assign(entwurf, korr.schulVorlage(sekII)), zeichne()), { pfeil: false, klasse: "textlink-leise" }),
        textlink("Meine Vorlage laden", () => {
          const v = korr.vorlageVon(tresor.daten(), sekII);
          entwurf.schluessel = structuredClone(v.schluessel);
          entwurf.rundung = v.rundung;
          if (!sekII) entwurf.tendenzen = !!v.tendenzen;
          zeichne();
        }, { pfeil: false, klasse: "textlink-leise" }),
        textlink(`Als meine Vorlage (${sekII ? "Sek II" : "Sek I"}) speichern`, async () => {
          await tresor.aendern((d) => {
            d.einstellungen.korrektur = { vorlageSekI: null, vorlageSekII: null, ...(d.einstellungen.korrektur || {}) };
            d.einstellungen.korrektur[sekII ? "vorlageSekII" : "vorlageSekI"] = { schluessel: structuredClone(entwurf.schluessel), tendenzen: !!entwurf.tendenzen, rundung: entwurf.rundung };
          });
          meldung("Als Vorlage gespeichert – gilt für neue Korrekturen.");
        }, { pfeil: false, klasse: "textlink-leise" }),
        ((tresor.daten().einstellungen.korrektur || {})[sekII ? "vorlageSekII" : "vorlageSekI"])
          ? textlink("Eigene Vorlage entfernen (dann gilt der Schulschlüssel)", async () => {
              await tresor.aendern((d) => void ((d.einstellungen.korrektur = { ...(d.einstellungen.korrektur || {}) })[sekII ? "vorlageSekII" : "vorlageSekI"] = null));
              meldung("Eigene Vorlage entfernt – neue Korrekturen nutzen den Schulschlüssel.");
              zeichne();
            }, { pfeil: false, klasse: "textlink-leise" })
          : null
      )
    );
  }
  zeichne();
  popup.koerper.append(bereich);

  async function uebernehmen(neuRechnen) {
    try {
      if (neuRechnen) await tresor.sicherungspunktAnlegen("Vor dem Neuberechnen einer Korrektur");
      await notenAendern((d) => {
        m.pruefeKursBeschreibbar(d, k);
        const x = d.leistungen.find((y) => y.id === id);
        x.korrektur = { ...x.korrektur, aufgabenAn: true, aufgaben: entwurf.aufgaben.filter((a) => Number(a.max) > 0).map((a, i) => ({ ...a, name: a.name.trim() || String(i + 1) })), schluessel: entwurf.schluessel, tendenzen: !sekII && !!entwurf.tendenzen, rundung: entwurf.rundung };
        // Berechnete Noten aktualisieren; Noten ändern sich nur, wenn du „Neu berechnen“ bestätigt hast
        // (ohne Rückfrage gibt es keine betroffene Note). Überschriebene Noten bleiben immer.
        korr.neuBerechnen(x, sekII);
      }, neuRechnen ? "Notenschlüssel geändert – Noten neu berechnet" : "Aufgaben und Notenschlüssel gespeichert", danach);
    } catch (f) {
      protokolliere("Notenschlüssel", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
  }

  anhaengen(
    popup.fuss,
    knopfHaupt("Speichern", () => {
      const betroffen = korr.neuberechnungBetrifft(l, sekII, { ...l.korrektur, aufgaben: entwurf.aufgaben, schluessel: entwurf.schluessel, tendenzen: entwurf.tendenzen, rundung: entwurf.rundung });
      popup.schliessen();
      if (!betroffen) return uebernehmen(false);
      const frage = oeffnePopup({ kicker: l.titel, titel: "Noten neu berechnen?" });
      frage.koerper.append(h("p", {}, `${betroffen === 1 ? "Bei 1 Person ändert" : `Bei ${betroffen} Personen ändert`} sich die Note laut neuem Schlüssel. Überschriebene Noten bleiben unverändert.`), h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."));
      anhaengen(
        frage.fuss,
        knopfHaupt("Neu berechnen", () => (frage.schliessen(), uebernehmen(true))),
        textlink("Abbrechen (nichts ändern)", () => frage.schliessen(), { pfeil: false, klasse: "textlink-leise" })
      );
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

// =====================================================================
// Ergebnisse als PDF (Druckansicht, DIN A4 hoch)
// =====================================================================
function ergebnisseDrucken(id) {
  let mitNamen = true;
  const popup = oeffnePopup({ kicker: "Export", titel: "Ergebnisse als PDF" });
  anhaengen(
    popup.koerper,
    hinweis("Die PDF-Datei enthält Noten und ist nicht verschlüsselt. Speichere sie nur an einem sicheren Ort.", { art: "hinweis-warm" }),
    chipAuswahl([[true, "mit Namen"], [false, "ohne Namen (nur Notenspiegel und Durchschnitt)"]], true, (w) => (mitNamen = w), { klasse: "chips-klein" }),
    h("p", { class: "klein leise" }, "Im nächsten Schritt siehst du eine Vorschau. Dort wählst du „Drucken“ oder „Als PDF speichern“.")
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("PDF erstellen", () => (popup.schliessen(), drucken(id, mitNamen)), { symbolName: "datei" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function drucken(id, mitNamen) {
  const z = tresor.daten();
  const l = z.leistungen.find((x) => x.id === id);
  const k = m.kurs(z, l.kurs);
  const sekII = m.istSekII(k);
  const s = n.notenspiegel(z, l);
  const aufgaben = l.korrektur.aufgabenAn ? l.korrektur.aufgaben || [] : [];
  const personen = korr.teilnehmer(z, l).liste;
  const ergebnisText = (e) => {
    const st = korr.stand(e);
    if (st === "nb") return "NB";
    if (st === "nachschreiben") return "nachschreiben";
    if (st === "korrigiert") return notenText(sekII, e.note) + (e.korrektur && e.korrektur.ueberschrieben ? " ✎" : "");
    return "–";
  };
  const bereich = h(
    "div",
    { id: "druckbereich", class: "kt-druck" },
    h("header", { class: "druck-kopf" }, h("div", { class: "titel" }, l.titel), h("div", { class: "druck-angaben" }, `${k.name} · geschrieben am ${m.datumDeutsch(l.datum)} · erstellt am ${datumKurz(jetzt())}`)),
    h("h3", {}, "Notenspiegel"),
    h("table", { class: "druck-tabelle schmal" }, h("thead", {}, h("tr", {}, s.reihen.map(([r]) => h("th", {}, sekII ? `${r} P.` : r)))), h("tbody", {}, h("tr", {}, s.reihen.map(([, a]) => h("td", {}, String(a)))))),
    h("p", {}, s.durchschnitt === null ? "Noch keine Noten." : `Durchschnitt: ${sekII ? komma(s.durchschnitt) + " Punkte" : komma(s.durchschnitt, 2)} · ${s.anzahl} Noten`),
    mitNamen
      ? h(
          "table",
          { class: "druck-tabelle" },
          h("thead", {}, h("tr", {}, h("th", {}, "Name"), aufgaben.map((a) => h("th", {}, `${a.name} (${komma(a.max)})`)), aufgaben.length ? h("th", {}, `Summe (${komma(korr.maxPunkte(l.korrektur))})`) : null, h("th", {}, sekII ? "Punkte" : "Note"))),
          h(
            "tbody",
            {},
            personen.map((p) => {
              const e = (l.eintraege || {})[p.id] || {};
              const pk = (e.korrektur && e.korrektur.punkte) || {};
              const b = korr.berechnung(l.korrektur, sekII, e.korrektur);
              return h("tr", {}, h("td", {}, `${p.nachname}, ${p.vorname}`), aufgaben.map((a) => h("td", {}, pk[a.id] === undefined ? "" : komma(pk[a.id], 2))), aufgaben.length ? h("td", {}, b.ausgefuellt ? komma(b.summe, 2) : "") : null, h("td", {}, ergebnisText(e)));
            })
          )
        )
      : null,
    h("p", { class: "druck-fuss" }, mitNamen ? "✎ = von der Lehrkraft überschrieben · NB = nicht bewertbar" : "Ohne Namen – nur Notenspiegel und Durchschnitt.")
  );
  druckVorschau(bereich, { hoch: true, titel: l.titel });
}
