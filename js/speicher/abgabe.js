// Abgabestatus am Tag der Arbeit · Arbeiten ohne Namen · Zuordnen (Nachtrag 11.12.).
//
// EINE Datenquelle für „fehlt“: die Unterrichtsstunde(n) des Kurses am Tag der Arbeit – dieselbe Angabe wie in der
// Schnellbewertung (unterricht[sj][kennung].eintraege[pid].anwesenheit = "f"). Nur wenn der Kurs an dem Tag laut
// Stundenplan keine Stunde hat, steht „fehlt“ in der Korrektur selbst (korrektur.anwesenheit[pid] = "f").
// „mitgeschrieben“ gibt es nur in der Korrektur (korrektur.anwesenheit[pid] = "m").
//
// Arbeiten ohne Namen: korrektur.ohneNamen = [{ id, nr, merkmal, eintrag: { note, korrektur } }]. Sie stehen NICHT in
// leistung.eintraege und zählen daher weder im Notenspiegel noch im Durchschnitt.
// Zuordnen nur nach Bestätigung (Oberfläche); Vermerk in korrektur.verlauf, rückgängig möglich.
// Erkennungsmerkmal und Verlauf sind nur in der Korrektur sichtbar – nie in Gesprächsansicht, PDF oder Exporten.
import * as m from "./modell.js";
import * as n from "./noten.js";
import * as korr from "./korrekturen.js";
import { stundenDesKurses, eintragVon, neuerEintrag, aufraeumen, personAendern, fehlt as fehltIn } from "./bewertung.js";

const hatNote = (e) => !!e && e.note !== undefined && e.note !== null && e.note !== "";
const ein = (l, pid) => (l.eintraege || {})[pid] || {};

/** Unterrichtsstunden des Kurses am Tag der Arbeit (Blöcke aus dem Stundenplan bzw. gespeicherte Einträge). */
export function stundenDerArbeit(z, l) {
  if (!l || !l.datum) return [];
  try {
    return stundenDesKurses(z, l.kurs, l.datum, l.datum);
  } catch {
    return [];
  }
}

/** Fehlt die Person am Tag der Arbeit? (Schnellbewertung derselben Stunde ODER – ohne Stunde – Korrektur) */
export function fehltAmTag(z, l, pid, stunden = stundenDerArbeit(z, l)) {
  if (stunden.length) return stunden.some((s) => fehltIn(((eintragVon(z, s) || {}).eintraege || {})[pid]));
  return ((l.korrektur && l.korrektur.anwesenheit) || {})[pid] === "f";
}

/**
 * Abgabestatus: "benotet" | "nb" | "nachschreiben" | "fehlt" | "mitgeschrieben" | "offen".
 */
export function status(z, l, pid, stunden = stundenDerArbeit(z, l)) {
  const e = ein(l, pid);
  if (hatNote(e)) return "benotet";
  if (e.nb) return "nb";
  if (e.nachschreiben) return "nachschreiben";
  if (fehltAmTag(z, l, pid, stunden)) return "fehlt";
  if (((l.korrektur && l.korrektur.anwesenheit) || {})[pid] === "m") return "mitgeschrieben";
  return "offen";
}

/** Ist für den Tag der Arbeit irgendeine Anwesenheit erfasst (Korrektur oder Schnellbewertung)? */
export function anwesenheitErfasst(z, l, stunden = stundenDerArbeit(z, l)) {
  if (Object.keys((l.korrektur && l.korrektur.anwesenheit) || {}).length) return true;
  return stunden.some((s) => Object.values((eintragVon(z, s) || {}).eintraege || {}).some((p) => fehltIn(p)));
}

/** Zählung für die Korrektur: mitgeschrieben (inkl. benotet, ohne fehlt/NB/nachschreiben), fehlt, ohne Note. */
export function zaehlung(z, l) {
  const stunden = stundenDerArbeit(z, l);
  const personen = korr.reihenfolge(z, l, "alpha");
  const st = new Map(personen.map((p) => [p.id, status(z, l, p.id, stunden)]));
  const mitOhneNote = personen.filter((p) => st.get(p.id) === "mitgeschrieben");
  const fehlen = personen.filter((p) => st.get(p.id) === "fehlt");
  const anwesendGezaehlt = [...st.values()].filter((s) => s === "mitgeschrieben" || s === "benotet").length;
  return {
    status: st,
    mitgeschrieben: anwesendGezaehlt,
    mitgeschriebenOhneNote: mitOhneNote,
    fehlen,
    erfasst: anwesenheitErfasst(z, l, stunden),
    eingesammelt: l.korrektur && Number.isInteger(l.korrektur.eingesammelt) ? l.korrektur.eingesammelt : null,
    ohneNamen: ((l.korrektur && l.korrektur.ohneNamen) || []).length,
  };
}

// ---------- Ändern: Anwesenheit ----------
/**
 * Plan der Änderungen für die Anwesenheit (rein, ohne Speichern): wert je Person "m" | "f" | null.
 * Gibt { korrektur: (k) => void, stunden: [{ stunde, fn(eintrag) }] } zurück – die Oberfläche speichert beides.
 */
export function anwesenheitPlan(z, l, aenderungen) {
  const stunden = stundenDerArbeit(z, l);
  return {
    korrektur: (k) => {
      const a = { ...(k.anwesenheit || {}) };
      for (const [pid, wert] of Object.entries(aenderungen)) {
        if (wert === "m") a[pid] = "m";
        else if (wert === "f" && !stunden.length) a[pid] = "f";
        else delete a[pid];
      }
      k.anwesenheit = a;
    },
    stunden: stunden.map((stunde) => ({
      stunde,
      fn: (alt) => {
        const e = alt || neuerEintrag(stunde);
        for (const [pid, wert] of Object.entries(aenderungen)) {
          const fehltSchon = fehltIn((e.eintraege || {})[pid]);
          if (wert === "f" && !fehltSchon) personAendern(e, pid, "fehlt", true);
          if (wert !== "f" && fehltSchon) personAendern(e, pid, "fehlt", false);
        }
        return aufraeumen(e);
      },
    })),
  };
}

/** „Alle anwesend“: alle ohne Status → mitgeschrieben. Wer schon „fehlt“ (z. B. aus der Schnellbewertung), bleibt so. */
export function alleAnwesend(z, l) {
  const stunden = stundenDerArbeit(z, l);
  const a = {};
  for (const p of korr.reihenfolge(z, l, "alpha")) {
    const s = status(z, l, p.id, stunden);
    if (s === "offen" || s === "benotet") a[p.id] = "m";
  }
  return a;
}

/** „Alle Fehlenden auf nachschreiben setzen“ (auf der Kopie in tresor.aendern). Gibt die Anzahl zurück. */
export function fehlendeNachschreiben(z, ld) {
  const stunden = stundenDerArbeit(z, ld);
  let anzahl = 0;
  for (const p of korr.reihenfolge(z, ld, "alpha")) {
    if (status(z, ld, p.id, stunden) !== "fehlt") continue;
    n.eintragSetzen(ld, p.id, { nachschreiben: true });
    anzahl += 1;
  }
  return anzahl;
}

// ---------- Arbeiten ohne Namen ----------
const neueId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `on-${Date.now()}-${Math.random().toString(36).slice(2)}`);

export const ohneNamen = (l) => (l && l.korrektur && l.korrektur.ohneNamen) || [];
export const arbeitName = (a) => `Ohne Namen ${a.nr}`;

/** Neue Arbeit ohne Namen (auf der Kopie). Nummer: höchste bisher + 1. */
export function arbeitAnlegen(ld) {
  const liste = (ld.korrektur.ohneNamen = ld.korrektur.ohneNamen || []);
  const nr = Math.max(0, ...liste.map((a) => a.nr), ...((ld.korrektur.verlauf || []).map((v) => (v.arbeit ? v.arbeit.nr : 0)))) + 1;
  const a = { id: neueId(), nr, merkmal: "", eintrag: {} };
  liste.push(a);
  return a;
}

/** Note / Aufgabenpunkte einer Arbeit ohne Namen ändern – mit derselben Logik wie bei Personen. */
export function arbeitAendern(ld, arbeitId, fn) {
  const a = ohneNamen(ld).find((x) => x.id === arbeitId);
  if (!a) return null;
  const schein = { ...ld, eintraege: { [a.id]: a.eintrag || {} } };
  fn(schein, a.id);
  a.eintrag = (schein.eintraege || {})[a.id] || {};
  delete a.eintrag.benotet;
  return a;
}

export function arbeitEntfernen(ld, arbeitId) {
  ld.korrektur.ohneNamen = ohneNamen(ld).filter((a) => a.id !== arbeitId);
}

/**
 * Vorschlag: Wer könnte es sein?
 *   inFrage:   mitgeschrieben und noch keine Note
 *   vielleicht: offen (keine Anwesenheit erfasst) und noch keine Note
 *   nicht:     schon Note, fehlt, nachschreiben, NB
 */
export function vorschlag(z, l) {
  const stunden = stundenDerArbeit(z, l);
  const r = { inFrage: [], vielleicht: [], nicht: [], erfasst: anwesenheitErfasst(z, l, stunden) };
  for (const p of korr.reihenfolge(z, l, "alpha")) {
    const s = status(z, l, p.id, stunden);
    if (s === "mitgeschrieben") r.inFrage.push(p);
    else if (s === "offen") r.vielleicht.push(p);
    else r.nicht.push({ person: p, grund: s });
  }
  return r;
}

/**
 * Zuordnen (auf der Kopie): Note bzw. Aufgabenpunkte gehen auf die Person über, die Arbeit verschwindet,
 * Vermerk im Verlauf. Gibt den Verlaufseintrag zurück.
 */
export function zuordnen(ld, arbeitId, pid, zeitpunkt) {
  const a = ohneNamen(ld).find((x) => x.id === arbeitId);
  if (!a) return null;
  const vorher = structuredClone((ld.eintraege || {})[pid] || null);
  const e = a.eintrag || {};
  n.eintragSetzen(ld, pid, { note: hatNote(e) ? e.note : null, korrektur: e.korrektur ? structuredClone(e.korrektur) : null, nb: null, nachschreiben: null });
  arbeitEntfernen(ld, arbeitId);
  const v = { id: neueId(), art: "zugeordnet", person: pid, zeit: zeitpunkt.toISOString(), arbeit: structuredClone(a), vorher };
  (ld.korrektur.verlauf = ld.korrektur.verlauf || []).push(v);
  return v;
}

/** Zuordnung rückgängig machen (auf der Kopie): Eintrag der Person wie vorher, Arbeit wieder da. Vermerk bleibt. */
export function zuordnungZurueck(ld, verlaufId, zeitpunkt) {
  const v = (ld.korrektur.verlauf || []).find((x) => x.id === verlaufId);
  if (!v || v.zurueck) return false;
  ld.eintraege = ld.eintraege || {};
  if (v.vorher) ld.eintraege[v.person] = structuredClone(v.vorher);
  else delete ld.eintraege[v.person];
  (ld.korrektur.ohneNamen = ld.korrektur.ohneNamen || []).push(structuredClone(v.arbeit));
  ld.korrektur.ohneNamen.sort((x, y) => x.nr - y.nr);
  v.zurueck = zeitpunkt.toISOString();
  return true;
}

/** Name für den Verlauf (nur in der Korrektur sichtbar). */
export function verlaufText(z, v) {
  const p = m.person(z, v.person);
  const name = p ? `${p.vorname} ${p.nachname}`.trim() : "eine Person";
  const tag = m.datumDeutsch(v.zeit.slice(0, 10));
  return `${arbeitName(v.arbeit)}: ohne Namen abgegeben, ${name} zugeordnet am ${tag}` + (v.zurueck ? ` · rückgängig gemacht am ${m.datumDeutsch(v.zurueck.slice(0, 10))}` : "");
}
