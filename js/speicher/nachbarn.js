// ===================================================================
// Die EINE Nachbarschafts-Funktion: Wer sitzt neben wem?
//
//   neben   – direkt nebeneinander: dieselbe Doppelbank oder zwei Plätze, die im Raster waagerecht
//             direkt aneinandergrenzen (z. B. zwei zusammengeschobene Einzeltische)
//   gruppe  – Plätze an Tischen, die zu einem zusammenhängenden Block geschoben sind (Gruppentisch)
//   naehe   – zusätzlich direkt davor, dahinter und schräg (8 Nachbarfelder im Raster)
//
// Gerechnet wird nur mit dem Raumraster – die Blickrichtung (Tafel oben/unten) spielt keine Rolle.
// Historie, Regelprüfung, Vorschlag und Editor nutzen ausschließlich diese Funktion.
// Reine Rechnung: nichts wird gespeichert.
// ===================================================================
import { zellen, tischGruppe } from "./raeume.js";

const cache = new WeakMap();

/**
 * Nachbarschaft eines Raums:
 * { plaetze: [{ id, x, y, tisch }], index: Map(Platz-id → i), neben: [Set(i)], gruppe: [Set(i)], naehe: [Set(i)],
 *   reihe: [1 = vorderste Reihe …], letzteReihe, rand: [bool], gruppenGroesse: [Anzahl Tische im Block] }
 */
export function nachbarschaft(raum) {
  if (!raum) return null;
  let n = cache.get(raum);
  if (n) return n;
  const plaetze = [];
  for (const t of raum.tische || []) zellen(t).forEach((c, k) => t.plaetze[k] && plaetze.push({ id: t.plaetze[k], x: c.x, y: c.y, tisch: t.id }));
  const index = new Map(plaetze.map((p, i) => [p.id, i]));
  const anStelle = new Map(plaetze.map((p, i) => [`${p.x},${p.y}`, i]));
  const neben = plaetze.map(() => new Set());
  const naehe = plaetze.map(() => new Set());
  const gruppe = plaetze.map(() => new Set());
  plaetze.forEach((p, i) => {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const j = anStelle.get(`${p.x + dx},${p.y + dy}`);
        if (j === undefined) continue;
        naehe[i].add(j);
        // waagerecht direkt daneben – oder derselbe (z. B. senkrecht gestellte) Doppeltisch
        if ((dy === 0 && Math.abs(dx) === 1) || plaetze[j].tisch === p.tisch) neben[i].add(j);
      }
  });
  const gruppenGroesse = plaetze.map(() => 1);
  const bloecke = new Map();
  for (const t of raum.tische || []) {
    if (bloecke.has(t.id)) continue;
    const block = tischGruppe(raum.tische, t.id);
    for (const id of block) bloecke.set(id, block);
  }
  plaetze.forEach((p, i) => {
    const block = bloecke.get(p.tisch) || new Set([p.tisch]);
    gruppenGroesse[i] = block.size;
    plaetze.forEach((q, j) => i !== j && block.has(q.tisch) && gruppe[i].add(j));
  });
  // Reihen von der Tafel aus (y = 0 an der Tafel); nur Reihen mit Plätzen
  const ys = [...new Set(plaetze.map((p) => p.y))].sort((a, b) => a - b);
  const reiheVon = new Map(ys.map((y, k) => [y, k + 1]));
  const reihe = plaetze.map((p) => reiheVon.get(p.y));
  // Rand: ganz links oder ganz rechts in der eigenen Reihe
  const rand = plaetze.map((p) => {
    const xs = plaetze.filter((q) => q.y === p.y).map((q) => q.x);
    return p.x === Math.min(...xs) || p.x === Math.max(...xs);
  });
  n = { plaetze, index, neben, gruppe, naehe, reihe, letzteReihe: ys.length, rand, gruppenGroesse };
  if (Object.isFrozen(raum)) cache.set(raum, n);
  return n;
}

/** Stehen zwei Plätze in dieser Beziehung? stufe: "neben" | "gruppe" | "naehe" */
export function beziehung(nb, platzA, platzB, stufe = "neben") {
  const i = nb.index.get(platzA);
  const j = nb.index.get(platzB);
  if (i === undefined || j === undefined || i === j) return false;
  if (stufe === "gruppe") return nb.gruppe[i].has(j) || nb.neben[i].has(j);
  if (stufe === "naehe") return nb.naehe[i].has(j) || nb.neben[i].has(j);
  return nb.neben[i].has(j);
}

/** Alle Paare, die in einer Belegung direkt nebeneinander sitzen: [[Person-a, Person-b]] (a < b). */
export function paare(raum, belegung) {
  const nb = nachbarschaft(raum);
  if (!nb) return [];
  const ergebnis = [];
  const gesehen = new Set();
  for (const [platz, a] of Object.entries(belegung || {})) {
    const i = nb.index.get(platz);
    if (i === undefined) continue;
    for (const j of nb.neben[i]) {
      const b = belegung[nb.plaetze[j].id];
      if (!b || b === a) continue;
      const [x, y] = a < b ? [a, b] : [b, a];
      const k = `${x}|${y}`;
      if (!gesehen.has(k)) gesehen.add(k), ergebnis.push([x, y]);
    }
  }
  return ergebnis;
}

export const paarSchluessel = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
