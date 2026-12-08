// ===================================================================
// Teacher Workspace – übernommene Daten (Auftrag 11).
//
// Die Noten-App liest Teacher Workspace NIE direkt. Die einzige Verbindung ist das Austauschformat
// „tw-noten-austausch“ Version 1 (Datei oder Zwischenablage). Diese Datei enthält:
//   1. die EINE Einlese-Stelle: pruefen(text) → vorschau(…) → anwenden(…)
//      Sie bekommt nur den Text. Woher er kommt (Datei, Zwischenablage, später Schulserver), ist egal.
//   2. Lese-Hilfen für die zentrale Stundenabfrage (unterricht.js) und den Kalender.
//
// Gespeichert wird alles getrennt von den eigenen Daten in z.tw (Herkunft + Teacher-Workspace-ID):
//
//   z.tw = {
//     kurse:  { <TW-Kurs-id>: { name, fach, stufe, farbe, aktiv, ziel: <Kurs-id> | null, aus: true|false } }
//             ziel = verknüpfter Kurs der Noten-App; aus = „nicht übernehmen“; beides leer = noch nicht zugeordnet
//     jahre:  { <Schuljahr-id der Noten-App>: {
//               schuljahr: { id, name },                    (nur zur Information)
//               raster: true | false,                       Stundenraster kam aus Teacher Workspace
//               freieZeitenAktiv: true | false,             ab der ersten Übernahme ersetzen sie die eigenen
//               stundenplaene:   { <id>: { id, gueltigAb, eintraege[{ wochentag, stunde, kursId, raum }] } },
//               freieZeiten:     { <id>: { id, art, name, von, bis } },
//               termine:         { <id>: { id, titel, art, datum, ende, ganztaegig, von, bis, kursId, sperrt } },
//               ausfaelle:       { <id>: { id, kursId, datum, stunden[], grund } },
//               klassenarbeiten: { <id>: { id, kursId, titel, datum, stunden[] } } } }
//     raeume: { "<Plan-id>|<Tag>-<Stunde>": <Raum-id> }   eigene Räume je Feld eines übernommenen Plans
//     letzteUebernahme: { zeit, erstellt } | null          zeit = Übernahme, erstellt = Zeitstempel der Datei
//     aufgaben: { korrekturen: true, wiedervorlagen: true, letzteUebergabe: null | ISO, stand: { <id>: Aufgabe } }
//   }
// Schüler, Noten, Bewertungen, Beobachtungen, Sitzpläne und Korrekturen werden hier nie verändert.
// ===================================================================
import * as m from "./modell.js";

export const FORMAT = "tw-noten-austausch";
export const VERSION = 1;
export const RICHTUNG_EIN = "teacher-workspace->noten-app";
export const RICHTUNG_AUS = "noten-app->teacher-workspace";
export const MAX_ZEICHEN = 5_000_000;

export function leererBereich() {
  return { kurse: {}, jahre: {}, raeume: {}, letzteUebernahme: null, aufgaben: { korrekturen: true, wiedervorlagen: true, letzteUebergabe: null, stand: {} } };
}
const LEER = Object.freeze(leererBereich());
export const bereich = (z) => (z && z.tw) || LEER;
export const jahr = (z, sjId) => (bereich(z).jahre || {})[sjId] || null;
const werte = (o) => Object.values(o || {});

// ===================================================================
// 1. Lese-Hilfen (für Stundenabfrage, Kalender, Startseite)
// ===================================================================

/** Noten-App-Kurs, der mit einem Teacher-Workspace-Kurs verknüpft ist (oder null). */
export function kursVonTw(z, twId) {
  const k = twId && bereich(z).kurse[twId];
  return k && k.ziel && !k.aus && m.kurs(z, k.ziel) ? k.ziel : null;
}

/** Teacher-Workspace-Kurs-ID eines Noten-App-Kurses (oder null). */
export function twVonKurs(z, kursId) {
  for (const [id, k] of Object.entries(bereich(z).kurse)) if (k.ziel === kursId && !k.aus) return id;
  return null;
}

/** Gelten die Ferien/freien Tage aus Teacher Workspace (statt der eigenen)? */
export const freieZeitenAktiv = (z, sj) => !!(sj && jahr(z, sj.id) && jahr(z, sj.id).freieZeitenAktiv);

/**
 * Ist der Tag Ferien oder ein freier Tag? → { art: "ferien" | "frei", name, tw } oder null.
 * Sind Daten aus Teacher Workspace übernommen, gelten nur diese; sonst die eigenen des Schuljahres.
 */
export function freiAm(z, sj, iso) {
  if (!sj) return null;
  if (freieZeitenAktiv(z, sj)) {
    const f = werte(jahr(z, sj.id).freieZeiten).find((x) => x.von <= iso && iso <= (x.bis || x.von));
    return f ? { art: f.art === "ferien" ? "ferien" : "frei", name: f.name || artName(f.art), tw: true, eintrag: f } : null;
  }
  const ferien = (sj.ferien || []).find((f) => f.von <= iso && iso <= f.bis);
  if (ferien) return { art: "ferien", name: ferien.name, tw: false };
  const frei = (sj.freieTage || []).find((f) => f.datum === iso);
  return frei ? { art: "frei", name: frei.name, tw: false } : null;
}

export const ART_NAMEN = { ferien: "Ferien", feiertag: "Feiertag", beweglicherTag: "Beweglicher Ferientag", sonstiges: "Unterrichtsfrei" };
export const artName = (a) => ART_NAMEN[a] || ART_NAMEN.sonstiges;

/** Alle geltenden freien Zeiten zur Anzeige: [{ art, name, von, bis, tw }] (nach Datum). */
export function freieZeitenListe(z, sj) {
  if (!sj) return [];
  if (freieZeitenAktiv(z, sj))
    return werte(jahr(z, sj.id).freieZeiten)
      .map((f) => ({ art: f.art === "ferien" ? "ferien" : "frei", artTw: f.art, name: f.name || artName(f.art), von: f.von, bis: f.bis || f.von, tw: true, id: f.id }))
      .sort((a, b) => a.von.localeCompare(b.von));
  return [...(sj.ferien || []).map((f) => ({ art: "ferien", name: f.name, von: f.von, bis: f.bis, tw: false, id: f.id })), ...(sj.freieTage || []).map((f) => ({ art: "frei", name: f.name, von: f.datum, bis: f.datum, tw: false, id: f.id }))].sort((a, b) => a.von.localeCompare(b.von));
}

/** Übernommene Stundenpläne eines Schuljahres (nach „gültig ab“). */
export const twPlaene = (z, sj) => (sj && jahr(z, sj.id) ? werte(jahr(z, sj.id).stundenplaene).sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb)) : []);

/** Ab wann gelten die übernommenen Stundenpläne? (frühestes „gültig ab“ oder null) */
export function twPlaeneAb(z, sj) {
  const p = twPlaene(z, sj);
  return p.length ? p[0].gueltigAb : null;
}

const norm = (s) => String(s || "").replace(/[\s\-‐-–]+/g, "").toLocaleLowerCase("de"); // „C108“ = „C 108“ = „c-108“
/** Raum der Noten-App mit gleichem Namen (oder null). */
export function raumNachName(z, name) {
  if (!name) return null;
  const r = (z.raeume || []).find((x) => !x.geloescht && norm(x.name) === norm(name));
  return r ? r.id : null;
}

export const raumSchluessel = (planId, tag, nr) => `${planId}|${tag}-${nr}`;

/**
 * Übernommenen Plan in die Form der eigenen Pläne bringen:
 * { id, gueltigAb, tw: true, felder: { "<Tag>-<Stunde>": { kurs, raum, raumText, raumEigen, twKurs } } }
 * Raum: eigener Raum des Feldes → Raum der Noten-App mit gleichem Namen → (Name nur als Text).
 */
export function planUmwandeln(z, plan) {
  const felder = {};
  const eigene = bereich(z).raeume || {};
  for (const e of plan.eintraege || []) {
    const eigen = eigene[raumSchluessel(plan.id, e.wochentag, e.stunde)] || null;
    felder[`${e.wochentag}-${e.stunde}`] = {
      kurs: kursVonTw(z, e.kursId),
      twKurs: e.kursId,
      raum: eigen || raumNachName(z, e.raum),
      raumText: e.raum || "",
      raumEigen: !!eigen,
    };
  }
  return { id: plan.id, gueltigAb: plan.gueltigAb, tw: true, felder };
}

/** Übernommener Plan, der an einem Datum gilt (umgewandelt) – oder null (dann gelten die eigenen Pläne). */
export function twPlanAm(z, sj, iso) {
  let gefunden = null;
  for (const p of twPlaene(z, sj)) if (p.gueltigAb <= iso) gefunden = p;
  return gefunden ? planUmwandeln(z, gefunden) : null;
}

/** Ausfall aus Teacher Workspace für eine Stunde (Kurs der Noten-App, Datum, Stundennummer) oder null. */
/**
 * Fällt diese Stunde laut Teacher Workspace aus? → { grund, id, quelle: "ausfall" | "termin" } oder null.
 * Quellen (Nachtrag „Ausfälle übernehmen“):
 *   1. Einträge in `ausfaelle` (genau die genannten Stunden des Kurses; ohne Stunden = alle des Tages)
 *   2. Termine mit `sperrt: true`: ganztägig = alle Stunden (mehrtägig: jeder Tag zwischen datum und ende),
 *      mit Uhrzeit = Stunden, deren Zeit sich mit von–bis überschneidet, mit `stunden` = genau diese;
 *      `kursId` = nur dieser Kurs, ohne = alle Kurse. Grund = Termintitel.
 * Wird immer aus der zuletzt übernommenen Datei berechnet (keine Kopie) – Verschieben/Löschen zieht so von selbst nach.
 * Ob die Stunde dann wirklich als ausgefallen gilt (Einträge, „Doch stattgefunden“), entscheidet bewertung/unterricht.
 */
export function ausfallAm(z, kursId, iso, nr) {
  const sj = m.schuljahrAm(z, iso);
  const j = sj && jahr(z, sj.id);
  if (!j) return null;
  const a = werte(j.ausfaelle).find((x) => x.datum === iso && kursVonTw(z, x.kursId) === kursId && (!(x.stunden || []).length || x.stunden.includes(nr)));
  if (a) return { grund: a.grund || "", id: a.id, quelle: "ausfall" };
  const zeit = (sj.stundenraster || []).find((s) => s.nr === nr);
  const t = werte(j.termine).find((x) => {
    if (!x.sperrt || !(x.datum <= iso && iso <= (x.ende || x.datum))) return false;
    if (x.kursId && kursVonTw(z, x.kursId) !== kursId) return false;
    if ((x.stunden || []).length) return x.stunden.includes(nr);
    if (x.ganztaegig || !x.von || !x.bis) return true;
    // Uhrzeit: nur am ersten/letzten Tag eingeschränkt, dazwischen ganztägig
    const von = iso === x.datum ? x.von : "00:00";
    const bis = iso === (x.ende || x.datum) ? x.bis : "23:59";
    return !!zeit && zeit.von < bis && von < zeit.bis;
  });
  return t ? { grund: t.titel || "", id: t.id, quelle: "termin" } : null;
}

/** Ausfall für einen Unterrichtseintrag (kurs, datum, stunden[]) – gilt, wenn eine seiner Stunden ausfällt. */
export function ausfallFuerEintrag(z, e) {
  if (!e) return null;
  for (const nr of e.stunden || []) {
    const a = ausfallAm(z, e.kurs, e.datum, nr);
    if (a) return a;
  }
  return null;
}

/** Alle Einträge einer Art im Schuljahr (z. B. "termine"). */
export const eintraege = (z, sj, art) => (sj && jahr(z, sj.id) ? werte(jahr(z, sj.id)[art]) : []);

/** Klassenarbeiten an einem Tag (optional nur eines Kurses der Noten-App). */
export function klassenarbeitenAm(z, iso, kursId = null) {
  const sj = m.schuljahrAm(z, iso);
  return eintraege(z, sj, "klassenarbeiten").filter((k) => k.datum === iso && (!kursId || kursVonTw(z, k.kursId) === kursId));
}

/** Schriftliche Leistung der Noten-App zu einer Klassenarbeit (gleicher Kurs, gleiches Datum) oder null. */
export function leistungZuKlassenarbeit(z, ka) {
  const kursId = kursVonTw(z, ka.kursId);
  if (!kursId) return null;
  return (z.leistungen || []).find((l) => l.kurs === kursId && l.bereich === "schriftlich" && l.datum === ka.datum) || null;
}

/** Tage seit der letzten Übernahme (oder null, wenn noch nie übernommen). */
export function tageSeitUebernahme(z, heute) {
  const l = bereich(z).letzteUebernahme;
  if (!l || !l.zeit) return null;
  const a = new Date(l.zeit);
  const t0 = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const t1 = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  return Math.round((t1 - t0) / 86400000);
}

// ===================================================================
// 2. Einlesen – Schritt 1: Datei prüfen
// ===================================================================
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const ZEIT = /^\d{2}:\d{2}$/;
const istDatum = (s) => typeof s === "string" && DATUM.test(s);
const text = (s, max = 200) => (typeof s === "string" ? s.trim().slice(0, max) : typeof s === "number" ? String(s) : "");
const zahlen = (l) => (Array.isArray(l) ? [...new Set(l.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 30))].sort((a, b) => a - b) : []);
const idVon = (x) => (x && (typeof x.id === "string" || typeof x.id === "number") && String(x.id).trim() ? String(x.id).trim().slice(0, 120) : null);

// Nur bekannte Felder übernehmen (unbekannte werden ignoriert – für spätere Erweiterungen).
const SAEUBERN = {
  stundenplaene: (p) =>
    istDatum(p.gueltigAb)
      ? {
          id: idVon(p),
          gueltigAb: p.gueltigAb,
          eintraege: (Array.isArray(p.eintraege) ? p.eintraege : [])
            .map((e) => ({ wochentag: Number(e && e.wochentag), stunde: Number(e && e.stunde), kursId: text(e && e.kursId, 120), raum: text(e && e.raum, 60) }))
            .filter((e) => e.wochentag >= 1 && e.wochentag <= 5 && Number.isInteger(e.stunde) && e.stunde > 0 && e.kursId)
            .sort((a, b) => a.wochentag - b.wochentag || a.stunde - b.stunde),
        }
      : null,
  freieZeiten: (f) => (istDatum(f.von) ? { id: idVon(f), art: ["ferien", "feiertag", "beweglicherTag", "sonstiges"].includes(f.art) ? f.art : "sonstiges", name: text(f.name), von: f.von, bis: istDatum(f.bis) && f.bis >= f.von ? f.bis : f.von } : null),
  termine: (t) =>
    istDatum(t.datum)
      ? {
          id: idVon(t),
          titel: text(t.titel) || "Termin",
          art: text(t.art, 40) || "sonstiges",
          datum: t.datum,
          ende: istDatum(t.ende) && t.ende >= t.datum ? t.ende : t.datum,
          ganztaegig: !!t.ganztaegig || !(ZEIT.test(t.von || "")),
          von: ZEIT.test(t.von || "") ? t.von : "",
          bis: ZEIT.test(t.bis || "") ? t.bis : "",
          kursId: t.kursId ? text(t.kursId, 120) : null,
          sperrt: !!t.sperrt,
          stunden: zahlen(t.stunden),
        }
      : null,
  ausfaelle: (a) => (istDatum(a.datum) && a.kursId ? { id: idVon(a), kursId: text(a.kursId, 120), datum: a.datum, stunden: zahlen(a.stunden), grund: text(a.grund) } : null),
  klassenarbeiten: (k) => (istDatum(k.datum) && k.kursId ? { id: idVon(k), kursId: text(k.kursId, 120), titel: text(k.titel) || "Klassenarbeit", datum: k.datum, stunden: zahlen(k.stunden) } : null),
};
export const ARTEN = ["stundenplaene", "freieZeiten", "termine", "ausfaelle", "klassenarbeiten"];
export const ARTEN_TITEL = { stundenplaene: "Stundenpläne", freieZeiten: "Ferien und freie Tage", termine: "Termine", ausfaelle: "Ausfälle", klassenarbeiten: "Klassenarbeiten" };
// typ in „geloescht“ → Art
const TYPEN = { termin: "termine", ausfall: "ausfaelle", klassenarbeit: "klassenarbeiten", stundenplan: "stundenplaene", freiezeit: "freieZeiten", freizeit: "freieZeiten", ferien: "freieZeiten", frei: "freieZeiten", kurs: "kurse" };

/**
 * Prüft den Text einer Austauschdatei. → { ok: true, datei } oder { ok: false, meldung }
 * datei ist bereinigt: nur bekannte Felder, jede Art als Liste, IDs eindeutig.
 */
export function pruefen(inhalt) {
  const fehler = (meldung) => ({ ok: false, meldung });
  if (typeof inhalt !== "string" || !inhalt.trim()) return fehler("Es wurde nichts gefunden. Bitte kopiere die Daten in Teacher Workspace noch einmal.");
  if (inhalt.length > MAX_ZEICHEN) return fehler("Diese Datei ist zu groß für eine Übernahme aus Teacher Workspace.");
  let roh;
  try {
    roh = JSON.parse(inhalt.replace(/^﻿/, ""));
  } catch {
    return fehler("Das ist keine Datei aus Teacher Workspace (der Inhalt ist beschädigt oder unvollständig).");
  }
  if (!roh || typeof roh !== "object" || roh.format !== FORMAT) return fehler("Das ist keine Austauschdatei von Teacher Workspace und Grade Garden.");
  if (typeof roh.version !== "number" || roh.version < 1) return fehler("Die Version dieser Datei ist unbekannt.");
  if (roh.version > VERSION) return fehler("Diese Datei hat ein neueres Format. Bitte aktualisiere zuerst Grade Garden.");
  if (roh.richtung === RICHTUNG_AUS) return fehler("Das ist eine Aufgaben-Datei von Grade Garden (für Teacher Workspace), keine Datei aus Teacher Workspace.");
  if (roh.richtung !== RICHTUNG_EIN) return fehler("Diese Datei ist nicht für Grade Garden bestimmt.");
  const sj = roh.schuljahr;
  if (!sj || typeof sj !== "object" || !istDatum(sj.start) || !istDatum(sj.ende)) return fehler("In der Datei fehlt das Schuljahr.");
  const erstellt = typeof roh.erstellt === "string" && !Number.isNaN(Date.parse(roh.erstellt)) ? roh.erstellt : null;
  if (!erstellt) return fehler("In der Datei fehlt der Zeitpunkt, an dem sie erstellt wurde.");

  const datei = {
    erstellt,
    schuljahr: { id: text(sj.id, 120), name: text(sj.name, 40), start: sj.start, ende: sj.ende, halbjahr2Start: istDatum(sj.halbjahr2Start) ? sj.halbjahr2Start : null },
    stundenraster: (Array.isArray(roh.stundenraster) ? roh.stundenraster : [])
      .map((s) => ({ nr: Number(s && s.stunde), von: s && s.von, bis: s && s.bis }))
      .filter((s) => Number.isInteger(s.nr) && s.nr > 0 && ZEIT.test(s.von || "") && ZEIT.test(s.bis || "") && s.von < s.bis)
      .sort((a, b) => a.nr - b.nr)
      .filter((s, i, l) => !i || l[i - 1].nr !== s.nr),
    kurse: (Array.isArray(roh.kurse) ? roh.kurse : [])
      .map((k) => (idVon(k) ? { id: idVon(k), name: text(k.name, 80) || "Kurs", fach: text(k.fach, 60), stufe: text(k.stufe, 10), farbe: /^#[0-9a-f]{6}$/i.test(k.farbe || "") ? k.farbe : "", aktiv: k.aktiv !== false } : null))
      .filter(Boolean),
    geloescht: (Array.isArray(roh.geloescht) ? roh.geloescht : [])
      .map((g) => (g && idVon(g) && TYPEN[String(g.typ || "").toLowerCase()] ? { art: TYPEN[String(g.typ).toLowerCase()], id: idVon(g) } : null))
      .filter(Boolean),
  };
  for (const art of ARTEN) {
    const gesehen = new Set();
    datei[art] = (Array.isArray(roh[art]) ? roh[art] : [])
      .map((x) => (x && typeof x === "object" && idVon(x) ? SAEUBERN[art](x) : null))
      .filter((x) => x && !gesehen.has(x.id) && gesehen.add(x.id));
  }
  return { ok: true, datei };
}

// ===================================================================
// 2. Einlesen – Schritt 2: Schuljahr und Kurse
// ===================================================================
const sjName = (s) => {
  const t = String(s || "").replace(/\s+/g, "");
  const m2 = t.match(/(\d{4})\D+(\d{2,4})/);
  return m2 ? `${m2[1]}/${m2[2].slice(-2)}` : t.toLowerCase();
};

/** Passt das Schuljahr der Datei zum aktiven Schuljahr? → Schuljahr der Noten-App oder null. */
export function passendesSchuljahr(z, datei) {
  const sj = m.aktivesSchuljahr(z);
  if (!sj || sj.archiviert) return null;
  if (datei.schuljahr.name && sjName(datei.schuljahr.name) === sjName(sj.name)) return sj;
  const tage = Math.abs(m.ausIso(datei.schuljahr.start) - m.ausIso(sj.beginn)) / 86400000;
  return tage <= 45 && datei.schuljahr.start < sj.ende ? sj : null;
}

/** Kurse der Datei, die noch nie zugeordnet wurden (oder deren Verknüpfung nicht mehr gilt). */
export function offeneKurse(z, datei) {
  const tw = bereich(z).kurse;
  return datei.kurse.filter((k) => {
    const v = tw[k.id];
    return !v || (!v.aus && !(v.ziel && m.kurs(z, v.ziel)));
  });
}

const jahrgangAus = (k) => {
  const s = String(k.stufe || "").toUpperCase();
  if (m.JAHRGAENGE.includes(s)) return s;
  const zahl = (s.match(/\d+/) || String(k.name).match(/^\s*(\d{1,2})/) || [])[0];
  if (zahl && m.JAHRGAENGE.includes(String(Number(zahl)))) return String(Number(zahl));
  const sek2 = String(k.name).toUpperCase().match(/\b(EF|Q1|Q2)\b/);
  return sek2 ? sek2[1] : null;
};

/** Vorschlag: passender Kurs der Noten-App nach Name, Fach und Stufe (oder null). */
export function vorschlag(z, sj, twKurs, schonVergeben = new Set()) {
  const jg = jahrgangAus(twKurs);
  let bester = null;
  let punkte = 0;
  for (const k of m.kurseImJahr(z, sj.id)) {
    if (schonVergeben.has(k.id)) continue;
    let p = 0;
    if (norm(k.name) === norm(twKurs.name)) p += 10;
    else if (norm(k.name) && norm(twKurs.name) && (norm(k.name).includes(norm(twKurs.name)) || norm(twKurs.name).includes(norm(k.name)))) p += 4;
    if (twKurs.fach && norm(k.fach) === norm(twKurs.fach)) p += 3;
    if (jg && k.jahrgang === jg) p += 2;
    if (p > punkte) (punkte = p), (bester = k);
  }
  // Fach und Stufe allein reichen nur, wenn es genau einen solchen Kurs gibt
  if (bester && punkte < 5) {
    const gleich = m.kurseImJahr(z, sj.id).filter((k) => twKurs.fach && norm(k.fach) === norm(twKurs.fach) && jg && k.jahrgang === jg);
    if (gleich.length !== 1) return null;
  }
  return punkte >= 5 ? bester.id : null;
}

/** Token der Noten-App zu einem Farbcode (#RRGGBB): gleicher Wert = gleicher Token, sonst der ähnlichste. */
export function aehnlichsteFarbe(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return null;
  const wert = hex.toLowerCase();
  const gleich = Object.entries(m.KURSFARBEN_WERTE).find(([, w]) => w === wert);
  if (gleich) return gleich[0];
  const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [r, g, b] = rgb(wert);
  let beste = null;
  let abstand = Infinity;
  for (const [token, w] of Object.entries(m.KURSFARBEN_WERTE)) {
    const [r2, g2, b2] = rgb(w);
    const d = (r - r2) ** 2 * 0.3 + (g - g2) ** 2 * 0.59 + (b - b2) ** 2 * 0.11 + farbtonAbstand([r, g, b], [r2, g2, b2]) * 900;
    if (d < abstand) (abstand = d), (beste = token);
  }
  return beste;
}
function farbton([r, g, b]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return null;
  let h = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
  return ((h * 60) + 360) % 360;
}
function farbtonAbstand(a, b) {
  const x = farbton(a);
  const y = farbton(b);
  if (x === null || y === null) return 30;
  const d = Math.abs(x - y);
  return Math.min(d, 360 - d);
}

/** Weicht Name oder Farbe eines verknüpften Kurses ab? → { name, farbe } (jeweils neuer Wert oder null) */
export function abweichung(z, twId) {
  const v = bereich(z).kurse[twId];
  const k = v && kursVonTw(z, twId) ? m.kurs(z, v.ziel) : null;
  if (!k) return { name: null, farbe: null };
  const farbe = aehnlichsteFarbe(v.farbe);
  return { name: v.name && v.name !== k.name ? v.name : null, farbe: farbe && farbe !== k.farbe ? farbe : null };
}

// ===================================================================
// 2. Einlesen – Schritt 3: Vorschau (ändert nichts)
// ===================================================================
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- Doppelungen erkennen (Auftrag 16, Teil G) ----------
// Gleicher Inhalt = derselbe Eintrag, auch mit anderer ID:
//   freie Zeiten: gleiche Art und gleiches Von-/Bis-Datum · Termine: gleicher Titel (ohne Groß-/Kleinschreibung
//   und Leerzeichen am Rand) und gleiches Datum. Andere Arten vergleichen nur die ID.
const titelNorm = (t) => String(t || "").trim().toLowerCase().replace(/\s+/g, " ");
export function inhaltsSchluessel(art, x) {
  if (!x) return null;
  if (art === "freieZeiten") return `f|${x.art}|${x.von}|${x.bis || x.von}`;
  if (art === "termine") return `t|${titelNorm(x.titel)}|${x.datum}`;
  return null;
}
/** Zählt ein Termin als Noteneintragung? (Art „noteneintragung“ oder Titel mit Noteneintragung/Notenschluss/Noten eintragen) */
export const istNoteneintragung = (t) => !!t && (t.art === "noteneintragung" || /noteneintragung|notenschluss|noten eintragen/i.test(String(t.titel || "")));

/**
 * Datei-Einträge einer Art gegen den vorhandenen Stand abgleichen:
 * → [{ x, altId }] – altId = vorhandener Eintrag (gleiche ID oder gleicher Inhalt), null = wirklich neu.
 * Doppelte Einträge innerhalb der Datei werden nur einmal übernommen (doppelt: true).
 */
export function abgleichen(art, alt, liste) {
  const nachInhalt = new Map();
  for (const a of werte(alt)) {
    const k = inhaltsSchluessel(art, a);
    if (k && !nachInhalt.has(k)) nachInhalt.set(k, a.id);
  }
  const ids = new Set(liste.map((x) => x.id));
  const gesehen = new Set();
  return liste.map((x) => {
    const k = inhaltsSchluessel(art, x);
    const doppelt = !!k && gesehen.has(k);
    if (k) gesehen.add(k);
    if (alt[x.id]) return { x, altId: x.id, doppelt };
    // anderer Eintrag mit gleichem Inhalt, dessen ID nicht selbst in der Datei steht → derselbe Eintrag
    const kandidat = k ? nachInhalt.get(k) : null;
    return { x, altId: kandidat && !ids.has(kandidat) ? kandidat : null, doppelt };
  });
}

/** Doppelungen im vorhandenen Stand (zum Aufräumen): [{ art, jahrId, behalten, entfernen: [ids], eintrag }] */
export function doppelteFinden(z) {
  const ergebnis = [];
  const jahre = (z.tw && z.tw.jahre) || {};
  const sjVon = (id) => (z.schuljahre || []).find((s) => s.id === id);
  // Termine über alle Schuljahre: derselbe Termin gehört in das Schuljahr, in dessen Zeitraum er liegt
  for (const art of ["freieZeiten", "termine"]) {
    const gruppen = new Map();
    for (const [jahrId, j] of Object.entries(jahre))
      for (const x of werte(j[art])) {
        const k = inhaltsSchluessel(art, x);
        if (!k) continue;
        if (!gruppen.has(k)) gruppen.set(k, []);
        gruppen.get(k).push({ jahrId, x });
      }
    for (const liste of gruppen.values()) {
      if (liste.length < 2) continue;
      const datum = art === "termine" ? liste[0].x.datum : liste[0].x.von;
      const passend = liste.find((e) => {
        const sj = sjVon(e.jahrId);
        return sj && sj.beginn <= datum && datum <= sj.ende;
      });
      const behalten = passend || liste[0];
      ergebnis.push({ art, behalten: { jahrId: behalten.jahrId, id: behalten.x.id }, entfernen: liste.filter((e) => e !== behalten).map((e) => ({ jahrId: e.jahrId, id: e.x.id })), eintrag: behalten.x });
    }
  }
  // Eigene Ferien/freie Tage, die es auch aus Teacher Workspace gibt (dort zählt der Eintrag mit der TW-ID)
  for (const sj of z.schuljahre || []) {
    const j = jahre[sj.id];
    if (!j || !j.freieZeitenAktiv) continue;
    const twZeiten = werte(j.freieZeiten);
    for (const f of sj.ferien || []) {
      const tw = twZeiten.find((t) => t.art === "ferien" && t.von === f.von && (t.bis || t.von) === f.bis);
      if (tw) ergebnis.push({ art: "eigeneFerien", behalten: { jahrId: sj.id, id: tw.id }, entfernen: [{ jahrId: sj.id, id: f.id, eigen: "ferien" }], eintrag: tw });
    }
    for (const f of sj.freieTage || []) {
      const tw = twZeiten.find((t) => t.von === f.datum && (t.bis || t.von) === f.datum);
      if (tw) ergebnis.push({ art: "eigeneFerien", behalten: { jahrId: sj.id, id: tw.id }, entfernen: [{ jahrId: sj.id, id: f.id, eigen: "freieTage" }], eintrag: tw });
    }
  }
  return ergebnis;
}

/** Doppelungen entfernen (auf der Kopie d, innerhalb von tresor.aendern). Gibt die Anzahl entfernter Einträge zurück. */
export function doppelteEntfernen(d, funde) {
  let n = 0;
  for (const f of funde)
    for (const e of f.entfernen) {
      if (e.eigen) {
        const sj = d.schuljahre.find((s) => s.id === e.jahrId);
        if (!sj) continue;
        const vorher = (sj[e.eigen] || []).length;
        sj[e.eigen] = (sj[e.eigen] || []).filter((x) => x.id !== e.id);
        n += vorher - sj[e.eigen].length;
        continue;
      }
      const j = d.tw && d.tw.jahre[e.jahrId];
      const art = f.art;
      if (j && j[art] && j[art][e.id]) {
        delete j[art][e.id];
        n += 1;
      }
    }
  return n;
}

/**
 * Was würde sich ändern? → {
 *   schuljahr, aelter, raster: { alt, neu, aenderungen[] },
 *   arten: { <Art>: { neu[], geaendert[], geloescht[], unveraendert } },
 *   eigeneFerienErsetzt, eigenePlaeneAb, kurse: { neu, bekannt },
 *   klassenarbeitenOhneLeistung[], geloeschteMitLeistung[], summe: { neu, geaendert, geloescht, unveraendert } }
 * zuordnung (aus „Kurse zuordnen“) wird für die Vorschau der Klassenarbeiten schon berücksichtigt.
 */
export function vorschau(z, sjAlt, datei, zuordnung = {}) {
  const sj = z.schuljahre.find((s) => s.id === sjAlt.id) || sjAlt;
  const j = jahr(z, sj.id) || {};
  const l = bereich(z).letzteUebernahme;
  const ergebnis = {
    schuljahr: sj,
    aelter: !!(l && l.erstellt && Date.parse(datei.erstellt) < Date.parse(l.erstellt)),
    arten: {},
    summe: { neu: 0, geaendert: 0, geloescht: 0, unveraendert: 0 },
  };
  // Stundenraster
  const rasterNeu = datei.stundenraster;
  const rasterAlt = sj.stundenraster || [];
  const aenderungen = [];
  if (rasterNeu.length) {
    for (const s of rasterNeu) {
      const a = rasterAlt.find((x) => x.nr === s.nr);
      if (!a) aenderungen.push({ art: "neu", text: `${s.nr}. Stunde ${s.von}–${s.bis}` });
      else if (a.von !== s.von || a.bis !== s.bis) aenderungen.push({ art: "geaendert", text: `${s.nr}. Stunde: ${a.von}–${a.bis} → ${s.von}–${s.bis}` });
    }
    for (const a of rasterAlt) if (!rasterNeu.some((s) => s.nr === a.nr)) aenderungen.push({ art: "geloescht", text: `${a.nr}. Stunde ${a.von}–${a.bis} entfällt` });
  }
  ergebnis.raster = { neu: rasterNeu, aenderungen, unveraendert: rasterNeu.length && !aenderungen.length };

  for (const art of ARTEN) {
    const alt = j[art] || {};
    const r = { neu: [], geaendert: [], geloescht: [], unveraendert: 0 };
    const inDatei = new Set(datei[art].map((x) => x.id));
    for (const { x, altId, doppelt } of abgleichen(art, alt, datei[art])) {
      if (doppelt) continue; // doppelt in der Datei: nur einmal
      if (!altId) r.neu.push(x);
      else if (!gleich({ ...alt[altId], id: x.id }, x)) r.geaendert.push(x);
      else r.unveraendert += 1;
    }
    for (const g of datei.geloescht) if (g.art === art && alt[g.id] && !inDatei.has(g.id)) r.geloescht.push(alt[g.id]);
    ergebnis.arten[art] = r;
    ergebnis.summe.neu += r.neu.length;
    ergebnis.summe.geaendert += r.geaendert.length;
    ergebnis.summe.geloescht += r.geloescht.length;
    ergebnis.summe.unveraendert += r.unveraendert;
  }
  for (const a of aenderungen) ergebnis.summe[a.art === "neu" ? "neu" : a.art === "geloescht" ? "geloescht" : "geaendert"] += 1;
  if (ergebnis.raster.unveraendert) ergebnis.summe.unveraendert += 1;

  // Eigene Daten, die ab jetzt nicht mehr gelten (bleiben aber gespeichert)
  const ersteFreieZeiten = !j.freieZeitenAktiv && datei.freieZeiten.length;
  ergebnis.eigeneFerienErsetzt = ersteFreieZeiten ? (sj.ferien || []).length + (sj.freieTage || []).length : 0;
  const abNeu = [...datei.stundenplaene].sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb))[0];
  ergebnis.eigenePlaeneAb = abNeu ? abNeu.gueltigAb : null;

  // Klassenarbeiten ohne schriftliche Leistung (Angebot „Als schriftliche Leistung anlegen?“)
  const zielVon = (twId) => {
    const zu = zuordnung[twId];
    if (zu) return zu.aktion === "verknuepfen" ? zu.kurs : zu.aktion === "neu" ? "neu" : null;
    return kursVonTw(z, twId);
  };
  ergebnis.klassenarbeitenOhneLeistung = datei.klassenarbeiten.filter((ka) => {
    const ziel = zielVon(ka.kursId);
    if (!ziel) return false;
    if (ziel === "neu") return true;
    return !(z.leistungen || []).some((l2) => l2.kurs === ziel && l2.bereich === "schriftlich" && l2.datum === ka.datum);
  });
  ergebnis.geloeschteMitLeistung = ergebnis.arten.klassenarbeiten.geloescht.map((ka) => leistungZuKlassenarbeit(z, ka)).filter((l2) => l2 && Object.keys(l2.eintraege || {}).length);
  ergebnis.kurse = { neu: offeneKurse(z, datei).length, gesamt: datei.kurse.length };
  ergebnis.nichtsZuTun = !ergebnis.summe.neu && !ergebnis.summe.geaendert && !ergebnis.summe.geloescht;
  return ergebnis;
}

// ===================================================================
// 2. Einlesen – Schritt 4: Übernehmen (innerhalb von tresor.aendern, auf der Kopie d)
// ===================================================================

/**
 * Übernimmt die Datei in die Kopie d.
 *   zuordnung: { <TW-Kurs-id>: { aktion: "verknuepfen", kurs } | { aktion: "neu" } | { aktion: "aus" } }
 *   anlegen:   [Klassenarbeit-ids], für die eine schriftliche Leistung angelegt werden soll
 * Schüler, Noten, Bewertungen, Beobachtungen, Sitzpläne und Korrekturen bleiben unverändert;
 * es kommen höchstens neue (leere) Kurse und neue (leere) schriftliche Leistungen dazu.
 */
export function anwenden(d, sjId, datei, { zuordnung = {}, anlegen = [], jetztIso, neueId = m.neueId, standardNoten = null } = {}) {
  if (!d.tw) d.tw = leererBereich();
  const tw = d.tw;
  const sj = d.schuljahre.find((s) => s.id === sjId);
  if (!sj) return;

  // Kurse: Angaben aus Teacher Workspace aktualisieren, Verknüpfungen nur nach der Zuordnung ändern
  for (const k of datei.kurse) {
    const alt = tw.kurse[k.id] || { ziel: null, aus: false };
    tw.kurse[k.id] = { name: k.name, fach: k.fach, stufe: k.stufe, farbe: k.farbe, aktiv: k.aktiv, ziel: alt.ziel, aus: alt.aus };
    const zu = zuordnung[k.id];
    if (!zu) continue;
    if (zu.aktion === "aus") Object.assign(tw.kurse[k.id], { ziel: null, aus: true });
    else if (zu.aktion === "verknuepfen" && d.kurse.some((x) => x.id === zu.kurs && x.schuljahr === sjId)) {
      // Ein Noten-App-Kurs gehört zu höchstens einem Teacher-Workspace-Kurs
      for (const v of Object.values(tw.kurse)) if (v.ziel === zu.kurs) v.ziel = null;
      Object.assign(tw.kurse[k.id], { ziel: zu.kurs, aus: false });
    } else if (zu.aktion === "neu") {
      const jg = jahrgangAus(k) || "5";
      const neu = { id: neueId(), schuljahr: sjId, name: k.name, fach: k.fach, jahrgang: jg, kursart: m.stufe(jg) === "Sek II" ? "Grundkurs" : "Hauptfach", farbe: aehnlichsteFarbe(k.farbe) || m.STANDARD_FARBE, notiz: "", standardRaum: null, vorgaenger: null };
      if (standardNoten) neu.noten = standardNoten(neu);
      d.kurse.push(neu);
      Object.assign(tw.kurse[k.id], { ziel: neu.id, aus: false });
    }
  }
  for (const g of datei.geloescht) if (g.art === "kurse" && tw.kurse[g.id] && !datei.kurse.some((k) => k.id === g.id)) tw.kurse[g.id].entfernt = true;

  // Daten des Schuljahres: gleiche ID = aktualisieren, neue ID = anlegen, ID in „geloescht“ = entfernen
  const j = (tw.jahre[sjId] = { schuljahr: null, raster: false, freieZeitenAktiv: false, ...(tw.jahre[sjId] || {}) });
  j.schuljahr = { id: datei.schuljahr.id, name: datei.schuljahr.name };
  for (const art of ARTEN) {
    const liste = { ...(j[art] || {}) };
    for (const { x, altId, doppelt } of abgleichen(art, liste, datei[art])) {
      if (doppelt) continue;
      if (altId && altId !== x.id) delete liste[altId]; // gleicher Inhalt, andere ID → mit der neuen ID verknüpfen
      liste[x.id] = x;
    }
    const inDatei = new Set(datei[art].map((x) => x.id));
    for (const g of datei.geloescht) if (g.art === art && !inDatei.has(g.id)) delete liste[g.id];
    j[art] = liste;
  }
  if (datei.freieZeiten.length) j.freieZeitenAktiv = true;

  // Eigene Noteneintragung (Teil H) am selben Datum wie eine aus Teacher Workspace: der TW-Termin gilt, der eigene wird verknüpft
  for (const e of d.eigeneTermine || []) {
    const tw = werte(j.termine).find((t) => istNoteneintragung(t) && t.datum === e.datum);
    if (tw) e.twId = tw.id;
  }

  // Stundenraster ersetzt das des Schuljahres (nur, wenn die Datei eines enthält)
  if (datei.stundenraster.length) {
    sj.stundenraster = datei.stundenraster.map((s) => ({ nr: s.nr, von: s.von, bis: s.bis }));
    j.raster = true;
  }

  // Eigene Räume für Felder, die es nicht mehr gibt, aufräumen
  const felderDa = new Set();
  for (const p of Object.values(j.stundenplaene)) for (const e of p.eintraege) felderDa.add(raumSchluessel(p.id, e.wochentag, e.stunde));
  const planIds = new Set(Object.values(tw.jahre).flatMap((x) => Object.keys(x.stundenplaene || {})));
  for (const s of Object.keys(tw.raeume)) {
    const planId = s.split("|")[0];
    if ((Object.keys(j.stundenplaene).includes(planId) && !felderDa.has(s)) || !planIds.has(planId)) delete tw.raeume[s];
  }

  // Schriftliche Leistungen für ausgewählte Klassenarbeiten (nur neu, bestehende bleiben unverändert)
  const gewuenscht = new Set(anlegen);
  for (const ka of datei.klassenarbeiten) {
    if (!gewuenscht.has(ka.id)) continue;
    const kursId = kursVonTw(d, ka.kursId);
    if (!kursId) continue;
    if ((d.leistungen || []).some((l) => l.kurs === kursId && l.bereich === "schriftlich" && l.datum === ka.datum)) continue;
    d.leistungen.push({ id: neueId(), kurs: kursId, bereich: "schriftlich", titel: ka.titel, datum: ka.datum, gewicht: 1, eintraege: {} });
  }

  tw.letzteUebernahme = { zeit: jetztIso, erstellt: datei.erstellt };
}

/** Raum eines Feldes in einem übernommenen Plan selbst setzen (null = wieder wie in Teacher Workspace). */
export function eigenerRaumSetzen(d, planId, tag, nr, raumId) {
  if (!d.tw) d.tw = leererBereich();
  const s = raumSchluessel(planId, tag, nr);
  if (raumId) d.tw.raeume[s] = raumId;
  else delete d.tw.raeume[s];
}

/** Verknüpfung eines Teacher-Workspace-Kurses ändern (Einstellungen). ziel: Kurs-id | null; aus: true = nicht übernehmen */
export function verknuepfungSetzen(d, twId, ziel, aus = false) {
  if (!d.tw || !d.tw.kurse[twId]) return;
  if (ziel) for (const v of Object.values(d.tw.kurse)) if (v.ziel === ziel) v.ziel = null;
  Object.assign(d.tw.kurse[twId], { ziel: ziel || null, aus: !!aus && !ziel });
}

/** Kurs gelöscht: Verknüpfung lösen (wird beim Kurs-Löschen aufgerufen). */
export function kursEntfernt(d, kursId) {
  if (!d.tw) return;
  for (const v of Object.values(d.tw.kurse || {})) if (v.ziel === kursId) v.ziel = null;
}
