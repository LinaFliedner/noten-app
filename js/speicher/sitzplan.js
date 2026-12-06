// ===================================================================
// Die EINE zentrale Quelle für Sitzpläne: „Welcher Sitzplan gilt?“
//
//   sitzplanFuer(kursId, { raum, datum }) → {
//     status:    "ok" | "kein-sitzplan" | "kein-raum" | "kein-kurs",
//     kurs, raum, raster: { breite, tiefe }, pult, tische,
//     plaetze:   [{ id, x, y, tisch, reihe, person: { id, anzeige } | null }],
//     ohnePlatz: [{ id, anzeige }],  frei: [Platz-id],
//     sitzplanId, version, versionen (Anzahl), gespeichert, mitglieder (Anzahl)
//   }
//
// Raum: angegeben, sonst Raum aus der zentralen Stundenabfrage für dieses Datum, sonst Standardraum.
// Version: die neueste; mit Datum die Version, die an diesem Tag galt; mit version eine bestimmte (zum Ansehen).
// Personen, die nicht mehr im Kurs sind, erscheinen als freier Platz.
// Neue Kursmitglieder erscheinen unter „Ohne Platz“.
//
// Alle Ansichten nutzen ausschließlich diese Funktion. Keine Ansicht baut einen Sitzplan selbst.
// ===================================================================
import * as tresor from "./tresor.js";
import * as m from "./modell.js";
import * as r from "./raeume.js";
import { stundenAm } from "./unterricht.js";
import { twPlaene, planUmwandeln } from "./tw.js";
import { jetzt } from "../kern/zeit.js";

/** Eindeutige Anzeigenamen: Vorname, bei Doppelten mit Anfangsbuchstaben des Nachnamens („Lena M.“). */
export function anzeigeNamen(personen) {
  const namen = new Map();
  const gruppen = new Map();
  for (const p of personen) {
    const v = (p.vorname || p.nachname).trim();
    const schluessel = v.toLocaleLowerCase("de");
    if (!gruppen.has(schluessel)) gruppen.set(schluessel, []);
    gruppen.get(schluessel).push(p);
  }
  for (const gruppe of gruppen.values()) {
    if (gruppe.length === 1) {
      const p = gruppe[0];
      namen.set(p.id, (p.vorname || p.nachname).trim());
      continue;
    }
    let laenge = 1;
    const max = Math.max(...gruppe.map((p) => p.nachname.length));
    while (laenge < max) {
      const kuerzel = gruppe.map((p) => p.nachname.slice(0, laenge).toLocaleLowerCase("de"));
      if (new Set(kuerzel).size === gruppe.length) break;
      laenge += 1;
    }
    for (const p of gruppe) {
      const kurz = p.nachname.slice(0, laenge);
      namen.set(p.id, p.vorname ? `${p.vorname} ${kurz}${kurz.length < p.nachname.length ? "." : ""}` : p.nachname);
    }
  }
  return namen;
}

/** Raum eines Kurses an einem Tag: aus der Stundenabfrage, sonst Standardraum. */
export function raumFuerKurs(z, kursObj, iso) {
  const stunde = stundenAm(iso, z).stunden.find((s) => s.kurs === kursObj.id && s.raum);
  if (stunde) return stunde.raum;
  const std = kursObj.standardRaum && r.raum(z, kursObj.standardRaum);
  return std && !std.geloescht ? std.id : null;
}

/** Alle Räume, die ein Kurs nutzt (Standardraum, Stundenplan, vorhandene Sitzpläne). */
export function raeumeDesKurses(z, kursObj) {
  const ids = new Set();
  if (kursObj.standardRaum) ids.add(kursObj.standardRaum);
  const sj = m.schuljahr(z, kursObj.schuljahr);
  if (sj) for (const plan of sj.stundenplaene) for (const f of Object.values(plan.felder)) if (f && f.kurs === kursObj.id && f.raum) ids.add(f.raum);
  // Übernommene Stundenpläne (Teacher Workspace): eigener Raum oder Raum gleichen Namens
  if (sj) for (const p of twPlaene(z, sj)) for (const f of Object.values(planUmwandeln(z, p).felder)) if (f.kurs === kursObj.id && f.raum) ids.add(f.raum);
  for (const sp of z.sitzplaene) if (sp.kurs === kursObj.id) ids.add(sp.raum);
  return [...ids].map((id) => r.raum(z, id)).filter((x) => x && (!x.geloescht || z.sitzplaene.some((sp) => sp.kurs === kursObj.id && sp.raum === x.id)));
}

const tag = (iso) => iso.slice(0, 10);

function mitgliederAm(z, kursId, iso) {
  return m
    .zugehoerigkeitenVonKurs(z, kursId)
    // Mitglied an einem Tag: nicht vorher ausgetreten. (Wer später angelegt wurde, gehört auch zu früheren
    // Stunden – Kurse werden oft erst nach Schuljahresbeginn eingetragen.)
    .filter((zu) => (iso ? !zu.bis || zu.bis > iso : !zu.bis))
    .map((zu) => m.person(z, zu.person))
    .filter(Boolean);
}

export function sitzplanFuer(kursId, { raum: raumId = null, datum = null, version: versionId = null } = {}, z = tresor.daten()) {
  const kursObj = m.kurs(z, kursId);
  if (!kursObj) return { status: "kein-kurs", plaetze: [], ohnePlatz: [], frei: [] };
  const iso = datum ? (typeof datum === "string" ? datum : m.isoDatum(datum)) : null;
  const heute = m.isoDatum(jetzt());
  const rid = raumId || raumFuerKurs(z, kursObj, iso || heute);
  const raumObj = rid ? r.raum(z, rid) : null;

  const mitglieder = m.personenSortiert(mitgliederAm(z, kursObj.id, iso));
  const namen = anzeigeNamen(mitglieder);
  const leer = { kurs: kursObj, raum: raumObj, mitglieder: mitglieder.length, sitzplanId: null, version: null, versionen: 0, gespeichert: null };

  if (!raumObj) {
    return { ...leer, status: "kein-raum", raster: null, pult: null, tische: [], plaetze: [], frei: [], ohnePlatz: mitglieder.map((p) => ({ id: p.id, anzeige: namen.get(p.id) })) };
  }

  const sp = z.sitzplaene.find((s) => s.kurs === kursObj.id && s.raum === raumObj.id) || null;
  let version = null;
  if (sp && sp.versionen.length) {
    if (versionId) version = sp.versionen.find((v) => v.id === versionId) || null;
    else if (iso) version = [...sp.versionen].filter((v) => tag(v.gespeichert) <= iso).pop() || null;
    else version = sp.versionen[sp.versionen.length - 1];
  }

  const istMitglied = new Set(mitglieder.map((p) => p.id));
  const hinweisAn = !!z.einstellungen.hinweisPunkt;
  const reihen = r.reihen(raumObj);
  const gesetzt = new Set();
  const belegung = version ? version.belegung : {};
  const plaetze = r.plaetze(raumObj).map((pl) => {
    const pid = belegung[pl.id];
    let person = null;
    if (pid && istMitglied.has(pid) && !gesetzt.has(pid)) {
      gesetzt.add(pid);
      person = { id: pid, anzeige: namen.get(pid), hinweis: hinweisAn && m.hatSensibleAngaben(m.person(z, pid)) };
    }
    return { ...pl, reihe: reihen.get(pl.y), person };
  });

  return {
    ...leer,
    status: version ? "ok" : "kein-sitzplan",
    raster: { breite: raumObj.breite, tiefe: raumObj.tiefe },
    pult: raumObj.pult,
    tische: raumObj.tische,
    plaetze,
    frei: plaetze.filter((p) => !p.person).map((p) => p.id),
    ohnePlatz: mitglieder.filter((p) => !gesetzt.has(p.id)).map((p) => ({ id: p.id, anzeige: namen.get(p.id), hinweis: hinweisAn && m.hatSensibleAngaben(p) })),
    sitzplanId: sp ? sp.id : null,
    version,
    versionen: sp ? sp.versionen.length : 0,
    gespeichert: version ? version.gespeichert : null,
  };
}

/** Platz einer Person in einem Ergebnis (oder null). */
export const platzVon = (ergebnis, personId) => ergebnis.plaetze.find((p) => p.person && p.person.id === personId) || null;

/**
 * Reihenfolge „von vorne links nach hinten rechts“ – so, wie die Lehrkraft den Plan gerade sieht.
 * Personen ohne Platz kommen ans Ende. Gibt eine Map Person-id → Rang zurück.
 */
export function sitzReihenfolge(ergebnis, blickrichtung) {
  const rang = new Map();
  const sortiert = ergebnis.plaetze
    .filter((p) => p.person)
    .sort((a, b) => a.y - b.y || (blickrichtung === "vorne" ? b.x - a.x : a.x - b.x));
  sortiert.forEach((p, n) => rang.set(p.person.id, n));
  return rang;
}

// ---------- Ändern (nur innerhalb von tresor.aendern, nur bei „Sitzplan speichern“) ----------
/** Speichert eine neue Version. Frühere Versionen bleiben unverändert. */
export function neueVersion(d, kursId, raumId, belegung, zeitpunkt) {
  const k = d.kurse.find((x) => x.id === kursId);
  if (!k) throw new m.ModellFehler("KEIN_KURS");
  m.pruefeBeschreibbar(d, k.schuljahr);
  let sp = d.sitzplaene.find((s) => s.kurs === kursId && s.raum === raumId);
  if (!sp) {
    sp = { id: m.neueId(), kurs: kursId, raum: raumId, versionen: [] };
    d.sitzplaene.push(sp);
  }
  sp.versionen.push({ id: m.neueId(), gespeichert: zeitpunkt.toISOString(), belegung: { ...belegung } });
  return sp.id;
}
