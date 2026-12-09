// TPU-Auswertung (Nachtrag TPU): Karte „Regelverhalten“ auf der Schülerseite und die „TPU-Übersicht“ (Werkzeuge).
// Grundlage ist immer der gewählte Zeitraum (Q1 · Q2 · 1. HJ · Q3 · Q4 · 2. HJ) und der gewählte Kurs.
// Anzahl (T / TP / TPU) und gewichteter Verhaltenswert sind getrennte Größen. Keine Noten, keine Fehlzeiten.
import { h, ersetze, anhaengen, ueberschrift, chipAuswahl } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as tpu from "../speicher/tpu.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";

// Auswahl (nur Arbeitsspeicher)
const wahl = { zeitraum: null, kurs: "", nurOffen: false };
tresor.beiSperre(() => Object.assign(wahl, { zeitraum: null, kurs: "", nurOffen: false }));
const heuteIso = () => m.isoDatum(jetzt());
const datumKurz = (iso) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.${iso.slice(2, 4)}`;
const stundeText = (t) => (t.stunden.length > 1 ? `${t.stunden[0]}.–${t.stunden[t.stunden.length - 1]}. Std.` : `${t.stunden[0] || "?"}. Std.`);

function zeitraumStandard(sj) {
  return tpu.quartalVon(sj, heuteIso());
}

/** Zähler „T · TP · TPU“ */
function zaehler(n) {
  return h("div", { class: "tpu-zaehler" }, tpu.STUFEN.map((st) => h("span", { class: "tpu-zahl" }, h("span", { class: "tpu-kuerzel" }, st), h("strong", {}, String(n[st])))));
}

/**
 * Karte „Regelverhalten“ für die Schülerseite. gespraech = Gesprächsansicht: höchstens die Anzahl
 * (nur mit Einstellung), nie Anlässe oder Notizen.
 */
export function regelverhaltenKarte(p, sj, { gespraech = false } = {}) {
  const z = tresor.daten();
  if (!sj) return null;
  const einst = tpu.einstellungen(z);
  if (gespraech && !einst.gespraechAnzahl) return null;
  const kurse = m.kurseVon(z, p.id, sj.id);
  const ort = h("section", { class: "karte tpu-karte" });
  const zr = wahl.zeitraum || zeitraumStandard(sj);
  const zeichne = () => {
    const art = wahl.zeitraum || zr;
    const [von, bis] = tpu.zeitraumGrenzen(sj, art);
    const liste = tpu.filtern(tresor.daten(), { person: p.id, kurse: wahl.kurs ? [wahl.kurs] : kurse.map((k) => k.id), von, bis });
    const n = tpu.zaehlen(liste);
    ersetze(
      ort,
      ueberschrift("Verwarnungen (TPU)", "Regelverhalten", "h2"),
      h(
        "div",
        { class: "tpu-filter" },
        chipAuswahl(tpu.ZEITRAEUME, art, (w) => ((wahl.zeitraum = w), zeichne()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
        kurse.length > 1
          ? h("select", { class: "nr-auswahl-kompakt", "aria-label": "Kurs", onchange: (ev) => ((wahl.kurs = ev.target.value), zeichne()) }, h("option", { value: "" }, "alle Kurse"), kurse.map((k) => h("option", { value: k.id, selected: k.id === wahl.kurs }, k.name)))
          : null
      ),
      zaehler(n),
      gespraech
        ? null
        : [
            h("p", { class: "klein leise" }, `Verhaltenswert im Zeitraum: ${String(tpu.verhaltenswert(liste)).replace("-", "−")} (intern, keine Note)`),
            liste.length
              ? h(
                  "details",
                  { class: "tpu-details" },
                  h("summary", {}, `${liste.length} ${liste.length === 1 ? "Eintrag" : "Einträge"} ansehen`),
                  h(
                    "ul",
                    { class: "tpu-liste" },
                    liste.map((t) =>
                      h("li", {}, h("span", { class: "tpu-kuerzel" }, t.stufe), h("span", {}, `${datumKurz(t.datum)} · ${stundeText(t)} · ${(m.kurs(z, t.kurs) || {}).name || ""}`), t.anlass ? h("span", { class: "leise" }, ` – ${t.anlass}`) : null, t.weitergegeben ? h("span", { class: "leise" }, " · weitergegeben") : null)
                    )
                  )
                )
              : h("p", { class: "klein leise" }, "Keine Verwarnungen im Zeitraum."),
          ]
    );
  };
  zeichne();
  return ort;
}

// ---------- TPU-Übersicht (Werkzeuge) ----------
export function zeigeTpuUebersicht(ziel) {
  const sj = angezeigtesSchuljahr();
  anhaengen(ziel, ueberschrift("Werkzeuge", "TPU-Übersicht"));
  if (!sj) return anhaengen(ziel, h("section", { class: "karte" }, h("p", {}, "Lege zuerst ein Schuljahr an.")));
  const karte = h("section", { class: "karte" });
  ziel.append(karte, h("p", { class: "klein leise" }, "Verwarnungen sind keine Noten und keine Fehlzeiten. Sie erscheinen nicht auf der Startseite, in Listen, beim Auslosen oder in Exporten an Teacher Workspace."));
  const zeichne = () => {
    const z = tresor.daten();
    const art = wahl.zeitraum || zeitraumStandard(sj);
    const [von, bis] = tpu.zeitraumGrenzen(sj, art);
    const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id, { mitArchiv: true }));
    const liste = tpu.filtern(z, { kurse: wahl.kurs ? [wahl.kurs] : kurse.map((k) => k.id), von, bis, nurOffen: wahl.nurOffen });
    const n = tpu.zaehlen(liste);
    ersetze(
      karte,
      h(
        "div",
        { class: "tpu-filter" },
        chipAuswahl(tpu.ZEITRAEUME, art, (w) => ((wahl.zeitraum = w), zeichne()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
        h("select", { class: "nr-auswahl-kompakt", "aria-label": "Kurs", onchange: (ev) => ((wahl.kurs = ev.target.value), zeichne()) }, h("option", { value: "" }, "alle Kurse"), kurse.map((k) => h("option", { value: k.id, selected: k.id === wahl.kurs }, k.name))),
        h("label", { class: "haken-zeile klein" }, h("input", { type: "checkbox", checked: wahl.nurOffen, onchange: (ev) => ((wahl.nurOffen = ev.target.checked), zeichne()) }), h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, "noch nicht weitergegeben"))
      ),
      zaehler(n),
      liste.length
        ? h(
            "table",
            { class: "tpu-tabelle" },
            h("thead", {}, h("tr", {}, ["Datum", "Kurs", "Person", "Stufe", "Anlass", "weitergegeben"].map((t) => h("th", {}, t)))),
            h(
              "tbody",
              {},
              liste.map((t) => {
                const p = m.person(z, t.person);
                return h(
                  "tr",
                  {},
                  h("td", {}, `${datumKurz(t.datum)} · ${stundeText(t)}`),
                  h("td", {}, (m.kurs(z, t.kurs) || {}).name || ""),
                  h("td", {}, p ? h("a", { href: `#/schueler/${p.id}` }, m.listenName(p)) : "–"),
                  h("td", {}, h("span", { class: "tpu-kuerzel" }, t.stufe)),
                  h("td", {}, t.anlass || h("span", { class: "leise" }, "–")),
                  h("td", {}, h("label", { class: "haken-zeile" }, h("input", { type: "checkbox", checked: !!t.weitergegeben, "aria-label": "weitergegeben", onchange: (ev) => weitergeben(t, ev.target.checked) }), h("span", { class: "haken-kasten" }, symbol("haken"))))
                );
              })
            )
          )
        : h("p", { class: "klein leise" }, "Keine Verwarnungen im Zeitraum.")
    );
  };
  async function weitergeben(t, an) {
    try {
      await tresor.unterrichtAendern(t.schuljahr, t.kennung, (e) => (e ? tpu.angabenSetzen(structuredClone(e), t.person, { weitergegeben: an }, jetzt().toISOString()) : e));
      meldung(an ? "Als weitergegeben markiert." : "Markierung entfernt.");
    } catch (f) {
      protokolliere("TPU weitergegeben", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    zeichne();
  }
  zeichne();
}
