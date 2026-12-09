// Grundgerüst nach dem Entsperren: Seitenleiste + Inhaltsbereich.
// Neue Bereiche werden in BEREICHE eingetragen (ansicht: Funktion, die den Inhalt zeichnet).
// Adressen: #/kurse, #/kurse/<id>, #/schueler/<id> … – der Teil nach dem Bereich kommt als „param“ an.
import { h, ueberschrift } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { schliesseAllePopups } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import { zeigeStart } from "./start.js";
import { zeigeEinstellungen } from "./einstellungen.js";
import { zeigeKurse } from "./kurse.js";
import { zeigeSchueler } from "./schueler.js";
import { zeigeStundenplan } from "./stundenplan.js";
import { zeigeSchuljahre } from "./schuljahr.js";
import { zeigeSitzplaene } from "./sitzplaene.js";
import { zeigeSitzplanEditor } from "./sitzplaneditor.js";
import { zeigeRaumEditor } from "./raumeditor.js";
import { zeigeSchnellbewertung } from "./schnellbewertung.js";
import { sbAnmelden, sbOeffnen } from "../funktionen/sbfenster.js";
import { zeigeTpuUebersicht } from "./tpuansicht.js";
import { zeigeVerteiler } from "./verteiler.js";
sbAnmelden(zeigeSchnellbewertung);
import { zeigeVerlauf } from "./verlauf.js";
import { zeigeNoten, zeigeSchnelleingabe } from "./noten.js";
import { zeigeBeobachtungen } from "./beobachtungen.js";
import { zeigeFeedback } from "./feedback.js";
import { zeigeKorrekturen } from "./korrekturen.js";
import { zeigeSitzregeln } from "./sitzregeln.js";
import { zeigeSitzhistorie } from "./sitzhistorie.js";
import { zeigeKlassenleitung, klasseAnlegen } from "./klassenleitung.js";
import { zeigeKalender } from "./kalender.js";
import { zeigeNotenrechner } from "./notenrechner.js";
import { marke } from "../funktionen/marke.js";
import { meineKlassen } from "../speicher/klassen.js";
import { editorOffen, editorAbmelden, darfVerlassen } from "../funktionen/entwurf.js";
import { registriereZeichnen, seitenwechsel } from "../kern/seite.js";
import * as m from "../speicher/modell.js";
import { stundenAm } from "../speicher/unterricht.js";
import { jetzt } from "../kern/zeit.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { kursFormular } from "./kurse.js";
import { schuljahrKasten, archivBand, beiSchuljahrWechsel } from "./schuljahrwahl.js";

// Alle Seiten (Adresse → Ansicht). „nav“ = welcher Eintrag der Seitenleiste dabei hervorgehoben ist.
export const BEREICHE = [
  { id: "start", name: "Startseite", ansicht: zeigeStart },
  { id: "kalender", name: "Kalender", ansicht: zeigeKalender },
  { id: "klassenleitung", name: "Klassenleitung", ansicht: zeigeKlassenleitung },
  { id: "kurse", name: "Kurse", ansicht: zeigeKurse },
  { id: "schnellbewertung", name: "Schnellbewertung", ansicht: zeigeSchnellbewertung },
  { id: "notenrechner", name: "Notenrechner", ansicht: zeigeNotenrechner },
  { id: "sitzplaene", name: "Sitzplangenerator", ansicht: zeigeSitzplaene },
  { id: "tpu", name: "TPU-Übersicht", ansicht: zeigeTpuUebersicht },
  { id: "verteiler", name: "E-Mail-Verteiler", ansicht: zeigeVerteiler },
  { id: "arbeitszeit", name: "Arbeitszeiterfassung", bald: "Die Arbeitszeiterfassung folgt bald." },
  { id: "schueler", name: "Schülerverwaltung", ansicht: zeigeSchueler },
  { id: "schuljahr", name: "Schuljahre und Ferien", ansicht: zeigeSchuljahre },
  { id: "stundenplan", name: "Stundenplan", ansicht: zeigeStundenplan },
  { id: "einstellungen", name: "Einstellungen", ansicht: zeigeEinstellungen },
];
// Seiten ohne eigenen Eintrag in der Seitenleiste (weiterhin erreichbar)
const WEITERE = [
  { id: "sitzplan", name: "Sitzplan", ansicht: zeigeSitzplanEditor, nav: "sitzplaene" },
  { id: "raum", name: "Raum", ansicht: zeigeRaumEditor, nav: "sitzplaene" },
  { id: "verlauf", name: "Verlauf", ansicht: (z, o) => umleiten(`#/kurse/${o.param}/noten`, () => zeigeVerlauf(z, o)) },
  { id: "noten", name: "Noten", ansicht: (z, o) => (o.param ? umleiten(`#/kurse/${o.param}/noten`, () => zeigeNoten(z, o)) : umleiten("#/start")) },
  { id: "leistung", name: "Leistung", ansicht: zeigeSchnelleingabe, nav: "kurs" },
  { id: "beobachtungen", name: "Beobachtungen", ansicht: (z, o) => (o.param && o.param !== "bibliothek" ? umleiten(`#/kurse/${o.param}/beobachtungen`, () => zeigeBeobachtungen(z, o)) : o.param ? zeigeBeobachtungen(z, o) : umleiten("#/einstellungen/beobachtungen")), nav: "einstellungen/beobachtungen" },
  { id: "feedback", name: "Feedbackbogen", ansicht: zeigeFeedback, nav: "kurs" },
  { id: "korrekturen", name: "Korrekturen", ansicht: zeigeKorrekturen, nav: "start" },
  { id: "sitzregeln", name: "Regeln & Wünsche", ansicht: zeigeSitzregeln, nav: "sitzplaene" },
  { id: "sitzhistorie", name: "Sitzplan-Historie", ansicht: zeigeSitzhistorie, nav: "sitzplaene" },
];

/** Alte Adressen (z. B. #/noten/<Kurs>) führen auf die neue Stelle (Kursseite mit Reiter). */
function umleiten(adresse, sonst = null) {
  if (adresse && location.hash !== adresse) {
    history.replaceState(null, "", adresse);
    return zeichneInhalt();
  }
  if (sonst) sonst();
}

// Zuletzt geöffneter Kurs (für die Schülerseite: „der Kurs, aus dem ich gekommen bin“)
let letzterKurs = null;
export const zuletztGeoeffneterKurs = () => letzterKurs;

let rahmen = null;
let aktuelleAdresse = "";

function adresse() {
  const [id = "", ...rest] = location.hash.replace(/^#\/?/, "").split("/");
  const bereich = BEREICHE.find((b) => b.id === id) || WEITERE.find((b) => b.id === id) || BEREICHE[0];
  const params = rest.map((t) => decodeURIComponent(t));
  return { bereich, param: params[0] || "", params };
}

function platzhalter(ziel, bereich) {
  ziel.append(
    ueberschrift("Folgt bald", bereich.name),
    h("div", { class: "karte" }, h("p", {}, bereich.bald || "Dieser Bereich folgt bald."), h("p", { class: "klein leise" }, "Alle bisherigen Funktionen bleiben an ihren Stellen erreichbar."))
  );
}

/** Welcher Eintrag der Seitenleiste gehört zur aktuellen Adresse? */
function navSchluessel(bereich, params) {
  if (bereich.id === "kurse" && params[0]) return `kurs/${params[0]}`;
  if (bereich.id === "klassenleitung" && params[0]) return `klasse/${params[0]}`;
  if (bereich.id === "einstellungen") return params[0] ? `einstellungen/${params[0]}` : "einstellungen";
  if (bereich.nav === "kurs") return letzterKurs ? `kurs/${letzterKurs}` : "start";
  return bereich.nav || bereich.id;
}

/** Seitenleiste: Unterricht · Werkzeuge · Einstellungen. Kurse direkt als Einträge. */
function zeichneNavigation(aktiv) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr();
  const kurse = sj ? sortiereKurse(m.kurseImJahr(z, sj.id)) : [];
  const laufend = laufenderKurs(z);
  const eintrag = (schluessel, href, name, symbolName, { punkt = null, bald = false, klasse = "" } = {}) =>
    h(
      "a",
      { href, "data-nav": schluessel, class: klasse || null, "aria-current": schluessel === aktiv ? "page" : null },
      punkt ? h("span", { class: `kurs-punkt kf-${punkt}`, "aria-hidden": "true" }) : symbol(symbolName),
      h("span", { class: "nav-text" }, name),
      bald ? h("span", { class: "bald" }, "bald") : null
    );
  const gruppe = (id, titel, kinder, klappbar) => {
    // Auf-/Zuklappen wird auf dem Gerät gemerkt (Nachtrag 09.12.); Standard: aufgeklappt
    const offen = !klappbar || tresor.ansichtVon(`seitenleiste-gruppe-${id}`) !== "zu";
    const enthaeltAktiv = kinder.some((k) => k && k.getAttribute && k.getAttribute("aria-current") === "page");
    const sichtbar = offen || enthaeltAktiv;
    return h(
      "div",
      { class: "nav-gruppe" + (sichtbar ? "" : " zu"), "data-gruppe": id },
      klappbar
        ? h("button", { type: "button", class: "nav-kicker", "aria-expanded": String(sichtbar), onclick: () => tresor.ansichtMerken(`seitenleiste-gruppe-${id}`, sichtbar ? "zu" : "auf").then(zeichneSeitenleiste) }, titel, symbol("unten"))
        : h("div", { class: "nav-kicker" }, titel),
      h("div", { class: "nav-eintraege" }, kinder)
    );
  };
  return [
    gruppe(
      "unterricht",
      "Unterricht",
      [
        eintrag("start", "#/start", "Startseite", "start"),
        eintrag("kalender", "#/kalender", "Kalender", "kalender"),
        // Klassenleitung (Nachtrag 09.12.): eine Klasse → „Klassenleitung 7B“ + „+ Klasse“;
        // ab zwei Klassen aufklappbar wie „Kurse“ (Zustand auf dem Gerät gemerkt)
        ...(() => {
          const klassen = sj ? meineKlassen(z, sj.id) : [];
          const plus = sj && !sj.archiviert ? h("button", { type: "button", class: "textlink textlink-leise nav-neuer-kurs", onclick: () => klasseAnlegen(sj) }, "＋ Klasse") : null;
          if (klassen.length === 0) return [eintrag("klassenleitung", "#/klassenleitung", "Klassenleitung", "schueler")];
          if (klassen.length === 1) return [eintrag(`klasse/${klassen[0].id}`, `#/klassenleitung/${klassen[0].id}`, `Klassenleitung ${klassen[0].bezeichnung}`, "schueler"), plus];
          const offen = tresor.ansichtVon("seitenleiste-klassen") !== "zu";
          const kopf = h(
            "div",
            { class: "nav-kurse-kopf" + (offen ? "" : " zu") + (!offen && aktiv.startsWith("klasse/") ? " aktiv" : "") },
            h("button", { type: "button", class: "nav-kurse-knopf", "aria-expanded": String(offen), onclick: () => tresor.ansichtMerken("seitenleiste-klassen", offen ? "zu" : "auf").then(zeichneSeitenleiste) }, symbol("schueler"), h("span", { class: "nav-text" }, "Klassenleitung"), symbol("unten", "nav-pfeil"))
          );
          if (!offen) return [kopf];
          return [kopf, ...klassen.map((k) => eintrag(`klasse/${k.id}`, `#/klassenleitung/${k.id}`, k.bezeichnung, null, { punkt: k.farbe, klasse: "nav-kurs" })), plus];
        })(),
        // „Kurse“ als ausklappbares Menü (Zustand nur auf dem Gerät gemerkt, Standard: ausgeklappt)
        ...(() => {
          const offen = tresor.ansichtVon(KURSE_MENUE) !== "zu";
          const laufendKurs = laufend && kurse.find((k) => k.id === laufend);
          const kopf = h(
            "div",
            { class: "nav-kurse-kopf" + (offen ? "" : " zu") + (!offen && aktiv.startsWith("kurs/") ? " aktiv" : "") },
            h(
              "button",
              { type: "button", class: "nav-kurse-knopf", "aria-expanded": String(offen), onclick: () => tresor.ansichtMerken(KURSE_MENUE, offen ? "zu" : "auf").then(zeichneSeitenleiste) },
              symbol("kurse"),
              h("span", { class: "nav-text" }, "Kurse"),
              symbol("unten", "nav-pfeil")
            ),
            !offen && laufendKurs ? h("a", { href: `#/kurse/${laufendKurs.id}`, class: "nav-kurse-jetzt" }, `· jetzt ${laufendKurs.name}`) : null
          );
          if (!offen) return [kopf];
          return [
            kopf,
            ...kurse.map((k) => eintrag(`kurs/${k.id}`, `#/kurse/${k.id}`, k.name, null, { punkt: k.farbe, klasse: "nav-kurs" + (laufend === k.id ? " laufend" : "") })),
            sj && !sj.archiviert ? h("button", { type: "button", class: "textlink textlink-leise nav-neuer-kurs", onclick: () => kursFormular({ sj, danach: (id) => (location.hash = `#/kurse/${id}`) }) }, "＋ Kurs") : null,
          ];
        })(),
        eintrag("schnellbewertung", "#/schnellbewertung", "Schnellbewertung", "schnellbewertung"),
      ].filter(Boolean),
      false
    ),
    gruppe(
      "werkzeuge",
      "Werkzeuge",
      [eintrag("notenrechner", "#/notenrechner", "Notenrechner", "noten"), eintrag("sitzplaene", "#/sitzplaene", "Sitzplangenerator", "sitzplaene"), eintrag("tpu", "#/tpu", "TPU-Übersicht", "regeln"), eintrag("verteiler", "#/verteiler", "E-Mail-Verteiler", "mail"), eintrag("arbeitszeit", "#/arbeitszeit", "Arbeitszeiterfassung", "uhr", { bald: true })],
      true
    ),
    gruppe(
      "einstellungen",
      "Einstellungen",
      [
        eintrag("schueler", "#/schueler", "Schülerverwaltung", "schueler"),
        eintrag("schuljahr", "#/schuljahr", "Schuljahre und Ferien", "kalender"),
        eintrag("stundenplan", "#/stundenplan", "Stundenplan", "stundenplan"),
        eintrag("einstellungen/beobachtungen", "#/einstellungen/beobachtungen", "Beobachtungen", "beobachtungen"),
        eintrag("einstellungen/schnellbewertung", "#/einstellungen/schnellbewertung", "Schnellbewertung", "schnellbewertung"),
        eintrag("einstellungen/teacherworkspace", "#/einstellungen/teacherworkspace", "Teacher Workspace", "verbindung"),
        eintrag("einstellungen", "#/einstellungen", "Sicherheit und Sicherung", "einstellungen"),
      ],
      true
    ),
  ];
}

/** Kurse: Sek I nach Jahrgang, dann Sek II; innerhalb nach Name. */
function sortiereKurse(liste) {
  const rang = (k) => {
    const i = m.JAHRGAENGE.indexOf(k.jahrgang);
    return i < 0 ? 99 : i;
  };
  return [...liste].sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, "de", { numeric: true }));
}

/** Kurs der laufenden Stunde (aus der zentralen Stundenabfrage) oder null. */
function laufenderKurs(z) {
  try {
    const t = stundenAm(jetzt(), z);
    const d = jetzt();
    const zeit = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const s = (t.stunden || []).find((x) => x.von <= zeit && zeit < x.bis);
    return s ? s.kurs : null;
  } catch {
    return null;
  }
}

let aktiverNav = "start";
const KURSE_MENUE = "seitenleiste-kurse";
// Seitenleiste scrollbar (Nachtrag 09.12.): Kopf (Logo, Schuljahr) und Fuß („Jetzt sperren“) stehen fest,
// der mittlere Bereich scrollt unabhängig vom Inhalt. Scrollposition: im Arbeitsspeicher und auf dem Gerät gemerkt.
let navScroll = null;
let navScrollTakt = null;
let navGeoeffnet = false;
tresor.beiSperre(() => (navGeoeffnet = false));
function zeichneSeitenleiste() {
  if (!rahmen) return;
  const nav = rahmen.navigation;
  const vorher = navScroll ?? nav.scrollTop;
  nav.replaceChildren(...zeichneNavigation(aktiverNav));
  // Viele Kurse: kompaktere Einträge
  const sj = angezeigtesSchuljahr();
  nav.classList.toggle("kompakt", !!sj && m.kurseImJahr(tresor.daten(), sj.id).length > 6);
  nav.scrollTop = vorher;
  requestAnimationFrame(() => {
    if (!rahmen) return;
    // Aktiven Eintrag beim Öffnen der App sichtbar machen (nur wenn er außerhalb liegt); bei Seitenwechseln
    // bleibt die Scrollposition, wie sie ist
    const akt = navGeoeffnet ? null : nav.querySelector('[aria-current="page"]');
    if (akt) navGeoeffnet = true;
    if (akt) {
      const a = akt.getBoundingClientRect();
      const b = nav.getBoundingClientRect();
      if (a.top < b.top || a.bottom > b.bottom) akt.scrollIntoView({ block: "nearest" });
    }
    navVerlauf();
  });
}
/** Weicher Verlauf unten, solange weiter unten noch Einträge sind. */
function navVerlauf() {
  const nav = rahmen && rahmen.navigation;
  if (!nav) return;
  nav.classList.toggle("mehr-unten", nav.scrollTop + nav.clientHeight < nav.scrollHeight - 4);
  nav.classList.toggle("mehr-oben", nav.scrollTop > 4);
}
function navScrollAnmelden(nav) {
  nav.addEventListener("scroll", () => {
    navScroll = nav.scrollTop;
    navVerlauf();
    nav.classList.add("scrollt");
    clearTimeout(navScrollTakt);
    navScrollTakt = setTimeout(() => {
      nav.classList.remove("scrollt");
      if (tresor.istEntsperrt()) tresor.ansichtMerken("seitenleiste-scroll", Math.round(navScroll)).catch(() => {});
    }, 600);
  }, { passive: true });
}

const istSb = (adr) => /^#\/?schnellbewertung(\/|$)/.test(adr || "");
function zeichneInhalt() {
  if (!rahmen || !rahmen.element.isConnected || !tresor.istEntsperrt()) return;
  // Direkt aufgerufene Schnellbewertung (Lesezeichen, Weiterarbeiten): Startseite darunter, Pop-up darüber
  if (istSb(location.hash)) {
    const sb = location.hash;
    history.replaceState(null, "", aktuelleAdresse && !istSb(aktuelleAdresse) ? aktuelleAdresse : "#/start");
    setTimeout(() => sbOeffnen(sb), 0);
  }
  const { bereich, param, params } = adresse();
  aktuelleAdresse = location.hash;
  editorAbmelden();
  if (bereich.id === "kurse" && params[0]) letzterKurs = params[0];
  for (const f of seitenwechsel) f(location.hash);
  aktiverNav = navSchluessel(bereich, params);
  zeichneSeitenleiste();
  rahmen.kasten.replaceChildren(schuljahrKasten());
  rahmen.element.classList.remove("leiste-offen");
  const innen = h("div", { class: "inhalt-innen" });
  rahmen.inhalt.replaceChildren(innen);
  const band = archivBand();
  if (band) innen.append(band);
  document.title = `${bereich.name} · Grade Garden`;
  window.scrollTo(0, 0);
  (bereich.ansicht || ((z) => platzhalter(z, bereich)))(innen, { neuZeichnen: zeichneInhalt, param, params });
}


export function zeigeHauptrahmen(ziel) {
  const navigation = h("nav", { class: "navigation", "aria-label": "Bereiche" });
  navScrollAnmelden(navigation);
  const markeEl = marke();
  const kasten = h("div", { class: "schuljahr-bereich" });
  const seitenleiste = h(
    "aside",
    { class: "seitenleiste" },
    markeEl,
    kasten,
    navigation,
    h(
      "div",
      { class: "seitenleiste-fuss" },
      h("button", { type: "button", onclick: () => tresor.sperren() }, symbol("schloss"), h("span", {}, "Jetzt sperren"))
    )
  );
  const inhalt = h("main", { class: "inhalt", id: "inhalt" });
  const element = h(
    "div",
    { class: "rahmen" },
    h(
      "header",
      { class: "oberleiste" },
      h(
        "button",
        { type: "button", class: "symbolknopf", "aria-label": "Menü öffnen", onclick: () => element.classList.add("leiste-offen") },
        symbol("menue")
      ),
      marke()
    ),
    h("div", { class: "leiste-hintergrund", onclick: () => element.classList.remove("leiste-offen") }),
    seitenleiste,
    inhalt
  );
  rahmen = { element, navigation, inhalt, kasten };
  ziel.replaceChildren(element);
  zeichneInhalt();
  // Gemerkter Zustand des Kurse-Menüs (nur Gerät) nachladen
  tresor.ansichtenLaden().then(() => {
    if (!tresor.istEntsperrt()) return;
    // Gemerkte Scrollposition der Seitenleiste (nach Neustart)
    const gemerkt = Number(tresor.ansichtVon("seitenleiste-scroll"));
    if (navScroll === null && gemerkt > 0) navScroll = gemerkt;
    zeichneSeitenleiste();
  }).catch(() => {});
}

window.addEventListener("hashchange", () => {
  const neu = location.hash;
  if (neu === aktuelleAdresse) return;
  // Schnellbewertung als Pop-up: Seite darunter bleibt, Adresse zurück auf die Seite
  if (istSb(neu) && rahmen && tresor.istEntsperrt()) {
    history.replaceState(null, "", aktuelleAdresse || "#/start");
    sbOeffnen(neu);
    return;
  }
  if (editorOffen()) {
    // Ungespeicherte Änderungen: Adresse zurücksetzen und nachfragen
    history.replaceState(null, "", aktuelleAdresse || "#/start");
    darfVerlassen(() => (location.hash = neu));
    return;
  }
  schliesseAllePopups();
  zeichneInhalt();
});
beiSchuljahrWechsel(() => darfVerlassen(() => zeichneInhalt()));
// Fenstergröße geändert (z. B. iPad gedreht): Verlauf unten neu prüfen
window.addEventListener("resize", () => {
  if (!rahmen) return;
  navVerlauf();
});
// Nach einer Datenänderung (z. B. neuer Kurs) die Kursliste der Seitenleiste aktuell halten
tresor.beiAenderung(() => rahmen && rahmen.element.isConnected && tresor.istEntsperrt() && zeichneSeitenleiste());
registriereZeichnen(zeichneInhalt);
