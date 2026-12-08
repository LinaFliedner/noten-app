// ===================================================================
// Sitzplan-Vorschlag – reine Rechnung (läuft im Hintergrund in einem Web Worker, siehe
// funktionen/vorschlag-worker.js). Keine Daten, kein Speichern, keine Namen in Fehlermeldungen.
//
// Eingabe ist ein „Problem“ (gebaut in sitzregeln.problemBauen):
//   S Plätze (+ Ersatzplätze „ohne Platz“, falls mehr Personen als Plätze), P Personen,
//   rel[i*S+j]: 1 = nebeneinander, 2 = gleiche Tischgruppe, 4 = in der Nähe,
//   fix[p]: fester Platz-Index oder -1, hart[], empf[], wunsch[p] = [q…], gut/schlecht/wiederholt: [[p, q]]
//
// auswerten() ist die EINE Regelprüfung (Vorschlag, Erklärung und Hinweise im Editor).
// Rangfolge streng (lexikografisch): harte Regeln → Empfehlungen → Wünsche → Erfahrung/Abwechslung → freie Plätze.
// ===================================================================

const STUFE_BITS = { neben: 1, gruppe: 1 | 2, naehe: 1 | 4 };

/** Zufallszahlen mit Startwert (für „Neuer Vorschlag“ und für Tests wiederholbar). */
export function zufall(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bewertet eine Verteilung. pos[p] = Platz-Index (< S) oder Ersatzplatz (≥ S = ohne Platz).
 * details = true liefert zusätzlich die betroffenen Regeln, Personen und Paare (für die Erklärung).
 */
export function auswerten(pr, pos, details = false) {
  const S = pr.S;
  const sitzt = (p) => pos[p] >= 0 && pos[p] < S;
  const rel = (p, q) => (sitzt(p) && sitzt(q) ? pr.rel[pos[p] * S + pos[q]] : 0);
  const belegt = new Int32Array(S).fill(-1);
  for (let p = 0; p < pr.P; p++) if (sitzt(p)) belegt[pos[p]] = p;

  // 1. Harte Regeln
  const hartVerletzt = [];
  for (const r of pr.hart) {
    if (r.aus) continue;
    let verletzt = false;
    const [a, b] = r.p;
    if (r.art === "nichtNeben") verletzt = (rel(a, b) & STUFE_BITS[r.stufe || "neben"]) !== 0;
    else if (r.art === "vorne") verletzt = !sitzt(a) || pr.reihe[pos[a]] > (r.reihen || 1);
    else if (r.art === "festerPlatz") verletzt = r.seat >= 0 && pos[a] !== r.seat;
    else if (r.art === "platzFrei") verletzt = sitzt(a) && pr.nebenListe[pos[a]].some((j) => belegt[j] >= 0);
    if (verletzt) hartVerletzt.push(r);
  }

  // 2. Pädagogische Empfehlungen
  const empfOffen = [];
  for (const r of pr.empf) {
    if (r.aus) continue;
    const [a, b] = r.p;
    let ok = true;
    if (r.art === "moeglichstNeben") ok = (rel(a, b) & 1) !== 0;
    else if (r.art === "moeglichstVorne") ok = sitzt(a) && (r.wie === "nichtHinten" ? pr.letzteReihe === 1 || pr.reihe[pos[a]] < pr.letzteReihe : pr.reihe[pos[a]] <= 2);
    else if (r.art === "rand") ok = sitzt(a) && (r.wie === "keineGruppe" ? pr.gruppenGroesse[pos[a]] === 1 : pr.rand[pos[a]]);
    if (!ok) empfOffen.push(r);
  }

  // 3. Wünsche (gegenseitige etwas stärker; jede Person mit mindestens einem erfüllten Wunsch zählt viel)
  let wunschGesamt = 0;
  let wunschErfuellt = 0;
  let mitEinem = 0;
  let wunschPunkte = 0;
  const ohneWunsch = [];
  for (let p = 0; p < pr.P; p++) {
    const ws = pr.wunsch[p];
    if (!ws || !ws.length) continue;
    let erfuellt = 0;
    for (const q of ws) {
      wunschGesamt += 1;
      if (rel(p, q) & 1) {
        erfuellt += 1;
        wunschPunkte += pr.wunsch[q] && pr.wunsch[q].includes(p) ? 1.5 : 1;
      }
    }
    wunschErfuellt += erfuellt;
    if (erfuellt) mitEinem += 1;
    else ohneWunsch.push(p);
  }

  // 4. Erfahrungen und Abwechslung
  const wiederholt = pr.wiederholt.filter(([a, b]) => rel(a, b) & 1);
  const gut = pr.gut.filter(([a, b]) => rel(a, b) & 1).length;
  const schlecht = pr.schlecht.filter(([a, b]) => rel(a, b) & 1).length;

  // 5. Freie Plätze verteilen
  let frei = 0;
  if (pr.frei === "hinten") for (let s = 0; s < S; s++) frei += belegt[s] >= 0 ? pr.reihe[s] : 0;
  else if (pr.frei === "rand") for (let s = 0; s < S; s++) frei += belegt[s] < 0 && !pr.rand[s] ? 1 : 0;
  else for (let s = 0; s < S; s++) if (belegt[s] < 0) for (const j of pr.nebenListe[s]) if (j > s && belegt[j] < 0) frei += 1;

  // Mischungen (Auftrag 16, Teil J) – nach den Regeln aus Auftrag 8, vor Wünschen und Zufall
  const misch = mischKosten(pr, pos, sitzt, belegt);

  const tupel = [hartVerletzt.length, empfOffen.length, misch, -(mitEinem * 100 + wunschPunkte), wiederholt.length * 2 + schlecht - gut, frei];
  if (!details) return { tupel };
  return { tupel, hartVerletzt, empfOffen, wunsch: { gesamt: wunschGesamt, erfuellt: wunschErfuellt, mitEinem, ohne: ohneWunsch, personenMitWunsch: mitEinem + ohneWunsch.length }, wiederholt, gut, schlecht };
}

/**
 * Mischungs-Kosten: Jungen/Mädchen = Anzahl gleichgeschlechtlicher Nachbarpaare (nur m/w zählt);
 * E/G = Tische (Tischgruppen) mit mindestens zwei Personen mit Angabe, die nicht gemischt sind.
 * „divers“ und „keine Angabe“ zählen nie als Verstoß.
 */
export function mischKosten(pr, pos, sitzt = (p) => pos[p] >= 0 && pos[p] < pr.S, belegt = null) {
  const m = pr.mischen || {};
  if (!m.geschlecht && !m.niveau) return 0;
  let kosten = 0;
  const S = pr.S;
  if (m.geschlecht) for (let p = 0; p < pr.P; p++) {
    const g = pr.geschlecht[p];
    if (!g || !sitzt(p)) continue;
    for (let q = p + 1; q < pr.P; q++) if (pr.geschlecht[q] === g && sitzt(q) && pr.rel[pos[p] * S + pos[q]] & 1) kosten += 1;
  }
  if (m.niveau) {
    const gruppen = new Map();
    for (let p = 0; p < pr.P; p++) {
      if (!pr.niveau[p] || !sitzt(p)) continue;
      const gid = pr.gruppeVon[pos[p]];
      if (!gruppen.has(gid)) gruppen.set(gid, new Set());
      gruppen.get(gid).add(pr.niveau[p]);
    }
    const anzahl = new Map();
    for (let p = 0; p < pr.P; p++) if (pr.niveau[p] && sitzt(p)) anzahl.set(pr.gruppeVon[pos[p]], (anzahl.get(pr.gruppeVon[pos[p]]) || 0) + 1);
    for (const [gid, set] of gruppen) if ((anzahl.get(gid) || 0) >= 2 && set.size < 2) kosten += 1;
  }
  void belegt;
  return kosten;
}

/**
 * Rückmeldung unter dem Ergebnis: { gemischt, tische, ohneAngabe } – Tische (Tischgruppen) mit mindestens
 * zwei Personen; gemischt = keine gleichgeschlechtlichen Nachbarn (wenn gewählt) und E und G vertreten (wenn gewählt).
 */
export function mischBericht(pr, pos) {
  const m = pr.mischen || {};
  const S = pr.S;
  const sitzt = (p) => pos[p] >= 0 && pos[p] < S;
  const gruppen = new Map();
  for (let p = 0; p < pr.P; p++) if (sitzt(p)) {
    const gid = pr.gruppeVon[pos[p]];
    if (!gruppen.has(gid)) gruppen.set(gid, []);
    gruppen.get(gid).push(p);
  }
  let tische = 0;
  let gemischt = 0;
  for (const leute of gruppen.values()) {
    if (leute.length < 2) continue;
    tische += 1;
    let ok = true;
    if (m.geschlecht)
      for (let i = 0; i < leute.length && ok; i++)
        for (let j = i + 1; j < leute.length; j++) {
          const [a, b] = [leute[i], leute[j]];
          if (pr.geschlecht[a] && pr.geschlecht[a] === pr.geschlecht[b] && pr.rel[pos[a] * S + pos[b]] & 1) ok = false;
        }
    if (m.niveau && ok) {
      const mit = leute.filter((p) => pr.niveau[p]);
      if (mit.length >= 2 && new Set(mit.map((p) => pr.niveau[p])).size < 2) ok = false;
    }
    if (ok) gemischt += 1;
  }
  let ohneAngabe = 0;
  for (let p = 0; p < pr.P; p++) if ((m.geschlecht && !pr.geschlecht[p]) || (m.niveau && !pr.niveau[p])) ohneAngabe += 1;
  return { gemischt, tische, ohneAngabe };
}

/** a besser als b? (-1 besser, 0 gleich, 1 schlechter) */
export function vergleich(a, b) {
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] < b[i] ? -1 : 1;
  return 0;
}

/**
 * Vorab-Prüfung: Sind die harten Regeln überhaupt erfüllbar? → [{ regeln: [Regel-ids], text }]
 * (Die Texte enthalten Namen nur zur Anzeige im Editor – sie werden nie protokolliert.)
 */
export function machbarkeit(pr) {
  const gruende = [];
  const aktiv = pr.hart.filter((r) => !r.aus);
  // vorne
  for (const n of [1, 2]) {
    const regeln = aktiv.filter((r) => r.art === "vorne" && (r.reihen || 1) <= n);
    const plaetze = pr.reihe.filter((x) => x <= n).length;
    const fremdFixiert = pr.fix.filter((s, p) => s >= 0 && s < pr.S && pr.reihe[s] <= n && !regeln.some((r) => r.p[0] === p)).length;
    if (regeln.length > plaetze - fremdFixiert) {
      const wo = n === 1 ? "in der ersten Reihe" : "in den ersten beiden Reihen";
      gruende.push({ regeln: regeln.map((r) => r.id), text: `Es gibt nur ${plaetze - fremdFixiert} ${plaetze - fremdFixiert === 1 ? "freien Platz" : "freie Plätze"} ${wo}, aber ${regeln.length} Personen sollen dort sitzen.` });
      break;
    }
  }
  // feste Plätze
  const festeNach = new Map();
  for (const r of aktiv.filter((x) => x.art === "festerPlatz" && x.seat >= 0)) {
    if (!festeNach.has(r.seat)) festeNach.set(r.seat, []);
    festeNach.get(r.seat).push(r);
  }
  for (const [seat, regeln] of festeNach) {
    if (regeln.length > 1) gruende.push({ regeln: regeln.map((r) => r.id), text: `${regeln.map((r) => pr.namen[r.p[0]]).join(" und ")} haben denselben festen Platz.` });
    const fixiert = pr.fix.findIndex((s, p) => s === seat && pr.fixArt[p] === "nadel" && !regeln.some((r) => r.p[0] === p));
    if (fixiert >= 0) gruende.push({ regeln: regeln.map((r) => r.id), text: `Auf dem festen Platz von ${pr.namen[regeln[0].p[0]]} sitzt eine fixierte Person (${pr.namen[fixiert]}).` });
  }
  // Platz frei lassen
  const frei = aktiv.filter((r) => r.art === "platzFrei");
  if (frei.length && pr.P + frei.length > pr.S)
    gruende.push({ regeln: frei.map((r) => r.id), text: `Mit ${pr.P} Personen und ${pr.S} Plätzen kann neben ${frei.map((r) => pr.namen[r.p[0]]).join(" und ")} kein Platz frei bleiben.` });
  // zwei fixierte Personen, die nicht nebeneinander sitzen dürfen
  for (const r of aktiv.filter((x) => x.art === "nichtNeben")) {
    const [a, b] = r.p;
    if (pr.fixArt[a] === "nadel" && pr.fixArt[b] === "nadel" && pr.fix[a] < pr.S && pr.fix[b] < pr.S && pr.rel[pr.fix[a] * pr.S + pr.fix[b]] & STUFE_BITS[r.stufe || "neben"])
      gruende.push({ regeln: [r.id], text: `${pr.namen[a]} und ${pr.namen[b]} sind beide fixiert und sitzen zu nah beieinander.` });
  }
  return gruende;
}

/**
 * Sucht eine gute Verteilung: zufälliger Start, dann viele kleine Tauschversuche. Ein Tausch bleibt nur,
 * wenn das Ergebnis nach der strengen Rangfolge nicht schlechter wird. Mehrere Neustarts, das beste zählt.
 * → { pos, tupel, iterationen, ms }
 */
export function suchen(pr, { seed = 1, zeitMs = 1500, maxIterationen = 400000 } = {}) {
  const r = zufall(seed);
  const start = Date.now();
  const slots = pr.S + Math.max(0, pr.P - pr.S);
  const fest = new Set(pr.fix.filter((s) => s >= 0));
  const beweglich = [];
  for (let p = 0; p < pr.P; p++) if (pr.fix[p] < 0) beweglich.push(p);
  const freieSlots = [];
  for (let s = 0; s < slots; s++) if (!fest.has(s)) freieSlots.push(s);

  let best = null;
  let bestTupel = null;
  let iterationen = 0;
  while (iterationen < maxIterationen && Date.now() - start < zeitMs) {
    // Neustart: zufällige Verteilung der beweglichen Personen
    const pos = new Int32Array(pr.P).fill(-1);
    for (let p = 0; p < pr.P; p++) if (pr.fix[p] >= 0) pos[p] = pr.fix[p];
    const gemischt = [...freieSlots];
    for (let i = gemischt.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [gemischt[i], gemischt[j]] = [gemischt[j], gemischt[i]];
    }
    // Ersatzplätze (ohne Platz) zuletzt, damit möglichst alle sitzen
    gemischt.sort((a, b) => (a >= pr.S) - (b >= pr.S));
    beweglich.forEach((p, i) => (pos[p] = gemischt[i]));
    const inhaber = new Int32Array(slots).fill(-1);
    for (let p = 0; p < pr.P; p++) if (pos[p] >= 0) inhaber[pos[p]] = p;
    let aktuell = auswerten(pr, pos).tupel;
    let rundeBest = aktuell;
    let rundePos = Int32Array.from(pos);
    let ohneBesserung = 0;
    let schritt = 0;
    // Phase 1: erkunden (unten darf es kurz schlechter werden), Phase 2: strenge Feinarbeit (nur Verbesserungen)
    const ERKUNDEN = 6000;
    while (iterationen < maxIterationen && (schritt < ERKUNDEN || ohneBesserung < 2500)) {
      iterationen += 1;
      schritt += 1;
      if (schritt === ERKUNDEN) {
        // Feinarbeit startet beim besten bisher gefundenen Stand
        aktuell = rundeBest;
        pos.set(rundePos);
        inhaber.fill(-1);
        for (let x = 0; x < pr.P; x++) if (pos[x] >= 0) inhaber[pos[x]] = x;
        ohneBesserung = 0;
      }
      if ((iterationen & 1023) === 0 && Date.now() - start > zeitMs) break;
      if (!beweglich.length || freieSlots.length < 2) break;
      const p = beweglich[Math.floor(r() * beweglich.length)];
      const ziel = freieSlots[Math.floor(r() * freieSlots.length)];
      const von = pos[p];
      if (ziel === von) continue;
      const q = inhaber[ziel];
      // tauschen (q kann -1 sein: freier Platz)
      pos[p] = ziel;
      inhaber[ziel] = p;
      inhaber[von] = q;
      if (q >= 0) pos[q] = von;
      const neu = auswerten(pr, pos).tupel;
      const v = vergleich(neu, aktuell);
      // Strenge Rangfolge: Bei harten Regeln und Empfehlungen nie verschlechtern. Darunter (Wünsche,
      // Abwechslung, freie Plätze) darf ein Schritt kurz schlechter sein – mit sinkender Wahrscheinlichkeit –,
      // damit die Suche aus Sackgassen herausfindet. Das beste Ergebnis wird immer gemerkt.
      let annehmen = v <= 0;
      if (!annehmen && schritt < ERKUNDEN && neu[0] === aktuell[0] && neu[1] === aktuell[1]) {
        const temperatur = Math.max(0.2, 30 * Math.exp(-schritt / 1200));
        const delta = neu[2] - aktuell[2] + 0.5 * (neu[3] - aktuell[3]) + 0.5 * (neu[4] - aktuell[4]);
        annehmen = r() < Math.exp(-Math.max(0, delta) / temperatur);
      }
      if (annehmen) {
        aktuell = neu;
        if (vergleich(neu, rundeBest) < 0) {
          rundeBest = neu;
          rundePos = Int32Array.from(pos);
          ohneBesserung = 0;
        } else ohneBesserung += 1;
      } else {
        pos[p] = von;
        inhaber[von] = p;
        inhaber[ziel] = q;
        if (q >= 0) pos[q] = ziel;
        ohneBesserung += 1;
      }
    }
    aktuell = rundeBest;
    pos.set(rundePos);
    if (!bestTupel || vergleich(aktuell, bestTupel) < 0) {
      bestTupel = aktuell;
      best = Int32Array.from(pos);
    }
    if (!beweglich.length || freieSlots.length < 2) break; // nichts zu verschieben
  }
  return { pos: Array.from(best || []), tupel: bestTupel, iterationen, ms: Date.now() - start };
}
