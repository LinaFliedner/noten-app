// Sperrbildschirm. Zeigt keine Daten.
import { logoBild } from "../funktionen/marke.js";
import { h, ersetze, ueberschrift, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { codefeld } from "./codefeld.js";
import * as tresor from "../speicher/tresor.js";
import { passkeyFehlertext } from "../speicher/passkey.js";
import { protokolliere } from "../kern/geraet.js";

export function zeigeSperre(ziel, { nachEntsperren }) {
  const karte = h("div", { class: "karte karte-zentral" });
  ziel.replaceChildren(h("div", { class: "vollbild" }, karte));
  document.title = "Grade Garden";

  let mitPasskey = false;
  let passkeyLaeuft = false;
  let countdown = null;
  let fertig = false;

  const kopf = [
    logoBild("grade-garden-logo", { klasse: "sperr-logo", alt: "Grade Garden" }),
    ueberschrift("", "Willkommen zurück"),
  ];

  function erfolg() {
    if (fertig) return;
    fertig = true;
    clearInterval(countdown);
    nachEntsperren();
  }

  function fehlertextFuer(fehler) {
    const code = fehler && fehler.code;
    if (code === "NEUERES_FORMAT")
      return "Die Daten stammen aus einer neueren Version der App. Bitte aktualisiere die App. Es wurde nichts verändert.";
    if (code === "BESCHAEDIGT") return "Die gespeicherten Daten konnten nicht gelesen werden. Es wurde nichts verändert.";
    return null;
  }

  // ----- Touch ID / Face ID -----
  function zeigePasskey(meldung = "") {
    const status = h("p", { class: "code-status zentriert" + (meldung ? " fehler" : "") }, meldung);
    const knopf = knopfHaupt("Mit Touch ID / Face ID entsperren", () => versuchePasskey(status), { symbolName: "finger", breit: true });
    ersetze(karte,
      ...kopf,
      h("p", { class: "leise zentriert" }, "Bestätige mit deinem Fingerabdruck oder deinem Gesicht."),
      knopf,
      status,
      h("div", { class: "aktionen" }, textlink("Mit Code entsperren", () => zeigeCode(), { klasse: "textlink-leise" }))
    );
    return status;
  }

  async function versuchePasskey(status) {
    if (passkeyLaeuft || fertig) return;
    passkeyLaeuft = true;
    status.textContent = "";
    try {
      await tresor.entsperrenMitPasskey();
      erfolg();
    } catch (fehler) {
      protokolliere("Entsperren mit Passkey", fehler);
      if (karte.isConnected) {
        status.textContent = fehlertextFuer(fehler) || passkeyFehlertext(fehler);
        status.classList.add("fehler");
      }
      return fehler;
    } finally {
      passkeyLaeuft = false;
    }
  }

  // ----- Code -----
  function zeigeCode() {
    clearInterval(countdown);
    const feld = codefeld({
      async onFertig(code) {
        try {
          if (await tresor.entsperrenMitCode(code)) return erfolg();
          feld.fehler("Der Code stimmt nicht.");
          await pruefeWartezeit(feld);
        } catch (fehler) {
          if (fehler.code === "WARTEN") return pruefeWartezeit(feld);
          protokolliere("Entsperren mit Code", fehler);
          feld.fehler(fehlertextFuer(fehler) || "Das hat nicht geklappt. Bitte versuche es noch einmal.");
        }
      },
    });
    ersetze(karte,
      ...kopf,
      h("p", { class: "leise zentriert" }, "Gib deinen Code ein."),
      feld.element,
      mitPasskey
        ? h("div", { class: "aktionen" }, textlink("Touch ID / Face ID verwenden", () => versuchePasskey(zeigePasskey()), { klasse: "textlink-leise" }))
        : null
    );
    pruefeWartezeit(feld);
  }

  async function pruefeWartezeit(feld) {
    let rest = await tresor.wartezeitMs();
    if (rest <= 0) return;
    clearInterval(countdown);
    feld.sperren(true);
    const anzeigen = () => {
      const sekunden = Math.ceil(rest / 1000);
      feld.hinweis(`Zu viele Fehlversuche. Bitte warte noch ${sekunden} Sekunden.`);
    };
    anzeigen();
    countdown = setInterval(async () => {
      rest = await tresor.wartezeitMs();
      if (rest <= 0 || !karte.isConnected) {
        clearInterval(countdown);
        feld.sperren(false);
        feld.hinweis("");
      } else anzeigen();
    }, 1000);
  }

  // ----- Start -----
  (async () => {
    mitPasskey = await tresor.hatPasskey();
    if (!mitPasskey) return zeigeCode();
    const status = zeigePasskey();
    // Automatisch starten. Falls Safari das ohne Tippen nicht erlaubt, bleibt der große Knopf.
    if (document.visibilityState === "visible") versuchePasskey(status).then((fehler) => {
      if (!fertig && fehler && fehler.name === "NotAllowedError" && status.isConnected) {
        status.classList.remove("fehler");
        status.textContent = "Tippe auf den Knopf, um zu entsperren.";
      }
    });
  })();
}
