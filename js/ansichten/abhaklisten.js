// ===================================================================
// Abhaklisten (Auftrag 12) – Reiter „Listen“ in Kurs und Klassenleitung, im Journal-Raster.
// Reine Organisation: fließt nie in Noten ein. Ein Tipp = eine Speicherung (mit Rückgängig).
// ===================================================================
import { h, ersetze, anhaengen, knopfHaupt, textlink, hinweis, feld, eingabe, chipAuswahl } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, dauerMeldung, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as li from "../speicher/listen.js";
import { journalKopf, journalRaster, kaestchen, langDruck } from "../funktionen/journal.js";
import { druckenHoch } from "../funktionen/druckhoch.js";

const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const heuteIso = () => m.isoDatum(jetzt());
const fristKurz = (iso) => (iso ? `${WT[m.ausIso(iso).getDay()]} ${m.tagMonat(iso)}` : "");

// ---------- Speichern mit Rückgängig (nur der Bereich „listen“ wird zurückgesetzt) ----------
let leiste = null;
tresor.beiSperre(() => leiste && leiste.remove());
async function listenAendern(fn, text, danach) {
  const vorher = tresor.daten().listen || [];
  try {
    const ok = await tresor.aendern((d) => {
      d.listen = d.listen || [];
      fn(d);
    });
    if (!ok) return false;
    if (leiste) leiste.remove();
    const el = dauerMeldung(
      [
        h("span", {}, text),
        h(
          "button",
          {
            type: "button",
            class: "textlink",
            onclick: async () => {
              el.remove();
              await tresor.aendern((d) => void (d.listen = structuredClone(vorher)));
              meldung(`Rückgängig: ${text}`);
              danach();
            },
          },
          "Rückgängig"
        ),
      ],
      "rueckgaengig-leiste"
    );
    leiste = el;
    setTimeout(() => el.remove(), 5000);
    danach();
    return true;
  } catch (fehler) {
    protokolliere("Abhakliste", fehler);
    meldung("Das hat nicht geklappt.", { fehler: true });
    return false;
  }
}

/** Kästchen für einen Zustand. */
function zustandKaestchen(zustand, fristVorbei, notiz) {
  const k =
    zustand === "abgegeben"
      ? kaestchen({ zustand: "haken" })
      : zustand === "verspaetet"
        ? kaestchen({ zustand: "uhr" })
        : zustand === "entfaellt"
          ? kaestchen({ zustand: "strich" })
          : kaestchen({ zustand: "leer", ecke: fristVorbei });
  if (notiz) k.append(h("span", { class: "jl-notiz", title: notiz }, "·"));
  return k;
}

/**
 * Bereich „Listen“. ort = { kurs } oder { klasse }. farbe = Kurs- bzw. Klassenfarbe.
 */
export function listenBereich(ziel, { kurs = null, klasse = null, farbe = "course-06", lesen = false, neu }) {
  const z = tresor.daten();
  const ort = kurs ? { kurs } : { klasse };
  const alle = li.listenVon(z, ort).sort((a, b) => (a.frist || "9999") .localeCompare(b.frist || "9999") || a.titel.localeCompare(b.titel, "de"));
  const offen = alle.filter((l) => !l.spalten.length || li.offenGesamt(z, l) > 0);
  const erledigt = alle.filter((l) => l.spalten.length && li.offenGesamt(z, l) === 0);

  anhaengen(
    ziel,
    h("div", { class: "reiter-aktionen" }, lesen ? null : knopfHaupt("Liste", () => listePopup(ort, null, neu), { symbolName: "hinzufuegen" })),
    !alle.length ? h("section", { class: "karte" }, h("p", {}, "Noch keine Abhaklisten. Mit „Liste“ legst du eine an – z. B. für Hausaufgaben, Einverständniserklärungen oder Ausflugsgeld."), h("p", { class: "klein leise" }, "Abhaklisten sind reine Organisation und zählen nie zur Note.")) : null,
    offen.map((l) => listenKarte(z, l, farbe, lesen, neu)),
    erledigt.length
      ? h(
          "details",
          { class: "karte zuklapp" },
          h("summary", {}, h("span", { class: "zuklapp-titel" }, h("span", { class: "kicker" }, "Alles abgehakt"), h("span", { class: "titel-klein" }, `Erledigt (${erledigt.length})`)), symbol("unten")),
          erledigt.map((l) => listenKarte(z, l, farbe, lesen, neu))
        )
      : null
  );
}

function listenKarte(z, l, farbe, lesen, neu) {
  const personen = li.personen(z, l);
  const heute = heuteIso();
  const offenAnzahl = li.offenGesamt(z, l);
  const woerter = l.titel.trim().split(/\s+/);
  const markiert = woerter.length > 1 ? woerter[woerter.length - 1] : l.titel;
  const kicker = [l.frist ? `Frist ${fristKurz(l.frist)}` : "Abhakliste", offenAnzahl ? `${offenAnzahl} noch offen` : "alles abgehakt"].join(" · ");

  const tippen = (zl, s) => {
    const zust = li.zustandVon(l, s.id, zl.id);
    const f = li.fristVon(l, s.spalte);
    const neuZ = li.naechster(zust, !!f && f < heute);
    listenAendern((d) => li.setzen(d, l.id, s.id, zl.id, { zustand: neuZ }), `${zl.name}: ${li.zustandText(neuZ)}`, neu);
  };
  const menue = (zl, s, anker) => {
    const ang = li.angabe(l, s.id, zl.id) || {};
    const popup = oeffnePopup({ kicker: `${l.titel} · ${s.spalte.titel}`, titel: zl.name, anker });
    const notiz = h("input", { type: "text", maxlength: "60", placeholder: "z. B. bringt Montag", "aria-label": "Notiz" });
    notiz.value = ang.notiz || "";
    anhaengen(
      popup.koerper,
      chipAuswahl(li.ZUSTAENDE, ang.zustand || "offen", (w) => (popup.schliessen(), listenAendern((d) => li.setzen(d, l.id, s.id, zl.id, { zustand: w, notiz: notiz.value }), `${zl.name}: ${li.zustandText(w)}`, neu)), { beschriftung: "Zustand" }),
      feld("Notiz", notiz)
    );
    anhaengen(popup.fuss, knopfHaupt("Notiz speichern", () => (popup.schliessen(), listenAendern((d) => li.setzen(d, l.id, s.id, zl.id, { notiz: notiz.value }), `${zl.name}: Notiz gespeichert`, neu))));
  };
  const spaltenMenue = (s, anker) =>
    aktionsMenue(anker, s.spalte.titel, [
      {
        text: "Alle übrigen als abgegeben markieren",
        symbolName: "haken",
        aktion: () => {
          const offen = personen.filter((p) => li.zustandVon(l, s.id, p.id) === "offen").length;
          if (!offen) return meldung("Es ist niemand mehr offen.");
          const popup = oeffnePopup({ kicker: l.titel, titel: "Alle übrigen abhaken?" });
          anhaengen(popup.koerper, h("p", {}, `${offen} ${offen === 1 ? "Person wird" : "Personen werden"} in „${s.spalte.titel}“ als abgegeben markiert.`));
          anhaengen(
            popup.fuss,
            knopfHaupt("Abhaken", () => (popup.schliessen(), listenAendern((d) => li.alleUebrigen(d, l.id, s.id, personen.map((p) => p.id)), `${s.spalte.titel}: ${offen} abgehakt`, neu))),
            textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
          );
        },
      },
      { text: "Spalte bearbeiten", symbolName: "bearbeiten", aktion: () => spaltePopup(l, s.spalte, neu) },
      l.spalten.length > 1 ? { text: "Spalte löschen", symbolName: "loeschen", warnung: true, aktion: () => listenAendern((d) => { const x = d.listen.find((y) => y.id === l.id); x.spalten = x.spalten.filter((y) => y.id !== s.id); delete x.eintraege[s.id]; }, `Spalte „${s.spalte.titel}“ gelöscht`, neu) } : null,
    ]);

  const spalten = l.spalten.map((sp) => {
    const f = li.fristVon(l, sp);
    return { id: sp.id, spalte: sp, oben: f ? fristKurz(f) : "", unten: sp.titel, titel: `${sp.titel}${f ? ` · Frist ${m.datumDeutsch(f)}` : ""}`, beiKopf: lesen ? null : (anker) => spaltenMenue({ id: sp.id, spalte: sp }, anker), beiZelle: lesen ? null : (zl, s) => tippen(zl, s), beiLang: lesen ? null : (zl, s, anker) => menue(zl, s, anker) };
  });
  const raster = personen.length
    ? journalRaster({
        gruppen: [{ id: "spalten", titel: l.titel, spalten }],
        zeilen: personen.map((p) => ({ id: p.id, name: `${p.nachname}, ${p.vorname}`.replace(/, $/, ""), beiName: () => (location.hash = `#/schueler/${p.id}`) })),
        zelle: (zl, s) => {
          const ang = li.angabe(l, s.id, zl.id) || {};
          const f = li.fristVon(l, s.spalte);
          return zustandKaestchen(ang.zustand || "offen", !!f && f < heute, ang.notiz);
        },
        fuss: (s) => {
          const c = li.zaehlung(z, l, s.id);
          return `${c.erledigt} / ${c.gesamt}`;
        },
        klasse: `kf-${farbe}`,
      })
    : h("p", { class: "klein leise" }, "Noch niemand in diesem Kurs bzw. dieser Klasse.");

  return h(
    "section",
    { class: `karte journal jl-karte kf-${farbe}` },
    journalKopf({
      kicker,
      titel: l.titel,
      markiert,
      farbe,
      rechts: h("button", { type: "button", class: "symbolknopf", "aria-label": `Liste ${l.titel}: weitere Aktionen`, onclick: (ev) => listenMenue(ev.currentTarget, l, personen, neu, lesen) }, symbol("mehr")),
    }),
    raster,
    lesen ? null : h("div", { class: "aktionen" }, textlink("Spalte", () => spaltePopup(l, null, neu), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }), h("span", { class: "klein leise" }, "Tippen: offen → abgegeben → verspätet → entfällt · nach der Frist zuerst „verspätet“ · lange drücken: Zustand und Notiz"))
  );
}

function listenMenue(anker, l, personen, neu, lesen) {
  aktionsMenue(anker, l.titel, [
    lesen ? null : { text: "Titel und Frist ändern", symbolName: "bearbeiten", aktion: () => listePopup(l.kurs ? { kurs: l.kurs } : { klasse: l.klasse }, l, neu) },
    lesen ? null : { text: "Spalte hinzufügen", symbolName: "hinzufuegen", aktion: () => spaltePopup(l, null, neu) },
    { text: "Als PDF / drucken", symbolName: "datei", aktion: () => listePdf(l, personen) },
    lesen
      ? null
      : {
          text: "Liste löschen",
          symbolName: "loeschen",
          warnung: true,
          aktion: () => {
            const popup = oeffnePopup({ kicker: "Abhakliste", titel: `„${l.titel}“ löschen?` });
            anhaengen(popup.koerper, h("p", {}, "Die Liste mit allen Häkchen und Notizen wird gelöscht."));
            anhaengen(
              popup.fuss,
              knopfHaupt("Löschen", () => (popup.schliessen(), listenAendern((d) => void (d.listen = d.listen.filter((x) => x.id !== l.id)), `Liste „${l.titel}“ gelöscht`, neu)), { symbolName: "loeschen" }),
              textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
            );
          },
        },
  ]);
}

/** Neue Liste (auch aus Vorlage) oder Titel/Frist ändern. */
function listePopup(ort, l, neu) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: "Abhakliste", titel: l ? "Liste bearbeiten" : "Neue Liste" });
  const titel = h("input", { type: "text", maxlength: "50", placeholder: "z. B. Ausflug Zoo", "aria-label": "Titel" });
  titel.value = l ? l.titel : "";
  const frist = eingabe("date", l ? l.frist || "" : "");
  const spaltenFeld = h("input", { type: "text", maxlength: "120", placeholder: "z. B. Einverständnis, Geld", "aria-label": "Spalten" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  const vorlagen = (z.einstellungen.listenVorlagen || []).filter((v) => v.spalten && v.spalten.length);
  anhaengen(
    popup.koerper,
    !l && vorlagen.length
      ? h(
          "div",
          { class: "feld" },
          h("span", { class: "feld-name" }, "Vorlage"),
          h(
            "div",
            { class: "chips chips-klein" },
            vorlagen.map((v) =>
              h("button", { type: "button", class: "chip", onclick: () => ((titel.value = titel.value || v.titel), (spaltenFeld.value = v.spalten.join(", "))) }, v.titel)
            )
          )
        )
      : null,
    feld("Titel", titel),
    feld("Frist (optional)", frist),
    l ? null : feld("Spalten (mit Komma getrennt, optional)", spaltenFeld, "Ohne Angabe gibt es eine Spalte mit dem Titel der Liste."),
    status
  );
  anhaengen(
    popup.fuss,
    knopfHaupt(l ? "Speichern" : "Anlegen", () => {
      const t = titel.value.trim();
      if (!t) return (status.textContent = "Bitte gib einen Titel ein.");
      popup.schliessen();
      if (l)
        return listenAendern((d) => {
          const x = d.listen.find((y) => y.id === l.id);
          x.titel = t;
          x.frist = frist.value || null;
        }, "Liste gespeichert", neu);
      const spalten = spaltenFeld.value.split(",").map((x) => x.trim()).filter(Boolean);
      listenAendern((d) => d.listen.push(li.neueListe({ ...ort, titel: t, frist: frist.value || null, spalten, angelegt: jetzt().toISOString() })), `Liste „${t}“ angelegt`, neu);
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  titel.focus({ preventScroll: true });
}

/** Spalte hinzufügen oder bearbeiten (Kurztitel, eigene Frist). */
function spaltePopup(l, sp, neu) {
  const popup = oeffnePopup({ kicker: l.titel, titel: sp ? "Spalte bearbeiten" : "Neue Spalte" });
  const titel = h("input", { type: "text", maxlength: "30", placeholder: "z. B. HA 2", "aria-label": "Kurztitel" });
  titel.value = sp ? sp.titel : "";
  const frist = eingabe("date", sp ? sp.frist || "" : "");
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(popup.koerper, feld("Kurztitel", titel), feld("Eigene Frist (optional)", frist, l.frist ? `Sonst gilt die Frist der Liste (${m.datumDeutsch(l.frist)}).` : ""), status);
  anhaengen(
    popup.fuss,
    knopfHaupt(sp ? "Speichern" : "Hinzufügen", () => {
      const t = titel.value.trim();
      if (!t) return (status.textContent = "Bitte gib einen Kurztitel ein.");
      popup.schliessen();
      listenAendern((d) => {
        const x = d.listen.find((y) => y.id === l.id);
        if (sp) Object.assign(x.spalten.find((y) => y.id === sp.id), { titel: t, frist: frist.value || null });
        else x.spalten.push({ id: m.neueId(), titel: t, frist: frist.value || null });
      }, sp ? "Spalte gespeichert" : `Spalte „${t}“ hinzugefügt`, neu);
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  titel.focus({ preventScroll: true });
}

/** PDF: Abhakliste im Journal-Stil zum Mitnehmen (Hinweis: nicht verschlüsselt). */
function listePdf(l, personen) {
  const popup = oeffnePopup({ kicker: "PDF", titel: l.titel });
  anhaengen(popup.koerper, hinweis("Die PDF-Datei enthält Namen und ist nicht verschlüsselt. Speichere sie nur an einem sicheren Ort.", { art: "hinweis-warm" }));
  anhaengen(
    popup.fuss,
    knopfHaupt("PDF erstellen", () => {
      popup.schliessen();
      const zeile = (p) => h("tr", {}, h("th", {}, `${p.nachname}, ${p.vorname}`), l.spalten.map((s) => {
        const ang = li.angabe(l, s.id, p.id) || {};
        const zst = ang.zustand || "offen";
        return h("td", {}, zst === "abgegeben" ? "✓" : zst === "verspaetet" ? "✓ (verspätet)" : zst === "entfaellt" ? "–" : "", ang.notiz ? h("small", {}, ` ${ang.notiz}`) : null);
      }));
      druckenHoch(
        h(
          "div",
          { class: "jl-druck" },
          h("div", { class: "kicker" }, l.frist ? `Abhakliste · Frist ${m.datumDeutsch(l.frist)}` : "Abhakliste"),
          h("h1", { class: "titel" }, l.titel),
          h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Name"), l.spalten.map((s) => h("th", {}, s.titel, li.fristVon(l, s) ? h("small", {}, ` bis ${m.tagMonat(li.fristVon(l, s))}`) : null)))), h("tbody", {}, personen.map(zeile))),
          h("p", { class: "klein" }, `Stand ${m.datumDeutsch(heuteIso())}`)
        ),
        "druck-abhakliste"
      );
    }, { symbolName: "datei" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** Zeile für die Startseite: fällige Listen ohne Namen. */
export function listenStartZeilen(z, sjId) {
  const heute = heuteIso();
  return li.faelligeListen(z, sjId, heute).map(({ liste, offen, frist, ueberfaellig }) => {
    const ziel = liste.kurs ? `#/kurse/${liste.kurs}/listen` : `#/klassenleitung/${liste.klasse}/listen`;
    return h("a", { class: "start-zeile-eintrag", href: ziel }, `${liste.titel} · ${offen} noch offen · Frist ${ueberfaellig ? "abgelaufen " : ""}${fristKurz(frist)}`, symbol("pfeil"));
  });
}
