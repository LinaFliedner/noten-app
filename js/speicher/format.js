// Datenformat mit Versionsnummer.
//
// Wenn spätere Aufträge das Format erweitern:
//   1. FORMAT_VERSION um 1 erhöhen.
//   2. In UMWANDLUNGEN eine Funktion für den Schritt alt → neu ergänzen.
//      Sie bekommt eine Kopie der alten Daten und gibt die neuen zurück. Nichts darf verloren gehen.
//   3. neuerZustand() an das neue Format anpassen.
// Vor jeder Umwandlung legt tresor.js automatisch einen Sicherungspunkt an.
//
// ---------------------------------------------------------------------------
// Aufbau ab Version 2 (alle Datumsangaben als "JJJJ-MM-TT", Uhrzeiten als "HH:MM"):
//
// einstellungen      { autoSperreMinuten, hinweisPunkt }
// aktivesSchuljahr   id des einen aktiven Schuljahres (oder null, solange keines angelegt ist)
// schuljahre[]       { id, name, beginn, ende, halbjahr2, archiviert,
//                      ferien[]     { id, name, von, bis },
//                      freieTage[]  { id, name, datum },
//                      stundenraster[] { nr, von, bis },
//                      stundenplaene[] { id, gueltigAb, felder: { "<Tag 1–5>-<Stunde>": { kurs, raum } } } }
//                      (raum ist vorbereitet für Auftrag 3 und bleibt bis dahin null)
// kurse[]            { id, schuljahr, name, fach, jahrgang, kursart, farbe, notiz, vorgaenger }
//                      (Gewichtungen und Bewertungskategorien kommen in Auftrag 5 als weitere Felder dazu)
// personen[]         { id, vorname, nachname, geburtsdatum, geschlecht, klassen: { <Schuljahr-id>: "8A" },
//                      telefon, kontakte[] { id, name, beziehung, telefon, email },
//                      foerderbedarf, foerderschwerpunkte[], schulbegleitung, schulbegleitungName,
//                      daz, ticket, notiz }
// zugehoerigkeiten[] { id, kurs, person, belegung, seit, bis }
//                      (bis = Tag, an dem die Person aus dem Kurs entfernt wurde; sonst null.
//                       belegung nur Sek II: LK1, LK2, AB3, AB4, Schriftlich, Mündlich – für Auftrag 7)
//
// Ab Version 3:
// einstellungen.blickrichtung  "vorne" (Tafel unten, Lehreransicht) oder "hinten" (Tafel oben)
// kurse[].standardRaum         id eines Raums oder null
// raeume[]           { id, name, breite, tiefe, pult: { x, y, richtung } | null, geloescht,
//                      tische[] { id, typ: "einzel" | "doppel", x, y, richtung: "h" | "v", plaetze: [Platz-id, …] } }
//                      Räume gelten für alle Schuljahre. Jeder Platz hat eine feste Kennung, die beim
//                      Verschieben und Drehen am Tisch bleibt. x = Spalte, y = Reihe (y = 0 direkt an der Tafel).
// sitzplaene[]       { id, kurs, raum, versionen[] { id, gespeichert, belegung: { <Platz-id>: <Person-id> } } }
//                      Jedes Speichern hängt eine Version an; die neueste gilt. Versionen werden nie gelöscht.
//
// Ab Version 4:
// einstellungen.erinnerungBewerten  { an: true, tage: 7 }
// unterricht         { <Schuljahr-id>: { <Kennung Kurs|Datum|erste Stunde>: {
//                        kurs, datum, stunden: [3, 4], zusaetzlich, ausgefallen, keineBewertung,
//                        eintraege: { <Person-id>: { leistung: "++"|"+"|"o"|"-"|"--", anwesenheit: "e"|"u"|"v", minuten, material } }
//                    } } }
//                      Leere Felder fehlen einfach (leer = nicht bewertet, nie schlecht).
//                      Leistung, Anwesenheit und Material sind getrennt; Auftrag 5 liest nur „leistung“.
//                      Im Gerät liegt jedes Schuljahr als eigenes verschlüsseltes Teilpaket (siehe tresor.js).
//
// Eine einzelne Unterrichtsstunde wird eindeutig benannt durch Kurs + Datum + Stunde
// (siehe stundenKennung() in unterricht.js) – für Auftrag 4.
// ---------------------------------------------------------------------------

export const FORMAT_VERSION = 4;

export class FormatFehler extends Error {
  constructor(code) {
    super(code);
    this.name = "FormatFehler";
    this.code = code;
  }
}

export function neuerZustand(zeitpunkt) {
  return {
    formatVersion: FORMAT_VERSION,
    angelegt: zeitpunkt.toISOString(),
    geaendert: zeitpunkt.toISOString(),
    einstellungen: {
      autoSperreMinuten: 5,
      hinweisPunkt: false,
      blickrichtung: "vorne",
      erinnerungBewerten: { an: true, tage: 7 },
    },
    aktivesSchuljahr: null,
    schuljahre: [],
    kurse: [],
    personen: [],
    zugehoerigkeiten: [],
    raeume: [],
    sitzplaene: [],
    unterricht: {},
  };
}

// Schritt-für-Schritt-Umwandlungen: Schlüssel = alte Version.
const UMWANDLUNGEN = {
  // Version 1 → 2: Grunddaten kommen dazu. Alles Bisherige bleibt unverändert.
  1: (z) => ({
    ...z,
    formatVersion: 2,
    einstellungen: { hinweisPunkt: false, ...(z.einstellungen || {}) },
    aktivesSchuljahr: null,
    schuljahre: [],
    kurse: [],
    personen: [],
    zugehoerigkeiten: [],
  }),
  // Version 2 → 3: Räume und Sitzpläne kommen dazu, Kurse bekommen einen Standardraum.
  2: (z) => ({
    ...z,
    formatVersion: 3,
    einstellungen: { blickrichtung: "vorne", ...(z.einstellungen || {}) },
    kurse: (z.kurse || []).map((k) => ({ standardRaum: null, ...k })),
    raeume: [],
    sitzplaene: [],
  }),
  // Version 3 → 4: Unterrichtseinträge (Schnellbewertung, Fehlzeiten, Ausfälle) kommen dazu.
  3: (z) => ({
    ...z,
    formatVersion: 4,
    einstellungen: { erinnerungBewerten: { an: true, tage: 7 }, ...(z.einstellungen || {}) },
    unterricht: {},
  }),
};

export function aufAktuellenStand(zustand) {
  if (!zustand || typeof zustand !== "object" || typeof zustand.formatVersion !== "number") throw new FormatFehler("UNGUELTIG");
  if (zustand.formatVersion > FORMAT_VERSION) throw new FormatFehler("NEUERES_FORMAT");
  let z = zustand;
  while (z.formatVersion < FORMAT_VERSION) {
    const umwandeln = UMWANDLUNGEN[z.formatVersion];
    if (!umwandeln) throw new FormatFehler("UNGUELTIG");
    z = umwandeln(structuredClone(z));
  }
  return z;
}

/** Kurze Übersicht für die Vorschau beim Wiederherstellen (nur Anzahlen, keine Namen). */
export function zusammenfassung(zustand) {
  const aktiv = (zustand.schuljahre || []).find((s) => s.id === zustand.aktivesSchuljahr);
  return [
    ["Schuljahre", String((zustand.schuljahre || []).length) + (aktiv ? ` (aktiv: ${aktiv.name})` : "")],
    ["Kurse", String((zustand.kurse || []).length)],
    ["Schülerinnen und Schüler", String((zustand.personen || []).length)],
    ["Räume", String((zustand.raeume || []).filter((r) => !r.geloescht).length)],
    ["Sitzpläne", String((zustand.sitzplaene || []).length)],
    ["Bewertete Stunden", String(Object.values(zustand.unterricht || {}).reduce((n, jahr) => n + Object.values(jahr).filter((e) => e.eintraege && Object.keys(e.eintraege).length).length, 0))],
    ["Datenformat", `Version ${zustand.formatVersion}`],
  ];
}
