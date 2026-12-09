// ===================================================================
// Klassenleitung – die zentralen Funktionen.
//
// „Meine Klasse“ speichert KEINE Schülerliste. Mitglieder sind alle Personen, deren Klassenangabe
// im Schuljahr der Klasse dieser Bezeichnung entspricht (person.klassen[<Schuljahr-id>], Auftrag 2).
//
//   z.klassen[]     { id, schuljahr, bezeichnung, coLeitung, raum, farbe, angelegt, rolle ("leitung" | "co", ab 27), archiviert (ab 27),
//                     dienste: { liste: [{ id, name, anzahl }], wechsel: 1 | 2, reihenfolge: "alpha" | "gemischt",
//                                gemischt: [Person-ids], ausgenommen: [Person-ids], start: "JJJJ-MM-TT",
//                                tausch: { <Montag-ISO>: { <Dienst-id>: [Person-ids] } } } }
//   z.gespraeche[]  { id, klasse, personen: [ids], datum, art, teilnehmende, anlass, inhalt, vereinbarungen,
//                     wiedervorlage, erledigt, angelegt }
//
// Die Diensteinteilung wird BERECHNET (Schulwochen seit dem Start, Ferienwochen zählen nicht),
// nur ein Tausch von Hand wird für genau diese eine Woche gespeichert.
// ===================================================================
import * as m from "./modell.js";
import { freiAm } from "./tw.js";

export const ARTEN = [
  ["eltern", "Elterngespräch"],
  ["schueler", "Schülergespräch"],
  ["telefon", "Telefonat"],
  ["email", "E-Mail"],
  ["sonstiges", "Sonstiges"],
];
export const artText = (k) => (ARTEN.find(([a]) => a === k) || ARTEN[4])[1];

const norm = (s) => String(s || "").replace(/\s+/g, "").toLocaleLowerCase("de");
export const gleicheKlasse = (a, b) => !!a && norm(a) === norm(b);

// ---------- Klassen ----------
/** Klassen eines Schuljahres (archivierte nur mit mitArchiv – ihre Daten bleiben erhalten). */
export const meineKlassen = (z, sjId, { mitArchiv = false } = {}) => (z.klassen || []).filter((k) => k.schuljahr === sjId && (mitArchiv || !k.archiviert)).sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung, "de", { numeric: true }));
export const ROLLEN = [["leitung", "Klassenleitung"], ["co", "Co-Klassenleitung"]];
export const rolleText = (k) => ((ROLLEN.find(([r]) => r === (k && k.rolle)) || ROLLEN[0])[1]);
export const klasse = (z, id) => (z.klassen || []).find((k) => k.id === id) || null;

/** Mitglieder: aus der Klassenangabe der Personen abgelesen (alphabetisch). */
export function mitglieder(z, kl) {
  if (!kl) return [];
  return m.personenSortiert(z.personen.filter((p) => gleicheKlasse(m.klasseVon(p, kl.schuljahr), kl.bezeichnung)));
}

/** Neue Klasse (noch nicht gespeichert). */
export function neueKlasse({ schuljahr, bezeichnung, coLeitung = "", raum = null, farbe = "course-06", angelegt = "", start = "", rolle = "leitung" }) {
  return {
    id: m.neueId(),
    rolle: rolle === "co" ? "co" : "leitung",
    archiviert: false,
    schuljahr,
    bezeichnung: bezeichnung.trim(),
    coLeitung: coLeitung.trim(),
    raum,
    farbe,
    angelegt,
    dienste: { liste: [], wechsel: 1, reihenfolge: "alpha", gemischt: [], ausgenommen: [], start, tausch: {} },
  };
}

// ---------- Geburtstage ----------
/** { monat, tag } aus dem Geburtsdatum (JJJJ-MM-TT) oder null. */
export function geburtstag(p) {
  const g = p && p.geburtsdatum;
  if (!g || !/^\d{4}-\d{2}-\d{2}$/.test(g)) return null;
  return { jahr: Number(g.slice(0, 4)), monat: Number(g.slice(5, 7)), tag: Number(g.slice(8, 10)) };
}

export function alter(p, heuteIso) {
  const g = geburtstag(p);
  if (!g) return null;
  const [j, mo, t] = heuteIso.split("-").map(Number);
  return j - g.jahr - (mo < g.monat || (mo === g.monat && t < g.tag) ? 1 : 0);
}

/** Tage bis zum nächsten Geburtstag (0 = heute). 29.02. wird in Nicht-Schaltjahren am 28.02. gefeiert. */
export function tageBisGeburtstag(p, heuteIso) {
  const g = geburtstag(p);
  if (!g) return null;
  const heute = m.ausIso(heuteIso);
  for (const jahr of [heute.getFullYear(), heute.getFullYear() + 1]) {
    let tag = g.tag;
    if (g.monat === 2 && tag === 29 && new Date(jahr, 1, 29).getMonth() !== 1) tag = 28;
    const d = new Date(jahr, g.monat - 1, tag);
    const diff = Math.round((d - heute) / 86400000);
    if (diff >= 0) return diff;
  }
  return null;
}

/** Hat die Person an diesem Tag Geburtstag? */
export function hatGeburtstagAm(p, iso) {
  return tageBisGeburtstag(p, iso) === 0;
}

/**
 * Geburtstage für die Startseite: heute; am Freitag auch Samstag/Sonntag, am Montag auch Samstag/Sonntag.
 * → [{ person, klasse, datum }] – nur Mitglieder meiner Klassen im Schuljahr.
 */
export function geburtstageFuerStart(z, sjId, heuteIso) {
  const wt = m.ausIso(heuteIso).getDay(); // 0 So … 6 Sa
  const plus = (k) => {
    const d = m.ausIso(heuteIso);
    d.setDate(d.getDate() + k);
    return m.isoDatum(d);
  };
  const tage = [heuteIso];
  if (wt === 5) tage.push(plus(1), plus(2));
  if (wt === 1) tage.push(plus(-2), plus(-1));
  const ergebnis = [];
  for (const kl of meineKlassen(z, sjId))
    for (const p of mitglieder(z, kl))
      for (const t of tage) if (hatGeburtstagAm(p, t)) ergebnis.push({ person: p, klasse: kl, datum: t });
  return ergebnis;
}

// ---------- Gespräche ----------
export const gespraecheDerKlasse = (z, klId) => (z.gespraeche || []).filter((g) => g.klasse === klId).sort((a, b) => (a.datum === b.datum ? (a.angelegt < b.angelegt ? 1 : -1) : a.datum < b.datum ? 1 : -1));
export const gespraecheVon = (z, pid) => (z.gespraeche || []).filter((g) => g.personen.includes(pid)).sort((a, b) => (a.datum < b.datum ? 1 : -1));
export const gespraech = (z, id) => (z.gespraeche || []).find((g) => g.id === id) || null;

/** Fällige Wiedervorlagen (heute und überfällig, nicht erledigt) – optional nur einer Klasse. */
export function wiedervorlagen(z, heuteIso, klId = null) {
  return (z.gespraeche || [])
    .filter((g) => g.wiedervorlage && !g.erledigt && g.wiedervorlage <= heuteIso && (!klId || g.klasse === klId) && klasse(z, g.klasse))
    .sort((a, b) => (a.wiedervorlage < b.wiedervorlage ? -1 : 1));
}

/** Person aus allen Gesprächen entfernen; Gespräche nur mit ihr werden gelöscht. → Anzahl { geloescht, angepasst } */
export function personAusGespraechen(z, pid) {
  let geloescht = 0;
  let angepasst = 0;
  z.gespraeche = (z.gespraeche || [])
    .map((g) => {
      if (!g.personen.includes(pid)) return g;
      const rest = g.personen.filter((x) => x !== pid);
      if (!rest.length) return (geloescht += 1), null;
      angepasst += 1;
      return { ...g, personen: rest };
    })
    .filter(Boolean);
  return { geloescht, angepasst };
}

export function gespraechVorschau(z, pid) {
  const gs = (z.gespraeche || []).filter((g) => g.personen.includes(pid));
  return { geloescht: gs.filter((g) => g.personen.length === 1).length, angepasst: gs.filter((g) => g.personen.length > 1).length };
}

// ---------- Dienste ----------
const plusTage = (iso, k) => {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + k);
  return m.isoDatum(d);
};
/** Montag der Woche eines Datums. */
export function montagVon(iso) {
  const wt = (m.ausIso(iso).getDay() + 6) % 7;
  return plusTage(iso, -wt);
}

/** Liegt die ganze Woche (Mo–Fr) in Ferien, auf freien Tagen oder außerhalb des Schuljahres?
 *  Mit z gelten auch die aus Teacher Workspace übernommenen Ferien. */
export function wochePausiert(sj, montagIso, z = null) {
  if (!sj) return false;
  for (let i = 0; i < 5; i++) {
    const t = plusTage(montagIso, i);
    const frei = t < sj.beginn || t > sj.ende || !!freiAm(z, sj, t);
    if (!frei) return false;
  }
  return true;
}

/** Anzahl der Schulwochen (ohne Pausenwochen) vom Start bis vor diese Woche. */
export function schulwochen(sj, startIso, montagIso, z = null) {
  let n = 0;
  for (let w = montagVon(startIso); w < montagIso; w = plusTage(w, 7)) if (!wochePausiert(sj, w, z)) n += 1;
  return n;
}

/** Reihenfolge der Personen für die Dienste (ohne Ausgenommene). Neue Mitglieder reihen sich alphabetisch hinten ein. */
export function dienstReihe(z, kl) {
  const d = kl.dienste || {};
  const alle = mitglieder(z, kl).filter((p) => !(d.ausgenommen || []).includes(p.id));
  if (d.reihenfolge !== "gemischt") return alle;
  const rang = new Map((d.gemischt || []).map((id, i) => [id, i]));
  return [...alle].sort((a, b) => (rang.has(a.id) ? rang.get(a.id) : 1e6) - (rang.has(b.id) ? rang.get(b.id) : 1e6));
}

/**
 * Einteilung einer Woche: { pausiert, getauscht, dienste: [{ dienst, personen: [Person] }] }.
 * Reihum: Jede Schulwoche (bzw. jede zweite) rückt die Reihe um so viele Plätze weiter, wie Dienstplätze
 * vergeben werden – so kommt jede Person der Reihe nach dran, möglichst nie zwei Dienste gleichzeitig.
 */
export function einteilung(z, kl, montagIso) {
  const sj = m.schuljahr(z, kl.schuljahr);
  const d = kl.dienste || { liste: [] };
  const liste = d.liste || [];
  if (wochePausiert(sj, montagIso, z)) return { pausiert: true, getauscht: false, dienste: liste.map((dienst) => ({ dienst, personen: [] })) };
  const reihe = dienstReihe(z, kl);
  const plaetze = liste.reduce((s, x) => s + (Number(x.anzahl) || 1), 0);
  const start = d.start || sj.beginn;
  const periode = Math.floor(schulwochen(sj, start, montagIso, z) / (Number(d.wechsel) || 1));
  let k = reihe.length ? (periode * plaetze) % reihe.length : 0;
  const tausch = (d.tausch || {})[montagIso] || {};
  const nach = new Map(reihe.map((p) => [p.id, p]));
  const dienste = liste.map((dienst) => {
    const personen = [];
    for (let i = 0; i < (Number(dienst.anzahl) || 1) && reihe.length; i++) {
      personen.push(reihe[k % reihe.length]);
      k += 1;
    }
    const getauscht = tausch[dienst.id];
    return { dienst, personen: getauscht ? getauscht.map((id) => nach.get(id) || m.person(z, id)).filter(Boolean) : personen, getauscht: !!getauscht };
  });
  return { pausiert: false, getauscht: dienste.some((x) => x.getauscht), dienste };
}

// ---------- Ändern (auf der Kopie in tresor.aendern) ----------
export function dienstSetzen(d, klId, fn) {
  const kl = (d.klassen || []).find((k) => k.id === klId);
  if (!kl) return;
  kl.dienste = { liste: [], wechsel: 1, reihenfolge: "alpha", gemischt: [], ausgenommen: [], start: "", tausch: {}, ...(kl.dienste || {}) };
  fn(kl.dienste, kl);
}
