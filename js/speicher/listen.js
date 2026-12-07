// ===================================================================
// Abhaklisten (Auftrag 12) – reine Organisation, fließen NIE in Noten ein (noten.js liest sie nicht).
//
//   z.listen[] = { id, kurs | null, klasse | null, titel, frist, angelegt,
//                  spalten: [{ id, titel, frist }],
//                  eintraege: { <Spalten-id>: { <Person-id>: { zustand: "abgegeben" | "verspaetet" | "entfaellt", notiz } } } }
//   z.einstellungen.listenVorlagen = [{ id, titel, spalten: [Kurztitel] }]
//
// Gespeichert werden nur Abweichungen von „offen“. Die Personen werden nie gespeichert, sondern aus dem
// Kurs bzw. der Klasse abgelesen – wer neu dazukommt, steht automatisch mit offenen Kästchen da.
// ===================================================================
import * as m from "./modell.js";
import { mitglieder as klassenMitglieder, klasse as klasseVon } from "./klassen.js";

export const ZUSTAENDE = [
  ["offen", "offen"],
  ["abgegeben", "abgegeben"],
  ["verspaetet", "verspätet abgegeben"],
  ["entfaellt", "entfällt / nicht nötig"],
];
export const zustandText = (z) => (ZUSTAENDE.find(([k]) => k === z) || ZUSTAENDE[0])[1];

export { standardVorlagen } from "./format.js";

export const listenVon = (z, { kurs = null, klasse = null }) => (z.listen || []).filter((l) => (kurs && l.kurs === kurs) || (klasse && l.klasse === klasse));
export const liste = (z, id) => (z.listen || []).find((l) => l.id === id) || null;

/** Personen der Liste (alphabetisch) – aus Kurs bzw. Klasse abgelesen. */
export function personen(z, l) {
  if (l.kurs) return m.personenSortiert(m.mitgliederVon(z, l.kurs));
  if (l.klasse) return klassenMitglieder(z, klasseVon(z, l.klasse));
  return [];
}

/** Frist einer Spalte (eigene Frist, sonst die der Liste). */
export const fristVon = (l, s) => (s && s.frist) || l.frist || null;

export const angabe = (l, spaltenId, pid) => ((l.eintraege || {})[spaltenId] || {})[pid] || null;
export const zustandVon = (l, spaltenId, pid) => (angabe(l, spaltenId, pid) || {}).zustand || "offen";

/** Nächster Zustand beim Tippen: offen → abgegeben → verspätet → entfällt → offen; nach der Frist offen → verspätet. */
export function naechster(zustand, fristAbgelaufen) {
  const reihe = fristAbgelaufen ? ["offen", "verspaetet", "abgegeben", "entfaellt"] : ["offen", "abgegeben", "verspaetet", "entfaellt"];
  const i = reihe.indexOf(zustand);
  return reihe[(i + 1) % reihe.length];
}

/** Zählung einer Spalte: { erledigt, gesamt, offen } – „entfällt“ zählt nicht mit. */
export function zaehlung(z, l, spaltenId) {
  const ps = personen(z, l);
  let erledigt = 0;
  let gesamt = 0;
  for (const p of ps) {
    const st = zustandVon(l, spaltenId, p.id);
    if (st === "entfaellt") continue;
    gesamt += 1;
    if (st === "abgegeben" || st === "verspaetet") erledigt += 1;
  }
  return { erledigt, gesamt, offen: gesamt - erledigt };
}

/** Offene Einträge der ganzen Liste. */
export const offenGesamt = (z, l) => l.spalten.reduce((n, s) => n + zaehlung(z, l, s.id).offen, 0);

/** Für die Startseite: Listen mit offenen Einträgen, deren (früheste offene) Frist in ≤ 3 Tagen liegt oder vorbei ist. */
export function faelligeListen(z, sjId, heuteIso) {
  const grenze = plusTage(heuteIso, 3);
  const ergebnis = [];
  for (const l of z.listen || []) {
    const ort = l.kurs ? m.kurs(z, l.kurs) : klasseVon(z, l.klasse);
    if (!ort || ort.schuljahr !== sjId) continue;
    let frist = null;
    let offen = 0;
    for (const s of l.spalten) {
      const f = fristVon(l, s);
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
export function neueListe({ kurs = null, klasse = null, titel, frist = null, spalten = [], angelegt = "" }) {
  return { id: m.neueId(), kurs, klasse, titel: titel.trim(), frist: frist || null, angelegt, spalten: (spalten.length ? spalten : [titel]).map((t) => ({ id: m.neueId(), titel: String(t).trim().slice(0, 30), frist: null })), eintraege: {} };
}

const finde = (d, id) => (d.listen || []).find((l) => l.id === id);

/** Zustand (und optional Notiz) einer Person setzen. zustand "offen" ohne Notiz → Eintrag entfernen. */
export function setzen(d, listeId, spaltenId, pid, { zustand, notiz } = {}) {
  const l = finde(d, listeId);
  if (!l) return;
  const spalte = { ...((l.eintraege || {})[spaltenId] || {}) };
  const alt = spalte[pid] || {};
  const neu = { ...alt };
  if (zustand !== undefined) neu.zustand = zustand;
  if (notiz !== undefined) neu.notiz = notiz.trim();
  if (!neu.notiz) delete neu.notiz;
  if (!neu.zustand || neu.zustand === "offen") delete neu.zustand;
  if (Object.keys(neu).length) spalte[pid] = neu;
  else delete spalte[pid];
  l.eintraege = { ...(l.eintraege || {}), [spaltenId]: spalte };
}

/** Alle übrigen (offenen) einer Spalte als abgegeben markieren → Anzahl */
export function alleUebrigen(d, listeId, spaltenId, pids) {
  let n = 0;
  const l = finde(d, listeId);
  if (!l) return 0;
  for (const pid of pids)
    if (zustandVon(l, spaltenId, pid) === "offen") {
      setzen(d, listeId, spaltenId, pid, { zustand: "abgegeben" });
      n += 1;
    }
  return n;
}

/** Person überall entfernen (beim Löschen einer Person). */
export function personEntfernen(d, pid) {
  for (const l of d.listen || []) for (const sid of Object.keys(l.eintraege || {})) if (l.eintraege[sid][pid]) delete l.eintraege[sid][pid];
}
