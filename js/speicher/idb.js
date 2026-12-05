// Unterste Schicht: die Datenbank im Browser (IndexedDB).
// Nur tresor.js benutzt diese Datei. Alle anderen Bereiche gehen über tresor.js.
//
// Name mit Präfix „noten-app“, damit sich nie etwas mit anderen Seiten
// unter linafliedner.github.io vermischt. Andere Datenbanken werden nie geöffnet.

const DB_NAME = "noten-app-db";
const DB_VERSION = 1; // Aufbau der Datenbank (Tabellen). Nicht verwechseln mit der Datenformat-Version.

// Tabellen („Stores“):
//   meta             – technische Angaben (eingepackte Schlüssel, Zeitpunkte). Keine Schülerdaten.
//   daten            – der verschlüsselte Datenbestand: „zustand“ (alles außer Unterrichtseinträgen)
//                      und je Schuljahr „unterricht-<Schuljahr-id>“ (Schnellbewertung, Fehlzeiten …)
//   sicherungspunkte – verschlüsselte Sicherungspunkte
export const STORES = ["meta", "daten", "sicherungspunkte"];

let verbindung = null;

function oeffnen() {
  if (!verbindung) {
    verbindung = new Promise((aufloesen, ablehnen) => {
      const anfrage = indexedDB.open(DB_NAME, DB_VERSION);
      anfrage.onupgradeneeded = () => {
        const db = anfrage.result;
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
        if (!db.objectStoreNames.contains("daten")) db.createObjectStore("daten");
        if (!db.objectStoreNames.contains("sicherungspunkte")) db.createObjectStore("sicherungspunkte", { keyPath: "id" });
      };
      anfrage.onsuccess = () => {
        const db = anfrage.result;
        db.onversionchange = () => db.close();
        db.onclose = () => (verbindung = null);
        aufloesen(db);
      };
      anfrage.onerror = () => {
        verbindung = null;
        ablehnen(anfrage.error);
      };
    });
  }
  return verbindung;
}

async function ausfuehren(store, modus, arbeit, versuch = 1) {
  try {
    const db = await oeffnen();
    return await new Promise((aufloesen, ablehnen) => {
      const tx = db.transaction(store, modus);
      const anfrage = arbeit(tx.objectStore(store));
      let ergebnis;
      anfrage.onsuccess = () => (ergebnis = anfrage.result);
      tx.oncomplete = () => aufloesen(ergebnis);
      tx.onerror = () => ablehnen(tx.error);
      tx.onabort = () => ablehnen(tx.error);
    });
  } catch (fehler) {
    // iPadOS trennt die Verbindung manchmal, wenn die App lange im Hintergrund war. Einmal neu verbinden.
    if (versuch === 1 && fehler && (fehler.name === "InvalidStateError" || fehler.name === "UnknownError")) {
      verbindung = null;
      return ausfuehren(store, modus, arbeit, 2);
    }
    throw fehler;
  }
}

export const lies = (store, schluessel) => ausfuehren(store, "readonly", (s) => s.get(schluessel));
export const alle = (store) => ausfuehren(store, "readonly", (s) => s.getAll());
export const schluesselListe = (store) => ausfuehren(store, "readonly", (s) => s.getAllKeys());
export const loesche = (store, schluessel) => ausfuehren(store, "readwrite", (s) => s.delete(schluessel));
/** Bei „sicherungspunkte“ steckt der Schlüssel im Eintrag selbst (id), dann schluessel weglassen. */
export const schreibe = (store, schluessel, wert) =>
  ausfuehren(store, "readwrite", (s) => (schluessel === undefined ? s.put(wert) : s.put(wert, schluessel)));
