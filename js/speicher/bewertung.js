// ===================================================================
// Unterrichtsstunden und ihre Einträge (Schnellbewertung, Fehlzeiten, Material, Ausfall).
//
// Eine Unterrichtsstunde = Kurs + Datum + Stunde(n). Welche Stunden es gibt, kommt AUSSCHLIESSLICH
// aus der zentralen Stundenabfrage stundenAm() (Doppelstunden = ein Block = eine Unterrichtsstunde).
// Dazu kommen „zusätzliche“ Stunden, die nicht im Stundenplan stehen.
//
// Gespeichert wird nur über tresor.unterrichtAendern() – einmal pro Tipp.
// Leer = nicht bewertet (nie schlecht). Leistung, Anwesenheit und Material sind getrennt.
// ===================================================================
import * as m from "./modell.js";
import { stundenAm, bloecke, stundenKennung, istAusgefallen, twAusfallGilt } from "./unterricht.js";
import * as tw from "./tw.js";

// Fünf Stufen mit festem Notenwert. Gespeichert wird nur der Schlüssel ("1" … "5").
// Smileys sind reine Darstellung. Eine 6 gibt es in der mündlichen Mitarbeit nicht.
export const LEISTUNGEN = [
  ["1", "1", 1.0],
  ["2", "2", 2.0],
  ["3", "3", 3.0],
  ["4", "4", 4.0],
  ["5", "5", 5.0],
];
// Zwischenstufen aus Version 0.5.x. Sie werden NICHT still umgewandelt: Die App zeigt die Anzahl,
// die Lehrkraft entscheidet (zwischenstufen.js). Bis dahin zählen sie unverändert mit 2,5 bzw. 3,5
// und werden als Ziffer angezeigt.
export const ALTE_ZWISCHENSTUFEN = [
  ["2-3", "2–3", 2.5, { besser: "2", schlechter: "3" }],
  ["3-4", "3–4", 3.5, { besser: "3", schlechter: "4" }],
];
const ALLE_STUFEN = [...LEISTUNGEN, ...ALTE_ZWISCHENSTUFEN].sort((a, b) => a[2] - b[2]);
export const STUFEN_WERT = Object.fromEntries(ALLE_STUFEN.map(([k, , w]) => [k, w]));
export const istAlteZwischenstufe = (w) => ALTE_ZWISCHENSTUFEN.some(([k]) => k === String(w));
/** Fehlt die Person in dieser Stunde? */
export const fehlt = (p) => !!p && p.anwesenheit === "f";
/** Kam die Person in dieser Stunde zu spät? (Nachtrag 15.12.: pädagogische Notiz – keine Fehlzeit, keine Note) */
export const verspaetet = (p) => !!p && p.verspaetet === true && p.anwesenheit !== "f";
export const leistungText = (w) => (ALLE_STUFEN.find(([k]) => k === String(w)) || [null, ""])[1];

const tag = (d) => (typeof d === "string" ? d : m.isoDatum(d));
function plusTage(iso, n) {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + n);
  return m.isoDatum(d);
}
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Eintrag (gespeicherte Angaben) einer Unterrichtsstunde oder null. */
export function eintragVon(z, stunde) {
  return ((z.unterricht || {})[stunde.schuljahr] || {})[stunde.kennung] || null;
}

export const hatEintraege = (e) => !!(e && e.eintraege && Object.keys(e.eintraege).length);

// ---------- „Ohne Bewertung“ (Nachtrag 17.12.) ----------
// e.ohneBewertung = { grund: "" | GRUENDE-Schlüssel, text: "", behalten: bool }
//   behalten: beim Abschließen vorhandene Smileys behalten → diese zählen weiter; sonst zählt die Stunde nicht für die Mitarbeit.
export const GRUENDE = [["praesentationen", "Präsentationen"], ["film", "Film"], ["klassenarbeit", "Klassenarbeit/Test"], ["ausflug", "Ausflug/Exkursion"], ["vertretung", "Vertretungsaufgaben"], ["sonstiges", "Sonstiges"]];
export const grundName = (g) => (GRUENDE.find(([k]) => k === g) || [null, ""])[1];
/** Ohne Mitarbeit (keine Smileys werten)? Behaltene Smileys zählen weiter. */
export const ohneMitarbeit = (e) => !!(e && e.ohneBewertung && !e.ohneBewertung.behalten);
/** „ohne Bewertung · Film“ bzw. „ohne Bewertung“ (mit eigenem Text: „· Film – Kapitel 3“). */
export function ohneBewertungText(e) {
  const o = (e && e.ohneBewertung) || {};
  const teile = [grundName(o.grund), (o.text || "").trim()].filter(Boolean);
  return `ohne Bewertung${teile.length ? ` · ${teile.join(" – ")}` : ""}`;
}
/** Hat die Stunde schon Smileys? */
export const smileyAnzahl = (e) => Object.values((e && e.eintraege) || {}).filter((p) => p.leistung).length;
/** Stunde ohne Bewertung abschließen (innerhalb von aendern). behalten=false entfernt vorhandene Smileys (Anwesenheit bleibt). */
export function ohneBewertungSetzen(e, { grund = "", text = "", behalten = true } = {}) {
  if (!behalten) for (const p of Object.values(e.eintraege || {})) delete p.leistung;
  e.ohneBewertung = { grund: GRUENDE.some(([k]) => k === grund) ? grund : "", text: String(text || "").trim().slice(0, 80), behalten: !!behalten && smileyAnzahl(e) > 0 };
  delete e.abgeschlossen;
  return e;
}
/** „Doch bewerten“: Stunde wieder normal offen. */
export function ohneBewertungAufheben(e) {
  delete e.ohneBewertung;
  return e;
}

// ---------- Stundenstatus (Auftrag 15) – die EINE Stelle für Woche, Heute, Erinnerung und Hinweise ----------
// offen       – noch nichts eingetragen
// angefangen  – mindestens ein Eintrag (Smiley, fehlt, Material, Beobachtung), aber noch nicht alle
// eingetragen – alle Personen haben Smiley oder „fehlt“, oder „Stunde abschließen“
// ausgefallen – eigene Markierung oder Ausfall aus Teacher Workspace
/** Wie viele Personen haben in dieser Stunde einen Smiley oder „fehlt“? → { erledigt, gesamt } */
export function bewertungsStand(z, stunde, e = eintragVon(z, stunde)) {
  const ids = m.mitgliedschaften(z, stunde.kurs).map((zu) => zu.person);
  const daten = (e && e.eintraege) || {};
  const erledigt = ids.filter((pid) => daten[pid] && (daten[pid].leistung || fehlt(daten[pid]))).length;
  return { erledigt, gesamt: ids.length };
}
// ohneBewertung – „Ohne Bewertung abschließen“ (Nachtrag 17.12.): stattgefunden, erledigt, ohne Smileys
export function stundenStatus(z, stunde, e = eintragVon(z, stunde)) {
  if (istAusgefallen(e, stunde)) return "ausgefallen";
  if (e && e.ohneBewertung) return "ohneBewertung";
  if (e && e.abgeschlossen) return "eingetragen";
  const { erledigt, gesamt } = bewertungsStand(z, stunde, e);
  if (gesamt > 0 && erledigt >= gesamt) return "eingetragen";
  const beobachtet = !!(e && e.beobachtungen && Object.keys(e.beobachtungen).length);
  return hatEintraege(e) || beobachtet ? "angefangen" : "offen";
}
/** Muss die Stunde noch bewertet werden? (offen oder angefangen) */
export const nochOffen = (status) => status === "offen" || status === "angefangen";

/** Unterrichtsstunde aus einem gespeicherten Eintrag (z. B. zusätzliche Stunde). */
function ausEintrag(z, kennung, e) {
  const k = m.kurs(z, e.kurs);
  const sj = k && m.schuljahr(z, k.schuljahr);
  const raster = sj ? sj.stundenraster : [];
  const erste = raster.find((s) => s.nr === e.stunden[0]);
  const letzte = raster.find((s) => s.nr === e.stunden[e.stunden.length - 1]);
  return {
    kennung,
    kurs: e.kurs,
    datum: e.datum,
    stunden: [...e.stunden],
    von: erste ? erste.von : "",
    bis: letzte ? letzte.bis : "",
    raum: k ? k.standardRaum : null,
    zusaetzlich: !!e.zusaetzlich,
    schuljahr: k ? k.schuljahr : null,
    ausfallTwRoh: ausfallTwVon(tw.ausfallFuerEintrag(z, e)),
    ausfallTw: twAusfallGilt(e) ? ausfallTwVon(tw.ausfallFuerEintrag(z, e)) : null,
  };
}
const ausfallTwVon = (a) => (a ? { grund: a.grund || "", id: a.id, quelle: a.quelle } : null);

// Schnellzugriff: gespeicherte Einträge nach Datum (pro Datenstand einmal berechnet)
const datumsIndex = new WeakMap();
function nachDatum(z) {
  const u = z.unterricht || {};
  let index = datumsIndex.get(u);
  if (!index) {
    index = new Map();
    for (const jahr of Object.values(u))
      for (const [kennung, e] of Object.entries(jahr)) {
        if (!index.has(e.datum)) index.set(e.datum, []);
        index.get(e.datum).push([kennung, e]);
      }
    if (Object.isFrozen(u)) datumsIndex.set(u, index);
  }
  return index;
}

/** Alle Unterrichtsstunden eines Tages (laut Stundenplan + zusätzliche + gespeicherte). */
export function stundenEinesTages(z, datum) {
  const iso = tag(datum);
  const t = stundenAm(iso, z);
  const liste = bloecke(t.stunden).map((block) => {
    const k = m.kurs(z, block[0].kurs);
    return {
      kennung: stundenKennung(block[0].kurs, iso, block[0].nr),
      kurs: block[0].kurs,
      datum: iso,
      stunden: block.map((s) => s.nr),
      von: block[0].von,
      bis: block[block.length - 1].bis,
      raum: block[0].raum,
      raumText: block[0].raumText || "",
      zusaetzlich: false,
      schuljahr: k.schuljahr,
      tw: !!block[0].tw,
      // Ausfall aus Teacher Workspace: gilt für den Block, wenn eine seiner Stunden ausfällt –
      // außer „Doch stattgefunden“ oder die Stunde hat schon Einträge (ausfallTwRoh bleibt für Vorschau/Menü)
      ausfallTwRoh: (block.find((s) => s.ausfallTw) || {}).ausfallTw || null,
    };
  });
  for (const s of liste) s.ausfallTw = s.ausfallTwRoh && twAusfallGilt(eintragVon(z, s)) ? s.ausfallTwRoh : null;
  // Gespeicherte Einträge dieses Tages, die nicht (mehr) im Stundenplan stehen
  const bekannt = new Set(liste.map((s) => s.kennung));
  for (const [kennung, e] of nachDatum(z).get(iso) || []) if (!bekannt.has(kennung) && m.kurs(z, e.kurs)) liste.push(ausEintrag(z, kennung, e));
  liste.sort((a, b) => a.stunden[0] - b.stunden[0]);
  return { art: t.art, name: t.name, stunden: liste };
}

/** Eine bestimmte Unterrichtsstunde (Kurs, Datum, eine ihrer Stunden) oder null. */
export function unterrichtsstunde(z, kursId, datum, nr) {
  return stundenEinesTages(z, datum).stunden.find((s) => s.kurs === kursId && s.stunden.includes(Number(nr))) || null;
}

/** Neue zusätzliche Stunde (noch nicht gespeichert – gespeichert wird erst beim ersten Tipp). */
export function zusaetzlicheStunde(z, kursId, datum, nrs) {
  const k = m.kurs(z, kursId);
  const sj = m.schuljahr(z, k.schuljahr);
  const stunden = [...nrs].sort((a, b) => a - b);
  const erste = sj.stundenraster.find((s) => s.nr === stunden[0]);
  const letzte = sj.stundenraster.find((s) => s.nr === stunden[stunden.length - 1]);
  return { kennung: stundenKennung(kursId, tag(datum), stunden[0]), kurs: kursId, datum: tag(datum), stunden, von: erste ? erste.von : "", bis: letzte ? letzte.bis : "", raum: k.standardRaum, zusaetzlich: true, schuljahr: k.schuljahr, ausfallTw: ausfallTwVon(tw.ausfallFuerEintrag(z, { kurs: kursId, datum: tag(datum), stunden })) };
}

/** Unterrichtsstunden eines Kurses in einem Zeitraum (chronologisch). */
export function stundenDesKurses(z, kursId, vonIso, bisIso) {
  const liste = [];
  for (let iso = vonIso; iso <= bisIso; iso = plusTage(iso, 1)) for (const s of stundenEinesTages(z, iso).stunden) if (s.kurs === kursId) liste.push(s);
  return liste;
}

/** Vorherige / nächste Unterrichtsstunde desselben Kurses (sucht bis zu 120 Tage). */
export function nachbarStunde(z, stunde, richtung) {
  const amTag = stundenEinesTages(z, stunde.datum).stunden.filter((s) => s.kurs === stunde.kurs);
  const i = amTag.findIndex((s) => s.kennung === stunde.kennung);
  if (amTag[i + richtung]) return amTag[i + richtung];
  for (let n = 1; n <= 120; n++) {
    const iso = plusTage(stunde.datum, n * richtung);
    const liste = stundenEinesTages(z, iso).stunden.filter((s) => s.kurs === stunde.kurs);
    if (liste.length) return richtung > 0 ? liste[0] : liste[liste.length - 1];
  }
  return null;
}

/** Laufende Stunde – sonst die zuletzt vergangene Stunde von heute – sonst null. */
export function aktuelleStunde(z, jetzt) {
  const zeit = hhmm(jetzt);
  const heute = stundenEinesTages(z, jetzt).stunden.filter((s) => !m.schuljahr(z, s.schuljahr)?.archiviert);
  const laufend = heute.find((s) => s.von <= zeit && zeit < s.bis);
  if (laufend) return { stunde: laufend, laufend: true };
  const vorbei = heute.filter((s) => s.bis && s.bis <= zeit);
  return vorbei.length ? { stunde: vorbei[vorbei.length - 1], laufend: false } : null;
}

/** Ist die Stunde schon vorbei? */
export function istVorbei(stunde, jetzt) {
  const heute = m.isoDatum(jetzt);
  return stunde.datum < heute || (stunde.datum === heute && stunde.bis && stunde.bis <= hhmm(jetzt));
}

/** Offene Stunden der letzten Tage: vorbei und noch nicht eingetragen (zentraler Stundenstatus, Auftrag 15). */
export function offeneStunden(z, jetzt, tage) {
  const heute = m.isoDatum(jetzt);
  const liste = [];
  for (let n = 0; n < tage; n++) {
    const iso = plusTage(heute, -n);
    for (const s of stundenEinesTages(z, iso).stunden) {
      const sj = m.schuljahr(z, s.schuljahr);
      if (!sj || sj.archiviert || !istVorbei(s, jetzt)) continue;
      if ((m.kurs(z, s.kurs) || {}).ohneErinnerung) continue; // Erinnerung für diesen Kurs ausgeschaltet (Auftrag 14)
      if (!nochOffen(stundenStatus(z, s))) continue;
      liste.push(s);
    }
  }
  return liste.sort((a, b) => (a.datum === b.datum ? b.stunden[0] - a.stunden[0] : a.datum < b.datum ? 1 : -1));
}

// ---------- Einträge ändern (auf einer Kopie, innerhalb von tresor.unterrichtAendern) ----------
export function neuerEintrag(stunde) {
  return { kurs: stunde.kurs, datum: stunde.datum, stunden: [...stunde.stunden], zusaetzlich: !!stunde.zusaetzlich, eintraege: {} };
}

/** Leere Angaben entfernen; ganz leerer Eintrag → null (wird gelöscht). */
export function aufraeumen(e) {
  if (!e) return null;
  for (const [pid, p] of Object.entries(e.eintraege)) {
    if (!p.leistung) delete p.leistung;
    if (p.anwesenheit !== "f") delete p.anwesenheit;
    if (p.verspaetet !== true || p.anwesenheit === "f") delete p.verspaetet;
    delete p.minuten;
    if (!p.material) delete p.material;
    if (!Object.keys(p).length) delete e.eintraege[pid];
  }
  if (!e.ausgefallen) delete e.ausgefallen;
  if (!e.ohneBewertung) delete e.ohneBewertung;
  if (!e.abgeschlossen) delete e.abgeschlossen;
  if (!e.stattgefunden) delete e.stattgefunden;
  if (!e.zusaetzlich) delete e.zusaetzlich;
  // Beobachtungen (eigenes Fach, keine Leistung): leere Listen entfernen
  if (e.beobachtungen) {
    for (const [pid, liste] of Object.entries(e.beobachtungen)) if (!liste || !liste.length) delete e.beobachtungen[pid];
    if (!Object.keys(e.beobachtungen).length) delete e.beobachtungen;
  }
  // TPU (eigenes Fach, keine Leistung, keine Fehlzeit): leer → weg
  if (e.tpu && !Object.keys(e.tpu).length) delete e.tpu;
  return Object.keys(e.eintraege).length || e.ausgefallen || e.ohneBewertung || e.abgeschlossen || e.stattgefunden || e.beobachtungen || e.tpu ? e : null;
}

/** Ein Tipp: Änderung an einer Person. art: "leistung" | "fehlt" | "material". */
export function personAendern(e, pid, art, wert) {
  const p = (e.eintraege[pid] = { ...(e.eintraege[pid] || {}) });
  // Wer fehlt, bekommt keine Leistungsbewertung (die Oberfläche bietet sie dann gar nicht an)
  if (art === "leistung") p.leistung = fehlt(p) ? undefined : wert;
  if (art === "material") p.material = !!wert;
  if (art === "fehlt") {
    p.anwesenheit = wert ? "f" : undefined;
    // Wer fehlt, bekommt keine Leistungsbewertung und ist nicht „verspätet“
    if (wert) delete p.leistung, delete p.verspaetet;
  }
  // Nachtrag 15.12.: Verspätung – schließt „fehlt“ aus, ein Smiley bleibt möglich
  if (art === "verspaetet") {
    if (wert) {
      p.verspaetet = true;
      delete p.anwesenheit;
    } else delete p.verspaetet;
  }
  return e;
}

// ---------- Auswertungen ----------
/** Zeiträume eines Schuljahres: Quartale (Mitte = halbe Zeit des Halbjahres), Halbjahre, ganzes Jahr. */
export function zeitraeume(sj) {
  const mitte = (a, b) => {
    const t = (m.ausIso(a).getTime() + m.ausIso(b).getTime()) / 2;
    return m.isoDatum(new Date(t));
  };
  const ende1 = plusTage(sj.halbjahr2, -1);
  const m1 = mitte(sj.beginn, ende1);
  const m2 = mitte(sj.halbjahr2, sj.ende);
  return {
    q1: [sj.beginn, m1],
    q2: [plusTage(m1, 1), ende1],
    q3: [sj.halbjahr2, m2],
    q4: [plusTage(m2, 1), sj.ende],
    h1: [sj.beginn, ende1],
    h2: [sj.halbjahr2, sj.ende],
    jahr: [sj.beginn, sj.ende],
  };
}

/** Zeitraum „dieses Quartal“ / „dieses Halbjahr“ / „Schuljahr“ für ein Datum. */
export function aktuellerZeitraum(sj, iso, art) {
  const zr = zeitraeume(sj);
  const d = iso < sj.beginn ? sj.beginn : iso > sj.ende ? sj.ende : iso;
  if (art === "jahr") return zr.jahr;
  if (art === "halbjahr") return d >= sj.halbjahr2 ? zr.h2 : zr.h1;
  return ["q1", "q2", "q3", "q4"].map((q) => zr[q]).find(([a, b]) => a <= d && d <= b) || zr.q1;
}

/** Alle gespeicherten Einträge eines Kurses in einem Zeitraum. */
export function eintraegeDesKurses(z, kursId, vonIso, bisIso) {
  const k = m.kurs(z, kursId);
  const jahr = (z.unterricht || {})[k.schuljahr] || {};
  return Object.entries(jahr)
    .filter(([, e]) => e.kurs === kursId && e.datum >= vonIso && e.datum <= bisIso)
    .map(([kennung, e]) => ({ kennung, ...e }))
    .sort((a, b) => (a.datum === b.datum ? a.stunden[0] - b.stunden[0] : a.datum < b.datum ? -1 : 1));
}

/** Summen pro Person (ausgefallene Stunden zählen nicht). Fehlstunden = Anzahl Stunden (Doppelstunde = 2). */
export function summen(z, kursId, vonIso, bisIso) {
  const ergebnis = new Map();
  const leer = () => ({ leistung: Object.fromEntries(ALLE_STUFEN.map(([k]) => [k, 0])), fehlt: 0, material: 0 });
  for (const e of eintraegeDesKurses(z, kursId, vonIso, bisIso)) {
    if (istAusgefallen(e, null, z)) continue;
    for (const [pid, p] of Object.entries(e.eintraege)) {
      if (!ergebnis.has(pid)) ergebnis.set(pid, leer());
      const s = ergebnis.get(pid);
      if (p.leistung && p.leistung in s.leistung) s.leistung[p.leistung] += 1;
      if (fehlt(p)) s.fehlt += 1;
      if (p.material) s.material += 1;
    }
  }
  return { fuer: (pid) => ergebnis.get(pid) || leer() };
}

/** „1: 3 · 2: 5“ (nur vorkommende Stufen, als Text). */
export function leistungKurz(l) {
  return ALLE_STUFEN.filter(([k]) => l[k]).map(([k, t]) => `${t} ${l[k]}`).join(" · ");
}

/** Text für eine Stunde: „Mo 07.12. · 3.–4. Std.“ */
export function stundenText(stunde, { mitTag = true } = {}) {
  const d = m.ausIso(stunde.datum);
  const wt = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][d.getDay()];
  const nr = stunde.stunden.length > 1 ? `${stunde.stunden[0]}.–${stunde.stunden[stunde.stunden.length - 1]}.` : `${stunde.stunden[0]}.`;
  return `${mitTag ? wt + " " : ""}${m.tagMonat(stunde.datum)} · ${nr} Std.`;
}


// ---------- Alte Zwischenstufen (2–3, 3–4) ----------
/** Zählt gespeicherte Zwischenstufen über alle Schuljahre: { "2-3": n, "3-4": m, gesamt }. */
export function zwischenstufenZaehlen(z) {
  const anzahl = { "2-3": 0, "3-4": 0, gesamt: 0 };
  for (const jahr of Object.values(z.unterricht || {}))
    for (const e of Object.values(jahr))
      for (const p of Object.values(e.eintraege || {}))
        if (p.leistung && istAlteZwischenstufe(p.leistung)) {
          anzahl[p.leistung] += 1;
          anzahl.gesamt += 1;
        }
  return anzahl;
}

/**
 * Wandelt alle Zwischenstufen um: richtung "besser" (2–3 → 2, 3–4 → 3) oder "schlechter" (2–3 → 3, 3–4 → 4).
 * Gibt das neue „unterricht“ zurück; nur betroffene Schuljahre und Stunden sind neue Objekte.
 */
export function zwischenstufenUmwandeln(unterricht, richtung) {
  const ziel = Object.fromEntries(ALTE_ZWISCHENSTUFEN.map(([k, , , r]) => [k, r[richtung]]));
  const neu = { ...unterricht };
  for (const [sj, jahr] of Object.entries(unterricht || {})) {
    let neuJahr = null;
    for (const [kennung, e] of Object.entries(jahr)) {
      const betroffen = Object.values(e.eintraege || {}).some((p) => p.leistung && ziel[p.leistung]);
      if (!betroffen) continue;
      const eintraege = {};
      for (const [pid, p] of Object.entries(e.eintraege)) eintraege[pid] = p.leistung && ziel[p.leistung] ? { ...p, leistung: ziel[p.leistung] } : p;
      if (!neuJahr) neuJahr = { ...jahr };
      neuJahr[kennung] = { ...e, eintraege };
    }
    if (neuJahr) neu[sj] = neuJahr;
  }
  return neu;
}
export { istAusgefallen };

/**
 * Verspätungen (Nachtrag 15.12.) einer Person in Kursen und Zeitraum: [{ datum, kurs, kennung }] (ausgefallene Stunden zählen nicht).
 * Fließt nirgends in Noten, Mitarbeit oder Fehlzeiten ein.
 */
export function verspaetungen(z, kursIds, pid, vonIso, bisIso) {
  const liste = [];
  for (const k of kursIds)
    for (const e of eintraegeDesKurses(z, k, vonIso, bisIso)) {
      if (istAusgefallen(e, null, z)) continue;
      if (verspaetet((e.eintraege || {})[pid])) liste.push({ datum: e.datum, kurs: k, kennung: e.kennung });
    }
  return liste.sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
}
/** Bewertete bzw. gehaltene Stunden einer Person (anwesend, nicht ausgefallen) – für „immer pünktlich“. */
export function anwesendeStunden(z, kursIds, pid, vonIso, bisIso) {
  let n = 0;
  for (const k of kursIds)
    for (const e of eintraegeDesKurses(z, k, vonIso, bisIso)) {
      if (istAusgefallen(e, null, z) || e.ohneBewertung) continue;
      const p = (e.eintraege || {})[pid];
      if (p && !fehlt(p)) n += 1;
    }
  return n;
}
