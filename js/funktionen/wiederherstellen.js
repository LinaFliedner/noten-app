// Sicherungsdatei wiederherstellen – in den Einstellungen und beim ersten Start auf einem neuen Gerät.
// Ablauf: Datei wählen → mit Code oder Touch ID / Face ID öffnen → Vorschau → Bestätigen.
// Bei fehlerhaften oder fremden Dateien wird nichts verändert.
import { h, ersetze, knopfHaupt, textlink, hinweis } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup } from "../kern/popup.js";
import { codefeld } from "../ansichten/codefeld.js";
import * as tresor from "../speicher/tresor.js";
import { zusammenfassung, FORMAT_VERSION } from "../speicher/format.js";
import { passkeyMoeglich, passkeyFehlertext } from "../speicher/passkey.js";
import { datumMitTag, uhrzeit } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";

const MAX_DATEIGROESSE = 100 * 1024 * 1024;

export function fehlertextDatei(fehler) {
  const code = fehler && fehler.code;
  if (code === "KEINE_SICHERUNG") return "Diese Datei ist keine Sicherung von Grade Garden. Es wurde nichts verändert.";
  if (code === "NEUERES_FORMAT")
    return "Diese Sicherung stammt aus einer neueren Version der App. Bitte aktualisiere zuerst die App. Es wurde nichts verändert.";
  if (code === "BESCHAEDIGT") return "Die Sicherungsdatei ist beschädigt und kann nicht gelesen werden. Es wurde nichts verändert.";
  if (code === "ZU_GROSS") return "Diese Datei ist zu groß für eine Sicherung von Grade Garden. Es wurde nichts verändert.";
  return "Die Datei konnte nicht gelesen werden. Es wurde nichts verändert.";
}

function zeitText(iso) {
  const d = new Date(iso);
  return `${datumMitTag(d)}, ${uhrzeit(d)} Uhr`;
}

export function wiederherstellenPopup({ neuesGeraet = false, nachErfolg = () => {} } = {}) {
  const popup = oeffnePopup({ kicker: "Sicherung", titel: neuesGeraet ? "Wiederherstellen" : "Sicherung einlesen" });
  let datei = null;
  let geoeffnet = null;

  function zeige(...inhalt) {
    ersetze(popup.koerper, ...inhalt);
    popup.fuss.replaceChildren();
  }

  // 1. Datei auswählen (Ablagefläche statt System-Dateiknopf)
  function dateiWaehlen(fehlermeldung = "") {
    const eingabe = h("input", { type: "file" });
    const ablage = h(
      "label",
      { class: "ablage" },
      symbol("datei"),
      h("strong", {}, "Sicherungsdatei auswählen"),
      h("span", { class: "klein leise" }, "Tippen zum Auswählen – auf dem Mac auch hierher ziehen."),
      eingabe
    );
    eingabe.addEventListener("change", () => eingabe.files[0] && dateiPruefen(eingabe.files[0]));
    ablage.addEventListener("dragover", (e) => {
      e.preventDefault();
      ablage.classList.add("ueber");
    });
    ablage.addEventListener("dragleave", () => ablage.classList.remove("ueber"));
    ablage.addEventListener("drop", (e) => {
      e.preventDefault();
      ablage.classList.remove("ueber");
      const f = e.dataTransfer.files[0];
      if (f) dateiPruefen(f);
    });
    zeige(
      h("p", {}, "Wähle eine Sicherungsdatei von Grade Garden aus („grade-garden_…json“ oder ältere „…notenapp“)."),
      ablage,
      fehlermeldung ? hinweis(fehlermeldung, { art: "hinweis-warm" }) : null
    );
  }

  async function dateiPruefen(f) {
    try {
      if (f.size > MAX_DATEIGROESSE) throw new tresor.TresorFehler("ZU_GROSS");
      datei = tresor.sicherungsdateiLesen(await f.text());
      await dateiOeffnen();
    } catch (fehler) {
      protokolliere("Sicherungsdatei prüfen", fehler);
      dateiWaehlen(fehlertextDatei(fehler));
    }
  }

  // 2. Öffnen mit Code oder Touch ID / Face ID
  async function dateiOeffnen() {
    const status = h("p", { class: "code-status zentriert" });
    const mitPasskey = !!datei.zugang.passkey && (await passkeyMoeglich());
    const feld = codefeld({
      okText: "Öffnen",
      async onFertig(code) {
        try {
          const ergebnis = await tresor.sicherungOeffnenMitCode(datei, code);
          if (!ergebnis) return feld.fehler("Der Code passt nicht zu dieser Sicherung.");
          geoeffnet = ergebnis;
          vorschau();
        } catch (fehler) {
          protokolliere("Sicherung öffnen", fehler);
          dateiWaehlen(fehlertextDatei(fehler));
        }
      },
    });
    zeige(
      h("p", {}, `Sicherung vom ${zeitText(datei.erstellt)} · App-Version ${datei.appVersion || "unbekannt"}`),
      mitPasskey
        ? knopfHaupt(
            "Mit Touch ID / Face ID öffnen",
            async () => {
              status.textContent = "";
              try {
                geoeffnet = await tresor.sicherungOeffnenMitPasskey(datei);
                vorschau();
              } catch (fehler) {
                protokolliere("Sicherung öffnen (Passkey)", fehler);
                status.textContent = fehler.name === "TresorFehler" ? fehlertextDatei(fehler) : passkeyFehlertext(fehler);
                status.classList.add("fehler");
              }
            },
            { symbolName: "finger", breit: true }
          )
        : null,
      mitPasskey ? status : null,
      h("p", { class: "leise zentriert" }, "Gib den Code ein, der beim Erstellen der Sicherung galt."),
      feld.element
    );
    popup.fuss.append(textlink("Andere Datei wählen", () => dateiWaehlen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  // 3. Vorschau und Bestätigung
  async function vorschau() {
    const anzahlNoten = (geoeffnet.zustand.leistungen || []).reduce((n, l) => n + Object.values(l.eintraege || {}).filter((e) => e && e.note !== undefined && e.note !== null && e.note !== "").length, 0);
    // Neuere Änderungen auf diesem Gerät als in der Datei? (Teil C: ruhiger Hinweis, nichts wird zusammengeführt)
    let neuer = null;
    if (!neuesGeraet) {
      try {
        const aenderung = await tresor.letzteAenderung();
        if (aenderung && aenderung > new Date(datei.erstellt)) neuer = aenderung;
      } catch {
        neuer = null;
      }
    }
    const zeilen = [
      ["Von Gerät", datei.geraet || "unbekannt"],
      ["Erstellt am", zeitText(datei.erstellt)],
      ["Noten (Einzelnoten)", String(anzahlNoten)],
      ["App-Version", datei.appVersion || "unbekannt"],
      ...zusammenfassung(geoeffnet.zustand).map(([name, wert]) =>
        name === "Datenformat" && typeof datei.formatVersion === "number" && datei.formatVersion < FORMAT_VERSION
          ? [name, `Version ${datei.formatVersion} – wird auf Version ${FORMAT_VERSION} umgewandelt`]
          : [name, wert]
      ),
    ];
    const status = h("p", { class: "klein fehlertext", role: "status" });
    const bestaetigen = knopfHaupt(neuesGeraet ? "Sicherung wiederherstellen" : "Sicherung übernehmen", async () => {
      bestaetigen.disabled = true;
      try {
        if (neuesGeraet) await tresor.einrichtenAusSicherung(geoeffnet);
        else await tresor.sicherungUebernehmen(geoeffnet);
        // „Zuletzt übertragen: iPad → Mac“ (nur auf diesem Gerät gemerkt)
        try {
          const hier = (await tresor.geraetWertLesen("geraet-name")) || (/iPad|iPhone|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? "iPad" : "Mac");
          if (datei.geraet) await tresor.geraetWertSchreiben("letzte-uebertragung", { von: datei.geraet, nach: hier, zeit: new Date().toISOString() });
        } catch {
          /* nur Anzeige */
        }
        geoeffnet = null;
        popup.schliessen();
        nachErfolg();
      } catch (fehler) {
        protokolliere("Sicherung wiederherstellen", fehler);
        status.textContent = "Die Wiederherstellung hat nicht geklappt. Deine bisherigen Daten sind unverändert.";
        bestaetigen.disabled = false;
      }
    }, { symbolName: "wiederherstellen" });
    zeige(
      h("ul", { class: "liste" }, zeilen.map(([name, wert]) => h("li", {}, h("span", {}, name), h("span", { class: "wert" }, wert)))),
      neuer
        ? hinweis(`Auf diesem Gerät gibt es Änderungen nach dem ${String(neuer.getDate()).padStart(2, "0")}.${String(neuer.getMonth() + 1).padStart(2, "0")}., ${uhrzeit(neuer)}. Diese würden ersetzt.`, { art: "hinweis-butter" })
        : null,
      neuesGeraet
        ? hinweis("Die Daten aus der Sicherung werden auf diesem Gerät eingerichtet. Du entsperrst die App danach mit dem Code dieser Sicherung.")
        : hinweis("Die aktuellen Daten werden durch die Sicherung ersetzt. Vorher wird automatisch ein Sicherungspunkt angelegt.", {
            art: "hinweis-warm",
          }),
      status
    );
    popup.fuss.append(bestaetigen, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  dateiWaehlen();
}
