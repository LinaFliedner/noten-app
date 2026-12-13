// Feedbackbogen als PDF:
//   #/feedback/person/<Person>   für eine Person
//   #/feedback/kurs/<Kurs>       für einen ganzen Kurs (Durchsicht Person für Person, eine PDF, eine Seite pro Person)
//
// Die App schlägt nur vor (Vorauswahl aus der zentralen Auswertung, Schwelle 1 · 2 · 3) – die Lehrkraft
// entscheidet, was hineinkommt. Alle Formulierungen stammen aus der eigenen Bibliothek, keine Textgenerierung.
// Häufigkeiten stehen nur in der Vorschau, nie im PDF. Der Feedbackbogen selbst wird nicht in den Daten
// gespeichert; ein angefangener Bogen wird bei der automatischen Sperre verschlüsselt abgelegt (Entwurf).
import { vereinbarungText } from "../funktionen/entwicklungskarte.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, chipAuswahl, schalter } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt, datumKurz } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as bo from "../speicher/beobachtungen.js";
import * as bw from "../speicher/bewertung.js";
import * as tpu from "../speicher/tpu.js";
import * as rm from "../speicher/rueckmeldung.js";
import * as n from "../speicher/noten.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { artZeichen, beobachtungsChip } from "../funktionen/beobachten.js";
import { leistungZaehlung } from "../funktionen/leistungsanzeige.js";
import { editorAnmelden, wartenderEntwurf, entwurfErledigt } from "../funktionen/entwurf.js";

const UEBERSCHRIFTEN = {
  schueler: { staerke: "Das gelingt dir gut", entwicklung: "Daran kannst du arbeiten" },
  eltern: { staerke: "Stärken", entwicklung: "Entwicklungsbereiche" },
};
const PDF_HINWEIS = "Die PDF-Datei enthält personenbezogene Angaben und ist nicht verschlüsselt. Speichere sie nur an einem sicheren Ort.";

// Angefangene Bögen bleiben bis zur Sperre im Arbeitsspeicher (aus Datenschutzgründen nicht länger).
const entwuerfe = new Map();
tresor.beiSperre(() => entwuerfe.clear());

const heuteIso = () => m.isoDatum(jetzt());

export function zeigeFeedback(ziel, { params }) {
  const [art, id] = params;
  const z = tresor.daten();
  if (art === "person") {
    const p = m.person(z, id);
    if (!p) return anhaengen(ziel, ueberschrift("Feedbackbogen", "Nicht gefunden"));
    return seite(ziel, { art, id, sj: angezeigtesSchuljahr(), person: p });
  }
  if (art === "kurs") {
    const k = m.kurs(z, id);
    if (!k) return anhaengen(ziel, ueberschrift("Feedbackbogen", "Nicht gefunden"));
    return seite(ziel, { art, id, sj: m.schuljahr(z, k.schuljahr), kurs: k });
  }
  anhaengen(ziel, ueberschrift("Feedbackbogen", "Nicht gefunden"));
}

// ---------- Zustand eines Bogens ----------
function neuerEntwurf(z, { art, id, sj, kurs }) {
  const e = bo.einstellungen(z);
  return {
    art,
    id,
    sjId: sj ? sj.id : null,
    zeitraum: art === "kurs" ? "halbjahr" : "halbjahr",
    kurs: art === "kurs" ? kurs.id : "",
    empfaenger: "eltern",
    layout: "standard",
    schwelle: Number(e.schwelle) || 2,
    schritt: art === "kurs" ? "einstellungen" : "durchsicht",
    index: 0,
    personen: {},
  };
}

/** Kurse, die in die Auswertung eingehen (null = alle). */
function kurseFuer(z, ent, pid) {
  if (ent.kurs) return [ent.kurs];
  if (ent.zeitraum === "alles") return null;
  return m.kurseVon(z, pid, ent.sjId).map((k) => k.id);
}

function grenzen(z, ent) {
  const sj = m.schuljahr(z, ent.sjId);
  return bo.zeitraum(sj, heuteIso(), ent.zeitraum);
}

/** Vorauswahl einer Person (neu berechnet, ergänzte Einträge bleiben erhalten). */
function vorbereiten(z, ent, pid, alt = null) {
  const [von, bis] = grenzen(z, ent);
  const v = bo.vorauswahl(z, { person: pid, kurse: kurseFuer(z, ent, pid), von, bis, schwelle: ent.schwelle });
  const ergaenzt = alt ? alt.ergaenzt.filter((x) => !v.staerke.concat(v.entwicklung).some((y) => y.eintrag === x)) : [];
  const gesamt = v.staerke.length + v.entwicklung.length;
  // Regelverhalten (TPU): höchstens EIN Satz nach der Regel, Zählung im gewählten Zeitraum und Kurs
  const regel = tpu.feedbackVorschlag(tpu.zaehlen(tpu.filtern(z, { person: pid, kurse: kurseFuer(z, ent, pid), von, bis })), tpu.einstellungen(z).saetze);
  const regelAlt = alt && alt.regelArt === (regel ? regel.art : null) ? alt : null;
  return {
    regelArt: regel ? regel.art : null,
    regelAusloeser: regel ? regel.ausloeser : "",
    regelSatz: regelAlt ? regelAlt.regelSatz : regel ? regel.satz : "",
    regelAn: regelAlt ? regelAlt.regelAn : !!regel,
    auswahl: v,
    ergaenzt,
    anmerkung: alt ? alt.anmerkung : "",
    vereinbarungen: alt ? alt.vereinbarungen : "",
    mitarbeit: alt ? alt.mitarbeit : false,
    drucken: alt && alt.druckenGesetzt ? alt.drucken : gesamt > 0 || !!regel,
    druckenGesetzt: alt ? alt.druckenGesetzt : false,
    hatBeobachtungen: gesamt > 0,
  };
}

function personenDesBogens(z, ent) {
  if (ent.art === "person") return [m.person(z, ent.id)].filter(Boolean);
  return m.personenSortiert(m.mitgliederVon(z, ent.id));
}

function allesVorbereiten(z, ent) {
  for (const p of personenDesBogens(z, ent)) ent.personen[p.id] = vorbereiten(z, ent, p.id, ent.personen[p.id]);
}

// ---------- Seite ----------
function seite(ziel, kontext) {
  const z = tresor.daten();
  const schluessel = `${kontext.art}|${kontext.id}`;
  // Nur Bögen mit eigenen Änderungen werden aufgehoben; sonst neu (aktuelle Daten)
  let ent = wartenderEntwurf("feedback", schluessel) || entwuerfe.get(schluessel);
  if (ent && !ent.geaendert) ent = null;
  if (!ent) {
    ent = neuerEntwurf(z, kontext);
    allesVorbereiten(z, ent);
  }
  entwuerfe.set(schluessel, ent);
  editorAnmelden({
    art: "feedback",
    schluessel,
    istGeaendert: () => !!ent.geaendert,
    inhalt: () => ent,
    speichern: async () => true, // „Entwurf behalten“: bleibt bis zur Sperre im Arbeitsspeicher
    verwerfen: () => entwuerfe.delete(schluessel),
    texte: { frage: "Der Feedbackbogen ist noch nicht als PDF erstellt.", speichern: "Entwurf behalten", verwerfen: "Verwerfen" },
  });
  const geaendertMarkieren = () => (ent.geaendert = true);

  const titelName = kontext.person ? m.anzeigeName(kontext.person) : kontext.kurs.name;
  document.title = `Feedback ${titelName} · Grade Garden`;
  anhaengen(
    ziel,
    h(
      "div",
      { class: "aktionen" },
      kontext.person
        ? textlink("Zur Schülerseite", () => (location.hash = `#/schueler/${kontext.person.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })
        : textlink("Zur Kursübersicht", () => (location.hash = `#/beobachtungen/${kontext.kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })
    ),
    ueberschrift(kontext.person ? "Feedbackbogen" : "Feedbackbögen für alle", titelName)
  );
  const bereich = h("div", { class: "fb-bereich" });
  ziel.append(bereich);

  function neuBerechnen() {
    allesVorbereiten(tresor.daten(), ent);
    geaendertMarkieren();
    zeichne();
  }

  function einstellungenKarte() {
    const zd = tresor.daten();
    const kurseDerPerson = kontext.person ? m.kurseSortiert(m.kurseVon(zd, kontext.person.id, ent.sjId)) : [];
    return h(
      "section",
      { class: "karte fb-einstellungen" },
      ueberschrift(kontext.person ? "Schritt 1" : "Für alle gleich", "Einstellungen", "h2"),
      h("span", { class: "feld-name" }, "Zeitraum"),
      chipAuswahl(bo.ZEITRAEUME.filter(([w]) => kontext.person || w !== "alles").map(([w, t]) => [w, w === "alles" ? "Alles" : `Dieses ${t}`.replace("Dieses Schuljahr", "Schuljahr")]), ent.zeitraum, (w) => ((ent.zeitraum = w), neuBerechnen()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
      kontext.person
        ? [h("span", { class: "feld-name" }, "Kurs"), chipAuswahl([["", "Alle meine Kurse dieser Person"], ...kurseDerPerson.map((k) => [k.id, k.name])], ent.kurs, (w) => ((ent.kurs = w), neuBerechnen()), { beschriftung: "Kurs", klasse: "chips-klein" })]
        : null,
      h("span", { class: "feld-name" }, "Empfänger"),
      chipAuswahl([["schueler", "Schülerin/Schüler (Du-Form)"], ["eltern", "Eltern"]], ent.empfaenger, (w) => ((ent.empfaenger = w), geaendertMarkieren(), zeichne()), { beschriftung: "Empfänger", klasse: "chips-klein" }),
      h("span", { class: "feld-name" }, "Layout"),
      chipAuswahl([["standard", "Stärken / Entwicklungsbereiche"], ["drei", "Drei Bereiche"]], ent.layout || "standard", (w) => ((ent.layout = w), geaendertMarkieren(), zeichne()), { beschriftung: "Layout", klasse: "chips-klein" }),
      (ent.layout || "standard") === "drei" ? h("p", { class: "klein leise" }, "„Das klappt schon gut · Das klappt noch nicht · So kannst du dich verbessern“ – mit deiner Auswahl von der Schülerseite (gleicher Kurs und Zeitraum), sonst mit den Vorschlägen. Keine Zahlen im PDF.") : null,
      h("span", { class: "feld-name" }, "Vorauswahl: Kurzbeobachtungen, die mindestens so oft vorkamen"),
      chipAuswahl([[1, "1-mal"], [2, "2-mal"], [3, "3-mal"]], ent.schwelle, (w) => ((ent.schwelle = w), neuBerechnen()), { beschriftung: "Schwelle", klasse: "chips-klein" }),
      h("p", { class: "klein leise" }, `Zeitraum: ${bo.zeitraumText(m.schuljahr(zd, ent.sjId), heuteIso(), ent.zeitraum)}. Ändern berechnet die Vorauswahl neu; ergänzte Einträge und Texte bleiben.`)
    );
  }

  function zeichne() {
    const zd = tresor.daten();
    const personen = personenDesBogens(zd, ent);
    if (kontext.kurs && ent.schritt === "einstellungen") {
      const mit = personen.filter((p) => ent.personen[p.id] && ent.personen[p.id].hatBeobachtungen).length;
      ersetze(
        bereich,
        einstellungenKarte(),
        h(
          "section",
          { class: "karte" },
          h("p", {}, `${personen.length} Personen im Kurs · ${mit} mit Beobachtungen im Zeitraum.`),
          personen.length - mit ? h("p", { class: "klein leise" }, "Personen ohne Beobachtungen werden in der Durchsicht markiert. Du entscheidest, ob sie eine Seite bekommen.") : null,
          h("div", { class: "aktionen" }, knopfHaupt("Weiter zur Durchsicht", () => ((ent.schritt = "durchsicht"), (ent.index = 0), geaendertMarkieren(), zeichne()), { symbolName: "pfeil" }))
        )
      );
      return;
    }
    if (!personen.length) return ersetze(bereich, h("section", { class: "karte" }, h("p", {}, "Niemand im Kurs.")));
    ent.index = Math.max(0, Math.min(ent.index, personen.length - 1));
    const p = personen[ent.index];
    if (!ent.personen[p.id]) ent.personen[p.id] = vorbereiten(zd, ent, p.id);
    const fb = ent.personen[p.id];
    const seitenAnzahl = personen.filter((x) => ent.personen[x.id] && ent.personen[x.id].drucken).length;

    ersetze(
      bereich,
      kontext.person ? einstellungenKarte() : null,
      kontext.kurs
        ? h(
            "section",
            { class: "karte fb-durchsicht" },
            h(
              "div",
              { class: "fb-blaettern" },
              h("button", { type: "button", class: "symbolknopf", "aria-label": "Vorherige Person", disabled: ent.index === 0, onclick: () => ((ent.index -= 1), zeichne()) }, symbol("links")),
              h("div", { class: "fb-blaettern-name" }, h("strong", {}, m.anzeigeName(p)), h("span", { class: "klein leise" }, ` ${ent.index + 1} von ${personen.length}`), fb.hatBeobachtungen ? null : h("span", { class: "ohne-platz-marke" }, "keine Beobachtungen im Zeitraum")),
              h("button", { type: "button", class: "symbolknopf", "aria-label": "Nächste Person", disabled: ent.index >= personen.length - 1, onclick: () => ((ent.index += 1), zeichne()) }, symbol("rechts"))
            ),
            schalter("Seite für diese Person erstellen", fb.drucken, (an) => ((fb.drucken = an), (fb.druckenGesetzt = true), geaendertMarkieren(), zeichne())),
            h("div", { class: "aktionen" }, textlink("Einstellungen ändern", () => ((ent.schritt = "einstellungen"), zeichne()), { pfeil: false, klasse: "textlink-leise" }))
          )
        : null,
      h(
        "div",
        { class: "fb-raster" },
        auswahlKarte(zd, p, fb),
        h("section", { class: "karte fb-vorschau-karte" }, ueberschrift("Vorschau", "So sieht die Seite aus", "h2"), h("div", { class: "fb-vorschau" }, feedbackSeite(zd, ent, p, fb, { vorschau: true })))
      ),
      h(
        "div",
        { class: "aktionen fb-export" },
        knopfHaupt(kontext.kurs ? `PDF erstellen (${seitenAnzahl} ${seitenAnzahl === 1 ? "Seite" : "Seiten"})` : "PDF erstellen", () => exportieren(personen.filter((x) => (kontext.person ? true : ent.personen[x.id] && ent.personen[x.id].drucken))), { symbolName: "datei" })
      )
    );
  }

  /** Auswahl einer Person: Vorauswahl an-/abwählen, ergänzen, Freitext, Mitarbeit. */
  function auswahlKarte(zd, p, fb) {
    const zeile = (eintragId, anzahl, gewaehlt, setzen, { ergaenzt = false } = {}) => {
      const e = bo.eintrag(zd, eintragId);
      const c = h("input", { type: "checkbox", checked: gewaehlt, onchange: (ev) => (setzen(ev.target.checked), geaendertMarkieren(), zeichne()) });
      return h(
        "label",
        { class: "haken-zeile fb-zeile" },
        c,
        h("span", { class: "haken-kasten" }, symbol("haken")),
        h("span", { class: "fb-zeile-text" }, e ? e.text : bo.eintragText(zd, eintragId)),
        h("span", { class: "fb-anzahl leise" }, ergaenzt ? "ergänzt" : `${anzahl}×`)
      );
    };
    const gruppe = (art) => {
      const liste = fb.auswahl[art];
      const ergaenzt = fb.ergaenzt.filter((id) => bo.eintrag(zd, id) && bo.eintrag(zd, id).art === art);
      return h(
        "div",
        { class: "fb-gruppe" },
        h("p", { class: "bo-gruppe-titel" }, artZeichen(art), ` ${UEBERSCHRIFTEN[ent.empfaenger][art]}`),
        liste.length || ergaenzt.length
          ? [
              ...liste.map((x) => zeile(x.eintrag, x.anzahl, x.gewaehlt, (an) => (x.gewaehlt = an))),
              ...ergaenzt.map((id) => zeile(id, 0, true, (an) => !an && (fb.ergaenzt = fb.ergaenzt.filter((y) => y !== id)), { ergaenzt: true })),
            ]
          : h("p", { class: "klein leise" }, "Im Zeitraum keine.")
      );
    };
    const text = (wert, setzen, platzhalter) => {
      const t = h("textarea", { rows: "3", maxlength: "800", placeholder: platzhalter });
      t.value = wert || "";
      t.addEventListener("input", () => (setzen(t.value), geaendertMarkieren(), aktualisiereVorschau()));
      return t;
    };
    return h(
      "section",
      { class: "karte fb-auswahl" },
      ueberschrift(kontext.person ? "Schritt 2" : m.anzeigeName(p), "Inhalt auswählen", "h2"),
      h("p", { class: "klein leise" }, `Vorausgewählt ist, was mindestens ${ent.schwelle}-mal vorkam. Du entscheidest. Die Häufigkeiten erscheinen nicht im PDF.`),
      gruppe("staerke"),
      gruppe("entwicklung"),
      h("div", { class: "aktionen" }, textlink("Weitere Kurzbeobachtung ergänzen", () => ergaenzen(zd, fb), { symbolName: "hinzufuegen", pfeil: false })),
      fb.regelArt
        ? h(
            "div",
            { class: "fb-gruppe fb-regel" },
            h("p", { class: "bo-gruppe-titel" }, "Regelverhalten – Vorschlag"),
            h("p", { class: "klein leise" }, `Vorgeschlagen wegen: ${fb.regelAusloeser}`),
            schalter("In den Bogen übernehmen", fb.regelAn, (an) => ((fb.regelAn = an), geaendertMarkieren(), aktualisiereVorschau())),
            text(fb.regelSatz, (v) => (fb.regelSatz = v), "Satz zum Regelverhalten")
          )
        : null,
      h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Persönliche Anmerkung (optional)"), text(fb.anmerkung, (v) => (fb.anmerkung = v), "Wird nur gedruckt, wenn ausgefüllt.")),
      h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Vereinbarungen / nächste Schritte (optional)"), text(fb.vereinbarungen, (v) => (fb.vereinbarungen = v), "Wird nur gedruckt, wenn ausgefüllt.")),
      schalter("Mitarbeit einfügen", fb.mitarbeit, (an) => ((fb.mitarbeit = an), geaendertMarkieren(), zeichne()), { hilfe: "Anzahl je Smiley im Zeitraum" })
    );
  }

  function aktualisiereVorschau() {
    const zd = tresor.daten();
    const personen = personenDesBogens(zd, ent);
    const p = personen[ent.index];
    const vorschau = bereich.querySelector(".fb-vorschau");
    if (p && vorschau) ersetze(vorschau, feedbackSeite(zd, ent, p, ent.personen[p.id], { vorschau: true }));
  }

  function ergaenzen(zd, fb) {
    const popup = oeffnePopup({ kicker: "Aus deiner Bibliothek", titel: "Ergänzen", breit: true });
    const schon = new Set([...fb.auswahl.staerke, ...fb.auswahl.entwicklung].map((x) => x.eintrag).concat(fb.ergaenzt));
    const inhalt = h("div", {});
    const zeichneListe = () =>
      ersetze(
        inhalt,
        bo.kategorien(zd).map((k) => {
          const eintraege = ["staerke", "entwicklung"].flatMap((art) => bo.eintraegeVon(zd, k.id, art)).filter((e) => !schon.has(e.id) || fb.ergaenzt.includes(e.id));
          return eintraege.length
            ? h(
                "div",
                {},
                h("p", { class: "bo-gruppe-titel" }, k.name),
                h(
                  "div",
                  { class: "chips bo-chips" },
                  eintraege.map((e) =>
                    beobachtungsChip(e, {
                      gedrueckt: fb.ergaenzt.includes(e.id),
                      onclick: () => {
                        fb.ergaenzt = fb.ergaenzt.includes(e.id) ? fb.ergaenzt.filter((x) => x !== e.id) : [...fb.ergaenzt, e.id];
                        geaendertMarkieren();
                        zeichneListe();
                      },
                    })
                  )
                )
              )
            : null;
        })
      );
    zeichneListe();
    popup.koerper.append(h("p", { class: "klein leise" }, "Antippen fügt hinzu, erneutes Tippen nimmt wieder heraus. Gespeichert wird hier nichts."), inhalt);
    popup.fuss.append(knopfHaupt("Fertig", () => (popup.schliessen(), zeichne())));
  }

  // ---------- PDF ----------
  function exportieren(personen) {
    if (!personen.length) return meldung("Keine Seite ausgewählt.");
    const zd = tresor.daten();
    const seiten = personen.map((p) => feedbackSeite(zd, ent, p, ent.personen[p.id] || vorbereiten(zd, ent, p.id)));
    const zuLang = passendMachen(seiten).map((i) => m.anzeigeName(personen[i]));
    const popup = oeffnePopup({ kicker: "Export", titel: personen.length === 1 ? "Feedbackbogen als PDF" : `${personen.length} Feedbackbögen als PDF` });
    anhaengen(
      popup.koerper,
      hinweis(PDF_HINWEIS, { art: "hinweis-warm" }),
      zuLang.length ? hinweis(`Passt auch mit 8 pt Schrift nicht auf eine Seite: ${zuLang.join(", ")}. Der Rest läuft auf eine zweite Seite. Kürze ggf. die Auswahl oder die Texte.`, { art: "hinweis-butter" }) : null,
      h("p", { class: "klein leise" }, "Im nächsten Schritt öffnet sich das Drucken-Fenster. Mac: unten links „PDF“ → „Als PDF sichern“. iPad: im Drucken-Fenster oben auf das Teilen-Symbol tippen → „In Dateien sichern“.")
    );
    anhaengen(
      popup.fuss,
      knopfHaupt("PDF erstellen", () => {
        popup.schliessen();
        drucken(seiten);
        ent.geaendert = false;
      }, { symbolName: "datei" }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  zeichne();
}

/** Eine Seite des Feedbackbogens (für Vorschau und PDF). Ohne Häufigkeiten. */
function feedbackSeite(z, ent, p, fb, { vorschau = false } = {}) {
  const sj = m.schuljahr(z, ent.sjId);
  const e = bo.einstellungen(z);
  const kurse = (kurseFuer(z, ent, p.id) || [...new Set(bo.filtern(z, { person: p.id }).map((b) => b.kurs))]).map((id) => m.kurs(z, id)).filter(Boolean);
  const gewaehlt = (art) => [...fb.auswahl[art].filter((x) => x.gewaehlt).map((x) => x.eintrag), ...fb.ergaenzt.filter((id) => bo.eintrag(z, id) && bo.eintrag(z, id).art === art)];
  const ue = UEBERSCHRIFTEN[ent.empfaenger] || UEBERSCHRIFTEN.eltern;
  const [von, bis] = grenzen(z, ent);
  const abschnitt = (art) => {
    const ids = gewaehlt(art);
    return ids.length
      ? h("section", { class: `fb-abschnitt fb-${art}` }, h("h3", {}, h("span", { class: "fb-zeichen" }, bo.ARTEN[art].zeichen), ` ${ue[art]}`), h("ul", {}, ids.map((id) => h("li", {}, bo.eintragText(z, id)))))
      : null;
  };
  const frei = (titel, text) => (text && text.trim() ? h("section", { class: "fb-abschnitt fb-frei" }, h("h3", {}, titel), h("p", {}, text.trim())) : null);
  const mitarbeit = fb.mitarbeit
    ? h(
        "section",
        { class: "fb-abschnitt fb-mitarbeit" },
        h("h3", {}, "Mitarbeit im Unterricht"),
        h(
          "ul",
          {},
          kurse.map((k) => {
            const s = bw.summen(z, k.id, von || "0000-01-01", bis || "9999-12-31").fuer(p.id);
            const zaehlung = leistungZaehlung(s.leistung);
            return h("li", {}, h("span", { class: "fb-kurs" }, `${k.name}: `), zaehlung || h("span", {}, "keine Bewertungen"));
          })
        )
      )
    : null;
  const unterschrift =
    e.unterschrift === "aus"
      ? null
      : h(
          "div",
          { class: "fb-unterschriften" },
          h("div", { class: "fb-unterschrift" }, h("span", {}, "Datum, Unterschrift Lehrkraft")),
          e.unterschrift === "beide" ? h("div", { class: "fb-unterschrift" }, h("span", {}, "Datum, Unterschrift Erziehungsberechtigte")) : null
        );
  const leer = (ent.layout || "standard") !== "drei" && !gewaehlt("staerke").length && !gewaehlt("entwicklung").length && !(fb.anmerkung || "").trim() && !(fb.vereinbarungen || "").trim() && !fb.mitarbeit && !(fb.regelAn && (fb.regelSatz || "").trim());
  return h(
    "article",
    { class: "fb-seite" + (vorschau ? " fb-seite-vorschau" : "") },
    h(
      "header",
      { class: "fb-kopf" },
      h("div", { class: "fb-titel" }, h("span", { class: "fb-kicker" }, ent.empfaenger === "eltern" ? `Rückmeldung zu ${m.anzeigeName(p)}` : `Für ${p.vorname || m.anzeigeName(p)}`), h("span", { class: "fb-haupttitel" }, "Feedback")),
      h(
        "dl",
        { class: "fb-angaben" },
        h("dt", {}, "Name"),
        h("dd", {}, m.anzeigeName(p)),
        h("dt", {}, kurse.length === 1 ? "Kurs" : "Kurse"),
        h("dd", {}, kurse.map((k) => k.name).join(", ") || "–"),
        h("dt", {}, "Zeitraum"),
        h("dd", {}, bo.zeitraumText(sj, heuteIso(), ent.zeitraum).replace("alle Beobachtungen", "gesamter Zeitraum")),
        h("dt", {}, "Datum"),
        h("dd", {}, datumKurz(jetzt())),
        e.lehrkraftName ? [h("dt", {}, "Lehrkraft"), h("dd", {}, e.lehrkraftName)] : null
      )
    ),
    (ent.layout || "standard") === "drei" ? dreiBereiche(z, ent, p, von, bis, sj) : [abschnitt("staerke"), abschnitt("entwicklung")],
    // Regelverhalten: nur der Satz – keine Zählungen, Gewichte, Daten oder Anlässe
    // („Drei Bereiche“ enthält den TPU-Satz schon unter „Das klappt noch nicht“ – nicht doppelt)
    (ent.layout || "standard") !== "drei" && fb.regelAn && (fb.regelSatz || "").trim() ? frei("Regeln im Unterricht", fb.regelSatz) : null,
    mitarbeit,
    frei("Persönliche Anmerkung", fb.anmerkung),
    // Nachtrag 13.12.: vereinbarte Ziele (Schülerseite) unter „Vereinbarung“
    frei("Vereinbarungen / nächste Schritte", [vereinbarungText(z, p.id, kurse.map((k) => k.id), von, bis), fb.vereinbarungen || ""].filter((t) => t.trim()).join("\n")),
    leer && vorschau ? h("p", { class: "fb-leer" }, "Noch nichts ausgewählt.") : null,
    unterschrift
  );
}

/**
 * Layout „Drei Bereiche“ (Nachtrag 09.12.): die gewählten Rückmeldesätze – ohne Auslöser, ohne Zahlen.
 * Auswahl von der Schülerseite, wenn Kurs und Zeitraum (Quartal/Halbjahr) passen; sonst die Vorschläge.
 */
function dreiBereiche(z, ent, p, von, bis, sj) {
  const kurse = kurseFuer(z, ent, p.id) || m.kurseVon(z, p.id, ent.sjId).map((k) => k.id);
  const heute = heuteIso();
  const zeitraum = ent.zeitraum === "quartal" ? n.zeitraumAm(sj, heute) : ent.zeitraum === "halbjahr" ? n.zeitraumAm(sj, heute, { halbjahr: true }) : "feedback";
  const a = rm.anzeige(z, { person: p.id, kursId: kurse.length === 1 ? kurse[0] : null, zeitraum, kurse, von: von || sj.beginn, bis: bis || sj.ende });
  const g = rm.gewaehlt(a);
  const teil = (bereich, titel, zeichen) =>
    g[bereich].length ? h("section", { class: `fb-abschnitt fb-drei fb-${bereich}` }, h("h3", {}, h("span", { class: "fb-zeichen" }, zeichen), ` ${titel}`), h("ul", {}, g[bereich].map((t) => h("li", {}, t)))) : null;
  return [teil("gut", "Das klappt schon gut", "+"), teil("noch", "Das klappt noch nicht", "−"), teil("tipp", "So kannst du dich verbessern", "→")];
}

/**
 * Schrift einer Seite einheitlich verkleinern, bis sie auf DIN A4 passt (höchstens bis 8 pt).
 * Gibt die Indizes der Seiten zurück, die auch mit 8 pt nicht passen.
 */
function passendMachen(seiten) {
  const messen = h("div", { class: "fb-messen", "aria-hidden": "true" });
  document.body.append(messen);
  const zuLang = [];
  seiten.forEach((s, i) => {
    messen.replaceChildren(s);
    const hoehe = messen.clientHeight; // Seitenhöhe A4 abzüglich Rand (per CSS)
    let pt = 11;
    s.style.fontSize = `${pt}pt`;
    while (s.scrollHeight > hoehe && pt > 8) {
      pt -= 0.5;
      s.style.fontSize = `${pt}pt`;
    }
    if (s.scrollHeight > hoehe) zuLang.push(i);
  });
  messen.remove();
  return zuLang;
}

/** Druckansicht DIN A4 hoch, eine Seite pro Person. */
function drucken(seiten) {
  document.getElementById("druckbereich")?.remove();
  const bereich = h("div", { id: "druckbereich", class: "fb-druck" }, seiten);
  document.body.append(bereich);
  const hoch = h("link", { rel: "stylesheet", href: "css/druck-hoch.css", id: "druck-hoch" });
  document.getElementById("druck-hoch")?.remove();
  document.head.append(hoch);
  document.documentElement.classList.add("druck-aktiv");
  const aufraeumen = () => {
    document.documentElement.classList.remove("druck-aktiv");
    bereich.remove();
    hoch.remove();
    window.removeEventListener("afterprint", aufraeumen);
  };
  window.addEventListener("afterprint", aufraeumen);
  let gedruckt = false;
  const los = () => {
    if (gedruckt) return;
    gedruckt = true;
    setTimeout(() => window.print(), 60);
  };
  hoch.addEventListener("load", los);
  setTimeout(los, 600); // falls das Laden schon erledigt war
}
