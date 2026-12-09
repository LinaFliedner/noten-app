// Startausstattung und Standard-Einstellungen der Beobachtungen.
// Eigene kleine Datei ohne weitere Abhängigkeiten (wird auch von format.js bei der Umwandlung genutzt).
const neueId = () => crypto.randomUUID();

export const STANDARD_EINSTELLUNGEN = { schwelle: 2, lehrkraftName: "", unterschrift: "aus", haeufig: "auto" };

// Startausstattung (Abschnitt 2 des Auftrags). Danach frei änderbar.
const START = [
  ["Arbeitshaltung und Leistungsbereitschaft", ["arbeitet konzentriert", "bleibt auch bei schwierigen Aufgaben dran", "arbeitet zügig und sorgfältig"], ["lässt sich leicht ablenken", "beginnt Aufgaben erst nach Aufforderung", "arbeitet oberflächlich"]],
  ["Zuverlässigkeit", ["erledigt Hausaufgaben zuverlässig", "hält Absprachen ein"], ["Hausaufgaben fehlen", "hält Absprachen nicht ein"]],
  ["Selbstständigkeit", ["löst Aufgaben selbstständig", "holt sich gezielt Hilfe"], ["braucht häufig Unterstützung beim Start", "wartet auf Hilfe, statt es selbst zu versuchen"]],
  ["Organisation", ["Hefter ordentlich und vollständig", "plant Arbeitsschritte sinnvoll"], ["Hefter unvollständig", "Arbeitsblätter fehlen"]],
  ["Umgang mit Material und Medien", ["geht sorgsam mit Material um", "nutzt digitale Medien zielgerichtet"], ["nutzt Tablet/Handy für Unterrichtsfremdes", "geht unachtsam mit Material um"]],
  ["Mündliche Beteiligung", ["meldet sich häufig", "bringt eigene Ideen ein", "spricht verständlich vor der Klasse"], ["beteiligt sich selten", "ruft rein"]],
  ["Kreativität", ["findet originelle Lösungen", "gestaltet Ergebnisse ansprechend"], ["bringt wenig eigene Ideen ein"]],
  ["Sozialverhalten", ["hilft anderen", "arbeitet gut im Team", "geht respektvoll mit anderen um"], ["stört die Gruppenarbeit", "geht unfreundlich mit anderen um"]],
  ["Regelverhalten", ["hält Gesprächsregeln ein", "ist pünktlich und vorbereitet"], ["stört den Unterricht", "hält Gesprächsregeln nicht ein"]],
  ["Persönliche Entwicklung", ["traut sich mehr zu", "hat sich deutlich verbessert", "nimmt Feedback an"], ["wirkt unsicher", "reagiert ablehnend auf Kritik"]],
];

// Zwei feste Einträge für die Stempelleiste: „Bemerkung positiv“ (+) und „Bemerkung negativ“ (−).
// Feste Kennungen, damit die Stempel sie immer finden. Umbenennen und Ausblenden geht, Löschen nicht.
export const ALLGEMEIN = "allgemein";
export const BEMERKUNG_POSITIV = "bemerkung-positiv";
export const BEMERKUNG_NEGATIV = "bemerkung-negativ";
export const FESTE_EINTRAEGE = [BEMERKUNG_POSITIV, BEMERKUNG_NEGATIV];

/** Ergänzt Kategorie „Allgemein“ und die beiden festen Bemerkungen, falls sie fehlen (ändert nichts anderes). */
export function allgemeinErgaenzen(bib) {
  const b = { kategorien: [...((bib && bib.kategorien) || [])], eintraege: [...((bib && bib.eintraege) || [])] };
  if (!b.kategorien.some((k) => k.id === ALLGEMEIN)) b.kategorien.push({ id: ALLGEMEIN, name: "Allgemein", ausgeblendet: false, fest: true });
  if (!b.eintraege.some((e) => e.id === BEMERKUNG_POSITIV)) b.eintraege.push({ id: BEMERKUNG_POSITIV, kategorie: ALLGEMEIN, art: "staerke", text: "positive Bemerkung", ausgeblendet: false, fest: true });
  if (!b.eintraege.some((e) => e.id === BEMERKUNG_NEGATIV)) b.eintraege.push({ id: BEMERKUNG_NEGATIV, kategorie: ALLGEMEIN, art: "entwicklung", text: "negative Bemerkung", ausgeblendet: false, fest: true });
  return b;
}

/** Neue Bibliothek mit der Startausstattung (eigene Kennungen). */
export function startBibliothek() {
  const kategorien = [];
  const eintraege = [];
  for (const [name, staerken, entwicklung] of START) {
    const id = neueId();
    kategorien.push({ id, name, ausgeblendet: false });
    for (const text of staerken) eintraege.push({ id: neueId(), kategorie: id, art: "staerke", text, ausgeblendet: false });
    for (const text of entwicklung) eintraege.push({ id: neueId(), kategorie: id, art: "entwicklung", text, ausgeblendet: false });
  }
  return allgemeinErgaenzen({ kategorien, eintraege });
}
