// Einstieg der Noten-App: entscheidet zwischen Einrichtung, Sperrbildschirm und Hauptrahmen.
import { h, ueberschrift } from "./kern/dom.js";
import { schliesseAllePopups, meldung } from "./kern/popup.js";
import { initTestdatum, jetzt, datumKurz } from "./kern/zeit.js";
import { technikVorhanden, dauerhaftenSpeicherAnfordern, protokolliere } from "./kern/geraet.js";
import * as tresor from "./speicher/tresor.js";
import { zeigeEinrichtung } from "./ansichten/einrichtung.js";
import { zeigeSperre } from "./ansichten/sperre.js";
import { zeigeHauptrahmen } from "./ansichten/hauptrahmen.js";
import { starteAutosperre } from "./funktionen/autosperre.js";
import { starteUpdates } from "./funktionen/updates.js";
import { registriereErinnerung, zeigeFaelligeErinnerungen } from "./funktionen/erinnerungen.js";
import { zeigeInstallHinweis } from "./funktionen/installhinweis.js";
import { schuljahrAnlegen } from "./ansichten/schuljahr.js";
import { entwurfZurueckholen } from "./funktionen/entwurf.js";
import { wieLiefsHeuteAutomatisch } from "./funktionen/wieliefsheute.js";
import { doppelteFinden as twDoppelteFinden } from "./speicher/tw.js";
import { doppelteAufraeumen } from "./ansichten/teacherworkspace.js";
import { weiterarbeitenAnmelden, ortWiederherstellen } from "./funktionen/weiterarbeiten.js";
import { neuZeichnenAnOrt } from "./kern/seite.js";
import { sicherungsErinnerungAutomatisch } from "./funktionen/sicherung.js";
import { zwischenstufenErinnerung } from "./funktionen/zwischenstufen.js";

const wurzel = document.getElementById("app");

// Erinnerungen, die nach dem Entsperren im gemeinsamen Pop-up erscheinen (Reihenfolge = Reihenfolge im Pop-up).
registriereErinnerung(zwischenstufenErinnerung);
// Einmalig (Auftrag 16, Teil G): vorhandene doppelte Termine freundlich melden – nie selbst löschen
registriereErinnerung({
  id: "doppelte-termine",
  istFaellig: async () => {
    if (await tresor.geraetWertLesen("doppelte-geprueft").catch(() => true)) return false;
    await tresor.geraetWertSchreiben("doppelte-geprueft", true).catch(() => {});
    return twDoppelteFinden(tresor.daten()).length > 0;
  },
  inhalt: ({ erledigt }) => [
    h("p", { class: "erinnerung-titel" }, "Einige Termine stehen doppelt im Kalender"),
    h("p", { class: "leise" }, "Das kommt von früheren Übernahmen aus Teacher Workspace. Du kannst sie in Ruhe aufräumen – gelöscht wird erst nach deiner Bestätigung."),
    h("div", { class: "aktionen" }, h("button", { type: "button", class: "knopf-haupt", onclick: () => (erledigt(), doppelteAufraeumen()) }, "Ansehen und aufräumen")),
  ],
});
// „Stunde bewerten“ ist ab Datenformat 19 die eigene, ruhige Erinnerung „Wie lief's heute?“ (wieliefsheute.js)
// Wochensicherung: ab Auftrag 16 die freundliche Sicherungs-Erinnerung (höchstens alle 3 Tage, sicherung.js)

// Einmalig nach dem Update auf Datenformat 15: welche Kurs- und Klassenfarben umgestellt wurden
const ALTE_NAMEN = { salbei: "Salbei", minze: "Minze", petrol: "Petrol", himmel: "Himmel", blau: "Taubenblau", lavendel: "Lavendel", flieder: "Flieder", rose: "Rosé", koralle: "Koralle", pfirsich: "Pfirsich", butter: "Butter", sand: "Sand" };
registriereErinnerung({
  id: "farbumstellung",
  istFaellig: async () => !!(tresor.daten().einstellungen.farbUmstellung || []).length,
  inhalt: ({ erledigt }) => {
    const z = tresor.daten();
    const liste = z.einstellungen.farbUmstellung || [];
    const name = (x) => (x.art === "kurs" ? (z.kurse.find((k) => k.id === x.id) || {}).name : `Klasse ${((z.klassen || []).find((k) => k.id === x.id) || {}).bezeichnung || ""}`);
    const nummer = (t) => Number(String(t).slice(-2));
    const fertig = async () => {
      await tresor.aendern((d) => void delete d.einstellungen.farbUmstellung);
      erledigt();
    };
    return [
      h("p", { class: "erinnerung-titel" }, "Neue Kursfarben wie in Teacher Workspace"),
      h("p", { class: "leise" }, "Jeder Kurs hat automatisch die ähnlichste der 23 Farben bekommen. Du kannst sie beim Kurs (✎) jederzeit ändern."),
      h("ul", { class: "liste" }, liste.filter((x) => name(x)).map((x) => h("li", {}, h("span", {}, h("span", { class: `kurs-punkt kf-${x.neu}`, "aria-hidden": "true" }), name(x)), h("span", { class: "wert" }, `${ALTE_NAMEN[x.alt] || x.alt || "–"} → Farbe ${nummer(x.neu)}`)))),
      h("div", { class: "aktionen" }, h("button", { type: "button", class: "knopf-haupt", onclick: fertig }, "Verstanden")),
    ];
  },
});

function sperrbildschirm() {
  zeigeSperre(wurzel, { nachEntsperren: () => nachEntsperren() });
}

async function nachEntsperren({ ersterStart = false } = {}) {
  try {
    await tresor.taeglicherSicherungspunkt();
  } catch (fehler) {
    protokolliere("Tagessicherung", fehler);
  }
  // War beim Sperren ein Editor mit Entwurf offen? Dann genau dorthin zurück.
  const entwurfAdresse = await entwurfZurueckholen();
  if (entwurfAdresse) history.replaceState(null, "", entwurfAdresse);
  // Sonst: dort weiter, wo ich aufgehört habe (Seite, Reiter, Scrollposition, ungespeicherte Eingaben – Teil D)
  else await ortWiederherstellen();
  zeigeHauptrahmen(wurzel);
  dauerhaftenSpeicherAnfordern();
  // Noch kein Schuljahr (erster Start oder erstes Öffnen nach dem Update): freundlich durch das Anlegen führen.
  if (!tresor.daten().schuljahre.length) {
    schuljahrAnlegen({ erstes: true });
    return;
  }
  if (ersterStart) return;
  // Erst „Wie lief's heute?“ (höchstens einmal am Tag, nach der letzten Stunde); sonst die übrigen Hinweise
  // Sind beide fällig, kommt die Sicherungs-Erinnerung erst beim nächsten Öffnen.
  if (await wieLiefsHeuteAutomatisch()) return;
  if (await sicherungsErinnerungAutomatisch()) return;
  await zeigeFaelligeErinnerungen();
}

weiterarbeitenAnmelden(() => neuZeichnenAnOrt());

// Zurück in die App (ohne Sperre), z. B. nach dem Unterricht: „Wie lief's heute?“ prüfen
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && tresor.istEntsperrt()) setTimeout(() => wieLiefsHeuteAutomatisch().catch((f) => protokolliere("Erinnerung", f)), 400);
});

async function start() {
  const testdatum = initTestdatum();
  if (!technikVorhanden()) {
    wurzel.replaceChildren(
      h(
        "div",
        { class: "vollbild" },
        h("div", { class: "karte karte-zentral" }, ueberschrift("Hinweis", "Nicht möglich"), h("p", {}, "Dieser Browser kann Grade Garden nicht sicher ausführen. Bitte nutze Safari auf dem iPad oder Mac."))
      )
    );
    return;
  }
  if (testdatum) document.body.append(h("div", { class: "testdatum-schild" }, `Testdatum: ${datumKurz(jetzt())}`));

  starteUpdates();
  starteAutosperre();
  tresor.beiSperre(() => {
    schliesseAllePopups();
    sperrbildschirm();
  });

  if (await tresor.istEingerichtet()) sperrbildschirm();
  else zeigeEinrichtung(wurzel, { nachFertig: () => nachEntsperren({ ersterStart: true }) });

  zeigeInstallHinweis();
}

window.addEventListener("unhandledrejection", (e) => {
  protokolliere("Unerwartet", e.reason);
  meldung("Etwas ist schiefgelaufen. Bitte versuche es noch einmal.", { fehler: true });
});

start();
