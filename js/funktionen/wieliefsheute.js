// Freundliche Erinnerung „Wie lief's heute?“ – ein kleiner Zettel im Bullet-Journal-Stil.
// Regeln (wann, welche Sterne) ausschließlich aus js/speicher/erinnerungheute.js;
// Stern-Zustand aus dem zentralen Stundenstatus; Stern-Form aus der Sternen-Karte.
import { h, ersetze, anhaengen, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { seitenwechsel } from "../kern/seite.js";
import * as tresor from "../speicher/tresor.js";
import * as eh from "../speicher/erinnerungheute.js";
import { STERN } from "./korrekturtracker.js";
import { langDruck } from "./journal.js";
import { aendern } from "./bewerten.js";
import { adresseVon } from "../ansichten/schnellbewertung.js";
import { wochensicherungFaellig, sicherungsKnopf } from "./wochensicherung.js";

const NS = "http://www.w3.org/2000/svg";
let offen = null; // aktuell offenes Pop-up
let rueckkehr = null; // { kennung, zustand } – nach der Schnellbewertung wieder öffnen und Stern füllen
let zaehler = 0;

// Nach der Schnellbewertung (beliebiger Seitenwechsel weg von ihr): Erinnerung wieder öffnen
seitenwechsel.add((adresse) => {
  if (!rueckkehr || String(adresse).startsWith("#/schnellbewertung")) return;
  const r = rueckkehr;
  rueckkehr = null;
  setTimeout(() => tresor.istEntsperrt() && zeigeWieLiefsHeute({ animiere: r }), 120);
});
tresor.beiSperre(() => ((rueckkehr = null), (offen = null)));

/** Tageswerte (Gerät) lesen/schreiben – Fehler nie nach außen (Erinnerung ist ein Extra). */
async function tageswerte() {
  try {
    return (await tresor.geraetWertLesen("erinnerung-tage")) || {};
  } catch (f) {
    protokolliere("Erinnerung lesen", f);
    return {};
  }
}
async function tageswerteSchreiben(w) {
  try {
    await tresor.geraetWertSchreiben("erinnerung-tage", w);
  } catch (f) {
    protokolliere("Erinnerung speichern", f);
  }
}

/** Nach dem Entsperren / Zurückkehren in die App: von selbst zeigen, wenn fällig. Gibt true zurück, wenn gezeigt. */
export async function wieLiefsHeuteAutomatisch() {
  if (offen || document.querySelector(".popup-hintergrund")) return false;
  const z = tresor.daten();
  const t = await tageswerte();
  if (!eh.automatischFaellig(z, jetzt(), t)) return false;
  await tageswerteSchreiben(eh.angezeigt(t, jetzt()));
  await zeigeWieLiefsHeute({ automatisch: true });
  return true;
}

/** Pop-up öffnen (auch von Hand über den Stern-Knopf der Startseite). */
export async function zeigeWieLiefsHeute({ animiere = null } = {}) {
  if (offen) offen.schliessen();
  const id = ++zaehler;
  const popup = oeffnePopup({
    beimSchliessen: () => {
      if (offen === popup) offen = null;
    },
  });
  offen = popup;
  popup.fenster.classList.add("wlh-karte");
  popup.fenster.parentElement.classList.add("wlh-hintergrund");
  popup.fenster.setAttribute("aria-label", "Wie lief's heute?");

  // Hinweis „Stern antippen zum Bewerten“ nur bei den ersten drei Malen
  let hinweisZeigen = false;
  try {
    const n = (await tresor.geraetWertLesen("erinnerung-hinweis")) || 0;
    hinweisZeigen = n < eh.HINWEIS_ANZAHL;
    if (hinweisZeigen) await tresor.geraetWertSchreiben("erinnerung-hinweis", n + 1);
  } catch (f) {
    protokolliere("Erinnerung Hinweis", f);
  }
  const freitag = jetzt().getDay() === 5;
  let sicherungFaellig = false;
  try {
    sicherungFaellig = freitag && (await wochensicherungFaellig());
  } catch {
    sicherungFaellig = false;
  }

  const satz = h("p", { class: "wlh-satz" });
  const linie = h("div", { class: "wlh-bereich" });
  const gesternBereich = h("div", { class: "wlh-bereich wlh-gestern-bereich" });

  function zeichne(anim = null) {
    if (id !== zaehler) return;
    const z = tresor.daten();
    const { heute, gestern } = eh.inhalt(z, jetzt());
    const fertig = eh.alleErledigt([...heute, ...gestern]);
    ersetze(
      satz,
      fertig
        ? h("span", { class: "wlh-fertig" }, "Alles festgehalten – schönen Feierabend!")
        : heute.length
          ? "Wenn du magst, halte noch kurz fest, wie deine Stunden gelaufen sind."
          : "Heute ist noch keine Stunde vorbei."
    );
    ersetze(linie, heute.length ? sternenlinie(heute, anim) : null);
    ersetze(gesternBereich, gestern.length ? [h("p", { class: "wlh-gestern" }, "gestern"), sternenlinie(gestern, anim, { klein: true })] : null);
    if (fertig) {
      // Kein Konfetti, kein Ton: kurz stehen lassen, dann von selbst schließen (oder sofort per Tipp)
      popup.fenster.addEventListener("click", () => popup.schliessen(), { once: true });
      setTimeout(() => offen === popup && popup.schliessen(), 2500);
    }
  }

  function sternenlinie(sterne, anim, { klein = false } = {}) {
    const groesse = klein ? "klein" : sterne.length > 4 ? "mittel" : "gross";
    return h(
      "ol",
      { class: `wlh-linie wlh-${groesse}`, style: `--anzahl:${sterne.length}` },
      sterne.map((st) => sternElement(st, anim && anim.kennung === st.stunde.kennung && anim.zustand !== st.zustand))
    );
  }

  function sternElement(st, ploppen) {
    const { stunde: s, kurs: k, zustand } = st;
    const knopf = h(
      "button",
      {
        type: "button",
        class: `wlh-stern-knopf kf-${k.farbe}`,
        "aria-label": `${k.name}, ${st.text}: ${{ offen: "noch offen", halb: "Zwischenstand gespeichert", voll: "eingetragen", ausgefallen: "ausgefallen" }[zustand]}. Antippen öffnet die Schnellbewertung, lange drücken für „ausgefallen“.`,
        onclick: () => {
          rueckkehr = { kennung: s.kennung, zustand };
          popup.schliessen();
          location.hash = adresseVon(s);
        },
      },
      sternSvg(zustand, ploppen)
    );
    const menue = (anker) =>
      s.ausfallTw
        ? aktionsMenue(anker, k.name, [{ text: "Ausfall laut Teacher Workspace – dort änderbar", symbolName: "info", aktion: () => {} }])
        : aktionsMenue(anker, `${k.name} · ${st.text}`, [
            zustand === "ausgefallen"
              ? { text: "Doch stattgefunden", symbolName: "haken", aktion: () => aendern(s, (x) => ((x.ausgefallen = false), x), `${k.name}: doch stattgefunden`, () => zeichne()) }
              : { text: "Stunde ist ausgefallen", symbolName: "schliessen", aktion: () => aendern(s, (x) => ((x.ausgefallen = true), x), `${k.name}: ausgefallen`, () => zeichne()) },
          ]);
    langDruck(knopf, () => menue(knopf));
    return h(
      "li",
      { class: `wlh-stern kf-${k.farbe} wlh-${zustand}` },
      knopf,
      h("button", { type: "button", class: "wlh-mehr", "aria-label": `${k.name}: weitere Möglichkeiten`, onclick: (ev) => menue(ev.currentTarget) }, symbol("mehr")),
      h("span", { class: "wlh-kurs" }, k.name),
      h("span", { class: "wlh-std" }, st.text)
    );
  }

  anhaengen(
    popup.koerper,
    h("img", { class: "wlh-tasse", src: "assets/bilder/kaffeetasse.png", alt: "", width: "249", height: "224", decoding: "async" }),
    h("p", { class: "wlh-kicker" }, "Kleine Erinnerung"),
    h("h2", { class: "wlh-titel" }, "Wie lief's heute?"),
    schwung(),
    satz,
    linie,
    hinweisZeigen ? h("p", { class: "wlh-hinweis" }, "Stern antippen zum Bewerten") : null,
    gesternBereich,
    sicherungFaellig ? h("p", { class: "wlh-sicherung" }, "Magst du noch kurz die Woche sichern? ", sicherungsKnopf({ text: "Jetzt sichern" })) : null
  );
  anhaengen(
    popup.fuss,
    textlink("Heute nicht mehr erinnern", async () => {
      popup.schliessen();
      await tageswerteSchreiben(eh.nichtMehrHeute(await tageswerte(), jetzt()));
    }, { pfeil: false, klasse: "wlh-nicht-mehr" }),
    h("button", { type: "button", class: "wlh-spaeter", onclick: () => popup.schliessen() }, "Später")
  );
  zeichne(animiere);
}

/** Handgezeichneter Schwung unter dem Titel. */
function schwung() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 120 12");
  svg.setAttribute("class", "wlh-schwung");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<path d="M2 8C20 3 38 3 56 6S94 11 118 4"/>';
  return svg;
}

let clipNr = 0;
/** Stern in derselben Form wie auf der Sternen-Karte; halb = linke Hälfte gefüllt. */
function sternSvg(zustand, ploppen) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("class", "wlh-stern-bild" + (ploppen ? " wlh-ploppen" : ""));
  svg.setAttribute("aria-hidden", "true");
  const id = `wlh-halb-${++clipNr}`;
  svg.innerHTML =
    (zustand === "halb" ? `<path class="wlh-grund" d="${STERN}"/><clipPath id="${id}"><rect x="0" y="0" width="21" height="42"/></clipPath><path class="wlh-fuellung" clip-path="url(#${id})" d="${STERN}"/>` : "") +
    `<path class="wlh-umriss" d="${STERN}"/>`;
  return svg;
}
