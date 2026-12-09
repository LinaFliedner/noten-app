// ===================================================================
// Pädagogische Beobachtungen – Bibliothek und die EINE zentrale Auswertung.
//
// Bibliothek (Hauptdatenbestand, gilt für alle Kurse und Schuljahre):
//   z.beobachtungsBibliothek = { kategorien: [{ id, name, ausgeblendet }],
//                                eintraege:  [{ id, kategorie, art: "staerke" | "entwicklung", text, ausgeblendet }] }
//   Reihenfolge = Reihenfolge in den Listen.
//
// Einzelne Beobachtungen liegen bei der Unterrichtsstunde (verschlüsseltes Schuljahres-Teilpaket),
// in einem EIGENEN Fach, getrennt von Smiley, „fehlt“ und „Material fehlt“:
//   unterricht[sj][kennung].beobachtungen = { <Person-id>: [{ id, eintrag, zusatz, zeit }] }
//   Gespeichert wird nur die Kennung der Kurzbeobachtung – Umbenennen wirkt deshalb auch auf frühere.
//
// Beobachtungen sind KEINE Leistung: Die Notenberechnung liest dieses Fach nie.
// Die App zählt und schlägt vor – sie bewertet nicht und erzeugt keine Texte.
// ===================================================================
import * as m from "./modell.js";
import { zeitraeume } from "./bewertung.js";
import { STANDARD_EINSTELLUNGEN, startBibliothek, FESTE_EINTRAEGE } from "./beobachtungsstart.js";
import { ohneDoppelte } from "./tpu.js";
export { BEMERKUNG_POSITIV, BEMERKUNG_NEGATIV, FESTE_EINTRAEGE } from "./beobachtungsstart.js";
export const istFest = (id) => FESTE_EINTRAEGE.includes(id);

export const ARTEN = { staerke: { zeichen: "+", name: "Stärke", mehrzahl: "Stärken" }, entwicklung: { zeichen: "−", name: "Entwicklungsbereich", mehrzahl: "Entwicklungsbereiche" } };

export { STANDARD_EINSTELLUNGEN, startBibliothek };

// ---------- Lesen der Bibliothek ----------
export const bibliothek = (z) => z.beobachtungsBibliothek || { kategorien: [], eintraege: [] };
export const einstellungen = (z) => ({ ...STANDARD_EINSTELLUNGEN, ...((z.einstellungen || {}).beobachtungen || {}) });

const bibIndex = new WeakMap();
function index(z) {
  const bib = bibliothek(z);
  let i = bibIndex.get(bib);
  if (!i) {
    i = { eintrag: new Map(bib.eintraege.map((e) => [e.id, e])), kategorie: new Map(bib.kategorien.map((k) => [k.id, k])) };
    if (Object.isFrozen(bib)) bibIndex.set(bib, i);
  }
  return i;
}
export const eintrag = (z, id) => index(z).eintrag.get(id) || null;
export const kategorie = (z, id) => index(z).kategorie.get(id) || null;
export const eintragText = (z, id) => (eintrag(z, id) || { text: "(gelöschte Kurzbeobachtung)" }).text;

/** Kategorien in Reihenfolge (ausgeblendete nur auf Wunsch). */
export const kategorien = (z, { alle = false } = {}) => bibliothek(z).kategorien.filter((k) => alle || !k.ausgeblendet);

/** Kurzbeobachtungen einer Kategorie und Art (ausgeblendete nur auf Wunsch; Kategorie ausgeblendet → keine). */
export function eintraegeVon(z, kategorieId, art, { alle = false } = {}) {
  return bibliothek(z).eintraege.filter((e) => e.kategorie === kategorieId && e.art === art && (alle || !e.ausgeblendet));
}

/** Ist die Kurzbeobachtung zur Auswahl sichtbar (sie selbst und ihre Kategorie nicht ausgeblendet)? */
export function auswaehlbar(z, e) {
  const k = e && kategorie(z, e.kategorie);
  return !!(e && k && !e.ausgeblendet && !k.ausgeblendet);
}

// ---------- Alle Beobachtungen (flach, einmal pro Datenstand) ----------
const alleCache = new WeakMap();
/**
 * Alle gespeicherten Beobachtungen, chronologisch:
 * [{ id, person, kurs, datum, stunden, kennung, schuljahr, eintrag, zusatz, zeit }]
 */
export function alle(z) {
  const u = z.unterricht || {};
  let liste = alleCache.get(u);
  if (liste) return liste;
  liste = [];
  for (const [sj, jahr] of Object.entries(u))
    for (const [kennung, e] of Object.entries(jahr))
      for (const [pid, eintraege] of Object.entries(e.beobachtungen || {}))
        for (const x of eintraege) liste.push({ id: x.id, person: pid, kurs: e.kurs, datum: e.datum, stunden: e.stunden, kennung, schuljahr: sj, eintrag: x.eintrag, zusatz: x.zusatz || "", zeit: x.zeit || "" });
  liste.sort((a, b) => (a.datum === b.datum ? (a.stunden[0] === b.stunden[0] ? (a.zeit < b.zeit ? -1 : 1) : a.stunden[0] - b.stunden[0]) : a.datum < b.datum ? -1 : 1));
  if (Object.isFrozen(u)) alleCache.set(u, liste);
  return liste;
}

/**
 * Beobachtungen gefiltert. person / kurse (Array von Kurs-ids; leer/null = alle) / von, bis (ISO, inkl.).
 */
export function filtern(z, { person = null, kurse = null, von = null, bis = null } = {}) {
  return alle(z).filter((b) => (!person || b.person === person) && (!kurse || !kurse.length || kurse.includes(b.kurs)) && (!von || b.datum >= von) && (!bis || b.datum <= bis));
}

/** Wie oft wird eine Kurzbeobachtung insgesamt verwendet? */
export const verwendungen = (z, eintragId) => alle(z).filter((b) => b.eintrag === eintragId).length;

/**
 * Zählung einer Liste von Beobachtungen:
 *   kategorien: Map(Kategorie-id → { staerke, entwicklung })
 *   eintraege:  [{ eintrag, art, kategorie, anzahl }] (häufigste zuerst, bei Gleichstand Bibliotheksreihenfolge)
 */
export function zaehlen(z, liste) {
  const proKategorie = new Map();
  const proEintrag = new Map();
  for (const b of liste) {
    const e = eintrag(z, b.eintrag);
    if (!e) continue;
    if (!proKategorie.has(e.kategorie)) proKategorie.set(e.kategorie, { staerke: 0, entwicklung: 0 });
    proKategorie.get(e.kategorie)[e.art] += 1;
    proEintrag.set(e.id, (proEintrag.get(e.id) || 0) + 1);
  }
  const reihenfolge = new Map(bibliothek(z).eintraege.map((e, i) => [e.id, i]));
  const eintraege = [...proEintrag].map(([id, anzahl]) => {
    const e = eintrag(z, id);
    return { eintrag: id, art: e.art, kategorie: e.kategorie, anzahl };
  });
  eintraege.sort((a, b) => b.anzahl - a.anzahl || reihenfolge.get(a.eintrag) - reihenfolge.get(b.eintrag));
  return { kategorien: proKategorie, eintraege, gesamt: liste.length };
}

/** „Häufig“-Leiste: feste Auswahl oder automatisch die 8 meistgenutzten (aufgefüllt aus der Bibliothek). */
export function haeufig(z, anzahl = 8) {
  const e = einstellungen(z);
  if (Array.isArray(e.haeufig)) return e.haeufig.map((id) => eintrag(z, id)).filter((x) => auswaehlbar(z, x)).slice(0, anzahl);
  // Die festen Bemerkungen stehen schon in der Stempelleiste – nicht noch einmal unter „Häufig“
  const gezaehlt = zaehlen(z, alle(z)).eintraege.map((x) => eintrag(z, x.eintrag)).filter((x) => auswaehlbar(z, x) && !istFest(x.id));
  const ids = new Set(gezaehlt.map((x) => x.id));
  const auffuellen = bibliothek(z).eintraege.filter((x) => !ids.has(x.id) && auswaehlbar(z, x) && !istFest(x.id));
  return [...gezaehlt, ...auffuellen].slice(0, anzahl);
}

// ---------- Zeiträume ----------
export const ZEITRAEUME = [
  ["quartal", "Quartal"],
  ["halbjahr", "Halbjahr"],
  ["jahr", "Schuljahr"],
  ["alles", "Alles"],
];

/** [von, bis] für „dieses Quartal / Halbjahr / Schuljahr / alles“ bezogen auf ein Schuljahr und heute. */
export function zeitraum(sj, heute, art) {
  if (art === "alles" || !sj) return [null, null];
  const zr = zeitraeume(sj);
  const d = heute < sj.beginn ? sj.beginn : heute > sj.ende ? sj.ende : heute;
  if (art === "jahr") return zr.jahr;
  if (art === "halbjahr") return d >= sj.halbjahr2 ? zr.h2 : zr.h1;
  return ["q1", "q2", "q3", "q4"].map((q) => zr[q]).find(([a, b]) => a <= d && d <= b) || zr.q1;
}

export function zeitraumText(sj, heute, art) {
  if (art === "alles" || !sj) return "alle Beobachtungen";
  const [von, bis] = zeitraum(sj, heute, art);
  return `${m.datumDeutsch(von)} – ${m.datumDeutsch(bis)}`;
}

/**
 * Entwicklung über die Quartale eines Schuljahres (nur Information, keine Wertung):
 * Für jede Kurzbeobachtung der Person: Anzahl je bereits begonnenem Quartal.
 * Nur, wenn schon mindestens zwei Quartale begonnen haben. → [{ eintrag, art, quartale: [n1, n2, …] }]
 */
export function quartalsEntwicklung(z, sj, heute, { person, kurse = null }) {
  if (!sj) return [];
  const zr = zeitraeume(sj);
  const quartale = ["q1", "q2", "q3", "q4"].map((q) => zr[q]).filter(([von]) => von <= heute);
  if (quartale.length < 2) return [];
  const liste = filtern(z, { person, kurse, von: sj.beginn, bis: sj.ende });
  const proEintrag = new Map();
  for (const b of liste) {
    const e = eintrag(z, b.eintrag);
    if (!e) continue;
    const q = quartale.findIndex(([von, bis]) => von <= b.datum && b.datum <= bis);
    if (q < 0) continue;
    if (!proEintrag.has(e.id)) proEintrag.set(e.id, { eintrag: e.id, art: e.art, quartale: quartale.map(() => 0) });
    proEintrag.get(e.id).quartale[q] += 1;
  }
  return [...proEintrag.values()].filter((x) => x.quartale.reduce((n, a) => n + a, 0) > 0);
}

/**
 * Vorauswahl für den Feedbackbogen: alle Kurzbeobachtungen, die im Zeitraum mindestens „schwelle“-mal
 * vorkamen – getrennt nach Stärken und Entwicklungsbereichen, häufigste zuerst. Die Lehrkraft entscheidet.
 * → { staerke: [{ eintrag, anzahl, gewaehlt }], entwicklung: [...] }
 */
export function vorauswahl(z, { person, kurse = null, von = null, bis = null, schwelle = 2 }) {
  // Keine Doppelzählung: Bemerkungen, die zu TPU gehören, zählen nicht, wenn es in derselben Stunde einen TPU-Eintrag gibt
  const zaehlung = zaehlen(z, ohneDoppelte(z, filtern(z, { person, kurse, von, bis })));
  const ergebnis = { staerke: [], entwicklung: [] };
  // Die festen Bemerkungen (+ / − aus der Werkzeugleiste) sind zunächst abgewählt – der Text allein sagt wenig.
  for (const x of zaehlung.eintraege) ergebnis[x.art].push({ eintrag: x.eintrag, anzahl: x.anzahl, gewaehlt: x.anzahl >= schwelle && !istFest(x.eintrag) });
  return ergebnis;
}

/** Personen eines Kurses ohne Beobachtung im Zeitraum (aktuelle Mitglieder). */
export function ohneBeobachtung(z, kursId, von, bis) {
  const mit = new Set(filtern(z, { kurse: [kursId], von, bis }).map((b) => b.person));
  return m.mitgliederVon(z, kursId).filter((p) => !mit.has(p.id));
}

// ---------- Ändern an einer Unterrichtsstunde (Kopie, innerhalb von tresor.unterrichtAendern) ----------
/**
 * Fügt die Kurzbeobachtung für die Personen hinzu. Dieselbe Kurzbeobachtung zweimal in derselben Stunde
 * wird nicht doppelt gespeichert. Gibt { neu: [Person-ids], doppelt: [Person-ids] } zurück.
 */
export function hinzufuegen(e, personen, eintragId, { zusatz = "", zeit = "" } = {}) {
  e.beobachtungen = { ...(e.beobachtungen || {}) };
  const ergebnis = { neu: [], doppelt: [] };
  for (const pid of personen) {
    const liste = e.beobachtungen[pid] || [];
    if (liste.some((x) => x.eintrag === eintragId)) {
      ergebnis.doppelt.push(pid);
      continue;
    }
    const x = { id: m.neueId(), eintrag: eintragId, zeit };
    if (zusatz.trim()) x.zusatz = zusatz.trim();
    e.beobachtungen[pid] = [...liste, x];
    ergebnis.neu.push(pid);
  }
  return ergebnis;
}

export function entfernen(e, pid, beobachtungId) {
  if (!e.beobachtungen || !e.beobachtungen[pid]) return e;
  e.beobachtungen = { ...e.beobachtungen, [pid]: e.beobachtungen[pid].filter((x) => x.id !== beobachtungId) };
  return e;
}

export function zusatzAendern(e, pid, beobachtungId, zusatz) {
  if (!e.beobachtungen || !e.beobachtungen[pid]) return e;
  e.beobachtungen = {
    ...e.beobachtungen,
    [pid]: e.beobachtungen[pid].map((x) => {
      if (x.id !== beobachtungId) return x;
      const neu = { ...x };
      if (zusatz.trim()) neu.zusatz = zusatz.trim();
      else delete neu.zusatz;
      return neu;
    }),
  };
  return e;
}

/** Beobachtungen einer Person in einer gespeicherten Stunde. */
export const vonStunde = (e, pid) => ((e && e.beobachtungen) || {})[pid] || [];

// ---------- Bibliothek ändern (Kopie, innerhalb von tresor.aendern) ----------
function bib(d) {
  if (!d.beobachtungsBibliothek) d.beobachtungsBibliothek = { kategorien: [], eintraege: [] };
  return d.beobachtungsBibliothek;
}

export function eintragAnlegen(d, kategorieId, art, text) {
  const e = { id: m.neueId(), kategorie: kategorieId, art, text: text.trim(), ausgeblendet: false };
  const liste = bib(d).eintraege;
  // hinter den letzten Eintrag derselben Kategorie und Art
  let pos = -1;
  liste.forEach((x, i) => x.kategorie === kategorieId && x.art === art && (pos = i));
  liste.splice(pos >= 0 ? pos + 1 : liste.length, 0, e);
  return e;
}

export function eintragSetzen(d, id, neu) {
  const e = bib(d).eintraege.find((x) => x.id === id);
  if (e) Object.assign(e, neu);
  return e;
}

/** Innerhalb derselben Kategorie und Art eine Stelle nach oben (-1) oder unten (+1). */
export function eintragVerschieben(d, id, richtung) {
  const liste = bib(d).eintraege;
  const i = liste.findIndex((x) => x.id === id);
  if (i < 0) return;
  const e = liste[i];
  let j = i + richtung;
  while (j >= 0 && j < liste.length && !(liste[j].kategorie === e.kategorie && liste[j].art === e.art)) j += richtung;
  if (j < 0 || j >= liste.length) return;
  [liste[i], liste[j]] = [liste[j], liste[i]];
}

/** In eine andere Kategorie (ans Ende). */
export function eintragInKategorie(d, id, kategorieId) {
  const liste = bib(d).eintraege;
  const i = liste.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [e] = liste.splice(i, 1);
  e.kategorie = kategorieId;
  let pos = -1;
  liste.forEach((x, n) => x.kategorie === kategorieId && x.art === e.art && (pos = n));
  liste.splice(pos >= 0 ? pos + 1 : liste.length, 0, e);
}

/** Nur unbenutzte Kurzbeobachtungen lassen sich löschen (sonst nur ausblenden). */
export function eintragLoeschen(d, id) {
  if (istFest(id)) throw new Error("FEST");
  if (verwendungen(d, id) > 0) throw new Error("VERWENDET");
  const b = bib(d);
  b.eintraege = b.eintraege.filter((x) => x.id !== id);
  const e = d.einstellungen && d.einstellungen.beobachtungen;
  if (e && Array.isArray(e.haeufig)) e.haeufig = e.haeufig.filter((x) => x !== id);
}

export function kategorieAnlegen(d, name) {
  const k = { id: m.neueId(), name: name.trim(), ausgeblendet: false };
  bib(d).kategorien.push(k);
  return k;
}

export function kategorieSetzen(d, id, neu) {
  const k = bib(d).kategorien.find((x) => x.id === id);
  if (k) Object.assign(k, neu);
}

export function kategorieVerschieben(d, id, richtung) {
  const liste = bib(d).kategorien;
  const i = liste.findIndex((x) => x.id === id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= liste.length) return;
  [liste[i], liste[j]] = [liste[j], liste[i]];
}

/** Kategorie löschen – nur, wenn keine ihrer Kurzbeobachtungen verwendet wurde. Unbenutzte Einträge gehen mit. */
export function kategorieLoeschen(d, id) {
  const b = bib(d);
  if (b.eintraege.some((x) => x.kategorie === id && istFest(x.id))) throw new Error("FEST");
  const ids = b.eintraege.filter((x) => x.kategorie === id).map((x) => x.id);
  if (ids.some((x) => verwendungen(d, x) > 0)) throw new Error("VERWENDET");
  b.kategorien = b.kategorien.filter((x) => x.id !== id);
  b.eintraege = b.eintraege.filter((x) => x.kategorie !== id);
  const e = d.einstellungen && d.einstellungen.beobachtungen;
  if (e && Array.isArray(e.haeufig)) e.haeufig = e.haeufig.filter((x) => !ids.includes(x));
}

/** Wie viele Beobachtungen hängen an den Kurzbeobachtungen einer Kategorie? */
export const verwendungenKategorie = (z, id) => {
  const ids = new Set(bibliothek(z).eintraege.filter((x) => x.kategorie === id).map((x) => x.id));
  return alle(z).filter((b) => ids.has(b.eintrag)).length;
};
