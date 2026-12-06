// Räume: Raster mit Tischen, Plätzen und Lehrerpult. Reine Rechenhilfen ohne Speichern.
// Gespeichert wird nur über tresor.aendern() (Raumeditor: „Raum speichern“).
import { neueId } from "./modell.js";

export const RAUM_STANDARD = { breite: 12, tiefe: 10 };
export const RAUM_GRENZEN = { min: 3, max: 20 };

/** Kästchen, die ein Tisch (oder das Pult) belegt: [{x, y}] */
export function zellen(teil) {
  const lang = teil.typ === "einzel" ? 1 : 2;
  return Array.from({ length: lang }, (_, n) => (teil.richtung === "v" ? { x: teil.x, y: teil.y + n } : { x: teil.x + n, y: teil.y }));
}

/** Alle Plätze eines Raums: [{ id, x, y, tisch }] */
export function plaetze(raum) {
  const liste = [];
  for (const t of raum.tische) zellen(t).forEach((c, n) => liste.push({ id: t.plaetze[n], x: c.x, y: c.y, tisch: t.id }));
  return liste;
}

export const platzAnzahl = (raum) => raum.tische.reduce((n, t) => n + t.plaetze.length, 0);

/** Reihen (von der Tafel aus gezählt): y → 1, 2, 3 … nur Reihen mit Plätzen. */
export function reihen(raum) {
  const ys = [...new Set(plaetze(raum).map((p) => p.y))].sort((a, b) => a - b);
  return new Map(ys.map((y, n) => [y, n + 1]));
}

/** Belegte Kästchen als Set "x,y" (ohne die Teile mit den angegebenen ids). */
function belegt(raum, ohne = new Set()) {
  const set = new Set();
  for (const t of raum.tische) if (!ohne.has(t.id)) for (const c of zellen(t)) set.add(`${c.x},${c.y}`);
  if (raum.pult && !ohne.has("pult")) for (const c of zellen({ ...raum.pult, typ: "pult" })) set.add(`${c.x},${c.y}`);
  return set;
}

/** Passt das Teil an diese Stelle (im Raster, keine Überlappung)? */
export function passt(raum, teil, ohne = new Set()) {
  const frei = belegt(raum, ohne);
  return zellen(teil).every((c) => c.x >= 0 && c.y >= 0 && c.x < raum.breite && c.y < raum.tiefe && !frei.has(`${c.x},${c.y}`));
}

/** Passen mehrere Teile gleichzeitig (gemeinsames Verschieben)? */
export function passenAlle(raum, teile) {
  const ohne = new Set(teile.map((t) => t.id));
  const frei = belegt(raum, ohne);
  const neu = new Set();
  for (const t of teile)
    for (const c of zellen(t)) {
      const k = `${c.x},${c.y}`;
      if (c.x < 0 || c.y < 0 || c.x >= raum.breite || c.y >= raum.tiefe || frei.has(k) || neu.has(k)) return false;
      neu.add(k);
    }
  return true;
}

/** Nächste freie Stelle für ein neues Teil (von der Tafel aus, links nach rechts). */
export function freieStelle(raum, teil) {
  // Zuerst eine Stelle mit etwas Abstand zu anderen Tischen (damit nicht ungewollt ein Gruppentisch entsteht)
  const belegtSet = belegt(raum);
  const mitAbstand = (t) => zellen(t).every((c) => [[0, 1], [0, -1], [1, 0], [-1, 0]].every(([dx, dy]) => !belegtSet.has(`${c.x + dx},${c.y + dy}`)));
  for (const abstand of [true, false])
    for (let y = 1; y < raum.tiefe; y++)
      for (let x = 0; x < raum.breite; x++) {
        const t = { ...teil, x, y };
        if (passt(raum, t) && (!abstand || mitAbstand(t))) return { x, y };
      }
  for (let x = 0; x < raum.breite; x++) if (passt(raum, { ...teil, x, y: 0 })) return { x, y: 0 };
  return null;
}

export function neuerTisch(typ, x = 0, y = 0) {
  return { id: neueId(), typ, x, y, richtung: "h", plaetze: typ === "einzel" ? [neueId()] : [neueId(), neueId()] };
}

export function neuerRaum(name, breite = RAUM_STANDARD.breite, tiefe = RAUM_STANDARD.tiefe) {
  return { id: neueId(), name, breite, tiefe, pult: null, tische: [], geloescht: false };
}

/** Kopie als Vorlage: neue Kennungen für Raum, Tische und Plätze. */
export function raumKopie(raum, name) {
  return {
    ...structuredClone(raum),
    id: neueId(),
    name,
    geloescht: false,
    tische: raum.tische.map((t) => ({ ...t, id: neueId(), plaetze: t.plaetze.map(() => neueId()) })),
  };
}

/** Seiten eines Tisches, an denen ein anderer Tisch direkt anliegt (für Gruppentische). */
export function anliegend(raum, tisch) {
  const andere = new Map();
  for (const t of raum.tische) if (t.id !== tisch.id) for (const c of zellen(t)) andere.set(`${c.x},${c.y}`, t.id);
  const eigene = zellen(tisch);
  const hat = (dx, dy) => eigene.some((c) => andere.has(`${c.x + dx},${c.y + dy}`));
  return { oben: hat(0, -1), unten: hat(0, 1), links: hat(-1, 0), rechts: hat(1, 0) };
}

/** Alle Tische, die mit diesem Tisch direkt zusammenstehen (Gruppentisch), einschließlich ihm selbst. */
export function tischGruppe(tische, tischId) {
  const belegt = new Map();
  for (const t of tische) for (const c of zellen(t)) belegt.set(`${c.x},${c.y}`, t.id);
  const gruppe = new Set([tischId]);
  const offen = [tischId];
  while (offen.length) {
    const id = offen.pop();
    const t = tische.find((x) => x.id === id);
    if (!t) continue;
    for (const c of zellen(t))
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = belegt.get(`${c.x + dx},${c.y + dy}`);
        if (n && !gruppe.has(n)) gruppe.add(n), offen.push(n);
      }
  }
  return gruppe;
}

export const aktiveRaeume = (z) => z.raeume.filter((r) => !r.geloescht).sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
export const raum = (z, id) => z.raeume.find((r) => r.id === id) || null;
