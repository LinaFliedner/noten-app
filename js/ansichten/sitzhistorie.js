// Sitzplan-Historie eines Kurses (#/sitzhistorie/<Kurs>): gespeicherte Versionen mit Zeitraum und die
// Sitzpaare mit Bewertung. Alles wird nur aus den gespeicherten Versionen gelesen (keine zweite Speicherung).
// Sensibel: Paarbewertungen erscheinen nur hier, auf der Schülerseite (zugeklappt) und beim Vorschlag.
import { sitzplanExportieren } from "../funktionen/sitzplanbild.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, chipAuswahl } from "../kern/dom.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as hi from "../speicher/sitzhistorie.js";
import { kurzNamen } from "../speicher/sitzregeln.js";
import { sitzplanFuer } from "../speicher/sitzplan.js";
import { sitzplanAnsicht } from "./sitzplanansicht.js";
import { nichtNebenAnlegen } from "./sitzregeln.js";
import { entwurfVorgeben } from "./sitzplaneditor.js";

const heuteIso = () => m.isoDatum(jetzt());
const wahl = { ansicht: "versionen" };
tresor.beiSperre(() => (wahl.ansicht = "versionen"));

export function zeigeSitzhistorie(ziel, { param, neuZeichnen }) {
  const z = tresor.daten();
  const kurs = m.kurs(z, param);
  if (!kurs) return anhaengen(ziel, ueberschrift("Historie", "Nicht gefunden"));
  const lesen = m.kursNurLesen(z, kurs);
  document.title = `Sitzplan-Historie ${kurs.name} · Grade Garden`;
  const neu = () => {
    const y = window.scrollY;
    neuZeichnen();
    window.scrollTo(0, y);
  };
  const versionen = hi.versionenMitZeitraum(z, kurs.id, heuteIso());
  const paare = [...hi.paareDesKurses(z, kurs.id, heuteIso()).values()].sort((a, b) => (a.zuletzt < b.zuletzt ? 1 : a.zuletzt > b.zuletzt ? -1 : 0));
  const namen = kurzNamen(z, paare.flatMap((p) => [p.a, p.b]));
  anhaengen(
    ziel,
    h(
      "div",
      { class: "aktionen" },
      textlink("Zum Sitzplan", () => (location.hash = `#/sitzplan/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }),
      textlink("Regeln & Wünsche", () => (location.hash = `#/sitzregeln/${kurs.id}`), { pfeil: false, klasse: "textlink-leise" })
    ),
    ueberschrift(`${kurs.name} · Sitzplan`, "Historie"),
    h("div", { class: "aktionen" }, chipAuswahl([["versionen", `Versionen (${versionen.length})`], ["paare", `Sitzpaare (${paare.length})`]], wahl.ansicht, (w) => ((wahl.ansicht = w), neu()), { beschriftung: "Ansicht", klasse: "chips-klein" }))
  );

  if (wahl.ansicht === "versionen") {
    ziel.append(
      h(
        "section",
        { class: "karte" },
        ueberschrift("Gespeicherte Versionen", "Wann galt welcher Sitzplan?", "h2"),
        versionen.length
          ? h(
              "ul",
              { class: "liste" },
              versionen.map((v) =>
                h(
                  "li",
                  {},
                  h("span", {}, h("strong", {}, `${hi.zeitraumText(v.von, v.bis)} · ${hi.dauerText(v.tage)}`), h("br"), h("span", { class: "klein leise" }, `${v.raum ? "Raum " + v.raum.name : "Raum gelöscht"} · ${Object.keys(v.version.belegung).length} Plätze belegt${v.aktuell ? " · gilt aktuell" : ""}`)),
                  v.raum ? textlink("Ansehen", () => versionAnsehen(kurs, v, lesen)) : null
                )
              )
            )
          : h("p", { class: "liste-leer" }, "Noch kein Sitzplan gespeichert.")
      )
    );
    return;
  }

  ziel.append(
    h(
      "section",
      { class: "karte" },
      ueberschrift("Vertraulich", "Wer saß direkt nebeneinander?", "h2"),
      h("p", { class: "klein leise" }, "Antippen zum Bewerten: + hat gut geklappt · ○ neutral · − hat nicht gut geklappt. Die Bewertung gilt für das Paar, nicht für eine einzelne Version."),
      paare.length
        ? h(
            "ul",
            { class: "liste sh-paare" },
            paare.map((p) => {
              const b = hi.bewertungVon(z, p.a, p.b);
              return h(
                "li",
                {},
                h(
                  "button",
                  { type: "button", class: "sh-paar", disabled: lesen, onclick: () => bewertenPopup(kurs, p, neu) },
                  h("span", { class: "sh-bewertung", title: b ? hi.BEWERTUNGEN[b.bewertung].text : "noch nicht bewertet" }, b ? hi.BEWERTUNGEN[b.bewertung].zeichen : "·"),
                  h("span", { class: "sh-namen" }, h("strong", {}, `${namen.get(p.a)} und ${namen.get(p.b)}`), h("br"), h("span", { class: "klein leise" }, p.zeitraeume.map((zr) => `${hi.zeitraumText(zr.von, zr.bis)} (${hi.dauerText(zr.tage)})`).join(" · ")), b && b.notiz ? h("span", { class: "klein" }, h("br"), `„${b.notiz}“`) : null)
                )
              );
            })
          )
        : h("p", { class: "liste-leer" }, "Noch keine Sitzpaare – es gibt noch keinen gespeicherten Sitzplan.")
    )
  );
}

function versionAnsehen(kurs, v, lesen) {
  const ergebnis = sitzplanFuer(kurs.id, { raum: v.raum.id, version: v.version.id });
  const popup = oeffnePopup({ kicker: `${hi.zeitraumText(v.von, v.bis)} · Raum ${v.raum.name}`, titel: kurs.name, breit: true });
  popup.koerper.append(sitzplanAnsicht(ergebnis, { modus: "anzeige", kursFarbe: kurs.farbe }), ergebnis.ohnePlatz.length ? h("p", { class: "klein leise" }, `Ohne Platz: ${ergebnis.ohnePlatz.map((p) => p.anzeige).join(", ")}`) : null);
  // Nachtrag 09.12.: auch eine ältere Version als Bild exportieren („gültig ab“ = Datum dieser Version)
  anhaengen(popup.fuss, textlink("Als Bild exportieren", () => sitzplanExportieren(kurs, ergebnis), { symbolName: "teilen", pfeil: false, klasse: "textlink-leise" }));
  if (!lesen && !v.aktuell)
    anhaengen(
      popup.fuss,
      knopfHaupt("Als Entwurf übernehmen", () => {
        entwurfVorgeben(kurs.id, v.raum.id, v.version.belegung);
        popup.schliessen();
        location.hash = `#/sitzplan/${kurs.id}/${v.raum.id}`;
      })
    );
}

/** Paar bewerten (+ / neutral / − mit Notiz). Bei „nicht gut“: Angebot, eine Regel anzulegen. */
export function bewertenPopup(kurs, paar, danach = () => {}) {
  const z = tresor.daten();
  const namen = kurzNamen(z, [paar.a, paar.b]);
  const alt = hi.bewertungVon(z, paar.a, paar.b);
  let bewertung = alt ? alt.bewertung : null;
  const notiz = h("input", { type: "text", maxlength: "120", placeholder: "kurze Notiz (optional)", "aria-label": "Notiz" });
  notiz.value = (alt && alt.notiz) || "";
  const verlauf = ((z.sitzpaare || {})[[paar.a, paar.b].sort().join("|")] || {}).verlauf || [];
  const popup = oeffnePopup({ kicker: "Sitzpaar bewerten", titel: `${namen.get(paar.a)} und ${namen.get(paar.b)}` });
  anhaengen(
    popup.koerper,
    h("p", { class: "klein leise" }, `Saßen nebeneinander: ${paar.zeitraeume.map((zr) => `${hi.zeitraumText(zr.von, zr.bis)} (${hi.dauerText(zr.tage)})`).join(" · ")}`),
    chipAuswahl(Object.entries(hi.BEWERTUNGEN).map(([k, b]) => [k, `${b.zeichen} ${b.text}`]), bewertung, (w) => (bewertung = w), { klasse: "chips-klein" }),
    notiz,
    verlauf.length ? h("details", { class: "sh-verlauf" }, h("summary", {}, `Verlauf (${verlauf.length})`), h("ul", { class: "liste" }, [...verlauf].reverse().map((e) => h("li", {}, h("span", {}, `${hi.BEWERTUNGEN[e.bewertung].zeichen} ${hi.BEWERTUNGEN[e.bewertung].text}`, e.notiz ? ` – ${e.notiz}` : ""), h("span", { class: "wert klein" }, m.datumDeutsch(e.datum)))))) : null
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Speichern", async () => {
      if (!bewertung) return meldung("Bitte eine Bewertung wählen.");
      try {
        await tresor.aendern((d) => void hi.bewerten(d, paar.a, paar.b, bewertung, notiz.value, m.isoDatum(jetzt())));
      } catch (f) {
        protokolliere("Paar bewerten", f);
        return meldung("Das hat nicht geklappt.", { fehler: true });
      }
      popup.schliessen();
      meldung("Bewertung gespeichert");
      danach();
      if (bewertung === "schlecht") regelAngebot(kurs, paar, namen, danach);
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function regelAngebot(kurs, paar, namen, danach) {
  const schon = (tresor.daten().sitzregeln || []).some((r) => r.art === "nichtNeben" && r.personen.includes(paar.a) && r.personen.includes(paar.b));
  if (schon) return;
  const popup = oeffnePopup({ kicker: "Sitzpaar", titel: "Daraus eine Regel machen?" });
  popup.koerper.append(h("p", {}, `${namen.get(paar.a)} und ${namen.get(paar.b)} · nicht nebeneinander`), h("p", { class: "klein leise" }, "Die Regel gilt für diesen Kurs und lässt sich unter „Regeln & Wünsche“ ändern."));
  anhaengen(popup.fuss, knopfHaupt("Regel anlegen", () => (popup.schliessen(), nichtNebenAnlegen(kurs.id, paar.a, paar.b, danach))), textlink("Nein, danke", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

/** Dezente Frage nach dem Speichern eines neuen Sitzplans (nur wenn der alte mindestens eine Woche galt). */
export function bewertenFrage(kurs) {
  return hinweis(h("span", {}, "Wie hat der bisherige Sitzplan geklappt? ", textlink("Paare bewerten", () => ((wahl.ansicht = "paare"), (location.hash = `#/sitzhistorie/${kurs.id}`)))), { art: "hinweis-butter" });
}
