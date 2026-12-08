// ===================================================================
// Der Tresor: die EINE zentrale Stelle für alle Daten der App.
//
// Alle Bereiche lesen nur über daten() und ändern nur über aendern().
// Kein Bereich hat eigene Speicherwege.
//
//   daten()            – aktueller Datenbestand (nur lesen, ist schreibgeschützt)
//   aendern(fn)        – Änderung durchführen; gespeichert wird nur, wenn sich wirklich etwas ändert
//
// Außerdem: Einrichten, Entsperren (Code oder Touch ID / Face ID), Sperren,
// Sicherungspunkte, Sicherungsdateien.
// ===================================================================
import * as db from "./idb.js";
import * as k from "./krypto.js";
import * as passkey from "./passkey.js";
import { FORMAT_VERSION, neuerZustand, aufAktuellenStand } from "./format.js";
import { jetzt, tagesSchluessel } from "../kern/zeit.js";

const APP_VERSION = self.NOTEN_APP_VERSION;
const MAX_SICHERUNGSPUNKTE = 7;

export const DATEI_FORMAT = "noten-app-sicherung";
export const DATEI_VERSION = 1;
export const DATEI_ENDUNG = ".notenapp";

export class TresorFehler extends Error {
  constructor(code) {
    super(code);
    this.name = "TresorFehler";
    this.code = code;
  }
}

// Nur im Arbeitsspeicher, solange entsperrt:
let datenschluessel = null;
let zustand = null;
let speicherKette = Promise.resolve();

const beiSperreListe = new Set();
const vorSperreListe = new Set();
const beiAenderungListe = new Set();

// ---------- Hilfen ----------
function tiefEinfrieren(o) {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const wert of Object.values(o)) tiefEinfrieren(wert);
  }
  return o;
}

function pruefeEntsperrt() {
  if (!datenschluessel) throw new TresorFehler("GESPERRT");
}

const zugang = () => db.lies("meta", "zugang");

async function codeEintragErstellen(schluessel, code) {
  const salz = k.zufall(16);
  const huelle = await k.schluesselAusCode(code, salz, k.PBKDF2_RUNDEN);
  return { salz: k.b64(salz), runden: k.PBKDF2_RUNDEN, ...(await k.einpacken(schluessel, huelle)) };
}

/** Gibt den Datenschlüssel zurück oder null, wenn der Code nicht passt. */
async function codeEintragOeffnen(eintrag, code) {
  const huelle = await k.schluesselAusCode(code, k.b64d(eintrag.salz), eintrag.runden);
  try {
    return await k.auspacken(eintrag, huelle);
  } catch {
    return null;
  }
}

async function passkeyEintragOeffnen(eintrag) {
  const ausgabe = await passkey.prfAbfragen(k.b64d(eintrag.kennung), k.b64d(eintrag.prfSalz));
  const huelle = await k.schluesselAusPasskey(ausgabe);
  try {
    return await k.auspacken(eintrag, huelle);
  } catch {
    throw new passkey.PasskeyFehler("PASST_NICHT");
  }
}

/** Vollständiges Paket (für Sicherungspunkte und Sicherungsdateien): alles in einem. */
async function datenPaket(schluessel, z) {
  return { formatVersion: z.formatVersion, ...(await k.verschluesseln(schluessel, z)) };
}

// Ablage im Gerät: Damit ein Tipp in der Schnellbewertung schnell gespeichert ist, liegen die
// Unterrichtseinträge je Schuljahr in einem eigenen verschlüsselten Teilpaket. Im Arbeitsspeicher
// und für alle Bereiche bleibt es EIN Datenbestand (daten()).
const TEIL_PRAEFIX = "unterricht-";
const ohneUnterricht = (z) => {
  const { unterricht, ...rest } = z;
  return rest;
};

async function hauptSchreiben(schluessel, z) {
  await db.schreibe("daten", "zustand", await datenPaket(schluessel, ohneUnterricht(z)));
}

async function jahrSchreiben(schluessel, z, sjId) {
  const jahr = (z.unterricht || {})[sjId];
  if (!jahr || !Object.keys(jahr).length) return db.loesche("daten", TEIL_PRAEFIX + sjId);
  await db.schreibe("daten", TEIL_PRAEFIX + sjId, { formatVersion: z.formatVersion, ...(await k.verschluesseln(schluessel, jahr)) });
}

async function allesSchreiben(schluessel, z) {
  await hauptSchreiben(schluessel, z);
  const jahre = Object.keys(z.unterricht || {});
  for (const sj of jahre) await jahrSchreiben(schluessel, z, sj);
  // Teilpakete von Schuljahren, die es nicht mehr gibt, entfernen
  for (const schl of await db.schluesselListe("daten"))
    if (typeof schl === "string" && schl.startsWith(TEIL_PRAEFIX) && !jahre.includes(schl.slice(TEIL_PRAEFIX.length))) await db.loesche("daten", schl);
}

/** Speicherauftrag in der Warteschlange (nacheinander, nie gleichzeitig). */
function inWarteschlange(arbeit) {
  const auftrag = speicherKette.then(arbeit);
  speicherKette = auftrag.catch(() => {});
  return auftrag;
}

function speichern() {
  const schluessel = datenschluessel;
  const z = zustand;
  return inWarteschlange(() => allesSchreiben(schluessel, z));
}

/** Liest den Datenbestand samt Teilpaketen. */
async function allesLesen(schluessel, paket) {
  let z;
  try {
    z = await k.entschluesseln(schluessel, paket);
  } catch {
    throw new TresorFehler("BESCHAEDIGT");
  }
  if (z.formatVersion >= 4) {
    const unterricht = {};
    for (const schl of await db.schluesselListe("daten")) {
      if (typeof schl !== "string" || !schl.startsWith(TEIL_PRAEFIX)) continue;
      try {
        unterricht[schl.slice(TEIL_PRAEFIX.length)] = await k.entschluesseln(schluessel, await db.lies("daten", schl));
      } catch {
        throw new TresorFehler("BESCHAEDIGT");
      }
    }
    z = { ...z, unterricht: { ...(z.unterricht || {}), ...unterricht } };
  }
  return z;
}

function setzeZustand(z) {
  zustand = tiefEinfrieren(z);
}

function meldeAenderung() {
  // Zeitpunkt der letzten Änderung (für „Sicherung nötig?“, Auftrag 16) – nur eine Uhrzeit, keine Daten
  db.schreibe("meta", "letzteAenderung", { zeit: jetzt().toISOString() }).catch(() => {});
  for (const f of beiAenderungListe) f();
}
/** Zeitpunkt der letzten Änderung an den Daten (oder null). */
export async function letzteAenderung() {
  const w = await db.lies("meta", "letzteAenderung");
  return w && w.zeit ? new Date(w.zeit) : null;
}

// ---------- Status ----------
export async function istEingerichtet() {
  return !!(await zugang());
}
export const istEntsperrt = () => datenschluessel !== null;
export const appVersion = () => APP_VERSION;

export function beiSperre(f) {
  beiSperreListe.add(f);
}
/** f(ablegen) wird kurz vor dem Sperren aufgerufen; ablegen(inhalt) sichert einen Entwurf verschlüsselt. */
export function vorSperre(f) {
  vorSperreListe.add(f);
  return () => vorSperreListe.delete(f);
}

export function beiAenderung(f) {
  beiAenderungListe.add(f);
  return () => beiAenderungListe.delete(f);
}

// ---------- Einrichten ----------
export async function einrichten(code) {
  if (await istEingerichtet()) throw new TresorFehler("SCHON_EINGERICHTET");
  const schluessel = await k.neuerDatenschluessel();
  const z = neuerZustand(jetzt());
  await allesSchreiben(schluessel, z);
  // „zugang“ zuletzt schreiben: erst damit gilt die App als eingerichtet.
  await db.schreibe("meta", "zugang", { code: await codeEintragErstellen(schluessel, code), passkey: null });
  datenschluessel = schluessel;
  setzeZustand(z);
}

// ---------- Fehlversuche (Daten werden nie gelöscht) ----------
export async function wartezeitMs() {
  const f = await db.lies("meta", "fehlversuche");
  return f && f.gesperrtBis ? Math.max(0, f.gesperrtBis - Date.now()) : 0;
}

async function fehlversuchMerken() {
  const f = (await db.lies("meta", "fehlversuche")) || { anzahl: 0 };
  f.anzahl += 1;
  // Ab dem 5. Fehlversuch: 30 s Pause, danach jeweils doppelt so lang, höchstens 5 Minuten.
  if (f.anzahl >= 5) f.gesperrtBis = Date.now() + Math.min(30000 * 2 ** (f.anzahl - 5), 300000);
  await db.schreibe("meta", "fehlversuche", f);
}

// ---------- Entsperren und Sperren ----------
export async function entsperrenMitCode(code) {
  if ((await wartezeitMs()) > 0) throw new TresorFehler("WARTEN");
  const z = await zugang();
  const schluessel = await codeEintragOeffnen(z.code, code);
  if (!schluessel) {
    await fehlversuchMerken();
    return false;
  }
  await db.loesche("meta", "fehlversuche");
  await mitSchluesselOeffnen(schluessel);
  return true;
}

export async function entsperrenMitPasskey() {
  const z = await zugang();
  if (!z || !z.passkey) throw new TresorFehler("KEIN_PASSKEY");
  const schluessel = await passkeyEintragOeffnen(z.passkey);
  await db.loesche("meta", "fehlversuche");
  await mitSchluesselOeffnen(schluessel);
}

async function mitSchluesselOeffnen(schluessel) {
  const paket = await db.lies("daten", "zustand");
  if (!paket) {
    datenschluessel = schluessel;
    setzeZustand(neuerZustand(jetzt()));
    await speichern();
    return;
  }
  let z = await allesLesen(schluessel, paket);
  const alteVersion = z.formatVersion;
  z = aufAktuellenStand(z); // wirft bei neuerem Format; dann bleibt alles unverändert
  datenschluessel = schluessel;
  setzeZustand(z);
  if (alteVersion < FORMAT_VERSION) {
    // Vorher-Stand vollständig sichern (bei Version 4+ samt Teilpaketen)
    const vorher = alteVersion >= 4 ? await datenPaket(schluessel, await allesLesen(schluessel, paket)) : paket;
    await sicherungspunktSpeichern(vorher, "Vor der Umwandlung auf ein neues Datenformat");
    await speichern();
  }
}

export function sperren() {
  if (!datenschluessel) return;
  // Offene Entwürfe (z. B. Sitzplan) vorher verschlüsselt ablegen – mit dem Schlüssel, der gleich verworfen wird.
  const schluessel = datenschluessel;
  for (const f of vorSperreListe) {
    try {
      f((inhalt) => entwurfAblegenMit(schluessel, inhalt));
    } catch {}
  }
  datenschluessel = null;
  zustand = null;
  for (const f of beiSperreListe) f();
}

// ---------- Lesen und Ändern ----------
export function daten() {
  pruefeEntsperrt();
  return zustand;
}

/**
 * Ändert die Daten. fn bekommt eine bearbeitbare Kopie.
 * Gespeichert wird nur, wenn sich wirklich etwas geändert hat. Gibt true/false zurück.
 */
export async function aendern(fn) {
  pruefeEntsperrt();
  const alt = zustand;
  const vorher = JSON.stringify(ohneUnterricht(alt));
  // Die Unterrichtseinträge werden nicht kopiert (sie können groß sein). Wer sie ändern muss,
  // ersetzt das betroffene Schuljahr als neues Objekt (siehe modell.js: kursLoeschen, personLoeschen).
  const kopie = structuredClone(ohneUnterricht(alt));
  kopie.unterricht = alt.unterricht || {};
  const rueckgabe = fn(kopie);
  const neu = rueckgabe === undefined ? kopie : rueckgabe;
  const altJ = alt.unterricht || {};
  const neuJ = neu.unterricht || {};
  const jahre = [...new Set([...Object.keys(altJ), ...Object.keys(neuJ)])].filter((sj) => altJ[sj] !== neuJ[sj]);
  const hauptGeaendert = JSON.stringify(ohneUnterricht(neu)) !== vorher;
  if (!hauptGeaendert && !jahre.length) return false;
  if (hauptGeaendert) neu.geaendert = jetzt().toISOString();
  setzeZustand(neu);
  const schluessel = datenschluessel;
  await inWarteschlange(async () => {
    if (hauptGeaendert) await hauptSchreiben(schluessel, neu);
    for (const sj of jahre) await jahrSchreiben(schluessel, neu, sj);
  });
  meldeAenderung();
  return true;
}

/**
 * Schnelle Änderung EINER Unterrichtsstunde (Schnellbewertung): fn bekommt eine Kopie des Eintrags
 * (oder null) und gibt den neuen Eintrag zurück (null = Eintrag entfernen).
 * Gespeichert wird nur das Teilpaket dieses Schuljahres. Gibt true/false zurück.
 */
export async function unterrichtAendern(sjId, kennung, fn) {
  pruefeEntsperrt();
  const jahr = (zustand.unterricht || {})[sjId] || {};
  const alt = jahr[kennung] || null;
  const neuEintrag = fn(alt ? structuredClone(alt) : null) || null;
  if (JSON.stringify(neuEintrag) === JSON.stringify(alt)) return false;
  const neuJahr = { ...jahr };
  if (neuEintrag) neuJahr[kennung] = neuEintrag;
  else delete neuJahr[kennung];
  const neu = { ...zustand, unterricht: { ...(zustand.unterricht || {}), [sjId]: neuJahr } };
  setzeZustand(neu);
  const schluessel = datenschluessel;
  await inWarteschlange(() => jahrSchreiben(schluessel, neu, sjId));
  meldeAenderung();
  return true;
}

// ---------- Entwurf (z. B. Sitzplan während der automatischen Sperre) ----------
// Ein Entwurf ist KEIN gespeicherter Sitzplan. Er liegt verschlüsselt getrennt von den Daten
// und wird nach dem Entsperren wieder in den Editor geholt.
async function entwurfAblegenMit(schluessel, inhalt) {
  await db.schreibe("meta", "entwurf", await k.verschluesseln(schluessel, inhalt));
}

export async function entwurfAblegen(inhalt) {
  pruefeEntsperrt();
  await entwurfAblegenMit(datenschluessel, inhalt);
}

export async function entwurfHolen() {
  pruefeEntsperrt();
  const paket = await db.lies("meta", "entwurf");
  if (!paket) return null;
  try {
    return await k.entschluesseln(datenschluessel, paket);
  } catch {
    await db.loesche("meta", "entwurf");
    return null;
  }
}

export async function entwurfLoeschen() {
  await db.loesche("meta", "entwurf");
}

// ---------- Code und Touch ID / Face ID ----------
export async function codeBestaetigen(code) {
  const z = await zugang();
  return !!(await codeEintragOeffnen(z.code, code));
}

export async function codeAendern(neuerCode) {
  pruefeEntsperrt();
  const z = await zugang();
  await db.schreibe("meta", "zugang", { ...z, code: await codeEintragErstellen(datenschluessel, neuerCode) });
}

export async function hatPasskey() {
  const z = await zugang();
  return !!(z && z.passkey);
}

export async function passkeyBestaetigen() {
  const z = await zugang();
  await passkeyEintragOeffnen(z.passkey);
}

export async function passkeyEinrichten() {
  pruefeEntsperrt();
  // Gleiche Kennung bei jeder Neueinrichtung: Das Gerät ersetzt dann den alten Passkey, statt einen weiteren anzulegen.
  let nutzer = await db.lies("meta", "passkeyNutzer");
  if (!nutzer) {
    nutzer = k.b64(k.zufall(16));
    await db.schreibe("meta", "passkeyNutzer", nutzer);
  }
  const ergebnis = await passkey.passkeyAnlegen(k.b64d(nutzer));
  const huelle = await k.schluesselAusPasskey(ergebnis.ausgabe);
  const eintrag = { kennung: ergebnis.kennung, prfSalz: ergebnis.prfSalz, ...(await k.einpacken(datenschluessel, huelle)) };
  const z = await zugang();
  await db.schreibe("meta", "zugang", { ...z, passkey: eintrag });
}

export async function passkeyEntfernen() {
  const z = await zugang();
  await db.schreibe("meta", "zugang", { ...z, passkey: null });
}

// ---------- Sicherungspunkte (auf diesem Gerät) ----------
export async function sicherungspunkte() {
  const liste = await db.alle("sicherungspunkte");
  return liste
    .map(({ id, zeit, grund, formatVersion, appVersion }) => ({ id, zeit, grund, formatVersion, appVersion }))
    .sort((a, b) => (a.zeit < b.zeit ? 1 : a.zeit > b.zeit ? -1 : 0));
}

async function sicherungspunktSpeichern(paket, grund) {
  const zeit = jetzt().toISOString();
  const id = `${zeit}_${k.b64(k.zufall(6))}`;
  await db.schreibe("sicherungspunkte", undefined, { id, zeit, grund, appVersion: APP_VERSION, ...paket });
  const liste = await sicherungspunkte();
  for (const alt of liste.slice(MAX_SICHERUNGSPUNKTE)) await db.loesche("sicherungspunkte", alt.id);
}

/** Legt einen Sicherungspunkt mit dem aktuellen Stand an (z. B. vor dem Löschen). */
export async function sicherungspunktAnlegen(grund) {
  pruefeEntsperrt();
  await sicherungspunktSpeichern(await datenPaket(datenschluessel, zustand), grund);
}

/** Beim ersten Entsperren eines Tages. Gibt true zurück, wenn ein Punkt angelegt wurde. */
export async function taeglicherSicherungspunkt() {
  pruefeEntsperrt();
  const heute = tagesSchluessel(jetzt());
  if ((await db.lies("meta", "letzterTagespunkt")) === heute) return false;
  await sicherungspunktAnlegen("Tagessicherung");
  await db.schreibe("meta", "letzterTagespunkt", heute);
  return true;
}

export async function sicherungspunktWiederherstellen(id) {
  pruefeEntsperrt();
  const punkt = await db.lies("sicherungspunkte", id);
  if (!punkt) throw new TresorFehler("NICHT_GEFUNDEN");
  let z;
  try {
    z = await k.entschluesseln(datenschluessel, punkt);
  } catch {
    throw new TresorFehler("BESCHAEDIGT");
  }
  z = aufAktuellenStand(z);
  if (!z.unterricht) z.unterricht = {};
  await sicherungspunktAnlegen("Vor einer Wiederherstellung");
  setzeZustand(z);
  await speichern();
  meldeAenderung();
}

// ---------- Ansicht pro Kurs (nur Gerät, keine Schülerdaten, nicht Teil der Daten) ----------
let ansichten = null;
export async function ansichtenLaden() {
  ansichten = (await db.lies("meta", "ansichten")) || {};
  return ansichten;
}
export const ansichtVon = (kursId) => (ansichten && ansichten[kursId]) || null;
export async function ansichtMerken(kursId, wert) {
  ansichten = { ...(ansichten || {}), [kursId]: wert };
  await db.schreibe("meta", "ansichten", ansichten);
}

// ---------- Gerätewerte (verschlüsselt, nur dieses Gerät, NICHT Teil der Daten oder der Sicherung) ----------
// Für kleine Tageswerte wie „Erinnerung heute schon gezeigt“. Keine Schülerdaten.
export async function geraetWertLesen(name) {
  pruefeEntsperrt();
  const paket = await db.lies("meta", "geraet:" + name);
  if (!paket) return null;
  try {
    return await k.entschluesseln(datenschluessel, paket);
  } catch {
    await db.loesche("meta", "geraet:" + name);
    return null;
  }
}
export async function geraetWertSchreiben(name, wert) {
  pruefeEntsperrt();
  await db.schreibe("meta", "geraet:" + name, await k.verschluesseln(datenschluessel, wert));
}

// ---------- Wochensicherung ----------
export async function letzteWochensicherung() {
  const w = await db.lies("meta", "wochensicherung");
  return w && w.zuletzt ? new Date(w.zuletzt) : null;
}

export async function wochensicherungMerken(zeitpunkt) {
  await db.schreibe("meta", "wochensicherung", { zuletzt: zeitpunkt.toISOString() });
}

// ---------- Sicherungsdateien ----------
/** Erstellt den Inhalt einer verschlüsselten Sicherungsdatei. */
export async function sicherungsdateiErstellen({ geraet = "" } = {}) {
  pruefeEntsperrt();
  const z = await zugang();
  const erstellt = jetzt();
  const datei = {
    format: DATEI_FORMAT,
    dateiVersion: DATEI_VERSION,
    appVersion: APP_VERSION,
    formatVersion: zustand.formatVersion,
    erstellt: erstellt.toISOString(),
    zugang: { code: z.code, passkey: z.passkey || null },
    inhalt: await k.verschluesseln(datenschluessel, zustand),
  };
  if (geraet) datei.geraet = String(geraet).slice(0, 30);
  return { text: JSON.stringify(datei), dateiname: `Grade-Garden-Sicherung_${tagesSchluessel(erstellt)}${DATEI_ENDUNG}`, erstellt };
}

const istText = (w) => typeof w === "string" && w.length > 0;

/** Prüft eine Sicherungsdatei, ohne sie zu öffnen. Verändert nichts. */
export function sicherungsdateiLesen(text) {
  let o;
  try {
    o = JSON.parse(text);
  } catch {
    // Abgeschnittene oder veränderte Sicherung erkennen, sonst: fremde Datei
    throw new TresorFehler(String(text).includes(DATEI_FORMAT) ? "BESCHAEDIGT" : "KEINE_SICHERUNG");
  }
  if (!o || typeof o !== "object" || o.format !== DATEI_FORMAT) throw new TresorFehler("KEINE_SICHERUNG");
  if (typeof o.dateiVersion !== "number") throw new TresorFehler("BESCHAEDIGT");
  if (o.dateiVersion > DATEI_VERSION || (typeof o.formatVersion === "number" && o.formatVersion > FORMAT_VERSION))
    throw new TresorFehler("NEUERES_FORMAT");
  const c = o.zugang && o.zugang.code;
  const ok =
    c && istText(c.salz) && istText(c.iv) && istText(c.schluessel) && Number.isInteger(c.runden) && c.runden > 0 &&
    o.inhalt && istText(o.inhalt.iv) && istText(o.inhalt.daten) &&
    istText(o.erstellt) && !isNaN(new Date(o.erstellt));
  if (!ok) throw new TresorFehler("BESCHAEDIGT");
  return o;
}

async function inhaltOeffnen(datei, schluessel) {
  let z;
  try {
    z = await k.entschluesseln(schluessel, datei.inhalt);
  } catch {
    throw new TresorFehler("BESCHAEDIGT");
  }
  return { datei, zustand: aufAktuellenStand(z), schluessel };
}

/** Öffnet eine Sicherungsdatei mit dem Code. Gibt null zurück, wenn der Code nicht passt. */
export async function sicherungOeffnenMitCode(datei, code) {
  let schluessel;
  try {
    schluessel = await codeEintragOeffnen(datei.zugang.code, code);
  } catch {
    throw new TresorFehler("BESCHAEDIGT");
  }
  return schluessel ? inhaltOeffnen(datei, schluessel) : null;
}

export async function sicherungOeffnenMitPasskey(datei) {
  if (!datei.zugang.passkey) throw new TresorFehler("KEIN_PASSKEY");
  return inhaltOeffnen(datei, await passkeyEintragOeffnen(datei.zugang.passkey));
}

/** Ersetzt die aktuellen Daten durch eine geöffnete Sicherung. Vorher immer ein Sicherungspunkt. */
export async function sicherungUebernehmen(geoeffnet) {
  pruefeEntsperrt();
  await sicherungspunktAnlegen("Vor einer Wiederherstellung");
  setzeZustand(structuredClone(geoeffnet.zustand));
  await speichern(); // mit dem Datenschlüssel dieses Geräts
  meldeAenderung();
}

/** Neues Gerät: Einrichtung direkt aus einer Sicherung. Der Code der Sicherung gilt dann auch hier. */
export async function einrichtenAusSicherung(geoeffnet) {
  if (await istEingerichtet()) throw new TresorFehler("SCHON_EINGERICHTET");
  await allesSchreiben(geoeffnet.schluessel, geoeffnet.zustand);
  await db.schreibe("meta", "zugang", { code: geoeffnet.datei.zugang.code, passkey: null });
  datenschluessel = geoeffnet.schluessel;
  setzeZustand(structuredClone(geoeffnet.zustand));
}
