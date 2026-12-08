// ===================================================================
// Sitzregeln, Wünsche und Fixierungen (sensibel – nie auf dem Sitzplan, in der Schnellbewertung,
// in Listen oder PDFs). Gespeichert im Hauptdatenbestand:
//   z.sitzregeln[]     { id, art, personen: [ids], kurs: Kurs-id | null (= alle Kurse, in denen alle sind),
//                        optionen: { stufe, reihen, platz, raum, wie }, aktiv, angelegt }
//   z.sitzwuensche     { <Kurs-id>: { <Person-id>: { wuensche: [ids, höchstens 3], aus: bool } } }
//   z.sitzfixierungen  { "<Kurs-id>|<Raum-id>": [Platz-ids] }   (Stecknadel im Editor)
//   z.einstellungen.sitzplan { abwechslung: 0 | 1 | 2 }
// „Inaktiv“ (Person hat den Kurs verlassen) wird nicht gespeichert, sondern jedes Mal abgelesen.
// ===================================================================
import * as m from "./modell.js";
import { anzeigeNamen } from "./sitzplan.js";
import { nachbarschaft, paarSchluessel } from "./nachbarn.js";
import { letztePaare } from "./sitzhistorie.js";

export const EBENEN = [
  ["hart", "Harte Regeln", "werden immer eingehalten"],
  ["empfehlung", "Pädagogische Empfehlungen", "werden möglichst eingehalten"],
  ["wunsch", "Wünsche der Schülerinnen und Schüler", "werden berücksichtigt, wenn möglich"],
];

export const ARTEN = {
  nichtNeben: { ebene: "hart", paar: true, name: "Nicht nebeneinander" },
  vorne: { ebene: "hart", paar: false, name: "Sitzt vorne" },
  festerPlatz: { ebene: "hart", paar: false, name: "Fester Platz" },
  platzFrei: { ebene: "hart", paar: false, name: "Daneben bleibt ein Platz frei" },
  moeglichstNeben: { ebene: "empfehlung", paar: true, name: "Möglichst nebeneinander" },
  moeglichstVorne: { ebene: "empfehlung", paar: false, name: "Möglichst vorne / nicht hinten" },
  rand: { ebene: "empfehlung", paar: false, name: "Möglichst am Rand / nicht in einer Tischgruppe" },
};

export const STUFEN = [
  ["neben", "nicht nebeneinander"],
  ["gruppe", "nicht in derselben Tischgruppe"],
  ["naehe", "nicht in der Nähe"],
];

const einstellungen = (z) => ({ abwechslung: 2, ...((z.einstellungen || {}).sitzplan || {}) });
export const abwechslungStandard = (z) => einstellungen(z).abwechslung;

// ---------- Namen ----------
/** Kurze, eindeutige Namen („Tom K.“) für Regeltexte. */
export function kurzNamen(z, ids) {
  const personen = [...new Set(ids)].map((id) => m.person(z, id)).filter(Boolean);
  const namen = new Map();
  for (const p of personen) namen.set(p.id, `${p.vorname || ""} ${p.nachname ? p.nachname[0] + "." : ""}`.trim());
  // Doppelte (gleicher Vorname + Anfangsbuchstabe): ausführlicher
  const zaehl = new Map();
  for (const n of namen.values()) zaehl.set(n, (zaehl.get(n) || 0) + 1);
  for (const p of personen) if (zaehl.get(namen.get(p.id)) > 1) namen.set(p.id, m.anzeigeName(p));
  return namen;
}

// ---------- Welche Regeln gelten für einen Kurs? ----------
const mitgliederIds = (z, kursId) => new Set(m.mitgliedschaften(z, kursId).map((zu) => zu.person));

/**
 * Regeln eines Kurses (eigene und kursübergreifende, bei denen alle Personen im Kurs sind) mit Zustand:
 * [{ regel, ebene, zustand: "aktiv" | "aus" (Schalter) | "inaktiv" (jemand hat den Kurs verlassen) }]
 */
export function regelnFuer(z, kursId) {
  const im = mitgliederIds(z, kursId);
  const liste = [];
  for (const r of z.sitzregeln || []) {
    const alleDa = r.personen.every((p) => im.has(p));
    if (r.kurs === kursId) liste.push({ regel: r, ebene: ARTEN[r.art].ebene, zustand: !alleDa ? "inaktiv" : r.aktiv === false ? "aus" : "aktiv" });
    else if (r.kurs === null && alleDa) liste.push({ regel: r, ebene: ARTEN[r.art].ebene, zustand: r.aktiv === false ? "aus" : "aktiv", uebergreifend: true });
  }
  return liste;
}

/** Regel in einfacher, ganzer Sprache. */
export function regelText(z, r, namen = kurzNamen(z, r.personen)) {
  const n = (i) => namen.get(r.personen[i]) || "(unbekannt)";
  const o = r.optionen || {};
  switch (r.art) {
    case "nichtNeben":
      return `${n(0)} und ${n(1)} · ${(STUFEN.find(([k]) => k === (o.stufe || "neben")) || STUFEN[0])[1]}`;
    case "vorne":
      return `${n(0)} · sitzt vorne (${(o.reihen || 1) === 1 ? "erste Reihe" : "vordere 2 Reihen"})`;
    case "festerPlatz": {
      const raum = o.raum && z.raeume.find((x) => x.id === o.raum);
      const nb = raum && nachbarschaft(raum);
      const i = nb ? nb.index.get(o.platz) : undefined;
      return `${n(0)} · fester Platz` + (raum ? ` in Raum ${raum.name}` + (i !== undefined ? `, ${nb.reihe[i]}. Reihe` : "") : "");
    }
    case "platzFrei":
      return `${n(0)} · daneben bleibt ein Platz frei`;
    case "moeglichstNeben":
      return `${n(0)} und ${n(1)} · möglichst nebeneinander`;
    case "moeglichstVorne":
      return `${n(0)} · ${o.wie === "nichtHinten" ? "möglichst nicht hinten" : "möglichst vorne"}`;
    case "rand":
      return `${n(0)} · ${o.wie === "keineGruppe" ? "möglichst nicht in einer Tischgruppe" : "möglichst am Rand"}`;
    default:
      return "Regel";
  }
}

// ---------- Wünsche ----------
export const wuenscheFuer = (z, kursId) => ((z.sitzwuensche || {})[kursId] || {});

/** Gegenseitig? (A wünscht B und B wünscht A) */
export function gegenseitig(z, kursId, a, b) {
  const w = wuenscheFuer(z, kursId);
  return !!(w[a] && w[a].wuensche.includes(b) && w[b] && w[b].wuensche.includes(a));
}

export function wunschSetzen(d, kursId, pid, aenderung) {
  d.sitzwuensche = { ...(d.sitzwuensche || {}) };
  const kurs = { ...(d.sitzwuensche[kursId] || {}) };
  const neu = { wuensche: [], aus: false, ...(kurs[pid] || {}), ...aenderung };
  neu.wuensche = [...new Set(neu.wuensche)].filter((x) => x !== pid).slice(0, 3);
  if (!neu.wuensche.length && !neu.aus) delete kurs[pid];
  else kurs[pid] = neu;
  d.sitzwuensche[kursId] = kurs;
}

// ---------- Widersprüche ----------
/** Erkennt Widersprüche zwischen aktiven Regeln und Wünschen eines Kurses → [Text]. Speichern bleibt möglich. */
export function widersprueche(z, kursId, zusaetzlich = null) {
  const regeln = regelnFuer(z, kursId).filter((x) => x.zustand === "aktiv").map((x) => x.regel);
  if (zusaetzlich) regeln.push(zusaetzlich);
  const namen = kurzNamen(z, regeln.flatMap((r) => r.personen));
  const n = (id) => namen.get(id) || "?";
  const texte = [];
  const paar = (r) => paarSchluessel(r.personen[0], r.personen[1]);
  const verbot = regeln.filter((r) => r.art === "nichtNeben");
  for (const r of regeln.filter((x) => x.art === "moeglichstNeben"))
    for (const v of verbot)
      if (paar(r) === paar(v)) texte.push(`${n(r.personen[0])} soll neben ${n(r.personen[1])} sitzen, darf aber ${v.optionen && v.optionen.stufe === "naehe" ? "nicht in der Nähe sitzen" : v.optionen && v.optionen.stufe === "gruppe" ? "nicht in derselben Tischgruppe sitzen" : "nicht neben ihm/ihr sitzen"}.`);
  for (const r of regeln.filter((x) => x.art === "moeglichstNeben"))
    for (const f of regeln.filter((x) => x.art === "platzFrei" && r.personen.includes(x.personen[0])))
      texte.push(`${n(r.personen[0])} soll neben ${n(r.personen[1])} sitzen, aber neben ${n(f.personen[0])} soll ein Platz frei bleiben.`);
  const feste = new Map();
  for (const r of regeln.filter((x) => x.art === "festerPlatz")) {
    const k = `${r.optionen.raum}|${r.optionen.platz}`;
    if (feste.has(k)) texte.push(`${n(feste.get(k).personen[0])} und ${n(r.personen[0])} haben denselben festen Platz.`);
    else feste.set(k, r);
  }
  const doppelt = new Map();
  for (const r of regeln.filter((x) => !ARTEN[x.art].paar)) {
    const k = `${r.art}|${r.personen[0]}`;
    if (doppelt.has(k)) texte.push(`Für ${n(r.personen[0])} gibt es die Regel „${ARTEN[r.art].name}“ doppelt.`);
    doppelt.set(k, r);
  }
  // Wünsche gegen „nicht nebeneinander“
  const w = wuenscheFuer(z, kursId);
  const wn = kurzNamen(z, Object.keys(w).concat(...Object.values(w).map((x) => x.wuensche)));
  for (const v of verbot)
    for (const [a, b] of [v.personen, [...v.personen].reverse()])
      if (w[a] && !w[a].aus && w[a].wuensche.includes(b)) texte.push(`${wn.get(a) || n(a)} wünscht sich ${wn.get(b) || n(b)} als Nachbarn – die beiden dürfen aber nicht nebeneinander sitzen (der Wunsch wird nicht erfüllt).`);
  return [...new Set(texte)];
}

// ---------- Fixierungen (Stecknadel) ----------
export const fixierungen = (z, kursId, raumId) => ((z.sitzfixierungen || {})[`${kursId}|${raumId}`] || []);
export function fixierungSetzen(d, kursId, raumId, platzId, an) {
  d.sitzfixierungen = { ...(d.sitzfixierungen || {}) };
  const k = `${kursId}|${raumId}`;
  const liste = new Set(d.sitzfixierungen[k] || []);
  if (an) liste.add(platzId);
  else liste.delete(platzId);
  if (liste.size) d.sitzfixierungen[k] = [...liste];
  else delete d.sitzfixierungen[k];
}

// ---------- Problem für den Vorschlag bzw. die Regelprüfung im Editor ----------
/**
 * Baut aus Kurs, Raum, Entwurf und Regeln ein „Problem“ für sitzvorschlag.js (reine Zahlen + Texte).
 * optionen: { belegung (Entwurf), fixiertBehalten, frei, abwechslung, ohneRegeln: Set(Regel-ids) }
 */
export function problemBauen(z, kursId, raum, { belegung = {}, fixiertBehalten = true, frei = "gleichmaessig", abwechslung = abwechslungStandard(z), ohneRegeln = new Set(), mischen = {} } = {}) {
  const nb = nachbarschaft(raum);
  const S = nb.plaetze.length;
  const personenObj = m.personenSortiert(m.mitgliederVon(z, kursId));
  const personen = personenObj.map((p) => p.id);
  const P = personen.length;
  const pi = new Map(personen.map((id, i) => [id, i]));
  const anzeige = anzeigeNamen(personenObj);
  const namen = personen.map((id) => anzeige.get(id));
  const rel = new Array(S * S).fill(0);
  for (let i = 0; i < S; i++) {
    for (const j of nb.neben[i]) rel[i * S + j] |= 1;
    for (const j of nb.gruppe[i]) rel[i * S + j] |= 2;
    for (const j of nb.naehe[i]) rel[i * S + j] |= 4;
  }
  const fix = new Array(P).fill(-1);
  const fixArt = new Array(P).fill("");
  if (fixiertBehalten)
    for (const platz of fixierungen(z, kursId, raum.id)) {
      const pid = belegung[platz];
      const s = nb.index.get(platz);
      if (pid && pi.has(pid) && s !== undefined) (fix[pi.get(pid)] = s), (fixArt[pi.get(pid)] = "nadel");
    }
  const regeln = regelnFuer(z, kursId).filter((x) => x.zustand === "aktiv");
  const kn = kurzNamen(z, regeln.flatMap((x) => x.regel.personen));
  const hart = [];
  const empf = [];
  for (const { regel: r, ebene } of regeln) {
    const p = r.personen.map((id) => pi.get(id));
    if (p.some((x) => x === undefined)) continue;
    const o = r.optionen || {};
    const eintrag = { id: r.id, art: r.art, p, text: regelText(z, r, kn), aus: ohneRegeln.has(r.id) };
    if (r.art === "nichtNeben") eintrag.stufe = o.stufe || "neben";
    if (r.art === "vorne") eintrag.reihen = o.reihen || 1;
    if (r.art === "festerPlatz") {
      if (o.raum !== raum.id) continue; // gilt nur in seinem Raum
      eintrag.seat = nb.index.has(o.platz) ? nb.index.get(o.platz) : -1;
    }
    if (r.art === "moeglichstVorne" || r.art === "rand") eintrag.wie = o.wie || (r.art === "rand" ? "rand" : "vorne");
    (ebene === "hart" ? hart : empf).push(eintrag);
    // Fester Platz: direkt setzen (wenn der Platz nicht schon durch eine Stecknadel belegt ist)
    if (r.art === "festerPlatz" && !eintrag.aus && eintrag.seat >= 0 && fix[p[0]] < 0 && !fix.includes(eintrag.seat)) (fix[p[0]] = eintrag.seat), (fixArt[p[0]] = "fest");
  }
  const w = wuenscheFuer(z, kursId);
  const wunsch = personen.map((id) => (w[id] && !w[id].aus ? w[id].wuensche.map((q) => pi.get(q)).filter((x) => x !== undefined) : []));
  const paareAus = (liste) => liste.map(([a, b]) => [pi.get(a), pi.get(b)]).filter(([a, b]) => a !== undefined && b !== undefined);
  const gut = [];
  const schlecht = [];
  for (const [k, e] of Object.entries(z.sitzpaare || {})) {
    const letzte = e.verlauf && e.verlauf[e.verlauf.length - 1];
    if (!letzte || letzte.bewertung === "neutral") continue;
    const [a, b] = k.split("|");
    (letzte.bewertung === "gut" ? gut : schlecht).push([a, b]);
  }
  // „hat nicht gut geklappt“ mit Regel → schon durch die Regel abgedeckt
  const mitRegel = new Set(regeln.filter((x) => x.regel.art === "nichtNeben").map((x) => paarSchluessel(...x.regel.personen)));
  return {
    S,
    P,
    seatIds: nb.plaetze.map((p) => p.id),
    reihe: nb.reihe,
    letzteReihe: nb.letzteReihe,
    rand: nb.rand,
    gruppenGroesse: nb.gruppenGroesse,
    nebenListe: nb.neben.map((s) => [...s]),
    rel,
    personen,
    namen,
    fix,
    fixArt,
    hart,
    empf,
    wunsch,
    gut: paareAus(gut),
    schlecht: paareAus(schlecht.filter(([a, b]) => !mitRegel.has(paarSchluessel(a, b)))),
    wiederholt: paareAus(letztePaare(z, kursId, raum.id, Number(abwechslung) || 0)),
    frei,
    // Mischungen (Teil J): nur Zahlen, keine Namen. Angaben aus Stammdaten (Geschlecht) und Kurszugehörigkeit (E/G)
    mischen: { geschlecht: !!mischen.geschlecht, niveau: !!mischen.niveau },
    ...mischAngaben(z, kursId, personen),
    gruppeVon: Array.from({ length: S }, (_, s) => {
      let kleinster = s;
      for (let j = 0; j < S; j++) if (rel[s * S + j] & 2 && j < kleinster) kleinster = j;
      return kleinster;
    }),
  };
}

/** Geschlecht (1 = m, 2 = w, 0 = divers/keine Angabe) und Kursniveau (1 = E, 2 = G, 0 = keine Angabe) je Person. */
export function mischAngaben(z, kursId, personen) {
  const k = m.kurs(z, kursId) || {};
  const fest = k.kursart === "E-Kurs" ? "E" : k.kursart === "G-Kurs" ? "G" : null;
  const zu = new Map(m.mitgliedschaften(z, kursId).map((x) => [x.person, x]));
  return {
    geschlecht: personen.map((id) => ({ m: 1, w: 2 })[(m.person(z, id) || {}).geschlecht] || 0),
    niveau: personen.map((id) => ({ E: 1, G: 2 })[fest || (zu.get(id) || {}).niveau] || 0),
  };
}

/** Entwurf (Platz → Person) in Positionen für auswerten(). Personen ohne Platz bekommen Ersatzplätze. */
export function positionenAus(pr, belegung) {
  const index = new Map(pr.seatIds.map((id, i) => [id, i]));
  const pos = new Array(pr.P).fill(-1);
  const pi = new Map(pr.personen.map((id, i) => [id, i]));
  for (const [platz, pid] of Object.entries(belegung || {})) if (pi.has(pid) && index.has(platz)) pos[pi.get(pid)] = index.get(platz);
  let ersatz = pr.S;
  for (let p = 0; p < pr.P; p++) if (pos[p] < 0) pos[p] = ersatz++;
  return pos;
}

/** Positionen zurück in eine Belegung (Platz → Person). */
export function belegungAus(pr, pos) {
  const b = {};
  pos.forEach((s, p) => s >= 0 && s < pr.S && (b[pr.seatIds[s]] = pr.personen[p]));
  return b;
}
