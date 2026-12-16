// ===================================================================
// Listen (Auftrag 14) – EINE Listenlogik für Kurs und Klassenleitung, Tabelle und Sitzplan.
//
//   z.listen[] = {
//     id, kurs | null, klasse | null,
//     art: "abhaken" | "sonstige" | "eva" | "hausaufgaben",
//     titel, datum, quartal ("q1" … "q4" | null = aus dem Datum), notiz, pos (Reihenfolge), angelegt,
//     spalten: [{ id, titel, datum, gewicht }],           (Sonstige Liste: genau eine Spalte)
//     kategorien: [{ id, name, farbe }], mehrfach,          (nur Sonstige Liste; farbe = Kurs-Token)
//     eintraege: { <Spalten-id>: { <Person-id>: { status, kategorien: [ids], text } } }
//   }
//   Leer wird NICHT gespeichert und zählt nie als „nicht abgegeben“ oder 0 %.
//   Personen werden nie gespeichert, sondern aus Kurs bzw. Klasse abgelesen (feste Personen-IDs).
//
// EVA / OLZ / Hausaufgaben: erfuellung() ist die EINE Stelle für die Erfüllungsberechnung. Die zentrale
// Notenberechnung (noten.js) ruft sie für den Bereich „EVA / OLZ / Hausaufgaben“ auf – keine Kopien.
// Lernverhalten (Zuverlässigkeit/Arbeitshaltung) wird nur berechnet, nie gespeichert.
// ===================================================================
import * as m from "./modell.js";
import { mitglieder as klassenMitglieder, klasse as klasseVon } from "./klassen.js";
import { zeitraeume } from "./bewertung.js";

export { standardVorlagen } from "./format.js";

export const ARTEN = [
  ["abhaken", "Abhaken"],
  ["sonstige", "Sonstige Liste"],
  ["eva", "EVA / OLZ / Zusatzaufgabe"],
  ["hausaufgaben", "Hausaufgaben"],
];
export const artName = (a) => (ARTEN.find(([k]) => k === a) || ARTEN[0])[1];
export const bewertet = (l) => l && (l.art === "eva" || l.art === "hausaufgaben");

/** Status je Listenart: [Schlüssel, Zeichen, Name, Erfüllungsanteil] – Reihenfolge = Tipp-Kreislauf. */
export const STATUS = {
  abhaken: [
    ["ok", "✓", "abgegeben"],
    ["v", "V", "vergessen"],
    ["mv", "MV", "mehrfach vergessen"],
  ],
  // Nachtrag 16.12.: Tipp-Reihenfolge leer → ✓ → – → N → ✓★ → U → leer (Anteile unverändert)
  eva: [
    ["ok", "✓", "abgegeben", 1],
    ["nicht", "–", "nicht abgegeben", 0],
    ["nach", "N", "nachgezeigt", 0.45],
    ["gut", "✓★", "besonders gut", 1],
    ["unv", "U", "unvollständig", 0.1],
  ],
};
export const statusListe = (l) => (bewertet(l) ? STATUS.eva : l.art === "abhaken" ? STATUS.abhaken : []);
export const statusInfo = (l, s) => statusListe(l).find(([k]) => k === s) || null;
/** Lernverhalten aus Listen (Zuverlässigkeit, Arbeitshaltung) – nur berechnet, nie gespeichert. */
export const LERNVERHALTEN = { ok: [1, 1], gut: [1, 1], nach: [-1, 0], unv: [-1, -1], nicht: [-2, -1] };

// ---------- Lesen ----------
export const listenVon = (z, { kurs = null, klasse = null }) =>
  (z.listen || []).filter((l) => (kurs && l.kurs === kurs) || (klasse && l.klasse === klasse)).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || String(a.angelegt).localeCompare(String(b.angelegt)));
export const liste = (z, id) => (z.listen || []).find((l) => l.id === id) || null;

/** Personen der Liste (alphabetisch) – aus Kurs bzw. Klasse abgelesen. */
export function personen(z, l) {
  if (l.kurs) return m.personenSortiert(m.mitgliederVon(z, l.kurs));
  if (l.klasse) return klassenMitglieder(z, klasseVon(z, l.klasse));
  return [];
}

export const eintrag = (l, sid, pid) => ((l.eintraege || {})[sid] || {})[pid] || null;
export const statusVon = (l, sid, pid) => (eintrag(l, sid, pid) || {}).status || null;
export const kategorienVon = (l, pid) => ((l.spalten[0] && eintrag(l, l.spalten[0].id, pid)) || {}).kategorien || [];

/** Nächster Status beim Tippen: leer → … → leer. */
export function naechsterStatus(l, status) {
  const reihe = [null, ...statusListe(l).map(([k]) => k)];
  const i = reihe.indexOf(status ?? null);
  return reihe[(i + 1) % reihe.length];
}

/** Zählung einer Spalte: { erledigt, gesamt, offen } (offen = noch nichts eingetragen). */
export function zaehlung(z, l, sid) {
  const ps = personen(z, l);
  let erledigt = 0;
  for (const p of ps) {
    const e = eintrag(l, sid, p.id);
    if (l.art === "sonstige" ? e && (e.kategorien || []).length : e && e.status) erledigt += 1;
  }
  return { erledigt, gesamt: ps.length, offen: ps.length - erledigt };
}
export const offenGesamt = (z, l) => (l.art === "sonstige" ? 0 : l.spalten.reduce((n, s) => n + zaehlung(z, l, s.id).offen, 0));

/** Quartal einer Liste: ausdrücklich, sonst aus dem Datum, sonst aus dem Anlegedatum. */
export function quartalVon(z, l) {
  if (l.quartal) return l.quartal;
  const ort = l.kurs ? m.kurs(z, l.kurs) : klasseVon(z, l.klasse);
  const sj = ort && m.schuljahr(z, ort.schuljahr);
  if (!sj) return null;
  const iso = l.datum || (l.spalten.find((s) => s.datum) || {}).datum || String(l.angelegt || "").slice(0, 10) || sj.beginn;
  const zr = zeitraeume(sj);
  for (const q of ["q1", "q2", "q3", "q4"]) if (iso >= zr[q][0] && iso <= zr[q][1]) return q;
  return iso < sj.beginn ? "q1" : "q4";
}

/** Liegt die Liste (über ihr Quartal) im Zeitraum von–bis? */
function imZeitraum(z, l, von, bis) {
  const q = quartalVon(z, l);
  const ort = l.kurs ? m.kurs(z, l.kurs) : null;
  const sj = ort && m.schuljahr(z, ort.schuljahr);
  if (!q || !sj) return false;
  const [a, b] = zeitraeume(sj)[q];
  return a <= bis && b >= von;
}

/** Notenwert aus einer Erfüllungsquote (0–1): 6 − 5 × Quote. */
export const notenwertAus = (quote) => 6 - 5 * quote;
/** Sek II: Punkte = 17 − 3 × Notenwert, begrenzt auf 0–15. */
export const punkteAus = (notenwert) => Math.max(0, Math.min(15, 17 - 3 * notenwert));

/**
 * DIE zentrale EVA-Erfüllungsberechnung (EVA/OLZ/Zusatzaufgabe und Hausaufgaben eines Kurses, im Zeitraum).
 * → { quote, notenwert, anzahl, details: [{ liste, spalte, status, anteil, gewicht }] } – quote null, wenn nichts bewertet.
 * nurListe: nur eine Liste (z. B. Spalte im Noten-Tracker).
 */
export function erfuellung(z, kursId, pid, von, bis, { nurListe = null, ohneQuartale = null } = {}) {
  const details = [];
  for (const l of z.listen || []) {
    if (l.kurs !== kursId || !bewertet(l)) continue;
    if (nurListe ? l.id !== nurListe : !imZeitraum(z, l, von, bis)) continue;
    // Notensperre: Listen aus gesperrten Quartalen kommen aus dem Schnappschuss, nicht live
    if (ohneQuartale && ohneQuartale.includes(quartalVon(z, l))) continue;
    for (const s of l.spalten) {
      const st = statusVon(l, s.id, pid);
      const info = st && statusInfo(l, st);
      if (!info) continue; // leer zählt nicht
      details.push({ liste: l, spalte: s, status: st, anteil: info[3], gewicht: Number(s.gewicht) > 0 ? Number(s.gewicht) : 1 });
    }
  }
  const summeGewicht = details.reduce((n, d) => n + d.gewicht, 0);
  if (!summeGewicht) return { quote: null, notenwert: null, anzahl: 0, details };
  const quote = details.reduce((n, d) => n + d.anteil * d.gewicht, 0) / summeGewicht;
  return { quote, notenwert: notenwertAus(quote), anzahl: details.length, details };
}

/** Lernverhalten aus Listen (nur Anzeige): { zuverlaessigkeit, arbeitshaltung, anzahl }. kurse: [ids] oder null = alle. */
export function lernverhalten(z, pid, { kurse = null, von = null, bis = null } = {}) {
  let zu = 0;
  let ar = 0;
  let anzahl = 0;
  for (const l of z.listen || []) {
    if (!l.kurs || !bewertet(l) || (kurse && !kurse.includes(l.kurs))) continue;
    if (von && bis && !imZeitraum(z, l, von, bis)) continue;
    for (const s of l.spalten) {
      const w = LERNVERHALTEN[statusVon(l, s.id, pid)];
      if (!w) continue;
      zu += w[0];
      ar += w[1];
      anzahl += 1;
    }
  }
  return { zuverlaessigkeit: zu, arbeitshaltung: ar, anzahl };
}

/** Startseite: Listen (nicht „Sonstige“) mit Datum in ≤ 3 Tagen oder vorbei und offenen Einträgen. */
export function faelligeListen(z, sjId, heuteIso) {
  const grenze = plusTage(heuteIso, 3);
  const ergebnis = [];
  for (const l of z.listen || []) {
    if (l.art === "sonstige") continue;
    const ort = l.kurs ? m.kurs(z, l.kurs) : klasseVon(z, l.klasse);
    if (!ort || ort.schuljahr !== sjId || ort.archiviert) continue;
    let frist = null;
    let offen = 0;
    for (const s of l.spalten) {
      const f = s.datum || l.datum;
      const o = zaehlung(z, l, s.id).offen;
      if (!f || !o || f > grenze) continue;
      offen += o;
      if (!frist || f < frist) frist = f;
    }
    if (offen) ergebnis.push({ liste: l, offen, frist, ueberfaellig: frist < heuteIso });
  }
  return ergebnis.sort((a, b) => a.frist.localeCompare(b.frist));
}

const plusTage = (iso, k) => {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + k);
  return m.isoDatum(d);
};

// ---------- Ändern (auf der Kopie in tresor.aendern) ----------
const finde = (d, id) => (d.listen || []).find((l) => l.id === id);

export function neueListe({ kurs = null, klasse = null, art = "abhaken", titel, datum = null, quartal = null, notiz = "", spalten = [], kategorien = [], mehrfach = true, angelegt = "", pos = 0 }) {
  const sp = art === "sonstige" ? [titel] : spalten.length ? spalten : [titel];
  return {
    id: m.neueId(),
    kurs,
    klasse,
    art,
    titel: titel.trim(),
    datum: datum || null,
    quartal: quartal || null,
    notiz,
    pos,
    angelegt,
    spalten: sp.map((t) => (typeof t === "string" ? { id: m.neueId(), titel: t.trim().slice(0, 30), datum: null, gewicht: 1 } : { id: m.neueId(), gewicht: 1, datum: null, ...t })),
    kategorien: art === "sonstige" ? kategorien.map((k) => (typeof k === "string" ? { id: m.neueId(), name: k, farbe: m.STANDARD_FARBE } : { id: m.neueId(), ...k })) : [],
    mehrfach: art === "sonstige" ? !!mehrfach : undefined,
    eintraege: {},
  };
}

/** Eintrag setzen. status null + keine Kategorien + kein Text → Eintrag entfernt (leer). */
export function setzen(d, lid, sid, pid, { status, kategorien, text } = {}) {
  const l = finde(d, lid);
  if (!l) return;
  const spalte = { ...((l.eintraege || {})[sid] || {}) };
  const neu = { ...(spalte[pid] || {}) };
  if (status !== undefined) neu.status = status;
  if (kategorien !== undefined) neu.kategorien = kategorien;
  if (text !== undefined) neu.text = String(text).trim().slice(0, 80);
  if (!neu.status) delete neu.status;
  if (!neu.kategorien || !neu.kategorien.length) delete neu.kategorien;
  if (!neu.text) delete neu.text;
  if (Object.keys(neu).length) spalte[pid] = neu;
  else delete spalte[pid];
  l.eintraege = { ...(l.eintraege || {}), [sid]: spalte };
}

/** Sonstige Liste: Kategorie bei einer Person an/aus (bei Einzelauswahl ersetzt sie die bisherige). */
export function kategorieUmschalten(d, lid, pid, katId) {
  const l = finde(d, lid);
  if (!l || !l.spalten[0]) return;
  const alt = kategorienVon(l, pid);
  const neu = alt.includes(katId) ? alt.filter((k) => k !== katId) : l.mehrfach ? [...alt, katId] : [katId];
  setzen(d, lid, l.spalten[0].id, pid, { kategorien: neu });
}

/** Alle übrigen (leeren) einer Spalte auf ✓ → Anzahl */
export function alleUebrigen(d, lid, sid, pids) {
  const l = finde(d, lid);
  if (!l) return 0;
  let n = 0;
  for (const pid of pids)
    if (!statusVon(l, sid, pid)) {
      setzen(d, lid, sid, pid, { status: "ok" });
      n += 1;
    }
  return n;
}

/** Neue Reihenfolge der Listen (ids in gewünschter Reihenfolge). */
export function reihenfolgeSetzen(d, ids) {
  ids.forEach((id, i) => {
    const l = finde(d, id);
    if (l) l.pos = i;
  });
}

/** Person überall entfernen (beim Löschen einer Person). */
export function personEntfernen(d, pid) {
  for (const l of d.listen || []) for (const sid of Object.keys(l.eintraege || {})) if (l.eintraege[sid][pid]) delete l.eintraege[sid][pid];
}
