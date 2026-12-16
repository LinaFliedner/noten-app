// Notenrechner (Werkzeuge): Bepunktung planen (AFB I/II/III, Aufgaben, Englisch-Anteile) und Punkte → Note.
// Rechnen nur über js/speicher/notenrechner.js. Gearbeitet wird an einem Entwurf im Arbeitsspeicher;
// gespeichert wird erst mit „Speichern“ (verschlüsselt, Teil der Sicherung). Keine Schülerdaten.
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, schalter, chipAuswahl } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import { jetzt } from "../kern/zeit.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import * as m from "../speicher/modell.js";
import * as tresor from "../speicher/tresor.js";
import * as nr from "../speicher/notenrechner.js";
import * as korr from "../speicher/korrekturen.js";
import { druckenHoch } from "../funktionen/druckhoch.js";
import { wordTabelleKopieren, wordEinstellungen } from "../funktionen/wordtabelle.js";

// Entwurf bleibt beim Seitenwechsel erhalten, wird beim Sperren verworfen
let entwurf = null;
tresor.beiSperre(() => (entwurf = null));

const heuteIso = () => m.isoDatum(jetzt());
const komma = (x) => (x === null || x === undefined ? "–" : String(Math.round(x * 100) / 100).replace(".", ","));
const alsZahl = (v) => {
  const t = String(v).trim().replace(",", ".");
  return t === "" || Number.isNaN(Number(t)) ? null : Number(t);
};
const zahlFeld = (wert, beiEingabe, attr = {}) => {
  const f = eingabe("text", wert === null || wert === undefined ? "" : komma(wert), { inputmode: "decimal", autocomplete: "off", ...attr });
  f.addEventListener("input", () => beiEingabe(alsZahl(f.value), f));
  return f;
};
/** Feld für Punkte: nur ganze Zahlen (Grundregel des Notenrechners); beim Verlassen gerundet angezeigt. */
const punkteFeld = (wert, beiEingabe, attr = {}) => {
  const f = zahlFeld(wert, (w, el) => beiEingabe(w === null ? null : Math.max(0, Math.round(w)), el), { inputmode: "numeric", ...attr });
  f.addEventListener("blur", () => {
    const w = alsZahl(f.value);
    if (w !== null) f.value = String(Math.max(0, Math.round(w)));
  });
  return f;
};

export async function zeigeNotenrechner(ziel, { param } = {}) {
  const z = tresor.daten();
  if (param) {
    const gespeichert = (z.notenrechner || []).find((p) => p.id === param);
    if (gespeichert && (!entwurf || entwurf.id !== param)) entwurf = structuredClone(gespeichert);
  }
  // Weiterarbeiten (Teil D): Entwurf der letzten Sitzung – verschlüsselt, nur auf diesem Gerät
  if (!entwurf) {
    let gemerkt = null;
    try {
      gemerkt = await tresor.geraetWertLesen("notenrechner-entwurf");
    } catch {
      gemerkt = null;
    }
    if (gemerkt && gemerkt.planung && (!param || gemerkt.planung.id === param)) {
      entwurf = gemerkt.planung;
      reiterWahl = gemerkt.reiter || reiterWahl;
    } else entwurf = nr.neuePlanung({ id: m.neueId() });
  }
  const p = entwurf;
  // Ältere Planungen ohne Angaben zum Schreibteil: Standardwerte ergänzen
  p.englisch = { ...nr.neuePlanung({ sekII: p.sekII }).englisch, ...(p.englisch || {}) };
  const gespeichert = (z.notenrechner || []).some((x) => x.id === p.id);

  // ---------- Bereiche, die sich beim Tippen neu berechnen (die Eingabefelder bleiben stehen) ----------
  const afbBereich = h("div", {});
  const afbHinweis = h("div", { class: "nr-hinweis" });
  const aufgabenBereich = h("div", {});
  const englischBereich = h("section", { class: "karte nr-karte" });
  const schluesselBereich = h("div", {});
  const ergebnis = h("p", { class: "nr-ergebnis", role: "status", "aria-live": "polite" });
  const afbFelder = new Map();
  let erreicht = null;

  function merken() {
    clearTimeout(merkTakt);
    merkTakt = setTimeout(() => tresor.istEntsperrt() && tresor.geraetWertSchreiben("notenrechner-entwurf", { planung: p, reiter: reiterWahl }).catch(() => {}), 500);
  }
  ziel.setAttribute("data-kein-entwurf", "");

  function neuRechnen() {
    merken();
    // AFB-Punkte: berechnete Werte in die Felder, die gerade nicht bearbeitet werden
    const plan = nr.afbPlan(p);
    for (const zl of plan.zeilen) {
      const f = afbFelder.get(zl.id);
      if (f && document.activeElement !== f.punkte) f.punkte.value = zl.soll === null ? "" : komma(zl.soll);
    }
    if (document.activeElement !== gesamtFeld) gesamtFeld.value = p.gesamt === null ? "" : komma(p.gesamt);
    zeichneAfbStand(plan);
    zeichneAufgabenSumme();
    zeichneEnglisch(false);
    zeichneSchluessel();
    zeigeErgebnis();
  }

  // ---------- Kopf ----------
  const titelFeld = eingabe("text", p.titel, { placeholder: "z. B. Klassenarbeit 2 · 8A Englisch", autocomplete: "off", maxlength: "80" });
  titelFeld.addEventListener("input", () => ((p.titel = titelFeld.value), merken()));
  const gesamtFeld = punkteFeld(p.gesamt, (w) => ((p.gesamt = w === null ? null : nr.ganz(Math.max(0, w))), neuRechnen()), { class: "nr-gross", "aria-label": "Gesamtpunktzahl", placeholder: "z. B. 60" });

  const anzahl = (z.notenrechner || []).length;
  const reiterLeiste = h(
    "nav",
    { class: "kurs-reiter nr-reiter", "aria-label": "Bereiche des Notenrechners" },
    REITER.map(([r, text]) => h("button", { type: "button", class: "kurs-reiter-tab", "data-reiter": r, onclick: () => reiterZeigen(r) }, r === "gespeichert" && anzahl ? `${text} (${anzahl})` : text))
  );
  anhaengen(
    ziel,
    h(
      "div",
      { class: "seitenkopf" },
      ueberschrift("Werkzeuge", "Notenrechner"),
      h("div", { class: "aktionen" }, textlink("Neue Planung", () => neu(), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }), knopfHaupt(gespeichert ? "Speichern" : "Planung speichern", () => speichern(), { symbolName: "diskette" }))
    ),
    h(
      "section",
      { class: "karte nr-karte nr-kopf" },
      feld("Titel (optional)", titelFeld),
      h(
        "div",
        { class: "nr-kopf-zeile" },
        h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Stufe"), chipAuswahl([["sek1", "Sek I"], ["sek2", "Sek II"]], p.sekII ? "sek2" : "sek1", (w) => {
          p.sekII = w === "sek2";
          p.tendenzen = !p.sekII;
          p.englisch.inhalt = null; // wieder Standard der Schule (40 / 60)
          p.englisch.jahrgang = p.sekII ? "sek2" : p.englisch.jahrgang === "sek2" ? "5-6" : p.englisch.jahrgang;
          zeichneAlles();
        }, { beschriftung: "Stufe", klasse: "chips-klein" })),
        feld("Gesamtpunktzahl", gesamtFeld, "Oder im Reiter „Bepunktung“ die Punkte einer Kategorie eintippen."),
      ),
    ),
    reiterLeiste
  );
  // Reiter (Nachtrag): die Blöcke einzeln, damit die Seite ruhig bleibt. Alle Teile bleiben im Hintergrund aktuell.
  const tafeln = {
    bepunktung: h(
      "div",
      { class: "kurs-reiter-inhalt" },
      h("section", { class: "karte nr-karte" }, ueberschrift("Anforderungsbereiche", "Bepunktung nach AFB", "h2"), afbBereich, afbHinweis),
      h("section", { class: "karte nr-karte" }, ueberschrift("Aufgaben", "Punkte je Aufgabe", "h2"), aufgabenBereich),
      h("div", { class: "aktionen" }, textlink("Als Aufgaben in eine Korrektur übernehmen", () => inKorrektur(), { symbolName: "korrekturen", pfeil: false }))
    ),
    englisch: h("div", { class: "kurs-reiter-inhalt" }, englischBereich),
    schluessel: h(
      "div",
      { class: "kurs-reiter-inhalt" },
      h(
      "section",
      { class: "karte nr-karte" },
      h(
        "div",
        { class: "nr-kopf-zeile" },
        ueberschrift("Punkte → Note", "Notenschlüssel", "h2"),
        h(
          "div",
          { class: "aktionen" },
          textlink("Für Word kopieren", () => (p.gesamt === null ? meldung("Bitte zuerst die Gesamtpunktzahl eintragen.") : wordTabelleKopieren(nr.wordZeilen(tresor.daten(), p), wordEinstellungen(tresor.daten()))), { symbolName: "kopieren", pfeil: false, klasse: "textlink-leise" }),
          textlink("PDF", () => pdf(), { symbolName: "datei", pfeil: false, klasse: "textlink-leise" })
        )
      ),
      p.sekII ? null : schalter("Tendenzen (+ / −)", p.tendenzen, (an) => ((p.tendenzen = an), zeichneSchluessel(), zeigeErgebnis())),
      h(
        "div",
        { class: "nr-erreicht" },
        feld("Erreichte Punkte", punkteFeld(erreicht, (w) => ((erreicht = w), zeigeErgebnis()), { "aria-label": "Erreichte Punkte", placeholder: "z. B. 41" })),
        ergebnis
      ),
      schluesselBereich,
      h("p", { class: "klein leise" }, "Grundlage ist der Notenschlüssel der Schule (oder deine eigene Vorlage aus den Korrekturen). Punktgrenzen kaufmännisch auf ganze Punkte gerundet – wie in der Korrektur.")
      )
    ),
    gespeichert: h("div", { class: "kurs-reiter-inhalt" }, gespeichertListe(z)),
  };
  anhaengen(ziel, Object.values(tafeln));
  function reiterZeigen(r) {
    reiterWahl = r;
    merken();
    for (const [id, el] of Object.entries(tafeln)) el.hidden = id !== r;
    for (const b of reiterLeiste.querySelectorAll("button")) b.setAttribute("aria-current", b.dataset.reiter === r ? "page" : "false");
  }

  // ---------- AFB ----------
  function zeichneAfb() {
    afbFelder.clear();
    ersetze(
      afbBereich,
      h(
        "div",
        { class: "nr-tabelle nr-afb" },
        h("span", { class: "nr-th" }, "AFB"),
        h("span", { class: "nr-th" }, "Anteil %"),
        h("span", { class: "nr-th" }, "Punkte"),
        h("span", { class: "nr-th" }, "aus Aufgaben"),
        p.afb.map((a) => {
          const prozent = zahlFeld(a.prozent, (w) => ((a.prozent = w === null ? 0 : Math.max(0, Math.min(100, w))), neuRechnen()), { "aria-label": `AFB ${a.id} Anteil in Prozent`, class: "nr-klein" });
          const punkte = punkteFeld(null, (w) => {
            const g = nr.gesamtAusAfb(p, a.id, w);
            if (g !== null) p.gesamt = g;
            neuRechnen();
          }, { "aria-label": `AFB ${a.id} Punkte`, class: "nr-klein" });
          const ist = h("span", { class: "nr-ist" });
          afbFelder.set(a.id, { punkte, ist });
          return [h("span", { class: "nr-afb-name" }, `AFB ${a.id}`), prozent, punkte, ist];
        })
      )
    );
  }
  function zeichneAfbStand(plan) {
    const { ist, summe } = nr.afbIst(p);
    for (const zl of plan.zeilen) {
      const f = afbFelder.get(zl.id);
      if (!f) continue;
      const ok = zl.soll !== null && ist[zl.id] === zl.soll;
      ersetze(f.ist, h("span", { class: "nr-balken", "aria-hidden": "true" }, h("span", { class: "nr-balken-fuellung" + (ok ? " ok" : ""), style: `width:${zl.soll ? Math.min(100, (ist[zl.id] / zl.soll) * 100) : 0}%` })), `${komma(ist[zl.id])}${zl.soll !== null ? ` von ${komma(zl.soll)}` : ""}`);
    }
    ersetze(
      afbHinweis,
      plan.summeProzent !== 100 ? hinweis(`Die Anteile ergeben ${komma(plan.summeProzent)} % statt 100 %.`, { art: "hinweis-butter" }) : null,
      p.aufgaben.length && p.gesamt !== null ? h("p", { class: "klein leise" }, `In den Aufgaben verteilt: ${komma(summe)} von ${komma(p.gesamt)} Punkten.`) : null
    );
  }

  // ---------- Aufgaben ----------
  const summeAufgaben = h("p", { class: "klein nr-summe" });
  function zeichneAufgaben() {
    ersetze(
      aufgabenBereich,
      p.aufgaben.length
        ? h(
            "div",
            { class: "nr-tabelle nr-aufgaben" },
            h("span", { class: "nr-th" }, "Aufgabe"),
            h("span", { class: "nr-th" }, "AFB"),
            h("span", { class: "nr-th" }, "Punkte"),
            h("span", { class: "nr-th" }),
            p.aufgaben.map((a, i) => {
              const name = eingabe("text", a.name, { autocomplete: "off", "aria-label": `Aufgabe ${i + 1}: Name`, maxlength: "40" });
              name.addEventListener("input", () => (a.name = name.value));
              return [
                name,
                chipAuswahl(nr.AFB, a.afb, (w) => ((a.afb = w), neuRechnen()), { beschriftung: `Aufgabe ${i + 1}: AFB`, klasse: "chips-klein nr-afb-wahl" }),
                punkteFeld(a.punkte, (w) => ((a.punkte = w === null ? null : nr.ganz(Math.max(0, w))), neuRechnen()), { "aria-label": `Aufgabe ${i + 1}: Punkte`, class: "nr-klein" }),
                h("button", { type: "button", class: "symbolknopf", "aria-label": `Aufgabe ${i + 1} entfernen`, onclick: () => (p.aufgaben.splice(i, 1), zeichneAufgaben(), neuRechnen()) }, symbol("schliessen")),
              ];
            })
          )
        : h("p", { class: "klein leise" }, "Noch keine Aufgaben. Lege Aufgaben an und ordne sie einem AFB zu – oben siehst du dann, ob die Verteilung passt."),
      summeAufgaben,
      h("div", { class: "aktionen" }, textlink("Aufgabe", () => (p.aufgaben.push({ id: m.neueId(), name: String(p.aufgaben.length + 1), afb: "I", punkte: null }), zeichneAufgaben(), neuRechnen()), { symbolName: "hinzufuegen", pfeil: false }))
    );
    zeichneAufgabenSumme();
  }
  function zeichneAufgabenSumme() {
    const { summe } = nr.afbIst(p);
    summeAufgaben.textContent = p.aufgaben.length ? `Summe der Aufgaben: ${komma(summe)}${p.gesamt !== null ? ` von ${komma(p.gesamt)}` : ""} Punkten` : "";
  }

  // ---------- Englisch: Schreibteil nach der verbindlichen Tabelle der Schule ----------
  function zeichneEnglisch(ganz = true) {
    if (!ganz && englischBereich.querySelector(".nr-englisch-werte")) return zeigeSchreiben();
    const e = p.englisch;
    const restFeld = punkteFeld(e.rest, (w) => ((e.rest = w === null ? null : nr.ganz(Math.max(0, w))), zeigeSchreiben()), { class: "nr-kompakt-zahl", "aria-label": "Punkte der anderen Aufgaben", placeholder: "P." });
    // Teil E: eine schlanke Eingabezeile, keine Erklärtexte; das Ergebnis erscheint erst nach der Eingabe
    ersetze(
      englischBereich,
      ueberschrift("Englisch", "Schreibanteil", "h3"),
      h(
        "div",
        { class: "nr-zeile-kompakt" },
        p.sekII
          ? h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Anteil"), zahlFeld(e.prozentSek2, (w) => ((e.prozentSek2 = w), zeigeSchreiben()), { class: "nr-kompakt-zahl", "aria-label": "Anteil Schreibteil in Prozent", placeholder: "%" }), h("span", {}, "%"))
          : h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Kurs"), jahrgangsListe()),
        h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Andere Aufgaben"), restFeld, h("span", {}, "P."))
      ),
      h(
        "div",
        { class: "nr-ergebnis-block" },
        h("div", { class: "nr-englisch-werte", role: "status", "aria-live": "polite" }),
        h(
          "div",
          { class: "nr-schreiben" },
          h(
            "div",
            { class: "nr-kopf-zeile" },
            h(
              "div",
              { class: "nr-inhalt-wahl" },
              // Standard der Schule (Inhalt 40 % / Sprache 60 %); „ändern“ erlaubt eine Abweichung nur für diese Arbeit
              e.inhalt === null || e.inhalt === undefined
                ? [h("p", { class: "nr-wert" }, `Inhalt ${nr.inhaltStandard(p)} % · Sprache ${100 - nr.inhaltStandard(p)} %`), textlink("ändern", () => ((e.inhalt = nr.inhaltStandard(p)), zeichneEnglisch(true)), { symbolName: "bearbeiten", pfeil: false, klasse: "textlink-leise" })]
                : [
                    h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Inhalt"), zahlFeld(e.inhalt, (w) => ((e.inhalt = w === null ? 0 : Math.max(0, Math.min(100, w))), zeigeSchreiben()), { class: "nr-kompakt-zahl", "aria-label": "Anteil Inhalt in Prozent" }), h("span", {}, "%")),
                    textlink(`Standard ${nr.inhaltStandard(p)} / ${100 - nr.inhaltStandard(p)}`, () => ((e.inhalt = null), zeichneEnglisch(true)), { symbolName: "wiederherstellen", pfeil: false, klasse: "textlink-leise" }),
                  ]
            ),
            h("div", { class: "nr-schreiben-werte" })
          )
        )
      ),
      p.sekII ? null : tabelleSchule()
    );
    zeigeSchreiben();
  }
  /** Auswahlliste: eine Zeile je Jahrgang (ab Klasse 8 getrennt nach G- und E-Kurs). */
  function jahrgangsListe() {
    const e = p.englisch;
    const optionen = [];
    for (const j of nr.JAHRGAENGE_SCHREIBEN) {
      const name = `Klasse ${j === "5-6" ? "5–6" : j}`;
      if (nr.mitKursWahl(j)) for (const k of ["G", "E"]) optionen.push([`${j}|${k}`, `${name} · ${k}-Kurs · ${nr.SCHREIBANTEIL[j][k]} %`]);
      else optionen.push([`${j}|G`, `${name} · ${nr.SCHREIBANTEIL[j].G} %`]);
    }
    const aktuell = `${e.jahrgang}|${nr.mitKursWahl(e.jahrgang) ? e.kurs : "G"}`;
    const wahl = h("select", { class: "nr-auswahl-kompakt", "aria-label": "Jahrgang und Kurs" }, optionen.map(([w, t]) => h("option", { value: w, selected: w === aktuell }, t)));
    wahl.addEventListener("change", () => {
      const [j, k] = wahl.value.split("|");
      e.jahrgang = j;
      e.kurs = k;
      zeichneEnglisch(true);
    });
    return wahl;
  }
  function zeigeSchreiben() {
    const r = nr.englischRechnung(p);
    const block = englischBereich.querySelector(".nr-ergebnis-block");
    const werte = englischBereich.querySelector(".nr-englisch-werte");
    const teil = englischBereich.querySelector(".nr-schreiben-werte");
    // Vor der Eingabe keine leere Ergebnisfläche und kein Hinweistext
    if (block) block.hidden = r.schreiben === null;
    if (werte)
      ersetze(
        werte,
        r.schreiben === null
          ? null
          : h(
              "p",
              { class: "nr-ergebnis nr-ergebnis-zeile" },
              "Schreibteil ",
              h("strong", { class: "nr-note-gross" }, `${komma(r.schreiben)} P.`),
              h("span", { class: "leise" }, ` · ${komma(r.prozent)} % · gesamt ${komma(r.gesamt)} P.`),
              p.gesamt !== r.gesamt ? [" ", textlink("oben übernehmen", () => ((p.gesamt = r.gesamt), neuRechnen()), { pfeil: false, klasse: "textlink-leise" })] : null
            )
      );
    if (teil)
      ersetze(
        teil,
        r.schreiben === null
          ? null
          : h(
              "ul",
              { class: "liste" },
              h("li", {}, h("span", {}, `Inhalt (${komma(r.inhaltProzent)} %)`), h("span", { class: "wert" }, `${komma(r.inhalt)} P.`)),
              h("li", {}, h("span", {}, `Sprache / Darstellung (${komma(r.spracheProzent)} %)`), h("span", { class: "wert" }, `${komma(r.sprache)} P.`)),
              h("li", { class: "nr-unterpunkt" }, h("span", {}, "· Wortschatz"), h("span", { class: "wert" }, `${komma(r.wortschatz)} P.`)),
              h("li", { class: "nr-unterpunkt" }, h("span", {}, "· Grammatik"), h("span", { class: "wert" }, `${komma(r.grammatik)} P.`)),
              h("li", { class: "nr-unterpunkt" }, h("span", {}, "· Rechtschreibung / Zeichensetzung"), h("span", { class: "wert" }, `${komma(r.rechtschreibung)} P.`))
            )
      );
  }
  /** Die verbindliche Tabelle zum Nachsehen (gewählte Zeile markiert). */
  function tabelleSchule() {
    return h(
      "details",
      { class: "nr-tabelle-schule" },
      h("summary", { class: "klein" }, "Tabelle der Schule ansehen"),
      h(
        "table",
        { class: "nr-schluessel" },
        h("thead", {}, h("tr", {}, h("th", {}, "Klasse"), h("th", {}, "% G-Kurs"), h("th", {}, "% E-Kurs"), h("th", {}, "bei 100 P. Rest: G / E"))),
        h(
          "tbody",
          {},
          nr.JAHRGAENGE_SCHREIBEN.map((j) => {
            const z0 = nr.SCHREIBANTEIL[j];
            return h("tr", { class: j === p.englisch.jahrgang ? "nr-zeile-gewaehlt" : "" }, h("td", {}, j === "5-6" ? "5–6" : j), h("td", {}, `${z0.G} %`), h("td", {}, `${z0.E} %`), h("td", {}, `${nr.schreibteil(100, z0.G)} / ${nr.schreibteil(100, z0.E)}`));
          })
        )
      )
    );
  }

  // ---------- Notenschlüssel ----------
  function schluesselTabelle(druck = false) {
    const zeilen = nr.schluesselTabelle(tresor.daten(), p);
    return h(
      "table",
      { class: druck ? "druck-tabelle nr-druck" : "nr-schluessel" },
      h("thead", {}, h("tr", {}, h("th", {}, p.sekII ? "Punkte (Note)" : "Note"), h("th", {}, "Punkte"), h("th", {}, "ab %"))),
      h(
        "tbody",
        {},
        zeilen.map((zl) =>
          h(
            "tr",
            {},
            h("td", { class: "nr-note" }, String(zl.note)),
            h("td", {}, zl.abPunkte === null ? "–" : zl.bisPunkte !== null && zl.bisPunkte !== zl.abPunkte ? `${komma(zl.abPunkte)} – ${komma(zl.bisPunkte)}` : komma(zl.abPunkte)),
            h("td", { class: "leise" }, `${komma(zl.abProzent)} %`)
          )
        )
      )
    );
  }
  function zeichneSchluessel() {
    ersetze(schluesselBereich, p.gesamt === null ? h("p", { class: "klein leise" }, "Trage oben die Gesamtpunktzahl ein – dann erscheint hier der Notenschlüssel.") : schluesselTabelle());
  }
  function zeigeErgebnis() {
    const r = nr.noteFuerPunkte(tresor.daten(), p, erreicht);
    ersetze(ergebnis, r ? [h("strong", { class: "nr-note-gross" }, p.sekII ? `${r.note} Punkte` : `Note ${r.note}`), h("span", { class: "leise" }, ` · ${komma(r.prozent)} %`)] : erreicht !== null && p.gesamt ? h("span", { class: "leise" }, "Zwischen 0 und der Gesamtpunktzahl eintragen.") : "");
  }

  function zeichneAlles() {
    zeichneAfb();
    zeichneAufgaben();
    zeichneEnglisch(true);
    neuRechnen();
  }

  // ---------- Speichern, Liste, Neu ----------
  async function speichern() {
    p.geaendert = heuteIso();
    try {
      await tresor.aendern((d) => {
        d.notenrechner = d.notenrechner || [];
        const i = d.notenrechner.findIndex((x) => x.id === p.id);
        if (i >= 0) d.notenrechner[i] = structuredClone(p);
        else d.notenrechner.unshift(structuredClone(p));
      });
      meldung("Planung gespeichert.");
      location.hash = `#/notenrechner/${p.id}`;
    } catch (f) {
      protokolliere("Notenrechner speichern", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
  }
  function neu() {
    entwurf = nr.neuePlanung({ id: m.neueId(), sekII: p.sekII });
    entwurf.englisch.jahrgang = p.englisch.jahrgang;
    entwurf.englisch.kurs = p.englisch.kurs;
    if (location.hash === "#/notenrechner") neuZeichnenAnOrt();
    else location.hash = "#/notenrechner";
  }

  function pdf() {
    if (p.gesamt === null) return meldung("Bitte zuerst die Gesamtpunktzahl eintragen.");
    druckenHoch(
      h(
        "div",
        { class: "druck-seite" },
        h("h1", {}, p.titel || "Notenschlüssel"),
        h("p", {}, `${p.sekII ? "Sek II" : "Sek I"} · Gesamtpunktzahl ${komma(p.gesamt)}`),
        schluesselTabelle(true),
        p.aufgaben.length
          ? h(
              "table",
              { class: "druck-tabelle nr-druck" },
              h("thead", {}, h("tr", {}, h("th", {}, "Aufgabe"), h("th", {}, "AFB"), h("th", {}, "Punkte"))),
              h("tbody", {}, p.aufgaben.map((a) => h("tr", {}, h("td", {}, a.name), h("td", {}, a.afb), h("td", {}, komma(a.punkte)))))
            )
          : null,
        h("p", { class: "druck-fuss" }, "Erstellt mit Grade Garden – enthält keine Schülerdaten.")
      ),
      "",
      "Notenschlüssel"
    );
  }

  function inKorrektur() {
    const zd = tresor.daten();
    const aufgaben = nr.alsKorrekturAufgaben(p, () => "");
    if (!aufgaben.length) return meldung("Bitte zuerst Aufgaben mit Punkten anlegen.");
    const sj = m.aktivesSchuljahr(zd);
    const liste = sj ? korr.offeneKorrekturen(zd, sj.id).filter((l) => m.istSekII(m.kurs(zd, l.kurs)) === p.sekII) : [];
    const popup = oeffnePopup({ kicker: "Notenrechner", titel: "In welche Korrektur?" });
    const hatPunkte = (l) => Object.values(l.eintraege || {}).some((e) => e && e.korrektur && e.korrektur.punkte && Object.keys(e.korrektur.punkte).length);
    anhaengen(
      popup.koerper,
      h("p", { class: "klein" }, `${aufgaben.length} Aufgabe(n), zusammen ${komma(aufgaben.reduce((s, a) => s + a.max, 0))} Punkte. Vorhandene Aufgaben der Korrektur werden ersetzt.`),
      liste.length
        ? h(
            "div",
            { class: "menue-liste" },
            liste.map((l) => {
              const k = m.kurs(zd, l.kurs);
              const gesperrt = hatPunkte(l);
              return h(
                "button",
                { type: "button", class: "menue-eintrag", disabled: gesperrt, onclick: () => (popup.schliessen(), uebernehmen(l)) },
                h("span", { class: `kurs-punkt kf-${k.farbe}`, "aria-hidden": "true" }),
                h("span", {}, `${k.name} · ${l.titel}`, gesperrt ? h("small", { class: "leise" }, " – schon Aufgabenpunkte eingetragen") : null)
              );
            })
          )
        : h("p", { class: "liste-leer" }, `Keine offene Korrektur in ${p.sekII ? "Sek II" : "Sek I"}. Lege zuerst die Korrektur an.`)
    );
  }
  async function uebernehmen(l) {
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Übernehmen von Aufgaben aus dem Notenrechner");
      await tresor.aendern((d) => {
        const x = d.leistungen.find((y) => y.id === l.id);
        m.pruefeKursBeschreibbar(d, m.kurs(d, x.kurs));
        x.korrektur = { ...x.korrektur, aufgabenAn: true, aufgaben: nr.alsKorrekturAufgaben(p, m.neueId) };
      });
      meldung("Aufgaben übernommen.");
      location.hash = `#/korrekturen/${l.id}`;
    } catch (f) {
      protokolliere("Notenrechner übernehmen", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
  }

  zeichneAlles();
  reiterZeigen(reiterWahl);
}

const REITER = [
  ["bepunktung", "Bepunktung"],
  ["englisch", "Englisch"],
  ["schluessel", "Notenschlüssel"],
  ["gespeichert", "Gespeichert"],
];
let reiterWahl = "bepunktung";
let merkTakt = null;

function gespeichertListe(z) {
  const liste = z.notenrechner || [];
  if (!liste.length) return h("section", { class: "karte nr-karte" }, h("p", { class: "liste-leer" }, "Noch keine gespeicherten Planungen. Oben rechts: „Planung speichern“."));
  return h(
    "section",
    { class: "karte nr-karte nr-gespeichert" },
    ueberschrift("Notenrechner", "Gespeicherte Planungen", "h2"),
    h(
      "ul",
      { class: "liste" },
      liste.map((p) =>
        h(
          "li",
          {},
          h("a", { href: `#/notenrechner/${p.id}`, class: "textlink" }, p.titel || "Ohne Titel"),
          h(
            "span",
            { class: "wert klein leise" },
            `${p.sekII ? "Sek II" : "Sek I"} · ${p.gesamt === null ? "–" : `${String(p.gesamt).replace(".", ",")} P.`}${p.geaendert ? ` · ${m.datumDeutsch(p.geaendert)}` : ""} `,
            h("button", { type: "button", class: "symbolknopf", "aria-label": `${p.titel || "Planung"}: weitere Aktionen`, onclick: (ev) => aktionsMenue(ev.currentTarget, p.titel || "Planung", [{ text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => loeschenFragen(p) }]) }, symbol("mehr"))
          )
        )
      )
    )
  );
}

function loeschenFragen(p) {
  const popup = oeffnePopup({ kicker: "Notenrechner", titel: "Planung löschen?" });
  anhaengen(popup.koerper, h("p", {}, `„${p.titel || "Ohne Titel"}“ wird gelöscht. Korrekturen, in die du Aufgaben übernommen hast, bleiben unverändert.`));
  const knopf = knopfHaupt("Löschen", () => (popup.schliessen(), loeschen(p)), { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

async function loeschen(p) {
  try {
    await tresor.aendern((d) => void (d.notenrechner = (d.notenrechner || []).filter((x) => x.id !== p.id)));
    if (entwurf && entwurf.id === p.id) entwurf = null;
    meldung("Planung gelöscht.");
    location.hash = "#/notenrechner";
  } catch (f) {
    protokolliere("Notenrechner löschen", f);
  }
}
