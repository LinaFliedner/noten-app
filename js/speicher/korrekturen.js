// ===================================================================
// Korrekturtracker – die zentralen Funktionen.
//
// Eine Korrektur ist KEINE Kopie: Sie ist die schriftliche Leistung aus Auftrag 5 (z.leistungen[])
// mit einem Zusatzfach „korrektur“. Die Note steht nur an einer Stelle: leistung.eintraege[pid].note.
// „NB“ und „fehlt – nachschreiben“ sind dieselben Angaben wie in der Notenverwaltung.
//
//   leistung.korrektur = { angelegt, rueckgabe, abgeschlossen: false | "nachschreiben" | true, aufgabenAn, aufgaben[{ id, name, max }],
//                          schluessel[{ note, ab }], tendenzen, stapel[Person-ids], ausgenommen[Person-ids] }
//   eintraege[pid].korrektur = { angefangen, punkte{ <Aufgabe-id>: Zahl }, berechnet, ueberschrieben, nachgeschrieben }
//
// Der Stand einer Person wird nicht gespeichert, sondern abgelesen (siehe stand()).
// Durchschnitt und Notenspiegel kommen aus der zentralen Notenberechnung (noten.js).
// ===================================================================
import * as m from "./modell.js";
import { freiAm } from "./tw.js";
import * as n from "./noten.js";

export const SCHLUESSEL_SEK1 = [
  { note: 1, ab: 87 },
  { note: 2, ab: 73 },
  { note: 3, ab: 59 },
  { note: 4, ab: 45 },
  { note: 5, ab: 18 },
  { note: 6, ab: 0 },
];
export const SCHLUESSEL_SEK2 = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 39, 33, 27, 20, 0].map((ab, i) => ({ note: 15 - i, ab }));

// Verbindliche Notenschlüssel der Schule (Standard für neue Korrekturen und den Notenrechner).
// Sek I: alle 16 Stufen einzeln (keine rechnerische Drittelung). Punktgrenze = Prozentgrenze × Gesamtpunkte,
// KAUFMÄNNISCH auf ganze Punkte gerundet („Gerundet“ in der Tabelle der Schule); „bis“ = nächste Grenze − 1.
export const SCHULSCHLUESSEL_SEK1 = [
  ["1+", 97], ["1", 92], ["1−", 87],
  ["2+", 83], ["2", 78], ["2−", 73],
  ["3+", 69], ["3", 64], ["3−", 59],
  ["4+", 55], ["4", 50], ["4−", 45],
  ["5+", 36], ["5", 27], ["5−", 20],
  ["6", 0],
].map(([note, ab]) => ({ note, ab }));
export const SCHULSCHLUESSEL_SEK2 = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 33, 27, 20, 0].map((ab, i) => ({ note: 15 - i, ab }));
/** Schulschlüssel als Vorlage { schluessel, tendenzen, rundung }. */
export const schulVorlage = (sekII) => ({ schluessel: structuredClone(sekII ? SCHULSCHLUESSEL_SEK2 : SCHULSCHLUESSEL_SEK1), tendenzen: !sekII, rundung: "kaufmaennisch" });

/** Hat der Schlüssel die Tendenzstufen einzeln (1+, 1, 1− …)? */
const mitTendenzStufen = (schl) => (schl || []).some((s) => /[+−-]$/.test(String(s.note)));
const ohneTendenz = (note) => String(note).replace(/[+−-]$/, "");

export const STAENDE = {
  offen: { name: "offen", zeichen: "○" },
  angefangen: { name: "angefangen", zeichen: "◐" },
  korrigiert: { name: "korrigiert", zeichen: "✓" },
  nachschreiben: { name: "fehlt – nachschreiben", zeichen: "⟲" },
  nb: { name: "NB", zeichen: "NB" },
};

const hatNote = (e) => !!e && e.note !== undefined && e.note !== null && e.note !== "";
export const istVerfolgt = (l) => !!(l && l.korrektur);

/** Stand einer Person – abgelesen aus den Angaben der Leistung. */
export function stand(eintrag) {
  const e = eintrag || {};
  if (e.nb) return "nb";
  if (hatNote(e)) return "korrigiert";
  if (e.nachschreiben) return "nachschreiben";
  if (e.korrektur && e.korrektur.angefangen) return "angefangen";
  return "offen";
}

/** Neue Korrekturdaten (Schlüssel aus der eigenen Vorlage, sonst aus dem Vorschlag). */
export function neueKorrektur(z, kurs, { rueckgabe = null, aufgabenAn = false, angelegt = "" } = {}) {
  const sekII = m.istSekII(kurs);
  const vorlage = vorlageVon(z, sekII);
  return {
    angelegt,
    rueckgabe: rueckgabe || null,
    abgeschlossen: false,
    aufgabenAn: !!aufgabenAn,
    aufgaben: [],
    schluessel: structuredClone(vorlage.schluessel),
    tendenzen: !sekII && !!vorlage.tendenzen,
    rundung: vorlage.rundung || undefined,
    stapel: [],
    ausgenommen: [],
    anwesenheit: {},
    ohneNamen: [],
    verlauf: [],
    eingesammelt: null,
  };
}

/** Eigene Vorlage für den Notenschlüssel (sonst der Vorschlag). */
export function vorlageVon(z, sekII) {
  const e = (z.einstellungen && z.einstellungen.korrektur) || {};
  const v = sekII ? e.vorlageSekII : e.vorlageSekI;
  return v && Array.isArray(v.schluessel) ? v : schulVorlage(sekII);
}

// ---------- Personen ----------
/**
 * Wer gehört in diese Korrektur? Grundlage ist die EINE Personenauswahl (noten.schriftlichTeilnehmer).
 * → { liste: [Person] (wird korrigiert), ausgenommen: [Person], belegungFehlt: [Person], muendlich: [Person] }
 */
export function teilnehmer(z, l) {
  const t = n.schriftlichTeilnehmer(z, l.kurs);
  const raus = new Set((l.korrektur && l.korrektur.ausgenommen) || []);
  return { liste: t.mit.filter((p) => !raus.has(p.id)), ausgenommen: t.mit.filter((p) => raus.has(p.id)), belegungFehlt: t.belegungFehlt, muendlich: t.muendlich };
}

/** Personen in der gewählten Reihenfolge: "alpha" oder "stapel" (eigene Reihenfolge, Neue hinten). */
export function reihenfolge(z, l, art = "alpha") {
  const liste = teilnehmer(z, l).liste;
  if (art !== "stapel") return liste;
  const rang = new Map(((l.korrektur && l.korrektur.stapel) || []).map((id, i) => [id, i]));
  return [...liste].sort((a, b) => (rang.has(a.id) ? rang.get(a.id) : 1e6) - (rang.has(b.id) ? rang.get(b.id) : 1e6));
}

/** Fortschritt: { gesamt, korrigiert, nachschreiben, nb, angefangen, offen, nachgeschrieben, belegungFehlt, fertig } */
export function fortschritt(z, l) {
  const t = teilnehmer(z, l);
  const f = { gesamt: t.liste.length, korrigiert: 0, nachschreiben: 0, nb: 0, angefangen: 0, offen: 0, nachgeschrieben: 0, belegungFehlt: t.belegungFehlt.length };
  for (const p of t.liste) {
    const e = (l.eintraege || {})[p.id];
    f[stand(e)] += 1;
    if (e && e.korrektur && e.korrektur.nachgeschrieben && hatNote(e)) f.nachgeschrieben += 1;
  }
  f.fertig = f.gesamt > 0 && f.offen === 0 && f.angefangen === 0;
  return f;
}

// ---------- Termine ----------
const plusTage = (iso, k) => {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + k);
  return m.isoDatum(d);
};

/** Ist dieser Tag Ferien oder ein freier Tag (laut Schuljahr)? Wochenenden zählen als Arbeitstage. */
function frei(z, sj, iso) {
  return !!freiAm(z, sj, iso);
}

/**
 * Rückgabe und Tempo (nur Information): { rueckgabe, nochTage, ueberfaellig, heute, proTag, korrekturTage }
 * nochTage = Kalendertage bis zur Rückgabe; korrekturTage = Tage ab heute bis zum Vortag der Rückgabe ohne Ferien.
 */
export function termin(z, l, heute) {
  const r = l.korrektur && l.korrektur.rueckgabe;
  if (!r) return null;
  const sj = m.schuljahr(z, (m.kurs(z, l.kurs) || {}).schuljahr);
  const nochTage = Math.round((m.ausIso(r) - m.ausIso(heute)) / 86400000);
  let korrekturTage = 0;
  for (let d = heute; d < r && korrekturTage < 400; d = plusTage(d, 1)) if (!frei(z, sj, d)) korrekturTage += 1;
  const f = fortschritt(z, l);
  const offen = f.offen + f.angefangen;
  return { rueckgabe: r, nochTage, ueberfaellig: nochTage < 0 && offen > 0 && !l.korrektur.abgeschlossen, heute: nochTage === 0, offen, korrekturTage, proTag: offen && korrekturTage ? Math.ceil(offen / korrekturTage) : null };
}

// ---------- Aufgabenpunkte und Notenschlüssel ----------
export const maxPunkte = (k) => ((k && k.aufgaben) || []).reduce((s, a) => s + (Number(a.max) || 0), 0);

/** Note laut Schlüssel. Sek I: "2+" / "2" / "2−" (mit Tendenzen) bzw. "2"; Sek II: Punktzahl. */
export function noteAusProzent(k, sekII, prozent) {
  const schl = [...(k.schluessel || (sekII ? SCHLUESSEL_SEK2 : SCHLUESSEL_SEK1))].sort((a, b) => b.ab - a.ab);
  const p = Math.round(prozent * 100) / 100;
  const i = schl.findIndex((s) => p >= s.ab);
  const stufe = schl[i < 0 ? schl.length - 1 : i];
  if (sekII) return Number(stufe.note);
  // Schlüssel mit einzelnen Tendenzstufen (Schulschlüssel): direkt ablesen, ohne Tendenzen nur die ganze Note
  if (mitTendenzStufen(schl)) return k.tendenzen ? String(stufe.note) : ohneTendenz(stufe.note);
  const note = String(stufe.note);
  if (!k.tendenzen || note === "6") return note;
  const oben = i > 0 ? schl[i - 1].ab : 100;
  const drittel = (oben - stufe.ab) / 3;
  if (p >= stufe.ab + 2 * drittel) return note + "+";
  if (p >= stufe.ab + drittel) return note;
  return note + "−";
}

/** Punktgrenze einer Stufe: kaufmännisch gerundet (Schulschlüssel) bzw. exakt (ältere Schlüssel). */
export const punktGrenze = (k, ab, max) => (k && k.rundung === "kaufmaennisch" ? Math.round((max * ab) / 100 + 1e-9) : (max * ab) / 100);

/**
 * DIE zentrale Notenberechnung aus Punkten (Korrektur, Notenrechner).
 * Schulschlüssel: Note ab der kaufmännisch gerundeten Punktgrenze. Ältere Schlüssel: wie bisher über Prozent.
 */
export function noteAusPunkten(k, sekII, punkte, max) {
  if (!max) return null;
  if (!k || k.rundung !== "kaufmaennisch") return noteAusProzent(k || {}, sekII, (punkte / max) * 100);
  const schl = [...(k.schluessel || [])].sort((a, b) => b.ab - a.ab);
  const stufe = schl.find((s) => punkte >= punktGrenze(k, s.ab, max)) || schl[schl.length - 1];
  if (sekII) return Number(stufe.note);
  if (mitTendenzStufen(schl)) return k.tendenzen ? String(stufe.note) : ohneTendenz(stufe.note);
  return String(stufe.note);
}

/** Summe, Prozent und Note laut Schlüssel für eine Person. note = null, solange nicht alle Aufgaben ausgefüllt sind. */
export function berechnung(k, sekII, eintragKorrektur) {
  const aufgaben = (k && k.aufgaben) || [];
  const punkte = (eintragKorrektur && eintragKorrektur.punkte) || {};
  const max = maxPunkte(k);
  let summe = 0;
  let ausgefuellt = 0;
  for (const a of aufgaben) {
    const w = punkte[a.id];
    if (w === undefined || w === null || w === "") continue;
    summe += Number(w);
    ausgefuellt += 1;
  }
  const vollstaendig = aufgaben.length > 0 && ausgefuellt === aufgaben.length;
  const prozent = max ? (summe / max) * 100 : null;
  return { summe, max, prozent, ausgefuellt, vollstaendig, note: vollstaendig && max ? noteAusPunkten(k, sekII, summe, max) : null };
}

/**
 * Aufgabenpunkte einer Person setzen (auf der Kopie in tresor.aendern). Sind alle Aufgaben ausgefüllt,
 * wird die Note laut Schlüssel in die Leistung übernommen – außer sie wurde überschrieben (✎).
 */
export function punkteSetzen(leistung, pid, aufgabeId, wert, sekII) {
  const alt = (leistung.eintraege || {})[pid] || {};
  const korr = { ...(alt.korrektur || {}), punkte: { ...((alt.korrektur || {}).punkte || {}) } };
  if (wert === null || wert === "" || wert === undefined || Number.isNaN(Number(wert))) delete korr.punkte[aufgabeId];
  else korr.punkte[aufgabeId] = Number(wert);
  if (!Object.keys(korr.punkte).length) delete korr.punkte;
  const b = berechnung(leistung.korrektur, sekII, korr);
  korr.berechnet = b.note;
  if (korr.berechnet === null) delete korr.berechnet;
  const aenderung = { korrektur: korr };
  if (b.vollstaendig) {
    delete korr.angefangen;
    if (!korr.ueberschrieben) aenderung.note = b.note;
  } else {
    if (korr.punkte) korr.angefangen = true;
    if (!korr.ueberschrieben && hatNote(alt)) aenderung.note = null;
  }
  if (alt.nb || alt.nachschreiben) {
    if (aenderung.note !== undefined && aenderung.note !== null) aenderung.nb = null;
  }
  return n.eintragSetzen(leistung, pid, aenderung);
}

/** Note von Hand setzen: bei Aufgabenpunkten gilt sie als überschrieben, wenn sie von der berechneten abweicht. */
export function noteSetzen(leistung, pid, note) {
  const alt = (leistung.eintraege || {})[pid] || {};
  const aenderung = { note, nb: null };
  if (leistung.korrektur && leistung.korrektur.aufgabenAn) {
    const korr = { ...(alt.korrektur || {}) };
    if (note === null) delete korr.ueberschrieben;
    else korr.ueberschrieben = korr.berechnet === undefined || String(korr.berechnet) !== String(note);
    if (!korr.ueberschrieben) delete korr.ueberschrieben;
    aenderung.korrektur = korr;
  }
  return n.eintragSetzen(leistung, pid, aenderung);
}

/** Überschreibung zurücknehmen: berechnete Note gilt wieder. */
export function ueberschreibungEntfernen(leistung, pid) {
  const alt = (leistung.eintraege || {})[pid] || {};
  const korr = { ...(alt.korrektur || {}) };
  delete korr.ueberschrieben;
  return n.eintragSetzen(leistung, pid, { korrektur: korr, note: korr.berechnet !== undefined ? korr.berechnet : null });
}

/** Nach einer Schlüsseländerung: Noten aller vollständig bepunkteten Personen neu berechnen (Überschriebene bleiben). */
export function neuBerechnen(leistung, sekII) {
  let geaendert = 0;
  for (const [pid, e] of Object.entries(leistung.eintraege || {})) {
    if (!e.korrektur || !e.korrektur.punkte) continue;
    const b = berechnung(leistung.korrektur, sekII, e.korrektur);
    const korr = { ...e.korrektur, berechnet: b.note };
    if (b.note === null) delete korr.berechnet;
    const aenderung = { korrektur: korr };
    if (!korr.ueberschrieben && b.vollstaendig && !e.nb && !e.nachschreiben && String(e.note) !== String(b.note)) {
      aenderung.note = b.note;
      geaendert += 1;
    }
    n.eintragSetzen(leistung, pid, aenderung);
  }
  return geaendert;
}

/** Hat eine Neuberechnung Auswirkungen? (für die Rückfrage) */
export function neuberechnungBetrifft(leistung, sekII, neueKorrektur) {
  return Object.values(leistung.eintraege || {}).filter((e) => {
    if (!e.korrektur || !e.korrektur.punkte || e.korrektur.ueberschrieben || e.nb || e.nachschreiben) return false;
    const b = berechnung(neueKorrektur, sekII, e.korrektur);
    return b.vollstaendig && String(b.note) !== String(e.note);
  }).length;
}

// ---------- Auswertung ----------
/** Mehr als ein Drittel unter „ausreichend“? (Sek I: 5 und 6; Sek II: unter 5 Punkten) – nur ein neutraler Hinweis. */
export function drittelUnterAusreichend(z, l) {
  const sekII = m.istSekII(m.kurs(z, l.kurs));
  const werte = Object.values(l.eintraege || {}).map((e) => n.notenWert(sekII, e)).filter((x) => x !== null);
  if (!werte.length) return false;
  const unter = werte.filter((w) => (sekII ? w < 5 : Math.round(w) >= 5)).length;
  return unter * 3 > werte.length;
}

/** Alle Korrekturen eines Schuljahres. */
export function korrekturenIm(z, sjId) {
  return (z.leistungen || []).filter((l) => istVerfolgt(l) && (m.kurs(z, l.kurs) || {}).schuljahr === sjId);
}

/** Offene Korrekturen: nach Rückgabetermin (ohne Termin am Ende), dann nach Datum. */
export function offeneKorrekturen(z, sjId, { mitArchiv = false } = {}) {
  return korrekturenIm(z, sjId)
    .filter((l) => l.korrektur.abgeschlossen !== true && (mitArchiv || !(m.kurs(z, l.kurs) || {}).archiviert))
    .sort((a, b) => {
      const ra = a.korrektur.rueckgabe || "9999";
      const rb = b.korrektur.rueckgabe || "9999";
      return ra === rb ? (a.datum < b.datum ? -1 : 1) : ra < rb ? -1 : 1;
    });
}

/** Wer muss noch nachschreiben? (alle schriftlichen Leistungen des Schuljahres) → [{ kurs, leistung, person }] */
export function nachschreiber(z, sjId) {
  const liste = [];
  for (const l of z.leistungen || []) {
    const k = m.kurs(z, l.kurs);
    if (!k || k.schuljahr !== sjId) continue;
    for (const [pid, e] of Object.entries(l.eintraege || {})) {
      if (!e.nachschreiben || hatNote(e)) continue;
      const p = m.person(z, pid);
      if (p) liste.push({ kurs: k, leistung: l, person: p });
    }
  }
  return liste.sort((a, b) => a.kurs.name.localeCompare(b.kurs.name, "de") || (a.leistung.datum < b.leistung.datum ? -1 : 1) || a.person.nachname.localeCompare(b.person.nachname, "de"));
}
