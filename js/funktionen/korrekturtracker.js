// Korrekturtracker im Bullet-Journal-Stil (Auftrag 12) – Karte auf der Startseite und Kopf der Korrekturansicht.
// Dieselben Daten wie Korrektur und Notentabelle (keine Kopie): Stände aus korrekturen.js, Noten aus der Leistung.
import { h, anhaengen, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as korr from "../speicher/korrekturen.js";
import { anzeigeNamen } from "../speicher/sitzplan.js";
import { notenAuswahl, notenAendern } from "./notenauswahl.js";
import { journalKopf, kaestchen, augeZu, langDruck } from "./journal.js";

const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const komma = (x, s = 1) => x.toFixed(s).replace(".", ",");

/** Kästchen-Darstellung eines Korrekturstands. */
export function korrekturKaestchen(st, e, sekII, verdeckt) {
  if (st === "angefangen") return kaestchen({ zustand: "schraeg" });
  if (st === "korrigiert") return kaestchen({ zustand: "haken", note: verdeckt ? null : sekII ? String(e.note) : String(e.note) });
  if (st === "nachschreiben") return kaestchen({ zustand: "gestrichelt", inhalt: symbol("wiederherstellen") });
  if (st === "nb") return kaestchen({ zustand: "gestrichelt", inhalt: "NB" });
  return kaestchen({ zustand: "leer" });
}

/** Strichliste: 5er-Bündel (vier Striche, einer quer) und Rest. */
function striche(anzahl) {
  const teile = [];
  for (let i = 0; i < Math.floor(anzahl / 5); i++) teile.push(h("span", { class: "kt-j-fuenf" }, "||||"));
  if (anzahl % 5) teile.push(h("span", { class: "kt-j-rest" }, "|".repeat(anzahl % 5)));
  return teile;
}

/**
 * Journal-Karte einer Korrektur. neu = neu zeichnen nach einer Änderung.
 * Optionen: menue (Knopf „…“ rechts), zusatz (z. B. „Rückgabe ändern“), mitLink (Link „Zur Korrektur“).
 */
export function korrekturTracker(z, l, { neu, menue = null, zusatz = null, mitLink = true, ebene = "h2" } = {}) {
  const k = m.kurs(z, l.kurs);
  const sekII = m.istSekII(k);
  const lesen = m.schuljahr(z, k.schuljahr).archiviert;
  const f = korr.fortschritt(z, l);
  const personen = korr.reihenfolge(z, l, "stapel");
  const namen = anzeigeNamen(personen);
  const verdeckt = augeZu();
  const t = korr.termin(z, l, m.isoDatum(jetzt()));
  const spiegel = n.notenspiegel(z, l);
  const speichern = (fn, text) =>
    notenAendern((d) => {
      m.pruefeBeschreibbar(d, k.schuljahr);
      fn(d.leistungen.find((x) => x.id === l.id));
    }, text, neu);

  const feld = (p) => {
    const e = (l.eintraege || {})[p.id] || {};
    const st = korr.stand(e);
    const knopf = h(
      "button",
      { type: "button", class: `kt-j-feld st-${st}`, disabled: lesen, "aria-label": `${namen.get(p.id)}: ${korr.STAENDE[st].name}` },
      korrekturKaestchen(st, e, sekII, verdeckt),
      h("span", { class: "kt-j-name" }, namen.get(p.id))
    );
    // Tipp: offen → angefangen; angefangen/korrigiert → Note eintragen; sonst Menü. Langer Druck: Menü.
    langDruck(knopf, () => menueFuer(knopf, p, e, st));
    knopf.addEventListener("click", () => {
      if (st === "offen") return speichern((ld) => n.eintragSetzen(ld, p.id, { korrektur: { ...(e.korrektur || {}), angefangen: true } }), `${namen.get(p.id)}: angefangen`);
      if (st === "angefangen" || st === "korrigiert") return notePopup(knopf, p, e);
      menueFuer(knopf, p, e, st);
    });
    return knopf;
  };

  function notePopup(anker, p, e) {
    const popup = oeffnePopup({ kicker: l.titel, titel: namen.get(p.id), anker });
    anhaengen(
      popup.koerper,
      l.korrektur.aufgabenAn ? h("p", { class: "klein leise" }, "Diese Korrektur nutzt Aufgabenpunkte. ", textlink("Punkte eintragen", () => (popup.schliessen(), (location.hash = `#/korrekturen/${l.id}`)), { pfeil: false })) : null,
      notenAuswahl(sekII, e.note ?? null, (w) => {
        popup.schliessen();
        speichern((ld) => korr.noteSetzen(ld, p.id, w), `${namen.get(p.id)}: ${w === null ? "Note entfernt" : "Note eingetragen"}`);
      })
    );
  }

  function menueFuer(anker, p, e, st) {
    if (lesen) return;
    aktionsMenue(anker, namen.get(p.id), [
      { text: e.nachschreiben ? "Nachschreiben zurücknehmen" : "fehlt – nachschreiben", symbolName: "uhr", aktion: () => speichern((ld) => n.eintragSetzen(ld, p.id, { nachschreiben: !e.nachschreiben, note: null, nb: null }), `${namen.get(p.id)}: ${e.nachschreiben ? "zurückgenommen" : "nachschreiben"}`) },
      { text: e.nb ? "NB zurücknehmen" : "NB – nicht bewertbar", symbolName: "schliessen", aktion: () => speichern((ld) => n.eintragSetzen(ld, p.id, { nb: !e.nb, note: null, nachschreiben: null }), `${namen.get(p.id)}: ${e.nb ? "NB zurückgenommen" : "NB"}`) },
      st !== "offen"
        ? {
            text: st === "korrigiert" ? "Note entfernen, zurück auf offen" : "Zurück auf offen",
            symbolName: "wiederherstellen",
            aktion: () =>
              speichern((ld) => {
                n.eintragSetzen(ld, p.id, { note: null, nb: null, nachschreiben: null });
                const x = ld.eintraege[p.id];
                if (x && x.korrektur) n.eintragSetzen(ld, p.id, { korrektur: { ...x.korrektur, angefangen: false } });
              }, `${namen.get(p.id)}: offen`),
          }
        : null,
    ]);
  }

  // Kopf: Kicker „KORREKTUR · RÜCKGABE FR 18.12.“, Titel „8A Englisch – KA 2“, Chip „noch 6 Tage“, Auge
  const r = l.korrektur.rueckgabe;
  const kicker = `Korrektur${r ? ` · Rückgabe ${WT[m.ausIso(r).getDay()]} ${m.tagMonat(r)}` : ""}`;
  const chip = !t
    ? null
    : t.ueberfaellig
      ? h("span", { class: "kt-j-chip" }, "überfällig")
      : t.heute
        ? h("span", { class: "kt-j-chip" }, "heute")
        : t.nochTage > 0
          ? h("span", { class: "kt-j-chip" }, `noch ${t.nochTage} ${t.nochTage === 1 ? "Tag" : "Tage"}`)
          : null;
  const kurzTitel = `${k.name} – ${l.titel}`;
  const ds = spiegel.durchschnitt;

  return h(
    "section",
    { class: `karte journal kt-j kf-${k.farbe}` },
    journalKopf({ kicker, titel: kurzTitel, markiert: l.titel, farbe: k.farbe, auge: true, beiAuge: neu, washi: true, ebene, rechts: [chip, menue] }),
    h(
      "div",
      { class: "kt-j-stand" },
      h("span", { class: "kt-j-punkte", "aria-hidden": "true" }, personen.map((p) => h("span", { class: "kt-j-punkt" + (korr.stand((l.eintraege || {})[p.id]) === "korrigiert" ? " voll" : "") }))),
      h("strong", {}, `${f.korrigiert} / ${f.gesamt}`),
      !verdeckt && ds !== null ? h("span", { class: "kt-j-schnitt" }, `Ø ${sekII ? `${komma(ds, 1)} P.` : komma(ds, 1)}`) : null,
      zusatz
    ),
    h("div", { class: "kt-j-raster" }, personen.map(feld)),
    h(
      "div",
      { class: "kt-j-unten" },
      verdeckt
        ? h("span", { class: "klein leise" }, "Noten ausgeblendet")
        : h(
            "div",
            { class: "kt-j-spiegel", "aria-label": "Notenspiegel" },
            spiegel.reihen.map(([note, anzahl]) => h("span", { class: "kt-j-reihe" }, h("strong", {}, note), " ", anzahl ? striche(anzahl) : h("span", { class: "leise" }, "–")))
          ),
      h(
        "div",
        { class: "kt-j-legende" },
        [
          ["leer", "offen"],
          ["schraeg", "angefangen"],
          ["haken", "korrigiert"],
          ["nach", "nachschreiben"],
          ["nb", "NB"],
        ].map(([z2, text]) => h("span", {}, z2 === "nach" ? kaestchen({ zustand: "gestrichelt", inhalt: symbol("wiederherstellen"), klasse: "mini" }) : z2 === "nb" ? kaestchen({ zustand: "gestrichelt", inhalt: "NB", klasse: "mini" }) : kaestchen({ zustand: z2, klasse: "mini" }), " ", text))
      )
    ),
    mitLink ? h("div", { class: "aktionen" }, textlink("Zur Korrektur", () => (location.hash = `#/korrekturen/${l.id}`)), h("span", { class: "klein leise" }, "Tippen: offen → angefangen → Note · lange drücken: nachschreiben, NB, zurück")) : null
  );
}
