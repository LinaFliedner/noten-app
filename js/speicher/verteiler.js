// ===================================================================
// E-Mail-Verteiler (Nachtrag 09.12., Konzept aus KlassenKompass, hier neu umgesetzt).
// Die EINE Stelle, die entscheidet, welche Adressen in einen Verteiler dürfen:
//   Eltern:  personen[].kontakte[].email – aber nie Kontakte mit nichtVerteiler: true
//   Schüler: personen[].schuelermail
// Mehrere Adressen in einem Feld (Komma, Semikolon, Zeilenumbruch) werden einzeln behandelt; Einträge ohne „@“
// werden nicht übernommen („Adresse prüfen“); doppelte Adressen fallen über die ganze Auswahl weg (Groß-/Klein-
// schreibung egal, die erste Schreibweise bleibt). Die App verschickt nichts und speichert keine Verteilerliste.
// Keine Adressen oder Namen in Logs.
// ===================================================================

/** Ein Feld in einzelne, getrimmte Einträge zerlegen. */
export function teile(text) {
  return String(text || "")
    .split(/[,;\n\r]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export const gueltig = (a) => /^[^@\s]+@[^@\s]+$/.test(a);

/** Rohe Felder einer Person für eine Art („eltern“ | „schueler“) – nur erlaubte Kontakte. */
export function felderVon(p, art) {
  if (!p) return [];
  if (art === "schueler") return [p.schuelermail || ""];
  return (p.kontakte || []).filter((c) => !c.nichtVerteiler).map((c) => c.email || "");
}

/** Adressen einer Person → { adressen: [gültig], pruefen: [ohne @] } (innerhalb der Person ohne Doppelte). */
export function adressenVon(p, art) {
  const adressen = [];
  const pruefen = [];
  const gesehen = new Set();
  for (const feld of felderVon(p, art))
    for (const a of teile(feld)) {
      if (!gueltig(a)) {
        pruefen.push(a);
        continue;
      }
      const k = a.toLocaleLowerCase("de");
      if (!gesehen.has(k)) gesehen.add(k), adressen.push(a);
    }
  return { adressen, pruefen };
}

/**
 * Verteiler für ausgewählte Personen → { text, adressen, ausgewaehlt, ohneAdresse, proPerson: Map(id → {adressen, pruefen}) }
 * text = genau das, was kopiert wird: „a@x.org, b@x.org“.
 */
export function verteiler(personen, ausgewaehlt, art) {
  const auswahl = new Set(ausgewaehlt);
  const proPerson = new Map();
  const adressen = [];
  const gesehen = new Set();
  let ohneAdresse = 0;
  let anzahl = 0;
  for (const p of personen) {
    const x = adressenVon(p, art);
    proPerson.set(p.id, x);
    if (!auswahl.has(p.id)) continue;
    anzahl += 1;
    if (!x.adressen.length) ohneAdresse += 1;
    for (const a of x.adressen) {
      const k = a.toLocaleLowerCase("de");
      if (!gesehen.has(k)) gesehen.add(k), adressen.push(a);
    }
  }
  return { text: adressen.join(", "), adressen, ausgewaehlt: anzahl, ohneAdresse, proPerson };
}
