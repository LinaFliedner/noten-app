// Hintergrund-Rechner für den Sitzplan-Vorschlag (Web Worker, nur eigene Datei der App).
// Bekommt ein „Problem“ (nur Zahlen), rechnet, schickt das Ergebnis zurück. Speichert nichts.
// Fehlermeldungen enthalten keine Namen oder Regeln.
import { suchen } from "../speicher/sitzvorschlag.js";

self.onmessage = (ereignis) => {
  try {
    const { problem, optionen } = ereignis.data;
    self.postMessage({ ergebnis: suchen(problem, optionen) });
  } catch {
    self.postMessage({ fehler: true });
  }
};
