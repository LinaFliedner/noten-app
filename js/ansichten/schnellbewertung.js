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
import { aendern, rueckgaengig, kannRueckgaengig, markierung, platzMarkierung, fehltKlasse, bewertungsPopup, tpuKuerzel, speicherModus, pufferStarten, pufferBeenden, aktuellerEintrag, ungespeichert, pufferSpeichern, pufferVerwerfen } from "../funktionen/bewerten.js";
import { beobachtetZeichen, beobachtungsAuswahl } from "../funktionen/beobachten.js";
import { bemerkungenWahl } from "../funktionen/bemerkungswahl.js";
import { tpuDetail } from "../funktionen/tpudetail.js";
import * as tpu from "../speicher/tpu.js";
import * as stempel from "../speicher/stempel.js";
import * as bo from "../speicher/beobachtungen.js";
import { tischGruppe } from "../speicher/raeume.js";
import { twZeichen } from "../funktionen/twzeichen.js";
import { sitzplanAnpassen } from "../funktionen/sitzanpassen.js";
import { planFuerRaumUebernehmen } from "../speicher/sitzplan.js";
import { ohneBewertungPopup, dochBewerten } from "../funktionen/ohnebewertung.js";

export const adresseVon = (stunde) => `#/schnellbewertung/${stunde.kurs}/${stunde.datum}/${stunde.stunden[0]}` + (stunde.zusaetzlich ? `/${stunde.stunden.join("-")}` : "");

const listeSortierung = { nachSitzplan: false };
let letzteZelle = null; // zuletzt berechnete Platzgröße (gegen Springen beim Neuzeichnen)
let anpassenAn = false; // „Anpassen“ in der Sitzplan-Ansicht (nur Arbeitsspeicher)

/**
 * Optionen (Nachtrag 09.12., Pop-up): imFenster, neuZeichnen (nur das Pop-up neu), schliessen, adresseSetzen
 * (Adresse des Pop-ups ändern, ohne die Seite darunter), vorSchliessen (Rückfrage bei ungespeicherten Änderungen).
 */
export async function zeigeSchnellbewertung(ziel, optionen = {}) {
  const { params, imFenster = false, schliessen = null, vorSchliessen = () => {} } = optionen;
  const neuHier = optionen.neuZeichnen || neuZeichnenAnOrt;
  const adresseSetzen = optionen.adresseSetzen || ((adr) => history.replaceState(null, "", adr));
  const z = tresor.daten();
  const [kursId, datum, nr, zusatz] = params;
  if (!kursId) return startAuswahl(ziel, optionen, adresseSetzen);

  const kurs = m.kurs(z, kursId);
  if (!kurs) return anhaengen(ziel, ueberschrift("Schnellbewertung", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Kurs gibt es nicht mehr.")));
  let stunde = b.unterrichtsstunde(z, kurs.id, datum, nr);
  if (!stunde && zusatz) stunde = b.zusaetzlicheStunde(z, kurs.id, datum, zusatz.split("-").map(Number));
  if (!stunde) {
    anhaengen(ziel, ueberschrift("Schnellbewertung", kurs.name), h("div", { class: "karte" }, h("p", {}, "Diese Stunde steht nicht (mehr) im Stundenplan."), h("div", { class: "aktionen" }, textlink("Andere Stunde wählen", () => wechselPopup(null, kurs)))));
    return;
  }
  if (tresor.ansichtVon(kurs.id) === null) await tresor.ansichtenLaden();
  document.title = `Schnellbewertung ${kurs.name} · Grade Garden`;
  const sj = m.schuljahr(z, kurs.schuljahr);
  const lesen = m.kursNurLesen(z, kurs);
  // Speichern: automatisch (jeder Tipp) oder nur mit „Speichern“ (Arbeitskopie, Einstellungen → Schnellbewertung)
  const klick = !lesen && speicherModus() === "klick";
  if (klick) await pufferStarten(stunde);
  else pufferBeenden();
  vorSchliessen(klick ? () => schliessenFragen() : null);
  const tagInfo = b.stundenEinesTages(z, stunde.datum);
  const raumObj = stunde.raum ? raumVon(z, stunde.raum) : null;

  const kopfZeile = h("div", { class: "sb-kopfzeile" });
  // Zwischenstand (Auftrag 15): dauerhaft sichtbar, aktualisiert nach jedem Tipp
  const zwischenstand = h("div", { class: "sb-zwischenstand", role: "status", "aria-live": "polite" });
  const status = h("p", { class: "sb-status", role: "status" });
  // Stempelleiste: der aktive Stempel liegt nur im Arbeitsspeicher. Stundenwechsel, Verlassen der Seite und
  // die automatische Sperre bauen die Seite neu auf – dann ist kein Stempel mehr aktiv.
  let aktiv = null; // { art, wert?, eintrag? }
  let gerade = new Set(); // eben gestempelte Personen (kurzes Feedback auf dem Platz)
  const stempelLeiste = h("div", { class: "sb-stempelleiste", role: "toolbar", "aria-label": "Stempel", hidden: true });
  const flaeche = h("div", { class: "sb-flaeche" });
  const leiste = h("div", { class: "sb-leiste" });
  // Nachtrag „Kleinere Smileys“: Größe der Smileys in der Liste (nur dieses Gerät): klein (Standard) · mittel
  const smileyGroesse = (await tresor.geraetWertLesen("smileyGroesseListe").catch(() => null)) === "mittel" ? "mittel" : "klein";
  const arbeitsbereich = h("div", { class: `sb-arbeitsbereich sb-smiley-${smileyGroesse}` }, flaeche, stempelLeiste);

  // Schlanke Kopfzeile (Nachtrag 09.12.): eine Zeile, weiß, Kursfarbe nur als Punkt
  const ansichtOrt = h("span", { class: "sb-ansicht-ort" });
  anhaengen(
    ziel,
    h(
      "section",
      { class: "sb-kopf-schlank" + (imFenster ? " im-fenster" : "") + (klick ? " mit-speichern" : "") },
      h("span", { class: "sb-kursname" }, h("span", { class: `sb-kurspunkt kf-${kurs.farbe}`, "aria-hidden": "true" }), h("span", { class: "sb-kursname-text" }, kurs.name)),
      kopfZeile,
      ansichtOrt,
      zwischenstand,
      h("button", { type: "button", class: "symbolknopf", "aria-label": "Weitere Aktionen", onclick: (e) => kopfMenue(e.currentTarget) }, symbol("mehr"))
    ),
    tagInfo.art === "ferien" || tagInfo.art === "frei" ? hinweis(`${tagInfo.name}: An diesem Tag ist eigentlich kein Unterricht. Bewerten ist trotzdem möglich.`, { art: "hinweis-butter" }) : null,
    lesen ? h("p", { class: "klein leise" }, "Archiviert – nur lesen.") : null,
    h("div", { class: "sb-zeile" }, leiste, status),
    arbeitsbereich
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
      // kompakt: „Di 8.12. · 5.–6. Std. · 204“
      `${["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][m.ausIso(stunde.datum).getDay()]} ${Number(stunde.datum.slice(8, 10))}.${Number(stunde.datum.slice(5, 7))}. · ${b.stundenText(stunde, { mitTag: false }).split(" · ")[1]}` + (raumObj ? ` · ${raumObj.name}` : "") + (stunde.zusaetzlich ? " · zus." : ""),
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
    return aktuellerEintrag(stunde);
  }

  let eAktuell = null; // zuletzt gezeichneter Stand (für TPU-Kürzel auf Platz und Zeile)
  // TPU-Kürzel: standardmäßig nur bei aktivem Werkzeug (Beamer), sonst per Einstellung „immer anzeigen“
  const tpuSichtbar = () => (aktiv && aktiv.art === "tpu") || tpu.einstellungen(tresor.daten()).kuerzelImmer;
  const tpuStufe = (pid) => (tpuSichtbar() ? (tpu.vonStunde(eAktuell, pid) || {}).stufe || null : null);
  function zeichne() {
    const e = eintrag();
    eAktuell = e;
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
    ersetze(status);
    status.title = `${bewertet} bewertet · ${fehlen} ${fehlen === 1 ? "fehlt" : "fehlen"}`;
    zeichneZwischenstand(e);

    if (b.istAusgefallen(e, stunde)) {
      aktiv = null;
      zeichneStempel(e);
      ersetze(leiste);
      ersetze(ansichtOrt);
      // Ausfall aus Teacher Workspace: nicht hier zurücknehmbar. Eigene Markierung: zurücknehmbar.
      const ausTw = stunde.ausfallTw;
      ersetze(
        flaeche,
        h(
          "div",
          { class: "karte sb-ausgefallen" },
          h("p", { class: "heute-frei" }, "Diese Stunde ist ausgefallen."),
          ausTw ? h("p", { class: "klein" }, `Ausgefallen${ausTw.grund ? `: ${ausTw.grund}` : ""} – voreingestellt aus Teacher Workspace `, twZeichen()) : null,
          hatEintraegeText(e),
          lesen ? null : h("div", { class: "aktionen" }, knopfHaupt("Doch stattgefunden", () => aendern(stunde, (x) => (ausTw ? (x.stattgefunden = true) : null, (x.ausgefallen = false), x), "Doch stattgefunden", neuHier), { symbolName: "haken" }))
        )
      );
      return;
    }

    const modus = mitSitzplan ? tresor.ansichtVon(kurs.id) || "sitzplan" : "liste";
    arbeitsbereich.classList.toggle("sb-modus-liste", modus === "liste" || !mitSitzplan);
    ersetze(
      ansichtOrt,
      h(
        "div",
        { class: "sb-umschalter", role: "group", "aria-label": "Ansicht" },
        [
          ["sitzplan", "Sitzplan"],
          ["liste", "Liste"],
        ].map(([w, t]) =>
          h("button", { type: "button", class: "sb-umschalter-knopf", "aria-pressed": String(modus === w), disabled: w === "sitzplan" && !mitSitzplan, onclick: () => tresor.ansichtMerken(kurs.id, w).then(zeichne) }, t)
        )
      )
    );
    ersetze(
      leiste,
      modus === "liste"
        ? h("label", { class: "haken-zeile klein" }, (() => {
            const c = h("input", { type: "checkbox", checked: listeSortierung.nachSitzplan, onchange: (ev) => ((listeSortierung.nachSitzplan = ev.target.checked), zeichne()) });
            return [c, h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, "Nach Sitzplan sortieren"), listeSortierung.nachSitzplan && !mitSitzplan ? h("span", { class: "leise" }, " · Noch kein Sitzplan – alphabetisch sortiert") : null];
          })())
        : null
    );
    if (modus !== "sitzplan") anpassenAn = false;

    if (!mitSitzplan && sitz.status !== "kein-kurs") {
      flaeche.replaceChildren();
      anhaengen(
        flaeche,
        h(
          "div",
          { class: "sitzplan-leer" },
          h("p", {}, "Noch kein Sitzplan für diesen Kurs."),
          h("p", { class: "klein leise" }, raumObj && raumObj.tische.length ? `Die Tische aus Raum ${raumObj.name} sind schon da, alle Schüler*innen stehen bereit.` : "Alle Schüler*innen des Kurses stehen schon bereit."),
          lesen ? null : h("div", { class: "aktionen" }, textlink("Sitzplan anlegen", () => (location.hash = raumObj ? `#/sitzplan/${kurs.id}/${raumObj.id}` : `#/sitzplan/${kurs.id}`), { symbolName: "hinzufuegen", pfeil: false }))
        )
      );
      flaeche.append(listeAnsicht(daten, beobachtet));
      return;
    }
    if (modus === "sitzplan" && anpassenAn) {
      // Anpassen: Smileys und Stempel ausgeblendet, damit nichts versehentlich bewertet wird
      aktiv = null;
      stempelLeiste.hidden = true;
      return ersetze(flaeche, sitzplanAnpassen(sitz, {
        kurs,
        ansichtOptionen: { passend: "locker", zuschnitt: true },
        beiFertig: (gespeichert) => ((anpassenAn = false), gespeichert ? neuHier() : zeichne()),
        beiAbbrechen: () => ((anpassenAn = false), zeichne()),
      }));
    }
    ersetze(flaeche, modus === "liste" ? listeAnsicht(daten, beobachtet) : sitzplanBereich(daten, beobachtet));
  }

  // ---------- Stempelleiste („Stempel zuerst“) ----------
  const alleIds = () => personen.map((p) => p.id);
  const gleich = (x, y) => !!x && !!y && x.art === y.art && x.wert === y.wert && x.eintrag === y.eintrag;
  const stempelName = (st) =>
    st.art === "leistung" ? `Smiley ${b.leistungText(st.wert)}` : st.art === "tpu" ? "TPU" : st.art === "fehlt" ? "fehlt" : st.art === "material" ? "Material fehlt" : st.art === "verspaetet" ? "Verspätung" : st.art === "radierer" ? "Radierer" : bo.eintragText(tresor.daten(), st.eintrag);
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
    if (st.art === "tpu") {
      // TPU: jeder Tipp schaltet die Stufe dieser Stunde weiter (Keine → T → TP → TPU → Keine); nie für ganze Tische
      const pid = pids[0];
      const neu = tpu.naechsteStufe((tpu.vonStunde(e0, pid) || {}).stufe);
      feedback([pid]);
      return aendern(stunde, (e) => tpu.weiterschalten(e, pid, jetzt().toISOString()), `${(personen.find((p) => p.id === pid) || {}).anzeige || ""}: ${neu || "keine Verwarnung"}`, zeichne);
    }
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
    if (aktiv && aktiv.art === "tpu") return platz.person && tpuDetail(stunde, platz.person, zeichne);
    if (!aktiv && platz.person && tpuStufe(platz.person.id)) return tpuDetail(stunde, platz.person, zeichne);
    if (!aktiv || !platz.tisch) return;
    const gruppe = tischGruppe(sitz.tische, platz.tisch);
    const pids = sitz.plaetze.filter((x) => x.person && gruppe.has(x.tisch)).map((x) => x.person.id);
    if (navigator.vibrate) navigator.vibrate(15);
    stempeln(pids, { gruppe: true });
  }
  /** Langes Drücken auf einen Smiley-Stempel: allen Anwesenden ohne Smiley geben (nach Bestätigung). */
  function allenOhneSmiley(st) {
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
    if (!zeigen) return;
    const ids = alleIds();
    const knopf = (st, inhalt, label, extra = "", langDruck = null) => {
      const n = stempel.anzahl(e, ids, st);
      const an = gleich(aktiv, st);
      const el = h(
        "button",
        { type: "button", class: `sb-stempel ${extra}`.trim() + (an ? " aktiv" : ""), "aria-pressed": String(an), "aria-label": label, title: label },
        inhalt,
        n ? h("span", { class: "sb-stempel-zahl", "aria-label": `${n}-mal in dieser Stunde` }, String(n)) : null
      );
      // Kurzer Tipp: Stempel wählen. Langes Drücken (nur Smileys): allen ohne Smiley geben.
      let lang = false;
      let timer = null;
      if (langDruck) {
        el.addEventListener("pointerdown", () => {
          lang = false;
          clearTimeout(timer);
          timer = setTimeout(() => ((lang = true), navigator.vibrate && navigator.vibrate(15), langDruck()), 550);
        });
        for (const ende of ["pointerup", "pointerleave", "pointercancel"]) el.addEventListener(ende, () => clearTimeout(timer));
        el.addEventListener("contextmenu", (ev) => ev.preventDefault());
      }
      el.addEventListener("click", () => (lang ? (lang = false) : waehle(st)));
      return el;
    };
    // Ein Feld „Bemerkungen“ (Nachtrag 09.12.): Antippen öffnet das Pop-up mit Kategorien. Die gewählte Bemerkung
    // ist dann der aktive Stempel und steht gekürzt im Feld; × daneben hebt die Auswahl auf.
    const bemerkungFeld = () => {
      const aktivHier = aktiv && aktiv.art === "beobachtung" ? aktiv : null;
      const eintr = aktivHier && bo.eintrag(tresor.daten(), aktivHier.eintrag);
      const n = aktivHier ? stempel.anzahl(e, ids, aktivHier) : ids.filter((pid) => bo.vonStunde(e, pid).length).length;
      const oeffnen = () =>
        bemerkungenWahl({
          waehlen: (x) => {
            aktiv = { art: "beobachtung", eintrag: x.id };
            zeichne();
          },
        });
      return h(
        "div",
        { class: "sb-bem-feld" + (aktivHier ? " aktiv" : "") + (aktivHier && eintr ? ` bem-${eintr.art}` : "") },
        h(
          "button",
          {
            type: "button",
            class: "sb-stempel sb-stempel-bem" + (aktivHier ? " aktiv" : ""),
            "aria-pressed": String(!!aktivHier),
            "aria-label": aktivHier ? `Bemerkung: ${eintr ? eintr.text : ""} – antippen wählt eine andere` : "Bemerkungen: auswählen",
            title: aktivHier && eintr ? eintr.text : "Bemerkungen",
            onclick: oeffnen,
          },
          h("span", { class: "sb-stempel-symbol" }, symbol("notiz")),
          h("span", { class: "sb-bem-text" }, aktivHier && eintr ? `${bo.ARTEN[eintr.art].zeichen} ${bo.istFest(eintr.id) ? "" : eintr.text}`.trim() : "Bemerk."),
          n ? h("span", { class: "sb-stempel-zahl", "aria-label": `${n} in dieser Stunde` }, String(n)) : null
        ),
        aktivHier ? h("button", { type: "button", class: "sb-bem-aus", "aria-label": "Bemerkung abwählen", onclick: () => ((aktiv = null), zeichne()) }, "×") : null
      );
    };
    ersetze(
      stempelLeiste,
      b.LEISTUNGEN.map(([w]) => knopf({ art: "leistung", wert: w }, leistungZeichen(w), `Stempel ${leistungBeschriftung(w)} (lange drücken: allen ohne Smiley geben)`, "", () => allenOhneSmiley({ art: "leistung", wert: w }))),
      knopf({ art: "fehlt" }, fehltZeichen(), "Stempel: fehlt"),
      // Nachtrag 15.12.: „V“ – Verspätung dieser Stunde an/aus (keine Minuten, keine Fehlzeit)
      knopf({ art: "verspaetet" }, h("span", { class: "sb-v-text" }, "V"), "Stempel: Verspätung (V)"),
      knopf({ art: "material" }, h("span", { class: "sb-stempel-symbol" }, symbol("material")), "Stempel: Material fehlt"),
      bemerkungFeld(),
      h(
        "button",
        {
          type: "button",
          class: "sb-stempel sb-stempel-tpu" + (aktiv && aktiv.art === "tpu" ? " aktiv" : ""),
          "aria-pressed": String(!!(aktiv && aktiv.art === "tpu")),
          "aria-label": "TPU: Tipp auf eine Person schaltet Keine → T → TP → TPU → Keine (lange drücken: Details)",
          title: "TPU (Verwarnungen)",
          onclick: () => waehle({ art: "tpu" }),
        },
        h("span", { class: "sb-tpu-text" }, "TPU"),
        (() => {
          const n = ids.filter((pid) => tpu.vonStunde(e, pid)).length;
          return n && tpuSichtbar() ? h("span", { class: "sb-stempel-zahl" }, String(n)) : null;
        })()
      ),
      knopf({ art: "radierer" }, h("span", { class: "sb-stempel-symbol" }, symbol("radierer")), "Radierer: entfernt Smiley bzw. „fehlt“"),
      h("button", { type: "button", class: "sb-stempel", "aria-label": "Rückgängig", title: "Rückgängig", disabled: !kannRueckgaengig(), onclick: () => rueckgaengig(zeichne) }, h("span", { class: "sb-stempel-symbol" }, symbol("wiederherstellen")))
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
      beiPlatzLangDruck: (p) => tischStempeln(p),
      platzZusatz: (p) => p.person && platzMarkierung(daten[p.person.id], { beobachtet: beobachtet(p.person.id), tpu: tpuStufe(p.person.id) }),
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
      sitzKopf(),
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

  /** Kopf über dem Plan: Herkunft (Plan aus anderem Raum → „Für … übernehmen“) und „Anpassen“. */
  function sitzKopf() {
    const ziel = sitz.stundenRaum;
    return h(
      "div",
      { class: "sb-sitz-kopf" },
      sitz.andererRaum && sitz.raum
        ? h(
            "p",
            { class: "klein leise sb-sitz-herkunft" },
            `Sitzplan aus Raum ${sitz.raum.name}`,
            ziel && !lesen ? [" · ", h("button", { type: "button", class: "textlink", onclick: () => fuerRaumUebernehmen(ziel) }, `Für ${ziel.name} übernehmen`)] : null
          )
        : h("span", {}),
      lesen ? null : textlink("Anpassen", () => ((anpassenAn = true), zeichne()), { symbolName: "bearbeiten", pfeil: false, klasse: "textlink-leise sb-anpassen" })
    );
  }
  async function fuerRaumUebernehmen(ziel) {
    const belegung = Object.fromEntries(sitz.plaetze.filter((p) => p.person).map((p) => [p.id, p.person.id]));
    let r = null;
    try {
      await tresor.aendern((d) => void (r = planFuerRaumUebernehmen(d, kurs.id, sitz.raum.id, ziel.id, belegung, jetzt())));
    } catch (f) {
      protokolliere("Sitzplan übernehmen", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
      return;
    }
    meldung(`Sitzplan für ${ziel.name} übernommen – gilt ab heute.` + (r.tischeKopiert ? " Die Tische wurden mitkopiert." : "") + (r.ohnePlatz ? ` ${r.ohnePlatz} ohne Platz.` : ""));
    neuHier();
  }

  // Langes Drücken (550 ms) auf ein Element; danach wird der folgende Klick ignoriert (langGedrueckt)
  let langGedrueckt = false;
  function langDruckAuf(el, fn) {
    let timer = null;
    let start = null;
    const stopp = () => (clearTimeout(timer), (timer = null));
    el.addEventListener("pointerdown", (ev) => {
      start = [ev.clientX, ev.clientY];
      stopp();
      timer = setTimeout(() => ((langGedrueckt = true), navigator.vibrate && navigator.vibrate(15), fn()), 550);
    });
    el.addEventListener("pointermove", (ev) => start && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 10 && stopp());
    for (const ende of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ende, stopp);
    el.addEventListener("contextmenu", (ev) => ev.preventDefault());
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
        const stufe = tpuStufe(p.id);
        const zeichen = h("span", { class: "sb-zeichen" }, markierung({ material: d.material, verspaetet: b.verspaetet(d) }), beobachtet(p.id) ? beobachtetZeichen() : null, stufe ? tpuKuerzel(stufe) : null);
        if (aktiv) {
          // Stempel aktiv: ganze Zeile antippen stempelt diese Person (TPU: lange drücken öffnet die Details)
          const zeileKnopf = h(
              "button",
              { type: "button", class: "sb-stempel-zeile", "aria-label": `${p.anzeige}: ${stempelName(aktiv)}`, onclick: () => (langGedrueckt ? (langGedrueckt = false) : stempeln([p.id])) },
              h("span", { class: "sb-name" }, h("span", {}, h("strong", {}, name(p).nachname), name(p).vorname ? `, ${name(p).vorname}` : ""), zeichen),
              h("span", { class: "sb-zeile-markierung" }, markierung({ leistung: d.leistung, anwesenheit: d.anwesenheit }))
            );
          if (aktiv.art === "tpu") langDruckAuf(zeileKnopf, () => tpuDetail(stunde, p, zeichne));
          return h("li", { class: (fehlt ? "fehlt " : "") + (gerade.has(p.id) ? "gestempelt" : "") }, zeileKnopf);
        }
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
                      class: `leistungs-knopf sb-smiley-knopf ring-${wert}`,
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

  // ---------- Stand, Zurücksetzen, Speichern, Stunde abschließen (Kopfzeile, Nachtrag 09.12.) ----------
  function zeichneZwischenstand(e) {
    const z0 = tresor.daten();
    const st = b.stundenStatus(z0, stunde, e);
    const { erledigt, gesamt } = b.bewertungsStand(z0, stunde, e);
    const angaben = Object.values((e && e.eintraege) || {});
    const fehlenZahl = angaben.filter((p) => b.fehlt(p)).length;
    const vZahl = angaben.filter((p) => b.verspaetet(p)).length;
    if (st === "ausgefallen") return ersetze(zwischenstand);
    const abgeschlossen = !!(e && e.abgeschlossen);
    const offen = klick && ungespeichert(stunde);
    ersetze(
      zwischenstand,
      h("span", { class: "sb-stand", title: st === "eingetragen" ? (abgeschlossen ? "Stunde abgeschlossen" : "Alle eingetragen") : "" }, st === "eingetragen" ? symbol("haken") : null, `${erledigt} von ${gesamt}`, fehlenZahl ? ` · ${fehlenZahl} ${fehlenZahl === 1 ? "fehlt" : "fehlen"}` : "", vZahl ? ` · ${vZahl} V` : ""),
      lesen
        ? null
        : [
            h("button", { type: "button", class: "textlink textlink-leise sb-kopf-knopf sb-reset", "aria-label": "Zurücksetzen", title: "Zurücksetzen", onclick: () => zuruecksetzen() }, symbol("wiederherstellen"), h("span", { class: "sb-kopf-text" }, "Zurücksetzen")),
            klick
              ? h("button", { type: "button", class: "textlink sb-kopf-knopf sb-speichern", onclick: () => speichernJetzt() }, symbol("diskette"), "Speichern", offen ? h("span", { class: "sb-ungespeichert", title: "Ungespeicherte Änderungen", "aria-label": "Ungespeicherte Änderungen" }) : null)
              : null,
            st === "ohneBewertung"
              ? h("span", { class: "sb-ohne-hinweis" }, h("span", { class: "klein" }, symbol("haken"), ` Ohne Bewertung abgeschlossen${b.ohneBewertungText(e).replace(/^ohne Bewertung/, "")}`), h("button", { type: "button", class: "textlink sb-kopf-knopf", onclick: () => dochBewerten(stunde, kurs.name, zeichne, { speichern: klick ? ohneSpeichern : null }) }, "Doch bewerten"))
              : abgeschlossen
              ? h("button", { type: "button", class: "textlink textlink-leise sb-kopf-knopf", onclick: () => (klick ? pufferSpeichern(stunde, (x) => ((x.abgeschlossen = false), x)).then(() => zeichne()) : aendern(stunde, (x) => ((x.abgeschlossen = false), x), "Stunde wieder geöffnet", zeichne)) }, "Wieder öffnen")
              : h("button", { type: "button", class: "knopf-haupt sb-abschliessen", "aria-label": klick ? "Speichern und Stunde abschließen" : "Stunde abschließen", onclick: () => abschliessen() }, symbol("haken"), h("span", { class: "sb-lang" }, "Stunde abschließen"), h("span", { class: "sb-kurz" }, "Abschließen")),
            st === "ohneBewertung" || abgeschlossen ? null : h("button", { type: "button", class: "textlink textlink-leise sb-kopf-knopf sb-ohne", onclick: (ev) => ohneBewertungPopup(stunde, kurs.name, zeichne, { anker: ev.currentTarget, speichern: klick ? ohneSpeichern : null }) }, "Ohne Bewertung abschließen"),
          ]
    );
  }
  /** „Ohne Bewertung“ im Modus „nur mit Speichern“: gleich speichern (sonst über aendern mit „Rückgängig“). */
  function ohneSpeichern(fn) {
    return pufferSpeichern(stunde, fn).then((ok) => (ok && meldung("Gespeichert ✓"), zeichne()));
  }
  async function speichernJetzt() {
    if (await pufferSpeichern(stunde)) meldung("Gespeichert ✓");
    zeichne();
  }
  async function abschliessen() {
    if (klick) {
      if (await pufferSpeichern(stunde, (x) => ((x.abgeschlossen = true), x))) meldung("Gespeichert · Stunde abgeschlossen ✓");
      return zeichne();
    }
    aendern(stunde, (x) => ((x.abgeschlossen = true), x), "Stunde abgeschlossen", zeichne);
  }
  /** Beim Schließen mit ungespeicherten Änderungen: „Änderungen speichern?“ → true = schließen. */
  function schliessenFragen() {
    if (!ungespeichert(stunde)) return Promise.resolve(true);
    return new Promise((fertig) => {
      let entschieden = false;
      const popup = oeffnePopup({ kicker: kurs.name, titel: "Änderungen speichern?", beimSchliessen: () => !entschieden && fertig(false) });
      popup.koerper.append(h("p", {}, "Du hast Eingaben, die noch nicht gespeichert sind."));
      anhaengen(
        popup.fuss,
        knopfHaupt("Speichern", async () => {
          entschieden = true;
          const ok = await pufferSpeichern(stunde);
          popup.schliessen();
          fertig(ok);
        }),
        textlink("Verwerfen", () => {
          entschieden = true;
          pufferVerwerfen(stunde);
          popup.schliessen();
          fertig(true);
        }, { pfeil: false, klasse: "textlink-warnung" }),
        textlink("Weiter bearbeiten", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
      );
    });
  }

  // ---------- Menü im Kopf ----------
  function kopfMenue(anker) {
    const e = eintrag();
    aktionsMenue(anker, "Diese Stunde", [
      { text: "Noten-Tracker des Kurses", symbolName: "verlauf", aktion: () => (location.hash = `#/kurse/${kurs.id}/noten`) },
      lesen ? null : kannRueckgaengig() ? { text: "Letzte Änderung rückgängig", symbolName: "wiederherstellen", aktion: () => rueckgaengig(zeichne) } : null,
      lesen ? null : stunde.ausfallTw || (e && e.ausgefallen) ? { text: "Doch stattgefunden", symbolName: "haken", aktion: () => aendern(stunde, (x) => (stunde.ausfallTw ? (x.stattgefunden = true) : null, (x.ausgefallen = false), x), "Doch stattgefunden", neuHier) } : { text: "Stunde fiel aus", symbolName: "schliessen", aktion: () => ausfallen() },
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

  /** Zurücksetzen: nur diese Stunde. Vorher ein Sicherungspunkt, danach 10 Sekunden „Rückgängig“. */
  function zuruecksetzen() {
    const alleEntfernen = async (popup) => {
      try {
        await tresor.sicherungspunktAnlegen("Vor dem Zurücksetzen einer Stunde");
      } catch (f) {
        protokolliere("Sicherungspunkt", f);
      }
      popup.schliessen();
      aendern(stunde, (x) => ((x.eintraege = {}), delete x.beobachtungen, delete x.tpu, x), "Alle Eingaben dieser Stunde entfernt", zeichne, { dauer: 10000 });
    };
    const popup = oeffnePopup({ kicker: kurs.name, titel: klick ? "Zurücksetzen" : "Alle Eingaben dieser Stunde entfernen?" });
    popup.koerper.append(h("p", {}, "Smileys, „fehlt“, Material und Bemerkungen dieser Stunde. Andere Stunden bleiben unverändert. Vorher wird automatisch ein Sicherungspunkt angelegt."));
    if (klick) {
      anhaengen(
        popup.fuss,
        knopfHaupt("Zum letzten gespeicherten Stand", () => (pufferVerwerfen(stunde), popup.schliessen(), meldung("Zurück zum gespeicherten Stand."), zeichne()), { symbolName: "wiederherstellen" }),
        textlink("Alle Eingaben dieser Stunde entfernen", () => alleEntfernen(popup), { pfeil: false, klasse: "textlink-warnung" }),
        textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
      );
      return;
    }
    const knopf = knopfHaupt("Entfernen", () => ((knopf.disabled = true), alleEntfernen(popup)), { symbolName: "loeschen" });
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
function startAuswahl(ziel, optionen = {}, adresseSetzen = (adr) => history.replaceState(null, "", adr)) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Schnellbewertung");
  const aktuell = b.aktuelleStunde(z, jetzt());
  if (aktuell) {
    adresseSetzen(adresseVon(aktuell.stunde));
    return zeigeSchnellbewertung(ziel, { ...optionen, params: [aktuell.stunde.kurs, aktuell.stunde.datum, String(aktuell.stunde.stunden[0])] });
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
