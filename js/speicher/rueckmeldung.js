// ===================================================================
// Rückmeldung für die Notenbesprechung (Nachtrag 09.12.) – feste Sätze aus dem Katalog, KEINE Textgenerierung.
//
// Drei Bereiche: gut („Das klappt schon gut“), noch („Das klappt noch nicht“), tipp („So kannst du dich verbessern“).
// Quellen: Bemerkungen (Bibliothek: rmSatz / rmTipp), Daten aus der Schnellbewertung (Smileys, „Material fehlt“),
// Listen (Hausaufgaben, EVA/OLZ) und TPU (Satz aus dem TPU-Nachtrag). Je Bereich höchstens 3 Sätze.
// Auswahl der Lehrkraft: z.rueckmeldungen["<Person>|<Kurs>|<Zeitraum>"] = { gut: [Satz], noch: [Satz], tipp: [Satz], geaendert }
//   Satz = { schluessel, text, an, eigen? }
// Rein rechnend bis auf auswahlSetzen (innerhalb von tresor.aendern). Keine Namen oder Noten in Logs.
// ===================================================================
import * as fz from "./fehlzeiten.js";
import * as b from "./bewertung.js";
import * as bo from "./beobachtungen.js";
import * as li from "./listen.js";
import * as tpu from "./tpu.js";

export const BEREICHE = [
  ["gut", "Das klappt schon gut", "+"],
  ["noch", "Das klappt noch nicht", "−"],
  ["tipp", "So kannst du dich verbessern", "→"],
];
export const NEUTRAL = "Du bist im Unterricht dabei und bringst dich ein.";
export const MAX = 3;

// Datenbasierte Sätze (bearbeitbar in den Einstellungen: einstellungen.rueckmeldung.daten[id] = { satz, tipp })
export const DATEN_SAETZE = {
  mitarbeitGut: { bereich: "gut", satz: "Du arbeitest im Unterricht regelmäßig gut mit.", tipp: "", name: "Mitarbeit gut" },
  mitarbeitSchwach: { bereich: "noch", satz: "Deine Mitarbeit im Unterricht ist noch ausbaufähig.", tipp: "Nimm dir für jede Stunde ein kleines Ziel vor, z. B. eine Aufgabe ganz zu schaffen oder dich zweimal zu melden.", name: "Mitarbeit ausbaufähig" },
  mitarbeitBesser: { bereich: "gut", satz: "Deine Mitarbeit hat sich in letzter Zeit deutlich verbessert.", tipp: "", name: "Mitarbeit verbessert" },
  mitarbeitSchlechter: { bereich: "noch", satz: "Deine Mitarbeit ist in letzter Zeit schwächer geworden.", tipp: "Überlege, was dir vorher geholfen hat, und knüpfe daran wieder an.", name: "Mitarbeit schwächer" },
  hausaufgabenGut: { bereich: "gut", satz: "Du hast deine Hausaufgaben fast immer dabei.", tipp: "", name: "Hausaufgaben gut", thema: "hausaufgaben" },
  hausaufgabenSchwach: { bereich: "noch", satz: "Deine Hausaufgaben fehlen noch zu oft.", tipp: "Notiere jede Hausaufgabe sofort in deinem Planer und erledige sie am besten am selben Tag.", name: "Hausaufgaben fehlen", thema: "hausaufgaben" },
  evaGut: { bereich: "gut", satz: "Deine Aufgaben in der Lernzeit erledigst du zuverlässig.", tipp: "", name: "EVA/OLZ gut", thema: "eva" },
  evaSchwach: { bereich: "noch", satz: "Deine Aufgaben in der Lernzeit sind noch nicht immer vollständig.", tipp: "Teil dir die Lernzeit ein und hake jede erledigte Aufgabe ab.", name: "EVA/OLZ unvollständig", thema: "eva" },
  materialFehlt: { bereich: "noch", satz: "Dir fehlt noch öfter dein Material.", tipp: "Pack deine Tasche am Abend vorher nach dem Stundenplan.", name: "Material fehlt", thema: "material" },
  // Nachtrag 15.12.: Verspätungen („V“ in der Schnellbewertung)
  puenktlich: { bereich: "gut", satz: "Du bist immer pünktlich im Unterricht.", tipp: "", name: "0 Verspätungen (ab 15 Stunden)", thema: "puenktlich" },
  verspaetet2: { bereich: "noch", satz: "Du bist zweimal zu spät gekommen. Achte darauf, pünktlich zu sein.", tipp: "Plane etwas mehr Zeit für den Weg zum Raum ein.", name: "2 Verspätungen" },
  verspaetet34: { bereich: "noch", satz: "Du kommst mehrmals zu spät in den Unterricht. Hier solltest du zuverlässiger werden.", tipp: "Mach dich in der Pause rechtzeitig auf den Weg, damit du beim Klingeln an deinem Platz bist.", name: "3–4 Verspätungen" },
  // Nachtrag 16.12.: Fehlzeiten (Stufe aus fehlzeiten.js – Hinweis ab 25 %, Warnung ab 50 %, einstellbar)
  fehlzeitHinweis: { bereich: "noch", satz: "Du hast in diesem Zeitraum öfter im Unterricht gefehlt. Dadurch hast du einiges verpasst.", tipp: "Hol verpassten Stoff direkt nach: Frag nach Arbeitsblättern und lass dir die Mitschrift von jemandem geben.", name: "Fehlzeiten: Hinweis" },
  fehlzeitWarnung: { bereich: "noch", satz: "Du hast in diesem Zeitraum sehr viel Unterricht verpasst. Dadurch fehlen wichtige Grundlagen – und auch für deine Bewertung gibt es zu wenig, was ich sehen konnte.", tipp: "Hol verpassten Stoff direkt nach: Frag nach Arbeitsblättern und lass dir die Mitschrift von jemandem geben.", name: "Fehlzeiten: Warnung" },
  verspaetet5: { bereich: "noch", satz: "Du kommst häufig zu spät in den Unterricht. Du solltest hier dringend zuverlässiger werden, damit du keinen Stundenanfang verpasst.", tipp: "Stell dir eine Erinnerung oder verabrede dich mit jemandem, mit dem du gemeinsam pünktlich zum Raum gehst.", name: "ab 5 Verspätungen" },
};
export const GRENZEN = { minStunden: 6, minEintraege: 4, mitarbeitGut: 2.0, mitarbeitSchwach: 3.5, trend: 0.7, trendTage: 28, quoteGut: 0.9, quoteSchwach: 0.7, material: 3 };
export const TPU_TIPP = "Nimm Hinweise sofort an und kehre schnell zu deiner Aufgabe zurück.";

export function einstellungen(z) {
  const e = ((z && z.einstellungen) || {}).rueckmeldung || {};
  const daten = {};
  for (const [id, d] of Object.entries(DATEN_SAETZE)) daten[id] = { ...d, ...((e.daten || {})[id] || {}) };
  return { daten, grenzen: { ...GRENZEN, ...(e.grenzen || {}) }, neutral: e.neutral || NEUTRAL };
}

/** Satz und Tipp einer Bemerkung (Katalog am Bibliothekseintrag; sonst „Du + Bemerkungstext“, prüfen). */
export function saetzeVon(e) {
  if (!e) return { satz: "", tipp: "", pruefen: false };
  if (e.rmSatz) return { satz: e.rmSatz, tipp: e.art === "entwicklung" ? e.rmTipp || "" : "", pruefen: false };
  const t = String(e.text || "").trim();
  return { satz: t ? `Du ${t}.` : "", tipp: "", pruefen: true };
}

const THEMA_BEMERKUNG = [
  [/hausaufgabe/i, "hausaufgaben"],
  [/material/i, "material"],
  [/pünktlich/i, "puenktlich"],
];
const themaVon = (text) => (THEMA_BEMERKUNG.find(([re]) => re.test(text || "")) || [])[1] || null;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const minusTage = (s, n) => {
  const d = new Date(`${s}T12:00:00`);
  d.setDate(d.getDate() - n);
  return iso(d);
};
const prozent = (q) => `${Math.round(q * 100)} %`;
const komma = (x) => x.toFixed(1).replace(".", ",");

/** Erfüllungsquote einer Listenart (Hausaufgaben oder EVA/OLZ) – über die EINE Erfüllungsberechnung. */
function quoteArt(z, kurse, pid, von, bis, art) {
  let summe = 0;
  let gewicht = 0;
  let anzahl = 0;
  for (const k of kurse)
    for (const d of li.erfuellung(z, k, pid, von, bis).details) {
      if (d.liste.art !== art) continue;
      summe += d.anteil * d.gewicht;
      gewicht += d.gewicht;
      anzahl += 1;
    }
  return { quote: gewicht ? summe / gewicht : null, anzahl };
}

/** Daten aus der Schnellbewertung: Mitarbeit-Durchschnitt, Trend, „Material fehlt“ (nur Stunden ohne „fehlt“). */
function schnellbewertungDaten(z, kurse, pid, von, bis, trendTage) {
  const werte = [];
  let material = 0;
  for (const k of kurse)
    for (const e of b.eintraegeDesKurses(z, k, von, bis)) {
      if (b.istAusgefallen(e, null, z) || b.ohneMitarbeit(e)) continue;
      const p = (e.eintraege || {})[pid];
      if (!p || b.fehlt(p)) continue;
      if (p.material) material += 1;
      if (p.leistung && String(p.leistung) in b.STUFEN_WERT) werte.push({ datum: e.datum, wert: b.STUFEN_WERT[String(p.leistung)] });
    }
  const mittel = (l) => (l.length ? l.reduce((n, x) => n + x.wert, 0) / l.length : null);
  const grenze = minusTage(bis, trendTage);
  const neu = werte.filter((x) => x.datum > grenze);
  const alt = werte.filter((x) => x.datum <= grenze);
  return { anzahl: werte.length, schnitt: mittel(werte), neu: mittel(neu), alt: mittel(alt), neuAnzahl: neu.length, altAnzahl: alt.length, material };
}

/**
 * Vorschläge → { gut: [V], noch: [V], tipp: [V] }; V = { schluessel, text, ausloeser, anzahl, pruefen?, neutral? }
 * kurse: [Kurs-ids]; von/bis: ISO (inklusive).
 */
export function vorschlaege(z, { person, kurse, von, bis }) {
  const einst = einstellungen(z);
  const g = einst.grenzen;
  const schwelle = bo.einstellungen(z).schwelle || 2;
  const gut = [];
  const noch = [];
  const tipp = [];
  const themenBem = new Set();

  // 1. Bemerkungen (ohne Doppelzählung mit TPU)
  const beob = tpu.ohneDoppelte(z, bo.filtern(z, { person, kurse, von, bis }));
  const zaehlung = bo.zaehlen(z, beob);
  for (const x of zaehlung.eintraege) {
    if (bo.istFest(x.eintrag) || x.anzahl < schwelle) continue;
    const e = bo.eintrag(z, x.eintrag);
    if (!e) continue;
    const kat = zaehlung.kategorien.get(x.kategorie) || { staerke: 0, entwicklung: 0 };
    const s = saetzeVon(e);
    if (!s.satz) continue;
    const thema = themaVon(e.text);
    if (x.art === "staerke") {
      gut.push({ schluessel: `b|${e.id}`, text: s.satz, ausloeser: `${e.text} ${x.anzahl}×`, anzahl: x.anzahl, pruefen: s.pruefen });
    } else {
      // Mehr + als − in der Kategorie: −-Satz nur bei doppelter Schwelle (einzelne Ausrutscher überwiegen nicht)
      if (kat.staerke > kat.entwicklung && x.anzahl < 2 * schwelle) continue;
      noch.push({ schluessel: `b|${e.id}`, text: s.satz, ausloeser: `${e.text} ${x.anzahl}×`, anzahl: x.anzahl, pruefen: s.pruefen });
      if (s.tipp) tipp.push({ schluessel: `t|${e.id}`, text: s.tipp, ausloeser: `zu: ${e.text}`, anzahl: x.anzahl });
    }
    if (thema) themenBem.add(thema);
  }

  // 2. Daten aus der Schnellbewertung und den Listen
  const daten = [];
  const sb = schnellbewertungDaten(z, kurse, person, von, bis, g.trendTage);
  if (sb.anzahl >= g.minStunden) {
    if (sb.schnitt <= g.mitarbeitGut) daten.push(["mitarbeitGut", `Mitarbeit Ø ${komma(sb.schnitt)} (${sb.anzahl} Stunden)`, sb.anzahl]);
    if (sb.schnitt > g.mitarbeitSchwach) daten.push(["mitarbeitSchwach", `Mitarbeit Ø ${komma(sb.schnitt)} (${sb.anzahl} Stunden)`, sb.anzahl]);
    // Nachtrag 13.12.: Trend-Sätze zur Mitarbeit erscheinen nur noch in „So hast du dich entwickelt“ (entwicklung.js)
  }
  if (sb.material >= g.material) daten.push(["materialFehlt", `Material fehlt ${sb.material}×`, sb.material]);
  // Fehlzeiten (erfasste Stunden im Zeitraum)
  const fzr = fz.ueberKurse(z, kurse, person, von, bis, bis);
  if (fzr.stufe === "warnung") daten.push(["fehlzeitWarnung", `Fehlzeiten: ${fzr.fehlt} von ${fzr.gehalten} erfassten Stunden`, 10]);
  else if (fzr.stufe === "hinweis") daten.push(["fehlzeitHinweis", `Fehlzeiten: ${fzr.fehlt} von ${fzr.gehalten} erfassten Stunden`, 6]);
  // Verspätungen: 0 bei mindestens 15 Stunden · 2 · 3–4 · ab 5 (1 Verspätung: kein Satz)
  const vAnzahl = b.verspaetungen(z, kurse, person, von, bis).length;
  if (vAnzahl === 0 && b.anwesendeStunden(z, kurse, person, von, bis) >= 15) daten.push(["puenktlich", "Verspätungen: 0", 1]);
  else if (vAnzahl === 2) daten.push(["verspaetet2", "Verspätungen: 2", 2]);
  else if (vAnzahl >= 3 && vAnzahl <= 4) daten.push(["verspaetet34", `Verspätungen: ${vAnzahl}`, vAnzahl]);
  else if (vAnzahl >= 5) daten.push(["verspaetet5", `Verspätungen: ${vAnzahl}`, vAnzahl]);
  const ha = quoteArt(z, kurse, person, von, bis, "hausaufgaben");
  if (ha.anzahl >= g.minEintraege && ha.quote !== null) {
    if (ha.quote >= g.quoteGut) daten.push(["hausaufgabenGut", `Hausaufgaben ${prozent(ha.quote)}`, ha.anzahl]);
    if (ha.quote < g.quoteSchwach) daten.push(["hausaufgabenSchwach", `Hausaufgaben ${prozent(ha.quote)}`, ha.anzahl]);
  }
  const ev = quoteArt(z, kurse, person, von, bis, "eva");
  if (ev.anzahl >= g.minEintraege && ev.quote !== null) {
    if (ev.quote >= g.quoteGut) daten.push(["evaGut", `EVA/OLZ ${prozent(ev.quote)}`, ev.anzahl]);
    if (ev.quote < g.quoteSchwach) daten.push(["evaSchwach", `EVA/OLZ ${prozent(ev.quote)}`, ev.anzahl]);
  }
  for (const [id, ausloeser, anzahl] of daten) {
    const d = einst.daten[id];
    if (d.thema && themenBem.has(d.thema)) continue; // Bemerkung hat Vorrang (keine Doppelung)
    (d.bereich === "gut" ? gut : noch).push({ schluessel: `d|${id}`, text: d.satz, ausloeser, anzahl });
    if (d.bereich === "noch" && d.tipp) tipp.push({ schluessel: `dt|${id}`, text: d.tipp, ausloeser: `zu: ${d.name}`, anzahl });
  }

  // 3. TPU (Satz aus dem TPU-Nachtrag, ohne Zahlen im Satz)
  const tv = tpu.feedbackVorschlag(tpu.zaehlen(tpu.filtern(z, { person, kurse, von, bis })), tpu.einstellungen(z).saetze);
  if (tv) {
    noch.push({ schluessel: `tpu|${tv.art}`, text: tv.satz, ausloeser: tv.ausloeser, anzahl: 3 });
    const stoert = bo.bibliothek(z).eintraege.find((x) => /^stört den unterricht$/i.test(x.text || ""));
    tipp.push({ schluessel: "tpu|tipp", text: (stoert && stoert.rmTipp) || TPU_TIPP, ausloeser: "zu: Verwarnungen", anzahl: 3 });
  }

  // Keine doppelten Inhalte (gleicher Text), nach Häufigkeit sortiert, höchstens 3
  const aufbereiten = (liste) => {
    const gesehen = new Set();
    return liste
      .sort((x, y) => y.anzahl - x.anzahl)
      .filter((x) => {
        const k = x.text.trim().toLocaleLowerCase("de");
        if (gesehen.has(k)) return false;
        gesehen.add(k);
        return true;
      })
      .slice(0, MAX);
  };
  const ergebnis = { gut: aufbereiten(gut), noch: aufbereiten(noch), tipp: aufbereiten(tipp) };
  // Tipps nur zu gezeigten „noch nicht“-Sätzen
  const zuNoch = new Set(ergebnis.noch.map((x) => x.schluessel.replace(/^b\|/, "t|").replace(/^d\|/, "dt|").replace(/^tpu\|.*/, "tpu|tipp")));
  ergebnis.tipp = ergebnis.tipp.filter((x) => zuNoch.has(x.schluessel));

  // „Das klappt schon gut“ möglichst nie leer: bester knapper Datensatz, sonst der neutrale Satz
  if (!ergebnis.gut.length) {
    if (sb.anzahl >= Math.max(3, g.minStunden - 2) && sb.schnitt !== null && sb.schnitt <= g.mitarbeitGut + 0.5)
      ergebnis.gut.push({ schluessel: "d|mitarbeitGut", text: einst.daten.mitarbeitGut.satz, ausloeser: `knapp: Mitarbeit Ø ${komma(sb.schnitt)} (${sb.anzahl} Stunden)`, anzahl: sb.anzahl });
    else if (ha.quote !== null && ha.anzahl >= 2 && ha.quote >= g.quoteGut - 0.1)
      ergebnis.gut.push({ schluessel: "d|hausaufgabenGut", text: einst.daten.hausaufgabenGut.satz, ausloeser: `knapp: Hausaufgaben ${prozent(ha.quote)}`, anzahl: ha.anzahl });
    else ergebnis.gut.push({ schluessel: "neutral", text: einst.neutral, ausloeser: "neutraler Satz", anzahl: 0, neutral: true });
  }
  return ergebnis;
}

// ---------- Auswahl der Lehrkraft ----------
export const auswahlSchluessel = (pid, kursId, zeitraum) => `${pid}|${kursId || "alle"}|${zeitraum}`;
export const auswahlVon = (z, pid, kursId, zeitraum) => ((z.rueckmeldungen || {})[auswahlSchluessel(pid, kursId, zeitraum)]) || null;

/**
 * Was gezeigt wird: gespeicherte Auswahl (falls vorhanden), sonst die Vorschläge (alle an).
 * → { gut: [S], noch: [S], tipp: [S], gespeichert } ; S = { schluessel, text, an, ausloeser?, eigen? }
 */
export function anzeige(z, { person, kursId, zeitraum, kurse, von, bis, zusatzTipps = [] }) {
  const v = vorschlaege(z, { person, kurse, von, bis });
  // Nachtrag 13.12.: Tipps zu ↘-Sätzen der Entwicklung, sofern in „So kannst du dich verbessern“ noch Platz ist
  for (const t of zusatzTipps) if (v.tipp.length < MAX && !v.tipp.some((x) => x.schluessel === t.schluessel || x.text === t.text)) v.tipp.push(t);
  const gesp0 = auswahlVon(z, person, kursId, zeitraum);
  const gesp = gesp0 && gesp0.gut ? gesp0 : null; // nur „entwicklung“ gespeichert → drei Spalten noch Vorschläge
  if (!gesp) return { ...Object.fromEntries(Object.entries(v).map(([k, l]) => [k, l.map((x) => ({ ...x, an: true }))])), gespeichert: false, vorschlaege: v };
  const mitAusloeser = (bereich) => (gesp[bereich] || []).map((x) => ({ ...x, ausloeser: x.eigen ? "eigener Satz" : (v[bereich].find((y) => y.schluessel === x.schluessel) || {}).ausloeser || (x.geaendert ? "geändert" : "") }));
  return { gut: mitAusloeser("gut"), noch: mitAusloeser("noch"), tipp: mitAusloeser("tipp"), gespeichert: true, vorschlaege: v };
}

/** Auswahl speichern (innerhalb von tresor.aendern). */
export function auswahlSetzen(d, pid, kursId, zeitraum, auswahl, zeit = new Date().toISOString()) {
  d.rueckmeldungen = d.rueckmeldungen || {};
  const sauber = (l) => (l || []).filter((x) => String(x.text || "").trim()).map((x) => ({ schluessel: x.schluessel, text: String(x.text).trim(), an: x.an !== false, ...(x.eigen ? { eigen: true } : {}), ...(x.geaendert ? { geaendert: true } : {}) }));
  const alt = d.rueckmeldungen[auswahlSchluessel(pid, kursId, zeitraum)] || {};
  d.rueckmeldungen[auswahlSchluessel(pid, kursId, zeitraum)] = { ...(alt.entwicklung ? { entwicklung: alt.entwicklung } : {}), gut: sauber(auswahl.gut), noch: sauber(auswahl.noch), tipp: sauber(auswahl.tipp), geaendert: zeit };
}
export function auswahlLoeschen(d, pid, kursId, zeitraum) {
  const k = auswahlSchluessel(pid, kursId, zeitraum);
  if (!d.rueckmeldungen || !d.rueckmeldungen[k]) return;
  const ent = d.rueckmeldungen[k].entwicklung;
  if (ent) d.rueckmeldungen[k] = { entwicklung: ent, gut: null, noch: null, tipp: null };
  else delete d.rueckmeldungen[k];
}

/** Gewählte Sätze (für Gesprächsansicht und PDF): nur Texte, keine Auslöser, keine Zahlen. */
export const gewaehlt = (a) => ({ gut: a.gut.filter((x) => x.an).map((x) => x.text), noch: a.noch.filter((x) => x.an).map((x) => x.text), tipp: a.tipp.filter((x) => x.an).map((x) => x.text) });

/** Alle Katalogsätze (für „anderen Satz wählen“): [{ bereich, text, quelle }] */
export function katalog(z) {
  const liste = [];
  for (const e of bo.bibliothek(z).eintraege) {
    if (bo.istFest(e.id) || e.ausgeblendet) continue;
    const s = saetzeVon(e);
    if (!s.satz) continue;
    liste.push({ bereich: e.art === "staerke" ? "gut" : "noch", text: s.satz, quelle: e.text, schluessel: `b|${e.id}` });
    if (s.tipp) liste.push({ bereich: "tipp", text: s.tipp, quelle: e.text, schluessel: `t|${e.id}` });
  }
  for (const [id, d] of Object.entries(einstellungen(z).daten)) {
    liste.push({ bereich: d.bereich, text: d.satz, quelle: d.name, schluessel: `d|${id}` });
    if (d.tipp) liste.push({ bereich: "tipp", text: d.tipp, quelle: d.name, schluessel: `dt|${id}` });
  }
  return liste;
}
