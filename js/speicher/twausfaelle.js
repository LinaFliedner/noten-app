// Vorschau der Ausfälle beim Einlesen aus Teacher Workspace (Nachtrag „Ausfälle übernehmen“).
// Rechnet auf einer Kopie: Datei probehalber übernehmen, dann alle Stunden des Schuljahres prüfen.
// Nur Zahlen und Kursnamen/Daten für die Anzeige – nichts wird gespeichert oder protokolliert.
import * as m from "./modell.js";
import * as b from "./bewertung.js";
import * as tw from "./tw.js";

function plusTage(iso, n) {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + n);
  return m.isoDatum(d);
}

/** Alle Stunden eines Schuljahres mit Ausfall aus Teacher Workspace → { wirksam: Map, bleibt: Map } (Schlüssel = Kennung). */
export function ausfaelleIm(z, sj) {
  const wirksam = new Map();
  const bleibt = new Map();
  if (!sj) return { wirksam, bleibt };
  for (let iso = sj.beginn; iso <= sj.ende; iso = plusTage(iso, 1)) {
    for (const s of b.stundenEinesTages(z, iso).stunden) {
      if (s.ausfallTw) wirksam.set(s.kennung, { s, grund: s.ausfallTw.grund });
      else if (s.ausfallTwRoh) {
        const e = b.eintragVon(z, s);
        if (!(e && e.stattgefunden)) bleibt.set(s.kennung, { s, grund: s.ausfallTwRoh.grund }); // hat schon Einträge
      }
    }
  }
  return { wirksam, bleibt };
}

/**
 * Was ändert die Datei an den Ausfällen? → { neu: [..], aufgehoben: [..], bleibt: [..], sperrend, gruppen }
 * gruppen = [{ grund, text }] für die Zeile „Ausfälle: 6 Stunden – Wandertag (Do 10.12.), …“.
 */
export function ausfallVorschau(z, sjId, datei, { zuordnung = {} } = {}) {
  const sj = z.schuljahre.find((s) => s.id === sjId);
  const klon = structuredClone(z);
  tw.anwenden(klon, sjId, datei, { zuordnung, jetztIso: "" });
  const vorher = ausfaelleIm(z, sj);
  const nachher = ausfaelleIm(klon, sj);
  const neu = [...nachher.wirksam].filter(([k]) => !vorher.wirksam.has(k)).map(([, x]) => x);
  const aufgehoben = [...vorher.wirksam].filter(([k]) => !nachher.wirksam.has(k)).map(([, x]) => x);
  const bleibt = [...nachher.bleibt].filter(([k]) => !vorher.bleibt.has(k)).map(([, x]) => x);
  const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  const tagText = (iso) => `${WT[m.ausIso(iso).getDay()]} ${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  const nachGrund = new Map();
  for (const x of neu) {
    const g = x.grund || "Ausfall";
    if (!nachGrund.has(g)) nachGrund.set(g, new Set());
    nachGrund.get(g).add(x.s.datum);
  }
  const gruppen = [...nachGrund].map(([grund, tage]) => ({ grund, text: `${grund} (${[...tage].sort().map(tagText).join(", ")})` }));
  const zeile = (x) => {
    const k = m.kurs(klon, x.s.kurs);
    const nr = x.s.stunden.length > 1 ? `${x.s.stunden[0]}.–${x.s.stunden[x.s.stunden.length - 1]}. Std.` : `${x.s.stunden[0]}. Std.`;
    return `${k ? m.kuerzelVon(k) : "Kurs"}, ${tagText(x.s.datum)}, ${nr}`;
  };
  return {
    neu: neu.map((x) => ({ text: zeile(x), grund: x.grund })),
    aufgehoben: aufgehoben.map((x) => ({ text: zeile(x), grund: x.grund })),
    bleibt: bleibt.map((x) => ({ text: zeile(x), grund: x.grund })),
    sperrend: (datei.termine || []).filter((t) => t.sperrt).length,
    gruppen,
  };
}
