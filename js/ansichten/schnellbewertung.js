// Schnellbewertung (#/schnellbewertung/<Kurs>/<Datum>/<Stunde>[/<zusätzliche Stunden "3-4">]).
// Stunden kommen nur aus der zentralen Stundenabfrage, der Sitzplan nur aus sitzplanFuer()
// und wird mit der gemeinsamen Sitzplan-Darstellung angezeigt.
// Gespeichert wird genau einmal pro Tipp – nie beim Öffnen, Blättern oder Ansichtswechsel.
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, eingabe, feld } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { jetzt, datumMitTag } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { raum as raumVon } from "../speicher/raeume.js";
import { sitzplanFuer, sitzReihenfolge } from "../speicher/sitzplan.js";
import * as b from "../speicher/bewertung.js";
import { sitzplanAnsicht, blickrichtung } from "./sitzplanansicht.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { ohneSchuljahr } from "./kurse.js";
import { leistungZeichen, leistungBeschriftung, fehltZeichen } from "../funktionen/leistungsanzeige.js";
import { aendern, rueckgaengig, kannRueckgaengig, markierung, platzMarkierung, fehltKlasse, bewertungsPopup } from "../funktionen/bewerten.js";
import { beobachtungsAuswahl, beobachtetZeichen, artZeichen } from "../funktionen/beobachten.js";
import * as stempel from "../speicher/stempel.js";
import * as bo from "../speicher/beobachtungen.js";
import { tischGruppe } from "../speicher/raeume.js";
import { twZeichen } from "../funktionen/twzeichen.js";

export const adresseVon = (stunde) => `#/schnellbewertung/${stunde.kurs}/${stunde.datum}/${stunde.stunden[0]}` + (stunde.zusaetzlich ? `/${stunde.stunden.join("-")}` : "");

const listeSortierung = { nachSitzplan: false };
let letzteZelle = null; // zuletzt berechnete Platzgröße (gegen Springen beim Neuzeichnen)

export async function zeigeSchnellbewertung(ziel, { params }) {
  const z = tresor.daten();
  const [kursId, datum, nr, zusatz] = params;
  if (!kursId) return startAuswahl(ziel);

  const kurs = m.kurs(z, kursId);
  if (!kurs) return anhaengen(ziel, ueberschrift("Schnellbewertung", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Kurs gibt es nicht mehr.")));
  let stunde = b.unterrichtsstunde(z, kurs.id, datum, nr);
  if (!stunde && zusatz) stunde = b.zusaetzlicheStunde(z, kurs.id, datum, zusatz.split("-").map(Number));
  if (!stunde) {
    anhaengen(ziel, ueberschrift("Schnellbewertung", kurs.name), h("div", { class: "karte" }, h("p", {}, "Diese Stunde steht nicht (mehr) im Stundenplan."), h("div", { class: "aktionen" }, textlink("Andere Stunde wählen", () => wechselPopup(null, kurs)))));
    return;
  }
  if (tresor.ansichtVon(kurs.id) === null) await tresor.ansichtenLaden();
  document.title = `Schnellbewertung ${kurs.name} · Noten-App`;
  const sj = m.schuljahr(z, kurs.schuljahr);
  const lesen = sj.archiviert;
  const tagInfo = b.stundenEinesTages(z, stunde.datum);
  const raumObj = stunde.raum ? raumVon(z, stunde.raum) : null;

  const kopfZeile = h("div", { class: "sb-kopfzeile" });
  const status = h("p", { class: "sb-status", role: "status" });
  // Stempelleiste: der aktive Stempel liegt nur im Arbeitsspeicher. Stundenwechsel, Verlassen der Seite und
  // die automatische Sperre bauen die Seite neu auf – dann ist kein Stempel mehr aktiv.
  let aktiv = null; // { art, wert?, eintrag? }
  let gewaehlteBeobachtung = null; // zuletzt in der Auswahl gewählte Kurzbeobachtung
  let gerade = new Set(); // eben gestempelte Personen (kurzes Feedback auf dem Platz)
  const band = h("div", { class: "sb-stempel-band", role: "status", hidden: true });
  const stempelLeiste = h("div", { class: "sb-stempelleiste", role: "toolbar", "aria-label": "Stempel", hidden: true });
  const flaeche = h("div", { class: "sb-flaeche" });
  const leiste = h("div", { class: "sb-leiste" });

  anhaengen(
    ziel,
    h(
      "section",
      { class: `karte kurs-kopf sb-kopf kf-${kurs.farbe}` },
      h(
        "div",
        { class: "kurs-kopf-oben" },
        ueberschrift("Schnellbewertung", kurs.name),
        h(
          "button",
          { type: "button", class: "symbolknopf", "aria-label": "Weitere Aktionen", onclick: (e) => kopfMenue(e.currentTarget) },
          symbol("mehr")
        )
      ),
      kopfZeile
    ),
    tagInfo.art === "ferien" || tagInfo.art === "frei" ? hinweis(`${tagInfo.name}: An diesem Tag ist eigentlich kein Unterricht. Bewerten ist trotzdem möglich.`, { art: "hinweis-butter" }) : null,
    lesen ? h("p", { class: "klein leise" }, "Archiviert – nur lesen.") : null,
    // Ist ein Stempel aktiv, steht das Band an Stelle des Ansicht-Umschalters (nichts verrutscht)
    h("div", { class: "sb-zeile" }, leiste, band, status),
    h("div", { class: "sb-arbeitsbereich" }, flaeche, stempelLeiste)
  );

  // Kopfzeile: ‹ Datum · Stunde · Raum ›
  const vorher = b.nachbarStunde(z, stunde, -1);
  const nachher = b.nachbarStunde(z, stunde, 1);
  ersetze(
    kopfZeile,
    h("button", { type: "button", class: "symbolknopf", "aria-label": "Vorherige Stunde dieses Kurses", disabled: !vorher, onclick: () => vorher && (location.hash = adresseVon(vorher)) }, symbol("links")),
    h(
      "button",
      { type: "button", class: "sb-stundenwahl", onclick: () => wechselPopup(stunde, kurs) },
      `${datumMitTag(m.ausIso(stunde.datum))} · ${b.stundenText(stunde, { mitTag: false }).split(" · ")[1]}` + (raumObj ? ` · Raum ${raumObj.name}` : "") + (stunde.zusaetzlich ? " · zusätzlich" : ""),
      symbol("unten")
    ),
    h("button", { type: "button", class: "symbolknopf", "aria-label": "Nächste Stunde dieses Kurses", disabled: !nachher, onclick: () => nachher && (location.hash = adresseVon(nachher)) }, symbol("rechts"))
  );

  // Sitzplan für diese Stunde: nur über die zentrale Funktion
  const sitz = sitzplanFuer(kurs.id, { raum: stunde.raum, datum: stunde.datum });
  const personen = [...sitz.plaetze.filter((p) => p.person).map((p) => p.person), ...sitz.ohnePlatz];
  const mitSitzplan = sitz.status === "ok";
  const vollName = new Map(personen.map((p) => [p.id, m.person(z, p.id)]));

  function eintrag() {
    return b.eintragVon(tresor.daten(), stunde);
  }

  function zeichne() {
    const e = eintrag();
    const daten = (e && e.eintraege) || {};
    const beobachtet = (pid) => !!(e && e.beobachtungen && e.beobachtungen[pid] && e.beobachtungen[pid].length);
    zeichneStempel(e);
    // Fortschritt
    let bewertet = 0, fehlen = 0;
    for (const p of personen) {
      const d = daten[p.id] || {};
      if (d.leistung) bewertet += 1;
      if (b.fehlt(d)) fehlen += 1;
    }
    ersetze(status, `${bewertet} von ${personen.length} bewertet · ${fehlen} ${fehlen === 1 ? "fehlt" : "fehlen"}`);

    if (b.istAusgefallen(e, stunde)) {
      aktiv = null;
      zeichneStempel(e);
      ersetze(leiste);
      // Ausfall aus Teacher Workspace: nicht hier zurücknehmbar. Eigene Markierung: zurücknehmbar.
      const ausTw = stunde.ausfallTw;
      ersetze(
        flaeche,
        h(
          "div",
          { class: "karte sb-ausgefallen" },
          h("p", { class: "heute-frei" }, "Diese Stunde ist ausgefallen."),
          ausTw ? h("p", { class: "klein" }, `Laut Teacher Workspace${ausTw.grund ? ` (${ausTw.grund})` : ""}. `, twZeichen(), h("br"), h("span", { class: "leise" }, "Das kannst du nur in Teacher Workspace ändern.")) : null,
          hatEintraegeText(e),
          lesen || ausTw || !(e && e.ausgefallen) ? null : h("div", { class: "aktionen" }, knopfHaupt("Doch nicht ausgefallen", () => aendern(stunde, (x) => ((x.ausgefallen = false), x), "Stunde nicht ausgefallen", zeichne)))
        )
      );
      return;
    }

    const modus = mitSitzplan ? tresor.ansichtVon(kurs.id) || "sitzplan" : "liste";
    ersetze(
      leiste,
      h(
        "div",
        { class: "chips chips-klein", role: "group", "aria-label": "Ansicht" },
        [
          ["sitzplan", "Sitzplan"],
          ["liste", "Liste"],
        ].map(([w, t]) =>
          h("button", { type: "button", class: "chip", "aria-pressed": String(modus === w), disabled: w === "sitzplan" && !mitSitzplan, onclick: () => tresor.ansichtMerken(kurs.id, w).then(zeichne) }, t)
        )
      ),
      modus === "liste" && mitSitzplan
        ? h("label", { class: "haken-zeile klein" }, (() => {
            const c = h("input", { type: "checkbox", checked: listeSortierung.nachSitzplan, onchange: (ev) => ((listeSortierung.nachSitzplan = ev.target.checked), zeichne()) });
            return [c, h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, "Nach Sitzplan sortieren")];
          })())
        : null
    );

    if (!mitSitzplan && sitz.status !== "kein-kurs") {
      flaeche.replaceChildren();
      anhaengen(
        flaeche,
        h("div", { class: "sitzplan-leer" }, h("p", {}, "Für diesen Kurs gibt es noch keinen Sitzplan" + (raumObj ? ` in Raum ${raumObj.name}` : "") + "."), lesen ? null : h("div", { class: "aktionen" }, textlink("Sitzplan anlegen", () => (location.hash = raumObj ? `#/sitzplan/${kurs.id}/${raumObj.id}` : `#/sitzplan/${kurs.id}`))))
      );
      flaeche.append(listeAnsicht(daten, beobachtet));
      return;
    }
    ersetze(flaeche, modus === "liste" ? listeAnsicht(daten, beobachtet) : sitzplanBereich(daten, beobachtet));
  }

  // ---------- Stempelleiste („Stempel zuerst“) ----------
  const alleIds = () => personen.map((p) => p.id);
  const gleich = (x, y) => !!x && !!y && x.art === y.art && x.wert === y.wert && x.eintrag === y.eintrag;
  const stempelName = (st) =>
    st.art === "leistung" ? `Smiley ${b.leistungText(st.wert)}` : st.art === "fehlt" ? "fehlt" : st.art === "material" ? "Material fehlt" : st.art === "radierer" ? "Radierer" : bo.eintragText(tresor.daten(), st.eintrag);
  function stempelZeichen(st, { lang = false } = {}) {
    if (st.art === "leistung") return leistungZeichen(st.wert);
    if (st.art === "fehlt") return fehltZeichen();
    if (st.art === "material") return h("span", { class: "sb-stempel-symbol" }, symbol("material"), lang ? " Material fehlt" : null);
    if (st.art === "radierer") return h("span", { class: "sb-stempel-symbol" }, symbol("radierer"), lang ? " Radierer" : null);
    const e = bo.eintrag(tresor.daten(), st.eintrag);
    return h("span", { class: `sb-stempel-bo bo-${e ? e.art : "staerke"}` }, e ? artZeichen(e.art) : null, h("span", { class: "sb-stempel-bo-text" }, stempelName(st)));
  }
  function waehle(st) {
    aktiv = gleich(aktiv, st) ? null : st;
    zeichne();
  }
  function feedback(pids) {
    gerade = new Set(pids);
    setTimeout(() => {
      gerade = new Set();
      for (const el of document.querySelectorAll(".gestempelt")) el.classList.remove("gestempelt");
    }, 700);
  }
  /** Stempel auf eine oder mehrere Personen – dieselben Funktionen wie im Pop-up (speicher/stempel.js). */
  async function stempeln(pids, { gruppe = false } = {}) {
    const st = aktiv;
    if (!st || lesen || !pids.length) return;
    const e0 = eintrag();
    const name = (pid) => (personen.find((p) => p.id === pid) || {}).anzeige || "";
    const text = gruppe
      ? `${stempelName(st)}: ${pids.length} Personen`
      : `${name(pids[0])}: ${stempelName(st)}${st.art !== "radierer" && stempel.hat(e0, pids[0], st) ? " entfernt" : ""}`;
    const zeit = jetzt().toISOString();
    feedback(pids);
    await aendern(stunde, (e) => (gruppe ? stempel.mehrere(e, pids, st, { zeit }) : stempel.tippen(e, pids[0], st, { zeit }), e), text, zeichne);
  }
  /** Langes Drücken auf einen Tisch bzw. Gruppentisch: alle Personen daran stempeln (ein Rückgängig für alle). */
  function tischStempeln(platz) {
    if (!aktiv || !platz.tisch) return;
    const gruppe = tischGruppe(sitz.tische, platz.tisch);
    const pids = sitz.plaetze.filter((x) => x.person && gruppe.has(x.tisch)).map((x) => x.person.id);
    if (navigator.vibrate) navigator.vibrate(15);
    stempeln(pids, { gruppe: true });
  }
  function allenOhneSmiley() {
    const st = aktiv;
    const pids = stempel.ohneSmiley(eintrag(), alleIds());
    if (!pids.length || !st) return;
    const popup = oeffnePopup({ kicker: kurs.name, titel: "Allen ohne Smiley geben?" });
    anhaengen(popup.koerper, h("p", {}, `${pids.length} ${pids.length === 1 ? "Person bekommt" : "Personen bekommen"} `, leistungZeichen(st.wert), ` (${b.leistungText(st.wert)}). Wer fehlt, ist ausgenommen.`));
    anhaengen(
      popup.fuss,
      knopfHaupt("Geben", async () => {
        popup.schliessen();
        feedback(pids);
        await aendern(stunde, (e) => (pids.forEach((pid) => stempel.setzen(e, pid, st, true)), e), `${b.leistungText(st.wert)} für ${pids.length} Personen`, zeichne);
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }
  function zeichneStempel(e) {
    const zeigen = !lesen && personen.length > 0 && !b.istAusgefallen(e, stunde);
    stempelLeiste.hidden = !zeigen;
    if (!zeigen) aktiv = null;
    band.hidden = !aktiv;
    leiste.hidden = !!aktiv;
    if (!zeigen) return;
    const ids = alleIds();
    const z2 = tresor.daten();
    const knopf = (st, inhalt, label, extra = "") => {
      const n = stempel.anzahl(e, ids, st);
      const an = gleich(aktiv, st);
      return h(
        "button",
        { type: "button", class: `sb-stempel ${extra}`.trim() + (an ? " aktiv" : ""), "aria-pressed": String(an), "aria-label": label, title: label, onclick: () => waehle(st) },
        inhalt,
        n ? h("span", { class: "sb-stempel-zahl", "aria-label": `${n}-mal in dieser Stunde` }, String(n)) : null
      );
    };
    // Beobachtungs-Stempel: die gerade gewählte und die 3 zuletzt benutzten Kurzbeobachtungen
    const beob = stempel.letzteBeobachtungen(z2, 3);
    if (gewaehlteBeobachtung && !beob.some((x) => x.id === gewaehlteBeobachtung.id)) beob.unshift(gewaehlteBeobachtung);
    ersetze(
      stempelLeiste,
      b.LEISTUNGEN.map(([w]) => knopf({ art: "leistung", wert: w }, leistungZeichen(w), `Stempel ${leistungBeschriftung(w)}`)),
      knopf({ art: "fehlt" }, fehltZeichen(), "Stempel: fehlt"),
      knopf({ art: "material" }, h("span", { class: "sb-stempel-symbol" }, symbol("material")), "Stempel: Material fehlt"),
      h("span", { class: "sb-stempel-trenner", "aria-hidden": "true" }),
      h(
        "button",
        {
          type: "button",
          class: "sb-stempel sb-stempel-wahl",
          "aria-label": "Beobachtung als Stempel wählen",
          title: "Beobachtung als Stempel wählen",
          onclick: () =>
            beobachtungsAuswahl(stunde, [], () => {}, {
              waehlen: (x) => {
                gewaehlteBeobachtung = x;
                aktiv = { art: "beobachtung", eintrag: x.id };
                zeichne();
              },
            }),
        },
        h("span", { class: "sb-stempel-symbol" }, symbol("beobachtungen"), h("small", {}, "＋"))
      ),
      beob.map((x) => knopf({ art: "beobachtung", eintrag: x.id }, stempelZeichen({ art: "beobachtung", eintrag: x.id }), `Stempel: ${x.text}`, "sb-stempel-beob")),
      h("span", { class: "sb-stempel-trenner", "aria-hidden": "true" }),
      knopf({ art: "radierer" }, h("span", { class: "sb-stempel-symbol" }, symbol("radierer")), "Radierer: entfernt Smiley bzw. „fehlt“"),
      h("button", { type: "button", class: "sb-stempel", "aria-label": "Rückgängig", title: "Rückgängig", disabled: !kannRueckgaengig(), onclick: () => rueckgaengig(zeichne) }, h("span", { class: "sb-stempel-symbol" }, symbol("wiederherstellen")))
    );
    if (!aktiv) return;
    const ohne = aktiv.art === "leistung" ? stempel.ohneSmiley(e, ids).length : 0;
    ersetze(
      band,
      h("span", { class: "sb-stempel-band-text" }, h("strong", {}, "Stempel: "), stempelZeichen(aktiv, { lang: true }), " – Schüler antippen"),
      ohne ? textlink(`Allen ohne Smiley geben (${ohne})`, allenOhneSmiley, { pfeil: false }) : null,
      h("span", { class: "klein leise sb-stempel-band-tipp" }, mitSitzplan ? "Lange drücken: ganzer Tisch" : ""),
      h("button", { type: "button", class: "symbolknopf", "aria-label": "Stempel beenden", onclick: () => ((aktiv = null), zeichne()) }, symbol("schliessen"))
    );
  }

  const hatEintraegeText = (e) => (b.hatEintraege(e) ? h("p", { class: "klein leise" }, "Die Einträge dieser Stunde bleiben gespeichert, zählen aber nicht, solange sie als ausgefallen markiert ist.") : null);

  function tippen(person, anker) {
    if (lesen) return;
    if (aktiv) return stempeln([person.id]);
    bewertungsPopup(stunde, person, anker, zeichne);
  }

  // ---------- Sitzplanansicht ----------
  function sitzplanBereich(daten, beobachtet) {
    const hochkant = window.matchMedia("(max-width: 900px), (orientation: portrait)").matches;
    const unten = !lesen && window.matchMedia("(orientation: portrait)").matches;
    // Zugeschnitten auf die belegte Fläche (reine Anzeige), damit Name und Smiley groß genug sind
    const ansicht = sitzplanAnsicht(sitz, {
      modus: "bewertung",
      kursFarbe: kurs.farbe,
      passend: true,
      zuschnitt: true,
      maxZelle: 130,
      startZelle: letzteZelle,
      // hochkant liegt unten die Stempelleiste
      reserve: (sitz.ohnePlatz.length ? (hochkant ? 96 : 78) : 20) + (unten ? 76 : 0),
      beiPlatzTipp: (p, el) => p.person && tippen(p.person, el),
      beiPlatzLangDruck: (p) => aktiv && tischStempeln(p),
      platzZusatz: (p) => p.person && platzMarkierung(daten[p.person.id], { beobachtet: beobachtet(p.person.id) }),
      platzKlasse: (p) => p.person && [fehltKlasse(daten[p.person.id]), gerade.has(p.person.id) ? "gestempelt" : "", aktiv ? "stempelbar" : ""].join(" "),
    });
    const engHinweis = h("p", { class: "klein leise sb-eng", hidden: true });
    ansicht.addEventListener("zellgroesse", (ev) => {
      letzteZelle = ev.detail;
      const eng = ev.detail.hoehe < 64;
      engHinweis.hidden = !eng;
      engHinweis.textContent = eng ? (hochkant ? "Für größere Plätze das iPad quer halten." : "Der Raum ist sehr groß – die Plätze sind kleiner als üblich. Namen werden gekürzt, bleiben aber lesbar.") : "";
    });
    return h(
      "div",
      { class: "sb-sitzplan" },
      h("div", { class: "sp-raster-bereich sb-raster" }, ansicht),
      engHinweis,
      sitz.ohnePlatz.length
        ? h(
            "div",
            { class: "sb-ohne-platz" },
            h("span", { class: "klein leise" }, "Ohne Platz:"),
            sitz.ohnePlatz.map((p) =>
              h("button", { type: "button", class: `namenskarte kf-${kurs.farbe} ${fehltKlasse(daten[p.id])}${gerade.has(p.id) ? " gestempelt" : ""}`, onclick: (ev) => tippen(p, ev.currentTarget) }, p.anzeige, markierung(daten[p.id]), beobachtet(p.id) ? beobachtetZeichen() : null)
            )
          )
        : null
    );
  }

  // ---------- Listenansicht: Knöpfe direkt in der Zeile ----------
  function listeAnsicht(daten, beobachtet) {
    let liste = [...personen];
    const name = (p) => vollName.get(p.id);
    liste.sort((a, b2) => name(a).nachname.localeCompare(name(b2).nachname, "de") || name(a).vorname.localeCompare(name(b2).vorname, "de"));
    if (listeSortierung.nachSitzplan && mitSitzplan) {
      const rang = sitzReihenfolge(sitz, blickrichtung());
      const r = (p) => (rang.has(p.id) ? rang.get(p.id) : 1e6);
      liste.sort((a, c) => r(a) - r(c));
    }
    return h(
      "ul",
      { class: "sb-liste" },
      liste.map((p) => {
        const d = daten[p.id] || {};
        const fehlt = b.fehlt(d);
        const zeichen = h("span", { class: "sb-zeichen" }, markierung({ material: d.material }), beobachtet(p.id) ? beobachtetZeichen() : null);
        if (aktiv)
          // Stempel aktiv: ganze Zeile antippen stempelt diese Person
          return h(
            "li",
            { class: (fehlt ? "fehlt " : "") + (gerade.has(p.id) ? "gestempelt" : "") },
            h(
              "button",
              { type: "button", class: "sb-stempel-zeile", "aria-label": `${p.anzeige}: ${stempelName(aktiv)}`, onclick: () => stempeln([p.id]) },
              h("span", { class: "sb-name" }, h("span", {}, h("strong", {}, name(p).nachname), name(p).vorname ? `, ${name(p).vorname}` : ""), zeichen),
              h("span", { class: "sb-zeile-markierung" }, markierung({ leistung: d.leistung, anwesenheit: d.anwesenheit }))
            )
          );
        return h(
          "li",
          { class: fehlt ? "fehlt" : "" },
          h("span", { class: "sb-name" }, h("span", {}, h("strong", {}, name(p).nachname), name(p).vorname ? `, ${name(p).vorname}` : ""), zeichen),
          h(
            "span",
            { class: "leistungs-knoepfe" },
            fehlt
              ? h("span", { class: "sb-fehlt" }, fehltZeichen(), "fehlt")
              : b.LEISTUNGEN.map(([wert, text]) =>
                  h(
                    "button",
                    {
                      type: "button",
                      class: "leistungs-knopf",
                      disabled: lesen,
                      "aria-pressed": String(d.leistung === wert),
                      "aria-label": `${p.anzeige}: ${leistungBeschriftung(wert)}`,
                      onclick: () => {
                        const neu = d.leistung === wert ? null : wert;
                        aendern(stunde, (e) => stempel.tippen(e, p.id, { art: "leistung", wert }), `${p.anzeige}: ${neu ? b.leistungText(neu) : "Bewertung entfernt"}`, zeichne);
                      },
                    },
                    leistungZeichen(wert)
                  )
                )
          ),
          lesen ? null : h("button", { type: "button", class: "symbolknopf", "aria-label": `Fehlt, Material und Beobachtung: ${p.anzeige}`, onclick: (ev) => tippen(p, ev.currentTarget) }, symbol("mehr"))
        );
      })
    );
  }

  // ---------- Menü im Kopf ----------
  function kopfMenue(anker) {
    const e = eintrag();
    aktionsMenue(anker, "Diese Stunde", [
      { text: "Verlauf des Kurses", symbolName: "verlauf", aktion: () => (location.hash = `#/verlauf/${kurs.id}`) },
      lesen ? null : kannRueckgaengig() ? { text: "Letzte Änderung rückgängig", symbolName: "wiederherstellen", aktion: () => rueckgaengig(zeichne) } : null,
      lesen || stunde.ausfallTw ? null : e && e.ausgefallen ? { text: "Doch nicht ausgefallen", symbolName: "haken", aktion: () => aendern(stunde, (x) => ((x.ausgefallen = false), x), "Stunde nicht ausgefallen", zeichne) } : { text: "Stunde fiel aus", symbolName: "schliessen", aktion: () => ausfallen() },
      lesen || !b.hatEintraege(e) ? null : { text: "Alle Bewertungen dieser Stunde zurücksetzen", symbolName: "loeschen", warnung: true, aktion: () => zuruecksetzen() },
    ]);
  }

  function ausfallen() {
    const e = eintrag();
    const setzen = () => aendern(stunde, (x) => ((x.ausgefallen = true), x), "Stunde als ausgefallen markiert", zeichne);
    if (!b.hatEintraege(e)) return setzen();
    const popup = oeffnePopup({ kicker: kurs.name, titel: "Stunde fiel aus?" });
    popup.koerper.append(hinweis("Diese Stunde hat schon Einträge. Sie bleiben gespeichert, zählen aber nicht, solange die Stunde als ausgefallen markiert ist."));
    anhaengen(popup.fuss, knopfHaupt("Als ausgefallen markieren", () => (popup.schliessen(), setzen())), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  function zuruecksetzen() {
    const popup = oeffnePopup({ kicker: kurs.name, titel: "Alles zurücksetzen?" });
    popup.koerper.append(h("p", {}, "Alle Bewertungen, Fehlzeiten und Material-Markierungen dieser Stunde werden entfernt. Vorher wird automatisch ein Sicherungspunkt angelegt."));
    const knopf = knopfHaupt("Zurücksetzen", async () => {
      knopf.disabled = true;
      try {
        await tresor.sicherungspunktAnlegen("Vor dem Zurücksetzen einer Stunde");
      } catch (f) {
        protokolliere("Sicherungspunkt", f);
      }
      popup.schliessen();
      aendern(stunde, (x) => ((x.eintraege = {}), x), "Stunde zurückgesetzt", zeichne);
    }, { symbolName: "loeschen" });
    knopf.classList.add("knopf-warnung");
    anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  zeichne();
}

// =====================================================================
// Stunde wechseln: Kurs, Datum, Stunde – oder „＋ Andere Stunde“
// =====================================================================
export function wechselPopup(stunde, kursStart) {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  let kursId = kursStart ? kursStart.id : null;
  let datum = stunde ? stunde.datum : m.isoDatum(jetzt());
  const popup = oeffnePopup({ kicker: "Schnellbewertung", titel: "Stunde wählen" });

  function zeichne() {
    const kurse = sj ? m.kurseSortiert(m.kurseImJahr(z, sj.id)) : [];
    const datumFeld = eingabe("date", datum, { onchange: (e) => ((datum = e.target.value || datum), zeichne()) });
    const kurs = kursId && m.kurs(z, kursId);
    const amTag = kurs ? b.stundenEinesTages(z, datum).stunden.filter((s) => s.kurs === kurs.id) : [];
    const raster = kurs ? m.schuljahr(z, kurs.schuljahr).stundenraster : [];
    let andere = [];
    const andereBereich = h("div", {});
    const zeigeAndere = () => {
      ersetze(
        andereBereich,
        h("p", { class: "klein leise" }, "Stunde(n) wählen – zwei direkt aufeinanderfolgende ergeben eine Doppelstunde:"),
        h(
          "div",
          { class: "chips chips-klein" },
          raster.map((s) =>
            h("button", {
              type: "button",
              class: "chip",
              "aria-pressed": String(andere.includes(s.nr)),
              onclick: () => {
                andere = andere.includes(s.nr) ? andere.filter((x) => x !== s.nr) : [...andere, s.nr].sort((a, c) => a - c).slice(-2);
                if (andere.length === 2 && andere[1] !== andere[0] + 1) andere = [s.nr];
                zeigeAndere();
              },
            }, `${s.nr}.`)
          )
        ),
        andere.length ? knopfHaupt("Öffnen", () => (popup.schliessen(), (location.hash = adresseVon(b.zusaetzlicheStunde(z, kurs.id, datum, andere))))) : null
      );
    };
    ersetze(
      popup.koerper,
      h("div", { class: "chips chips-klein", role: "group", "aria-label": "Kurs" }, kurse.map((k) => h("button", { type: "button", class: `kurs-chip kf-${k.farbe}`, "aria-pressed": String(k.id === kursId), onclick: () => ((kursId = k.id), zeichne()) }, k.name))),
      feld("Datum", datumFeld),
      kurs
        ? h(
            "div",
            { class: "formular" },
            amTag.length
              ? h("div", { class: "chips" }, amTag.map((s) => h("button", { type: "button", class: "chip", onclick: () => (popup.schliessen(), (location.hash = adresseVon(s))) }, b.stundenText(s, { mitTag: false }).split(" · ")[1])))
              : h("p", { class: "klein leise" }, "An diesem Tag hat der Kurs laut Stundenplan keine Stunde."),
            textlink("Andere Stunde", zeigeAndere, { symbolName: "hinzufuegen", pfeil: false }),
            andereBereich
          )
        : h("p", { class: "klein leise" }, "Wähle zuerst einen Kurs.")
    );
  }
  zeichne();
}

// =====================================================================
// Einstieg ohne Stunde: laufende Stunde, sonst letzte von heute, sonst Auswahl
// =====================================================================
function startAuswahl(ziel) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Schnellbewertung");
  const aktuell = b.aktuelleStunde(z, jetzt());
  if (aktuell) {
    history.replaceState(null, "", adresseVon(aktuell.stunde));
    return zeigeSchnellbewertung(ziel, { params: [aktuell.stunde.kurs, aktuell.stunde.datum, String(aktuell.stunde.stunden[0])] });
  }
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  anhaengen(
    ziel,
    ueberschrift(`Schuljahr ${sj.name}`, "Schnellbewertung"),
    h(
      "section",
      { class: "karte" },
      h("p", {}, "Heute läuft gerade keine Stunde. Welchen Kurs möchtest du bewerten?"),
      kurse.length
        ? h(
            "div",
            { class: "chips" },
            kurse.map((k) =>
              h("button", {
                type: "button",
                class: `kurs-chip kf-${k.farbe}`,
                onclick: () => {
                  const s = letzteStunde(z, k.id);
                  if (s) location.hash = adresseVon(s);
                  else wechselPopup(null, k);
                },
              }, k.name)
            )
          )
        : h("p", { class: "klein leise" }, "Noch keine Kurse angelegt."),
      h("div", { class: "aktionen" }, textlink("Stunde frei wählen", () => wechselPopup(null, null)))
    )
  );
}

/** Letzte vergangene Stunde eines Kurses (bis 60 Tage zurück), sonst die nächste. */
function letzteStunde(z, kursId) {
  const heute = jetzt();
  for (let n = 0; n <= 60; n++) {
    const d = new Date(heute);
    d.setDate(d.getDate() - n);
    const liste = b.stundenEinesTages(z, d).stunden.filter((s) => s.kurs === kursId && b.istVorbei(s, heute));
    if (liste.length) return liste[liste.length - 1];
  }
  for (let n = 0; n <= 30; n++) {
    const d = new Date(heute);
    d.setDate(d.getDate() + n);
    const liste = b.stundenEinesTages(z, d).stunden.filter((s) => s.kurs === kursId);
    if (liste.length) return liste[0];
  }
  return null;
}
