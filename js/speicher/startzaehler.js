// Ferientracker und „Tage bis zur Noteneintragung“ (Auftrag 16, Teil H) – reine Rechnung, gut testbar.
// Grundlage: freie Zeiten aus dem Kalender (Teacher Workspace oder eigene) und Termine der Art „Noteneintragung“
// (aus Teacher Workspace oder selbst eingetragen; ein eigener, mit Teacher Workspace verknüpfter Termin zählt nur einmal).
import * as m from "./modell.js";
import * as tw from "./tw.js";

function plusTage(iso, n) {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + n);
  return m.isoDatum(d);
}
const tageZwischen = (von, bis) => Math.round((m.ausIso(bis) - m.ausIso(von)) / 86400000);
const kurz = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** Schultag: Montag bis Freitag, nicht Ferien, kein Feiertag, kein beweglicher Ferientag. */
export function istSchultag(z, iso) {
  const wt = m.ausIso(iso).getDay();
  if (wt === 0 || wt === 6) return false;
  const sj = m.schuljahrAm(z, iso);
  return !!sj && !tw.freiAm(z, sj, iso);
}

/** Ferien (nur Art „Ferien“) aller Schuljahre, nach Beginn sortiert. */
function ferienListe(z) {
  return (z.schuljahre || []).flatMap((sj) => tw.freieZeitenListe(z, sj).filter((f) => f.art === "ferien")).sort((a, b) => a.von.localeCompare(b.von));
}

/**
 * Ferientracker → { art: "zaehlen" | "letzter" | "ferien" | "keine", tage, name, schulbeginn }
 * Zählt Schultage ab heute (heute zählt mit, solange heute ein Schultag ist) bis zum Beginn der nächsten Ferien.
 */
export function ferientracker(z, heute) {
  const ferien = ferienListe(z);
  if (!ferien.length) return { art: "keine" };
  const jetzt = ferien.find((f) => f.von <= heute && heute <= f.bis);
  if (jetzt) {
    let tag = plusTage(jetzt.bis, 1);
    for (let i = 0; i < 60 && !istSchultag(z, tag); i++) tag = plusTage(tag, 1);
    return { art: "ferien", name: jetzt.name, schulbeginn: tag };
  }
  const naechste = ferien.find((f) => f.von > heute);
  if (!naechste) return { art: "keine" };
  let tage = 0;
  for (let tag = heute; tag < naechste.von; tag = plusTage(tag, 1)) if (istSchultag(z, tag)) tage += 1;
  if (tage === 1 && istSchultag(z, heute)) return { art: "letzter", tage, name: naechste.name };
  return { art: "zaehlen", tage, name: naechste.name };
}

export function ferientrackerText(r) {
  const name = (n) => (/ferien$/i.test(n || "") ? `den ${n}` : `den Ferien${n ? ` (${n})` : ""}`);
  if (r.art === "keine") return { text: "Trag deine Ferien im Kalender ein, dann zähle ich mit." };
  if (r.art === "ferien") return { vor: "Schöne Ferien! Schulbeginn am ", fett: kurz(r.schulbeginn), nach: "" };
  if (r.art === "letzter") return { vor: "", fett: "Letzter Schultag", nach: " – morgen sind Ferien!" };
  return { vor: "Noch ", fett: r.tage === 1 ? "1 Schultag" : `${r.tage} Schultage`, nach: ` bis zu ${name(r.name)}` };
}

/** Alle Noteneintragungs-Termine (Teacher Workspace + eigene, die nicht verknüpft sind), nach Datum. */
export function noteneintragungen(z) {
  const twTermine = Object.values((tw.bereich(z).jahre) || {}).flatMap((j) => Object.values(j.termine || {})).filter(tw.istNoteneintragung);
  const twIds = new Set(twTermine.map((t) => t.id));
  const twDaten = new Set(twTermine.map((t) => t.datum));
  const eigene = (z.eigeneTermine || []).filter((e) => tw.istNoteneintragung(e) && !(e.twId && twIds.has(e.twId)) && !twDaten.has(e.datum));
  return [...twTermine, ...eigene].sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Nächste Noteneintragung ab heute → { datum, tage } oder null. */
export function naechsteNoteneintragung(z, heute) {
  const t = noteneintragungen(z).find((x) => x.datum >= heute);
  return t ? { datum: t.datum, tage: tageZwischen(heute, t.datum) } : null;
}

export function noteneintragungText(r) {
  if (!r) return null;
  if (r.tage === 0) return { vor: "", fett: "Heute", nach: " ist Noteneintragung" };
  const wann = r.tage === 1 ? "morgen" : `${WT[m.ausIso(r.datum).getDay()]}, ${kurz(r.datum)}`;
  return { vor: "Noch ", fett: r.tage === 1 ? "1 Tag" : `${r.tage} Tage`, nach: ` bis zur Noteneintragung (${wann})` };
}
