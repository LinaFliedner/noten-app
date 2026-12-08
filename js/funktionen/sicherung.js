// Sicherung (Auftrag 16, Teile B und C): Sicherungsstern in der Kopfzeile, Sicherungsfenster,
// freundliche Sicherungs-Erinnerung (höchstens alle 3 Tage) und Übertragen auf ein anderes Gerät (AirDrop).
//
// „Sicherung nötig“ = es gibt Änderungen seit der letzten Sicherung UND die letzte Sicherung ist mindestens
// 3 Tage her (oder es gab noch nie eine). Als Sicherung zählt jede erstellte Sicherungsdatei (auch das Übertragen).
import { h, anhaengen, knopfHaupt, textlink, feld, eingabe } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt, datumTagMonat, vorTagen } from "../kern/zeit.js";
import { istIpadOderIphone, protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import { STERN } from "./korrekturtracker.js";
import { ausgeben } from "./wochensicherung.js";
import { wiederherstellenPopup } from "./wiederherstellen.js";

export const TAGE_BIS_NOETIG = 3;
const TAG_MS = 86400000;
const NS = "http://www.w3.org/2000/svg";

// ---------- Regel (rein, testbar) ----------
/** Ist eine Sicherung nötig? zuletzt/aenderung: Date oder null. */
export function istSicherungNoetig(zuletzt, aenderung, jetztZeit) {
  if (!zuletzt) return true; // noch nie gesichert
  if (!aenderung || aenderung <= zuletzt) return false; // nichts geändert seither
  return jetztZeit.getTime() - zuletzt.getTime() >= TAGE_BIS_NOETIG * TAG_MS;
}
/** Soll das Sicherungs-Pop-up erscheinen? (nötig und letztes Pop-up mindestens 3 Tage her) */
export const popupFaellig = (noetig, letztesPopupMs, jetztZeit) => noetig && (!letztesPopupMs || jetztZeit.getTime() - letztesPopupMs >= TAGE_BIS_NOETIG * TAG_MS);
/** Dateiname zum Übertragen: grade-garden_JJJJ-MM-TT_HHMM_<gerät>.json */
export function uebertragDateiname(d, geraet) {
  const z = (n) => String(n).padStart(2, "0");
  const name = String(geraet || "geraet").toLowerCase().replace(/[^a-z0-9äöüß-]+/g, "-").replace(/^-+|-+$/g, "") || "geraet";
  return `grade-garden_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}_${name}.json`;
}

export async function sicherungNoetig() {
  const [zuletzt, aenderung] = await Promise.all([tresor.letzteWochensicherung(), tresor.letzteAenderung()]);
  return istSicherungNoetig(zuletzt, aenderung, jetzt());
}

/** Name dieses Geräts (nur auf dem Gerät, verschlüsselt). Standard: „iPad“ bzw. „Mac“. */
export async function geraetName() {
  try {
    return (await tresor.geraetWertLesen("geraet-name")) || (istIpadOderIphone() ? "iPad" : "Mac");
  } catch {
    return istIpadOderIphone() ? "iPad" : "Mac";
  }
}
export const geraetNameSetzen = (name) => tresor.geraetWertSchreiben("geraet-name", String(name || "").trim().slice(0, 30));

// ---------- Sicherungsstern in der Kopfzeile ----------
const sterne = new Set();
export function sicherungsStern() {
  const knopf = h("button", { type: "button", class: "sicherungsstern", onclick: () => sicherungsFenster() });
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("class", "sicherungsstern-form");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="${STERN}"/>`;
  anhaengen(knopf, svg, symbol("diskette", "sicherungsstern-diskette"));
  sterne.add(knopf);
  aktualisieren(knopf);
  return knopf;
}
async function aktualisieren(knopf) {
  let noetig = false;
  try {
    noetig = tresor.istEntsperrt() && (await sicherungNoetig());
  } catch {
    noetig = false;
  }
  knopf.classList.toggle("noetig", noetig);
  knopf.setAttribute("aria-label", noetig ? "Sicherung – nötig" : "Sicherung – aktuell");
  knopf.title = noetig ? "Sicherung nötig" : "Sicherung aktuell";
}
/** Alle Sterne neu einfärben (nach Änderungen oder einer Sicherung). */
export function sterneAktualisieren() {
  for (const k of [...sterne]) {
    if (!k.isConnected) sterne.delete(k);
    else aktualisieren(k);
  }
}
let takt = null;
tresor.beiAenderung(() => {
  clearTimeout(takt);
  takt = setTimeout(sterneAktualisieren, 400);
});

// ---------- Datei erstellen und ausgeben ----------
async function sicherungAusgeben({ uebertragen = false, status }) {
  status.classList.remove("fehlertext");
  status.textContent = "Sicherung wird erstellt …";
  const name = await geraetName();
  const { text, dateiname, erstellt } = await tresor.sicherungsdateiErstellen({ geraet: name });
  const datei = new File([text], uebertragen ? uebertragDateiname(erstellt, name) : dateiname, { type: uebertragen ? "application/json" : "application/octet-stream" });
  const ergebnis = await ausgebenMitTeilen(datei, uebertragen);
  if (ergebnis === "abgebrochen") {
    status.textContent = "Abgebrochen. Es wurde nichts gesichert.";
    return false;
  }
  if (ergebnis === "brauchtTippen") {
    status.textContent = "Fertig – bitte noch einmal tippen, um das Teilen-Fenster zu öffnen.";
    return false;
  }
  await tresor.wochensicherungMerken(erstellt);
  if (uebertragen) await tresor.geraetWertSchreiben("letzte-uebertragung", { von: name, nach: "anderes Gerät", zeit: erstellt.toISOString() }).catch(() => {});
  status.textContent = ergebnis === "geteilt" ? `Gesichert als „${datei.name}“.` : `Die Datei „${datei.name}“ wurde heruntergeladen.`;
  sterneAktualisieren();
  return true;
}
/** Übertragen: auf allen Geräten das Teilen-Menü versuchen (AirDrop), sonst herunterladen. */
async function ausgebenMitTeilen(datei, uebertragen) {
  if (uebertragen && navigator.canShare && navigator.canShare({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei], title: "Grade Garden – Sicherung" });
      return "geteilt";
    } catch (f) {
      if (f.name === "AbortError") return "abgebrochen";
      if (f.name === "NotAllowedError") return "brauchtTippen";
      throw f;
    }
  }
  return ausgeben(datei);
}

// ---------- Sicherungsfenster ----------
export async function sicherungsFenster() {
  const popup = oeffnePopup({ kicker: "Sicherung", titel: "Deine Daten sichern" });
  const status = h("p", { class: "klein leise", role: "status" });
  const [zuletzt, uebertragung, name] = await Promise.all([tresor.letzteWochensicherung(), tresor.geraetWertLesen("letzte-uebertragung").catch(() => null), geraetName()]);
  const zeitText = (d) => `${datumTagMonat(d)}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const knopf = (text, uebertragen, symbolName) => {
    const k = knopfHaupt(text, async () => {
      k.disabled = true;
      try {
        if (await sicherungAusgeben({ uebertragen, status })) setTimeout(() => popup.schliessen(), 1800);
      } catch (f) {
        protokolliere(uebertragen ? "Übertragen" : "Sicherung erstellen", f);
        status.textContent = "Das hat nicht geklappt. Bitte versuche es noch einmal.";
        status.classList.add("fehlertext");
      } finally {
        k.disabled = false;
      }
    }, { symbolName });
    return k;
  };
  anhaengen(
    popup.koerper,
    h("ul", { class: "liste" },
      h("li", {}, h("span", {}, "Letzte Sicherung"), h("span", { class: "wert" }, zuletzt ? `${zeitText(zuletzt)} (${vorTagen(zuletzt)})` : "noch keine")),
      uebertragung && uebertragung.zeit ? h("li", {}, h("span", {}, "Zuletzt übertragen"), h("span", { class: "wert" }, `${uebertragung.von} → ${uebertragung.nach}, ${zeitText(new Date(uebertragung.zeit))}`)) : null,
      h("li", {}, h("span", {}, "Dieses Gerät"), h("span", { class: "wert" }, name))
    ),
    h("div", { class: "aktionen" }, knopf("Jetzt sichern", false, "diskette"), knopf("Auf anderes Gerät übertragen", true, "teilen")),
    h("p", { class: "klein leise" }, "Am besten per AirDrop. Bitte nicht per E-Mail oder Cloud verschicken."),
    status,
    h("div", { class: "aktionen" }, textlink("Sicherung einlesen", () => (popup.schliessen(), wiederherstellenPopup({ nachErfolg: sterneAktualisieren })), { symbolName: "datei", pfeil: false, klasse: "textlink-leise" }))
  );
}

// ---------- Freundliche Sicherungs-Erinnerung (höchstens alle 3 Tage) ----------
export async function sicherungsErinnerungAutomatisch() {
  if (document.querySelector(".popup-hintergrund")) return false;
  try {
    const noetig = await sicherungNoetig();
    const letztes = await tresor.geraetWertLesen("sicherung-popup");
    if (!popupFaellig(noetig, letztes, jetzt())) return false;
    await tresor.geraetWertSchreiben("sicherung-popup", jetzt().getTime());
  } catch (f) {
    protokolliere("Sicherungs-Erinnerung", f);
    return false;
  }
  const popup = oeffnePopup({});
  popup.fenster.classList.add("wlh-karte", "sicherung-karte");
  popup.fenster.parentElement.classList.add("wlh-hintergrund");
  const status = h("p", { class: "klein leise", role: "status" });
  const knopf = knopfHaupt("Jetzt sichern", async () => {
    knopf.disabled = true;
    try {
      if (await sicherungAusgeben({ status })) setTimeout(() => popup.schliessen(), 1500);
    } catch (f) {
      protokolliere("Sicherung erstellen", f);
      status.textContent = "Das hat nicht geklappt. Bitte versuche es noch einmal.";
    } finally {
      knopf.disabled = false;
    }
  }, { symbolName: "diskette" });
  anhaengen(
    popup.koerper,
    h("p", { class: "wlh-kicker" }, "Kleine Erinnerung"),
    h("h2", { class: "wlh-titel" }, "Zeit für eine Sicherung?"),
    h("p", { class: "wlh-satz sicherung-satz" }, "Seit der letzten Sicherung hat sich einiges getan. Eine kurze Sicherung, und alles ist gut aufgehoben."),
    status
  );
  anhaengen(popup.fuss, knopf, h("button", { type: "button", class: "wlh-spaeter", onclick: () => popup.schliessen() }, "Später"));
  return true;
}

/** Kleines Feld „Name dieses Geräts“ (Einstellungen). */
export function geraetNameFeld() {
  const f = eingabe("text", "", { maxlength: "30", autocomplete: "off", placeholder: "z. B. iPad" });
  geraetName().then((n) => (f.value = n));
  f.addEventListener("change", async () => {
    await geraetNameSetzen(f.value);
    meldung("Gerätename gespeichert.");
  });
  return feld("Name dieses Geräts", f, "Steht im Dateinamen beim Übertragen (z. B. „ipad“ oder „mac“).");
}

