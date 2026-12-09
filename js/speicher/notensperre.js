// ===================================================================
// „Note eingetragen“ – Noten fixieren (Nachtrag 09.12.)
//
//   z.notenSperren[<Kurs>][<Zeitraum q1…h2>][<Person>] = {
//     aktiv, anzeige („2−“, „11“ oder ✎-Wert), wert (Zahl), zeugnis, vorschlag (nur h1/h2),
//     teile: { schriftlich, somi, bereiche: { <id>: Wert } },          Teilnoten zum Zeitpunkt der Sperre
//     schnappschuss: { muendlich: [{ datum, stufe, kennung }], leistungen: [{ id, bereich, datum, titel, gewicht, eintrag }],
//                      eva: [{ liste, spalte, anteil, gewicht, titel }] },   die damals gezählten Einträge
//     datum, verlauf: [{ art: "eingetragen" | "aufgehoben", datum }]
//   }
//
// Die zentrale Notenberechnung (noten.js) zeigt bei aktiver Sperre die gesperrte Note und verwendet sie weiter;
// Halbjahre nutzen für gesperrte Quartale den Schnappschuss. Rein rechnend bis auf die Änderungsfunktionen
// (nur innerhalb von tresor.aendern). Keine Namen oder Noten in Logs.
// ===================================================================
import * as m from "./modell.js";
import * as n from "./noten.js";

export const ZEITRAEUME = n.ZEITRAEUME;
export const sperreVon = (z, kursId, schluessel, pid) => ((((z.notenSperren || {})[kursId] || {})[schluessel] || {})[pid]) || null;
export const istGesperrt = (z, kursId, schluessel, pid) => !!(sperreVon(z, kursId, schluessel, pid) || {}).aktiv;

/** Angezeigte Note einer Person (✎ hat Vorrang) – genau so, wie sie in der Tabelle steht. */
export function anzeigeText(ergebnis, sekII, halbe) {
  const g = ergebnis.gesamt;
  if (g.ueberschrieben) return String(g.ueberschrieben.wert);
  return n.wertKurz(sekII, g.wert, halbe);
}

/** Schnappschuss und Sperrdaten aus dem aktuellen (ungesperrten) Ergebnis. null = keine Note. */
export function sperreAus(z, kursId, schluessel, pid, datum) {
  const r = n.berechneKurs(z, kursId, schluessel);
  const e = r.personen.get(pid);
  if (!e || e.gesamt.wert === null || e.gesamt.wert === undefined) return null;
  const muendlich = [];
  const leistungen = [];
  let eva = [];
  const gesehen = new Set();
  for (const bereich of r.bereiche) {
    const t = e.bereiche[bereich.id];
    if (!t) continue;
    if (bereich.art === "muendlich")
      for (const d of t.details || []) {
        const k = `${d.kennung}|${d.stufe}`;
        if (!gesehen.has(k)) gesehen.add(k), muendlich.push({ datum: d.datum, stufe: d.stufe, kennung: d.kennung });
      }
    else if (bereich.art === "eva") eva = eva.concat(t.evaRoh || []);
    else for (const d of t.details || []) if (d.id) leistungen.push({ id: d.id, bereich: d.bereich, datum: d.datum, titel: d.titel, gewicht: d.gewicht, eintrag: d.eintrag });
  }
  for (const d of (e.schriftlich && e.schriftlich.details) || []) if (d.id) leistungen.push({ id: d.id, bereich: d.bereich, datum: d.datum, titel: d.titel, gewicht: d.gewicht, eintrag: d.eintrag });
  return {
    aktiv: true,
    anzeige: anzeigeText(e, r.sekII, r.halbe),
    wert: e.gesamt.wert,
    zeugnis: e.zeugnis ?? null,
    vorschlag: e.vorschlag ?? null,
    teile: { schriftlich: e.schriftlich.wert ?? null, somi: e.somi.wert ?? null, bereiche: Object.fromEntries(Object.entries(e.bereiche).map(([id, t]) => [id, t.wert ?? null])) },
    schnappschuss: { muendlich, leistungen, eva },
    datum,
    verlauf: [],
  };
}

const ablage = (d, kursId, schluessel) => {
  d.notenSperren = d.notenSperren || {};
  d.notenSperren[kursId] = d.notenSperren[kursId] || {};
  d.notenSperren[kursId][schluessel] = d.notenSperren[kursId][schluessel] || {};
  return d.notenSperren[kursId][schluessel];
};

/**
 * Noten sperren (innerhalb von tresor.aendern). Gibt { gesperrt: [pid], ohneNote: [pid], schon: [pid] } zurück.
 * zeitpunkt: Date. Berechnet wird auf dem Stand vor der Änderung (z = vorher), gespeichert in d.
 */
export function sperren(d, z, kursId, schluessel, pids, zeitpunkt) {
  const k = d.kurse.find((x) => x.id === kursId);
  if (!k) throw new m.ModellFehler("KEIN_KURS");
  m.pruefeKursBeschreibbar(d, k);
  const ziel = ablage(d, kursId, schluessel);
  const ergebnis = { gesperrt: [], ohneNote: [], schon: [] };
  const datum = zeitpunkt.toISOString();
  for (const pid of pids) {
    const alt = ziel[pid];
    if (alt && alt.aktiv) {
      ergebnis.schon.push(pid);
      continue;
    }
    const neu = sperreAus(z, kursId, schluessel, pid, datum);
    if (!neu) {
      ergebnis.ohneNote.push(pid);
      continue;
    }
    neu.verlauf = [...((alt && alt.verlauf) || []), { art: "eingetragen", datum }];
    ziel[pid] = neu;
    ergebnis.gesperrt.push(pid);
  }
  return ergebnis;
}

/** Sperre aufheben (innerhalb von tresor.aendern). Die Note rechnet wieder automatisch. */
export function aufheben(d, kursId, schluessel, pid, zeitpunkt) {
  const s0 = (((d.notenSperren || {})[kursId] || {})[schluessel] || {})[pid];
  if (!s0 || !s0.aktiv) return false;
  ablage(d, kursId, schluessel)[pid] = { ...s0, aktiv: false, verlauf: [...(s0.verlauf || []), { art: "aufgehoben", datum: zeitpunkt.toISOString() }] };
  return true;
}

/** Zurücksetzen auf einen früheren Stand (Rückgängig). */
export function wiederherstellen(d, kursId, schluessel, pid, vorher) {
  const ziel = ablage(d, kursId, schluessel);
  if (vorher) ziel[pid] = structuredClone(vorher);
  else delete ziel[pid];
}

/**
 * Einträge, die nach der Eintragung erfasst wurden (nicht im Schnappschuss): Set von Schlüsseln
 * „m|<kennung>|<stufe>“, „l|<id>“, „e|<liste>|<spalte>“. Für den Vermerk „nach Eintragung erfasst“.
 */
export function nachEintragung(z, kursId, schluessel, pid) {
  const s0 = sperreVon(z, kursId, schluessel, pid);
  if (!s0 || !s0.aktiv || !s0.schnappschuss) return new Set();
  const sn = s0.schnappschuss;
  const alt = new Set([
    ...sn.muendlich.map((x) => `m|${x.kennung}|${x.stufe}`),
    ...sn.leistungen.map((x) => `l|${x.id}|${(x.eintrag || {}).note ?? ""}`),
    ...sn.eva.map((x) => `e|${x.liste}|${x.spalte}|${x.anteil}`),
  ]);
  const e = n.berechneKurs(z, kursId, schluessel).personen.get(pid);
  const neu = new Set();
  if (!e) return neu;
  for (const t of [...Object.values(e.bereiche), e.schriftlich])
    for (const d of t.details || []) {
      const k = d.kennung ? `m|${d.kennung}|${d.stufe}` : d.id ? `l|${d.id}|${(d.eintrag || {}).note ?? ""}` : d.liste ? `e|${d.liste}|${d.spalte}|${(t.evaRoh || []).find((x) => x.liste === d.liste && x.spalte === d.spalte)?.anteil}` : null;
      if (k && !alt.has(k)) neu.add(d.kennung ? `m|${d.kennung}|${d.stufe}` : d.id ? `l|${d.id}` : `e|${d.liste}|${d.spalte}`);
    }
  return neu;
}

/** Stand eines Kurses in einem Zeitraum: { eingetragen, mitNote, gesamt } */
export function stand(z, kursId, schluessel) {
  const r = n.berechneKurs(z, kursId, schluessel);
  let eingetragen = 0;
  let mitNote = 0;
  for (const [pid, e] of r.personen) {
    if (istGesperrt(z, kursId, schluessel, pid)) eingetragen += 1;
    if (e.gesamt.wert !== null && e.gesamt.wert !== undefined) mitNote += 1;
  }
  return { eingetragen, mitNote, gesamt: r.personen.size };
}

/**
 * Kurse, deren Noten für den Zeitraum der Noteneintragung noch nicht (vollständig) eingetragen sind.
 * Zeitraum: Quartal, in dem das Datum liegt; liegt es im letzten Monat eines Halbjahres, das Halbjahr.
 */
export function zeitraumDerEintragung(sj, iso) {
  const q = n.zeitraumAm(sj, iso);
  return q === "q2" ? "h1" : q === "q4" ? "h2" : q;
}
export function nochNichtEingetragen(z, sj, iso) {
  const schluessel = zeitraumDerEintragung(sj, iso);
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  const liste = kurse.map((k) => ({ kurs: k, ...stand(z, k.id, schluessel) })).filter((x) => x.gesamt > 0);
  return { schluessel, offen: liste.filter((x) => x.eingetragen < x.mitNote), alle: liste };
}
