// Merkmale als farbige Chips, Angaben klein unter dem Namen und der gemeinsame Filter (Nachtrag 09.12.).
// Farben nur über Klassen aus dem Farbblock der Stil-Datei (merk-…). Sensible Merkmale (FB, DaZ, SB, NTA) nur,
// wenn „Sensible Symbole anzeigen“ an ist – und nie in Sitzplan, Schnellbewertung, Auslosen, Gesprächsansicht, PDF.
// Filter: speichern nichts, ändern keine Berechnung; gelten, solange man im selben Kurs bzw. derselben Klasse ist.
import { jetzt } from "../kern/zeit.js";
import * as fz from "../speicher/fehlzeiten.js";
import * as bw from "../speicher/bewertung.js";
import { h, ersetze, anhaengen, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";

export const SENSIBEL = [
  ["foerderbedarf", "FB", "Förderbedarf", (p) => !!p.foerderbedarf],
  ["daz", "DaZ", "Deutsch als Zweitsprache", (p) => !!p.daz],
  ["schulbegleitung", "SB", "Schulbegleitung", (p) => !!p.schulbegleitung],
  ["nta", "NTA", "Nachteilsausgleich", (p) => !!(p.nachteilsausgleich && p.nachteilsausgleich.an)],
];
export const sensibelAn = (z) => ((z.einstellungen.kursseite || {}).sensibel ?? true);
export const angabenUnterNameAn = (z) => ((z.einstellungen.kursseite || {}).angabenUnterName ?? true);
const klasseCss = (kuerzel) => `merk-${String(kuerzel).toLowerCase()}`;

/** Ein Chip (Kürzel fett, ausgeschriebener Name beim Antippen und für Bedienungshilfen). */
export function chip(kuerzel, name, { tippbar = true } = {}) {
  return h(tippbar ? "button" : "span", { type: tippbar ? "button" : null, class: `merk-chip ${klasseCss(kuerzel)}`, "aria-label": name, title: name, onclick: tippbar ? () => meldung(name) : null }, kuerzel);
}

/** Sensible Merkmal-Chips einer Person (nur wenn eingeschaltet). */
export function sensibleChips(z, p) {
  if (!sensibelAn(z)) return [];
  return SENSIBEL.filter(([, , , hat]) => hat(p)).map(([, k, name]) => chip(k, k === "NTA" && p.nachteilsausgleich.notiz ? `${name}: ${p.nachteilsausgleich.notiz}` : name));
}

/** „E · 8A“ (Sek I) bzw. „LK1 · Q1-2“ (Sek II): nur nicht sensible Angaben. */
export function angabenText(z, kurs, p, zu) {
  const sj = m.schuljahr(z, kurs.schuljahr);
  const fest = kurs.kursart === "E-Kurs" ? "E" : kurs.kursart === "G-Kurs" ? "G" : null;
  const teile = [m.istSekII(kurs) ? (zu && zu.belegung) || "" : fest || (zu && zu.niveau) || "", sj ? m.klasseVon(p, sj.id) : ""].filter(Boolean);
  return teile.join(" · ");
}
export function angabenZeile(z, kurs, p, zu = null) {
  if (!angabenUnterNameAn(z)) return null;
  const zug = zu || m.mitgliedschaften(z, kurs.id).find((x) => x.person === p.id);
  const t = angabenText(z, kurs, p, zug);
  return t ? h("small", { class: "name-angaben" }, t) : null;
}

// ---------- Filter ----------
const filterJe = new Map(); // ort ("kurs:<id>" | "klasse:<id>") → { gruppe: Set(werte) }
tresor.beiSperre(() => filterJe.clear());
let letzterOrt = null;
/** Filterzustand eines Orts; beim Wechsel zu einem anderen Kurs/einer anderen Klasse wird zurückgesetzt. */
export function filterVon(ort) {
  if (letzterOrt && letzterOrt !== ort) filterJe.delete(letzterOrt);
  letzterOrt = ort;
  if (!filterJe.has(ort)) filterJe.set(ort, { offen: false, wahl: {} });
  return filterJe.get(ort);
}
export const filterAktiv = (f) => Object.values(f.wahl).some((s) => s && s.size);

export const LEISTUNG_STUFEN = [["12", "1–2"], ["3", "3"], ["4", "4"], ["56", "5–6"], ["keine", "noch keine Note"]];
function leistungsStufe(sekII, wert) {
  if (wert === null || wert === undefined) return "keine";
  const note = sekII ? n.tendenzZahl(n.entsprechung(n.ganzePunkte(wert))) : wert;
  const g = Math.round(note);
  return g <= 2 ? "12" : g === 3 ? "3" : g === 4 ? "4" : "56";
}

/**
 * Eigenschaften einer Person für den Filter (gleiche Datenquelle wie überall).
 * kontext: { kurs?, zeitraum? } – ohne Kurs (Klasse) entfallen Niveau/Belegung/Leistung/Status.
 */
export function eigenschaften(z, p, { kurs = null, zeitraum = null, sj = null } = {}) {
  const zu = kurs ? m.mitgliedschaften(z, kurs.id).find((x) => x.person === p.id) : null;
  const fest = kurs && (kurs.kursart === "E-Kurs" ? "E" : kurs.kursart === "G-Kurs" ? "G" : null);
  const e = {
    geschlecht: p.geschlecht || "ohne",
    klasse: sj ? m.klasseVon(p, sj.id) || "ohne" : "ohne",
    merkmale: SENSIBEL.filter(([, , , hat]) => hat(p)).map(([, k]) => k),
  };
  if (kurs) {
    e.niveau = m.istSekII(kurs) ? null : fest || (zu && zu.niveau) || "ohne";
    e.belegung = m.istSekII(kurs) ? (zu && zu.belegung) || "ohne" : null;
    if (zeitraum) {
      const r = n.berechneKurs(z, kurs.id, zeitraum).personen.get(p.id);
      e.leistung = leistungsStufe(m.istSekII(kurs), r ? r.gesamt.wert : null);
      e.status = r && r.gesperrt ? "eingetragen" : "offen";
    }
  }
  // Nachtrag 15.12.: Verspätungen – im Kurs: gewählter Zeitraum; sonst alle meine Kurse im Schuljahr
  const sjV = sj || (kurs ? m.schuljahr(z, kurs.schuljahr) : null);
  if (sjV) {
    const [von, bis] = (kurs && zeitraum && bw.zeitraeume(sjV)[zeitraum]) || [sjV.beginn, sjV.ende];
    const kurse = kurs ? [kurs.id] : m.kurseVon(z, p.id, sjV.id).map((k) => k.id);
    const a = bw.verspaetungen(z, kurse, p.id, von, bis).length;
    e.verspaetung = a === 0 ? "keine" : a <= 2 ? "12" : "3plus";
    // Nachtrag 16.12.: Fehlzeiten – im Kurs: gewählter Zeitraum; sonst alle Kurse der Person im laufenden Quartal
    const heute = m.isoDatum(jetzt());
    const q = n.zeitraumAm(sjV, heute);
    const [fv, fb] = (kurs && zeitraum && bw.zeitraeume(sjV)[zeitraum]) || bw.zeitraeume(sjV)[q] || [sjV.beginn, sjV.ende];
    const r = fz.ueberKurse(z, kurse, p.id, fv, fb, heute);
    e.fehlzeiten = r.stufe === "warnung" || r.stufe === "hinweis" ? r.stufe : "unauffaellig";
  }
  return e;
}

/** Erfüllt eine Person den Filter? Innerhalb einer Gruppe „oder“, zwischen Gruppen „und“. */
export function passt(f, e) {
  for (const [gruppe, werte] of Object.entries(f.wahl)) {
    if (!werte || !werte.size) continue;
    const wert = e[gruppe];
    if (wert === undefined || wert === null) continue;
    const liste = Array.isArray(wert) ? wert : [wert];
    if (!liste.some((x) => werte.has(x))) return false;
  }
  return true;
}

/**
 * Filterknopf + Leiste. personen: alle Personen des Orts. kontext wie eigenschaften().
 * neu(): neu zeichnen. Gibt { knopf, leiste, gefiltert(personen) } zurück.
 */
export function filterBedienung(z, ort, personen, kontext, neu) {
  const f = filterVon(ort);
  const props = new Map(personen.map((p) => [p.id, eigenschaften(z, p, kontext)]));
  const gefiltert = (liste) => (filterAktiv(f) ? liste.filter((p) => passt(f, props.get(p.id) || {})) : liste);
  const kurs = kontext.kurs;
  const sekII = kurs ? m.istSekII(kurs) : false;
  const klassen = [...new Set([...props.values()].map((x) => x.klasse))].filter((x) => x !== "ohne").sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
  const gruppen = [
    kurs && !sekII ? ["niveau", "Kursniveau", [["E", "E"], ["G", "G"], ["ohne", "ohne"]]] : null,
    ["geschlecht", "Geschlecht", [["m", "m"], ["w", "w"], ["d", "d"], ["ohne", "ohne Angabe"]]],
    kurs && kontext.zeitraum ? ["leistung", "Leistung", LEISTUNG_STUFEN] : null,
    kurs && sekII ? ["belegung", "Belegung", m.BELEGUNGEN.map((b) => [b, b])] : null,
    klassen.length ? ["klasse", sekII ? "Tutorium" : "Klasse", klassen.map((k) => [k, k])] : null,
    sensibelAn(z) && !kontext.ohneSensibel ? ["merkmale", "Merkmale", SENSIBEL.map(([, k]) => [k, k])] : null,
    ["verspaetung", "Verspätungen", [["keine", "keine"], ["12", "1–2"], ["3plus", "3 und mehr"]]],
    fz.einstellungen(z).an ? ["fehlzeiten", "Fehlzeiten", [["unauffaellig", "unauffällig"], ["hinweis", "Hinweis"], ["warnung", "Warnung"]]] : null,
    kurs && kontext.zeitraum ? ["status", "Status", [["eingetragen", "Note eingetragen"], ["offen", "noch nicht eingetragen"]]] : null,
  ].filter(Boolean);
  const anzahl = gefiltert(personen).length;
  const knopf = h(
    "button",
    { type: "button", class: "textlink textlink-leise filter-knopf" + (filterAktiv(f) ? " aktiv" : ""), "aria-expanded": String(f.offen), onclick: () => ((f.offen = !f.offen), neu()) },
    symbol("filter"),
    filterAktiv(f) ? `Filter (${anzahl})` : "Filter"
  );
  const leiste = f.offen || filterAktiv(f)
    ? h(
        "div",
        { class: "filter-leiste" },
        f.offen
          ? gruppen.map(([gruppe, titel, werte]) =>
              h(
                "div",
                { class: "filter-gruppe" },
                h("span", { class: "filter-titel" }, titel),
                werte.map(([w, t]) => {
                  const an = !!(f.wahl[gruppe] && f.wahl[gruppe].has(w));
                  return h("button", {
                    type: "button", class: `chip chip-klein filter-chip ${gruppe === "belegung" || gruppe === "merkmale" || gruppe === "niveau" ? klasseCss(w) : ""}`.trim(), "aria-pressed": String(an),
                    onclick: () => {
                      const s0 = (f.wahl[gruppe] = f.wahl[gruppe] || new Set());
                      if (an) s0.delete(w);
                      else s0.add(w);
                      neu();
                    },
                  }, t);
                })
              )
            )
          : null,
        filterAktiv(f) ? h("p", { class: "filter-stand" }, `Gefiltert: ${anzahl} von ${personen.length}`, " · ", textlink("Filter zurücksetzen", () => ((f.wahl = {}), neu()), { pfeil: false, klasse: "textlink-leise" })) : null
      )
    : null;
  return { knopf, leiste, gefiltert };
}
