// Datenformat mit Versionsnummer.
//
// Wenn spätere Aufträge das Format erweitern:
//   1. FORMAT_VERSION um 1 erhöhen.
//   2. In UMWANDLUNGEN eine Funktion für den Schritt alt → neu ergänzen.
//      Sie bekommt eine Kopie der alten Daten und gibt die neuen zurück. Nichts darf verloren gehen.
//   3. neuerZustand() an das neue Format anpassen.
// Vor jeder Umwandlung legt tresor.js automatisch einen Sicherungspunkt an.

export const FORMAT_VERSION = 1;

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
    },
    // Spätere Bereiche (Schuljahre, Kurse, Schüler, Noten …) kommen hier hinzu.
  };
}

// Schritt-für-Schritt-Umwandlungen: Schlüssel = alte Version.
const UMWANDLUNGEN = {
  // Beispiel für später:
  // 1: (z) => ({ ...z, formatVersion: 2, kurse: [] }),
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

/** Kurze Übersicht für die Vorschau beim Wiederherstellen. Spätere Aufträge ergänzen z. B. Kurse und Schüler. */
export function zusammenfassung(zustand) {
  return [["Datenformat", `Version ${zustand.formatVersion}`]];
}
