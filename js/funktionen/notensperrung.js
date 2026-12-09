// „Note eingetragen“ – Bedienung (Nachtrag 09.12.): Schloss-Anzeige, Sperren/Aufheben mit Rückfrage und
// Rückgängig, „Alle Noten von Q1 als eingetragen markieren“ mit Vorschau. Rechnung: speicher/notensperre.js.
import { h, ersetze, anhaengen, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as ns from "../speicher/notensperre.js";

export const zeitraumName = (zr) => (n.ZEITRAEUME.find(([k]) => k === zr) || [zr, zr])[1];
const datumKurz = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : "");

/** Angezeigte Gesamtnote (gesperrt: genau die eingetragene). */
export function gesamtText(e, r) {
  if (!r) return "";
  if (r.gesperrt) return r.gesperrt.anzeige;
  const t = r.gesamt;
  return t.wert === null || t.wert === undefined ? "" : n.wertKurz(e.sekII, t.wert, e.halbe);
}

/**
 * Kleines Schloss (SVG, #657187). fuerMich: Abweichungspunkt zeigen, wenn die aktuelle Berechnung abweicht
 * (nie in Gesprächsansicht oder PDF).
 */
export function schloss(r, { fuerMich = true } = {}) {
  if (!r || !r.gesperrt) return null;
  const g = r.gesperrt;
  return h(
    "span",
    { class: "sperr-schloss", title: `eingetragen am ${datumKurz(g.datum)}`, "aria-label": `Note eingetragen am ${datumKurz(g.datum)}` },
    symbol("schloss"),
    fuerMich && g.abweichung ? h("span", { class: "sperr-punkt", title: `Aktuell berechnet: ${g.aktuell}. Eingetragen: ${g.anzeige}.` }) : null
  );
}

async function aendernMitText(fn, text) {
  try {
    await tresor.aendern((d) => void fn(d));
    return true;
  } catch (f) {
    protokolliere("Note eintragen", f);
    meldung("Das hat nicht geklappt.", { fehler: true });
    return false;
  }
}

/** Abschnitt für das Detail-Fenster einer Note (nur für die Lehrkraft). */
export function sperrAbschnitt(e, p, r, { lesen = false, danach = () => {} } = {}) {
  const z = tresor.daten();
  const s0 = ns.sperreVon(z, e.kurs.id, e.zeitraum, p.id);
  const verlauf = ((s0 && s0.verlauf) || []).map((v) => `${v.art === "eingetragen" ? "eingetragen" : "Sperre aufgehoben"} am ${datumKurz(v.datum)}`);
  const neuNach = r.gesperrt ? ns.nachEintragung(z, e.kurs.id, e.zeitraum, p.id).size : 0;
  return h(
    "section",
    { class: "nt-detail sperr-abschnitt" },
    h("div", { class: "nt-detail-kopf" }, h("strong", {}, symbol("schloss"), " Note eingetragen"), r.gesperrt ? h("span", {}, r.gesperrt.anzeige) : h("span", { class: "leise" }, "noch nicht")),
    r.gesperrt
      ? [
          h("p", { class: "klein" }, `Eingetragen am ${datumKurz(r.gesperrt.datum)} – diese Note bleibt so und wird weiterverwendet.`),
          r.gesperrt.abweichung ? h("p", { class: "klein sperr-hinweis" }, `Aktuell berechnet: ${r.gesperrt.aktuell}. Eingetragen: ${r.gesperrt.anzeige}.`) : null,
          neuNach ? h("p", { class: "klein leise" }, `${neuNach} ${neuNach === 1 ? "Eintrag" : "Einträge"} nach Eintragung erfasst.`) : null,
        ]
      : null,
    verlauf.length ? h("p", { class: "klein leise" }, verlauf.join(" · ")) : null,
    lesen
      ? null
      : h(
          "div",
          { class: "aktionen" },
          r.gesperrt
            ? textlink("Sperre aufheben", () => aufhebenFragen(e, p, danach), { pfeil: false, klasse: "textlink-warnung" })
            : r.gesamt.wert !== null && r.gesamt.wert !== undefined
              ? knopfHaupt("Note eingetragen", () => einzelnSperren(e, p, danach), { symbolName: "schloss" })
              : h("span", { class: "klein leise" }, "Noch keine Note.")
        )
  );
}

async function einzelnSperren(e, p, danach) {
  const z = tresor.daten();
  const ok = await aendernMitText((d) => ns.sperren(d, z, e.kurs.id, e.zeitraum, [p.id], jetzt()), "Note eingetragen");
  if (!ok) return;
  meldung(`Note eingetragen (${zeitraumName(e.zeitraum)}).`);
  danach();
}

function aufhebenFragen(e, p, danach) {
  const popup = oeffnePopup({ kicker: zeitraumName(e.zeitraum), titel: "Sperre aufheben?" });
  popup.koerper.append(h("p", {}, "Die Note wird wieder automatisch berechnet und kann sich ändern. Sperre aufheben?"));
  anhaengen(
    popup.fuss,
    knopfHaupt("Sperre aufheben", async () => {
      const vorher = structuredClone(ns.sperreVon(tresor.daten(), e.kurs.id, e.zeitraum, p.id));
      popup.schliessen();
      if (!(await aendernMitText((d) => ns.aufheben(d, e.kurs.id, e.zeitraum, p.id, jetzt())))) return;
      danach();
      const el = dauerMeldung(
        [
          h("span", {}, "Sperre aufgehoben."),
          h("button", {
            type: "button", class: "textlink",
            onclick: async () => {
              el.remove();
              await aendernMitText((d) => ns.wiederherstellen(d, e.kurs.id, e.zeitraum, p.id, vorher));
              meldung("Rückgängig: wieder eingetragen.");
              danach();
            },
          }, "Rückgängig"),
        ],
        "rueckgaengig-leiste"
      );
      setTimeout(() => el.remove(), 10000);
    }, { symbolName: "schloss" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** „Alle Noten von Q1 als eingetragen markieren“ – mit Vorschau (Namen und Noten), ohne Note übersprungen. */
export function alleSperrenPopup(e, danach) {
  const z = tresor.daten();
  const personen = m.personenSortiert([...e.personen.keys()].map((id) => m.person(z, id)).filter(Boolean));
  const mitNote = personen.filter((p) => !e.personen.get(p.id).gesperrt && gesamtText(e, e.personen.get(p.id)));
  const ohne = personen.filter((p) => !gesamtText(e, e.personen.get(p.id)));
  const schon = personen.filter((p) => e.personen.get(p.id).gesperrt);
  const popup = oeffnePopup({ kicker: e.kurs.name, titel: `Alle Noten von ${zeitraumName(e.zeitraum)} als eingetragen markieren`, breit: true });
  anhaengen(
    popup.koerper,
    mitNote.length
      ? h("ul", { class: "liste sperr-vorschau" }, mitNote.map((p) => h("li", {}, h("span", {}, `${p.nachname}, ${p.vorname}`), h("span", { class: "wert" }, gesamtText(e, e.personen.get(p.id))))))
      : h("p", {}, "Es gibt keine Note, die noch eingetragen werden kann."),
    ohne.length ? h("p", { class: "klein leise" }, `Ohne Note (übersprungen): ${ohne.map((p) => `${p.vorname} ${p.nachname}`).join(", ")}`) : null,
    schon.length ? h("p", { class: "klein leise" }, `Schon eingetragen: ${schon.length}`) : null
  );
  anhaengen(
    popup.fuss,
    mitNote.length
      ? knopfHaupt(`${mitNote.length} ${mitNote.length === 1 ? "Note" : "Noten"} eintragen`, async () => {
          popup.schliessen();
          const zd = tresor.daten();
          if (!(await aendernMitText((d) => ns.sperren(d, zd, e.kurs.id, e.zeitraum, mitNote.map((p) => p.id), jetzt())))) return;
          meldung(`${mitNote.length} Noten als eingetragen markiert.`);
          danach();
        }, { symbolName: "schloss" })
      : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}
