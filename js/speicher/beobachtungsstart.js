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

// Rückmelde-Katalog (Nachtrag 09.12.): zu jeder Bemerkung der Startausstattung ein Satz in Du-Form und – bei
// Entwicklungsbereichen – ein Tipp „So kannst du dich verbessern“. Gespeichert am Bibliothekseintrag als
// rmSatz / rmTipp, in den Einstellungen bearbeitbar. Keine Textgenerierung.
export const RUECKMELDE_KATALOG = {
  "arbeitet konzentriert": ["Du arbeitest konzentriert an deinen Aufgaben."],
  "arbeitet konzentriert und ausdauernd": ["Du arbeitest konzentriert an deinen Aufgaben."],
  "bleibt auch bei schwierigen Aufgaben dran": ["Du gibst auch bei schwierigen Aufgaben nicht auf."],
  "arbeitet zügig und sorgfältig": ["Du arbeitest zügig und trotzdem sorgfältig."],
  "lässt sich leicht ablenken": ["Du lässt dich im Unterricht noch leicht ablenken.", "Such dir einen Platz, an dem du gut arbeiten kannst, und leg alles weg, was du gerade nicht brauchst."],
  "beginnt Aufgaben erst nach Aufforderung": ["Du fängst mit Aufgaben oft erst an, wenn du daran erinnert wirst.", "Lies dir die Aufgabe direkt durch und schreib den ersten Satz oder Schritt sofort auf."],
  "arbeitet oberflächlich": ["Deine Ergebnisse sind manchmal noch ungenau.", "Lies am Ende noch einmal alles durch und prüfe, ob du jede Teilaufgabe vollständig beantwortet hast."],
  "erledigt Hausaufgaben zuverlässig": ["Du erledigst deine Hausaufgaben zuverlässig."],
  "hält Absprachen ein": ["Auf deine Absprachen ist Verlass."],
  "Hausaufgaben fehlen": ["Deine Hausaufgaben fehlen noch zu oft.", "Notiere jede Hausaufgabe sofort in deinem Planer und erledige sie am besten am selben Tag."],
  "hält Absprachen nicht ein": ["Absprachen hältst du noch nicht immer ein.", "Schreib dir Absprachen auf und frag nach, wenn etwas unklar ist."],
  "löst Aufgaben selbstständig": ["Du löst Aufgaben selbstständig."],
  "holt sich gezielt Hilfe": ["Du holst dir gezielt Hilfe, wenn du sie brauchst."],
  "braucht häufig Unterstützung beim Start": ["Der Start in eine Aufgabe fällt dir noch schwer.", "Unterstreiche die Arbeitsanweisung und überlege dir zuerst nur den ersten kleinen Schritt."],
  "wartet auf Hilfe, statt es selbst zu versuchen": ["Du wartest oft auf Hilfe, bevor du es selbst versuchst.", "Probier es zuerst allein, schau dann ins Heft oder Buch und frag erst danach nach Hilfe."],
  "Hefter ordentlich und vollständig": ["Dein Hefter ist ordentlich und vollständig."],
  "plant Arbeitsschritte sinnvoll": ["Du planst deine Arbeitsschritte sinnvoll."],
  "Hefter unvollständig": ["In deinem Hefter fehlen noch einige Einträge.", "Vergleiche deinen Hefter regelmäßig mit dem einer Mitschülerin oder eines Mitschülers und ergänze, was fehlt."],
  "Arbeitsblätter fehlen": ["Dir fehlen noch häufiger Arbeitsblätter.", "Hefte jedes Arbeitsblatt sofort ein und hol fehlende Blätter direkt in der nächsten Stunde nach."],
  "geht sorgsam mit Material um": ["Du gehst sorgsam mit Material um."],
  "nutzt digitale Medien zielgerichtet": ["Du nutzt digitale Medien zielgerichtet für deine Aufgaben."],
  "nutzt Tablet/Handy für Unterrichtsfremdes": ["Das Tablet oder Handy lenkt dich im Unterricht noch ab.", "Öffne nur die Apps, die du für die Aufgabe brauchst, und lege das Gerät danach weg."],
  "geht unachtsam mit Material um": ["Mit Material gehst du noch nicht immer sorgfältig um.", "Räum dein Material nach der Arbeit ordentlich weg und behandle es so, wie du dein eigenes behandeln würdest."],
  "meldet sich häufig": ["Du beteiligst dich häufig am Unterricht."],
  "bringt eigene Ideen ein": ["Du bringst eigene Ideen in den Unterricht ein."],
  "spricht verständlich vor der Klasse": ["Du sprichst gut verständlich vor der Klasse."],
  "beteiligt sich selten": ["Du beteiligst dich noch selten am Unterrichtsgespräch.", "Nimm dir vor, dich in jeder Stunde mindestens einmal zu melden – auch eine Frage zählt."],
  "ruft rein": ["Du rufst noch häufig in den Unterricht hinein.", "Melde dich und warte, bis du drankommst. Schreib dir deine Idee so lange auf."],
  "findet originelle Lösungen": ["Du findest originelle Lösungen."],
  "gestaltet Ergebnisse ansprechend": ["Du gestaltest deine Ergebnisse ansprechend."],
  "bringt wenig eigene Ideen ein": ["Eigene Ideen bringst du noch wenig ein.", "Überlege dir bei jeder Aufgabe eine eigene Idee oder ein eigenes Beispiel und trau dich, sie zu teilen."],
  "hilft anderen": ["Du hilfst anderen gern."],
  "arbeitet gut im Team": ["Du arbeitest gut im Team."],
  "geht respektvoll mit anderen um": ["Du gehst respektvoll mit anderen um."],
  "stört die Gruppenarbeit": ["In der Gruppenarbeit lenkst du andere noch ab.", "Übernimm in der Gruppe eine feste Aufgabe und konzentriere dich auf euer gemeinsames Ergebnis."],
  "geht unfreundlich mit anderen um": ["Im Umgang mit anderen bist du noch nicht immer freundlich.", "Achte darauf, wie deine Worte bei anderen ankommen, und sprich so, wie du selbst angesprochen werden möchtest."],
  "hält Gesprächsregeln ein": ["Du hältst die Gesprächsregeln ein."],
  "ist pünktlich und vorbereitet": ["Du bist pünktlich und gut vorbereitet."],
  "stört den Unterricht": ["Du störst den Unterricht noch zu oft.", "Nimm Hinweise sofort an und kehre schnell zu deiner Aufgabe zurück."],
  "hält Gesprächsregeln nicht ein": ["Die Gesprächsregeln hältst du noch nicht immer ein.", "Hör anderen bis zum Ende zu und melde dich, wenn du etwas sagen möchtest."],
  "traut sich mehr zu": ["Du traust dir inzwischen mehr zu."],
  "hat sich deutlich verbessert": ["Du hast dich deutlich verbessert."],
  "nimmt Feedback an": ["Du nimmst Rückmeldungen an und setzt sie um."],
  "wirkt unsicher": ["Manchmal bist du dir noch unsicher.", "Trau dich, Fragen zu stellen – Fehler gehören zum Lernen dazu."],
  "reagiert ablehnend auf Kritik": ["Mit Kritik umzugehen fällt dir noch schwer.", "Hör dir Rückmeldungen erst in Ruhe an und überlege dann, was du davon für dich nutzen kannst."],
};

/** Ergänzt rmSatz/rmTipp aus dem Katalog bei Einträgen, die noch keinen Satz haben (ändert sonst nichts). */
export function katalogErgaenzen(bib) {
  if (!bib) return bib;
  const norm = (t) => String(t || "").trim().toLocaleLowerCase("de");
  const index = new Map(Object.entries(RUECKMELDE_KATALOG).map(([k, v]) => [norm(k), v]));
  return {
    ...bib,
    eintraege: (bib.eintraege || []).map((e) => {
      if (e.rmSatz) return e;
      const k = index.get(norm(e.text));
      return k ? { ...e, rmSatz: k[0], rmTipp: e.art === "entwicklung" ? k[1] || "" : "" } : e;
    }),
  };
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
  return katalogErgaenzen(allgemeinErgaenzen({ kategorien, eintraege }));
}
