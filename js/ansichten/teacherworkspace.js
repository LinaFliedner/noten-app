// ===================================================================
// Teacher Workspace (Auftrag 11): Übernahme, Kurse zuordnen, Vorschau, Einstellungen, Aufgaben übergeben.
//
// Es gibt KEINE Verbindung zu Teacher Workspace und keine Netzwerkanfragen. Daten kommen nur über
// eine Datei oder die Zwischenablage. Beides landet als Text bei der einen Einlese-Stelle (tw.pruefen →
// tw.vorschau → tw.anwenden). Eine spätere zweite Quelle muss nur diesen Text liefern (textUebernehmen).
// ===================================================================
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, hakenZeile, schalter } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as tw from "../speicher/tw.js";
import * as aufgaben from "../speicher/aufgaben.js";
import { standardNoten } from "../speicher/format.js";
import { ausgeben } from "../funktionen/wochensicherung.js";
import { twZeichen } from "../funktionen/twzeichen.js";
import { ausfallVorschau } from "../speicher/twausfaelle.js";

const fWochentag = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "numeric" });
const fTag = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric" });
const fUhr = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
/** „Sonntag, 6.12., 08:30“ */
export const zeitpunktText = (iso) => (iso ? `${fWochentag.format(new Date(iso)).replace(/\.?$/, ".")}, ${fUhr.format(new Date(iso))}` : "");
const kurzText = (iso) => (iso ? `${fTag.format(new Date(iso)).replace(/\.?$/, ".")}, ${fUhr.format(new Date(iso))}` : "");

/** „Zuletzt übernommen: Sonntag, 6.12., 08:30 (Datei vom 6.12., 08:28)“ */
export function zuletztText(z = tresor.daten()) {
  const l = tw.bereich(z).letzteUebernahme;
  return l ? `Zuletzt übernommen: ${zeitpunktText(l.zeit)} (Datei vom ${kurzText(l.erstellt)})` : "Noch nichts aus Teacher Workspace übernommen.";
}

const datumKurz = (iso) => `${["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][m.ausIso(iso).getDay()]} ${m.datumDeutsch(iso)}`;
const kursName = (z, twId, datei = null) => {
  const ziel = tw.kursVonTw(z, twId);
  if (ziel) return m.kurs(z, ziel).name;
  const k = (datei && datei.kurse.find((x) => x.id === twId)) || tw.bereich(z).kurse[twId];
  return k ? k.name : "Kurs";
};

// ===================================================================
// Übernahme: Datei / Zwischenablage → prüfen → Kurse zuordnen → Vorschau → Sicherungspunkt → übernehmen
// ===================================================================
export function uebernahmeStarten({ danach = () => {} } = {}) {
  const popup = oeffnePopup({ kicker: "Teacher Workspace", titel: "Daten übernehmen", breit: true });
  const zeige = (...inhalt) => {
    ersetze(popup.koerper, ...inhalt);
    popup.fuss.replaceChildren();
  };

  // ---------- 1. Quelle wählen ----------
  function quelle(fehlermeldung = "") {
    const eingabeDatei = h("input", { type: "file", accept: ".json,application/json,text/plain" });
    const ablage = h(
      "label",
      { class: "ablage" },
      symbol("datei"),
      h("strong", {}, "Datei auswählen"),
      h("span", { class: "klein leise" }, "„teacher-workspace-fuer-noten-app_…json“ – in „Dateien“ gespeichert. Auf dem Mac auch hierher ziehen."),
      eingabeDatei
    );
    const lesen = async (datei) => {
      try {
        if (datei.size > tw.MAX_ZEICHEN) return quelle("Diese Datei ist zu groß für eine Übernahme aus Teacher Workspace.");
        textPruefen(await datei.text());
      } catch (fehler) {
        protokolliere("Teacher-Workspace-Datei lesen", fehler);
        quelle("Die Datei konnte nicht gelesen werden.");
      }
    };
    eingabeDatei.addEventListener("change", () => eingabeDatei.files[0] && lesen(eingabeDatei.files[0]));
    ablage.addEventListener("dragover", (e) => (e.preventDefault(), ablage.classList.add("ueber")));
    ablage.addEventListener("dragleave", () => ablage.classList.remove("ueber"));
    ablage.addEventListener("drop", (e) => {
      e.preventDefault();
      ablage.classList.remove("ueber");
      if (e.dataTransfer.files[0]) lesen(e.dataTransfer.files[0]);
    });
    zeige(
      h("p", {}, "Übernimmt Stundenplan, Ferien, Termine, Ausfälle und Klassenarbeiten aus Teacher Workspace. Schüler, Noten und alle anderen Daten in Grade Garden bleiben unverändert."),
      h("p", { class: "klein leise" }, zuletztText()),
      h("div", { class: "tw-quellen" }, ablage, h("button", { type: "button", class: "ablage tw-zwischenablage", onclick: ausZwischenablage }, symbol("liste"), h("strong", {}, "Aus Zwischenablage einfügen"), h("span", { class: "klein leise" }, "Vorher in Teacher Workspace „Kopieren“ tippen."))),
      fehlermeldung ? hinweis(fehlermeldung, { art: "hinweis-warm" }) : null,
      h("p", { class: "klein leise" }, "Keine Verbindung über das Internet – nur Datei oder Zwischenablage.")
    );
    anhaengen(popup.fuss, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  async function ausZwischenablage() {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error("keine Zwischenablage");
      textPruefen(await navigator.clipboard.readText());
    } catch {
      // Safari erlaubt das Lesen nicht immer: dann selbst einfügen lassen
      const feld = h("textarea", { rows: "6", placeholder: "Hier einfügen (lange tippen → Einsetzen)", "aria-label": "Inhalt aus Teacher Workspace" });
      zeige(h("p", {}, "Die App darf die Zwischenablage hier nicht direkt lesen. Füge den Inhalt bitte in das Feld ein:"), feld);
      anhaengen(popup.fuss, knopfHaupt("Weiter", () => textPruefen(feld.value)), textlink("Zurück", () => quelle(), { pfeil: false, klasse: "textlink-leise" }));
      feld.focus({ preventScroll: true });
    }
  }

  // ---------- 2. Prüfen ----------
  function textPruefen(text) {
    const ergebnis = tw.pruefen(text);
    if (!ergebnis.ok) return quelle(`${ergebnis.meldung} Es wurde nichts verändert.`);
    const z = tresor.daten();
    const sj = tw.passendesSchuljahr(z, ergebnis.datei);
    if (!sj) {
      const aktiv = m.aktivesSchuljahr(z);
      return quelle(`Die Datei gehört zum Schuljahr ${ergebnis.datei.schuljahr.name || m.datumDeutsch(ergebnis.datei.schuljahr.start)}, aktiv ist ${aktiv ? `das Schuljahr ${aktiv.name}` : "kein Schuljahr"}. Es wurde nichts verändert.`);
    }
    const offen = tw.offeneKurse(z, ergebnis.datei);
    if (offen.length) kurseZuordnen(ergebnis.datei, sj, offen);
    else vorschauZeigen(ergebnis.datei, sj, {});
  }

  // ---------- 3. Kurse zuordnen ----------
  function kurseZuordnen(datei, sj, offen) {
    const z = tresor.daten();
    const zuordnung = {};
    const vergeben = new Set(Object.values(tw.bereich(z).kurse).map((k) => k.ziel).filter(Boolean));
    for (const k of offen) {
      const v = k.aktiv ? tw.vorschlag(z, sj, k, vergeben) : null;
      if (v) vergeben.add(v);
      zuordnung[k.id] = v ? { aktion: "verknuepfen", kurs: v, vorschlag: true } : { aktion: "aus" };
    }
    const status = h("p", { class: "klein fehlertext", role: "status" });
    zeige(
      h("p", {}, offen.length === datei.kurse.length ? "Ordne einmal die Kurse aus Teacher Workspace deinen Kursen in Grade Garden zu. Die Zuordnung wird gespeichert." : `In der Datei ${offen.length === 1 ? "ist ein neuer Kurs" : `sind ${offen.length} neue Kurse`}. Bitte zuordnen:`),
      h(
        "div",
        { class: "tw-zuordnung" },
        offen.map((k) =>
          h(
            "div",
            { class: "tw-zuordnung-zeile" },
            h("div", { class: "tw-zuordnung-links" }, h("span", { class: "tw-farbpunkt", style: k.farbe ? `background:${k.farbe}` : "" }), h("span", {}, h("strong", {}, k.name), h("br"), h("span", { class: "klein leise" }, [k.fach, k.stufe ? `Stufe ${k.stufe}` : "", k.aktiv ? "" : "nicht aktiv"].filter(Boolean).join(" · ") || "ohne Fach"))),
            symbol("pfeil"),
            kursAuswahl(z, sj, zuordnung[k.id], (w) => (zuordnung[k.id] = w), zuordnung[k.id].vorschlag ? "Vorschlag" : "")
          )
        )
      ),
      h("p", { class: "klein leise" }, "„Als neuen Kurs anlegen“ legt den Kurs ohne Schüler an. Kursname und -farbe deiner Kurse werden nie automatisch geändert."),
      status
    );
    anhaengen(
      popup.fuss,
      knopfHaupt("Weiter zur Vorschau", () => {
        const doppelt = Object.values(zuordnung).filter((x) => x.aktion === "verknuepfen").map((x) => x.kurs);
        if (new Set(doppelt).size !== doppelt.length) return (status.textContent = "Ein Kurs in Grade Garden kann nur mit einem Kurs aus Teacher Workspace verknüpft werden.");
        vorschauZeigen(datei, sj, zuordnung);
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  // ---------- 4. Vorschau ----------
  function vorschauZeigen(datei, sj, zuordnung) {
    const z = tresor.daten();
    const v = tw.vorschau(z, sj, datei, zuordnung);
    let av = null;
    try {
      av = ausfallVorschau(z, sj.id, datei, { zuordnung });
    } catch (f) {
      protokolliere("Ausfall-Vorschau", f);
    }
    const anlegen = new Set();
    let aelterOk = !v.aelter;
    const knopf = knopfHaupt(v.nichtsZuTun ? "Fertig" : "Übernehmen", () => uebernehmen(datei, sj, zuordnung, [...anlegen], v), { symbolName: "haken" });
    const knopfStand = () => (knopf.disabled = !aelterOk);
    const neuAnzahl = Object.values(zuordnung).filter((x) => x.aktion === "neu").length;
    const zeileText = (x, art) => {
      if (art === "stundenplaene") return `Stundenplan ab ${m.datumDeutsch(x.gueltigAb)} (${x.eintraege.length} Stunden)`;
      if (art === "freieZeiten") return `${x.name || tw.artName(x.art)} · ${x.von === x.bis ? datumKurz(x.von) : `${m.tagMonat(x.von)}–${m.datumDeutsch(x.bis)}`}`;
      if (art === "termine") return `${x.titel} · ${datumKurz(x.datum)}${x.ganztaegig ? "" : `, ${x.von}${x.bis ? `–${x.bis}` : ""}`}`;
      if (art === "ausfaelle") return `${kursName(z, x.kursId, datei)} · ${datumKurz(x.datum)}${x.stunden.length ? ` · ${x.stunden.join(".+")}. Std.` : ""}${x.grund ? ` · ${x.grund}` : ""}`;
      return `★ ${kursName(z, x.kursId, datei)} · ${x.titel} · ${datumKurz(x.datum)}`;
    };
    const abschnitt = (titel, zaehler, liste) =>
      h(
        "details",
        { class: "tw-details" },
        h("summary", {}, h("span", { class: "tw-details-titel" }, titel), h("span", { class: "klein leise" }, zaehler), symbol("unten")),
        liste.length ? h("ul", { class: "tw-details-liste" }, liste) : h("p", { class: "klein leise" }, "Keine Änderungen.")
      );
    const marke = (t) => h("span", { class: `tw-marke tw-marke-${t}` }, { neu: "neu", geaendert: "geändert", geloescht: "gelöscht" }[t]);
    const s = v.summe;
    zeige(
      v.aelter
        ? h(
            "div",
            {},
            hinweis("Diese Datei ist älter als die zuletzt übernommene. Ältere Angaben würden neuere ersetzen.", { art: "hinweis-warm" }),
            hakenZeile("Trotzdem übernehmen", (an) => ((aelterOk = an), knopfStand()))
          )
        : null,
      h("p", { class: "tw-summe" }, `Neu: ${s.neu} · Geändert: ${s.geaendert} · Gelöscht: ${s.geloescht} · Unverändert: ${s.unveraendert}`),
      ausfallZeilen(av),
      h("p", { class: "klein leise" }, `Datei vom ${zeitpunktText(datei.erstellt)} · Schuljahr ${datei.schuljahr.name || sj.name}`),
      v.nichtsZuTun && !neuAnzahl ? hinweis("Alles ist schon aktuell. Es ändert sich nichts.") : null,
      v.raster.neu.length
        ? abschnitt(
            "Stundenraster",
            v.raster.aenderungen.length ? `${v.raster.aenderungen.length} ${v.raster.aenderungen.length === 1 ? "Unterschied" : "Unterschiede"}` : "unverändert",
            v.raster.aenderungen.map((a) => h("li", {}, marke(a.art), " ", a.text))
          )
        : null,
      tw.ARTEN.map((art) => {
        const r = v.arten[art];
        return abschnitt(
          tw.ARTEN_TITEL[art],
          `Neu ${r.neu.length} · Geändert ${r.geaendert.length} · Gelöscht ${r.geloescht.length} · Unverändert ${r.unveraendert}`,
          [...r.neu.map((x) => h("li", {}, marke("neu"), " ", zeileText(x, art))), ...r.geaendert.map((x) => h("li", {}, marke("geaendert"), " ", zeileText(x, art))), ...r.geloescht.map((x) => h("li", {}, marke("geloescht"), " ", zeileText(x, art)))]
        );
      }),
      v.eigeneFerienErsetzt ? hinweis(`Ab jetzt gelten die Ferien und freien Tage aus Teacher Workspace. Deine ${v.eigeneFerienErsetzt} selbst eingetragenen bleiben gespeichert, gelten aber nicht mehr.`) : null,
      v.eigenePlaeneAb && !tw.twPlaeneAb(z, sj) ? hinweis(`Ab ${m.datumDeutsch(v.eigenePlaeneAb)} gilt der Stundenplan aus Teacher Workspace. Deine eigenen Pläne für die Zeit davor bleiben gültig – vergangene Stunden bleiben richtig zugeordnet.`) : null,
      neuAnzahl ? h("p", { class: "klein" }, `${neuAnzahl === 1 ? "Ein Kurs wird" : `${neuAnzahl} Kurse werden`} neu angelegt (ohne Schüler).`) : null,
      v.geloeschteMitLeistung.length ? hinweis(`${v.geloeschteMitLeistung.length === 1 ? "Eine gelöschte Klassenarbeit hat" : `${v.geloeschteMitLeistung.length} gelöschte Klassenarbeiten haben`} schon eine schriftliche Leistung mit Noten. Diese bleibt unverändert – lösche sie bei Bedarf selbst.`, { art: "hinweis-warm" }) : null,
      v.klassenarbeitenOhneLeistung.length
        ? h(
            "div",
            { class: "tw-anlegen" },
            h("p", { class: "feld-name" }, "Als schriftliche Leistung anlegen?"),
            h("p", { class: "klein leise" }, "Für diese Klassenarbeiten gibt es im Kurs noch keine schriftliche Leistung mit diesem Datum. Bestehende Leistungen werden nicht verändert."),
            (() => {
              const haken = [];
              const alle = hakenZeile("Alle", (an) => {
                for (const [ka, el] of haken) {
                  el.querySelector("input").checked = an;
                  if (an) anlegen.add(ka.id);
                  else anlegen.delete(ka.id);
                }
              });
              for (const ka of v.klassenarbeitenOhneLeistung) haken.push([ka, hakenZeile(`${kursName(z, ka.kursId, datei)} · ${ka.titel} · ${datumKurz(ka.datum)}`, (an) => (an ? anlegen.add(ka.id) : anlegen.delete(ka.id)))]);
              return [v.klassenarbeitenOhneLeistung.length > 1 ? alle : null, ...haken.map(([, el]) => el)];
            })()
          )
        : null,
      v.nichtsZuTun && !neuAnzahl ? null : h("p", { class: "klein leise" }, "Vor dem Übernehmen legt die App automatisch einen Sicherungspunkt an.")
    );
    knopfStand();
    anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  // ---------- 5. Sicherungspunkt, dann übernehmen ----------
  async function uebernehmen(datei, sj, zuordnung, anlegen, v) {
    popup.fuss.querySelectorAll("button").forEach((b) => (b.disabled = true));
    const zuord = Object.fromEntries(Object.entries(zuordnung).map(([id, x]) => [id, { aktion: x.aktion, kurs: x.kurs }]));
    try {
      const etwasNeues = !v.nichtsZuTun || Object.keys(zuord).length || anlegen.length;
      if (etwasNeues) await tresor.sicherungspunktAnlegen("Vor der Übernahme aus Teacher Workspace");
      await tresor.aendern((d) => void tw.anwenden(d, sj.id, datei, { zuordnung: zuord, anlegen, jetztIso: jetzt().toISOString(), standardNoten }));
    } catch (fehler) {
      protokolliere("Übernahme aus Teacher Workspace", fehler);
      zeige(hinweis("Die Übernahme hat nicht geklappt. Es wurde nichts verändert.", { art: "hinweis-warm" }));
      anhaengen(popup.fuss, textlink("Schließen", () => popup.schliessen(), { pfeil: false }));
      return;
    }
    const s = v.summe;
    popup.setzeTitel("Teacher Workspace", "Übernommen");
    zeige(
      h("p", { class: "tw-summe" }, symbol("haken"), ` Übernommen – Neu: ${s.neu} · Geändert: ${s.geaendert} · Gelöscht: ${s.geloescht}`),
      anlegen.length ? h("p", {}, `${anlegen.length === 1 ? "Eine schriftliche Leistung wurde" : `${anlegen.length} schriftliche Leistungen wurden`} angelegt.`) : null,
      h("p", { class: "klein leise" }, zuletztText())
    );
    anhaengen(popup.fuss, knopfHaupt("Fertig", () => popup.schliessen()));
    danach();
  }

  quelle();
  return popup;
}

/** Auswahl für einen Teacher-Workspace-Kurs: nicht übernehmen · neu anlegen · vorhandener Kurs. */
function kursAuswahl(z, sj, wert, beiWahl, marke = "", { neuErlaubt = true } = {}) {
  const auswahl = h(
    "select",
    { class: "tw-kurswahl", "aria-label": "Zuordnung" },
    h("option", { value: "aus" }, "nicht übernehmen"),
    neuErlaubt ? h("option", { value: "neu" }, "als neuen Kurs anlegen") : null,
    h("optgroup", { label: "mit vorhandenem Kurs verknüpfen" }, m.kurseSortiert(m.kurseImJahr(z, sj.id)).map((k) => h("option", { value: `k:${k.id}` }, k.name)))
  );
  auswahl.value = wert.aktion === "verknuepfen" ? `k:${wert.kurs}` : wert.aktion;
  const hinweisEl = h("span", { class: "klein leise tw-vorschlag" }, marke);
  auswahl.addEventListener("change", () => {
    hinweisEl.textContent = "";
    const w = auswahl.value;
    beiWahl(w.startsWith("k:") ? { aktion: "verknuepfen", kurs: w.slice(2) } : { aktion: w });
  });
  return h("div", { class: "tw-zuordnung-rechts" }, auswahl, hinweisEl);
}

// ===================================================================
// Aufgaben an Teacher Workspace übergeben (Datei oder Zwischenablage)
// ===================================================================
export function aufgabenUebergeben({ danach = () => {} } = {}) {
  const z = tresor.daten();
  const { aufgaben: liste, geloescht, neuOderGeaendert } = aufgaben.naechsteUebergabe(z);
  const popup = oeffnePopup({ kicker: "Teacher Workspace", titel: "Aufgaben übergeben" });
  const status = h("p", { class: "klein", role: "status" });
  let vorbereitet = null;
  const vorbereiten = () => (vorbereitet = vorbereitet || aufgaben.dateiErstellen(tresor.daten(), jetzt()));
  async function gemerkt(text) {
    await tresor.aendern((d) => void aufgaben.uebergabeMerken(d, vorbereitet.stand, vorbereitet.erstellt));
    status.classList.remove("fehlertext");
    status.textContent = text;
    popup.fuss.replaceChildren(knopfHaupt("Fertig", () => popup.schliessen()));
    danach();
  }
  anhaengen(
    popup.koerper,
    h("p", {}, liste.length || geloescht.length ? `${liste.length} ${liste.length === 1 ? "Aufgabe" : "Aufgaben"}${geloescht.length ? ` und ${geloescht.length} ${geloescht.length === 1 ? "gelöschte" : "gelöschte"}` : ""} – seit der letzten Übergabe neu oder geändert: ${neuOderGeaendert}.` : "Zurzeit gibt es keine Aufgaben zu übergeben."),
    liste.length ? h("ul", { class: "tw-details-liste" }, liste.slice(0, 12).map((a) => h("li", { class: a.erledigt ? "leise" : "" }, `${a.erledigt ? "erledigt · " : ""}${a.text}${a.faelligAm ? ` · fällig ${m.datumDeutsch(a.faelligAm)}` : " · ohne Termin"}`)), liste.length > 12 ? h("li", { class: "leise" }, `… und ${liste.length - 12} weitere`) : null) : null,
    h("p", { class: "klein leise" }, "In der Datei stehen keine Schülernamen, keine Noten und keine Kontakte. In Teacher Workspace dann „Aus Noten-App übernehmen“ wählen."),
    status
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Als Datei speichern", async () => {
      try {
        vorbereiten();
        const datei = new File([vorbereitet.text], vorbereitet.dateiname, { type: "application/json" });
        const ergebnis = await ausgeben(datei);
        if (ergebnis === "abgebrochen") return (status.textContent = "Abgebrochen. Nichts wurde übergeben.");
        if (ergebnis === "brauchtTippen") return (status.textContent = "Die Datei ist fertig. Tippe noch einmal, um das Speichern-Fenster zu öffnen.");
        await gemerkt(ergebnis === "geteilt" ? `Gespeichert als „${datei.name}“.` : `Die Datei „${datei.name}“ wurde heruntergeladen.`);
      } catch (fehler) {
        protokolliere("Aufgaben-Datei", fehler);
        status.classList.add("fehlertext");
        status.textContent = "Die Datei konnte nicht erstellt werden.";
      }
    }, { symbolName: "teilen" }),
    textlink("In die Zwischenablage kopieren", async () => {
      try {
        vorbereiten();
        await navigator.clipboard.writeText(vorbereitet.text);
        await gemerkt("Kopiert. Füge es jetzt in Teacher Workspace ein.");
      } catch (fehler) {
        protokolliere("Aufgaben kopieren", fehler);
        status.classList.add("fehlertext");
        status.textContent = "Das Kopieren hat nicht geklappt. Bitte nimm „Als Datei speichern“.";
      }
    }, { pfeil: false, symbolName: "liste" })
  );
  return popup;
}

// ===================================================================
// Einstellungen → Teacher Workspace
// ===================================================================
export function zeigeTwEinstellungen(ziel, { neuZeichnen }) {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  const bereich = tw.bereich(z);
  anhaengen(ziel, ueberschrift("Einstellungen", "Teacher Workspace"));

  // ---------- Übernahme ----------
  const j = sj ? tw.jahr(z, sj.id) : null;
  const anzahl = (art) => (j ? Object.keys(j[art] || {}).length : 0);
  const uebernahme = h(
    "section",
    { class: "karte" },
    ueberschrift("Aus Teacher Workspace", "Übernahme", "h2"),
    h("p", {}, zuletztText(z)),
    j
      ? h(
          "ul",
          { class: "liste" },
          tw.ARTEN.map((art) => h("li", {}, h("span", {}, tw.ARTEN_TITEL[art]), h("span", { class: "wert" }, String(anzahl(art))))),
          h("li", {}, h("span", {}, "Stundenraster"), h("span", { class: "wert" }, j.raster ? "übernommen" : "eigenes"))
        )
      : null,
    h("div", { class: "aktionen" }, knopfHaupt("Aus Teacher Workspace übernehmen", () => uebernahmeStarten({ danach: neuZeichnen }), { symbolName: "wiederherstellen" })),
    h("p", { class: "klein leise" }, "Teacher Workspace ist die führende Quelle für Stundenplan, Ferien, Termine, Ausfälle und Klassenarbeiten. Es gibt keine Verbindung über das Internet – nur Datei oder Zwischenablage."),
    h("div", { class: "aktionen" }, textlink("Doppelte Termine aufräumen", () => doppelteAufraeumen(neuZeichnen), { symbolName: "kalender", pfeil: false, klasse: "textlink-leise" }))
  );

  // ---------- Verknüpfte Kurse ----------
  const eintraege = Object.entries(bereich.kurse).filter(([, k]) => !k.entfernt || k.ziel);
  const kurse = h(
    "section",
    { class: "karte" },
    ueberschrift("Zuordnung", "Verknüpfte Kurse", "h2"),
    !eintraege.length
      ? h("p", { class: "liste-leer" }, "Noch keine Kurse aus Teacher Workspace. Sie erscheinen nach der ersten Übernahme.")
      : sj
        ? h(
            "div",
            { class: "tw-zuordnung" },
            eintraege
              .sort(([, a], [, b]) => a.name.localeCompare(b.name, "de", { numeric: true }))
              .map(([id, k]) => {
                const ab = tw.abweichung(z, id);
                const wert = k.ziel && m.kurs(z, k.ziel) ? { aktion: "verknuepfen", kurs: k.ziel } : { aktion: "aus" };
                return h(
                  "div",
                  { class: "tw-zuordnung-zeile" },
                  h("div", { class: "tw-zuordnung-links" }, h("span", { class: "tw-farbpunkt", style: k.farbe ? `background:${k.farbe}` : "" }), h("span", {}, h("strong", {}, k.name), " ", twZeichen(), h("br"), h("span", { class: "klein leise" }, [k.fach, k.stufe ? `Stufe ${k.stufe}` : "", k.aktiv === false ? "nicht aktiv" : "", k.entfernt ? "in Teacher Workspace gelöscht" : "", !k.ziel && !k.aus ? "noch nicht zugeordnet" : ""].filter(Boolean).join(" · ")))),
                  symbol("pfeil"),
                  h(
                    "div",
                    {},
                    kursAuswahl(z, sj, wert, async (w) => {
                      await tresor.aendern((d) => void tw.verknuepfungSetzen(d, id, w.aktion === "verknuepfen" ? w.kurs : null, w.aktion === "aus"));
                      meldung("Zuordnung gespeichert");
                      neuZeichnen();
                    }, "", { neuErlaubt: false }),
                    ab.name || ab.farbe
                      ? h(
                          "p",
                          { class: "klein tw-abweichung" },
                          `Weicht ab: ${[ab.name ? `Name „${ab.name}“` : "", ab.farbe ? "Farbe" : ""].filter(Boolean).join(" und ")}. `,
                          textlink(`${ab.name && ab.farbe ? "Name/Farbe" : ab.name ? "Name" : "Farbe"} aus Teacher Workspace übernehmen`, async () => {
                            await tresor.aendern((d) => {
                              m.pruefeBeschreibbar(d, sj.id);
                              const kurs = d.kurse.find((x) => x.id === k.ziel);
                              if (ab.name) kurs.name = ab.name;
                              if (ab.farbe) kurs.farbe = ab.farbe;
                            });
                            meldung("Übernommen");
                            neuZeichnen();
                          }, { pfeil: false, klasse: "textlink-leise" })
                        )
                      : null
                  )
                );
              })
          )
        : h("p", { class: "liste-leer" }, "Kein aktives Schuljahr."),
    eintraege.length ? h("p", { class: "klein leise" }, "Schüler, Noten und alle anderen Daten der Kurse bleiben bei jeder Übernahme unverändert.") : null
  );

  // ---------- Aufgaben ----------
  const e = aufgaben.einstellungen(z);
  const naechste = aufgaben.naechsteUebergabe(z);
  const speichern = async (neu) => {
    await tresor.aendern((d) => {
      if (!d.tw) d.tw = tw.leererBereich();
      d.tw.aufgaben = { ...aufgaben.einstellungen(d), ...neu };
    });
    neuZeichnen();
  };
  const aufgabenKarte = h(
    "section",
    { class: "karte" },
    ueberschrift("An Teacher Workspace", "Aufgaben übergeben", "h2"),
    h("p", { class: "klein leise" }, "Grade Garden hat keine eigene To-do-Liste. Sie erzeugt Aufgaben und übergibt sie an deine To-do-Liste in Teacher Workspace."),
    schalter("Korrekturen mit Rückgabetermin", e.korrekturen, (an) => speichern({ korrekturen: an }), { hilfe: "„Korrektur 8A Englisch – Klassenarbeit 2 zurückgeben“, erledigt mit dem Abschluss der Korrektur" }),
    schalter("Wiedervorlagen der Klassenleitung", e.wiedervorlagen, (an) => speichern({ wiedervorlagen: an }), { hilfe: "„Wiedervorlage Gespräch 8A“ – ohne Namen" }),
    h("p", {}, e.letzteUebergabe ? `Zuletzt übergeben: ${zeitpunktText(e.letzteUebergabe)}` : "Noch nie übergeben.", h("br"), h("span", { class: "klein leise" }, `Seitdem neu oder geändert: ${naechste.neuOderGeaendert}`)),
    h("div", { class: "aktionen" }, knopfHaupt("Aufgaben an Teacher Workspace übergeben", () => aufgabenUebergeben({ danach: neuZeichnen }), { symbolName: "teilen" }))
  );

  anhaengen(ziel, h("div", { class: "raster" }, uebernahme, kurse, aufgabenKarte));
}

// =====================================================================
// Doppelte Termine aufräumen (Auftrag 16, Teil G): Liste zeigen, erst nach Bestätigung löschen, vorher Sicherungspunkt
// =====================================================================
const ART_TEXT = { freieZeiten: "Ferien / frei", termine: "Termin", eigeneFerien: "eigene Ferien (doppelt zu Teacher Workspace)" };
const isoKurz = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
export function doppelteAufraeumen(danach = () => {}) {
  const funde = tw.doppelteFinden(tresor.daten());
  const popup = oeffnePopup({ kicker: "Kalender", titel: "Doppelte Termine aufräumen" });
  const anzahl = funde.reduce((n, f) => n + f.entfernen.length, 0);
  if (!funde.length) {
    anhaengen(popup.koerper, h("p", {}, "Keine Doppelungen gefunden – alles ist schon aufgeräumt."));
    return;
  }
  anhaengen(
    popup.koerper,
    h("p", {}, `${anzahl === 1 ? "1 doppelter Eintrag" : `${anzahl} doppelte Einträge`} gefunden. Behalten wird jeweils der Eintrag aus Teacher Workspace:`),
    h(
      "ul",
      { class: "liste" },
      funde.map((f) => {
        const x = f.eintrag;
        const was = f.art === "termine" ? `${x.titel} · ${isoKurz(x.datum)}` : `${x.name || "Ferien"} · ${isoKurz(x.von)}${x.bis && x.bis !== x.von ? `–${isoKurz(x.bis)}` : ""}`;
        return h("li", {}, h("span", {}, was), h("span", { class: "wert klein leise" }, `${ART_TEXT[f.art]} · ${f.entfernen.length}× doppelt`));
      })
    ),
    h("p", { class: "klein leise" }, "Vorher legt die App automatisch einen Sicherungspunkt an.")
  );
  const knopf = knopfHaupt(`${anzahl} ${anzahl === 1 ? "Doppelung" : "Doppelungen"} entfernen`, async () => {
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Aufräumen doppelter Termine");
      let n = 0;
      await tresor.aendern((d) => void (n = tw.doppelteEntfernen(d, funde)));
      popup.schliessen();
      meldung(`${n} doppelte ${n === 1 ? "Eintrag" : "Einträge"} entfernt.`);
      danach();
    } catch (f) {
      protokolliere("Doppelte Termine", f);
      meldung("Das hat nicht geklappt. Es wurde nichts gelöscht.", { fehler: true });
      knopf.disabled = false;
    }
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

/** Vorschau-Zeilen zu Ausfällen (Nachtrag „Ausfälle übernehmen“): neue Ausfälle, aufgehobene, Stunden mit Einträgen. */
function ausfallZeilen(av) {
  if (!av) return null;
  const n = av.neu.length;
  return h(
    "div",
    { class: "tw-ausfaelle" },
    h("p", { class: "klein leise" }, `Termine mit Unterrichtsausfall (sperrt): ${av.sperrend}`),
    n
      ? h(
          "details",
          {},
          h("summary", {}, `Ausfälle: ${n === 1 ? "1 Stunde" : `${n} Stunden`} – ${av.gruppen.map((g) => g.text).join(", ")}`),
          h("ul", { class: "liste" }, av.neu.map((x) => h("li", {}, h("span", {}, x.text), h("span", { class: "wert klein leise" }, x.grund || ""))))
        )
      : null,
    av.aufgehoben.length ? h("p", { class: "klein" }, `Wieder normal: ${av.aufgehoben.length === 1 ? "1 Stunde" : `${av.aufgehoben.length} Stunden`} (${av.aufgehoben.map((x) => x.text).join("; ")})`) : null,
    av.bleibt.length
      ? hinweis(`${av.bleibt.length === 1 ? "1 Stunde hat" : `${av.bleibt.length} Stunden haben`} schon Einträge und ${av.bleibt.length === 1 ? "bleibt" : "bleiben"} bestehen: ${av.bleibt.map((x) => x.text).join("; ")}. Ausfall bei Bedarf selbst setzen (lange drücken).`, { art: "hinweis-butter" })
      : null
  );
}
