// ===================================================================
// Notenrechner: Bepunktung planen (AFB, Aufgaben, Englisch-Anteile) und Punkte → Note.
// Die EINE Rechenstelle dafür. Der Notenschlüssel kommt aus korrekturen.js (Vorlage aus den
// Einstellungen bzw. Standard) – nichts wird doppelt geführt. Keine Schülerdaten.
//
// Planung: { id, titel, sekII, gesamt, afb: [{ id: "I"|"II"|"III", prozent }],
//            aufgaben: [{ id, name, afb, punkte }], tendenzen,
//            englisch: { jahrgang: "5-6"|"7"|"8"|"9"|"10"|"sek2", kurs: "G"|"E", rest, prozentSek2, inhalt }, geaendert }
// Alle Punkte sind ganze Zahlen; Teile ergeben immer genau ihre Summe (verteilen()).
// ===================================================================
import * as korr from "./korrekturen.js";

export const AFB = ["I", "II", "III"];
export const AFB_STANDARD = { I: 30, II: 50, III: 20 };
// Verbindliche Tabelle der Schule: Anteil des Schreibteils an der ganzen Englischarbeit (in %), je Jahrgang und Kurs.
// Eine Zeile kann ausdrücklich eine eigene Aufteilung Inhalt/Sprache haben (inhalt: Prozent Inhalt) – sonst gilt INHALT_PROZENT (40 %).
export const SCHREIBANTEIL = {
  "5-6": { G: 30, E: 30 },
  7: { G: 30, E: 30 },
  8: { G: 35, E: 40 },
  9: { G: 40, E: 50 },
  10: { G: 45, E: 60 },
};
export const JAHRGAENGE_SCHREIBEN = ["5-6", "7", "8", "9", "10"];
/** G- und E-Kurs unterscheiden sich erst ab Klasse 8. */
export const mitKursWahl = (jg) => !!SCHREIBANTEIL[jg] && SCHREIBANTEIL[jg].G !== SCHREIBANTEIL[jg].E;

/**
 * Schreibteil aus den Punkten der anderen Aufgaben (Rest): Schreibteil / (Rest + Schreibteil) = Anteil.
 * → Schreibteil = Rest × Anteil / (100 − Anteil), auf ganze Punkte gerundet (wie in der Tabelle der Schule).
 */
export function schreibteil(rest, prozent) {
  const r = zahl(rest);
  const pr = zahl(prozent);
  if (r === null || pr === null || pr <= 0 || pr >= 100) return null;
  return Math.round((r * pr) / (100 - pr));
}

/** Aufteilung des Schreibteils: Inhalt 40 % / Sprache 60 % – Standard für alle Jahrgänge und Kursarten (Sek I und Sek II). */
export const INHALT_PROZENT = 40;
/** Inhalt-Anteil laut Schule für die gewählte Zeile (ausdrückliche Angabe der Tabelle, sonst 40 %). */
export function inhaltStandard(p) {
  const e = (p && p.englisch) || {};
  const zeile = !p || p.sekII || e.jahrgang === "sek2" ? null : SCHREIBANTEIL[e.jahrgang];
  return zeile && typeof zeile.inhalt === "number" ? zeile.inhalt : INHALT_PROZENT;
}

// Grundregel (Nachtrag): Alle Punkte sind GANZE Zahlen, und Teile ergeben IMMER genau ihre Summe.
/** Auf ganze Punkte runden. */
export const ganz = (x) => Math.round(x);

/**
 * Eine ganze Punktzahl nach Gewichten in ganze Teile zerlegen, deren Summe GENAU die Punktzahl ist
 * (Verfahren der größten Reste: erst abrunden, dann die übrigen Punkte an die größten Nachkommareste,
 * bei Gleichstand an den früheren Teil). Gewichte müssen nicht 100 ergeben.
 */
export function verteilen(summe, gewichte) {
  const n = Math.round(Number(summe) || 0);
  const g = gewichte.map((x) => Math.max(0, Number(x) || 0));
  const gesamtGewicht = g.reduce((a, b) => a + b, 0);
  if (!gesamtGewicht) return g.map(() => 0);
  const roh = g.map((x) => (n * x) / gesamtGewicht);
  const teile = roh.map((x) => Math.floor(x + 1e-9));
  let uebrig = n - teile.reduce((a, b) => a + b, 0);
  const reihe = roh.map((x, i) => [x - teile[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; uebrig > 0 && k < reihe.length; k++, uebrig--) teile[reihe[k][1]] += 1;
  return teile;
}
const zahl = (x) => (x === null || x === undefined || x === "" || Number.isNaN(Number(x)) ? null : Number(x));

export function neuePlanung({ id, sekII = false, englisch = false } = {}) {
  return {
    id,
    titel: "",
    sekII: !!sekII,
    gesamt: null,
    afb: AFB.map((a) => ({ id: a, prozent: AFB_STANDARD[a] })),
    aufgaben: [],
    tendenzen: !sekII,
    // inhalt: null = Standard der Schule; eine Zahl = Abweichung nur für diese Arbeit
    englisch: { jahrgang: sekII ? "sek2" : "5-6", kurs: "G", rest: null, prozentSek2: 40, inhalt: null },
    geaendert: "",
  };
}

// ---------- AFB ----------
/** Soll-Punkte je AFB: ganze Punkte, deren Summe genau die Gesamtpunktzahl ist. */
export function afbPlan(p) {
  const gesamt = zahl(p.gesamt);
  const prozente = p.afb.map((a) => Number(a.prozent) || 0);
  const soll = gesamt === null ? null : verteilen(gesamt, prozente);
  const zeilen = p.afb.map((a, i) => ({ id: a.id, prozent: prozente[i], soll: soll ? soll[i] : null }));
  return { zeilen, summeProzent: prozente.reduce((s, x) => s + x, 0) };
}

/** Punkte einer Kategorie eingetippt → passende Gesamtpunktzahl (ganze Punkte). */
export function gesamtAusAfb(p, afbId, punkte) {
  const a = p.afb.find((x) => x.id === afbId);
  const pr = a ? Number(a.prozent) || 0 : 0;
  const w = zahl(punkte);
  if (!pr || w === null) return null;
  return ganz((w * 100) / pr);
}

/** Ist-Stand je AFB aus den Aufgaben. */
export function afbIst(p) {
  const ist = Object.fromEntries(AFB.map((a) => [a, 0]));
  let summe = 0;
  for (const a of p.aufgaben || []) {
    const w = zahl(a.punkte) || 0;
    if (ist[a.afb] !== undefined) ist[a.afb] += w;
    summe += w;
  }
  return { ist, summe };
}

// ---------- Englisch: Schreibteil nach der Tabelle der Schule ----------
/** Anteil des Schreibteils in % für die gewählte Klasse und den Kurs (Sek II: frei eingetragen). */
export function schreibProzent(p) {
  const e = p.englisch || {};
  if (e.jahrgang === "sek2" || p.sekII) return zahl(e.prozentSek2);
  const zeile = SCHREIBANTEIL[e.jahrgang] || SCHREIBANTEIL["5-6"];
  return zeile[e.kurs === "E" ? "E" : "G"];
}

/** Rest (andere Aufgaben) → Schreibteil, Gesamtpunktzahl und Aufteilung des Schreibteils in Inhalt / Sprache. */
export function englischRechnung(p) {
  const e = p.englisch || {};
  const prozent = schreibProzent(p);
  const rest = zahl(e.rest) === null ? null : ganz(zahl(e.rest));
  const schreiben = schreibteil(rest, prozent);
  const inhaltProzent = Math.max(0, Math.min(100, zahl(e.inhalt) ?? inhaltStandard(p)));
  // Inhalt + Sprache = Schreibteil; Sprache zu gleichen Teilen in Wortschatz, Grammatik, Rechtschreibung/Zeichensetzung
  const [inhalt, sprache] = schreiben === null ? [null, null] : verteilen(schreiben, [inhaltProzent, 100 - inhaltProzent]);
  const [wortschatz, grammatik, rechtschreibung] = sprache === null ? [null, null, null] : verteilen(sprache, [1, 1, 1]);
  return {
    prozent,
    rest,
    schreiben,
    gesamt: schreiben === null ? null : rest + schreiben,
    anteilIst: schreiben === null ? null : (schreiben / (rest + schreiben)) * 100,
    inhalt,
    sprache,
    wortschatz,
    grammatik,
    rechtschreibung,
    inhaltProzent,
    spracheProzent: 100 - inhaltProzent,
    inhaltAbweichend: zahl(e.inhalt) !== null && zahl(e.inhalt) !== inhaltStandard(p),
  };
}

// ---------- Punkte → Note ----------
/** Notenschlüssel der Planung: Vorlage aus den Einstellungen (Standard: Schulschlüssel), Tendenzen nur Sek I. */
export function schluesselVon(z, p) {
  // Eigener Schlüssel (z. B. einer Korrektur) geht vor der Vorlage
  if (p.schluesselEigen) return { schluessel: p.schluesselEigen.schluessel, tendenzen: !p.sekII && !!p.tendenzen, rundung: p.schluesselEigen.rundung };
  const v = korr.vorlageVon(z, p.sekII);
  return { schluessel: v.schluessel, tendenzen: !p.sekII && !!p.tendenzen, rundung: v.rundung };
}

/** Alle Noten, die der Schlüssel kennt – von der besten abwärts (Sek I mit oder ohne Tendenzen, Sek II 15 … 0). */
function notenReihe(k, sekII) {
  const schl = [...k.schluessel].sort((a, b) => b.ab - a.ab);
  const reihe = [];
  for (const [i, s] of schl.entries()) {
    const note = sekII ? Number(s.note) : String(s.note);
    if (sekII) reihe.push({ note, abProzent: s.ab });
    else if (/[+−-]$/.test(note) || schl.some((x) => /[+−-]$/.test(String(x.note)))) {
      // Schulschlüssel: jede Stufe einzeln; ohne Tendenzen nur die ganzen Noten (Grenze = unterste Stufe der Note)
      const ganzeNote = note.replace(/[+−-]$/, "");
      if (k.tendenzen) reihe.push({ note, abProzent: s.ab });
      else {
        const letzte = reihe[reihe.length - 1];
        if (letzte && letzte.note === ganzeNote) letzte.abProzent = s.ab;
        else reihe.push({ note: ganzeNote, abProzent: s.ab });
      }
    } else if (k.tendenzen && note !== "6") {
      const oben = i > 0 ? schl[i - 1].ab : 100;
      const d = (oben - s.ab) / 3;
      reihe.push({ note: note + "+", abProzent: s.ab + 2 * d }, { note, abProzent: s.ab + d }, { note: note + "−", abProzent: s.ab });
    } else reihe.push({ note, abProzent: s.ab });
  }
  return reihe;
}

/**
 * Notenschlüssel als Tabelle: [{ note, abProzent, abPunkte, bisPunkte }] von der besten Note abwärts.
 * Die Punktgrenzen werden NICHT eigens berechnet, sondern aus der zentralen Notenberechnung (korr.noteAusPunkten)
 * abgelesen: Für jede ganze Punktzahl 0 … Gesamt wird die Note bestimmt. So passen Tabelle und Note immer exakt.
 */
export function schluesselTabelle(z, p) {
  const gesamt = zahl(p.gesamt) === null ? null : ganz(zahl(p.gesamt));
  const k = schluesselVon(z, p);
  const zeilen = notenReihe(k, p.sekII).map((r) => ({ ...r, abPunkte: null, bisPunkte: null }));
  if (gesamt === null || gesamt <= 0) return zeilen;
  const index = new Map(zeilen.map((r, i) => [String(r.note), i]));
  for (let punkte = 0; punkte <= gesamt; punkte++) {
    const i = index.get(String(korr.noteAusPunkten(k, p.sekII, punkte, gesamt)));
    if (i === undefined) continue;
    if (zeilen[i].abPunkte === null) zeilen[i].abPunkte = punkte;
    zeilen[i].bisPunkte = punkte;
  }
  return zeilen;
}

/** Erreichte Punkte → { prozent, note } (dieselbe Funktion wie in der Korrektur). */
export function noteFuerPunkte(z, p, punkte) {
  const gesamt = zahl(p.gesamt);
  const w = zahl(punkte) === null ? null : ganz(zahl(punkte));
  if (!gesamt || w === null || w < 0 || w > gesamt) return null;
  return { prozent: (w / gesamt) * 100, note: korr.noteAusPunkten(schluesselVon(z, p), p.sekII, w, gesamt) };
}

/** Aufgaben der Planung als Korrektur-Aufgaben ({ id, name, max }) – nur Aufgaben mit Punkten. */
export function alsKorrekturAufgaben(p, neueId) {
  return (p.aufgaben || []).filter((a) => (zahl(a.punkte) || 0) > 0).map((a, i) => ({ id: neueId(), name: (a.name || "").trim() || String(i + 1), max: ganz(zahl(a.punkte)) }));
}

// ---------- Bepunktungstabelle für Word (Auftrag 16, Teil F) ----------
export const WORD_NOTEN = ["1+", "1", "1−", "2+", "2", "2−", "3+", "3", "3−", "4+", "4", "4−", "5+", "5", "5−", "6"];
const kommaZahl = (x) => String(x).replace(".", ",");
/**
 * Die drei Zeilen der Word-Tabelle aus der Notenschlüssel-Tabelle (16 Stufen, Tendenzen immer an):
 * noten ("1+" … "6", in Word mit Bindestrich), punkte (15 … 0), bereiche ("100 - 95" … "19 - 0").
 */
export function wordZeilen(z, p) {
  const t = schluesselTabelle(z, { ...p, tendenzen: true });
  const bereiche = t.length === 16 ? t.map((r) => (r.abPunkte === null ? "–" : `${kommaZahl(r.bisPunkte)} - ${kommaZahl(r.abPunkte)}`)) : Array(16).fill("–");
  return { noten: WORD_NOTEN.map((n) => n.replace("−", "-")), punkte: WORD_NOTEN.map((_, i) => String(15 - i)), bereiche };
}
