// Offene Editoren (Raum, Sitzplan): Schutz beim Verlassen und Entwurf über die automatische Sperre retten.
//
// Ein Editor meldet sich an mit:
//   editorAnmelden({
//     art, schluessel,          // z. B. "sitzplan", "<Kurs>|<Raum>"
//     istGeaendert: () => bool,
//     inhalt: () => {…},        // Entwurf, der bei der Sperre verschlüsselt abgelegt wird
//     speichern: async () => bool,
//     texte: { speichern, verwerfen },
//   })
// Gespeichert wird nur über speichern() – also nur, wenn die Lehrkraft es ausdrücklich wählt.
import { h, knopfHaupt, textlink } from "../kern/dom.js";
import { oeffnePopup } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";

let aktiv = null;
let wartend = null; // nach dem Entsperren zurückgeholter Entwurf

export function editorAnmelden(editor) {
  aktiv = editor;
  return () => {
    if (aktiv === editor) aktiv = null;
  };
}

export function editorAbmelden() {
  aktiv = null;
}

const offen = () => !!(aktiv && aktiv.istGeaendert());
export const editorOffen = offen;

// Kurz vor dem Sperren: Entwurf verschlüsselt ablegen.
tresor.vorSperre((ablegen) => {
  if (!offen()) return;
  ablegen({ art: aktiv.art, schluessel: aktiv.schluessel, adresse: location.hash, inhalt: aktiv.inhalt() }).catch((f) => protokolliere("Entwurf ablegen", f));
  aktiv = null;
});

// Wenn die App in den Hintergrund geht, kann das iPad sie beenden: Entwurf vorsorglich ablegen.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden" || !offen() || !tresor.istEntsperrt()) return;
  tresor.entwurfAblegen({ art: aktiv.art, schluessel: aktiv.schluessel, adresse: location.hash, inhalt: aktiv.inhalt() }).catch((f) => protokolliere("Entwurf ablegen", f));
});

/** Nach dem Entsperren: abgelegten Entwurf holen. Gibt die Adresse des Editors zurück (oder null). */
export async function entwurfZurueckholen() {
  try {
    wartend = await tresor.entwurfHolen();
  } catch (f) {
    protokolliere("Entwurf holen", f);
    wartend = null;
  }
  return wartend ? wartend.adresse : null;
}

/** Der Editor fragt beim Öffnen, ob ein Entwurf für ihn wartet. */
export function wartenderEntwurf(art, schluessel) {
  if (!wartend || wartend.art !== art || wartend.schluessel !== schluessel) return null;
  const e = wartend.inhalt;
  wartend = null;
  return e;
}

/** Nach Speichern oder Verwerfen: abgelegten Entwurf entfernen. */
export function entwurfErledigt() {
  wartend = null;
  tresor.entwurfLoeschen().catch(() => {});
}

/**
 * Vor dem Verlassen einer Seite: Bei ungespeicherten Änderungen nachfragen.
 * weiter() wird aufgerufen, wenn verlassen werden darf.
 */
export function darfVerlassen(weiter) {
  if (!offen()) {
    aktiv = null;
    return weiter();
  }
  const editor = aktiv;
  const popup = oeffnePopup({ kicker: "Nicht gespeichert", titel: "Seite verlassen?" });
  popup.koerper.append(h("p", {}, editor.texte.frage || "Du hast Änderungen, die noch nicht gespeichert sind."));
  popup.fuss.append(
    knopfHaupt(editor.texte.speichern, async () => {
      if (await editor.speichern()) {
        popup.schliessen();
        aktiv = null;
        weiter();
      }
    }),
    textlink(editor.texte.verwerfen, () => {
      popup.schliessen();
      if (editor.verwerfen) editor.verwerfen();
      entwurfErledigt();
      aktiv = null;
      weiter();
    }, { pfeil: false, klasse: "textlink-warnung" }),
    textlink("Weiter bearbeiten", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}
