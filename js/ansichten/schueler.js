// Schülerverwaltung: Übersicht (#/schueler) und Schülerseite (#/schueler/<id>).
// Jede Person gibt es nur einmal. Sensible Angaben und Kontakte sind zugeklappt und erscheinen nie in Listen.
import * as qu from "../funktionen/quartale.js";
import { h, ersetze, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, schalter, chipAuswahl, verzoegert, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung, aktionsMenue } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { angezeigtesSchuljahr, nurLesen } from "./schuljahrwahl.js";
import { ohneSchuljahr, hinweisPunkt, kursChip } from "./kurse.js";
import { schuelerAnlegenPopup } from "../funktionen/schuelerimport.js";
import { personLoeschenPopup } from "../funktionen/loeschen.js";
import { sitzplanFuer, platzVon } from "../speicher/sitzplan.js";
import { mitarbeitUebersicht } from "./verlauf.js";
import * as noten from "../speicher/noten.js";
import { detailPopup } from "./noten.js";
import { jetzt } from "../kern/zeit.js";
import { leistungZeichen, leistungZaehlung } from "../funktionen/leistungsanzeige.js";
import * as bw from "../speicher/bewertung.js";
import { oeffnePopup } from "../kern/popup.js";
import { beobachtungenInhalt } from "./beobachtungenperson.js";
import { regelverhaltenKarte } from "./tpuansicht.js";
import { gespraechBereich, kursVorwaehlen } from "./notengespraech.js";
import * as klassen from "../speicher/klassen.js";
import { zuletztGeoeffneterKurs } from "./hauptrahmen.js";
import { seitenwechsel, neuZeichnenAnOrt } from "../kern/seite.js";

// Gesprächsansicht: nur für diese eine Schülerseite; beim Verlassen der Seite wieder aus (nie gespeichert)
const gespraech = { person: null };
seitenwechsel.add((adresse) => {
  if (gespraech.person && adresse !== `#/schueler/${gespraech.person}`) gespraech.person = null;
});
tresor.beiSperre(() => (gespraech.person = null));
import * as hi from "../speicher/sitzhistorie.js";
import { kurzNamen } from "../speicher/sitzregeln.js";

/** „Noten“ pro Kurs (laufendes Halbjahr) – aus der zentralen Notenberechnung. Nur hier, nie in Listen oder im Sitzplan. */
function notenKarte(z, p, sj) {
  const zr = noten.zeitraumAm(sj, m.isoDatum(jetzt()), { halbjahr: true });
  const kurse = m.kurseVon(z, p.id, sj.id);
  return h(
    "section",
    { class: "karte" },
    ueberschrift(zr === "h1" ? "1. Halbjahr" : "2. Halbjahr", "Noten", "h2"),
    kurse.length
      ? h(
          "ul",
          { class: "liste" },
          kurse.map((k) => {
            const e = noten.berechneKurs(z, k.id, zr);
            const r = e.personen.get(p.id);
            if (!r) return null;
            const t = (x) => (x === null || x === undefined ? "–" : noten.wertKurz(e.sekII, x, e.halbe));
            const teile = [
              ...e.bereiche.filter((b) => r.bereiche[b.id].wert !== null && r.bereiche[b.id].wert !== undefined).map((b) => `${b.name} ${t(r.bereiche[b.id].wert)}`),
              r.schriftlich.wert !== null && r.schriftlich.wert !== undefined ? `${e.sekII ? "Klausuren" : "Schriftlich"} ${t(r.schriftlich.wert)}` : null,
            ].filter(Boolean);
            return h(
              "li",
              {},
              h("span", {}, kursChip(k), h("br"), h("span", { class: "klein" }, teile.join(" · ") || "noch keine Noten")),
              h(
                "button",
                { type: "button", class: "textlink nt-schueler", onclick: () => detailPopup(e, p, "gesamt") },
                h("strong", {}, r.gesamt.wert === null || r.gesamt.wert === undefined ? "–" : noten.wertText(e.sekII, r.gesamt.wert, e.halbe)),
                r.gesamt.vorlaeufig ? h("small", { class: "leise" }, " vorläufig") : null,
                r.zeugnis !== null ? h("small", {}, ` · Zeugnis ${r.zeugnis}`) : null
              ),
              // Nachtrag 11.12.: aufklappbare Zeile „Quartale: Q1 … · Q2 …“ unter der Halbjahresnote
              qu.quartaleZeile(z, k.id, zr, p.id)
            );
          })
        )
      : h("p", { class: "liste-leer" }, "In keinem Kurs dieses Schuljahres.")
  );
}

/** „Mitarbeit“ pro Kurs (aktuelles Halbjahr). Steht nur hier, nie in Listen oder im Sitzplan. */
function mitarbeitKarte(z, p, sj) {
  const daten = mitarbeitUebersicht(z, p, sj);
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Dieses Halbjahr", "Mitarbeit", "h2"),
    daten.length
      ? h(
          "ul",
          { class: "liste" },
          daten.map(({ kurs, summe: s, eintraege }) =>
            h(
              "li",
              {},
              h(
                "span",
                {},
                kursChip(kurs),
                h("br"),
                leistungZaehlung(s.leistung),
                h(
                  "span",
                  { class: "klein" },
                  [
                    s.leistung && Object.values(s.leistung).some(Boolean) ? null : "noch keine Bewertung",
                    s.fehlt ? `${s.fehlt}× gefehlt` : null,
                    s.material ? `Material fehlt ${s.material}×` : null,
                  ].filter(Boolean).join(" · ")
                )
              ),
              eintraege.length ? textlink("Alle Einträge", () => eintraegePopup(kurs, p, eintraege)) : null
            )
          )
        )
      : h("p", { class: "liste-leer" }, "In keinem Kurs dieses Schuljahres.")
  );
}

function eintraegePopup(kurs, p, eintraege) {
  const popup = oeffnePopup({ kicker: kurs.name, titel: `${p.vorname} ${p.nachname}` });
  popup.koerper.append(
    h(
      "ul",
      { class: "liste" },
      [...eintraege].reverse().map((e) => {
        const d = e.eintraege[p.id];
        const teile = [
          d.leistung ? h("span", {}, "Mitarbeit ", leistungZeichen(d.leistung)) : null,
          bw.fehlt(d) ? "fehlt" : null,
          d.material ? "Material fehlt" : null,
          bw.istAusgefallen(e, null, tresor.daten()) ? "(Stunde ausgefallen – zählt nicht)" : null,
        ].filter(Boolean);
        return h("li", {}, h("span", {}, bw.stundenText(e)), h("span", { class: "wert" }, teile.flatMap((t, i) => (i ? [" · ", t] : [t]))));
      })
    )
  );
}

// Filter bleiben erhalten, solange die App entsperrt ist.
const filter = { suche: "", klasse: "", kurs: "", alle: false };
tresor.beiSperre(() => Object.assign(filter, { suche: "", klasse: "", kurs: "", alle: false }));

/** Kursseite → „Notengespräch“: Schülerseite für diesen Kurs direkt in der Gesprächsansicht. */
export function notengespraechOeffnen(pid, kursId) {
  gespraech.person = pid;
  kursVorwaehlen(pid, kursId);
  location.hash = `#/schueler/${pid}`;
}

/** Kursseite → „✎ Stammdaten“: Grunddaten, Kontakt, Unterstützung im Pop-up (dieselben Daten wie die Schülerverwaltung). */
export function stammdatenPopup(pid, sj, danach = () => {}) {
  const z = tresor.daten();
  const p = m.person(z, pid);
  if (!p) return;
  const popup = oeffnePopup({ kicker: "Stammdaten", titel: m.anzeigeName(p), breit: true, beimSchliessen: danach });
  popup.koerper.classList.add("stammdaten-popup");
  schuelerSeite(popup.koerper, pid, sj, { nurStammdaten: true });
}

export function zeigeSchueler(ziel, { neuZeichnen, param }) {
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Schülerinnen und Schüler");
  if (param) return schuelerSeite(ziel, param, sj);

  const z = tresor.daten();
  const lesen = nurLesen();
  if (filter.kurs && !m.kurs(z, filter.kurs)) filter.kurs = "";

  anhaengen(ziel, 
    h(
      "div",
      { class: "seitenkopf" },
      ueberschrift(`Schuljahr ${sj.name}`, "Schülerinnen und Schüler"),
      lesen ? null : knopfHaupt("Schüler", () => schuelerAnlegenPopup({ modus: "einzeln", danach: neuZeichnen }), { symbolName: "hinzufuegen" })
    )
  );

  const suchfeld = eingabe("search", filter.suche, { placeholder: "Name suchen …", "aria-label": "Name suchen", autocomplete: "off" });
  const klassen = m.klassenImJahr(z, sj.id);
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  const klassenWahl = h(
    "select",
    { "aria-label": "Nach Klasse filtern", onchange: (e) => ((filter.klasse = e.target.value), zeichneListe()) },
    h("option", { value: "" }, "Alle Klassen"),
    klassen.map((k) => h("option", { value: k, selected: k === filter.klasse }, `Klasse ${k}`))
  );
  const kursWahl = h(
    "select",
    { "aria-label": "Nach Kurs filtern", onchange: (e) => ((filter.kurs = e.target.value), zeichneListe()) },
    h("option", { value: "" }, "Alle Kurse"),
    kurse.map((k) => h("option", { value: k.id, selected: k.id === filter.kurs }, k.name))
  );
  const zaehler = h("p", { class: "klein leise" });
  const liste = h("ul", { class: "personen-liste" });

  suchfeld.addEventListener(
    "input",
    verzoegert(() => {
      filter.suche = suchfeld.value;
      zeichneListe();
    }, 120)
  );

  function zeichneListe() {
    const d = tresor.daten();
    const suche = filter.suche.trim().toLocaleLowerCase("de");
    let personen = d.personen;
    if (!filter.alle) personen = personen.filter((p) => m.gehoertZumJahr(d, p, sj.id));
    if (filter.klasse) personen = personen.filter((p) => m.klasseVon(p, sj.id) === filter.klasse);
    if (filter.kurs) {
      const ids = new Set(m.mitgliedschaften(d, filter.kurs).map((zu) => zu.person));
      personen = personen.filter((p) => ids.has(p.id));
    }
    if (suche) personen = personen.filter((p) => `${p.vorname} ${p.nachname}`.toLocaleLowerCase("de").includes(suche) || `${p.nachname} ${p.vorname}`.toLocaleLowerCase("de").includes(suche));
    personen = m.personenSortiert(personen);
    zaehler.textContent = personen.length === 1 ? "1 Person" : `${personen.length} Personen`;
    ersetze(
      liste,
      personen.length
        ? personen.map((p) =>
            h(
              "li",
              {},
              h(
                "a",
                { class: "person-link", href: `#/schueler/${p.id}` },
                h("span", { class: "person-name" }, h("strong", {}, p.nachname), p.vorname ? `, ${p.vorname}` : ""),
                hinweisPunkt(d, p),
                m.klasseVon(p, sj.id) ? h("span", { class: "klassen-marke" }, m.klasseVon(p, sj.id)) : h("span", { class: "klein leise" }, filter.alle && !m.gehoertZumJahr(d, p, sj.id) ? "früher" : "")
              )
            )
          )
        : h("li", { class: "liste-leer" }, d.personen.length ? "Niemand gefunden." : lesen ? "Keine Schülerinnen und Schüler." : "Noch niemand angelegt. Tippe oben auf „Schüler“ – du kannst auch eine ganze Namensliste einfügen.")
    );
  }

  anhaengen(ziel, 
    h(
      "section",
      { class: "karte" },
      h("div", { class: "suchzeile" }, symbol("suche"), suchfeld),
      h("div", { class: "filterzeile" }, klassenWahl, kurse.length ? kursWahl : null),
      schalter("Alle anzeigen", filter.alle, (an) => ((filter.alle = an), zeichneListe()), { hilfe: "auch frühere Schülerinnen und Schüler" }),
      zaehler,
      liste
    )
  );
  zeichneListe();
}

// =====================================================================
// Schülerseite
// =====================================================================
function schuelerSeite(ziel, id, sj, { nurStammdaten = false } = {}) {
  const z = tresor.daten();
  const p = m.person(z, id);
  if (!p) {
    anhaengen(ziel, ueberschrift("Schüler", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diese Person gibt es nicht mehr."), h("div", { class: "aktionen" }, textlink("Zu allen Schülern", () => (location.hash = "#/schueler")))));
    return;
  }
  const imGespraech = !nurStammdaten && gespraech.person === id;
  const lesen = nurLesen() || imGespraech;
  document.title = `${m.anzeigeName(p)} · Grade Garden`;
  const gespeichert = h("span", { class: "gespeichert-marke", role: "status" });
  const titel = ueberschrift(m.klasseVon(p, sj.id) ? `Klasse ${m.klasseVon(p, sj.id)}` : "Schüler/in", m.anzeigeName(p));

  /** Änderung an der Person speichern (automatisch). */
  async function speichere(fn) {
    try {
      const ok = await tresor.aendern((d) => {
        const x = d.personen.find((q) => q.id === id);
        if (x) fn(x, d);
      });
      if (ok) {
        gespeichert.textContent = "Gespeichert";
        gespeichert.classList.add("sichtbar");
        clearTimeout(gespeichert.t);
        gespeichert.t = setTimeout(() => gespeichert.classList.remove("sichtbar"), 1400);
      }
    } catch (fehler) {
      protokolliere("Person speichern", fehler);
      meldung("Das hat nicht geklappt. Bitte versuche es noch einmal.", { fehler: true });
    }
  }

  /** Textfeld, das beim Tippen automatisch speichert. */
  function textFeld(wert, setzen, attribute = {}, { pflicht = false } = {}) {
    const el = attribute.mehrzeilig ? h("textarea", { rows: "2", "data-wachsen": true, disabled: lesen }) : eingabe(attribute.typ || "text", wert, { autocomplete: "off", disabled: lesen, ...attribute, typ: null, mehrzeilig: null });
    if (attribute.mehrzeilig) el.value = wert || "";
    const sichern = verzoegert(() => {
      const v = el.value.trim();
      if (pflicht && !v) return;
      speichere((x, d) => setzen(x, v, d));
    }, 600);
    el.addEventListener("input", sichern);
    el.addEventListener("change", () => {
      if (pflicht && !el.value.trim()) {
        el.value = wert;
        meldung("Dieses Feld darf nicht leer sein.", { fehler: true });
        return;
      }
      sichern.sofort();
    });
    return el;
  }

  // ---------- Kopf ----------
  const vonKurs = zuletztGeoeffneterKurs();
  const kursZurueck = vonKurs && m.kurs(z, vonKurs) && m.kurseVon(z, id, sj.id).some((k) => k.id === vonKurs) ? m.kurs(z, vonKurs) : null;
  const gespraechSchalter = h(
    "label",
    { class: "schalter-zeile ng-schalter" },
    h("span", { class: "schalter-text" }, "Gesprächsansicht"),
    h("input", { type: "checkbox", role: "switch", checked: imGespraech, onchange: (ev) => ((gespraech.person = ev.target.checked ? id : null), neuZeichnenAnOrt()) }),
    h("span", { class: "schalter", "aria-hidden": "true" })
  );
  if (!nurStammdaten) anhaengen(ziel, 
    imGespraech ? h("div", { class: "ng-band", role: "status" }, "Gesprächsansicht – nur ansehen, interne Angaben ausgeblendet") : null,
    imGespraech
      ? null
      : h(
          "div",
          { class: "aktionen" },
          kursZurueck
            ? textlink(`Zum Kurs ${kursZurueck.name}`, () => (location.hash = `#/kurse/${kursZurueck.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })
            : textlink("Schülerverwaltung", () => (location.hash = "#/schueler"), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })
        ),
    h(
      "div",
      { class: "seitenkopf" },
      titel,
      h(
        "div",
        { class: "aktionen" },
        gespeichert,
        gespraechSchalter,
        lesen
          ? null
          : h(
              "button",
              {
                type: "button",
                class: "symbolknopf",
                "aria-label": "Weitere Aktionen",
                onclick: (e) =>
                  aktionsMenue(e.currentTarget, m.anzeigeName(p), [
                    { text: "Person vollständig löschen", symbolName: "loeschen", warnung: true, aktion: () => personLoeschenPopup(m.person(tresor.daten(), id) || p, { danach: () => (location.hash = "#/schueler") }) },
                  ]),
              },
              symbol("mehr")
            )
      )
    ),
    // Notengespräch: Gesamtnote, Mitarbeit, Klassenarbeiten, Beobachtungen für den gewählten Kurs und Zeitraum
    gespraechBereich(p, sj, { startKurs: kursZurueck ? kursZurueck.id : null, gespraech: imGespraech })
  );
  // In der Gesprächsansicht: keine internen oder sensiblen Bereiche, keine Bearbeitung.
  // TPU: höchstens die Anzahl (Einstellung, Standard: aus), nie Anlässe oder Notizen.
  if (imGespraech) return void anhaengen(ziel, regelverhaltenKarte(p, sj, { gespraech: true }));

  // ---------- Grunddaten ----------
  const grunddaten = h(
    "section",
    { class: "karte" },
    ueberschrift("Person", "Grunddaten", "h2"),
    h(
      "div",
      { class: "formular" },
      h(
        "div",
        { class: "formular-zeile" },
        feld("Vorname", textFeld(p.vorname, (x, v) => (x.vorname = v), {}, { pflicht: true })),
        feld("Nachname", textFeld(p.nachname, (x, v) => (x.nachname = v), {}, { pflicht: true }))
      ),
      h(
        "div",
        { class: "formular-zeile" },
        feld(`Klasse im Schuljahr ${sj.name}`, textFeld(m.klasseVon(p, sj.id), (x, v, d) => m.setzeKlasse(d, x.id, sj.id, v), { placeholder: "z. B. 8A" })),
        feld("Geburtsdatum", textFeld(p.geburtsdatum, (x, v) => (x.geburtsdatum = v), { typ: "date" }))
      ),
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, "Geschlecht"),
        chipAuswahl(m.GESCHLECHTER, p.geschlecht || "", (v) => speichere((x) => (x.geschlecht = v)), { beschriftung: "Geschlecht", gesperrt: lesen, klasse: "chips-klein" })
      )
    )
  );

  // ---------- Kurse ----------
  const imJahr = m.kurseVon(z, p.id, sj.id);
  const frueher = m.zugehoerigkeitenVon(z, p.id)
    .map((zu) => m.kurs(z, zu.kurs))
    .filter((k) => k && k.schuljahr !== sj.id);
  const frueherNachJahr = new Map();
  for (const k of frueher) {
    const s = m.schuljahr(z, k.schuljahr);
    if (!frueherNachJahr.has(s.name)) frueherNachJahr.set(s.name, new Set());
    frueherNachJahr.get(s.name).add(k.name);
  }
  const kurseKarte = h(
    "section",
    { class: "karte" },
    ueberschrift(`Schuljahr ${sj.name}`, "Kurse", "h2"),
    imJahr.length
      ? h(
          "ul",
          { class: "kurs-sitz-liste" },
          imJahr.map((k) => {
            // Platz aus der zentralen Sitzplan-Funktion
            const e = sitzplanFuer(k.id);
            const platz = e.status === "ok" ? platzVon(e, p.id) : null;
            const text = e.status !== "ok" ? null : platz ? `Sitzt in Raum ${e.raum.name}, ${platz.reihe}. Reihe` : "noch ohne Platz";
            // Frühere Sitznachbarn (sensibel, zugeklappt) – nur aus den gespeicherten Versionen gelesen
            const nachbarn = hi.nachbarnVon(z, k.id, p.id, m.isoDatum(jetzt()));
            const nn = kurzNamen(z, nachbarn.map((x) => x.person));
            return h(
              "li",
              {},
              kursChip(k),
              text ? h("a", { class: "sitz-angabe", href: `#/sitzplan/${k.id}/${e.raum.id}${platz ? `/${platz.id}` : ""}` }, text) : null,
              nachbarn.length
                ? h(
                    "details",
                    { class: "fruehere-nachbarn" },
                    h("summary", {}, `Frühere Sitznachbarn (${new Set(nachbarn.map((x) => x.person)).size})`),
                    h(
                      "ul",
                      { class: "liste" },
                      nachbarn.map((x) => {
                        const b = hi.bewertungVon(z, p.id, x.person);
                        return h(
                          "li",
                          {},
                          h("span", {}, nn.get(x.person) || "–", h("span", { class: "klein leise" }, ` · ${hi.dauerText(x.tage)} · ${new Intl.DateTimeFormat("de-DE", { month: "short" }).format(m.ausIso(x.von))}${x.aktuell ? " · aktuell" : ""}`)),
                          h("span", { class: "wert", title: b ? hi.BEWERTUNGEN[b.bewertung].text : "nicht bewertet" }, b ? hi.BEWERTUNGEN[b.bewertung].zeichen : "")
                        );
                      })
                    ),
                    h("a", { class: "klein", href: `#/sitzhistorie/${k.id}` }, "Sitzpaare bewerten")
                  )
                : null
            );
          })
        )
      : h("p", { class: "liste-leer" }, "In keinem Kurs dieses Schuljahres."),
    frueherNachJahr.size
      ? h("p", { class: "klein leise" }, "Andere Schuljahre: ", [...frueherNachJahr].map(([jahr, namen]) => `${jahr}: ${[...namen].join(", ")}`).join(" · "))
      : null
  );

  // ---------- Kontakt (zugeklappt) ----------
  const kontaktInhalt = h("div", { class: "formular" });
  function zeichneKontakte() {
    const aktuell = m.person(tresor.daten(), id) || p;
    ersetze(
      kontaktInhalt,
      // Nachtrag 09.12.: Erziehungsberechtigte zuerst (aufgeklappt), Kontakt der Schülerin/des Schülers als Zusatz darunter
      h("span", { class: "feld-name" }, "Erziehungsberechtigte"),
      aktuell.kontakte.length
        ? aktuell.kontakte.map((k) =>
            h(
              "div",
              { class: "kontakt-karte" },
              h(
                "div",
                { class: "formular-zeile" },
                feld("Name", textFeld(k.name, (x, v) => kontaktSetzen(x, k.id, "name", v))),
                feld("Beziehung", textFeld(k.beziehung, (x, v) => kontaktSetzen(x, k.id, "beziehung", v), { placeholder: "z. B. Mutter" }))
              ),
              h(
                "div",
                { class: "formular-zeile" },
                feld("Telefon", textFeld(k.telefon, (x, v) => kontaktSetzen(x, k.id, "telefon", v), { typ: "tel", inputmode: "tel" })),
                feld("E-Mail", textFeld(k.email, (x, v) => kontaktSetzen(x, k.id, "email", v), { typ: "email", inputmode: "email", autocapitalize: "off" }))
              ),
              // E-Mail-Verteiler: z. B. nicht sorgeberechtigter Elternteil – erscheint nie in einem Verteiler
              h(
                "label",
                { class: "haken-zeile klein" },
                h("input", { type: "checkbox", checked: !!k.nichtVerteiler, disabled: lesen, onchange: async (ev) => { await speichere((x) => kontaktSetzen(x, k.id, "nichtVerteiler", ev.target.checked)); } }),
                h("span", { class: "haken-kasten" }, symbol("haken")),
                h("span", {}, "nicht in Verteiler aufnehmen")
              ),
              lesen
                ? null
                : h(
                    "div",
                    { class: "aktionen" },
                    textlink("Kontakt entfernen", async () => {
                      await speichere((x) => (x.kontakte = x.kontakte.filter((c) => c.id !== k.id)));
                      zeichneKontakte();
                    }, { pfeil: false, klasse: "textlink-warnung", symbolName: "loeschen" })
                  )
            )
          )
        : h("p", { class: "liste-leer" }, "Noch keine Kontakte."),
      lesen
        ? null
        : h(
            "div",
            { class: "aktionen" },
            textlink("Kontakt hinzufügen", async () => {
              await speichere((x) => x.kontakte.push({ id: m.neueId(), name: "", beziehung: "Erziehungsberechtigte*r", telefon: "", email: "", nichtVerteiler: false }));
              zeichneKontakte();
            }, { symbolName: "hinzufuegen", pfeil: false })
          ),
      h(
        "details",
        { class: "kontakt-zusatz" },
        h("summary", {}, "Zusatz: Kontakt Schüler*in"),
        feld("Telefon der Schülerin / des Schülers", textFeld(aktuell.telefon, (x, v) => (x.telefon = v), { typ: "tel", inputmode: "tel" })),
        feld("Schülermail (z. B. Schuladresse)", textFeld(aktuell.schuelermail || "", (x, v) => (x.schuelermail = v), { typ: "email", inputmode: "email", autocapitalize: "off" }))
      )
    );
  }
  const kontaktSetzen = (x, kid, schluessel, v) => {
    const k = x.kontakte.find((c) => c.id === kid);
    if (k) k[schluessel] = v;
  };
  zeichneKontakte();

  // ---------- Unterstützung und Organisation (zugeklappt) ----------
  const unterstuetzungInhalt = h("div", { class: "formular" });
  function zeichneUnterstuetzung() {
    const x = m.person(tresor.daten(), id) || p;
    const eigene = x.foerderschwerpunkte.filter((s) => !m.FOERDERSCHWERPUNKTE.includes(s));
    const eigenFeld = eingabe("text", "", { placeholder: "Eigener Eintrag", autocomplete: "off", disabled: lesen, "aria-label": "Eigener Förderschwerpunkt" });
    const eigenHinzu = async () => {
      const v = eigenFeld.value.trim();
      if (!v) return;
      await speichere((q) => {
        if (!q.foerderschwerpunkte.includes(v)) q.foerderschwerpunkte.push(v);
      });
      zeichneUnterstuetzung();
    };
    eigenFeld.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), eigenHinzu()));
    const umschalten = async (s) => {
      await speichere((q) => {
        q.foerderschwerpunkte = q.foerderschwerpunkte.includes(s) ? q.foerderschwerpunkte.filter((t) => t !== s) : [...q.foerderschwerpunkte, s];
      });
      zeichneUnterstuetzung();
    };
    ersetze(
      unterstuetzungInhalt,
      schalter("Förderbedarf", x.foerderbedarf, async (an) => {
        await speichere((q) => (q.foerderbedarf = an));
        zeichneUnterstuetzung();
      }, { gesperrt: lesen }),
      x.foerderbedarf || x.foerderschwerpunkte.length
        ? h(
            "div",
            { class: "feld" },
            h("span", { class: "feld-name" }, "Förderschwerpunkte"),
            h(
              "div",
              { class: "chips chips-klein" },
              [...m.FOERDERSCHWERPUNKTE, ...eigene].map((s) =>
                h("button", { type: "button", class: "chip", "aria-pressed": String(x.foerderschwerpunkte.includes(s)), disabled: lesen, onclick: () => umschalten(s) }, s)
              )
            ),
            lesen ? null : h("div", { class: "eingabe-mit-knopf" }, eigenFeld, h("button", { type: "button", class: "chip", onclick: eigenHinzu }, "Hinzufügen"))
          )
        : null,
      schalter("Schulbegleitung", x.schulbegleitung, async (an) => {
        await speichere((q) => (q.schulbegleitung = an));
        zeichneUnterstuetzung();
      }, { gesperrt: lesen }),
      x.schulbegleitung ? feld("Name der Schulbegleitung (optional)", textFeld(x.schulbegleitungName, (q, v) => (q.schulbegleitungName = v))) : null,
      schalter("DaZ (Deutsch als Zweitsprache)", x.daz, (an) => speichere((q) => (q.daz = an)), { gesperrt: lesen }),
      // Nachteilsausgleich (Auftrag 14): ja/nein + kurze Notiz
      schalter("Nachteilsausgleich", !!(x.nachteilsausgleich && x.nachteilsausgleich.an), async (an) => {
        await speichere((q) => (q.nachteilsausgleich = { ...(q.nachteilsausgleich || {}), an }));
        zeichneUnterstuetzung();
      }, { gesperrt: lesen }),
      x.nachteilsausgleich && x.nachteilsausgleich.an ? feld("Nachteilsausgleich – Notiz", textFeld((x.nachteilsausgleich || {}).notiz, (q, v) => (q.nachteilsausgleich = { ...(q.nachteilsausgleich || {}), an: true, notiz: v }), { placeholder: "z. B. Zeitzugabe 25 %" })) : null,
      feld("Ticket", textFeld(x.ticket, (q, v) => (q.ticket = v), { placeholder: "z. B. Ticketnummer oder Hinweis" }))
    );
  }
  zeichneUnterstuetzung();

  const zuklappbar = (titelText, unter, inhalt) =>
    h(
      "details",
      { class: "karte zuklapp" },
      h("summary", {}, h("span", { class: "zuklapp-titel" }, h("span", { class: "kicker" }, unter), h("span", { class: "titel-klein" }, titelText)), h("span", { class: "zuklapp-hinweis" }, "Antippen zum Öffnen"), symbol("unten")),
      inhalt
    );

  // Notizen (eigene zugeklappte Karte) mit den Gesprächsnotizen aus der Klassenleitung
  const gespraeche = klassen.gespraecheVon(z, p.id);
  const notizInhalt = h(
    "div",
    { class: "formular" },
    feld("Notiz (nur für dich)", textFeld(p.notiz, (q, v) => (q.notiz = v), { mehrzeilig: true })),
    gespraeche.length
      ? h(
          "div",
          { class: "feld" },
          h("span", { class: "feld-name" }, "Gesprächsnotizen (Klassenleitung)"),
          h(
            "ul",
            { class: "liste" },
            gespraeche.map((g) => {
              const k = klassen.klasse(z, g.klasse);
              return h(
                "li",
                {},
                h("span", {}, h("strong", {}, `${m.datumDeutsch(g.datum)} · ${klassen.artText(g.art)}`), g.anlass ? h("span", { class: "klein" }, h("br"), g.anlass) : null, g.vereinbarungen ? h("span", { class: "klein leise" }, h("br"), `Vereinbarungen: ${g.vereinbarungen}`) : null),
                k ? h("a", { class: "klein", href: `#/klassenleitung/${k.id}/gespraeche/${g.id}` }, "Öffnen") : null
              );
            })
          )
        )
      : null
  );

  // Stammdaten-Pop-up der Kursseite: nur Grunddaten, Kontakt, Unterstützung (dieselben Daten, keine Kopie)
  if (nurStammdaten) {
    anhaengen(ziel, grunddaten, h("section", { class: "karte" }, ueberschrift("Kontaktdaten", "Kontakt", "h2"), kontaktInhalt), h("section", { class: "karte" }, ueberschrift("Sensible Angaben", "Unterstützung und Organisation", "h2"), unterstuetzungInhalt), gespeichert);
    return;
  }

  // Weiter unten, deutlich abgesetzt und zugeklappt: interne und sensible Bereiche
  anhaengen(
    ziel,
    h("div", { class: "ng-trenner" }, h("span", { class: "kicker" }, "Intern – nicht für das Gespräch")),
    zuklappbar("Beobachtungen im Detail", "Verlauf, Zusätze, Feedbackbogen", beobachtungenInhalt(p, sj, { lesen })),
    regelverhaltenKarte(p, sj),
    zuklappbar("Kurse und frühere Sitznachbarn", `Schuljahr ${sj.name}`, kurseKarte),
    zuklappbar("Kontakt", "Kontaktdaten", kontaktInhalt),
    zuklappbar("Unterstützung und Organisation", "Sensible Angaben", unterstuetzungInhalt),
    zuklappbar("Notizen", "Nur für dich", notizInhalt),
    zuklappbar("Grunddaten", "Name, Klasse, Geburtsdatum", grunddaten)
  );
}
