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
// Sek-II-Belegung (ab Datenformat 26): GKS = Grundkurs schriftlich, GKM = Grundkurs mündlich
export const BELEGUNGEN = ["LK1", "LK2", "GKS", "GKM", "AB3", "AB4", "AB5"];
export const BELEGUNG_NAMEN = { LK1: "Leistungskurs 1", LK2: "Leistungskurs 2", GKS: "Grundkurs schriftlich", GKM: "Grundkurs mündlich", AB3: "3. Abiturfach", AB4: "4. Abiturfach", AB5: "5. Abiturfach" };
/** Standard: alle außer GKM schreiben Klausuren (Einstellungen → Noten → Sek II). */
export const KLAUSUR_STANDARD = { LK1: true, LK2: true, GKS: true, GKM: false, AB3: true, AB4: true, AB5: true };
export const klausurBelegungen = (z) => {
  const e = { ...KLAUSUR_STANDARD, ...(((z && z.einstellungen) || {}).noten || {}).klausuren || {} };
  return BELEGUNGEN.filter((b) => e[b]);
};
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

/**
 * Kursfarben (Auftrag 13): genau die 23 Farben von Teacher Workspace. Am Kurs steht der Token (course-01 …).
 * Die Farbwerte stehen zentral in der Stil-Datei (--course-01 …); diese Liste wiederholt sie nur, damit
 * Farbcodes aus Teacher Workspace dem passenden Token zugeordnet werden können (gleicher Wert = gleicher Token).
 */
export const KURSFARBEN_WERTE = {
  "course-01": "#ffe0a0", "course-02": "#f4ad91", "course-03": "#efbdc3", "course-04": "#c8b1ed", "course-05": "#b0cdf2", "course-06": "#b6d7b1",
  "course-07": "#8fc6d5", "course-08": "#d9da8b", "course-09": "#ffe8a8", "course-10": "#f7c09d", "course-11": "#e2afb9", "course-12": "#c4abd1",
  "course-13": "#c9b6e9", "course-14": "#b9daf2", "course-15": "#a7bfd4", "course-16": "#abd9d0", "course-17": "#a7caa4", "course-18": "#c6e39b",
  "course-19": "#92bdaa", "course-20": "#dfcba1", "course-21": "#b8a795", "course-22": "#cec7b9", "course-23": "#bbc6cc",
};
export const KURSFARBEN = Object.keys(KURSFARBEN_WERTE).map((t, i) => [t, `Farbe ${i + 1}`]);
export const STANDARD_FARBE = "course-06";
/** Frühere Farbnamen (bis Datenformat 14) → ähnlichster Token. */
export const ALTE_FARBEN = { salbei: "course-06", minze: "course-16", petrol: "course-07", himmel: "course-14", blau: "course-05", lavendel: "course-13", flieder: "course-12", rose: "course-03", koralle: "course-02", pfirsich: "course-10", butter: "course-09", sand: "course-22" };
/** Gültiger Token für einen gespeicherten Wert (alte Namen werden umgedeutet). */
export const farbToken = (f) => (KURSFARBEN_WERTE[f] ? f : ALTE_FARBEN[f] || STANDARD_FARBE);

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
/** Kurse eines Schuljahrs – einzeln archivierte Kurse nur mit { mitArchiv: true }. */
export const kurseImJahr = (z, sjId, { mitArchiv = false } = {}) => z.kurse.filter((k) => k.schuljahr === sjId && (mitArchiv || !k.archiviert));

// ---------- Kürzel (Auftrag 15) ----------
export const KUERZEL_LAENGE = 5;
/** Vorschlag: Klasse/Stufe + erster Buchstabe des Fachs („8A E“, „Q1 D“); bei Kollision zwei Buchstaben („8A En“). */
export function kuerzelVorschlag(k, belegt = new Set()) {
  const name = String(k.name || "").trim();
  const treffer = name.match(/^(\d{1,2}[a-zA-Z]?|EF|Q1|Q2)(?=\s|$)/i);
  const vorne = treffer ? treffer[1].toUpperCase() : String(k.jahrgang || "").toUpperCase();
  const rest = treffer ? name.slice(treffer[0].length).trim() : name;
  const fach = String(k.fach || rest || name).replace(/[^A-Za-zÄÖÜäöüß]/g, "") || "K";
  const versuche = [1, 2, 3].map((n) => `${vorne} ${fach.slice(0, n)}`.trim().slice(0, KUERZEL_LAENGE));
  versuche[0] = `${vorne} ${fach[0].toUpperCase()}`.trim().slice(0, KUERZEL_LAENGE);
  for (const v of versuche) if (!belegt.has(v)) return v;
  for (let i = 2; i < 10; i++) {
    const v = `${versuche[0].slice(0, KUERZEL_LAENGE - 1)}${i}`;
    if (!belegt.has(v)) return v;
  }
  return versuche[0];
}
/** Kürzel eines Kurses (gespeichert oder – falls noch keins – berechnet). */
export const kuerzelVon = (k) => (k && (k.kuerzel || kuerzelVorschlag(k))) || "";
/** Vorschläge für alle Kurse eines Schuljahrs ohne Kürzel (ohne Doppelte). */
export function kuerzelErgaenzen(kurse) {
  const nachJahr = new Map();
  for (const k of kurse) {
    if (!nachJahr.has(k.schuljahr)) nachJahr.set(k.schuljahr, new Set());
    if (k.kuerzel) nachJahr.get(k.schuljahr).add(k.kuerzel);
  }
  return kurse.map((k) => {
    if (k.kuerzel) return k;
    const belegt = nachJahr.get(k.schuljahr);
    const kuerzel = kuerzelVorschlag(k, belegt);
    belegt.add(kuerzel);
    return { ...k, kuerzel };
  });
}

/** Zentral: Ist ein Kurs nur lesbar? (Schuljahr archiviert oder Kurs einzeln archiviert) */
export function kursNurLesen(z, k) {
  if (!k) return true;
  const sj = schuljahr(z, k.schuljahr);
  return !sj || !!sj.archiviert || !!k.archiviert;
}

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
    schuelermail: "",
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
      .filter((k) => k && !k.archiviert && (!sjId || k.schuljahr === sjId))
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

/** Schutz für Änderungen an einem Kurs (auch einzeln archivierte Kurse). */
export function pruefeKursBeschreibbar(z, k) {
  if (kursNurLesen(z, k)) throw new ModellFehler("ARCHIVIERT");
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
  const standard = istSekII(k) && k.kursart === "Leistungskurs" ? "LK1" : null;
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
