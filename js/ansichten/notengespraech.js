// Notengespräch-Seite: die oberen Karten der Schülerseite (Gesamtnote, Mitarbeit, Klassenarbeiten,
// Beobachtungen) für einen gewählten Kurs und Zeitraum. Alles aus den zentralen Funktionen:
// Noten aus noten.berechneKurs, Smileys aus den Schnellbewertungs-Einträgen, Notenspiegel aus
// noten.notenspiegel, Beobachtungen aus der zentralen Auswertung. Keine Namen anderer Personen.
import * as fz from "../speicher/fehlzeiten.js";
import { fehlzeitSymbol } from "../funktionen/fehlzeitanzeige.js";
import * as en from "../speicher/entwicklung.js";
import { unserZielZeile } from "../funktionen/entwicklungskarte.js";
import * as qu from "../funktionen/quartale.js";
import { rueckmeldeKarte } from "../funktionen/rueckmeldekarte.js";
import { schloss } from "../funktionen/notensperrung.js";
import { h, ersetze, textlink, chipAuswahl } from "../kern/dom.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as bw from "../speicher/bewertung.js";
import * as bo from "../speicher/beobachtungen.js";
import { leistungZeichen, leistungZaehlung, fehltZeichen } from "../funktionen/leistungsanzeige.js";
import { artZeichen } from "../funktionen/beobachten.js";
import { detailPopup } from "./noten.js";

// Gewählter Kurs und Zeitraum je Person (nur im Arbeitsspeicher)
const wahl = new Map();
tresor.beiSperre(() => wahl.clear());

/** Vor dem Öffnen der Schülerseite Kurs (und Zeitraum) vorwählen – z. B. aus dem Notenüberblick der Klasse. */
export function kursVorwaehlen(pid, kursId, zeitraum = null) {
  const w = wahl.get(pid) || {};
  w.kurs = kursId;
  w.vorgewaehlt = true;
  if (zeitraum) w.zeitraum = zeitraum;
  wahl.set(pid, w);
}

const notenText = (sekII, wert) => (wert === undefined || wert === null || wert === "" ? "–" : sekII ? `${wert} P.` : String(wert));
/** Balkenlänge 0…1: Sek I 1 = voll, 6 = leer; Sek II 15 = voll, 0 = leer */
const anteil = (sekII, x) => (x === null || x === undefined ? 0 : Math.max(0.04, Math.min(1, sekII ? x / 15 : (6 - x) / 5)));

/**
 * p: Person, sj: Schuljahr, optionen: { startKurs, gespraech }
 * Gibt die Auswahl (Kurs-Chips, Zeitraum) und die vier Karten zurück; zeichnet sich bei Auswahl neu.
 */
export function gespraechBereich(p, sj, { startKurs = null, gespraech = false } = {}) {
  const bereich = h("div", { class: "ng-bereich" });
  const z0 = tresor.daten();
  const kurse = m.kurseSortiert(m.kurseVon(z0, p.id, sj.id));
  if (!kurse.length) return h("section", { class: "karte" }, h("p", { class: "liste-leer" }, "In keinem Kurs dieses Schuljahres."));
  const w = wahl.get(p.id) || {};
  if (w.vorgewaehlt) delete w.vorgewaehlt;
  else if (startKurs && kurse.some((k) => k.id === startKurs) && w.vonKurs !== startKurs) Object.assign(w, { kurs: startKurs, vonKurs: startKurs });
  if (!w.kurs || !kurse.some((k) => k.id === w.kurs)) w.kurs = kurse[0].id;
  if (!w.zeitraum) w.zeitraum = n.zeitraumAm(sj, m.isoDatum(jetzt()));
  wahl.set(p.id, w);

  function zeichne() {
    const z = tresor.daten();
    const kurs = m.kurs(z, w.kurs);
    const e = n.berechneKurs(z, kurs.id, w.zeitraum);
    ersetze(
      bereich,
      h(
        "div",
        { class: "ng-auswahl" },
        h("div", { class: "chips chips-klein", role: "group", "aria-label": "Kurs" }, kurse.map((k) => h("button", { type: "button", class: `kurs-chip kf-${k.farbe}`, "aria-pressed": String(k.id === w.kurs), onclick: () => ((w.kurs = k.id), zeichne()) }, k.name))),
        chipAuswahl(n.ZEITRAEUME, w.zeitraum, (x) => ((w.zeitraum = x), zeichne()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
        h("span", { class: "klein leise" }, `${m.datumDeutsch(e.von)} – ${m.datumDeutsch(e.bis)}`)
      ),
      // Nachtrag 13.12.: vereinbartes Ziel für den laufenden Zeitraum
      unserZielZeile(z, p, kurs, sj),
      h("div", { class: "ng-karten" }, notenKarte(z, e, p, gespraech, zeichne), mitarbeitKarte(z, kurs, e, p, gespraech), arbeitenKarte(z, e, p), beobachtungenKarte(z, kurs, e, p, gespraech)),
      // Rückmeldung für die Notenbesprechung (Nachtrag 09.12.): gleicher Kurs und Zeitraum
      rueckmeldeKarte(p, kurs, w.zeitraum, e.von, e.bis, { gespraech, lesen: m.kursNurLesen(z, kurs) })
    );
  }
  zeichne();
  return bereich;
}

// ---------- 1. Gesamtnote und Teilnoten ----------
function notenKarte(z, e, p, gespraech, zeichne) {
  const r = e.personen.get(p.id);
  const lesen = gespraech || m.kursNurLesen(z, e.kurs);
  const balken = (name, t, { unter = false } = {}) =>
    h(
      "div",
      { class: "ng-balken-zeile" + (unter ? " unter" : "") },
      h("span", { class: "ng-balken-name" }, name),
      h("span", { class: "ng-balken" }, h("span", { class: "ng-balken-fuellung", style: `width:${Math.round(anteil(e.sekII, t && t.wert) * 100)}%` })),
      h("span", { class: "ng-balken-wert" }, t && t.wert !== null && t.wert !== undefined ? n.wertKurz(e.sekII, t.wert, e.halbe) : "–", t && t.ueberschrieben ? " ✎" : "")
    );
  const schrift = (Number(e.kurs.noten.schriftlich) || 0) > 0;
  return h(
    "button",
    { type: "button", class: "karte ng-karte ng-noten", onclick: () => r && detailPopup(e, p, "gesamt", zeichne, lesen, { gespraech }), "aria-label": "Berechnung ansehen" },
    h("span", { class: "kicker" }, n.ZEITRAEUME.find(([k]) => k === e.zeitraum)[1]),
    h("span", { class: "ng-titel" }, "Gesamtnote"),
    h("span", { class: "ng-gross" }, r && r.gesperrt ? r.gesperrt.anzeige : r && r.gesamt.wert !== null && r.gesamt.wert !== undefined ? n.wertText(e.sekII, r.gesamt.wert, e.halbe) : "–", r && r.gesperrt ? schloss(r, { fuerMich: !gespraech }) : null),
    r && r.gesamt.vorlaeufig ? h("span", { class: "klein leise" }, "vorläufig – ohne schriftliche Leistung") : null,
    // Nachtrag 11.12.: Halbjahr – Zeile „Quartale“ unter der Halbjahresnote (in der Gesprächsansicht ohne interne Zeichen)
    r && qu.quartaleVon(e.zeitraum) ? h("span", { class: "ng-quartale" }, h("span", { class: "ng-quartale-wort" }, "Quartale "), qu.quartaleText(z, e.kurs.id, e.zeitraum, p.id, { mitZeichen: !gespraech })) : null,
    r
      ? h(
          "span",
          { class: "ng-balken-liste" },
          schrift && r.schriftlich.zaehlt !== false ? balken(e.sekII ? "Klausuren" : "Schriftlich", r.schriftlich) : null,
          balken("Sonstige Mitarbeit", r.somi),
          e.bereiche.map((b) => balken(b.name, r.bereiche[b.id], { unter: true }))
        )
      : h("span", { class: "klein leise" }, "Keine Noten in diesem Kurs."),
    h("span", { class: "klein leise ng-fuss" }, "Antippen: Berechnung ansehen")
  );
}

// ---------- 2. Mitarbeit (Smiley-Zeitleiste) ----------
function mitarbeitKarte(z, kurs, e, p, gespraech = false) {
  // Nachtrag 15.12.: Verspätungen (keine Fehlzeit, keine Note). Gesprächsansicht: nur Häufigkeitswort, keine Daten.
  const vs = bw.verspaetungen(z, [kurs.id], p.id, e.von, e.bis);
  const verspaetung = !vs.length
    ? null
    : gespraech
      ? h("span", { class: "klein ng-verspaetung" }, `Zu spät gekommen: ${en.haeufigWort(vs.length, en.katalog(z))}`)
      : h("details", { class: "ng-verspaetung" }, h("summary", {}, `Verspätungen im Zeitraum: ${vs.length}`), h("span", { class: "klein leise" }, vs.map((x) => m.datumDeutsch(x.datum)).join(" · ")));
  const eintraege = bw.eintraegeDesKurses(z, kurs.id, e.von, e.bis).filter((x) => !bw.istAusgefallen(x, null, z) && x.eintraege[p.id] && (x.eintraege[p.id].leistung || bw.fehlt(x.eintraege[p.id])));
  const s = bw.summen(z, kurs.id, e.von, e.bis).fuer(p.id);
  return h(
    "section",
    { class: "karte ng-karte" },
    h("span", { class: "kicker" }, "Schnellbewertung"),
    h("span", { class: "ng-titel" }, "Mitarbeit"),
    eintraege.length
      ? h(
          "div",
          { class: "ng-zeitleiste", "aria-label": "Mitarbeit je Stunde" },
          eintraege.map((x) => {
            const d = x.eintraege[p.id];
            return h("span", { class: "ng-stunde", title: m.tagMonat(x.datum) }, bw.fehlt(d) ? fehltZeichen() : leistungZeichen(d.leistung, { klasse: "klein" }));
          })
        )
      : h("p", { class: "klein leise" }, "In diesem Zeitraum noch keine Bewertung."),
    leistungZaehlung(s.leistung),
    s.fehlt ? h("span", { class: "klein leise" }, `${s.fehlt}× gefehlt`) : null,
    verspaetung,
    // Nachtrag 16.12.: Fehlzeiten (nur in meiner Ansicht – in der Gesprächsansicht keine Quote)
    (() => {
      if (gespraech) return null;
      const r = fz.fuerPerson(z, kurs.id, p.id, e.von, e.bis, m.isoDatum(jetzt()));
      if (!r.gehalten) return null;
      return h("span", { class: "fz-zeile" }, `Fehlzeiten im Zeitraum: ${r.fehlt} von ${r.gehalten} Stunden`, fehlzeitSymbol(r, { name: `${p.vorname} ${p.nachname}`, zeitraum: e.zeitraum }));
    })()
  );
}

// ---------- 3. Klassenarbeiten / Klausuren mit Notenspiegel-Mini ----------
function arbeitenKarte(z, e, p) {
  const arbeiten = e.leistungen.filter((l) => l.bereich === "schriftlich").sort((a, b) => (a.datum < b.datum ? -1 : 1));
  return h(
    "section",
    { class: "karte ng-karte" },
    h("span", { class: "kicker" }, "Schriftlich"),
    h("span", { class: "ng-titel" }, e.sekII ? "Klausuren" : "Klassenarbeiten"),
    arbeiten.length
      ? h(
          "ul",
          { class: "ng-arbeiten" },
          arbeiten.map((l) => {
            const ein = (l.eintraege || {})[p.id] || {};
            const wert = n.notenWert(e.sekII, ein);
            const spiegel = n.notenspiegel(z, l);
            const meine = wert !== null ? n.spiegelReihe(e.sekII, wert) : null;
            const max = Math.max(1, ...spiegel.reihen.map(([, a]) => a));
            return h(
              "li",
              {},
              h("span", { class: "ng-arbeit-kopf" }, h("strong", {}, l.titel), h("span", { class: "klein leise" }, ` · ${m.tagMonat(l.datum)}`), h("span", { class: "ng-arbeit-note" }, ein.nb ? "NB" : ein.nachschreiben && wert === null ? "nachschreiben" : notenText(e.sekII, ein.note))),
              spiegel.anzahl
                ? h(
                    "span",
                    { class: "ng-spiegel", "aria-label": "Notenspiegel des Kurses (ohne Namen)" },
                    spiegel.reihen.map(([r, a]) => h("span", { class: "ng-spiegel-spalte" + (r === meine ? " meine" : "") }, h("span", { class: "ng-spiegel-balken", style: `height:${Math.max(2, Math.round((a / max) * 26))}px` }), h("small", {}, r)))
                  )
                : null
            );
          })
        )
      : h("p", { class: "klein leise" }, "In diesem Zeitraum keine schriftliche Leistung.")
  );
}

// ---------- 4. Beobachtungen ----------
function beobachtungenKarte(z, kurs, e, p, gespraech) {
  const liste = bo.filtern(z, { person: p.id, kurse: [kurs.id], von: e.von, bis: e.bis });
  const zaehlung = bo.zaehlen(z, liste);
  const top = (art) => zaehlung.eintraege.filter((x) => x.art === art).slice(0, 4);
  const gruppe = (art, titel) =>
    h(
      "div",
      { class: "ng-bo-gruppe" },
      h("p", { class: "bo-gruppe-titel" }, artZeichen(art), ` ${titel}`),
      top(art).length ? h("ul", { class: "ng-bo-liste" }, top(art).map((x) => h("li", {}, h("span", {}, bo.eintragText(z, x.eintrag)), h("span", { class: "leise" }, `${x.anzahl}×`)))) : h("p", { class: "klein leise" }, "keine")
    );
  return h(
    "section",
    { class: "karte ng-karte" },
    h("span", { class: "kicker" }, "Arbeits- und Sozialverhalten"),
    h("span", { class: "ng-titel" }, "Beobachtungen"),
    liste.length ? [gruppe("staerke", "Stärken"), gruppe("entwicklung", "Entwicklungsbereiche")] : h("p", { class: "klein leise" }, "In diesem Zeitraum noch keine Beobachtungen."),
    gespraech ? null : h("div", { class: "aktionen ng-fuss" }, textlink("Feedbackbogen erstellen", () => (location.hash = `#/feedback/person/${p.id}`)))
  );
}

