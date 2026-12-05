// Alles rund um Datum und Uhrzeit. Die App fragt die aktuelle Zeit nur über jetzt() ab.
// Zum Testen (nur auf dem eigenen Rechner, nie online) lässt sich ein Datum vorgeben:
//   http://localhost:8765/noten-app/?testdatum=2026-12-04
//   mit Uhrzeit: ?testdatum=2026-12-07&testzeit=10:15

let versatz = 0;
let testdatumAktiv = false;

export function initTestdatum() {
  const lokal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const parameter = new URLSearchParams(location.search);
  const wert = parameter.get("testdatum");
  const zeit = parameter.get("testzeit"); // z. B. 10:15 – nur zusammen mit testdatum
  if (!lokal || !wert || !/^\d{4}-\d{2}-\d{2}$/.test(wert)) return false;
  const [j, m, t] = wert.split("-").map(Number);
  const echt = new Date();
  const [std, min] = zeit && /^\d{1,2}:\d{2}$/.test(zeit) ? zeit.split(":").map(Number) : [echt.getHours(), echt.getMinutes()];
  const ziel = new Date(j, m - 1, t, std, min, echt.getSeconds());
  versatz = ziel.getTime() - echt.getTime();
  testdatumAktiv = true;
  return true;
}

export function istTestdatumAktiv() {
  return testdatumAktiv;
}

export function jetzt() {
  return new Date(Date.now() + versatz);
}

const zwei = (n) => String(n).padStart(2, "0");

/** "2026-12-05" in Ortszeit */
export function tagesSchluessel(d) {
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}

export function tagesBeginn(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Letzter vergangener Freitag, heute eingeschlossen (0:00 Uhr). */
export function letzterFreitag(d) {
  const x = tagesBeginn(d);
  const abstand = (x.getDay() - 5 + 7) % 7;
  x.setDate(x.getDate() - abstand);
  return x;
}

const fLang = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fTagMonat = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" });
const fKurz = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
const fUhr = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const fKurzTag = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export const datumLang = (d) => fLang.format(d); // Samstag, 5. Dezember 2026
export const datumTagMonat = (d) => fTagMonat.format(d); // Freitag, 4. Dezember
export const datumKurz = (d) => fKurz.format(d); // 05.12.2026
export const uhrzeit = (d) => fUhr.format(d); // 09:41
export const datumMitTag = (d) => fKurzTag.format(d); // Sa., 5. Dez. 2026

/** "heute", "gestern", "vor 3 Tagen" (nach Kalendertagen) */
export function vorTagen(d, heute = jetzt()) {
  const tage = Math.round((tagesBeginn(heute) - tagesBeginn(d)) / 86400000);
  if (tage <= 0) return "heute";
  if (tage === 1) return "gestern";
  return `vor ${tage} Tagen`;
}

export function gruss(d = jetzt()) {
  const stunde = d.getHours();
  if (stunde < 11) return "Guten Morgen";
  if (stunde < 18) return "Guten Tag";
  return "Guten Abend";
}
