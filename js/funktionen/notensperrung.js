// „Note eingetragen“ – Bedienung (Nachtrag 09.12.): Schloss-Anzeige, Sperren/Aufheben mit Rückfrage und
// Rückgängig, „Alle Noten von Q1 als eingetragen markieren“ mit Vorschau. Rechnung: speicher/notensperre.js.
import * as fz from "../speicher/fehlzeiten.js";
import { h, ersetze, anhaengen, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as ns from "../speicher/notensperre.js";
import { notenAuswahl } from "./notenauswahl.js";
import { chipAuswahl, schalter } from "../kern/dom.js";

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
    fuerMich && g.abweichung ? h("span", { class: "sperr-punkt", title: `Aktuell berechnet: ${g.aktuell}. Eingetragen: ${g.anzeige}.` }) : null,
    fuerMich && g.uebernommen ? h("span", { class: "sperr-uebernommen", title: "übernommen – nicht in Grade Garden berechnet" }, "übern.") : null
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
const heuteIso = () => m.isoDatum(jetzt());
/** Fehlzeiten-Stufe einer Person im Zeitraum dieser Berechnung (Nachtrag 16.12.). */
export const fehlzeitVon = (z, e, pid) => fz.fuerPerson(z, e.kurs.id, pid, e.von, e.bis, heuteIso());
const FZ_TEXT = "Hohe Fehlzeiten – Bewertungsgrundlage prüfen.";

export function sperrAbschnitt(e, p, r, { lesen = false, danach = () => {} } = {}) {
  const z = tresor.daten();
  const warnung = fehlzeitVon(z, e, p.id).stufe === "warnung";
  const s0 = ns.sperreVon(z, e.kurs.id, e.zeitraum, p.id);
  const verlauf = ((s0 && s0.verlauf) || []).map((v) => `${v.art === "eingetragen" ? "eingetragen" : "Sperre aufgehoben"} am ${datumKurz(v.datum)}`);
  const neuNach = r.gesperrt ? ns.nachEintragung(z, e.kurs.id, e.zeitraum, p.id).size : 0;
  return h(
    "section",
    { class: "nt-detail sperr-abschnitt" },
    h("div", { class: "nt-detail-kopf" }, h("strong", {}, symbol("schloss"), " Note eingetragen"), r.gesperrt ? h("span", {}, r.gesperrt.anzeige) : h("span", { class: "leise" }, "noch nicht")),
    r.gesperrt
      ? [
          h("p", { class: "klein" }, `${r.gesperrt.uebernommen ? "Übernommen" : "Eingetragen"} am ${datumKurz(r.gesperrt.datum)} – diese Note bleibt so und wird weiterverwendet.`, r.gesperrt.uebernommen ? " Sie ist nicht aus Grade Garden berechnet." : ""),
          r.gesperrt.abweichung ? h("p", { class: "klein sperr-hinweis" }, `Aktuell berechnet: ${r.gesperrt.aktuell}. Eingetragen: ${r.gesperrt.anzeige}.`) : null,
          neuNach ? h("p", { class: "klein leise" }, `${neuNach} ${neuNach === 1 ? "Eintrag" : "Einträge"} nach Eintragung erfasst.`) : null,
        ]
      : null,
    verlauf.length ? h("p", { class: "klein leise" }, verlauf.join(" · ")) : null,
    warnung ? h("p", { class: "klein fz-pruefen" }, FZ_TEXT) : null,
    lesen
      ? null
      : h(
          "div",
          { class: "aktionen" },
          r.gesperrt
            ? textlink("Sperre aufheben", () => aufhebenFragen(e, p, danach), { pfeil: false, klasse: "textlink-warnung" })
            : r.gesamt.wert !== null && r.gesamt.wert !== undefined
              ? knopfHaupt("Note eingetragen", () => (warnung ? sperrenTrotzFehlzeiten(e, p, danach) : einzelnSperren(e, p, danach)), { symbolName: "schloss" })
              : h("span", { class: "klein leise" }, "Noch keine Note.")
        )
  );
}

/** Kurze Rückfrage bei Fehlzeiten-Warnung – sperren bleibt möglich. */
function sperrenTrotzFehlzeiten(e, p, danach) {
  const popup = oeffnePopup({ kicker: zeitraumName(e.zeitraum), titel: "Hohe Fehlzeiten" });
  anhaengen(popup.koerper, h("p", {}, `${FZ_TEXT} Note trotzdem als eingetragen markieren?`), h("p", { class: "klein leise" }, fz.UNTIS_HINWEIS));
  anhaengen(
    popup.fuss,
    knopfHaupt("Trotzdem eintragen", () => (popup.schliessen(), einzelnSperren(e, p, danach)), { symbolName: "schloss" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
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
  const mitWarnung = new Set(mitNote.filter((p) => fehlzeitVon(z, e, p.id).stufe === "warnung").map((p) => p.id));
  const popup = oeffnePopup({ kicker: e.kurs.name, titel: `Alle Noten von ${zeitraumName(e.zeitraum)} als eingetragen markieren`, breit: true });
  anhaengen(
    popup.koerper,
    mitNote.length
      ? h("ul", { class: "liste sperr-vorschau" }, mitNote.map((p) => h("li", {}, h("span", {}, `${p.nachname}, ${p.vorname}`, mitWarnung.has(p.id) ? h("span", { class: "fz-symbol fz-warnung", title: FZ_TEXT }, symbol("warnung")) : null), h("span", { class: "wert" }, gesamtText(e, e.personen.get(p.id))))))
      : h("p", {}, "Es gibt keine Note, die noch eingetragen werden kann."),
    ohne.length ? h("p", { class: "klein leise" }, `Ohne Note (übersprungen): ${ohne.map((p) => `${p.vorname} ${p.nachname}`).join(", ")}`) : null,
    schon.length ? h("p", { class: "klein leise" }, `Schon eingetragen: ${schon.length}`) : null,
    mitWarnung.size ? h("p", { class: "klein fz-pruefen" }, `${mitWarnung.size} ${mitWarnung.size === 1 ? "Person" : "Personen"} mit hohen Fehlzeiten (Symbol) – Bewertungsgrundlage prüfen. Eintragen bleibt möglich.`) : null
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

/**
 * „Quartals-/Halbjahresnote (bereits vergeben)“: Zeitraum wählen, dann Person für Person mit der normalen
 * Notenauswahl („Weiter zur nächsten Person“), optional mit Teilnoten. Gespeichert als eingetragene Note
 * (Schloss, „übernommen“) – erst mit „Speichern“.
 */
export function uebernahmePopup(k, danach = () => {}) {
  const z = tresor.daten();
  const sekII = m.istSekII(k);
  const personen = m.personenSortiert(m.mitgliederVon(z, k.id));
  const noten = {};
  let zeitraum = "q1";
  let mitTeilen = false;
  const popup = oeffnePopup({ kicker: k.name, titel: "Bereits vergebene Note eintragen", breit: true });
  const inhalt = h("div", {});
  anhaengen(popup.koerper, inhalt);

  function start() {
    ersetze(
      inhalt,
      h("p", { class: "klein leise" }, "Für Noten, die du schon vergeben hast (z. B. aus einer anderen App oder vom Zeugnis). Sie gelten als Zeitraumnote, werden nicht berechnet und sind als „Note eingetragen“ gesperrt."),
      h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Zeitraum"), chipAuswahl(n.ZEITRAEUME, zeitraum, (w) => (zeitraum = w), { beschriftung: "Zeitraum", klasse: "chips-klein" })),
      schalter("Auch Teilnoten eintragen (schriftlich, sonstige Mitarbeit)", mitTeilen, (an) => (mitTeilen = an), { hilfe: "Standard: nur die Gesamtnote." })
    );
    ersetze(popup.fuss, knopfHaupt("Los geht's", () => person(0, "anzeige"), { symbolName: "pfeil" }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }
  const schritte = () => (mitTeilen ? ["anzeige", "schriftlich", "somi"] : ["anzeige"]);
  const schrittName = { anzeige: "Gesamtnote", schriftlich: "schriftlich", somi: "sonstige Mitarbeit" };

  function person(i, schritt) {
    if (i >= personen.length) return zusammenfassung();
    const p = personen[i];
    const weiter = () => {
      const s0 = schritte();
      const j = s0.indexOf(schritt);
      if (schritt === "anzeige" && !(noten[p.id] || {}).anzeige) return person(i + 1, "anzeige");
      return j < s0.length - 1 ? person(i, s0[j + 1]) : person(i + 1, "anzeige");
    };
    const naechste = personen[i + 1];
    ersetze(
      inhalt,
      h("p", { class: "kicker" }, `${zeitraumName(zeitraum)} · ${schrittName[schritt]} · ${i + 1} von ${personen.length}`),
      h("p", { class: "uebernahme-name" }, `${p.vorname} ${p.nachname}`),
      notenAuswahl(sekII, (noten[p.id] || {})[schritt] ?? null, (w) => {
        noten[p.id] = { ...(noten[p.id] || {}), [schritt]: w };
        weiter();
      }),
      naechste ? h("p", { class: "klein leise" }, `Nächste: ${naechste.vorname} ${naechste.nachname}`) : null
    );
    ersetze(
      popup.fuss,
      textlink(schritt === "anzeige" ? "Überspringen" : "ohne Teilnote weiter", weiter, { pfeil: false, klasse: "textlink-leise" }),
      i > 0 || schritt !== "anzeige" ? textlink("Zurück", () => person(schritt === "anzeige" ? Math.max(0, i - 1) : i, "anzeige"), { pfeil: false, klasse: "textlink-leise" }) : null,
      textlink("Fertig", zusammenfassung, { pfeil: false })
    );
  }

  function zusammenfassung() {
    const mit = personen.filter((p) => (noten[p.id] || {}).anzeige);
    ersetze(
      inhalt,
      h("p", {}, `${zeitraumName(zeitraum)}: ${mit.length} ${mit.length === 1 ? "Note" : "Noten"} eintragen.`),
      mit.length ? h("ul", { class: "liste sperr-vorschau" }, mit.map((p) => h("li", {}, h("span", {}, `${p.nachname}, ${p.vorname}`), h("span", { class: "wert" }, String(noten[p.id].anzeige), noten[p.id].schriftlich || noten[p.id].somi ? h("small", { class: "leise" }, ` (schriftl. ${noten[p.id].schriftlich ?? "–"} · SoMi ${noten[p.id].somi ?? "–"})`) : null)))) : null,
      h("p", { class: "klein leise" }, "Eine vorhandene Sperre dieses Zeitraums wird durch die übernommene Note ersetzt.")
    );
    ersetze(
      popup.fuss,
      mit.length
        ? knopfHaupt("Speichern", async () => {
            const auswahl = Object.fromEntries(mit.map((p) => [p.id, noten[p.id]]));
            let anzahl = 0;
            if (!(await aendernMitText((d) => void (anzahl = ns.uebernehmen(d, k.id, zeitraum, auswahl, jetzt()))))) return;
            popup.schliessen();
            meldung(`${anzahl} ${anzahl === 1 ? "Note" : "Noten"} für ${zeitraumName(zeitraum)} übernommen.`);
            danach();
          })
        : null,
      textlink("Zurück", () => person(0, "anzeige"), { pfeil: false, klasse: "textlink-leise" }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }
  start();
}
