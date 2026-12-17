// ===================================================================
// Die EINE zentrale Notenberechnung.
// Tabelle, Detailansicht, Schülerseite und PDF fragen nur hier nach – keine Ansicht rechnet selbst.
//
//   berechneKurs(z, kursId, zeitraum) → { kurs, zeitraum, von, bis, sekII, bereiche, personen: Map(Person-id → Ergebnis) }
//   Ergebnis je Person: { bereiche: { <id>: Teil }, somi: Teil, schriftlich: Teil, gesamt: Teil, vorschlag, zeugnis, verteilung }
//   Teil: { berechnet, wert, anzahl, details, ueberschrieben: { wert, grund, geaendert } | null }
//
// Grundsätze:
//   • Fehlende Leistungen zählen nie (nie als 6 bzw. 0 Punkte). NB und „nachschreiben“ zählen nicht.
//   • Leere Bereiche zählen nicht; ihr Gewicht wird anteilig auf die übrigen verteilt.
//   • Mündliche Mitarbeit liest die Stufen der Schnellbewertung direkt (keine Kopie):
//     Sek I Notenwert der Stufe (1 · 2 · 2,5 · 3 · 3,5 · 4 · 5), Sek II Punkte laut Einstellung.
//   • Gerundet wird erst bei der Anzeige bzw. beim Zeugnisvorschlag.
// Rein rechnend: speichert nie etwas.
// ===================================================================
import * as m from "./modell.js";
import * as b from "./bewertung.js";
import { jetzt } from "../kern/zeit.js";
import * as li from "./listen.js";

export const ZEITRAEUME = [
  ["q1", "Q1"],
  ["q2", "Q2"],
  ["h1", "1. HJ"],
  ["q3", "Q3"],
  ["q4", "Q4"],
  ["h2", "2. HJ"],
];
/** Wer schreibt Klausuren? Belegungen laut Einstellung (Standard: alle außer GKM). */
export const schreibtKlausur = (z, belegung) => m.klausurBelegungen(z).includes(belegung);
export const SEK1_NOTEN = ["1+", "1", "1−", "2+", "2", "2−", "3+", "3", "3−", "4+", "4", "4−", "5+", "5", "5−", "6"];
export const PUNKTE_ENTSPRECHUNG = ["6", "5−", "5", "5+", "4−", "4", "4+", "3−", "3", "3+", "2−", "2", "2+", "1−", "1", "1+"];
import { STANDARD_SMILEY_PUNKTE } from "./format.js";

const r2 = (x) => Math.round(x * 100) / 100;
const komma = (x, stellen) => x.toFixed(stellen).replace(".", ",");

// ---------- Formate ----------
/** "2+" → 1,7 · "2" → 2,0 · "2−" → 2,3 (auch "2-"). Zahlen bleiben Zahlen. */
export function tendenzZahl(t) {
  if (typeof t === "number") return t;
  const s = String(t || "").trim().replace("-", "−");
  const m1 = s.match(/^([1-6])([+−]?)$/);
  if (!m1) return null;
  const n = Number(m1[1]);
  return m1[2] === "+" ? r2(n - 0.3) : m1[2] === "−" ? r2(n + 0.3) : n;
}

/** Dezimalnote → Tendenz nach der Rundungsregel (x,50 je nach Einstellung). */
export function tendenzAus(x, halbe = "zugunsten") {
  const v = r2(x);
  const unten = Math.floor(v);
  if (Math.abs(v - unten - 0.5) < 1e-9) return halbe === "zugunsten" ? `${unten}−` : `${unten + 1}+`;
  const n = Math.min(6, Math.max(1, Math.round(v)));
  const d = r2(v - n);
  if (d < -0.17) return `${n}+`;
  if (d < 0.17) return `${n}`;
  return n >= 6 ? "6" : `${n}−`;
}

/** Ganze Note (Zeugnisvorschlag Sek I); x,50 je nach Einstellung. */
export function ganzeNote(x, halbe = "zugunsten") {
  const v = r2(x);
  const unten = Math.floor(v);
  if (Math.abs(v - unten - 0.5) < 1e-9) return Math.min(6, Math.max(1, halbe === "zugunsten" ? unten : unten + 1));
  return Math.min(6, Math.max(1, Math.round(v)));
}

/** Ganze Punkte (Zeugnisvorschlag Sek II): kaufmännisch – x,5 nach oben (das ist zugleich „zugunsten“). */
export function ganzePunkte(x) {
  return Math.min(15, Math.max(0, Math.floor(r2(x) + 0.5)));
}

export const entsprechung = (punkte) => PUNKTE_ENTSPRECHUNG[Math.min(15, Math.max(0, Math.round(punkte)))];

/** Anzeigetext eines Werts: Sek I „2− (2,28)“, Sek II „10,4 P. (2−)“. */
export function wertText(sekII, x, halbe) {
  if (x === null || x === undefined) return "";
  return sekII ? `${komma(x, 1)} P. (${entsprechung(ganzePunkte(x))})` : `${tendenzAus(x, halbe)} (${komma(x, 2)})`;
}

/** Kurzform (Tabelle): Sek I „2−“, Sek II „10,4“. */
export function wertKurz(sekII, x, halbe) {
  if (x === null || x === undefined) return "";
  return sekII ? komma(x, 1) : tendenzAus(x, halbe);
}

/** Wert einer eingetragenen Note (oder null, wenn sie nicht zählt). */
export function notenWert(sekII, eintrag) {
  if (!eintrag || eintrag.nb || eintrag.nachschreiben || eintrag.note === null || eintrag.note === undefined || eintrag.note === "") return null;
  return sekII ? Number(eintrag.note) : tendenzZahl(eintrag.note);
}

/** Überschreibungswert (Sek I Tendenz oder Zahl, Sek II Punkte) als Zahl. */
export const ueberschreibungZahl = (sekII, wert) => (sekII ? Number(wert) : tendenzZahl(wert));

// ---------- Zeiträume ----------
export function zeitraumGrenzen(z, kurs, schluessel) {
  const sj = m.schuljahr(z, kurs.schuljahr);
  const zr = b.zeitraeume(sj);
  if (schluessel === "h2" && kurs.noten && kurs.noten.jahr === "jahr") return zr.jahr;
  return zr[schluessel];
}

/** Zeitraum, in dem ein Datum liegt (Quartal oder Halbjahr). */
export function zeitraumAm(sj, iso, { halbjahr = false } = {}) {
  const zr = b.zeitraeume(sj);
  const d = iso < sj.beginn ? sj.beginn : iso > sj.ende ? sj.ende : iso;
  if (halbjahr) return d >= sj.halbjahr2 ? "h2" : "h1";
  return ["q1", "q2", "q3", "q4"].find((q) => zr[q][0] <= d && d <= zr[q][1]) || "q1";
}

// ---------- Berechnung ----------
const cache = new WeakMap();

export function einstellungenNoten(z) {
  const n = (z.einstellungen && z.einstellungen.noten) || {};
  return { halbe: n.halbe === "rechnerisch" ? "rechnerisch" : "zugunsten", smileyPunkte: { ...STANDARD_SMILEY_PUNKTE, ...(n.smileyPunkte || {}) } };
}

/** Punkte einer Stufe (Sek II). Noch nicht umgewandelte Zwischenstufen: Mittel der beiden Nachbarstufen. */
function smileyPunkteVon(punkte, stufe) {
  const alt = b.ALTE_ZWISCHENSTUFEN.find(([k]) => k === stufe);
  if (alt) return (Number(punkte[alt[3].besser]) + Number(punkte[alt[3].schlechter])) / 2;
  return Number(punkte[stufe]);
}

/** Gewichteter Durchschnitt; liefert null, wenn nichts zählt. */
function mittel(liste) {
  const zaehlt = liste.filter((x) => x.wert !== null && x.wert !== undefined && x.gewicht > 0);
  const summe = zaehlt.reduce((n, x) => n + x.gewicht, 0);
  if (!summe) return null;
  return zaehlt.reduce((n, x) => n + x.wert * x.gewicht, 0) / summe;
}

export function berechneKurs(z, kursId, schluessel) {
  let proStand = cache.get(z);
  if (!proStand) {
    proStand = new Map();
    if (Object.isFrozen(z)) cache.set(z, proStand);
  }
  const ck = `${kursId}|${schluessel}`;
  if (proStand.has(ck)) return proStand.get(ck);

  const kurs = m.kurs(z, kursId);
  const sekII = m.istSekII(kurs);
  const vorlage = kurs.noten || { schriftlich: 50, bereiche: [], jahr: "hj2" };
  const { halbe, smileyPunkte } = einstellungenNoten(z);
  const [von, bis] = zeitraumGrenzen(z, kurs, schluessel);
  const bereiche = vorlage.bereiche.filter((x) => !x.ausgeblendet);
  const leistungen = (z.leistungen || []).filter((l) => l.kurs === kursId && l.datum >= von && l.datum <= bis);
  const ueb = ((z.ueberschreibungen || {})[kursId] || {})[schluessel] || {};
  // Notensperren (Nachtrag „Note eingetragen“): eingetragene Noten bleiben, wie sie waren.
  const sperrenKurs = (z.notenSperren || {})[kursId] || {};
  const sperreVon = (sk, pid) => {
    const s0 = (sperrenKurs[sk] || {})[pid];
    return s0 && s0.aktiv ? s0 : null;
  };
  const sjKurs = m.schuljahr(z, kurs.schuljahr);
  const zrAlle = sjKurs ? b.zeitraeume(sjKurs) : {};
  // Halbjahr/Schuljahr: für gesperrte Quartale gelten die Einträge aus dem Schnappschuss (Folgeberechnung)
  const quartaleImZeitraum = ["q1", "q2", "q3", "q4"].filter((q) => zrAlle[q] && zrAlle[q][0] >= von && zrAlle[q][1] <= bis && q !== schluessel);
  const zeugnisJahr = schluessel === "h1" || schluessel === "h2" ? ((z.zeugnis || {})[kursId] || {})[schluessel] || {} : null;

  // Mündliche Mitarbeit: Stufen der Schnellbewertung direkt lesen
  const stufen = new Map();
  for (const e of b.eintraegeDesKurses(z, kursId, von, bis)) {
    if (b.istAusgefallen(e, null, z) || b.ohneMitarbeit(e)) continue;
    for (const [pid, p] of Object.entries(e.eintraege)) {
      if (!p.leistung || b.fehlt(p) || !(String(p.leistung) in b.STUFEN_WERT)) continue;
      if (!stufen.has(pid)) stufen.set(pid, []);
      stufen.get(pid).push({ stufe: String(p.leistung), datum: e.datum, kennung: e.kennung || `${e.datum}|${(e.stunden || []).join("-")}` });
    }
  }

  const zugehoerigkeit = new Map(m.mitgliedschaften(z, kursId).map((zu) => [zu.person, zu]));
  const personen = new Map();

  function teil(pid, teilId, berechnet, extra = {}) {
    const u = (ueb[pid] || {})[teilId];
    const ergebnis = { berechnet, wert: berechnet, ueberschrieben: null, ...extra };
    if (u) {
      const geaendert = u.berechnet !== wertKurz(sekII, berechnet, halbe);
      ergebnis.ueberschrieben = { wert: u.wert, grund: u.grund || "", geaendert, damals: u.berechnet };
      ergebnis.wert = ueberschreibungZahl(sekII, u.wert);
    }
    return ergebnis;
  }

  for (const pid of zugehoerigkeit.keys()) {
    const ergebnisBereiche = {};
    // Gesperrte Quartale: mit Schnappschuss (eingetragen) oder übernommen (bereits vergebene Note, ohne Einzeleinträge)
    const gesperrteQ = quartaleImZeitraum.map((q) => [q, sperreVon(q, pid)]).filter(([, x]) => x && (x.schnappschuss || x.uebernommen));
    const uebernommeneQ = gesperrteQ.filter(([, x]) => x.uebernommen && !x.schnappschuss);
    const inGesperrt = (datum) => gesperrteQ.some(([q]) => zrAlle[q][0] <= datum && datum <= zrAlle[q][1]);
    const schnapp = (art) => gesperrteQ.flatMap(([, x]) => (x.schnappschuss && x.schnappschuss[art]) || []);
    const leistungDetail = (l) => ({ id: l.id, datum: l.datum, bereich: l.bereich, titel: l.titel, gewicht: l.gewicht || 1, wert: notenWert(sekII, (l.eintraege || {})[pid]), eintrag: (l.eintraege || {})[pid] || null });
    const leistungDetails = (bereichId) => [
      ...leistungen.filter((l) => l.bereich === bereichId && !inGesperrt(l.datum)).map(leistungDetail),
      ...schnapp("leistungen").filter((x) => x.bereich === bereichId).map((x) => ({ ...x, wert: notenWert(sekII, x.eintrag), ausSperre: true })),
    ];
    for (const bereich of bereiche) {
      if (bereich.art === "muendlich") {
        const liste = [...(stufen.get(pid) || []).filter((s0) => !inGesperrt(s0.datum)), ...schnapp("muendlich")];
        const werte = liste.map((s) => (sekII ? smileyPunkteVon(smileyPunkte, s.stufe) : b.STUFEN_WERT[s.stufe]));
        const wert = werte.length ? werte.reduce((n, x) => n + x, 0) / werte.length : null;
        ergebnisBereiche[bereich.id] = teil(pid, bereich.id, wert, {
          anzahl: werte.length,
          wenigGrundlage: werte.length > 0 && werte.length < 3,
          details: liste.map((s, i) => ({ titel: `Schnellbewertung ${m.tagMonat(s.datum)}`, stufe: s.stufe, datum: s.datum, kennung: s.kennung, wert: werte[i], gewicht: 1 })),
        });
      } else if (bereich.art === "eva") {
        // EVA / OLZ / Hausaufgaben (Auftrag 14): direkt aus den Listeneinträgen, über die EINE Erfüllungsberechnung
        const live = li.erfuellung(z, kursId, pid, von, bis, { ohneQuartale: gesperrteQ.map(([q]) => q) });
        const evaRoh = [...live.details.map((d) => ({ liste: d.liste.id, spalte: d.spalte.id, anteil: d.anteil, gewicht: d.gewicht, titel: `${d.liste.titel}${d.liste.spalten.length > 1 ? ` · ${d.spalte.titel}` : ""}` })), ...schnapp("eva")];
        const summeG = evaRoh.reduce((n, d) => n + d.gewicht, 0);
        const quote = summeG ? evaRoh.reduce((n, d) => n + d.anteil * d.gewicht, 0) / summeG : null;
        const ef = { quote, notenwert: quote === null ? null : li.notenwertAus(quote), anzahl: evaRoh.length };
        const wertAus = (notenwert) => (notenwert === null ? null : sekII ? li.punkteAus(notenwert) : notenwert);
        ergebnisBereiche[bereich.id] = teil(pid, bereich.id, wertAus(ef.notenwert), {
          anzahl: ef.anzahl,
          quote: ef.quote,
          evaRoh,
          details: evaRoh.map((d) => ({ titel: `${d.titel} (${Math.round(d.anteil * 100)} %)`, liste: d.liste, spalte: d.spalte, gewicht: d.gewicht, wert: wertAus(li.notenwertAus(d.anteil)) })),
        });
      } else {
        const details = leistungDetails(bereich.id);
        ergebnisBereiche[bereich.id] = teil(pid, bereich.id, mittel(details), { anzahl: details.filter((d) => d.wert !== null).length, details });
      }
    }

    // Sonstige Mitarbeit: nur Bereiche mit Note; Gewicht anteilig verteilt
    const aktiv = bereiche.filter((x) => ergebnisBereiche[x.id].wert !== null && ergebnisBereiche[x.id].wert !== undefined);
    let summeProzent = aktiv.reduce((n, x) => n + (Number(x.prozent) || 0), 0);
    const gleich = summeProzent === 0;
    if (gleich) summeProzent = aktiv.length;
    const verteilung = bereiche.map((x) => ({
      id: x.id,
      name: x.name,
      gesetzt: Number(x.prozent) || 0,
      wirklich: aktiv.includes(x) ? ((gleich ? 1 : Number(x.prozent) || 0) / (summeProzent || 1)) * 100 : 0,
      zaehlt: aktiv.includes(x),
    }));
    const somiWert = aktiv.length ? aktiv.reduce((n, x) => n + ergebnisBereiche[x.id].wert * ((gleich ? 1 : Number(x.prozent) || 0) / summeProzent), 0) : null;
    const somi = teil(pid, "somi", somiWert);

    // Schriftlich (Sek II: nur mit schriftlicher Belegung)
    const belegung = (zugehoerigkeit.get(pid) || {}).belegung;
    const schriftlichZaehlt = (Number(vorlage.schriftlich) || 0) > 0 && (!sekII || schreibtKlausur(z, belegung));
    const schriftDetails = schriftlichZaehlt ? leistungDetails("schriftlich") : [];
    const schriftlich = teil(pid, "schriftlich", schriftlichZaehlt ? mittel(schriftDetails) : null, { anzahl: schriftDetails.filter((d) => d.wert !== null).length, details: schriftDetails, zaehlt: schriftlichZaehlt });

    // Gesamt
    const anteil = schriftlichZaehlt ? (Number(vorlage.schriftlich) || 0) / 100 : 0;
    let gesamtWert = null;
    let vorlaeufig = false;
    let ohneSomi = false;
    const s = schriftlich.wert;
    const o = somi.wert;
    if (anteil === 0) gesamtWert = o;
    else if (s === null || s === undefined) {
      gesamtWert = o;
      vorlaeufig = o !== null;
    } else if (o === null || o === undefined) {
      gesamtWert = s;
      ohneSomi = true;
    } else gesamtWert = anteil * s + (1 - anteil) * o;
    // Übernommene Quartalsnote (bereits vergeben): Halbjahr = Durchschnitt aus übernommenen Quartalsnoten und der
    // berechneten Note der übrigen Quartale (gibt es dort noch keine Noten, gilt die übernommene allein)
    let ausUebernahme = null;
    if (uebernommeneQ.length) {
      const werte = uebernommeneQ.map(([, x]) => x.wert);
      if (gesamtWert !== null && gesamtWert !== undefined) werte.push(gesamtWert);
      ausUebernahme = { quartale: uebernommeneQ.map(([q]) => q), rest: gesamtWert };
      gesamtWert = werte.reduce((a0, x) => a0 + x, 0) / werte.length;
    }
    const gesamt = teil(pid, "gesamt", gesamtWert, { vorlaeufig, ohneSomi, anteilSchriftlich: anteil * 100, ausUebernahme });

    let vorschlag = zeugnisJahr && gesamt.wert !== null && gesamt.wert !== undefined ? (sekII ? ganzePunkte(gesamt.wert) : ganzeNote(gesamt.wert, halbe)) : null;
    let zeugnis = zeugnisJahr && zeugnisJahr[pid] !== undefined ? zeugnisJahr[pid] : null;

    // Diese Note ist eingetragen (gesperrt): angezeigt und weiterverwendet wird die gesperrte Note.
    // Die aktuelle Berechnung bleibt als „aktuell“ erhalten (Hinweis nur für die Lehrkraft).
    const sperre = sperreVon(schluessel, pid);
    let gesperrt = null;
    if (sperre) {
      const aktuellText = gesamt.ueberschrieben ? String(gesamt.ueberschrieben.wert) : wertKurz(sekII, gesamt.wert, halbe);
      gesperrt = { anzeige: sperre.anzeige, wert: sperre.wert, zeugnis: sperre.zeugnis ?? null, datum: sperre.datum, uebernommen: !!sperre.uebernommen, aktuell: aktuellText, aktuellZeugnis: zeugnis, abweichung: !sperre.uebernommen && (aktuellText !== sperre.anzeige || (sperre.zeugnis ?? null) !== (zeugnis ?? null)) };
      gesamt.wertAktuell = gesamt.wert;
      gesamt.wert = sperre.wert;
      gesamt.gesperrt = gesperrt;
      if (zeugnisJahr) {
        zeugnis = sperre.zeugnis ?? null;
        vorschlag = sperre.vorschlag ?? vorschlag;
      }
    }

    personen.set(pid, { bereiche: ergebnisBereiche, somi, schriftlich, gesamt, vorschlag, zeugnis, verteilung, belegung, gesperrt });
  }

  const ergebnis = { kurs, zeitraum: schluessel, von, bis, sekII, halbe, bereiche, leistungen, personen };
  proStand.set(ck, ergebnis);
  return ergebnis;
}

/** Ergebnis einer Person in einem Kurs. */
export function ergebnisFuer(z, kursId, schluessel, pid) {
  return berechneKurs(z, kursId, schluessel).personen.get(pid) || null;
}

// ---------- Wer schreibt eine schriftliche Leistung mit? (die EINE Stelle) ----------
/**
 * Sek I: alle aktuellen Kursmitglieder. Sek II: nur Belegungen, die laut Einstellung Klausuren schreiben (Standard: alle außer GKM).
 * → { mit: [Person], belegungFehlt: [Person], muendlich: [Person] } (jeweils alphabetisch)
 * Genutzt von der Schnelleingabe (Auftrag 5) und vom Korrekturtracker (Auftrag 7).
 */
export function schriftlichTeilnehmer(z, kursId) {
  const kurs = m.kurs(z, kursId);
  const ergebnis = { mit: [], belegungFehlt: [], muendlich: [] };
  if (!kurs) return ergebnis;
  const sekII = m.istSekII(kurs);
  const zus = m.mitgliedschaften(z, kursId);
  for (const p of m.personenSortiert(zus.map((zu) => m.person(z, zu.person)).filter(Boolean))) {
    const belegung = (zus.find((zu) => zu.person === p.id) || {}).belegung;
    if (!sekII || schreibtKlausur(z, belegung)) ergebnis.mit.push(p);
    else if (!belegung) ergebnis.belegungFehlt.push(p);
    else ergebnis.muendlich.push(p);
  }
  return ergebnis;
}

// ---------- Eine Note bzw. NB / nachschreiben ändern (die EINE Schreibstelle) ----------
/**
 * Ändert den Eintrag einer Person in einer Leistung (auf der bearbeitbaren Kopie in tresor.aendern).
 * aenderung: { note, nb, nachschreiben, notiz, … } – null/false/"" entfernt eine Angabe.
 * Wird eine Note für jemanden mit „nachschreiben“ eingetragen, endet „nachschreiben“ und der Vermerk
 * „nachgeschrieben“ bleibt. Wird bei einer verfolgten Korrektur die Note entfernt, gilt die Person als „angefangen“.
 */
export function eintragSetzen(leistung, pid, aenderung) {
  leistung.eintraege = leistung.eintraege || {};
  const alt = leistung.eintraege[pid] || {};
  const neu = { ...alt, ...aenderung };
  for (const [schl, w] of Object.entries(neu)) if (w === null || w === false || w === "" || w === undefined) delete neu[schl];
  const hatNote = neu.note !== undefined;
  const hatteNote = alt.note !== undefined && alt.note !== null && alt.note !== "";
  if (hatNote) {
    if (alt.nachschreiben) neu.korrektur = { ...(neu.korrektur || {}), nachgeschrieben: true };
    delete neu.nachschreiben;
  }
  if (leistung.korrektur && hatteNote && !hatNote && "note" in aenderung && !neu.nb && !neu.nachschreiben) neu.korrektur = { ...(neu.korrektur || {}), angefangen: true };
  if (neu.nb || neu.nachschreiben) {
    // NB bzw. nachschreiben: kein „angefangen“, keine Aufgabenpunkte-Note
    if (neu.korrektur) {
      neu.korrektur = { ...neu.korrektur };
      delete neu.korrektur.angefangen;
    }
  }
  // Zeitpunkt der ersten Note bzw. NB/nachschreiben (Reihenfolge der Sterne in der Sternen-Karte, Auftrag 13).
  // Bleibt beim Ändern der Note erhalten; ohne Note/NB/nachschreiben entfällt er.
  const markiert = (x) => (x.note !== undefined && x.note !== null && x.note !== "") || !!x.nb || !!x.nachschreiben;
  if (markiert(neu)) {
    if (!markiert(alt) || !alt.benotet) neu.benotet = alt.benotet && markiert(alt) ? alt.benotet : jetzt().toISOString();
  } else delete neu.benotet;
  if (neu.korrektur && !Object.keys(neu.korrektur).some((k) => neu.korrektur[k] !== undefined && neu.korrektur[k] !== false && !(typeof neu.korrektur[k] === "object" && neu.korrektur[k] && !Object.keys(neu.korrektur[k]).length))) delete neu.korrektur;
  if (Object.keys(neu).length) leistung.eintraege[pid] = neu;
  else delete leistung.eintraege[pid];
  return neu;
}

/** Offene Einträge eines Kurses („nachschreiben“). */
export function offeneNachschreiben(z, kursId) {
  let n = 0;
  for (const l of z.leistungen || []) if (l.kurs === kursId) for (const e of Object.values(l.eintraege || {})) if (e.nachschreiben && (e.note === undefined || e.note === null || e.note === "")) n += 1;
  return n;
}

/** In welche Spalte des Notenspiegels gehört ein Wert? */
export const spiegelReihe = (sekII, w) => (sekII ? (w >= 13 ? "15–13" : w >= 10 ? "12–10" : w >= 7 ? "9–7" : w >= 4 ? "6–4" : w >= 1 ? "3–1" : "0") : String(Math.min(6, Math.max(1, Math.round(w)))));

/** Notenspiegel und Durchschnitt einer Leistung. */
export function notenspiegel(z, leistung) {
  const kurs = m.kurs(z, leistung.kurs);
  const sekII = m.istSekII(kurs);
  const werte = Object.values(leistung.eintraege || {}).map((e) => notenWert(sekII, e)).filter((x) => x !== null);
  const spiegel = new Map();
  for (const w of werte) {
    const k = spiegelReihe(sekII, w);
    spiegel.set(k, (spiegel.get(k) || 0) + 1);
  }
  const reihen = sekII ? ["15–13", "12–10", "9–7", "6–4", "3–1", "0"] : ["1", "2", "3", "4", "5", "6"];
  return { reihen: reihen.map((r) => [r, spiegel.get(r) || 0]), durchschnitt: werte.length ? werte.reduce((n, x) => n + x, 0) / werte.length : null, anzahl: werte.length, sekII };
}
