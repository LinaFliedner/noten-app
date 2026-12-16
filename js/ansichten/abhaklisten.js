// ===================================================================
// Listen (Auftrag 14) – Reiter „Listen“ in Kurs und Klassenleitung. EINE Darstellung für beide.
//   Übersicht (Karten, Filter, Suche, Reihenfolge) → eine Liste in Tabelle (Journal-Raster) oder auf dem Sitzplan.
//   Tabelle und Sitzplan lesen dieselben Einträge (speicher/listen.js) und rufen dieselben Funktionen auf.
//   Ein Tipp = eine Speicherung (mit Rückgängig). Leer = nicht gespeichert.
// ===================================================================
import * as mk from "../funktionen/merkmale.js";
import * as n from "../speicher/noten.js";
import { h, ersetze, anhaengen, knopfHaupt, textlink, hinweis, feld, eingabe, chipAuswahl, schalter } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { ziehenAktivieren } from "../kern/ziehen.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as li from "../speicher/listen.js";
import { sitzplanFuer } from "../speicher/sitzplan.js";
import { sitzplanAnsicht } from "./sitzplanansicht.js";
import { journalKopf, journalRaster, kaestchen } from "../funktionen/journal.js";
import { druckenHoch } from "../funktionen/druckhoch.js";

const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const heuteIso = () => m.isoDatum(jetzt());
const datumKurz = (iso) => (iso ? `${WT[m.ausIso(iso).getDay()]} ${m.tagMonat(iso)}` : "");
const QUARTALE = [["q1", "1. Quartal"], ["q2", "2. Quartal"], ["q3", "3. Quartal"], ["q4", "4. Quartal"]];
const ART_SYMBOL = { abhaken: "haken", sonstige: "liste", eva: "uhr", hausaufgaben: "material" };

// Nur im Arbeitsspeicher: Ansicht und Filter (kein Speichern beim Umschalten)
const wahl = { ansicht: "tabelle", spalte: null, kategorie: null, quartal: "", art: "", suche: "" };
tresor.beiSperre(() => Object.assign(wahl, { ansicht: "tabelle", spalte: null, kategorie: null, quartal: "", art: "", suche: "" }));

// ---------- Speichern mit Rückgängig (nur der Bereich „listen“ wird zurückgesetzt) ----------
let leiste = null;
tresor.beiSperre(() => leiste && leiste.remove());
async function listenAendern(fn, text, danach) {
  const vorher = tresor.daten().listen || [];
  try {
    const ok = await tresor.aendern((d) => {
      d.listen = d.listen || [];
      fn(d);
    });
    if (!ok) return false;
    if (leiste) leiste.remove();
    const el = dauerMeldung(
      [
        h("span", {}, text),
        h("button", { type: "button", class: "textlink", onclick: async () => (el.remove(), await tresor.aendern((d) => void (d.listen = structuredClone(vorher))), meldung(`Rückgängig: ${text}`), danach()) }, "Rückgängig"),
      ],
      "rueckgaengig-leiste"
    );
    leiste = el;
    setTimeout(() => el.remove(), 5000);
    danach();
    return true;
  } catch (fehler) {
    protokolliere("Liste", fehler);
    meldung("Das hat nicht geklappt.", { fehler: true });
    return false;
  }
}

/** Kästchen für einen Status. */
export function statusKaestchen(l, status, text = "") {
  let k;
  if (!status) k = kaestchen({ zustand: "leer" });
  else if (status === "ok") k = kaestchen({ zustand: "haken" });
  else if (status === "gut") k = kaestchen({ zustand: "haken", inhalt: h("span", { class: "jl-stern" }, symbol("stern")) });
  else if (status === "nicht") k = kaestchen({ zustand: "strich" });
  else k = kaestchen({ zustand: "zeichen", inhalt: (li.statusInfo(l, status) || ["", "?"])[1] });
  if (text) k.append(h("span", { class: "jl-notiz", title: text }, "·"));
  return k;
}

/** Ort der Liste (Kurs oder Klasse) aus der Adresse ablesen: …/listen/<Liste-id> */
const listeAusAdresse = () => {
  const teile = location.hash.split("/");
  const i = teile.indexOf("listen");
  return i >= 0 && teile[i + 1] ? decodeURIComponent(teile[i + 1]) : null;
};
const basisAdresse = (ort) => (ort.kurs ? `#/kurse/${ort.kurs}/listen` : `#/klassenleitung/${ort.klasse}/listen`);

/**
 * Bereich „Listen“. ort = { kurs } oder { klasse }. farbe = Kurs- bzw. Klassenfarbe.
 */
export function listenBereich(ziel, { kurs = null, klasse = null, farbe = "course-06", lesen = false, neu }) {
  const ort = kurs ? { kurs } : { klasse };
  const lid = listeAusAdresse();
  const z = tresor.daten();
  if (lid && li.liste(z, lid)) return listeSeite(ziel, li.liste(z, lid), { ort, farbe, lesen, neu });
  uebersicht(ziel, { ort, farbe, lesen, neu });
}

// =====================================================================
// Übersicht: Karten pro Liste, Filter, Suche, Reihenfolge
// =====================================================================
function uebersicht(ziel, { ort, farbe, lesen, neu }) {
  const z = tresor.daten();
  const alle = li.listenVon(z, ort);
  const suche = h("input", { type: "search", placeholder: "Liste suchen", "aria-label": "Liste suchen" });
  suche.value = wahl.suche;
  const karten = h("div", { class: "jl-uebersicht" });
  const passt = (l) =>
    (!wahl.quartal || li.quartalVon(z, l) === wahl.quartal) &&
    (!wahl.art || l.art === wahl.art) &&
    (!wahl.suche || l.titel.toLowerCase().includes(wahl.suche.toLowerCase()));
  const zeichneKarten = () => {
    const liste = alle.filter(passt);
    ersetze(
      karten,
      liste.length
        ? liste.map((l) => {
            const offen = li.offenGesamt(z, l);
            return h(
              "a",
              { class: `jl-karte-klein kf-${farbe}`, href: `${basisAdresse(ort)}/${l.id}`, "data-ziehen": lesen ? null : l.id, "data-ablage": l.id },
              h("span", { class: "jl-art", title: li.artName(l.art) }, symbol(ART_SYMBOL[l.art] || "liste")),
              h("span", { class: "jl-karte-titel" }, l.titel),
              h("span", { class: "klein leise" }, [li.artName(l.art), l.datum ? datumKurz(l.datum) : null, (QUARTALE.find(([q]) => q === li.quartalVon(z, l)) || [, ""])[1]].filter(Boolean).join(" · ")),
              h("span", { class: "klein" }, l.art === "sonstige" ? `${l.kategorien.length} Kategorien` : offen ? `${offen} noch offen` : "alles eingetragen")
            );
          })
        : h("p", { class: "liste-leer" }, alle.length ? "Keine Liste passt zum Filter." : "Noch keine Listen. Mit „Liste“ legst du eine an – Abhaken, Sonstige Liste (z. B. Gruppen), EVA/OLZ oder Hausaufgaben.")
    );
  };
  suche.addEventListener("input", () => ((wahl.suche = suche.value), zeichneKarten()));
  zeichneKarten();
  // Reihenfolge per Ziehen (wird gespeichert)
  if (!lesen)
    ziehenAktivieren(karten, {
      greifbar: "[data-ziehen]",
      beginnen: (el) => el.dataset.ziehen,
      ablegen: (id, x, y, zielEl) => {
        if (!zielEl || zielEl.dataset.ablage === id) return;
        const ids = alle.map((l) => l.id).filter((x2) => x2 !== id);
        ids.splice(ids.indexOf(zielEl.dataset.ablage), 0, id);
        listenAendern((d) => li.reihenfolgeSetzen(d, ids), "Reihenfolge geändert", neu);
      },
    });
  anhaengen(
    ziel,
    h("div", { class: "reiter-aktionen" }, lesen ? null : knopfHaupt("Liste", () => listePopup(ort, null, neu), { symbolName: "hinzufuegen" })),
    h(
      "div",
      { class: "jl-filter" },
      chipAuswahl([["", "Alle Quartale"], ...QUARTALE], wahl.quartal, (w) => ((wahl.quartal = w), zeichneKarten()), { beschriftung: "Quartal", klasse: "chips-klein" }),
      chipAuswahl([["", "Alle Arten"], ...li.ARTEN], wahl.art, (w) => ((wahl.art = w), zeichneKarten()), { beschriftung: "Listenart", klasse: "chips-klein" }),
      suche
    ),
    karten,
    alle.length > 1 && !lesen ? h("p", { class: "klein leise" }, "Reihenfolge: Karte gedrückt halten und an die neue Stelle ziehen.") : null
  );
}

// =====================================================================
// Eine Liste: Tabelle | Sitzplan
// =====================================================================
function listeSeite(ziel, l0, { ort, farbe, lesen, neu }) {
  const z = tresor.daten();
  const l = li.liste(z, l0.id);
  const personen = li.personen(z, l);
  const sonstige = l.art === "sonstige";
  const name = (pid) => {
    const p = personen.find((x) => x.id === pid) || m.person(z, pid);
    return p ? `${p.nachname}, ${p.vorname}`.replace(/, $/, "") : "";
  };
  if (!sonstige && (!wahl.spalte || !l.spalten.some((s) => s.id === wahl.spalte))) wahl.spalte = l.spalten[l.spalten.length - 1] ? l.spalten[l.spalten.length - 1].id : null;
  if (sonstige && (!wahl.kategorie || !l.kategorien.some((k) => k.id === wahl.kategorie))) wahl.kategorie = l.kategorien[0] ? l.kategorien[0].id : null;
  const heute = heuteIso();

  // ---------- gemeinsame Aktionen (Tabelle und Sitzplan) ----------
  const tippen = (pid, sid) => {
    if (lesen) return;
    if (sonstige) {
      const kat = l.kategorien.find((k) => k.id === sid);
      return listenAendern((d) => li.kategorieUmschalten(d, l.id, pid, sid), `${name(pid)}: ${kat ? kat.name : "Kategorie"}`, neu);
    }
    const neuSt = li.naechsterStatus(l, li.statusVon(l, sid, pid));
    listenAendern((d) => li.setzen(d, l.id, sid, pid, { status: neuSt }), `${name(pid)}: ${neuSt ? li.statusInfo(l, neuSt)[2] : "leer"}`, neu);
  };
  const menue = (pid, sid, anker) => {
    if (lesen || sonstige) return;
    const e = li.eintrag(l, sid, pid) || {};
    const popup = oeffnePopup({ kicker: `${l.titel} · ${(l.spalten.find((s) => s.id === sid) || {}).titel || ""}`, titel: name(pid), anker });
    const text = h("input", { type: "text", maxlength: "80", placeholder: "z. B. bringt Montag", "aria-label": "Freitext" });
    text.value = e.text || "";
    anhaengen(
      popup.koerper,
      chipAuswahl([["", "leer"], ...li.statusListe(l).map(([k, zeichen, n]) => [k, `${zeichen} ${n}`])], e.status || "", (w) => (popup.schliessen(), listenAendern((d) => li.setzen(d, l.id, sid, pid, { status: w || null, text: text.value }), `${name(pid)}: ${w ? li.statusInfo(l, w)[2] : "leer"}`, neu)), { beschriftung: "Status" }),
      feld("Freitext", text)
    );
    anhaengen(popup.fuss, knopfHaupt("Freitext speichern", () => (popup.schliessen(), listenAendern((d) => li.setzen(d, l.id, sid, pid, { text: text.value }), `${name(pid)}: Freitext gespeichert`, neu))));
  };

  const woerter = l.titel.trim().split(/\s+/);
  const kopf = journalKopf({
    kicker: [li.artName(l.art), l.datum ? datumKurz(l.datum) : null, l.notiz || null].filter(Boolean).join(" · "),
    titel: l.titel,
    markiert: woerter.length > 1 ? woerter[woerter.length - 1] : l.titel,
    farbe,
    rechts: h("button", { type: "button", class: "symbolknopf", "aria-label": `Liste ${l.titel}: weitere Aktionen`, onclick: (ev) => listenMenue(ev.currentTarget, l, personen, ort, neu, lesen) }, symbol("mehr")),
  });
  kopf.querySelector(".titel").classList.add("jl-titel-knopf");
  if (!lesen) kopf.querySelector(".titel").addEventListener("click", () => listePopup(ort, l, neu));

  const umschalter = h(
    "div",
    { class: "jl-leiste" },
    textlink("Alle Listen", () => (location.hash = basisAdresse(ort)), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }),
    chipAuswahl([["tabelle", "Tabelle"], ["sitzplan", "Sitzplan"]], wahl.ansicht, (w) => ((wahl.ansicht = w), neu()), { beschriftung: "Ansicht", klasse: "chips-klein" })
  );

  const inhalt = wahl.ansicht === "sitzplan" && l.kurs ? sitzplanTeil() : tabelle();
  anhaengen(ziel, umschalter, h("section", { class: `karte journal jl-karte kf-${farbe}` }, kopf, inhalt));

  // ---------- Tabelle (Journal-Raster) ----------
  function tabelle() {
    const spalten = sonstige
      ? l.kategorien.map((k) => ({ id: k.id, unten: k.name, titel: `Kategorie ${k.name}`, kat: k, beiKopf: lesen ? null : (anker) => kategorieMenue(anker, l, k, neu), beiZelle: lesen ? null : (zl) => tippen(zl.id, k.id) }))
      : l.spalten.map((s) => ({
          id: s.id,
          oben: s.datum ? datumKurz(s.datum) : "",
          datum: s.datum || null,
          unten: s.titel,
          titel: `${s.titel}${s.datum ? ` · ${m.datumDeutsch(s.datum)}` : ""}${li.bewertet(l) && Number(s.gewicht) !== 1 ? ` · Gewicht ${s.gewicht}` : ""}`,
          beiKopf: lesen ? null : (anker) => spaltenMenue(anker, l, s, personen, neu),
          beiZelle: lesen ? null : (zl) => tippen(zl.id, s.id),
          beiLang: lesen ? null : (zl, sp, anker) => menue(zl.id, s.id, anker),
        }));
    // Filter und Angaben unter dem Namen (Nachtrag 09.12.): nur Anzeige, ändert keine Einträge
    const kursObj = l.kurs ? m.kurs(z, l.kurs) : null;
    const sjObj = kursObj ? m.schuljahr(z, kursObj.schuljahr) : m.aktivesSchuljahr(z);
    const filter = mk.filterBedienung(z, l.kurs ? `kurs:${l.kurs}` : `klasse:${l.klasse}`, personen, { kurs: kursObj, zeitraum: kursObj && sjObj ? n.zeitraumAm(sjObj, m.isoDatum(jetzt())) : null, sj: sjObj }, neu);
    const sichtbar = filter.gefiltert(personen);
    const raster = journalRaster({
      gruppen: [{ id: "spalten", titel: li.artName(l.art), spalten }],
      zeilen: sichtbar.map((p) => ({ id: p.id, name: `${p.nachname}, ${p.vorname}`.replace(/, $/, ""), unter: kursObj && mk.angabenUnterNameAn(z) ? mk.angabenText(z, kursObj, p, null) || null : null, beiName: () => (location.hash = `#/schueler/${p.id}`) })),
      zelle: (zl, s) => {
        if (sonstige) return li.kategorienVon(l, zl.id).includes(s.id) ? h("span", { class: `jl-kat kf-${s.kat.farbe}`, title: s.kat.name }) : null;
        const e = li.eintrag(l, s.id, zl.id) || {};
        const frist = (l.spalten.find((x) => x.id === s.id) || {}).datum || l.datum;
        const k = statusKaestchen(l, e.status, e.text);
        if (!e.status && frist && frist < heute && l.art !== "sonstige") k.append(h("span", { class: "jk-ecke", title: "Datum vorbei – noch nichts eingetragen" }));
        return k;
      },
      fuss: (s) => {
        if (sonstige) return String(personen.filter((p) => li.kategorienVon(l, p.id).includes(s.id)).length);
        const c = li.zaehlung(z, l, s.id);
        return `${c.erledigt} / ${c.gesamt}`;
      },
      namensTitel: personen.length ? "" : "Noch niemand",
      klasse: `kf-${farbe}`,
    });
    return [
      h("div", { class: "aktionen jl-filter" }, filter.knopf),
      filter.leiste,
      raster,
      lesen
        ? null
        : h(
            "div",
            { class: "aktionen" },
            sonstige ? textlink("Kategorie", () => kategoriePopup(l, null, neu), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }) : textlink("Spalte", () => spaltePopup(l, null, neu), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }),
            h("span", { class: "klein leise" }, sonstige ? `Kästchen antippen ordnet zu bzw. entfernt · ${l.mehrfach ? "Mehrfachauswahl an" : "eine Kategorie pro Person"}` : `Tippen: ${["leer", ...li.statusListe(l).map((x) => x[1])].join(" → ")} → leer · lange drücken: alle Status und Freitext`)
          ),
    ];
  }

  // ---------- Sitzplan: dieselben Einträge auf dem gespeicherten Sitzplan ----------
  function sitzplanTeil() {
    const sitz = sitzplanFuer(l.kurs);
    if (sitz.status !== "ok") return h("p", { class: "sitzplan-leer" }, "Für diesen Kurs gibt es noch keinen Sitzplan. Die Tabelle zeigt alle Einträge.");
    const auswahlListe = li.listenVon(z, ort);
    const listenWahl = h(
      "select",
      { "aria-label": "Liste wählen", onchange: (ev) => (location.hash = `${basisAdresse(ort)}/${ev.target.value}`) },
      auswahlListe.map((x) => h("option", { value: x.id, selected: x.id === l.id }, `${x.titel}${x.datum ? ` (${m.tagMonat(x.datum)})` : ""}`))
    );
    const teilWahl = sonstige
      ? chipAuswahl(l.kategorien.map((k) => [k.id, k.name]), wahl.kategorie, (w) => ((wahl.kategorie = w), neu()), { beschriftung: "Kategorie", klasse: "chips-klein" })
      : l.spalten.length > 1
        ? chipAuswahl(l.spalten.map((s) => [s.id, s.titel]), wahl.spalte, (w) => ((wahl.spalte = w), neu()), { beschriftung: "Spalte", klasse: "chips-klein" })
        : null;
    const sid = sonstige ? wahl.kategorie : wahl.spalte;
    const ansicht = sitzplanAnsicht(sitz, {
      modus: "bewertung",
      kursFarbe: farbe,
      passend: "locker",
      // Ein Tipp ändert nur den Listenstatus der Person auf diesem Platz – nie den Sitzplatz (feste Personen-ID)
      beiPlatzTipp: (p) => p.person && sid && tippen(p.person.id, sid),
      platzZusatz: (p) => {
        if (!p.person) return null;
        if (sonstige) return h("span", { class: "jl-platz-kats" }, l.kategorien.filter((k) => li.kategorienVon(l, p.person.id).includes(k.id)).map((k) => h("span", { class: `jl-kat kf-${k.farbe}`, title: k.name })));
        const e = li.eintrag(l, sid, p.person.id) || {};
        return h("span", { class: "jl-platz" }, statusKaestchen(l, e.status, e.text));
      },
    });
    return [h("div", { class: "jl-sitz-leiste" }, listenWahl, teilWahl), ansicht, sitz.ohnePlatz.length ? h("p", { class: "klein leise" }, `Ohne Platz: ${sitz.ohnePlatz.map((p) => p.anzeige).join(", ")} – in der Tabelle eintragen.`) : null];
  }
}

function listenMenue(anker, l, personen, ort, neu, lesen) {
  aktionsMenue(anker, l.titel, [
    lesen ? null : { text: "Liste bearbeiten", symbolName: "bearbeiten", aktion: () => listePopup(ort, l, neu) },
    lesen ? null : l.art === "sonstige" ? { text: "Kategorie hinzufügen", symbolName: "hinzufuegen", aktion: () => kategoriePopup(l, null, neu) } : { text: "Spalte hinzufügen", symbolName: "hinzufuegen", aktion: () => spaltePopup(l, null, neu) },
    { text: "Als PDF / drucken", symbolName: "datei", aktion: () => listePdf(l, personen) },
    lesen ? null : { text: "Liste löschen …", symbolName: "loeschen", warnung: true, aktion: () => listeLoeschen(l, ort, neu) },
  ]);
}

/** Löschen mit Vorschau und Sicherungspunkt. */
function listeLoeschen(l, ort, neu) {
  const z = tresor.daten();
  const anzahl = Object.values(l.eintraege || {}).reduce((n, s) => n + Object.keys(s || {}).length, 0);
  const popup = oeffnePopup({ kicker: "Liste löschen", titel: `„${l.titel}“ löschen?` });
  anhaengen(
    popup.koerper,
    h("p", {}, `${anzahl} ${anzahl === 1 ? "Eintrag wird" : "Einträge werden"} mitgelöscht.`),
    li.bewertet(l) && l.kurs ? hinweis("Diese Liste zählt zur Note „EVA / OLZ / Hausaufgaben“. Nach dem Löschen ändert sich die berechnete Bereichsnote.", { art: "hinweis-warm" }) : null,
    h("p", { class: "klein leise" }, "Andere Listen, Noten und Beobachtungen bleiben unverändert. Vorher wird ein Sicherungspunkt angelegt.")
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Löschen", async () => {
      popup.schliessen();
      try {
        await tresor.sicherungspunktAnlegen("Vor dem Löschen einer Liste");
      } catch (f) {
        protokolliere("Sicherungspunkt", f);
      }
      await listenAendern((d) => void (d.listen = d.listen.filter((x) => x.id !== l.id)), `Liste „${l.titel}“ gelöscht`, () => (location.hash = basisAdresse(ort)));
    }, { symbolName: "loeschen" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function spaltenMenue(anker, l, s, personen, neu) {
  aktionsMenue(anker, s.titel, [
    {
      text: "Alle übrigen als ✓",
      symbolName: "haken",
      aktion: () => {
        const offen = personen.filter((p) => !li.statusVon(l, s.id, p.id)).length;
        if (!offen) return meldung("Bei allen ist schon etwas eingetragen.");
        const popup = oeffnePopup({ kicker: l.titel, titel: "Alle übrigen als ✓?" });
        anhaengen(popup.koerper, h("p", {}, `${offen} ${offen === 1 ? "Person bekommt" : "Personen bekommen"} in „${s.titel}“ ein ✓.`));
        anhaengen(popup.fuss, knopfHaupt("Abhaken", () => (popup.schliessen(), listenAendern((d) => li.alleUebrigen(d, l.id, s.id, personen.map((p) => p.id)), `${s.titel}: ${offen} × ✓`, neu))), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
      },
    },
    { text: "Spalte bearbeiten", symbolName: "bearbeiten", aktion: () => spaltePopup(l, s, neu) },
    l.spalten.length > 1 ? { text: "Spalte löschen", symbolName: "loeschen", warnung: true, aktion: () => listenAendern((d) => { const x = d.listen.find((y) => y.id === l.id); x.spalten = x.spalten.filter((y) => y.id !== s.id); delete x.eintraege[s.id]; }, `Spalte „${s.titel}“ gelöscht`, neu) } : null,
  ]);
}

function kategorieMenue(anker, l, k, neu) {
  aktionsMenue(anker, k.name, [
    { text: "Im Sitzplan zuordnen", symbolName: "sitzplaene", aktion: () => ((wahl.ansicht = "sitzplan"), (wahl.kategorie = k.id), neu()) },
    { text: "Kategorie bearbeiten", symbolName: "bearbeiten", aktion: () => kategoriePopup(l, k, neu) },
    { text: "Kategorie löschen", symbolName: "loeschen", warnung: true, aktion: () => listenAendern((d) => { const x = d.listen.find((y) => y.id === l.id); x.kategorien = x.kategorien.filter((y) => y.id !== k.id); for (const e of Object.values(x.eintraege[x.spalten[0].id] || {})) if (e.kategorien) e.kategorien = e.kategorien.filter((y) => y !== k.id); }, `Kategorie „${k.name}“ gelöscht`, neu) },
  ]);
}

// ---------- Formulare ----------
/** Neue Liste (mit Art und Vorlagen) oder Liste bearbeiten (Titel, Datum, Quartal, Notiz, Optionen). */
export function listePopup(ort, l, neu, { danach = null, vorgabe = null } = {}) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: "Liste", titel: l ? "Liste bearbeiten" : "Neue Liste" });
  const w = { art: l ? l.art : (vorgabe && vorgabe.art) || "abhaken", titel: l ? l.titel : (vorgabe && vorgabe.titel) || "", datum: l ? l.datum || "" : "", quartal: l ? l.quartal || "" : "", notiz: l ? l.notiz || "" : "", mehrfach: l ? l.mehrfach !== false : vorgabe && vorgabe.mehrfach === false ? false : true, spalten: (vorgabe && vorgabe.spalten) || [], kategorien: (vorgabe && vorgabe.kategorien) || [] };
  const titel = h("input", { type: "text", maxlength: "50", placeholder: "z. B. Ausflug Zoo", "aria-label": "Titel" });
  titel.value = w.titel;
  const datum = eingabe("date", w.datum);
  const notiz = h("input", { type: "text", maxlength: "80", placeholder: "optional", "aria-label": "Notiz" });
  notiz.value = w.notiz;
  const teile = h("input", { type: "text", maxlength: "160", "aria-label": "Spalten bzw. Kategorien" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  const artBereich = h("div", {});
  const artHalter = h("div", { class: "feld" });
  const vorlagen = (z.einstellungen.listenVorlagen || []).filter((v) => !ort.klasse || v.art !== "eva");
  function zeichneArt() {
    teile.placeholder = w.art === "sonstige" ? "z. B. Gruppe 1, Gruppe 2" : "z. B. HA 1, HA 2 (optional)";
    if (!l) teile.value = (w.art === "sonstige" ? w.kategorien : w.spalten).join(", ");
    ersetze(
      artBereich,
      l ? null : feld(w.art === "sonstige" ? "Kategorien (mit Komma getrennt)" : "Spalten (mit Komma getrennt, optional)", teile),
      w.art === "sonstige" ? schalter("Mehrfachauswahl (eine Person in mehreren Kategorien)", w.mehrfach, (an) => (w.mehrfach = an)) : null,
      (w.art === "eva" || w.art === "hausaufgaben") && ort.klasse ? hinweis("Listen der Klassenleitung erzeugen keine Note.") : null
    );
  }
  anhaengen(
    popup.koerper,
    !l && vorlagen.length
      ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Vorlage"), h("div", { class: "chips chips-klein" }, vorlagen.map((v) => h("button", { type: "button", class: "chip", onclick: () => { w.art = v.art || "abhaken"; w.spalten = v.spalten || []; w.kategorien = v.kategorien || []; titel.value = titel.value || v.titel; zeichneArtWahl(); zeichneArt(); } }, v.titel))))
      : null,
    l ? h("p", { class: "klein leise" }, `Listenart: ${li.artName(l.art)}`) : artHalter,
    feld("Titel", titel),
    feld("Datum (optional)", datum, "Bestimmt das Quartal, falls keines gewählt ist."),
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Quartal"), chipAuswahl([["", "aus dem Datum"], ...QUARTALE], w.quartal, (q) => (w.quartal = q), { beschriftung: "Quartal", klasse: "chips-klein" })),
    feld("Notiz", notiz),
    artBereich,
    status
  );
  function zeichneArtWahl() {
    ersetze(artHalter, h("span", { class: "feld-name" }, "Listenart"), chipAuswahl(li.ARTEN, w.art, (a) => ((w.art = a), zeichneArt()), { beschriftung: "Listenart", klasse: "chips-klein" }));
  }
  zeichneArtWahl();
  zeichneArt();
  anhaengen(
    popup.fuss,
    knopfHaupt(l ? "Speichern" : "Anlegen", () => {
      const t = titel.value.trim();
      if (!t) return (status.textContent = "Bitte gib einen Titel ein.");
      popup.schliessen();
      if (l)
        return listenAendern((d) => {
          const x = d.listen.find((y) => y.id === l.id);
          Object.assign(x, { titel: t, datum: datum.value || null, quartal: w.quartal || null, notiz: notiz.value.trim() });
          if (x.art === "sonstige") x.mehrfach = w.mehrfach;
        }, "Liste gespeichert", neu);
      const teileListe = teile.value.split(",").map((x) => x.trim()).filter(Boolean);
      let id = null;
      listenAendern((d) => {
        const neueL = li.neueListe({ ...ort, art: w.art, titel: t, datum: datum.value || null, quartal: w.quartal || null, notiz: notiz.value.trim(), spalten: w.art === "sonstige" ? [] : teileListe, kategorien: w.art === "sonstige" ? (teileListe.length ? teileListe : ["Gruppe 1", "Gruppe 2"]).map((n, i) => ({ name: n, farbe: m.KURSFARBEN[(i * 5) % m.KURSFARBEN.length][0] })) : [], mehrfach: w.mehrfach, angelegt: jetzt().toISOString(), pos: d.listen.length });
        id = neueL.id;
        d.listen.push(neueL);
      }, `Liste „${t}“ angelegt`, () => (danach ? danach(id) : (location.hash = `${basisAdresse(ort)}/${id}`)));
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  titel.focus({ preventScroll: true });
}

/** Spalte hinzufügen/bearbeiten (Kurztitel, Datum, bei EVA/Hausaufgaben Gewicht). */
function spaltePopup(l, sp, neu) {
  const popup = oeffnePopup({ kicker: l.titel, titel: sp ? "Spalte bearbeiten" : "Neue Spalte" });
  const titel = h("input", { type: "text", maxlength: "30", placeholder: "z. B. HA 2", "aria-label": "Kurztitel" });
  titel.value = sp ? sp.titel : "";
  const datum = eingabe("date", sp ? sp.datum || "" : "");
  const gewicht = eingabe("number", String(sp ? sp.gewicht || 1 : 1), { min: 0.5, max: 5, step: 0.5, inputmode: "decimal", "aria-label": "Gewicht" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(popup.koerper, feld("Kurztitel", titel), feld("Datum (optional)", datum), li.bewertet(l) ? feld("Gewicht", gewicht, "Standard 1") : null, status);
  anhaengen(
    popup.fuss,
    knopfHaupt(sp ? "Speichern" : "Hinzufügen", () => {
      const t = titel.value.trim();
      if (!t) return (status.textContent = "Bitte gib einen Kurztitel ein.");
      popup.schliessen();
      const g = Math.max(0.5, Number(gewicht.value) || 1);
      listenAendern((d) => {
        const x = d.listen.find((y) => y.id === l.id);
        if (sp) Object.assign(x.spalten.find((y) => y.id === sp.id), { titel: t, datum: datum.value || null, gewicht: g });
        else x.spalten.push({ id: m.neueId(), titel: t, datum: datum.value || null, gewicht: g });
      }, sp ? "Spalte gespeichert" : `Spalte „${t}“ hinzugefügt`, neu);
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  titel.focus({ preventScroll: true });
}

/** Kategorie einer Sonstigen Liste hinzufügen/bearbeiten (Name, Farbe aus den Pastellfarben der App). */
export function kategoriePopup(l, k, neu) {
  const popup = oeffnePopup({ kicker: l.titel, titel: k ? "Kategorie bearbeiten" : "Neue Kategorie" });
  const name = h("input", { type: "text", maxlength: "30", "aria-label": "Name" });
  name.value = k ? k.name : "";
  let farbe = k ? k.farbe : m.KURSFARBEN[(l.kategorien.length * 5) % m.KURSFARBEN.length][0];
  const farben = h("div", { class: "farb-auswahl" });
  const zeichne = () => ersetze(farben, m.KURSFARBEN.map(([t, n]) => h("button", { type: "button", class: `farbfeld kf-${t}`, "aria-pressed": String(t === farbe), "aria-label": n, onclick: () => ((farbe = t), zeichne()) }, t === farbe ? symbol("haken") : null)));
  zeichne();
  anhaengen(popup.koerper, feld("Name", name), h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Farbe"), farben));
  anhaengen(
    popup.fuss,
    knopfHaupt(k ? "Speichern" : "Hinzufügen", () => {
      const n = name.value.trim();
      if (!n) return;
      popup.schliessen();
      listenAendern((d) => {
        const x = d.listen.find((y) => y.id === l.id);
        if (k) Object.assign(x.kategorien.find((y) => y.id === k.id), { name: n, farbe });
        else x.kategorien.push({ id: m.neueId(), name: n, farbe });
      }, k ? "Kategorie gespeichert" : `Kategorie „${n}“ hinzugefügt`, neu);
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** PDF: Liste im Journal-Stil zum Mitnehmen (nicht verschlüsselt). Kategorien werden nie als Noten exportiert. */
function listePdf(l, personen) {
  const popup = oeffnePopup({ kicker: "PDF", titel: l.titel });
  anhaengen(popup.koerper, hinweis("Die PDF-Datei enthält Namen und ist nicht verschlüsselt. Speichere sie nur an einem sicheren Ort.", { art: "hinweis-warm" }));
  anhaengen(
    popup.fuss,
    knopfHaupt("PDF erstellen", () => {
      popup.schliessen();
      const spalten = l.art === "sonstige" ? l.kategorien.map((k) => ({ id: k.id, titel: k.name })) : l.spalten;
      const zelle = (p, s) => {
        if (l.art === "sonstige") return li.kategorienVon(l, p.id).includes(s.id) ? "●" : "";
        const e = li.eintrag(l, s.id, p.id) || {};
        return [e.status ? li.statusInfo(l, e.status)[1] : "", e.text ? h("small", {}, ` ${e.text}`) : null];
      };
      druckenHoch(
        h(
          "div",
          { class: "jl-druck" },
          h("div", { class: "kicker" }, [li.artName(l.art), l.datum ? m.datumDeutsch(l.datum) : null].filter(Boolean).join(" · ")),
          h("h1", { class: "titel" }, l.titel),
          h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Name"), spalten.map((s) => h("th", {}, s.titel)))), h("tbody", {}, personen.map((p) => h("tr", {}, h("th", {}, `${p.nachname}, ${p.vorname}`), spalten.map((s) => h("td", {}, zelle(p, s))))))),
          h("p", { class: "klein" }, `Stand ${m.datumDeutsch(heuteIso())}`)
        ),
        "druck-abhakliste",
        l.titel
      );
    }, { symbolName: "datei" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** Zeile für die Startseite: fällige Listen ohne Namen. */
export function listenStartZeilen(z, sjId) {
  const heute = heuteIso();
  return li.faelligeListen(z, sjId, heute).map(({ liste, offen, frist, ueberfaellig }) => {
    const ziel = liste.kurs ? `#/kurse/${liste.kurs}/listen/${liste.id}` : `#/klassenleitung/${liste.klasse}/listen/${liste.id}`;
    return h("a", { class: "start-zeile-eintrag", href: ziel }, `${liste.titel} · ${offen} noch offen · ${ueberfaellig ? "Datum vorbei" : "bis"} ${datumKurz(frist)}`, symbol("pfeil"));
  });
}

