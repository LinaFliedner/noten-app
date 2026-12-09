// Sitzplan-Editor (#/sitzplan/<Kurs>/<Raum>/<Platz zum Hervorheben>).
// Startet IMMER mit dem Ergebnis der zentralen Funktion sitzplanFuer().
// Alle Änderungen sind ein Entwurf. Gespeichert wird nur bei „Sitzplan speichern“ (neue Version).
import { sitzplanExportieren } from "../funktionen/sitzplanbild.js";
import { aktionsMenue } from "../kern/popup.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, schalter, chipAuswahl } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt, datumMitTag, uhrzeit } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { ziehenAktivieren } from "../kern/ziehen.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { aktiveRaeume } from "../speicher/raeume.js";
import { sitzplanFuer, raeumeDesKurses, neueVersion } from "../speicher/sitzplan.js";
import { sitzplanAnsicht, blickUmschalter } from "./sitzplanansicht.js";
import { editorAnmelden, wartenderEntwurf, entwurfErledigt } from "../funktionen/entwurf.js";
import * as sr from "../speicher/sitzregeln.js";
import { auswerten, machbarkeit } from "../speicher/sitzvorschlag.js";
import { bisherigeVersion } from "../speicher/sitzhistorie.js";
import { vorschlagBerechnen } from "../funktionen/vorschlag.js";
import { mischBericht } from "../speicher/sitzvorschlag.js";
import { bewertenFrage } from "./sitzhistorie.js";

const datumDe = (iso) => m.datumDeutsch(iso.slice(0, 10));

// Eine frühere Version „als Entwurf übernehmen“ (aus der Historie): wird beim nächsten Öffnen des Editors geladen.
let vorgabe = null;
export function entwurfVorgeben(kursId, raumId, belegung) {
  vorgabe = { schluessel: `${kursId}|${raumId}`, belegung: { ...belegung } };
}
tresor.beiSperre(() => (vorgabe = null));

export function zeigeSitzplanEditor(ziel, { params }) {
  const [kursId, raumParam, hervorheben] = params;
  const z = tresor.daten();
  const kurs = m.kurs(z, kursId);
  if (!kurs) {
    anhaengen(ziel, ueberschrift("Sitzplan", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Kurs gibt es nicht mehr.")));
    return;
  }
  const lesen = m.kursNurLesen(z, kurs);
  const start = sitzplanFuer(kurs.id, { raum: raumParam || null, ausweichen: !raumParam });
  document.title = `Sitzplan ${kurs.name} · Grade Garden`;

  const zurueck = h("div", { class: "aktionen" }, textlink(`Zum Kurs ${kurs.name}`, () => (location.hash = `#/kurse/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }));

  // ---------- Noch kein Raum ----------
  if (start.status === "kein-raum") {
    const raeume = aktiveRaeume(z);
    anhaengen(
      ziel,
      zurueck,
      ueberschrift("Sitzplan", kurs.name),
      h(
        "section",
        { class: "karte karte-pastell-butter" },
        h("p", {}, "Für diesen Kurs ist noch kein Raum festgelegt. In welchem Raum soll der Sitzplan gelten?"),
        raeume.length
          ? h("div", { class: "chips" }, raeume.map((r) => h("button", { type: "button", class: "chip", onclick: () => (location.hash = `#/sitzplan/${kurs.id}/${r.id}`) }, r.name)))
          : h("p", { class: "klein leise" }, "Es gibt noch keine Räume."),
        h("p", { class: "klein leise" }, "Tipp: Auf der Kursseite kannst du einen Standardraum festlegen."),
        h("div", { class: "aktionen" }, textlink("Räume verwalten", () => (location.hash = "#/sitzplaene/raeume")))
      )
    );
    return;
  }

  const raum = start.raum;
  const schluessel = `${kurs.id}|${raum.id}`;
  const namen = new Map([...start.plaetze.filter((p) => p.person).map((p) => [p.person.id, p.person]), ...start.ohnePlatz.map((p) => [p.id, p])]);
  const gueltigePlaetze = new Set(start.plaetze.map((p) => p.id));

  const ausErgebnis = (e) => Object.fromEntries(e.plaetze.filter((p) => p.person).map((p) => [p.id, p.person.id]));
  const bereinigen = (b) => {
    const neu = {};
    const gesehen = new Set();
    for (const [platz, pid] of Object.entries(b || {})) if (gueltigePlaetze.has(platz) && namen.has(pid) && !gesehen.has(pid)) (neu[platz] = pid), gesehen.add(pid);
    return neu;
  };

  let basis = JSON.stringify(ausErgebnis(start));
  const geparkt = wartenderEntwurf("sitzplan", schluessel);
  let belegung = geparkt ? bereinigen(geparkt.belegung) : ausErgebnis(start);
  if (!geparkt && vorgabe && vorgabe.schluessel === schluessel) {
    belegung = bereinigen(vorgabe.belegung);
    setTimeout(() => meldung("Frühere Version als Entwurf übernommen – noch nicht gespeichert."), 50);
  }
  vorgabe = null;
  // Sitzplan-Vorschlag: Problem (für die Erklärung), letzte Vorschläge (für „Zurück“), Hervorhebung
  let vorschlag = null; // { pr, optionen, ohneRegeln }
  const vorschlagVerlauf = [];
  let hervor = new Set();
  let hervorTimer = null;
  let rechnet = false;
  let bewertenFragen = false;
  let stand = start; // zuletzt gespeicherter Stand (für Versionen-Anzeige)
  const geaendert = () => JSON.stringify(sortiert(belegung)) !== JSON.stringify(sortiert(JSON.parse(basis)));
  const sortiert = (b) => Object.fromEntries(Object.entries(b).sort(([a], [c]) => a.localeCompare(c)));

  // Ergebnis der zentralen Funktion mit dem Entwurf darüber (für die Anzeige)
  function mitEntwurf() {
    const gesetzt = new Set(Object.values(belegung));
    return {
      ...start,
      plaetze: start.plaetze.map((p) => ({ ...p, person: belegung[p.id] ? namen.get(belegung[p.id]) : null })),
      ohnePlatz: [...namen.values()].filter((p) => !gesetzt.has(p.id)).sort((a, b) => a.anzeige.localeCompare(b.anzeige, "de")),
      frei: start.plaetze.filter((p) => !belegung[p.id]).map((p) => p.id),
    };
  }

  // ---------- Grundgerüst ----------
  const kopfAktionen = h("div", { class: "aktionen" });
  const statusZeile = h("p", { class: "sitzplan-status" });
  const werkzeuge = h("div", { class: "sitzplan-werkzeuge" });
  const erklaerung = h("div", { class: "sp-erklaerung" });
  const regelHinweise = h("div", { class: "sp-regel-hinweise", "aria-live": "polite" });
  const fehlend = h("div", {});
  const flaeche = h("div", { class: "sp-arbeitsflaeche" });
  const raumWahl = h("div", { class: "sitzplan-raumwahl" });
  const speichernKnopf = knopfHaupt("Sitzplan speichern", () => speichern(), { symbolName: "haken" });

  anhaengen(
    ziel,
    zurueck,
    h("div", { class: "seitenkopf" }, ueberschrift(`Sitzplan · ${raum.name}`, kurs.name), lesen ? null : h("div", { class: "aktionen" }, kopfAktionen, speichernKnopf)),
    raumWahl,
    statusZeile,
    werkzeuge,
    erklaerung,
    regelHinweise,
    fehlend,
    flaeche
  );

  if (!lesen)
    editorAnmelden({
      art: "sitzplan",
      schluessel,
      istGeaendert: geaendert,
      inhalt: () => ({ belegung }),
      speichern,
      texte: { speichern: "Sitzplan speichern", verwerfen: "Entwurf verwerfen", frage: "Der Sitzplan hat Änderungen, die noch nicht gespeichert sind." },
    });

  // Raumauswahl: Kurs in Kursfarbe + Räume des Kurses
  const raeume = raeumeDesKurses(z, kurs);
  if (!raeume.some((r) => r.id === raum.id)) raeume.push(raum);
  ersetze(
    raumWahl,
    h("span", { class: `kurs-chip kf-${kurs.farbe}` }, kurs.name),
    raeume.length > 1
      ? h(
          "div",
          { class: "chips chips-klein", role: "group", "aria-label": "Raum" },
          raeume.map((r) => h("button", { type: "button", class: "chip", "aria-pressed": String(r.id === raum.id), onclick: () => r.id !== raum.id && (location.hash = `#/sitzplan/${kurs.id}/${r.id}`) }, r.name))
        )
      : h("span", { class: "raum-marke" }, symbol("sitzplaene"), raum.name),
    lesen ? h("span", { class: "klein leise" }, "Archiviert – nur lesen") : null
  );

  // ---------- Zeichnen ----------
  let fixiert = new Set();
  function zeichne() {
    fixiert = new Set(sr.fixierungen(tresor.daten(), kurs.id, raum.id));
    const e = mitEntwurf();
    const platziert = e.plaetze.filter((p) => p.person).length;
    const gesamt = namen.size;
    ersetze(statusZeile, 
      h("span", {}, `${platziert} von ${gesamt} platziert · ${e.ohnePlatz.length} ohne Platz · ${e.frei.length} ${e.frei.length === 1 ? "Platz" : "Plätze"} frei`),
      !lesen && geaendert() ? h("span", { class: "entwurf-hinweis" }, "Entwurf – noch nicht gespeichert") : null,
      stand.gespeichert
        ? textlink(`Gespeichert am ${datumDe(stand.gespeichert)}` + (stand.versionen > 1 ? ` · ${stand.versionen - 1} frühere ${stand.versionen === 2 ? "Version" : "Versionen"}` : ""), versionenPopup, { pfeil: false, klasse: "textlink-leise" })
        : h("span", { class: "klein leise" }, "Noch nie gespeichert")
    );
    const zuWenig = gesamt - start.plaetze.length;
    ersetze(fehlend, zuWenig > 0 ? hinweis(`Es fehlen ${zuWenig} ${zuWenig === 1 ? "Platz" : "Plätze"}. Bearbeite den Raum oder lasse Personen ohne Platz.`, { art: "hinweis-butter" }) : null);
    // Nachtrag 09.12.: „…“ → „Als Bild exportieren“ (ungespeicherter Entwurf: ohne „gültig ab“)
    const mehr = h("button", { type: "button", class: "symbolknopf", "aria-label": "Weitere Aktionen für den Sitzplan", onclick: (ev) => aktionsMenue(ev.currentTarget, "Sitzplan", [{ text: "Als Bild exportieren", symbolName: "teilen", aktion: () => sitzplanExportieren(kurs, geaendert() ? { ...mitEntwurf(), gespeichert: null } : mitEntwurf()) }]) }, symbol("mehr"));
    ersetze(
      werkzeuge,
      h("div", { class: "aktionen" }, blickUmschalter(zeichne), mehr),
      lesen
        ? null
        : h(
            "div",
            { class: "aktionen" },
            textlink(rechnet ? "Vorschlag wird erstellt …" : "Vorschlag erstellen", () => !rechnet && vorschlagPopup(), { symbolName: "sitzplaene", pfeil: false }),
            textlink("Zufällig verteilen", zufaellig, { symbolName: "tauschen", pfeil: false }),
            textlink("Regeln & Wünsche", () => (location.hash = `#/sitzregeln/${kurs.id}`), { symbolName: "regeln", pfeil: false, klasse: "textlink-leise" }),
            textlink("Historie", () => (location.hash = `#/sitzhistorie/${kurs.id}`), { symbolName: "verlauf", pfeil: false, klasse: "textlink-leise" }),
            textlink("Alle Plätze leeren", leerenPopup, { symbolName: "loeschen", pfeil: false, klasse: "textlink-warnung" })
          )
    );

    const hochkant = window.matchMedia("(max-width: 900px), (orientation: portrait)").matches;
    const ansicht = sitzplanAnsicht(e, {
      modus: lesen ? "anzeige" : "editor",
      kursFarbe: kurs.farbe,
      // mit Erklärung oder Regel-Hinweis darüber: mindestens gut die Hälfte der Höhe nutzen
      passend: vorschlag || bewertenFragen ? "locker" : true,
      reserve: hochkant ? 190 : 40,
      hervorheben: hervorheben || null,
      beiPlatzTipp: lesen ? (p) => p.person && (location.hash = `#/schueler/${p.person.id}`) : (p, el) => platzPopup(p, el),
      // Nur im Editor: Stecknadel (Umriss = nicht fixiert, gefüllt = fixiert) und kurze Hervorhebung zur Erklärung
      platzZusatz: lesen ? null : (p) => (p.person ? h("span", { class: "sp-nadel" + (fixiert.has(p.id) ? " an" : ""), title: fixiert.has(p.id) ? "fixiert" : "nicht fixiert", "aria-label": fixiert.has(p.id) ? "fixiert" : null }, symbol("nadel", fixiert.has(p.id) ? "gefuellt" : "")) : null),
      platzKlasse: (p) => (hervor.size && p.person && hervor.has(p.person.id) ? "sp-hervor" : ""),
    });
    const ohne = h(
      "section",
      { class: "ohne-platz" + (lesen ? "" : " ablage"), "data-ablage": lesen ? null : "ohne" },
      h("h2", { class: "ohne-platz-titel" }, `Ohne Platz (${e.ohnePlatz.length})`),
      e.ohnePlatz.length
        ? h("div", { class: "namens-kaertchen" }, e.ohnePlatz.map((p) => h("span", { class: `namenskarte kf-${kurs.farbe}`, "data-person": p.id, "data-ziehen": lesen ? null : "" }, p.anzeige, p.hinweis ? h("span", { class: "hinweis-punkt" }) : null)))
        : h("p", { class: "klein leise" }, "Alle haben einen Platz.")
    );
    ersetze(flaeche, h("div", { class: "sp-raster-bereich" }, ansicht), ohne);
    if (!lesen) zeichnePruefung();
  }

  // ---------- Regelprüfung (eine zentrale Prüfung: sitzvorschlag.auswerten) ----------
  /** Harte Regeln, die im Entwurf verletzt sind – nur für Personen, die schon einen Platz haben. */
  function verletzteRegeln(pr = sr.problemBauen(tresor.daten(), kurs.id, raum, { belegung, fixiertBehalten: false, abwechslung: 0 })) {
    const pos = sr.positionenAus(pr, belegung);
    return auswerten(pr, pos, true).hartVerletzt.filter((r) => !(["vorne", "festerPlatz"].includes(r.art) && pos[r.p[0]] >= pr.S));
  }

  function zeichnePruefung() {
    const z0 = tresor.daten();
    const verletzt = verletzteRegeln();
    ersetze(regelHinweise, verletzt.length ? h("p", { class: "sp-regel-hinweis" }, h("strong", {}, "Regel verletzt: "), verletzt.map((r) => r.text).join(" · "), h("span", { class: "leise" }, " – nur ein Hinweis, nichts ist blockiert.")) : null);
    // Erklärung zum Vorschlag – immer passend zum aktuellen Entwurf berechnet
    if (!vorschlag) return ersetze(erklaerung, bewertenFragen ? bewertenFrage(kurs) : null);
    const pr = vorschlag.pr;
    const d = auswerten(pr, sr.positionenAus(pr, belegung), true);
    const hart = pr.hart.filter((r) => !r.aus);
    const empf = pr.empf.filter((r) => !r.aus);
    const nameVon = (p) => pr.namen[p];
    const zeile = (text, personen) =>
      h("li", {}, h("button", { type: "button", class: "sp-erklaerung-zeile", disabled: !personen.length, onclick: () => hervorheben2(personen) }, text));
    const ohneRegeln = pr.hart.concat(pr.empf).filter((r) => r.aus);
    ersetze(
      erklaerung,
      h(
        "div",
        { class: "sp-erklaerung-karte" },
        h("div", { class: "sp-erklaerung-kopf" }, h("strong", {}, "Vorschlag"), h("span", { class: "entwurf-hinweis" }, "Entwurf – noch nicht gespeichert")),
        h(
          "ul",
          {},
          zeile(hart.length ? (d.hartVerletzt.length ? `${d.hartVerletzt.length} von ${hart.length} harten Regeln verletzt (von Hand geändert).` : `Alle ${hart.length} harten Regeln eingehalten.`) : "Keine harten Regeln.", (d.hartVerletzt.length ? d.hartVerletzt : hart).flatMap((r) => r.p)),
          empf.length ? zeile(`Empfehlungen: ${empf.length - d.empfOffen.length} von ${empf.length} berücksichtigt.`, d.empfOffen.flatMap((r) => r.p)) : null,
          d.wunsch.gesamt
            ? zeile(`Wünsche: ${d.wunsch.erfuellt} von ${d.wunsch.gesamt} erfüllt, ` + (d.wunsch.ohne.length ? `${d.wunsch.ohne.length} ${d.wunsch.ohne.length === 1 ? "Person" : "Personen"} ohne erfüllten Wunsch.` : "alle Personen haben mindestens einen Wunsch erfüllt."), d.wunsch.ohne)
            : null,
          zeile(d.wiederholt.length ? `Wiederholte Nachbarn: ${d.wiederholt.length} ${d.wiederholt.length === 1 ? "Paar" : "Paare"} (${d.wiederholt.map(([a, b]) => `${nameVon(a)} und ${nameVon(b)}`).join("; ")})` : "Wiederholte Nachbarn: keine.", d.wiederholt.flat()),
          ohneRegeln.length ? h("li", { class: "klein leise" }, `Ohne diese Regel erstellt: ${ohneRegeln.map((r) => r.text).join(" · ")}`) : null,
          // Teil J: ruhige Rückmeldung zur Mischung; „ohne Angabe“ öffnet „Angaben schnell setzen“
          pr.mischen && (pr.mischen.geschlecht || pr.mischen.niveau)
            ? (() => {
                const b = mischBericht(pr, sr.positionenAus(pr, belegung));
                return h(
                  "li",
                  { class: "klein" },
                  `Gemischt: ${b.gemischt} von ${b.tische} ${b.tische === 1 ? "Tisch" : "Tischen"}`,
                  b.ohneAngabe ? [" · ", h("button", { type: "button", class: "textlink textlink-leise", onclick: () => (location.hash = `#/kurse/${kurs.id}/schueler/angaben`) }, `${b.ohneAngabe} ohne Angabe`)] : null
                );
              })()
            : null
        ),
        h(
          "div",
          { class: "aktionen" },
          lesen ? null : knopfHaupt("Als Sitzplan übernehmen", () => speichern(), { symbolName: "diskette" }),
          textlink("Neuer Vorschlag", () => vorschlagErstellen(vorschlag.optionen, vorschlag.ohneRegeln), { pfeil: false }),
          vorschlagVerlauf.length > 1 ? textlink("Zurück zum vorherigen Vorschlag", () => zurueckZumVorigen(), { pfeil: false, klasse: "textlink-leise" }) : null,
          textlink("Erklärung schließen", () => ((vorschlag = null), zeichne()), { pfeil: false, klasse: "textlink-leise" })
        )
      )
    );
  }

  function hervorheben2(personIds) {
    const pr = vorschlag && vorschlag.pr;
    hervor = new Set(personIds.map((p) => (typeof p === "number" && pr ? pr.personen[p] : p)));
    clearTimeout(hervorTimer);
    zeichne();
    hervorTimer = setTimeout(() => ((hervor = new Set()), zeichne()), 2500);
  }

  // ---------- Vorschlag ----------
  function vorschlagPopup() {
    const z0 = tresor.daten();
    const optionen = { fixiertBehalten: true, frei: "gleichmaessig", abwechslung: sr.abwechslungStandard(z0), ...(vorschlag ? vorschlag.optionen : {}) };
    const anzahlFix = Object.keys(belegung).filter((pl) => fixiert.has(pl)).length;
    const popup = oeffnePopup({ kicker: kurs.name, titel: "Vorschlag erstellen" });
    anhaengen(
      popup.koerper,
      h("p", { class: "klein leise" }, "Die App verteilt nach deinen Regeln und Wünschen. Das Ergebnis ist ein Entwurf – mit „Als Sitzplan übernehmen“ gilt er ab heute, auch in Schnellbewertung und Listen."),
      schalter(`Fixierte Plätze behalten (${anzahlFix})`, optionen.fixiertBehalten, (an) => (optionen.fixiertBehalten = an), { hilfe: "Fixieren: Platz antippen → „Fixieren“ (Stecknadel)." }),
      h("span", { class: "feld-name" }, "Freie Plätze verteilen"),
      chipAuswahl([["gleichmaessig", "gleichmäßig verteilt"], ["hinten", "eher hinten"], ["rand", "eher am Rand"]], optionen.frei, (w) => (optionen.frei = w), { klasse: "chips-klein" }),
      h("span", { class: "feld-name" }, "Abwechslung: frühere Nachbarn möglichst trennen"),
      chipAuswahl([[0, "aus"], [1, "letzter Plan"], [2, "letzte 2 Pläne"]], Number(optionen.abwechslung), (w) => (optionen.abwechslung = w), { klasse: "chips-klein" }),
      // Teil J: Mischungen (nach den Regeln, vor dem Zufall). Ohne eine einzige Angabe ausgegraut.
      (() => {
        const angaben = sr.mischAngaben(z0, kurs.id, m.mitgliederVon(z0, kurs.id).map((p) => p.id));
        const hatG = angaben.geschlecht.some(Boolean);
        const hatN = angaben.niveau.some(Boolean);
        optionen.mischen = { geschlecht: hatG && !!(optionen.mischen || {}).geschlecht, niveau: hatN && !!(optionen.mischen || {}).niveau };
        return [
          schalter("Jungen und Mädchen gemischt", optionen.mischen.geschlecht, (an) => (optionen.mischen.geschlecht = an), { gesperrt: !hatG, hilfe: hatG ? "" : "Erst Angaben setzen" }),
          schalter("E- und G-Kurs gemischt", optionen.mischen.niveau, (an) => (optionen.mischen.niveau = an), { gesperrt: !hatN, hilfe: hatN ? "" : "Erst Angaben setzen" }),
          !hatG || !hatN ? textlink("Angaben schnell setzen", () => (popup.schliessen(), (location.hash = `#/kurse/${kurs.id}/schueler/angaben`)), { pfeil: true, klasse: "textlink-leise" }) : null,
        ];
      })()
    );
    anhaengen(popup.fuss, knopfHaupt("Vorschlag erstellen", () => (popup.schliessen(), vorschlagErstellen(optionen, new Set())), { symbolName: "sitzplaene" }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  async function vorschlagErstellen(optionen, ohneRegeln) {
    const z0 = tresor.daten();
    const pr = sr.problemBauen(z0, kurs.id, raum, { belegung, ...optionen, ohneRegeln });
    const gruende = machbarkeit(pr);
    if (gruende.length) return unerfuellbar(gruende, optionen, ohneRegeln, pr);
    rechnet = true;
    zeichne();
    let e;
    try {
      e = await vorschlagBerechnen(pr, { seed: Math.floor(Math.random() * 2 ** 31) + 1, zeitMs: 1500 });
    } catch (f) {
      protokolliere("Sitzplan-Vorschlag", f); // ohne Namen und Regeln
      rechnet = false;
      zeichne();
      return meldung("Der Vorschlag hat nicht geklappt. Bitte noch einmal versuchen.", { fehler: true });
    }
    rechnet = false;
    if (!ziel.isConnected) return;
    const d = auswerten(pr, e.pos, true);
    if (d.hartVerletzt.length) {
      zeichne();
      return unerfuellbar(d.hartVerletzt.map((r) => ({ regeln: [r.id], text: `Keine Verteilung gefunden, bei der diese Regel eingehalten ist: ${r.text}` })), optionen, ohneRegeln, pr);
    }
    belegung = sr.belegungAus(pr, e.pos);
    vorschlag = { pr, optionen, ohneRegeln };
    vorschlagVerlauf.push({ belegung: { ...belegung }, vorschlag });
    if (vorschlagVerlauf.length > 6) vorschlagVerlauf.shift();
    zeichne();
  }

  function zurueckZumVorigen() {
    if (vorschlagVerlauf.length < 2) return;
    vorschlagVerlauf.pop();
    const vorher = vorschlagVerlauf[vorschlagVerlauf.length - 1];
    belegung = { ...vorher.belegung };
    vorschlag = vorher.vorschlag;
    zeichne();
  }

  function unerfuellbar(gruende, optionen, ohneRegeln, pr) {
    const popup = oeffnePopup({ kicker: "Vorschlag", titel: "Harte Regeln nicht erfüllbar" });
    anhaengen(
      popup.koerper,
      h("p", {}, "Die App erstellt keinen Vorschlag, der eine harte Regel verletzt. Woran es liegt:"),
      h(
        "ul",
        { class: "liste" },
        gruende.map((g) =>
          h(
            "li",
            {},
            h("span", {}, g.text),
            textlink("Ohne diese Regel versuchen", () => (popup.schliessen(), vorschlagErstellen(optionen, new Set([...ohneRegeln, ...g.regeln]))), { pfeil: false, klasse: "textlink-leise" })
          )
        )
      ),
      h("p", { class: "klein leise" }, "„Ohne diese Regel“ gilt nur für diesen Vorschlag – die Regel bleibt gespeichert.")
    );
    anhaengen(popup.fuss, textlink("Schließen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  // ---------- Bedienung ----------
  function setzen(platzId, personId, vonPlatz = null) {
    const vorher = platzId ? belegung[platzId] : null;
    // Person von ihrem bisherigen Platz nehmen
    for (const [pl, pid] of Object.entries(belegung)) if (pid === personId) delete belegung[pl];
    if (!platzId) return;
    belegung[platzId] = personId;
    // Ziel war belegt: tauschen (oder nach „Ohne Platz“, wenn die Person von dort kam)
    if (vorher && vorher !== personId && vonPlatz) belegung[vonPlatz] = vorher;
  }

  function platzPopup(platz, el) {
    const e = mitEntwurf();
    const popup = oeffnePopup({ kicker: platz.person ? "Platz" : "Freier Platz", titel: platz.person ? platz.person.anzeige : "Wer sitzt hier?", anker: el });
    popup.koerper.append(
      e.ohnePlatz.length
        ? h(
            "div",
            { class: "chips chips-klein" },
            e.ohnePlatz.map((p) =>
              h("button", { type: "button", class: `kurs-chip kf-${kurs.farbe}`, onclick: () => (setzen(platz.id, p.id), popup.schliessen(), zeichne()) }, p.anzeige)
            )
          )
        : h("p", { class: "klein leise" }, "Niemand ohne Platz.")
    );
    anhaengen(
      popup.fuss,
      platz.person
        ? textlink(fixiert.has(platz.id) ? "Fixierung lösen" : "Fixieren", async () => {
            popup.schliessen();
            const an = !fixiert.has(platz.id);
            try {
              await tresor.aendern((d) => void sr.fixierungSetzen(d, kurs.id, raum.id, platz.id, an));
            } catch (f) {
              protokolliere("Fixieren", f);
              return meldung("Das hat nicht geklappt.", { fehler: true });
            }
            meldung(an ? "Fixiert – bleibt beim Vorschlag an diesem Platz." : "Fixierung gelöst.");
            zeichne();
          }, { pfeil: false, symbolName: "nadel" })
        : null,
      platz.person ? textlink("Platz frei lassen", () => (delete belegung[platz.id], popup.schliessen(), zeichne()), { pfeil: false, symbolName: "loeschen", klasse: "textlink-warnung" }) : null,
      platz.person ? textlink("Schülerseite", () => (popup.schliessen(), (location.hash = `#/schueler/${platz.person.id}`))) : null
    );
  }

  function zufaellig() {
    const e = mitEntwurf();
    const mischen = (a) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const frei = mischen([...e.frei]);
    const personen = mischen(e.ohnePlatz.map((p) => p.id));
    if (!personen.length) return meldung("Alle haben schon einen Platz.");
    if (!frei.length) return meldung("Es ist kein Platz mehr frei.");
    personen.slice(0, frei.length).forEach((pid, n) => (belegung[frei[n]] = pid));
    zeichne();
  }

  function leerenPopup() {
    const popup = oeffnePopup({ kicker: "Sitzplan", titel: "Alle Plätze leeren?" });
    popup.koerper.append(h("p", {}, "Alle Personen kommen nach „Ohne Platz“. Das ist nur ein Entwurf – gespeichert wird erst mit „Sitzplan speichern“."));
    anhaengen(popup.fuss, knopfHaupt("Alle Plätze leeren", () => ((belegung = {}), popup.schliessen(), zeichne()), { symbolName: "loeschen" }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  /** „Sitzplan speichern“ – bei verletzten harten Regeln mit kurzer Rückfrage (nichts wird blockiert). */
  function speichern() {
    const verletzt = verletzteRegeln();
    if (!verletzt.length) return wirklichSpeichern();
    return new Promise((fertig) => {
      let entschieden = false;
      const popup = oeffnePopup({ kicker: "Sitzplan", titel: "Trotzdem speichern?", beimSchliessen: () => !entschieden && fertig(false) });
      anhaengen(popup.koerper, h("p", {}, "Diese harten Regeln sind im Entwurf verletzt:"), h("ul", { class: "liste" }, verletzt.map((r) => h("li", {}, r.text))));
      anhaengen(
        popup.fuss,
        knopfHaupt("Trotzdem speichern", async () => {
          entschieden = true;
          const ok = await wirklichSpeichern();
          popup.schliessen();
          fertig(ok);
        }),
        textlink("Weiter bearbeiten", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
      );
    });
  }

  async function wirklichSpeichern() {
    try {
      await tresor.aendern((d) => void neueVersion(d, kurs.id, raum.id, belegung, jetzt()));
    } catch (fehler) {
      protokolliere("Sitzplan speichern", fehler);
      meldung("Das hat nicht geklappt. Dein Entwurf ist noch da.", { fehler: true });
      return false;
    }
    entwurfErledigt();
    stand = sitzplanFuer(kurs.id, { raum: raum.id, ausweichen: false });
    basis = JSON.stringify(ausErgebnis(stand));
    belegung = ausErgebnis(stand);
    meldung("Sitzplan gespeichert.");
    vorschlag = null;
    vorschlagVerlauf.length = 0;
    bewertenFragen = !!bisherigeVersion(tresor.daten(), kurs.id, raum.id);
    zeichne();
    return true;
  }

  function versionenPopup() {
    const d = tresor.daten();
    const sp = d.sitzplaene.find((s) => s.kurs === kurs.id && s.raum === raum.id);
    if (!sp) return;
    const popup = oeffnePopup({ kicker: `${kurs.name} · ${raum.name}`, titel: "Versionen" });
    const liste = [...sp.versionen].reverse();
    popup.koerper.append(
      h(
        "ul",
        { class: "liste" },
        liste.map((v, n) => {
          const zeit = new Date(v.gespeichert);
          return h(
            "li",
            {},
            h("span", {}, `${datumMitTag(zeit)}, ${uhrzeit(zeit)} Uhr`, h("br"), h("span", { class: "klein leise" }, n === 0 ? "aktuell gültig" : `${Object.keys(v.belegung).length} Plätze belegt`)),
            textlink("Ansehen", () => versionAnsehen(v, n === 0))
          );
        })
      )
    );
  }

  function versionAnsehen(v, istAktuell) {
    const ergebnis = sitzplanFuer(kurs.id, { raum: raum.id, version: v.id });
    const zeit = new Date(v.gespeichert);
    const popup = oeffnePopup({ kicker: `Version vom ${datumMitTag(zeit)}, ${uhrzeit(zeit)} Uhr`, titel: kurs.name, breit: true });
    popup.koerper.append(
      sitzplanAnsicht(ergebnis, { modus: "anzeige", kursFarbe: kurs.farbe }),
      ergebnis.ohnePlatz.length ? h("p", { class: "klein leise" }, `Ohne Platz: ${ergebnis.ohnePlatz.map((p) => p.anzeige).join(", ")}`) : null
    );
    if (!lesen && !istAktuell)
      anhaengen(
        popup.fuss,
        knopfHaupt("Als neuen Entwurf übernehmen", () => {
          belegung = bereinigen(ausErgebnis(ergebnis));
          popup.schliessen();
          meldung("Als Entwurf übernommen – noch nicht gespeichert.");
          zeichne();
        })
      );
  }

  // ---------- Ziehen ----------
  if (!lesen)
    ziehenAktivieren(flaeche, {
      greifbar: ".sp-platz.besetzt, .namenskarte[data-ziehen]",
      beginnen(el) {
        const person = el.dataset.person;
        if (!person) return null;
        return { person, von: el.dataset.platz || null };
      },
      ablegen({ person, von }, _x, _y, ziel) {
        if (!ziel) return zeichne();
        if (ziel.dataset.ablage === "ohne") {
          if (von) delete belegung[von];
        } else if (ziel.dataset.platz && ziel.dataset.platz !== von) setzen(ziel.dataset.platz, person, von);
        zeichne();
      },
      abbrechen: () => zeichne(),
    });

  zeichne();
  if (geparkt) meldung("Dein Entwurf ist wieder da – noch nicht gespeichert.");
}
