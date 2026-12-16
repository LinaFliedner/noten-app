// Leistungstypen (Nachtrag 09.12.): Klassenarbeit, Test, Projekt … mit Standardbereich und Standardgewichtung.
//   z.einstellungen.noten.leistungstypen = [{ id, name, stufe: "I" | "II", bereich: "schriftlich" | "somi" | "sonstige", gewicht, ausgeblendet, fest? }]
//   "somi" = Tests (bzw. erster freier Bereich), "sonstige" = Bereich „Sonstige Leistungen“ (Nachtrag 16.12.).
//   z.leistungen[].typ = Typ-id (optional). Die Berechnung bleibt allein in noten.js – der Typ ist nur eine Angabe.
import * as m from "./modell.js";
import { standardLeistungstypen } from "./format.js";

export const alleTypen = (z) => ((((z && z.einstellungen) || {}).noten || {}).leistungstypen) || standardLeistungstypen();
export const typ = (z, id) => alleTypen(z).find((t) => t.id === id) || null;
export const stufeVon = (kurs) => (m.istSekII(kurs) ? "II" : "I");
/** Sichtbare Typen für einen Kurs (seine Stufe), in Reihenfolge. */
export const typenFuer = (z, kurs) => alleTypen(z).filter((t) => t.stufe === stufeVon(kurs) && !t.ausgeblendet);
export const verwendet = (z, id) => (z.leistungen || []).some((l) => l.typ === id);

/** Name der Bereich-Angabe eines Typs. */
export const BEREICH_NAMEN = { schriftlich: "schriftlich", somi: "Tests", sonstige: "Sonstige Leistungen" };
/** Der Bereich „Sonstige Leistungen“ eines Kurses (oder null). */
export const sonstigerBereich = (kurs) => (((kurs && kurs.noten) || {}).bereiche || []).find((b) => b.sonstige) || null;

/**
 * Bereich im Kurs für einen Typ: „schriftlich“, wenn der Kurs einen schriftlichen Anteil hat; „sonstige“ → der Bereich
 * „Sonstige Leistungen“; sonst der Bereich gleichen Namens oder der erste übrige Bereich für Einzelleistungen.
 */
export function bereichFuer(kurs, t) {
  const noten = kurs.noten || { schriftlich: 0, bereiche: [] };
  const einzel = (noten.bereiche || []).filter((b) => b.art !== "muendlich" && b.art !== "eva" && !b.ausgeblendet);
  if (t.bereich === "schriftlich" && (Number(noten.schriftlich) || 0) > 0) return "schriftlich";
  const gleich = einzel.find((b) => b.name.trim().toLocaleLowerCase("de") === t.name.trim().toLocaleLowerCase("de"));
  if (gleich) return gleich.id;
  const so = einzel.find((b) => b.sonstige);
  if (t.bereich === "sonstige" && so) return so.id;
  const uebrig = einzel.filter((b) => !b.sonstige);
  return ((uebrig[0] || einzel[0]) || {}).id || ((Number(noten.schriftlich) || 0) > 0 ? "schriftlich" : null);
}

/** Leistungen eines Kurses, deren Typ zu „Sonstige Leistungen“ gehört, die aber in einem anderen Bereich der SoMi liegen. */
export function falschEinsortiert(z, kurs) {
  const so = sonstigerBereich(kurs);
  if (!so) return [];
  return (z.leistungen || []).filter((l) => l.kurs === kurs.id && l.typ && l.bereich !== "schriftlich" && l.bereich !== so.id && (typ(z, l.typ) || {}).bereich === "sonstige");
}

// ---------- Ändern (innerhalb von tresor.aendern) ----------
const liste = (d) => {
  d.einstellungen.noten = d.einstellungen.noten || {};
  if (!d.einstellungen.noten.leistungstypen) d.einstellungen.noten.leistungstypen = standardLeistungstypen();
  return d.einstellungen.noten.leistungstypen;
};
export function typAnlegen(d, { name, stufe, bereich, gewicht = 1 }) {
  const t = { id: m.neueId(), name: String(name).trim(), stufe, bereich: ["schriftlich", "sonstige"].includes(bereich) ? bereich : "somi", gewicht: Number(gewicht) > 0 ? Number(gewicht) : 1, ausgeblendet: false };
  if (!t.name) throw new Error("Name fehlt");
  liste(d).push(t);
  return t;
}
export function typSetzen(d, id, neu) {
  const t = liste(d).find((x) => x.id === id);
  if (t) Object.assign(t, neu);
  return t;
}
/** Nur unbenutzte eigene Typen lassen sich löschen; sonst ausblenden. */
export function typLoeschen(d, id) {
  if (verwendet(d, id)) return false;
  d.einstellungen.noten.leistungstypen = liste(d).filter((t) => t.id !== id);
  return true;
}
