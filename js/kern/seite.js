// Neu zeichnen der aktuellen Seite – ohne dass Bereiche den Hauptrahmen importieren müssen.
let zeichnen = () => {};

export function registriereZeichnen(f) {
  zeichnen = f;
}

/** Aktuelle Seite neu zeichnen und an der gleichen Stelle bleiben (nach kleinen Änderungen). */
export function neuZeichnenAnOrt() {
  const y = window.scrollY;
  zeichnen();
  window.scrollTo(0, y);
}

/** Wird bei jedem Seitenwechsel mit der neuen Adresse aufgerufen (z. B. Gesprächsansicht ausschalten). */
export const seitenwechsel = new Set();

/** Offenes Schnellbewertungs-Pop-up (Adresse oder null) – für „Weiterarbeiten“, ohne Ring-Importe. */
export const sbZustand = { adresse: null };
