// Startet die Berechnung eines Sitzplan-Vorschlags im Hintergrund, damit die Oberfläche bedienbar bleibt.
// Ohne Web-Worker-Unterstützung wird (nach einem kurzen Moment für den Hinweis) direkt gerechnet.
import { suchen } from "../speicher/sitzvorschlag.js";

export function vorschlagBerechnen(problem, optionen) {
  return new Promise((fertig, fehler) => {
    let worker = null;
    try {
      worker = new Worker(new URL("./vorschlag-worker.js", import.meta.url), { type: "module" });
    } catch {
      worker = null;
    }
    if (!worker) {
      setTimeout(() => {
        try {
          fertig(suchen(problem, optionen));
        } catch (f) {
          fehler(f);
        }
      }, 30);
      return;
    }
    const stopp = setTimeout(() => {
      worker.terminate();
      fehler(new Error("ZEIT"));
    }, (optionen.zeitMs || 1500) + 8000);
    worker.onmessage = (e) => {
      clearTimeout(stopp);
      worker.terminate();
      if (e.data && e.data.ergebnis) fertig(e.data.ergebnis);
      else fehler(new Error("RECHNEN"));
    };
    worker.onerror = () => {
      clearTimeout(stopp);
      worker.terminate();
      // Rückfall: direkt rechnen
      try {
        fertig(suchen(problem, optionen));
      } catch (f) {
        fehler(f);
      }
    };
    worker.postMessage({ problem, optionen });
  });
}
