// Bereich „Beobachtungen“:
//   #/beobachtungen               Einstieg mit Karten pro Kurs
//   #/beobachtungen/<Kurs>         Kursübersicht (Personen × Kategorien)
//   #/beobachtungen/bibliothek     Bibliothek der Kurzbeobachtungen bearbeiten
// Alle Zählungen kommen aus der zentralen Auswertung (speicher/beobachtungen.js).
// Beobachtungen sind keine Leistung und erscheinen nie in Listen, Sitzplänen oder der Notentabelle.
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, chipAuswahl } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as bo from "../speicher/beobachtungen.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { ohneSchuljahr } from "./kurse.js";
import { artZeichen } from "../funktionen/beobachten.js";

const heuteIso = () => m.isoDatum(jetzt());
const wahl = { kurs: "quartal" };
tresor.beiSperre(() => (wahl.kurs = "quartal"));

export function zeigeBeobachtungen(ziel, { param, neuZeichnen, eingebettet = false }) {
  if (param === "bibliothek") return bibliothekSeite(ziel, neuZeichnen);
  if (param) return kursUebersicht(ziel, param, { eingebettet });
  return einstieg(ziel);
}

// =====================================================================
// Einstieg: Karten pro Kurs
// =====================================================================
function einstieg(ziel) {
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Beobachtungen");
  const z = tresor.daten();
  const [von, bis] = bo.zeitraum(sj, heuteIso(), "quartal");
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  anhaengen(
    ziel,
    ueberschrift(`Schuljahr ${sj.name}`, "Beobachtungen"),
    h(
      "p",
      { class: "leise" },
      "Beobachtungen zu Arbeits- und Sozialverhalten für Gespräche und Feedbackbögen. Sie sind keine Leistung und fließen nie in Noten ein. Erfasst wird in der Schnellbewertung über „Beobachtung ＋“."
    ),
    kurse.length
      ? h(
          "div",
          { class: "kurs-raster" },
          kurse.map((k) => {
            const anzahl = bo.filtern(z, { kurse: [k.id], von, bis }).length;
            const ohne = bo.ohneBeobachtung(z, k.id, von, bis).length;
            return h(
              "a",
              { class: `kurs-karte kf-${k.farbe}`, href: `#/beobachtungen/${k.id}` },
              h("span", { class: "kurs-karte-name" }, k.name),
              h("span", { class: "kurs-karte-art" }, `Dieses Quartal: ${anzahl === 1 ? "1 Beobachtung" : `${anzahl} Beobachtungen`}`),
              h(
                "span",
                { class: "kurs-karte-fuss" },
                ohne ? h("span", { class: "ohne-platz-marke" }, ohne === 1 ? "1 Person ohne Beobachtung" : `${ohne} Personen ohne Beobachtung`) : h("span", {}, m.mitgliederVon(z, k.id).length ? "alle mit Beobachtung" : "noch niemand im Kurs")
              )
            );
          })
        )
      : h("section", { class: "karte" }, h("p", {}, "In diesem Schuljahr gibt es noch keine Kurse.")),
    h("div", { class: "aktionen" }, textlink("Bibliothek der Kurzbeobachtungen", () => (location.hash = "#/beobachtungen/bibliothek")), textlink("Einstellungen", () => (location.hash = "#/einstellungen"), { klasse: "textlink-leise" }))
  );
}

// =====================================================================
// Kursübersicht: Personen × Kategorien
// =====================================================================
function kursUebersicht(ziel, kursId, { eingebettet = false } = {}) {
  const z = tresor.daten();
  const kurs = m.kurs(z, kursId);
  if (!kurs) return anhaengen(ziel, ueberschrift("Beobachtungen", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Kurs gibt es nicht mehr.")));
  const sj = m.schuljahr(z, kurs.schuljahr);
  document.title = `Beobachtungen ${kurs.name} · Grade Garden`;
  const bereich = h("div", {});
  anhaengen(
    ziel,
    eingebettet
      ? null
      : h("div", { class: "aktionen" }, textlink(`Zum Kurs ${kurs.name}`, () => (location.hash = `#/kurse/${kurs.id}/beobachtungen`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    eingebettet ? null : ueberschrift(kurs.name, "Beobachtungen"),
    h(
      "div",
      { class: "aktionen" },
      chipAuswahl(bo.ZEITRAEUME.filter(([w]) => w !== "alles").map(([w, t]) => [w, `Dieses ${t}`.replace("Dieses Schuljahr", "Ganzes Schuljahr")]), wahl.kurs, (w) => ((wahl.kurs = w), zeichne()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
      knopfHaupt("Feedbackbögen für alle", () => (location.hash = `#/feedback/kurs/${kurs.id}`), { symbolName: "datei" })
    ),
    bereich
  );

  function zeichne() {
    const zd = tresor.daten();
    const [von, bis] = bo.zeitraum(sj, heuteIso(), wahl.kurs);
    const liste = bo.filtern(zd, { kurse: [kurs.id], von, bis });
    const ids = new Set(m.mitgliederVon(zd, kurs.id).map((p) => p.id));
    for (const b of liste) ids.add(b.person);
    const personen = m.personenSortiert([...ids].map((id) => m.person(zd, id)).filter(Boolean));
    const proPerson = new Map(personen.map((p) => [p.id, bo.zaehlen(zd, liste.filter((b) => b.person === p.id))]));
    // Sichtbare Kategorien + ausgeblendete, zu denen es im Zeitraum Beobachtungen gibt
    const mitDaten = new Set([...proPerson.values()].flatMap((x) => [...x.kategorien.keys()]));
    const kats = bo.kategorien(zd, { alle: true }).filter((k) => !k.ausgeblendet || mitDaten.has(k.id));
    const ohne = personen.filter((p) => ids.has(p.id) && !proPerson.get(p.id).gesamt && m.mitgliederVon(zd, kurs.id).some((x) => x.id === p.id));

    ersetze(
      bereich,
      h("p", { class: "klein leise" }, `${m.datumDeutsch(von)} – ${m.datumDeutsch(bis)} · ${liste.length === 1 ? "1 Beobachtung" : `${liste.length} Beobachtungen`}`),
      ohne.length
        ? hinweis(`${ohne.length === 1 ? "1 Person hat" : `${ohne.length} Personen haben`} in diesem Zeitraum noch keine Beobachtung: ${ohne.map((p) => m.anzeigeName(p)).join(", ")}.`, { art: "hinweis-butter" })
        : personen.length
          ? h("p", { class: "klein leise" }, "Alle haben in diesem Zeitraum mindestens eine Beobachtung.")
          : null,
      personen.length
        ? h(
            "div",
            { class: "vl-rahmen" },
            h(
              "table",
              { class: "vl-tabelle bo-tabelle" },
              h("thead", {}, h("tr", {}, h("th", { class: "vl-name" }, "Name"), kats.map((k) => h("th", { class: "bo-kopf" }, k.name)))),
              h(
                "tbody",
                {},
                personen.map((p) => {
                  const zaehlung = proPerson.get(p.id);
                  return h(
                    "tr",
                    {},
                    h("th", { class: "vl-name" }, h("a", { href: `#/schueler/${p.id}` }, m.listenName(p)), zaehlung.gesamt ? null : h("small", { class: "leise bo-keine" }, "noch keine Beobachtungen")),
                    kats.map((k) => {
                      const c = zaehlung.kategorien.get(k.id);
                      return h(
                        "td",
                        {},
                        c
                          ? h(
                              "button",
                              { type: "button", class: "vl-zelle bo-zelle", "aria-label": `${m.anzeigeName(p)}, ${k.name}: ${c.staerke} Stärken, ${c.entwicklung} Entwicklungsbereiche`, onclick: () => zellenPopup(zd, p, k, liste.filter((b) => b.person === p.id && bo.eintrag(zd, b.eintrag)?.kategorie === k.id)) },
                              zaehlText(c)
                            )
                          : h("span", { class: "bo-leer" }, "–")
                      );
                    })
                  );
                })
              )
            )
          )
        : h("section", { class: "karte" }, h("p", {}, "Noch niemand in diesem Kurs."))
    );
  }
  zeichne();
}

/** „＋ 2 · △ 1“ (nur vorkommende Teile). */
export function zaehlText(c) {
  const teile = [];
  if (c.staerke) teile.push(h("span", { class: "bo-zahl" }, artZeichen("staerke"), ` ${c.staerke}`));
  if (c.entwicklung) teile.push(h("span", { class: "bo-zahl" }, artZeichen("entwicklung"), ` ${c.entwicklung}`));
  return teile.flatMap((t, i) => (i ? [h("span", { class: "leise" }, " · "), t] : [t]));
}

function zellenPopup(z, p, kategorie, liste) {
  const popup = oeffnePopup({ kicker: kategorie.name, titel: m.anzeigeName(p) });
  popup.koerper.append(beobachtungsListe(z, [...liste].reverse()));
  popup.fuss.append(textlink("Zur Schülerseite", () => (popup.schliessen(), (location.hash = `#/schueler/${p.id}`))));
}

/** Einfache Liste von Beobachtungen (Datum, Kurzbeobachtung, Zusatz, Kurs). */
export function beobachtungsListe(z, liste, { mitKurs = false, aktionen = null } = {}) {
  return h(
    "ul",
    { class: "liste bo-liste" },
    liste.map((b) => {
      const e = bo.eintrag(z, b.eintrag);
      const k = m.kurs(z, b.kurs);
      return h(
        "li",
        {},
        h(
          "span",
          { class: "bo-liste-text" },
          e ? artZeichen(e.art) : null,
          h("span", {}, bo.eintragText(z, b.eintrag), b.zusatz ? h("span", { class: "leise" }, ` – ${b.zusatz}`) : null, e && e.ausgeblendet ? h("small", { class: "leise" }, " (ausgeblendet)") : null)
        ),
        h("span", { class: "wert klein" }, m.tagMonat(b.datum) + (mitKurs && k ? ` · ${k.name}` : "")),
        aktionen ? aktionen(b) : null
      );
    })
  );
}

// =====================================================================
// Bibliothek bearbeiten
// =====================================================================
function textPopup({ kicker, titel, wert = "", hinweisText = "", knopf = "Speichern" }, beiOk) {
  const popup = oeffnePopup({ kicker, titel });
  const feldEl = h("input", { type: "text", maxlength: "90", value: wert, "aria-label": titel });
  feldEl.value = wert;
  const status = h("p", { class: "klein leise", role: "status" });
  const ok = async () => {
    const text = feldEl.value.trim();
    if (!text) return (status.textContent = "Bitte einen Text eingeben.");
    if (await beiOk(text)) popup.schliessen();
  };
  feldEl.addEventListener("keydown", (e) => e.key === "Enter" && ok());
  anhaengen(popup.koerper, feldEl, hinweisText ? h("p", { class: "klein leise" }, hinweisText) : null, status);
  anhaengen(popup.fuss, knopfHaupt(knopf, ok), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  setTimeout(() => feldEl.focus(), 50);
}

async function bibAendern(fn, text) {
  try {
    const ok = await tresor.aendern((d) => void fn(d));
    if (ok && text) meldung(text);
    return true;
  } catch (fehler) {
    if (fehler && fehler.message === "VERWENDET") meldung("Wird schon verwendet – nur ausblenden ist möglich.", { fehler: true });
    else {
      protokolliere("Bibliothek ändern", fehler);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    return false;
  }
}

function loeschenBestaetigen({ titel, text, sicherungsGrund }, ausfuehren) {
  const popup = oeffnePopup({ kicker: "Löschen", titel });
  popup.koerper.append(h("p", {}, text), h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."));
  const k = knopfHaupt("Löschen", async () => {
    k.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen(sicherungsGrund);
    } catch (f) {
      protokolliere("Sicherungspunkt", f);
    }
    popup.schliessen();
    ausfuehren();
  }, { symbolName: "loeschen" });
  k.classList.add("knopf-warnung");
  anhaengen(popup.fuss, k, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

function bibliothekSeite(ziel, neuZeichnen) {
  const z = tresor.daten();
  document.title = "Bibliothek · Grade Garden";
  const neu = () => neuZeichnenAnOrtSicher(neuZeichnen);
  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink("Beobachtungen", () => (location.hash = "#/beobachtungen"), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }), textlink("Einstellungen", () => (location.hash = "#/einstellungen"), { pfeil: false, klasse: "textlink-leise" })),
    ueberschrift("Beobachtungen", "Bibliothek"),
    h("p", { class: "leise" }, "Deine Kurzbeobachtungen für alle Kurse und Schuljahre. ＋ = Stärke, △ = Entwicklungsbereich. Umbenennen wirkt auch auf frühere Beobachtungen. Verwendete Einträge lassen sich nur ausblenden – frühere Beobachtungen bleiben erhalten.")
  );
  const kats = bo.kategorien(z, { alle: true });
  for (const [i, k] of kats.entries()) ziel.append(kategorieKarte(z, k, i, kats, neu));
  anhaengen(
    ziel,
    h(
      "div",
      { class: "aktionen" },
      knopfHaupt("Kategorie", () => textPopup({ kicker: "Neue Kategorie", titel: "Name der Kategorie" }, (text) => bibAendern((d) => bo.kategorieAnlegen(d, text), "Kategorie angelegt").then((ok) => (ok && neu(), ok))), { symbolName: "hinzufuegen" })
    )
  );
}

function neuZeichnenAnOrtSicher(neuZeichnen) {
  const y = window.scrollY;
  neuZeichnen();
  window.scrollTo(0, y);
}

function kategorieKarte(z, k, index, alleKats, neu) {
  const verwendet = bo.verwendungenKategorie(z, k.id);
  const menue = (anker) =>
    aktionsMenue(anker, k.name, [
      {
        text: "Umbenennen",
        symbolName: "bearbeiten",
        aktion: () =>
          textPopup({ kicker: "Kategorie", titel: "Umbenennen", wert: k.name, hinweisText: verwendet ? `Wird auch bei ${verwendet} früheren Beobachtungen geändert.` : "" }, (text) => bibAendern((d) => bo.kategorieSetzen(d, k.id, { name: text }), "Umbenannt").then((ok) => (ok && neu(), ok))),
      },
      index > 0 ? { text: "Nach oben", symbolName: "zurueck", aktion: () => bibAendern((d) => bo.kategorieVerschieben(d, k.id, -1)).then(neu) } : null,
      index < alleKats.length - 1 ? { text: "Nach unten", symbolName: "unten", aktion: () => bibAendern((d) => bo.kategorieVerschieben(d, k.id, 1)).then(neu) } : null,
      { text: k.ausgeblendet ? "Wieder einblenden" : "Ausblenden", symbolName: "archiv", aktion: () => bibAendern((d) => bo.kategorieSetzen(d, k.id, { ausgeblendet: !k.ausgeblendet }), k.ausgeblendet ? "Eingeblendet" : "Ausgeblendet").then(neu) },
      verwendet || k.fest
        ? null
        : {
            text: "Löschen",
            symbolName: "loeschen",
            warnung: true,
            aktion: () =>
              loeschenBestaetigen({ titel: `„${k.name}“ löschen?`, text: "Die Kategorie und ihre (unbenutzten) Kurzbeobachtungen werden gelöscht.", sicherungsGrund: "Vor dem Löschen einer Kategorie" }, () => bibAendern((d) => bo.kategorieLoeschen(d, k.id), "Kategorie gelöscht").then(neu)),
          },
    ]);
  const gruppe = (art) => {
    const liste = bo.eintraegeVon(z, k.id, art, { alle: true });
    return h(
      "div",
      { class: "bo-bib-gruppe" },
      h("p", { class: "bo-gruppe-titel" }, artZeichen(art), ` ${bo.ARTEN[art].mehrzahl}`),
      liste.length
        ? h(
            "ul",
            { class: "liste bo-bib-liste" },
            liste.map((e, i) => {
              const n = bo.verwendungen(z, e.id);
              return h(
                "li",
                { class: e.ausgeblendet ? "ausgeblendet" : "" },
                h("span", {}, e.text, n ? h("small", { class: "leise" }, ` · ${n}× verwendet`) : null, e.ausgeblendet ? h("small", { class: "leise" }, " · ausgeblendet") : null),
                h("button", { type: "button", class: "symbolknopf", "aria-label": `Aktionen für ${e.text}`, onclick: (ev) => eintragMenue(ev.currentTarget, z, e, i, liste.length, n, neu) }, symbol("mehr"))
              );
            })
          )
        : h("p", { class: "klein leise" }, "Noch keine."),
      textlink(`${bo.ARTEN[art].name} hinzufügen`, () => textPopup({ kicker: `${k.name} · ${bo.ARTEN[art].name}`, titel: "Neue Kurzbeobachtung" }, (text) => bibAendern((d) => bo.eintragAnlegen(d, k.id, art, text), "Hinzugefügt").then((ok) => (ok && neu(), ok))), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" })
    );
  };
  return h(
    "section",
    { class: "karte bo-bib-karte" + (k.ausgeblendet ? " ausgeblendet" : "") },
    h(
      "div",
      { class: "karten-kopf" },
      ueberschrift(k.ausgeblendet ? "Ausgeblendet" : `Kategorie ${index + 1}`, k.name, "h2"),
      h("button", { type: "button", class: "symbolknopf", "aria-label": `Aktionen für Kategorie ${k.name}`, onclick: (ev) => menue(ev.currentTarget) }, symbol("mehr"))
    ),
    h("div", { class: "bo-bib-spalten" }, gruppe("staerke"), gruppe("entwicklung"))
  );
}

function eintragMenue(anker, z, e, index, anzahl, verwendet, neu) {
  aktionsMenue(anker, e.text, [
    {
      text: "Umbenennen",
      symbolName: "bearbeiten",
      aktion: () =>
        textPopup({ kicker: "Kurzbeobachtung", titel: "Umbenennen", wert: e.text, hinweisText: verwendet ? `Wird auch bei ${verwendet} früheren Beobachtungen geändert.` : "" }, (text) => bibAendern((d) => bo.eintragSetzen(d, e.id, { text }), "Umbenannt").then((ok) => (ok && neu(), ok))),
    },
    index > 0 ? { text: "Nach oben", symbolName: "zurueck", aktion: () => bibAendern((d) => bo.eintragVerschieben(d, e.id, -1)).then(neu) } : null,
    index < anzahl - 1 ? { text: "Nach unten", symbolName: "unten", aktion: () => bibAendern((d) => bo.eintragVerschieben(d, e.id, 1)).then(neu) } : null,
    bo.istFest(e.id) ? null : { text: "In andere Kategorie …", symbolName: "tauschen", aktion: () => kategorieWaehlen(z, e, neu) },
    { text: e.ausgeblendet ? "Wieder einblenden" : "Ausblenden", symbolName: "archiv", aktion: () => bibAendern((d) => bo.eintragSetzen(d, e.id, { ausgeblendet: !e.ausgeblendet }), e.ausgeblendet ? "Eingeblendet" : "Ausgeblendet – frühere Beobachtungen bleiben sichtbar").then(neu) },
    verwendet || bo.istFest(e.id)
      ? null
      : { text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => loeschenBestaetigen({ titel: `„${e.text}“ löschen?`, text: "Diese Kurzbeobachtung wurde noch nie verwendet und wird aus der Bibliothek gelöscht.", sicherungsGrund: "Vor dem Löschen einer Kurzbeobachtung" }, () => bibAendern((d) => bo.eintragLoeschen(d, e.id), "Gelöscht").then(neu)) },
  ]);
}

function kategorieWaehlen(z, e, neu) {
  const popup = oeffnePopup({ kicker: e.text, titel: "In welche Kategorie?" });
  popup.koerper.append(
    h(
      "div",
      { class: "chips" },
      bo.kategorien(z, { alle: true }).map((k) =>
        h("button", { type: "button", class: "chip", "aria-pressed": String(k.id === e.kategorie), onclick: () => (popup.schliessen(), k.id !== e.kategorie && bibAendern((d) => bo.eintragInKategorie(d, e.id, k.id), `Verschoben nach „${k.name}“`).then(neu)) }, k.name)
      )
    )
  );
}
