// Weiterarbeiten, wo ich aufgehört habe (Auftrag 16, Teil D).
//
// Gemerkt werden – verschlüsselt, nur auf diesem Gerät, NICHT in der Sicherungsdatei:
//   1. der Ort: Adresse (Seite, Kurs, Reiter), Scrollposition, aufgeklappte Bereiche
//   2. Eingaben, die noch nicht gespeichert sind: Textfelder und Zahlenfelder, deren Inhalt sich vom
//      gespeicherten Stand unterscheidet (z. B. eine angefangene Punktzahl, ein halb geschriebener Freitext).
// Gesichert wird beim Tippen (0,5 s verzögert) und beim Verlassen (visibilitychange, pagehide) –
// das iPad beendet Web-Apps oft ohne Vorwarnung.
import { h } from "../kern/dom.js";
import { dauerMeldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import { seitenwechsel, sbZustand } from "../kern/seite.js";
import { sbBeobachten } from "./sbfenster.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";

const ORT = "weiter-ort";
const FELDER = "weiter-felder";
let felder = null; // { "<adresse>": { "<feld-schlüssel>": { wert, zeit } } }
let ortTakt = null;
let feldTakt = null;
let wiederhergestellt = false;

// ---------- Hilfen ----------
const istEntwurfsfeld = (el) =>
  el &&
  (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && ["text", "search", "number", "", "email", "tel", "url"].includes(el.type || ""))) &&
  !el.disabled &&
  !el.readOnly &&
  !el.closest("[data-kein-entwurf]") &&
  el.closest("#inhalt, .popup, .sb-fenster");

/** Stabiler Schlüssel eines Feldes: Beschriftung/Platzhalter + Nummer unter gleichartigen Feldern. */
function feldSchluessel(el) {
  const name = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || el.className || el.tagName;
  const bereich = el.closest(".popup") ? "popup" : "seite";
  const gleich = [...document.querySelectorAll(el.tagName)].filter((x) => (x.getAttribute("aria-label") || x.getAttribute("placeholder") || x.name || x.className || x.tagName) === name);
  return `${bereich}|${name}|${gleich.indexOf(el)}`;
}

async function felderLaden() {
  if (felder) return felder;
  try {
    felder = (await tresor.geraetWertLesen(FELDER)) || {};
  } catch {
    felder = {};
  }
  return felder;
}
async function felderSchreiben() {
  try {
    await tresor.geraetWertSchreiben(FELDER, felder || {});
  } catch (f) {
    protokolliere("Entwurf sichern", f);
  }
}

// ---------- Ort ----------
function ortJetzt() {
  const inhalt = document.getElementById("inhalt");
  const details = inhalt ? [...inhalt.querySelectorAll("details")] : [];
  // sb: offenes Schnellbewertungs-Pop-up (Nachtrag 09.12.) – wird nach dem Entsperren wieder geöffnet
  return { adresse: location.hash || "#/start", scroll: Math.round(window.scrollY), offen: details.map((d, i) => (d.open ? i : -1)).filter((i) => i >= 0), sb: sbZustand.adresse || null, zeit: Date.now() };
}
export async function ortMerken() {
  if (!tresor.istEntsperrt() || !wiederhergestellt) return;
  try {
    await tresor.geraetWertSchreiben(ORT, ortJetzt());
  } catch (f) {
    protokolliere("Ort merken", f);
  }
}
const ortBald = () => {
  clearTimeout(ortTakt);
  ortTakt = setTimeout(ortMerken, 500);
};

/** Gibt es die gemerkte Stelle noch? (Kurs/Person/Korrektur gelöscht → Startseite) */
function ortGueltig(z, adresse) {
  const [bereich, id] = String(adresse).replace(/^#\/?/, "").split("/");
  if (!id) return true;
  if (bereich === "kurse" || bereich === "schnellbewertung" || bereich === "sitzplan") return !!m.kurs(z, decodeURIComponent(id));
  if (bereich === "schueler") return !!m.person(z, decodeURIComponent(id));
  if (bereich === "korrekturen") return (z.leistungen || []).some((l) => l.id === decodeURIComponent(id));
  if (bereich === "klassenleitung") return (z.klassen || []).some((k) => k.id === decodeURIComponent(id));
  return true;
}

/**
 * Nach dem Entsperren: Adresse der zuletzt genutzten Stelle (oder null). Setzt sie gleich,
 * damit der Hauptrahmen dort beginnt; Scrollen und Aufklappen folgen nach dem Zeichnen.
 */
export async function ortWiederherstellen() {
  let ort = null;
  try {
    ort = await tresor.geraetWertLesen(ORT);
  } catch {
    ort = null;
  }
  wiederhergestellt = true;
  if (!ort || !ort.adresse) return null;
  const z = tresor.daten();
  if (!ortGueltig(z, ort.adresse)) {
    history.replaceState(null, "", "#/start");
    return null;
  }
  history.replaceState(null, "", ort.adresse);
  nachDemZeichnen = () => {
    const inhalt = document.getElementById("inhalt");
    const details = inhalt ? [...inhalt.querySelectorAll("details")] : [];
    for (const i of ort.offen || []) if (details[i]) details[i].open = true;
    window.scrollTo(0, ort.scroll || 0);
    if (ort.sb && ortGueltig(tresor.daten(), ort.sb)) location.hash = ort.sb;
  };
  return ort.adresse;
}
let nachDemZeichnen = null;

// ---------- Eingaben als Entwurf ----------
async function feldGeaendert(el) {
  await felderLaden();
  const adresse = location.hash || "#/start";
  const liste = (felder[adresse] = felder[adresse] || {});
  liste[feldSchluessel(el)] = { wert: el.value, zeit: Date.now() };
  clearTimeout(feldTakt);
  feldTakt = setTimeout(felderSchreiben, 500);
}
/** Nach dem Speichern eines Feldes (change) ist sein Entwurf erledigt. */
async function feldGespeichert(el) {
  await felderLaden();
  const liste = felder[location.hash || "#/start"];
  if (!liste) return;
  setTimeout(() => {
    delete liste[feldSchluessel(el)];
    felderSchreiben();
  }, 300);
}

/** Entwürfe der aktuellen Seite in die Felder zurückschreiben. Gibt die Anzahl zurück. */
async function entwuerfeEinsetzen() {
  await felderLaden();
  const adresse = location.hash || "#/start";
  const liste = felder[adresse];
  if (!liste) return 0;
  let n = 0;
  for (const el of document.querySelectorAll("#inhalt input, #inhalt textarea")) {
    if (!istEntwurfsfeld(el)) continue;
    const e = liste[feldSchluessel(el)];
    if (!e) continue;
    if (e.wert === el.value) {
      delete liste[feldSchluessel(el)]; // inzwischen gespeichert
      continue;
    }
    el.value = e.wert;
    el.classList.add("entwurf-wiederhergestellt");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    n += 1;
  }
  if (!Object.keys(liste).length) delete felder[adresse];
  felderSchreiben();
  return n;
}

/** Entwurf der aktuellen Seite verwerfen (und die Seite neu zeichnen). */
export async function entwurfVerwerfen(neuZeichnen) {
  await felderLaden();
  delete felder[location.hash || "#/start"];
  await felderSchreiben();
  if (neuZeichnen) neuZeichnen();
}

function hinweisZeigen(neuZeichnen) {
  const el = dauerMeldung(
    [h("span", {}, "Weiter, wo du warst"), h("button", { type: "button", class: "textlink", onclick: () => (el.remove(), entwurfVerwerfen(neuZeichnen)) }, "Entwurf verwerfen")],
    "rueckgaengig-leiste"
  );
  setTimeout(() => el.remove(), 3000);
}

// ---------- Anmelden ----------
let angemeldet = false;
/** Einmal beim Start aufrufen (neuZeichnen = Seite neu zeichnen, z. B. nach „Entwurf verwerfen“). */
export function weiterarbeitenAnmelden(neuZeichnen) {
  if (angemeldet) return;
  angemeldet = true;
  document.addEventListener("input", (ev) => tresor.istEntsperrt() && istEntwurfsfeld(ev.target) && ev.isTrusted && feldGeaendert(ev.target), true);
  document.addEventListener("change", (ev) => tresor.istEntsperrt() && istEntwurfsfeld(ev.target) && feldGespeichert(ev.target), true);
  window.addEventListener("scroll", () => tresor.istEntsperrt() && ortBald(), { passive: true });
  sbBeobachten(() => tresor.istEntsperrt() && wiederhergestellt && ortBald());
  document.addEventListener("toggle", () => tresor.istEntsperrt() && ortBald(), true);
  const sofort = () => {
    if (!tresor.istEntsperrt()) return;
    clearTimeout(feldTakt);
    if (felder) felderSchreiben();
    ortMerken();
  };
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && sofort());
  window.addEventListener("pagehide", sofort);
  seitenwechsel.add(() => {
    if (!tresor.istEntsperrt()) return;
    ortBald();
    // Nach dem Zeichnen: Scrollposition/Aufgeklapptes und Entwürfe zurück
    setTimeout(async () => {
      const zuerst = nachDemZeichnen;
      nachDemZeichnen = null;
      if (zuerst) zuerst();
      const n = await entwuerfeEinsetzen();
      if (n && zuerst) hinweisZeigen(neuZeichnen);
    }, 250);
  });
  tresor.beiSperre(() => ((felder = null), (wiederhergestellt = false)));
}

/** Für Tests: Schlüssel-Logik ohne Oberfläche. */
export const _intern = { ortGueltig };
