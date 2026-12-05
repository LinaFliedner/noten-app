// ===================================================================
// Die EINE zentrale Abfrage: „Welche Stunden habe ich an diesem Tag?“
//
//   stundenAm(datum) → {
//     datum: "JJJJ-MM-TT",
//     art:   "unterricht" | "ferien" | "frei" | "wochenende" | "ausserhalb",
//     name:  Name der Ferien bzw. des freien Tages (sonst ""),
//     schuljahr, plan,
//     stunden: [{ nr, von, bis, kurs, raum, raumAbweichend, kennung }]
//              raum = abweichender Raum des Stundenplan-Feldes, sonst Standardraum des Kurses (oder null)
//   }
//
// Berücksichtigt das Schuljahr, den an diesem Datum gültigen Stundenplan,
// Ferien und freie Tage. Alle Ansichten (Startseite, später „Stunde bewerten“,
// „Jetzt: …“, Stundenausfall) nutzen nur diese Funktion.
// ===================================================================
import * as tresor from "./tresor.js";
import { schuljahrAm, isoDatum, ausIso } from "./modell.js";

export const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr"];
export const WOCHENTAGE_LANG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag"];

/** Eindeutiger Name einer einzelnen Unterrichtsstunde (Kurs + Datum + Stunde). */
export const stundenKennung = (kursId, iso, nr) => `${kursId}|${iso}|${nr}`;

export const feldSchluessel = (tag, nr) => `${tag}-${nr}`;

/** Stundenplan, der an einem Datum gilt (der mit dem spätesten „gültig ab“ bis zu diesem Tag). */
export function planAm(sj, iso) {
  const sortiert = [...sj.stundenplaene].sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb));
  let gefunden = null;
  for (const plan of sortiert) if (plan.gueltigAb <= iso) gefunden = plan;
  return gefunden;
}

/** Stundenplan, der „heute“ gilt – außerhalb des Schuljahres der erste bzw. letzte Plan. */
export function aktuellerPlan(sj, heuteIso) {
  const iso = heuteIso < sj.beginn ? sj.beginn : heuteIso > sj.ende ? sj.ende : heuteIso;
  return planAm(sj, iso) || [...sj.stundenplaene].sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb))[0] || null;
}

export function stundenAm(datum, z = tresor.daten()) {
  const iso = typeof datum === "string" ? datum : isoDatum(datum);
  const ergebnis = { datum: iso, art: "ausserhalb", name: "", schuljahr: null, plan: null, stunden: [] };
  const sj = schuljahrAm(z, iso);
  if (!sj) return ergebnis;
  ergebnis.schuljahr = sj;

  const ferien = sj.ferien.find((f) => f.von <= iso && iso <= f.bis);
  if (ferien) return { ...ergebnis, art: "ferien", name: ferien.name };
  const frei = sj.freieTage.find((f) => f.datum === iso);
  if (frei) return { ...ergebnis, art: "frei", name: frei.name };

  const wochentag = ausIso(iso).getDay(); // 0 = Sonntag
  if (wochentag === 0 || wochentag === 6) return { ...ergebnis, art: "wochenende" };

  const plan = planAm(sj, iso);
  ergebnis.art = "unterricht";
  ergebnis.plan = plan;
  if (!plan) return ergebnis;
  for (const s of sj.stundenraster) {
    const feld = plan.felder[feldSchluessel(wochentag, s.nr)];
    const k = feld && feld.kurs && z.kurse.find((x) => x.id === feld.kurs);
    if (k)
      ergebnis.stunden.push({
        nr: s.nr,
        von: s.von,
        bis: s.bis,
        kurs: k.id,
        // Raum: abweichender Raum dieses Feldes, sonst Standardraum des Kurses
        raum: raumGueltig(z, feld.raum) || raumGueltig(z, k.standardRaum),
        raumAbweichend: !!raumGueltig(z, feld.raum),
        kennung: stundenKennung(k.id, iso, s.nr),
      });
  }
  return ergebnis;
}

/** Raum-id, wenn es den Raum gibt (nicht gelöscht), sonst null. */
function raumGueltig(z, id) {
  return id && (z.raeume || []).some((r) => r.id === id && !r.geloescht) ? id : null;
}

/** Stunde, die zu einer Uhrzeit ("HH:MM") läuft, oder null. */
export function laufendeStunde(stunden, uhrzeit) {
  return stunden.find((s) => s.von <= uhrzeit && uhrzeit < s.bis) || null;
}

/** Aufeinanderfolgende Stunden desselben Kurses zu Blöcken zusammenfassen: [[s1, s2], [s4]] */
export function bloecke(stunden) {
  const ergebnis = [];
  for (const s of stunden) {
    const letzter = ergebnis[ergebnis.length - 1];
    const vorher = letzter && letzter[letzter.length - 1];
    if (vorher && vorher.kurs === s.kurs && vorher.nr + 1 === s.nr) letzter.push(s);
    else ergebnis.push([s]);
  }
  return ergebnis;
}

/** Unterrichtszeiten eines Kurses laut aktuellem Plan, z. B. „Mo 3.–4. · Do 2.“ */
export function unterrichtszeiten(z, kursObj, heuteIso) {
  const sj = z.schuljahre.find((s) => s.id === kursObj.schuljahr);
  const plan = sj && aktuellerPlan(sj, heuteIso);
  if (!plan) return "";
  const teile = [];
  for (let tag = 1; tag <= 5; tag++) {
    const nummern = sj.stundenraster.map((s) => s.nr).filter((nr) => {
      const f = plan.felder[feldSchluessel(tag, nr)];
      return f && f.kurs === kursObj.id;
    });
    if (!nummern.length) continue;
    const bereiche = [];
    for (const nr of nummern) {
      const b = bereiche[bereiche.length - 1];
      if (b && b[1] + 1 === nr) b[1] = nr;
      else bereiche.push([nr, nr]);
    }
    teile.push(`${WOCHENTAGE[tag - 1]} ${bereiche.map(([a, b]) => (a === b ? `${a}.` : `${a}.–${b}.`)).join(", ")}`);
  }
  return teile.join(" · ");
}
