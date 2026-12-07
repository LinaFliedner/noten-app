// ===================================================================
// Grunddaten: Schuljahre, Kurse, Personen, Kurszugehörigkeiten.
//
// Lesen:   Hilfsfunktionen bekommen den Datenbestand z (aus tresor.daten()).
// Ändern:  Hilfsfunktionen, die INNERHALB von tresor.aendern((z) => …) aufgerufen werden.
// So bleibt der Tresor die einzige Stelle, an der gespeichert wird.
// ===================================================================

export const JAHRGAENGE = ["5", "6", "7", "8", "9", "10", "EF", "Q1", "Q2"];
export const KURSARTEN = {
  "Sek I": ["Hauptfach", "Nebenfach", "E-Kurs", "G-Kurs"],
  "Sek II": ["Grundkurs", "Leistungskurs"],
};
export const BELEGUNGEN = ["LK1", "LK2", "AB3", "AB4", "Schriftlich", "Mündlich"];
export const GESCHLECHTER = [
  ["m", "m"],
  ["w", "w"],
  ["d", "d"],
  ["", "keine Angabe"],
];
export const FOERDERSCHWERPUNKTE = [
  "Lernen",
  "Sprache",
  "Emotionale und soziale Entwicklung",
  "Geistige Entwicklung",
  "Körperliche und motorische Entwicklung",
  "Hören und Kommunikation",
  "Sehen",
];

/** Kursfarben: Schlüssel → Name. Die Farbwerte stehen in der zentralen Stil-Datei (Klassen .kf-…). */
export const KURSFARBEN = [
  ["salbei", "Salbei"],
  ["minze", "Minze"],
  ["petrol", "Petrol"],
  ["himmel", "Himmel"],
  ["blau", "Taubenblau"],
  ["lavendel", "Lavendel"],
  ["flieder", "Flieder"],
  ["rose", "Rosé"],
  ["koralle", "Koralle"],
  ["pfirsich", "Pfirsich"],
  ["butter", "Butter"],
  ["sand", "Sand"],
];

export const stufe = (jahrgang) => (["EF", "Q1", "Q2"].includes(jahrgang) ? "Sek II" : "Sek I");
export const istSekII = (kurs) => stufe(kurs.jahrgang) === "Sek II";

export function neueId() {
  return crypto.randomUUID();
}

// ---------- Datum ----------
const zwei = (n) => String(n).padStart(2, "0");
export const isoDatum = (d) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export function ausIso(iso) {
  const [j, m, t] = iso.split("-").map(Number);
  return new Date(j, m - 1, t);
}
/** "22.12." */
export function tagMonat(iso) {
  const [, m, t] = iso.split("-");
  return `${t}.${m}.`;
}
/** "22.12.2026" */
export function datumDeutsch(iso) {
  if (!iso) return "";
  const [j, m, t] = iso.split("-");
  return `${t}.${m}.${j}`;
}

// ---------- Schnellzugriff (wird pro Datenstand einmal berechnet) ----------
const cache = new WeakMap();
function index(z) {
  let i = cache.get(z);
  if (i) return i;
  i = {
    schuljahr: new Map(z.schuljahre.map((s) => [s.id, s])),
    kurs: new Map(z.kurse.map((k) => [k.id, k])),
    person: new Map(z.personen.map((p) => [p.id, p])),
    nachKurs: new Map(),
    nachPerson: new Map(),
  };
  for (const zu of z.zugehoerigkeiten) {
    if (!i.nachKurs.has(zu.kurs)) i.nachKurs.set(zu.kurs, []);
    i.nachKurs.get(zu.kurs).push(zu);
    if (!i.nachPerson.has(zu.person)) i.nachPerson.set(zu.person, []);
    i.nachPerson.get(zu.person).push(zu);
  }
  // Nur schreibgeschützte Datenstände zwischenspeichern; eine Kopie in tresor.aendern kann sich noch ändern.
  if (Object.isFrozen(z)) cache.set(z, i);
  return i;
}

// ---------- Schuljahre ----------
export const schuljahr = (z, id) => index(z).schuljahr.get(id) || null;
export const aktivesSchuljahr = (z) => schuljahr(z, z.aktivesSchuljahr);

/** Schuljahre: aktives zuerst, dann die archivierten (neueste zuerst). */
export function schuljahreSortiert(z) {
  return [...z.schuljahre].sort((a, b) => (a.id === z.aktivesSchuljahr ? -1 : b.id === z.aktivesSchuljahr ? 1 : b.beginn.localeCompare(a.beginn)));
}

/** Schuljahr, in dessen Zeitraum ein Datum liegt (auch archivierte). */
export function schuljahrAm(z, iso) {
  return z.schuljahre.find((s) => s.beginn <= iso && iso <= s.ende) || null;
}

/** Vorschlag für ein Schuljahr, das an einem Datum beginnt (1. August bis 31. Juli). */
export function schuljahrVorschlag(d) {
  const j = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return {
    name: `${j}/${String(j + 1).slice(-2)}`,
    beginn: `${j}-08-01`,
    ende: `${j + 1}-07-31`,
    halbjahr2: `${j + 1}-02-01`,
  };
}

export const halbjahrAm = (sj, iso) => (iso >= sj.halbjahr2 ? 2 : 1);

// ---------- Kurse ----------
export const kurs = (z, id) => index(z).kurs.get(id) || null;
export const kurseImJahr = (z, sjId) => z.kurse.filter((k) => k.schuljahr === sjId);

const JG_REIHENFOLGE = Object.fromEntries(JAHRGAENGE.map((j, n) => [j, n]));
export function kurseSortiert(liste) {
  return [...liste].sort((a, b) => JG_REIHENFOLGE[a.jahrgang] - JG_REIHENFOLGE[b.jahrgang] || a.name.localeCompare(b.name, "de"));
}

/** Alle bisher verwendeten Fächer, alphabetisch. */
export function faecher(z) {
  return [...new Set(z.kurse.map((k) => k.fach).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));
}

/** Nächsthöherer Jahrgang (für „Aus Vorjahr übernehmen“). */
export function naechsterJahrgang(jg) {
  const n = JAHRGAENGE.indexOf(jg);
  return n < 0 ? jg : JAHRGAENGE[Math.min(n + 1, JAHRGAENGE.length - 1)];
}

/** Kursname eine Stufe höher: „8A Englisch“ → „9A Englisch“, „EF Biologie GK“ → „Q1 Biologie GK“. */
export function naechsterKursname(name, altJg, neuJg) {
  if (altJg === neuJg) return name;
  const muster = /^\d+$/.test(altJg) ? new RegExp(`(^|\\D)${altJg}(?!\\d)`) : new RegExp(`(^|[^A-Za-z0-9])${altJg}(?![A-Za-z0-9])`);
  return muster.test(name) ? name.replace(muster, `$1${neuJg}`) : name;
}

// ---------- Personen ----------
export const person = (z, id) => index(z).person.get(id) || null;
export const anzeigeName = (p) => `${p.vorname} ${p.nachname}`.trim();
export const listenName = (p) => (p.vorname ? `${p.nachname}, ${p.vorname}` : p.nachname);
export const klasseVon = (p, sjId) => (p.klassen && p.klassen[sjId]) || "";

export function personenSortiert(liste) {
  return [...liste].sort((a, b) => a.nachname.localeCompare(b.nachname, "de") || a.vorname.localeCompare(b.vorname, "de"));
}

/** Hat die Person sensible Angaben? (nur für den neutralen Hinweis-Punkt) */
export const hatSensibleAngaben = (p) => !!(p.foerderbedarf || p.schulbegleitung || p.daz);

export function neuePerson({ vorname, nachname, klasse = "", geburtsdatum = "", sjId = null }) {
  return {
    id: neueId(),
    vorname: vorname.trim(),
    nachname: nachname.trim(),
    geburtsdatum: geburtsdatum || "",
    geschlecht: "",
    klassen: klasse && sjId ? { [sjId]: klasse.trim() } : {},
    telefon: "",
    kontakte: [],
    foerderbedarf: false,
    foerderschwerpunkte: [],
    schulbegleitung: false,
    schulbegleitungName: "",
    daz: false,
    ticket: "",
    notiz: "",
  };
}

const vergleich = (s) => s.trim().toLocaleLowerCase("de");
/** Gibt eine vorhandene Person mit gleichem Namen (und ggf. gleichem Geburtsdatum) zurück. */
export function findeDoppelte(z, { vorname, nachname, geburtsdatum = "" }) {
  const v = vergleich(vorname);
  const n = vergleich(nachname);
  return (
    z.personen.find(
      (p) => vergleich(p.vorname) === v && vergleich(p.nachname) === n && !(geburtsdatum && p.geburtsdatum && geburtsdatum !== p.geburtsdatum)
    ) || null
  );
}

// ---------- Kurszugehörigkeiten ----------
/** Aktuelle Mitglieder eines Kurses (ohne entfernte). */
export const mitgliedschaften = (z, kursId) => (index(z).nachKurs.get(kursId) || []).filter((zu) => !zu.bis);
export const mitgliederVon = (z, kursId) => mitgliedschaften(z, kursId).map((zu) => person(z, zu.person)).filter(Boolean);

/** Kurse einer Person in einem Schuljahr (nur aktuelle Zugehörigkeiten). */
export function kurseVon(z, personId, sjId) {
  return kurseSortiert(
    (index(z).nachPerson.get(personId) || [])
      .filter((zu) => !zu.bis)
      .map((zu) => kurs(z, zu.kurs))
      .filter((k) => k && (!sjId || k.schuljahr === sjId))
  );
}

/** Alle Zugehörigkeiten einer Person (auch beendete) – für die Lösch-Vorschau. */
export const zugehoerigkeitenVon = (z, personId) => index(z).nachPerson.get(personId) || [];
export const zugehoerigkeitenVonKurs = (z, kursId) => index(z).nachKurs.get(kursId) || [];

/** Gehört die Person zum Schuljahr? (Klasse in diesem Jahr oder in einem Kurs dieses Jahres) */
export function gehoertZumJahr(z, p, sjId) {
  return !!klasseVon(p, sjId) || kurseVon(z, p.id, sjId).length > 0;
}

/** Alle Klassen, die in einem Schuljahr vorkommen, sortiert („5A“ < „10B“). */
export function klassenImJahr(z, sjId) {
  const set = new Set(z.personen.map((p) => klasseVon(p, sjId)).filter(Boolean));
  return [...set].sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
}

// ---------- Ändern (nur innerhalb von tresor.aendern) ----------
export class ModellFehler extends Error {
  constructor(code) {
    super(code);
    this.name = "ModellFehler";
    this.code = code;
  }
}

/** Schutz: In archivierten Schuljahren wird nichts verändert. */
export function pruefeBeschreibbar(z, sjId) {
  const sj = schuljahr(z, sjId);
  if (!sj || sj.archiviert) throw new ModellFehler("ARCHIVIERT");
}

/** Person zu einem Kurs hinzufügen (oder frühere Zugehörigkeit wieder aufnehmen). */
export function inKursAufnehmen(z, kursId, personId, heute, belegung = undefined) {
  const k = z.kurse.find((x) => x.id === kursId);
  if (!k) return;
  pruefeBeschreibbar(z, k.schuljahr);
  const vorhanden = z.zugehoerigkeiten.find((zu) => zu.kurs === kursId && zu.person === personId);
  if (vorhanden) {
    vorhanden.bis = null;
    if (belegung !== undefined && !vorhanden.belegung) vorhanden.belegung = belegung;
    return;
  }
  const standard = istSekII(k) && k.kursart === "Leistungskurs" ? "Schriftlich" : null;
  z.zugehoerigkeiten.push({ id: neueId(), kurs: kursId, person: personId, belegung: belegung ?? standard, seit: heute, bis: null });
}

/** Person aus einem Kurs entfernen: Die Zugehörigkeit endet, der Eintrag bleibt für spätere Bewertungen erhalten. */
export function ausKursEntfernen(z, kursId, personId, heute) {
  const k = z.kurse.find((x) => x.id === kursId);
  if (!k) return;
  pruefeBeschreibbar(z, k.schuljahr);
  for (const zu of z.zugehoerigkeiten) if (zu.kurs === kursId && zu.person === personId && !zu.bis) zu.bis = heute;
}

export function setzeKlasse(z, personId, sjId, klasse) {
  pruefeBeschreibbar(z, sjId);
  const p = z.personen.find((x) => x.id === personId);
  if (!p) return;
  p.klassen = { ...(p.klassen || {}) };
  if (klasse.trim()) p.klassen[sjId] = klasse.trim();
  else delete p.klassen[sjId];
}

/** Kurs löschen: Personen bleiben, Zuordnungen und Stundenplan-Felder des Kurses werden entfernt. */
export function kursLoeschen(z, kursId) {
  const k = z.kurse.find((x) => x.id === kursId);
  if (!k) return;
  pruefeBeschreibbar(z, k.schuljahr);
  z.kurse = z.kurse.filter((x) => x.id !== kursId);
  z.zugehoerigkeiten = z.zugehoerigkeiten.filter((zu) => zu.kurs !== kursId);
  z.sitzplaene = (z.sitzplaene || []).filter((sp) => sp.kurs !== kursId);
  z.leistungen = (z.leistungen || []).filter((l) => l.kurs !== kursId);
  if (z.ueberschreibungen) delete z.ueberschreibungen[kursId];
  if (z.zeugnis) delete z.zeugnis[kursId];
  // Sitzregeln dieses Kurses, Wünsche und Fixierungen entfernen (kursübergreifende Regeln bleiben)
  z.sitzregeln = (z.sitzregeln || []).filter((r) => r.kurs !== kursId);
  if (z.sitzwuensche) delete z.sitzwuensche[kursId];
  if (z.sitzfixierungen) for (const k of Object.keys(z.sitzfixierungen)) if (k.startsWith(kursId + "|")) delete z.sitzfixierungen[k];
  // Unterrichtseinträge des Kurses entfernen (Schuljahr als neues Objekt ersetzen)
  const unterricht = { ...(z.unterricht || {}) };
  for (const [sj, jahr] of Object.entries(unterricht))
    if (Object.values(jahr).some((e) => e.kurs === kursId)) unterricht[sj] = Object.fromEntries(Object.entries(jahr).filter(([, e]) => e.kurs !== kursId));
  z.unterricht = unterricht;
  for (const sj of z.schuljahre)
    for (const plan of sj.stundenplaene)
      for (const [feld, wert] of Object.entries(plan.felder)) if (wert && wert.kurs === kursId) delete plan.felder[feld];
  // Abhaklisten des Kurses entfernen
  z.listen = (z.listen || []).filter((l) => l.kurs !== kursId);
  // Verknüpfung mit Teacher Workspace lösen (der Teacher-Workspace-Kurs gilt dann wieder als „nicht zugeordnet“)
  for (const v of Object.values((z.tw && z.tw.kurse) || {})) if (v.ziel === kursId) v.ziel = null;
}

/** Person vollständig löschen – aus allen Schuljahren. */
export function personLoeschen(z, personId) {
  z.personen = z.personen.filter((p) => p.id !== personId);
  // Abhaklisten: Einträge der Person entfernen
  for (const l of z.listen || []) for (const sid of Object.keys(l.eintraege || {})) if (l.eintraege[sid][personId]) delete l.eintraege[sid][personId];
  z.zugehoerigkeiten = z.zugehoerigkeiten.filter((zu) => zu.person !== personId);
  // Auch aus allen Unterrichtseinträgen entfernen (Schuljahr und Eintrag als neue Objekte ersetzen)
  const unterricht = { ...(z.unterricht || {}) };
  for (const [sj, jahr] of Object.entries(unterricht)) {
    const betrifft = (e) => (e.eintraege && e.eintraege[personId]) || (e.beobachtungen && e.beobachtungen[personId]);
    if (!Object.values(jahr).some(betrifft)) continue;
    unterricht[sj] = Object.fromEntries(
      Object.entries(jahr).map(([kennung, e]) => {
        if (!betrifft(e)) return [kennung, e];
        const { [personId]: _weg, ...rest } = e.eintraege || {};
        const neu = { ...e, eintraege: rest };
        // Beobachtungen der Person ebenfalls entfernen
        if (e.beobachtungen) {
          const { [personId]: _b, ...andere } = e.beobachtungen;
          if (Object.keys(andere).length) neu.beobachtungen = andere;
          else delete neu.beobachtungen;
        }
        return [kennung, neu];
      })
    );
  }
  z.unterricht = unterricht;
  // Noten, Überschreibungen und Zeugnisnoten der Person entfernen
  for (const l of z.leistungen || []) if (l.eintraege) delete l.eintraege[personId];
  for (const kurs of Object.values(z.ueberschreibungen || {})) for (const zr of Object.values(kurs)) delete zr[personId];
  for (const kurs of Object.values(z.zeugnis || {})) for (const hj of Object.values(kurs)) delete hj[personId];
  // Gesprächsnotizen: nur mit dieser Person → löschen; mit mehreren → Person herausnehmen
  z.gespraeche = (z.gespraeche || []).map((g) => (g.personen.includes(personId) ? { ...g, personen: g.personen.filter((x) => x !== personId) } : g)).filter((g) => g.personen.length);
  // Dienste: aus Mischung, Ausnahmen und Tausch entfernen
  for (const kl of z.klassen || []) {
    const d = kl.dienste;
    if (!d) continue;
    d.gemischt = (d.gemischt || []).filter((x) => x !== personId);
    d.ausgenommen = (d.ausgenommen || []).filter((x) => x !== personId);
    for (const woche of Object.values(d.tausch || {})) for (const [dienst, ids] of Object.entries(woche)) woche[dienst] = ids.filter((x) => x !== personId);
  }
  // Sitzregeln, Wünsche und Paarbewertungen der Person entfernen
  z.sitzregeln = (z.sitzregeln || []).filter((r) => !r.personen.includes(personId));
  if (z.sitzwuensche)
    z.sitzwuensche = Object.fromEntries(
      Object.entries(z.sitzwuensche).map(([kurs, w]) => [
        kurs,
        Object.fromEntries(Object.entries(w).filter(([pid]) => pid !== personId).map(([pid, x]) => [pid, { ...x, wuensche: x.wuensche.filter((q) => q !== personId) }])),
      ])
    );
  if (z.sitzpaare) z.sitzpaare = Object.fromEntries(Object.entries(z.sitzpaare).filter(([k]) => !k.split("|").includes(personId)));
  // Auch aus allen Sitzplan-Versionen entfernen (der Platz wird dort frei).
  for (const sp of z.sitzplaene || [])
    for (const v of sp.versionen) for (const [platz, pid] of Object.entries(v.belegung)) if (pid === personId) delete v.belegung[platz];
}

/** Vorschau für das Löschen eines Kurses. */
export function kursLoeschVorschau(z, kursId) {
  let felder = 0;
  const k = kurs(z, kursId);
  const sj = k && schuljahr(z, k.schuljahr);
  if (sj) for (const plan of sj.stundenplaene) for (const wert of Object.values(plan.felder)) if (wert && wert.kurs === kursId) felder += 1;
  return { zuordnungen: mitgliedschaften(z, kursId).length, felder, sitzplaene: (z.sitzplaene || []).filter((sp) => sp.kurs === kursId).length };
}
