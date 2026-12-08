// ===================================================================
// Die EINE zentrale Abfrage: „Welche Stunden habe ich an diesem Tag?“
//
//   stundenAm(datum) → {
//     datum: "JJJJ-MM-TT",
//     art:   "unterricht" | "ferien" | "frei" | "wochenende" | "ausserhalb",
//     name:  Name der Ferien bzw. des freien Tages (sonst ""),
//     schuljahr, plan,
//     stunden: [{ nr, von, bis, kurs, raum, raumAbweichend, raumText, kennung, tw, ausfallTw }]
//              raum = abweichender Raum des Stundenplan-Feldes, sonst Standardraum des Kurses (oder null)
//              raumText = Raumname aus Teacher Workspace, wenn es keinen passenden Raum der Noten-App gibt
//              ausfallTw = Ausfall aus Teacher Workspace ({ grund }) oder null – siehe istAusgefallen()
//   }
//
// Berücksichtigt das Schuljahr, den an diesem Datum gültigen Stundenplan,
// Ferien und freie Tage – und ab Auftrag 11 die Daten aus Teacher Workspace (tw.js):
//   • übernommene Ferien/freie Tage ersetzen die eigenen,
//   • übernommene Stundenpläne gelten ab ihrem „gültig ab“ (davor weiter die eigenen),
//   • übernommene Ausfälle stehen an der Stunde (ausfallTw). Alle Ansichten (Startseite, später „Stunde bewerten“,
// „Jetzt: …“, Stundenausfall) nutzen nur diese Funktion.
// ===================================================================
import * as tresor from "./tresor.js";
import { schuljahrAm, isoDatum, ausIso } from "./modell.js";
import * as tw from "./tw.js";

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

/**
 * Stundenplan, der an einem Datum WIRKLICH gilt: ab dem ersten „gültig ab“ eines übernommenen Plans der
 * übernommene (tw: true), davor der eigene.
 */
export function gueltigerPlan(z, sj, iso) {
  return tw.twPlanAm(z, sj, iso) || planAm(sj, iso);
}

/** Wie aktuellerPlan, aber mit übernommenen Plänen. */
export function aktuellerGueltigerPlan(z, sj, heuteIso) {
  const iso = heuteIso < sj.beginn ? sj.beginn : heuteIso > sj.ende ? sj.ende : heuteIso;
  return gueltigerPlan(z, sj, iso) || (tw.twPlaene(z, sj)[0] ? tw.planUmwandeln(z, tw.twPlaene(z, sj)[0]) : aktuellerPlan(sj, heuteIso));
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

  const frei = tw.freiAm(z, sj, iso);
  if (frei) return { ...ergebnis, art: frei.art, name: frei.name, tw: frei.tw };

  const wochentag = ausIso(iso).getDay(); // 0 = Sonntag
  if (wochentag === 0 || wochentag === 6) return { ...ergebnis, art: "wochenende" };

  const plan = gueltigerPlan(z, sj, iso);
  ergebnis.art = "unterricht";
  ergebnis.plan = plan;
  if (!plan) return ergebnis;
  for (const s of sj.stundenraster) {
    const feld = plan.felder[feldSchluessel(wochentag, s.nr)];
    const k = feld && feld.kurs && z.kurse.find((x) => x.id === feld.kurs);
    if (k && !k.archiviert) { // einzeln archivierte Kurse erscheinen nicht mehr im Stundenplan
      const ausfall = tw.ausfallAm(z, k.id, iso, s.nr);
      ergebnis.stunden.push({
        nr: s.nr,
        von: s.von,
        bis: s.bis,
        kurs: k.id,
        // Raum: abweichender Raum dieses Feldes, sonst Standardraum des Kurses
        raum: raumGueltig(z, feld.raum) || raumGueltig(z, k.standardRaum),
        raumAbweichend: !!raumGueltig(z, feld.raum),
        // Raumname aus Teacher Workspace, wenn die Noten-App keinen Raum mit diesem Namen kennt
        raumText: !raumGueltig(z, feld.raum) && feld.raumText ? feld.raumText : "",
        kennung: stundenKennung(k.id, iso, s.nr),
        tw: !!plan.tw,
        ausfallTw: ausfall ? { grund: ausfall.grund || "", id: ausfall.id, quelle: ausfall.quelle } : null,
      });
    }
  }
  return ergebnis;
}

/**
 * Die EINE Stelle für „Ist diese Stunde ausgefallen?“: eigene Markierung (Unterrichtseintrag e.ausgefallen)
 * ODER Ausfall aus Teacher Workspace.
 *   stunde: Unterrichtsstunde aus stundenAm / stundenEinesTages (trägt ausfallTw) – oder null
 *   z:      nur nötig, wenn keine stunde da ist (dann wird der Ausfall am Eintrag nachgesehen)
 */
export function istAusgefallen(e, stunde = null, z = null) {
  if (e && e.ausgefallen) return true;
  if (stunde) return !!stunde.ausfallTw; // schon wirksam berechnet (bewertung.stundenEinesTages)
  return !!(z && e && twAusfallGilt(e) && tw.ausfallFuerEintrag(z, e));
}

/**
 * Gilt ein Ausfall aus Teacher Workspace für diesen Eintrag? Nein, wenn ich „Doch stattgefunden“ gewählt habe
 * oder die Stunde schon Einträge hat (Bewertung, Zwischenstand, Beobachtung) – dann bleibt sie, nichts wird gelöscht.
 */
export function twAusfallGilt(e) {
  if (!e) return true;
  if (e.stattgefunden) return false;
  const eintraege = e.eintraege && Object.keys(e.eintraege).length;
  const beob = e.beobachtungen && Object.keys(e.beobachtungen).length;
  return !(eintraege || beob || e.abgeschlossen || e.keineBewertung);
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
  const plan = sj && aktuellerGueltigerPlan(z, sj, heuteIso);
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
