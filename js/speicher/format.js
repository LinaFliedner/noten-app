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
// Eine einzelne Unterrichtsstunde wird eindeutig benannt durch Kurs + Datum + Stunde
// (siehe stundenKennung() in unterricht.js) – für Auftrag 4.
// ---------------------------------------------------------------------------

export const FORMAT_VERSION = 3;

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
    },
    aktivesSchuljahr: null,
    schuljahre: [],
    kurse: [],
    personen: [],
    zugehoerigkeiten: [],
    raeume: [],
    sitzplaene: [],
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
    ["Datenformat", `Version ${zustand.formatVersion}`],
  ];
}
