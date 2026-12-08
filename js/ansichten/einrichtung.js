// Erster Start: kurze Einrichtung in mehreren Karten.
import { h, ersetze, ueberschrift, knopfHaupt, textlink, hinweis, hakenZeile } from "../kern/dom.js";
import { codefeld, MIN_CODE_LAENGE } from "./codefeld.js";
import * as tresor from "../speicher/tresor.js";
import { passkeyMoeglich, passkeyFehlertext } from "../speicher/passkey.js";
import { wiederherstellenPopup } from "../funktionen/wiederherstellen.js";
import { protokolliere } from "../kern/geraet.js";

const SCHRITTE = ["willkommen", "code", "notieren", "passkey", "fertig"];

export function zeigeEinrichtung(ziel, { nachFertig }) {
  const karte = h("div", { class: "karte karte-zentral" });
  ziel.replaceChildren(h("div", { class: "vollbild" }, karte));

  let ersterCode = null;
  let ausSicherung = false;

  function fortschritt(name) {
    const index = SCHRITTE.indexOf(name);
    return h(
      "div",
      { class: "schrittpunkte", "aria-label": `Schritt ${index + 1} von ${SCHRITTE.length}` },
      SCHRITTE.map((_, i) => h("span", { class: i === index ? "aktiv" : "" }))
    );
  }

  function zeige(...inhalt) {
    ersetze(karte, ...inhalt);
  }

  // 1. Willkommen
  function willkommen() {
    zeige(
      fortschritt("willkommen"),
      ueberschrift("Willkommen", "Grade Garden"),
      h("p", { class: "zentriert" }, "Deine Kurse, Noten und Beobachtungen an einem Ort – übersichtlich und sicher."),
      hinweis("Deine Daten bleiben nur auf diesem Gerät. Sie werden verschlüsselt gespeichert.", { symbolName: "schloss" }),
      knopfHaupt("Neu einrichten", () => codeFestlegen(), { breit: true }),
      h(
        "div",
        { class: "aktionen" },
        textlink("Aus Sicherung wiederherstellen", () =>
          wiederherstellenPopup({
            neuesGeraet: true,
            nachErfolg: () => {
              ausSicherung = true;
              passkeySchritt();
            },
          })
        )
      )
    );
  }

  // 2. Code festlegen (zweimal)
  function codeFestlegen(fehlermeldung = "") {
    ersterCode = null;
    const feld = codefeld({
      okText: "Weiter",
      onFertig: (code) => codeWiederholen(code),
    });
    zeige(
      fortschritt("code"),
      ueberschrift("Schritt 2", "Code festlegen"),
      h("p", { class: "zentriert leise" }, `Wähle einen Code aus mindestens ${MIN_CODE_LAENGE} Ziffern. Mit ihm entsperrst du die App.`),
      feld.element,
      h("div", { class: "aktionen" }, textlink("Zurück", willkommen, { pfeil: false, klasse: "textlink-leise" }))
    );
    if (fehlermeldung) feld.fehler(fehlermeldung);
  }

  function codeWiederholen(code) {
    ersterCode = code;
    const feld = codefeld({
      okText: "Weiter",
      async onFertig(wiederholt) {
        if (wiederholt !== ersterCode) return codeFestlegen("Die beiden Codes stimmen nicht überein. Bitte noch einmal.");
        try {
          await tresor.einrichten(wiederholt);
          ersterCode = null;
          codeNotieren();
        } catch (fehler) {
          protokolliere("Einrichtung", fehler);
          feld.fehler("Das Speichern hat nicht geklappt. Bitte versuche es noch einmal.");
        }
      },
    });
    zeige(
      fortschritt("code"),
      ueberschrift("Schritt 2", "Code wiederholen"),
      h("p", { class: "zentriert leise" }, "Gib denselben Code noch einmal ein."),
      feld.element,
      h("div", { class: "aktionen" }, textlink("Zurück", () => codeFestlegen(), { pfeil: false, klasse: "textlink-leise" }))
    );
  }

  // 3. Code notieren
  function codeNotieren() {
    const weiter = knopfHaupt("Weiter", () => passkeySchritt(), { breit: true });
    weiter.disabled = true;
    zeige(
      fortschritt("notieren"),
      ueberschrift("Schritt 3", "Code notieren"),
      hinweis(
        "Wenn du diesen Code vergisst und der Fingerabdruck nicht verfügbar ist, können deine Daten nicht wiederhergestellt werden – auch nicht aus einer Sicherung. Bitte notiere den Code an einem sicheren Ort.",
        { art: "hinweis-warm" }
      ),
      hakenZeile("Ich habe den Code notiert", (an) => (weiter.disabled = !an)),
      weiter
    );
  }

  // 4. Touch ID / Face ID
  async function passkeySchritt() {
    zeige(fortschritt("passkey"), ueberschrift("Schritt 4", "Touch ID / Face ID"), h("p", { class: "zentriert leise" }, "Einen Moment …"));
    if (!(await passkeyMoeglich())) {
      return zeige(
        fortschritt("passkey"),
        ueberschrift("Schritt 4", "Touch ID / Face ID"),
        hinweis("Dieses Gerät unterstützt Touch ID / Face ID für Web-Apps nicht. Die App läuft mit deinem Code – das ist genauso sicher."),
        knopfHaupt("Weiter", fertigSchritt, { breit: true })
      );
    }
    const status = h("p", { class: "code-status zentriert" });
    const einrichten = knopfHaupt(
      "Jetzt einrichten",
      async () => {
        einrichten.disabled = true;
        status.textContent = "";
        try {
          await tresor.passkeyEinrichten();
          fertigSchritt(true);
        } catch (fehler) {
          protokolliere("Passkey einrichten", fehler);
          status.textContent = passkeyFehlertext(fehler);
          status.classList.add("fehler");
          einrichten.disabled = false;
        }
      },
      { symbolName: "finger", breit: true }
    );
    zeige(
      fortschritt("passkey"),
      ueberschrift("Schritt 4", "Touch ID / Face ID"),
      h(
        "p",
        { class: "zentriert" },
        ausSicherung
          ? "Deine Sicherung ist wiederhergestellt. Richte jetzt Touch ID / Face ID für dieses Gerät ein, dann musst du nicht jedes Mal den Code eingeben."
          : "Entsperre die App künftig mit deinem Fingerabdruck oder deinem Gesicht. Dein Code funktioniert weiterhin."
      ),
      einrichten,
      status,
      h("div", { class: "aktionen" }, textlink("Später", () => fertigSchritt(false), { pfeil: false, klasse: "textlink-leise" }))
    );
  }

  // 5. Fertig
  function fertigSchritt(mitPasskey = false) {
    zeige(
      fortschritt("fertig"),
      ueberschrift("Fertig", "Alles bereit"),
      h(
        "p",
        { class: "zentriert" },
        mitPasskey
          ? "Touch ID / Face ID ist eingerichtet. Deine Daten sind verschlüsselt und bleiben auf diesem Gerät."
          : "Deine Daten sind verschlüsselt und bleiben auf diesem Gerät. Touch ID / Face ID kannst du jederzeit in den Einstellungen einrichten."
      ),
      knopfHaupt("Zur App", () => nachFertig({ ausSicherung }), { breit: true })
    );
  }

  willkommen();
}
