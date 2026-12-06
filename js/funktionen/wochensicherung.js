// Wochensicherung: verschlüsselte Sicherungsdatei erstellen und über das Teilen-/Speichern-Fenster ablegen.
//
// Fällig ist sie, wenn seit dem letzten vergangenen Freitag (heute eingeschlossen) keine erstellt wurde.
// Als erstellt gilt sie, sobald die Datei erzeugt und das Speichern-Fenster geöffnet und nicht abgebrochen wurde
// (auf dem Mac: sobald der Download gestartet ist). Ob die Datei wirklich abgelegt wurde, kann die App nicht prüfen.
import { h, knopfHaupt } from "../kern/dom.js";
import * as tresor from "../speicher/tresor.js";
import { jetzt, letzterFreitag, datumTagMonat, vorTagen } from "../kern/zeit.js";
import { istIpadOderIphone, protokolliere } from "../kern/geraet.js";

export const SPEICHER_TIPP = "Tipp: Speichere unter „Auf meinem iPad“. In iCloud Drive liegt die Sicherung in der Cloud.";

export async function wochensicherungFaellig() {
  const zuletzt = await tresor.letzteWochensicherung();
  return !zuletzt || zuletzt < letzterFreitag(jetzt());
}

export function wochensicherungText(zuletzt) {
  if (!zuletzt) return "Letzte Wochensicherung: noch keine";
  return `Letzte Wochensicherung: ${datumTagMonat(zuletzt)} (${vorTagen(zuletzt)})`;
}

function herunterladen(datei) {
  const adresse = URL.createObjectURL(datei);
  const link = h("a", { href: adresse, download: datei.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 20000);
}

/** Gibt die Datei aus: auf dem iPad über das Teilen-Fenster, sonst als Download. */
export async function ausgeben(datei) {
  if (istIpadOderIphone() && navigator.canShare && navigator.canShare({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
      return "geteilt";
    } catch (fehler) {
      if (fehler.name === "AbortError") return "abgebrochen";
      if (fehler.name === "NotAllowedError") return "brauchtTippen";
      throw fehler;
    }
  }
  herunterladen(datei);
  return "heruntergeladen";
}

/**
 * Baustein mit der Hauptaktion „Jetzt sichern“ und einer Statuszeile.
 * Wird im Erinnerungs-Pop-up und in den Einstellungen verwendet.
 */
export function sicherungsKnopf({ text = "Jetzt sichern", nachErfolg = () => {} } = {}) {
  let vorbereitet = null; // Datei, falls Safari ein zweites Tippen braucht
  const status = h("p", { class: "klein leise", role: "status" });
  const knopf = knopfHaupt(text, los, { symbolName: "teilen" });

  async function los() {
    knopf.disabled = true;
    status.classList.remove("fehlertext");
    status.textContent = "Sicherung wird erstellt …";
    try {
      if (!vorbereitet) {
        const { text: inhalt, dateiname, erstellt } = await tresor.sicherungsdateiErstellen();
        vorbereitet = { datei: new File([inhalt], dateiname, { type: "application/octet-stream" }), erstellt };
      }
      const ergebnis = await ausgeben(vorbereitet.datei);
      if (ergebnis === "brauchtTippen") {
        status.textContent = "Die Sicherung ist fertig. Tippe noch einmal, um das Speichern-Fenster zu öffnen.";
        knopf.lastChild.textContent = "Speichern-Fenster öffnen";
        return;
      }
      if (ergebnis === "abgebrochen") {
        status.textContent = "Abgebrochen. Die Sicherung wurde nicht abgelegt.";
        return;
      }
      await tresor.wochensicherungMerken(vorbereitet.erstellt);
      status.textContent =
        ergebnis === "geteilt"
          ? `Gesichert als „${vorbereitet.datei.name}“.`
          : `Die Datei „${vorbereitet.datei.name}“ wurde heruntergeladen.`;
      vorbereitet = null;
      knopf.lastChild.textContent = text;
      nachErfolg();
    } catch (fehler) {
      protokolliere("Sicherung erstellen", fehler);
      status.textContent = "Die Sicherung konnte nicht erstellt werden. Bitte versuche es noch einmal.";
      status.classList.add("fehlertext");
    } finally {
      knopf.disabled = false;
    }
  }

  return h("div", { class: "aktionen" }, knopf, status);
}
