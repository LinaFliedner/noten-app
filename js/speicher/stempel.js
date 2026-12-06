// ===================================================================
// Die EINE Bewertungslogik für Pop-up am Platz, Listenansicht und Stempelleiste (Nachtrag Stempelleiste).
//
//   stempel = { art: "leistung", wert: "1" … "5" } | { art: "fehlt" } | { art: "material" }
//           | { art: "beobachtung", eintrag: <Kurzbeobachtung-id> } | { art: "radierer" }
//
// Regeln:
//   • Smiley: ersetzt einen anderen Smiley; auf „fehlt“ → „fehlt“ wird entfernt, der Smiley gesetzt.
//   • „fehlt“: entfernt den Smiley.
//   • „Material fehlt“ und Beobachtungen kommen nur dazu und ersetzen nichts.
//   • Dieselbe Person mit demselben Stempel noch einmal → wird wieder entfernt (an/aus).
//   • Radierer: entfernt Smiley bzw. „fehlt“.
// Alle Funktionen arbeiten auf der Kopie eines Unterrichtseintrags (innerhalb von tresor.unterrichtAendern).
// ===================================================================
import { personAendern, fehlt } from "./bewertung.js";
import * as bo from "./beobachtungen.js";

const angaben = (e, pid) => (e && e.eintraege && e.eintraege[pid]) || {};

/** Hat die Person diesen Stempel in dieser Stunde schon? */
export function hat(e, pid, st) {
  const p = angaben(e, pid);
  if (st.art === "leistung") return p.leistung === st.wert && !fehlt(p);
  if (st.art === "fehlt") return fehlt(p);
  if (st.art === "material") return !!p.material;
  if (st.art === "beobachtung") return bo.vonStunde(e, pid).some((x) => x.eintrag === st.eintrag);
  if (st.art === "radierer") return !p.leistung && !fehlt(p);
  return false;
}

/** Stempel setzen (an = true) oder entfernen (an = false). */
export function setzen(e, pid, st, an, { zeit = "" } = {}) {
  if (st.art === "leistung") {
    if (an && fehlt(angaben(e, pid))) personAendern(e, pid, "fehlt", false);
    return personAendern(e, pid, "leistung", an ? st.wert : null);
  }
  if (st.art === "fehlt") return personAendern(e, pid, "fehlt", an);
  if (st.art === "material") return personAendern(e, pid, "material", an);
  if (st.art === "radierer") {
    personAendern(e, pid, "fehlt", false);
    return personAendern(e, pid, "leistung", null);
  }
  if (st.art === "beobachtung") {
    if (an) bo.hinzufuegen(e, [pid], st.eintrag, { zeit });
    else for (const x of bo.vonStunde(e, pid).filter((y) => y.eintrag === st.eintrag)) bo.entfernen(e, pid, x.id);
  }
  return e;
}

/** Ein Tipp mit einem Stempel auf eine Person: an/aus (Radierer entfernt nur). */
export function tippen(e, pid, st, opt = {}) {
  return setzen(e, pid, st, st.art === "radierer" ? true : !hat(e, pid, st), opt);
}

/**
 * Mehrere Personen auf einmal (ganzer Tisch): Haben schon alle den Stempel, wird er bei allen entfernt,
 * sonst bekommen ihn alle, die ihn noch nicht haben. → Anzahl geänderter Personen
 */
export function mehrere(e, pids, st, opt = {}) {
  if (st.art === "radierer") {
    for (const pid of pids) setzen(e, pid, st, true, opt);
    return pids.length;
  }
  const alleHaben = pids.every((pid) => hat(e, pid, st));
  let n = 0;
  for (const pid of pids)
    if (hat(e, pid, st) === alleHaben) {
      setzen(e, pid, st, !alleHaben, opt);
      n += 1;
    }
  return n;
}

/** Wie oft wurde der Stempel in dieser Stunde vergeben? */
export function anzahl(e, pids, st) {
  if (st.art === "radierer") return 0;
  return pids.filter((pid) => hat(e, pid, st)).length;
}

/** Personen ohne Smiley und ohne „fehlt“ (für „Allen ohne Smiley geben“). */
export const ohneSmiley = (e, pids) => pids.filter((pid) => !angaben(e, pid).leistung && !fehlt(angaben(e, pid)));

/** Die zuletzt benutzten Kurzbeobachtungen (aus den gespeicherten Beobachtungen, neueste zuerst). */
export function letzteBeobachtungen(z, anzahl = 3) {
  const liste = [...bo.alle(z)].sort((a, b) => (a.zeit === b.zeit ? (a.datum < b.datum ? 1 : -1) : a.zeit < b.zeit ? 1 : -1));
  const ids = [];
  for (const x of liste) {
    if (ids.includes(x.eintrag)) continue;
    if (!bo.auswaehlbar(z, bo.eintrag(z, x.eintrag))) continue;
    ids.push(x.eintrag);
    if (ids.length >= anzahl) break;
  }
  return ids.map((id) => bo.eintrag(z, id));
}
