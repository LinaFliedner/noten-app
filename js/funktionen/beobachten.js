// Beobachtungen erfassen: die Beobachtungsauswahl (für eine oder mehrere Personen) und der kleine
// Abschnitt im Pop-up am Platz. Ein Tipp auf eine Kurzbeobachtung = genau eine Speicherung (mit Rückgängig).
// Beim Öffnen, beim Wechsel der Kategorie oder beim Tippen in den Zusatz wird nichts gespeichert.
// Beobachtungen sind keine Leistung und fließen nie in Noten ein.
import { h, ersetze, knopfHaupt, textlink, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as bo from "../speicher/beobachtungen.js";
import { eintragVon } from "../speicher/bewertung.js";
import { aendern, aktuellerEintrag } from "./bewerten.js";

// Zuletzt gewählte Kategorie (nur Anzeige, wird nicht gespeichert)
let letzteKategorie = null;
tresor.beiSperre(() => (letzteKategorie = null));

/** + für Stärken, − für Entwicklungsbereiche (zartes Grün bzw. Rosa, keine Ampelfarben). */
export function artZeichen(art) {
  const a = bo.ARTEN[art] || bo.ARTEN.staerke;
  return h("span", { class: `bo-zeichen bo-${art}`, "aria-label": a.name, title: a.name }, a.zeichen);
}

/** Chip einer Kurzbeobachtung. */
export function beobachtungsChip(e, { gedrueckt = false, onclick = null, zusatz = null } = {}) {
  return h(
    "button",
    { type: "button", class: `chip bo-chip bo-${e.art}`, "aria-pressed": String(gedrueckt), onclick },
    artZeichen(e.art),
    h("span", {}, e.text),
    zusatz
  );
}

/**
 * Beobachtungsauswahl. personen: [{ id, anzeige }]. Ein Tipp speichert die Kurzbeobachtung für alle
 * (jeweils als eigener Eintrag), Rückgängig gilt für alle zusammen. „Fertig“ oder daneben tippen schließt.
 * Mit waehlen(eintrag) dient sie nur zum Auswählen (Stempelleiste): Ein Tipp wählt und schließt, gespeichert wird nichts.
 * nurArt ("staerke" | "entwicklung") zeigt nur Stärken bzw. Entwicklungsbereiche, oben mit der allgemeinen Bemerkung.
 */
export function beobachtungsAuswahl(stunde, personen, danach = () => {}, { beimSchliessen = null, waehlen = null, nurArt = null } = {}) {
  const z0 = tresor.daten();
  const titel = nurArt ? (nurArt === "staerke" ? "Bemerkung positiv" : "Bemerkung negativ") : waehlen ? "Als Stempel wählen" : personen.length === 1 ? personen[0].anzeige : `${personen.length} ausgewählt`;
  const popup = oeffnePopup({ kicker: nurArt ? "Stempel" : "Beobachtung", titel, beimSchliessen });
  const passt = (e) => !nurArt || e.art === nurArt;
  popup.fenster.classList.add("beobachtungs-popup");
  const ids = personen.map((p) => p.id);
  // Bei nurArt: nur Kategorien mit passenden (nicht festen) Einträgen
  const katPasst = (z, k) => !nurArt || bo.eintraegeVon(z, k.id, nurArt).some((e) => !bo.istFest(e.id));
  const sichtbare = bo.kategorien(z0).filter((k) => katPasst(z0, k));
  if (!letzteKategorie || !sichtbare.some((k) => k.id === letzteKategorie)) letzteKategorie = sichtbare.length ? sichtbare[0].id : null;

  // Optionaler Zusatz (zugeklappt). Gilt für die nächste angetippte Kurzbeobachtung.
  const zusatzFeld = h("input", { type: "text", maxlength: "80", placeholder: "z. B. bei der Stationenarbeit", "aria-label": "Zusatz" });
  const zusatz = h("details", { class: "bo-zusatz" }, h("summary", {}, "Zusatz (optional)"), zusatzFeld, h("span", { class: "klein leise" }, "Gilt für die nächste Beobachtung, die du antippst."));
  const haeufigBereich = h("div", {});
  const reiter = h("div", { class: "chips chips-klein bo-reiter", role: "tablist", "aria-label": "Kategorien" });
  const kategorieBereich = h("div", {});

  /** Wie viele der ausgewählten Personen haben diese Kurzbeobachtung in dieser Stunde schon? */
  function schonDa(eintragId) {
    const e = aktuellerEintrag(stunde);
    return ids.filter((pid) => bo.vonStunde(e, pid).some((x) => x.eintrag === eintragId)).length;
  }

  async function speichern(eintrag, knopf) {
    const vorhanden = schonDa(eintrag.id);
    if (vorhanden === ids.length) {
      meldung(ids.length === 1 ? "Bereits eingetragen." : "Bei allen bereits eingetragen.");
      return;
    }
    const zusatzText = zusatzFeld.value;
    let ergebnis = { neu: [], doppelt: [] };
    const text =
      ids.length === 1
        ? `Gespeichert: ${eintrag.text} (${personen[0].anzeige})`
        : `Gespeichert für ${ids.length - vorhanden}: ${eintrag.text}` + (vorhanden ? ` (${vorhanden}× bereits eingetragen)` : "");
    const ok = await aendern(
      stunde,
      (e) => {
        ergebnis = bo.hinzufuegen(e, ids, eintrag.id, { zusatz: zusatzText, zeit: jetzt().toISOString() });
        return e;
      },
      text,
      () => {
        danach();
        zeichne();
      }
    );
    if (ok && ergebnis.neu.length) {
      zusatzFeld.value = "";
      zusatz.open = false;
      if (knopf && knopf.isConnected) {
        knopf.classList.add("gerade-gespeichert");
        setTimeout(() => knopf.classList.remove("gerade-gespeichert"), 900);
      }
    }
  }

  const chip = (e) => {
    if (waehlen) return beobachtungsChip(e, { onclick: () => (popup.schliessen(), waehlen(e)) });
    const n = schonDa(e.id);
    const knopf = beobachtungsChip(e, {
      gedrueckt: n === ids.length,
      onclick: () => speichern(e, knopf),
      zusatz: n && n < ids.length ? h("small", { class: "leise" }, ` ${n}/${ids.length}`) : null,
    });
    return knopf;
  };

  // „Häufig“ einmal beim Öffnen festlegen, damit nichts unter dem Finger verrutscht
  const haeufigIds = (nurArt ? bo.haeufig(z0, 1000).filter(passt).slice(0, 8) : bo.haeufig(z0)).map((e) => e.id);

  function zeichne() {
    const z = tresor.daten();
    const haeufig = haeufigIds.map((id) => bo.eintrag(z, id)).filter((e) => bo.auswaehlbar(z, e) && passt(e));
    const allgemein = nurArt ? bo.eintrag(z, nurArt === "staerke" ? bo.BEMERKUNG_POSITIV : bo.BEMERKUNG_NEGATIV) : null;
    ersetze(
      haeufigBereich,
      allgemein
        ? h("div", { class: "chips bo-chips" }, h("button", { type: "button", class: `chip bo-chip bo-${allgemein.art}`, onclick: () => (popup.schliessen(), waehlen(allgemein)) }, artZeichen(allgemein.art), h("span", {}, "nur ", bo.ARTEN[allgemein.art].zeichen, " (ohne Text)")))
        : null,
      haeufig.length ? [h("p", { class: "bo-gruppe-titel" }, "Häufig"), h("div", { class: "chips bo-chips" }, haeufig.map(chip))] : null
    );
    const kats = bo.kategorien(z).filter((k) => katPasst(z, k) && (!nurArt || !k.fest));
    ersetze(
      reiter,
      kats.map((k) =>
        h("button", { type: "button", role: "tab", class: "chip", "aria-selected": String(k.id === letzteKategorie), "aria-pressed": String(k.id === letzteKategorie), onclick: () => ((letzteKategorie = k.id), zeichne()) }, k.name)
      )
    );
    const k = kats.find((x) => x.id === letzteKategorie);
    if (!k) return ersetze(kategorieBereich, h("p", { class: "klein leise" }, "Noch keine Kategorien. Lege sie unter Einstellungen → Beobachtungen an."));
    const gruppe = (art) => {
      const liste = bo.eintraegeVon(z, k.id, art);
      return liste.length ? [h("p", { class: "bo-gruppe-titel" }, artZeichen(art), ` ${bo.ARTEN[art].mehrzahl}`), h("div", { class: "chips bo-chips" }, liste.map(chip))] : null;
    };
    ersetze(kategorieBereich, nurArt ? gruppe(nurArt) : [gruppe("staerke"), gruppe("entwicklung")]);
  }

  anhaengen(popup.koerper, waehlen ? h("p", { class: "klein leise" }, "Danach alle Personen antippen, auf die sie zutrifft.") : null, haeufigBereich, h("p", { class: "bo-gruppe-titel" }, "Kategorien"), reiter, kategorieBereich, waehlen ? null : zusatz);
  anhaengen(popup.fuss, waehlen ? textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }) : knopfHaupt("Fertig", () => popup.schliessen()));
  zeichne();
  return popup;
}

/**
 * Abschnitt im Pop-up am Platz: Beobachtungen dieser Stunde (mit Entfernen) und „Beobachtung ＋“.
 * Optisch zurückhaltend – die Smileys bleiben im Vordergrund.
 */
export function beobachtungenAbschnitt(stunde, person, danach, { schliessen, lesen = false }) {
  const z = tresor.daten();
  const liste = bo.vonStunde(aktuellerEintrag(stunde), person.id);
  return h(
    "div",
    { class: "bo-abschnitt" },
    liste.length
      ? h(
          "ul",
          { class: "bo-stunde-liste" },
          liste.map((x) => {
            const e = bo.eintrag(z, x.eintrag);
            return h(
              "li",
              {},
              e ? artZeichen(e.art) : null,
              h("span", {}, bo.eintragText(z, x.eintrag), x.zusatz ? h("span", { class: "leise" }, ` – ${x.zusatz}`) : null),
              lesen
                ? null
                : h(
                    "button",
                    {
                      type: "button",
                      class: "symbolknopf klein-knopf",
                      "aria-label": `Beobachtung entfernen: ${bo.eintragText(z, x.eintrag)}`,
                      onclick: () => {
                        schliessen();
                        aendern(stunde, (s) => bo.entfernen(s, person.id, x.id), `${person.anzeige}: Beobachtung entfernt`, danach);
                      },
                    },
                    symbol("schliessen")
                  )
            );
          })
        )
      : null,
    lesen
      ? null
      : h(
          "button",
          {
            type: "button",
            class: "bo-hinzu",
            onclick: () => {
              schliessen();
              beobachtungsAuswahl(stunde, [person], danach);
            },
          },
          symbol("bearbeiten"),
          "Beobachtung ＋"
        )
  );
}

/** Kleines neutrales Zeichen „Beobachtung notiert“ (ohne Hinweis auf Stärke oder Entwicklungsbereich). */
export const beobachtetZeichen = (klasse = "") => h("span", { class: ("bo-punkt " + klasse).trim(), title: "Beobachtung notiert", "aria-label": "Beobachtung notiert", role: "img" }, symbol("bearbeiten"));
