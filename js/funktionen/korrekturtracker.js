// ===================================================================
// Korrekturtracker als Sternen-Karte (Auftrag 13) – Startseite und Kopf der Korrekturansicht.
// Wie eine Stempelkarte: ein Stern pro Arbeit. Die Sterne gehören keiner festen Person, sie füllen sich
// der Reihe nach – in der Reihenfolge, in der Noten (bzw. NB/nachschreiben) eingetragen wurden (eintraege[pid].benotet).
// KEINE Kopie: Alles wird aus der schriftlichen Leistung abgelesen; gespeichert wird mit denselben Funktionen
// wie in Notentabelle und Korrekturliste (korr.noteSetzen, korr.punkteSetzen, noten.eintragSetzen).
// ===================================================================
import * as nm from "./notenmarke.js";
import { h, anhaengen, ersetze, textlink, knopfHaupt, eingabe, hinweis } from "../kern/dom.js";
import * as ab from "../speicher/abgabe.js";
import { jetzt } from "../kern/zeit.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as korr from "../speicher/korrekturen.js";
import { anzeigeNamen } from "../speicher/sitzplan.js";
import { notenAuswahl, notenAendern } from "./notenauswahl.js";
import { journalKopf, augeZu } from "./journal.js";
import * as tresor from "../speicher/tresor.js";

const WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const komma = (x, s = 1) => x.toFixed(s).replace(".", ",");
const hatNote = (e) => !!e && e.note !== undefined && e.note !== null && e.note !== "";
// Nachtrag 11.12.: „Anwesenheit erfassen“ – Leistungen, deren Karte gerade im Anwesenheitsmodus ist (nur Arbeitsspeicher)
const anwesenheitsModus = new Set();
export const anwesenheitStarten = (leistungId) => anwesenheitsModus.add(leistungId);
const STATUS_TEXT = { benotet: "benotet", nb: "NB", nachschreiben: "nachschreiben", fehlt: "fehlt", mitgeschrieben: "mitgeschrieben", offen: "offen" };

// Achtzackiger, leicht unregelmäßiger Stern (wirkt handgezeichnet)
export const STERN = (() => {
  const zacken = 8;
  const pkt = [];
  const wackel = [1, 0.96, 1.03, 0.98, 1.01, 0.97, 1.02, 0.99];
  for (let i = 0; i < zacken * 2; i++) {
    const w = (Math.PI * i) / zacken - Math.PI / 2;
    const r = i % 2 ? 9.2 : 19 * wackel[(i / 2) | 0];
    pkt.push(`${(21 + r * Math.cos(w)).toFixed(1)},${(21.5 + r * Math.sin(w)).toFixed(1)}`);
  }
  return `M${pkt.join("L")}Z`;
})();
export function sternBild(art) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 42 42");
  svg.setAttribute("class", `stern-bild stern-${art}`);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="${STERN}"/>`;
  return svg;
}

/** Strichliste: 5er-Bündel und Rest. */
function striche(anzahl) {
  const teile = [];
  for (let i = 0; i < Math.floor(anzahl / 5); i++) teile.push(h("span", { class: "kt-j-fuenf" }, "||||"));
  if (anzahl % 5) teile.push(h("span", { class: "kt-j-rest" }, "|".repeat(anzahl % 5)));
  return teile;
}

/** Reihenfolge der Sterne: belegte (Note, NB, nachschreiben) nach Zeitpunkt, dann die offenen. */
export function sternReihe(z, l) {
  const personen = korr.reihenfolge(z, l, "stapel");
  const stapel = new Map(personen.map((p, i) => [p.id, i]));
  const ein = (pid) => (l.eintraege || {})[pid] || {};
  const belegt = personen.filter((p) => { const e = ein(p.id); return hatNote(e) || e.nb || e.nachschreiben; });
  belegt.sort((a, b) => {
    const za = ein(a.id).benotet || "";
    const zb = ein(b.id).benotet || "";
    if (za !== zb) return !za ? -1 : !zb ? 1 : za < zb ? -1 : 1; // ohne Zeitpunkt (früher eingetragen) zuerst
    return stapel.get(a.id) - stapel.get(b.id);
  });
  return { belegt, offen: personen.length - belegt.length, personen };
}

/**
 * Sternen-Karte einer Korrektur. neu = neu zeichnen nach einer Änderung.
 * Optionen: menue (Knopf „…“), zusatz (Zeile unter der Karte), mitLink (Link „Zur Korrektur“).
 */
export function korrekturTracker(z, l, { neu, menue = null, zusatz = null, mitLink = true, ebene = "h2" } = {}) {
  const k = m.kurs(z, l.kurs);
  const sekII = m.istSekII(k);
  const lesen = m.kursNurLesen(z, k);
  const verdeckt = augeZu();
  const { belegt, offen, personen } = sternReihe(z, l);
  const namen = anzeigeNamen(personen);
  const ein = (pid) => (l.eintraege || {})[pid] || {};
  const f = korr.fortschritt(z, l);
  const geschafft = personen.length > 0 && belegt.every((p) => hatNote(ein(p.id)) || ein(p.id).nb) && offen === 0;
  const spiegel = n.notenspiegel(z, l);
  // Nachtrag 11.12.: Abgabestatus (eine Datenquelle für „fehlt“: Unterrichtsstunde des Tages, siehe abgabe.js)
  const stunden = ab.stundenDerArbeit(z, l);
  const statusVon = (pid) => ab.status(z, l, pid, stunden);
  const zaehl = ab.zaehlung(z, l);
  const modus = anwesenheitsModus.has(l.id) && !lesen;
  const arbeiten = ab.ohneNamen(l);
  const mitAufgaben = !!(l.korrektur.aufgabenAn && (l.korrektur.aufgaben || []).length);
  const r = l.korrektur.rueckgabe;
  const speichern = (fn, text) =>
    notenAendern((d) => {
      m.pruefeKursBeschreibbar(d, k);
      fn(d.leistungen.find((x) => x.id === l.id));
    }, text, neu);

  // ---------- Sterne ----------
  // Nachtrag 11.12.: Unter JEDEM Stern steht der Name – auch ohne Note. Ein Tipp auf einen leeren Stern öffnet die
  // Notenauswahl für genau diese Person. Reihenfolge wie bisher: belegte nach Zeitpunkt, dann die offenen (Stapel).
  const belegtIds = new Set(belegt.map((p) => p.id));
  const offenePersonen = personen.filter((p) => !belegtIds.has(p.id));
  const sternFuer = (p) => {
    const e = ein(p.id);
    const st = statusVon(p.id);
    const name = nm.vollerName(p);
    const art = hatNote(e) || e.nb ? "voll" : e.nachschreiben || st === "fehlt" ? "gestrichelt" : "offen";
    const belegtJa = hatNote(e) || e.nb || e.nachschreiben;
    return h(
      "button",
      {
        type: "button",
        class: `stern stern-${art}` + (st === "fehlt" ? " stern-fehlt" : "") + (modus ? " stern-modus" : ""),
        disabled: lesen,
        "aria-label": `${name}: ${hatNote(e) ? (verdeckt ? "korrigiert" : `Note ${e.note}`) : STATUS_TEXT[st]}${modus ? " – antippen: fehlt / mitgeschrieben" : ""}`,
        onclick: (ev) => (modus ? anwesenheitTippen(p, st) : belegtJa ? gefuellterStern(ev.currentTarget, p) : offenerStern(ev.currentTarget, p)),
      },
      h("span", { class: "stern-form" }, sternBild(art), st === "mitgeschrieben" ? h("span", { class: "stern-haken", "aria-hidden": "true" }, symbol("haken")) : null),
      nm.unterPunkt({
        name,
        note: hatNote(e) ? e.note : null,
        sonder: nm.sonderVon(e) || (st === "fehlt" ? "fehlt" : null),
        sekII,
        ueberschrieben: !!(e.korrektur && e.korrektur.ueberschrieben),
        aufgabenpunkte: mitAufgaben && e.korrektur && e.korrektur.punkte ? korr.berechnung(l.korrektur, sekII, e.korrektur).summe : null,
        verdeckt,
      })
    );
  };
  // Arbeiten ohne Namen: eigene gestrichelte Sterne am Ende
  const arbeitStern = (a) =>
    h(
      "button",
      { type: "button", class: "stern stern-ohne", disabled: lesen || modus, "aria-label": `${ab.arbeitName(a)}${hatNote(a.eintrag) && !verdeckt ? `: Note ${a.eintrag.note}` : ""}`, onclick: (ev) => arbeitMenue(ev.currentTarget, a) },
      h("span", { class: "stern-form" }, sternBild(hatNote(a.eintrag) ? "voll" : "gestrichelt")),
      nm.unterPunkt({
        name: ab.arbeitName(a),
        note: hatNote(a.eintrag) ? a.eintrag.note : null,
        sekII,
        aufgabenpunkte: mitAufgaben && a.eintrag.korrektur && a.eintrag.korrektur.punkte ? korr.berechnung(l.korrektur, sekII, a.eintrag.korrektur).summe : null,
        verdeckt,
      })
    );
  const sterne = [...belegt.map(sternFuer), ...offenePersonen.map(sternFuer), ...arbeiten.map(arbeitStern)];

  // ---------- Speichern der Anwesenheit (Korrektur + Unterrichtsstunde des Tages) ----------
  async function anwesenheitSpeichern(aenderungen, text = "") {
    try {
      const zd = tresor.daten();
      const ld = zd.leistungen.find((x) => x.id === l.id);
      const plan = ab.anwesenheitPlan(zd, ld, aenderungen);
      await tresor.aendern((d) => {
        m.pruefeKursBeschreibbar(d, k);
        plan.korrektur(d.leistungen.find((x) => x.id === l.id).korrektur);
      });
      for (const s of plan.stunden) await tresor.unterrichtAendern(s.stunde.schuljahr, s.stunde.kennung, s.fn);
      if (text) meldung(text);
    } catch (fehler) {
      meldung(fehler && fehler.code === "ARCHIVIERT" ? "Archiviert – nur lesen." : "Das hat nicht geklappt. Bitte noch einmal tippen.", { fehler: true });
    }
    neu();
  }
  function anwesenheitTippen(p, st) {
    if (st === "benotet" || st === "nb" || st === "nachschreiben") return meldung(`${nm.vollerName(p)} hat schon einen Eintrag (${STATUS_TEXT[st]}).`);
    anwesenheitSpeichern({ [p.id]: st === "fehlt" ? "m" : "f" });
  }

  // ---------- Pop-up: leerer Stern → Notenauswahl für genau diese Person ----------
  function offenerStern(anker, p) {
    const popup = oeffnePopup({ kicker: `${k.name} · ${l.titel}`, titel: nm.vollerName(p), anker });
    notenSchritt(popup, p);
  }

  // ---------- Pop-up: offener Stern → Person → Note ----------
  function werIstFertig(anker, { tauschVon = null } = {}) {
    const zd = tresor.daten();
    const ld = zd.leistungen.find((x) => x.id === l.id);
    const ohneNote = korr.reihenfolge(zd, ld, "alpha").filter((p) => !hatNote((ld.eintraege || {})[p.id]) && p.id !== tauschVon);
    const popup = oeffnePopup({ kicker: `${k.name} · ${l.titel}`, titel: tauschVon ? "Andere Person" : "Wer ist fertig?", anker });
    const suche = ohneNote.length > 20 ? h("input", { type: "search", placeholder: "Name suchen", "aria-label": "Name suchen" }) : null;
    const chips = h("div", { class: "chips stern-namen" });
    const zeichneChips = () =>
      ersetze(
        chips,
        ohneNote
          .filter((p) => !suche || `${p.vorname} ${p.nachname}`.toLowerCase().includes(suche.value.trim().toLowerCase()))
          .map((p) => h("button", { type: "button", class: `chip kurs-chip kf-${k.farbe}`, onclick: () => notenSchritt(popup, p, { tauschVon }) }, namen.get(p.id) || p.vorname))
      );
    if (suche) suche.addEventListener("input", zeichneChips);
    zeichneChips();
    anhaengen(popup.koerper, ohneNote.length ? [suche, chips] : h("p", {}, "Alle haben schon eine Note."));
  }

  function notenSchritt(popup, p, { tauschVon = null } = {}) {
    const name = nm.vollerName(p) || namen.get(p.id) || p.vorname;
    popup.setzeTitel(`${k.name} · ${l.titel}`, name);
    const text = (w) => `${name}: ${w === null ? "Note entfernt" : `Note ${w}`}`;
    const nachTausch = (ld) => {
      if (tauschVon) {
        // Verwechselt: Note und Zeitpunkt der anderen Person übernehmen, dort entfernen
        const alt = (ld.eintraege || {})[tauschVon] || {};
        const zeit = alt.benotet;
        n.eintragSetzen(ld, tauschVon, { note: null, nb: null, nachschreiben: null });
        const weg = ld.eintraege[tauschVon];
        if (weg && weg.korrektur) n.eintragSetzen(ld, tauschVon, { korrektur: { ...weg.korrektur, angefangen: false } });
        const x = ld.eintraege[p.id];
        if (x && zeit) x.benotet = zeit;
      }
    };
    if (mitAufgaben) {
      punkteEingabe(popup, ein(p.id), (punkte) => {
        popup.schliessen();
        speichern((ld) => {
          for (const a of l.korrektur.aufgaben || []) korr.punkteSetzen(ld, p.id, a.id, punkte[a.id] ?? null, sekII);
          nachTausch(ld);
        }, `${name}: Punkte gespeichert`);
      }, klein(popup, p, name));
      return;
    }
    // Die eine Notenauswahl: ein Tipp = fertige Note; erst danach schließt sich das Pop-up.
    const zu = (fn) => () => (popup.schliessen(), fn());
    ersetze(
      popup.koerper,
      notenAuswahl(
        sekII,
        ein(p.id).note ?? null,
        (w) => {
          popup.schliessen();
          speichern((ld) => {
            korr.noteSetzen(ld, p.id, w);
            nachTausch(ld);
          }, text(w));
        },
        {
          extras: {
            // Nachtrag 11.12.: Abgabestatus statt Note
            ...(hatNote(ein(p.id)) || tauschVon ? {} : {
              status: statusVon(p.id),
              mitgeschrieben: zu(() => anwesenheitSpeichern({ [p.id]: "m" }, `${name}: mitgeschrieben`)),
              fehlt: zu(() => anwesenheitSpeichern({ [p.id]: "f" }, `${name}: fehlt`)),
            }),
            nachschreiben: zu(() => speichern((ld) => n.eintragSetzen(ld, p.id, { nachschreiben: true, note: null, nb: null }), `${name}: nachschreiben`)),
            nb: zu(() => speichern((ld) => n.eintragSetzen(ld, p.id, { nb: true, note: null, nachschreiben: null }), `${name}: NB`)),
            entfernen: zu(() => speichern((ld) => n.eintragSetzen(ld, p.id, { note: null, nb: null, nachschreiben: null }), `${name}: Note entfernt`)),
          },
        }
      )
    );
    ersetze(popup.fuss);
    popup.fenster.classList.add("noten-popup");
  }

  /** Aufgabenpunkte: Felder je Aufgabe, berechnete Note (für Personen und Arbeiten ohne Namen). */
  function punkteEingabe(popup, eintrag, beimSpeichern, zusatz = null) {
    const punkte = { ...(((eintrag || {}).korrektur || {}).punkte || {}) };
    const anzeige = h("p", { class: "stern-berechnet" });
    const zeige = () => {
      const b = korr.berechnung(l.korrektur, sekII, { punkte });
      anzeige.textContent = b.vollstaendig ? `${komma(b.summe, 1).replace(",0", "")} / ${b.max} Punkte · Note ${b.note}` : `${b.ausgefuellt} von ${(l.korrektur.aufgaben || []).length} Aufgaben eingetragen`;
    };
    const felder = (l.korrektur.aufgaben || []).map((a) => {
      const f2 = eingabe("number", punkte[a.id] ?? "", { min: 0, max: a.max, step: 0.5, inputmode: "decimal", "aria-label": `${a.name} (max. ${a.max})` });
      f2.addEventListener("input", () => ((punkte[a.id] = f2.value === "" ? undefined : Number(f2.value)), zeige()));
      return h("label", { class: "stern-punkt-feld" }, h("span", {}, a.name, h("small", { class: "leise" }, ` / ${a.max}`)), f2);
    });
    zeige();
    ersetze(popup.koerper, h("div", { class: "stern-punkte" }, felder), anzeige);
    ersetze(popup.fuss, knopfHaupt("Speichern", () => beimSpeichern(punkte)), zusatz);
  }

  // ---------- Arbeiten ohne Namen (Nachtrag 11.12.) ----------
  const arbeitAktuell = (id) => ab.ohneNamen(tresor.daten().leistungen.find((x) => x.id === l.id)).find((x) => x.id === id);
  function arbeitMenue(anker, a) {
    const name = ab.arbeitName(a);
    const popup = oeffnePopup({ kicker: `${k.name} · ${l.titel}`, titel: name, anker });
    anhaengen(
      popup.koerper,
      h("p", {}, hatNote(a.eintrag) ? (verdeckt ? "korrigiert" : `Note ${nm.minus(a.eintrag.note)}`) : "noch keine Note"),
      a.merkmal ? h("p", { class: "klein leise" }, `Erkennungsmerkmal: ${a.merkmal}`) : null,
      h(
        "div",
        { class: "menue-liste" },
        h("button", { type: "button", class: "menue-eintrag", onclick: () => arbeitNote(popup, a) }, symbol("bearbeiten"), h("span", {}, hatNote(a.eintrag) ? "Note ändern" : "Note eintragen")),
        h("button", { type: "button", class: "menue-eintrag", onclick: () => (popup.schliessen(), zuordnenPopup(anker, a)) }, symbol("person"), h("span", {}, "Zuordnen")),
        h("button", { type: "button", class: "menue-eintrag", onclick: () => merkmalSchritt(popup, a) }, symbol("notiz"), h("span", {}, "Erkennungsmerkmal")),
        h("button", { type: "button", class: "menue-eintrag warnung", onclick: () => (popup.schliessen(), speichern((ld) => ab.arbeitEntfernen(ld, a.id), `${name} entfernt`)) }, symbol("loeschen"), h("span", {}, "Entfernen"))
      )
    );
  }
  function arbeitNote(popup, a) {
    const name = ab.arbeitName(a);
    popup.setzeTitel(`${k.name} · ${l.titel}`, name);
    const aendern = (fn, text) => speichern((ld) => void ab.arbeitAendern(ld, a.id, fn), text);
    if (mitAufgaben) {
      punkteEingabe(popup, a.eintrag, (punkte) => {
        popup.schliessen();
        aendern((schein, id) => {
          for (const x of l.korrektur.aufgaben || []) korr.punkteSetzen(schein, id, x.id, punkte[x.id] ?? null, sekII);
        }, `${name}: Punkte gespeichert`);
      });
      return;
    }
    ersetze(
      popup.koerper,
      notenAuswahl(sekII, a.eintrag.note ?? null, (w) => (popup.schliessen(), aendern((schein, id) => korr.noteSetzen(schein, id, w), `${name}: Note ${w}`)), {
        extras: { entfernen: () => (popup.schliessen(), aendern((schein, id) => n.eintragSetzen(schein, id, { note: null }), `${name}: Note entfernt`)) },
      })
    );
    ersetze(popup.fuss);
    popup.fenster.classList.add("noten-popup");
  }
  function merkmalSchritt(popup, a) {
    popup.setzeTitel(ab.arbeitName(a), "Erkennungsmerkmal");
    const feld = h("input", { type: "text", maxlength: "80", placeholder: "z. B. grüner Fineliner, Aufgabe 3 fehlt", "aria-label": "Erkennungsmerkmal", "data-kein-entwurf": "" });
    feld.value = a.merkmal || "";
    ersetze(popup.koerper, feld, h("p", { class: "klein leise" }, "Nur für dich sichtbar – nicht in Gesprächen, PDFs oder Exporten."));
    ersetze(
      popup.fuss,
      knopfHaupt("Speichern", () => {
        popup.schliessen();
        speichern((ld) => {
          const x = ab.ohneNamen(ld).find((y) => y.id === a.id);
          if (x) x.merkmal = feld.value.trim();
        }, "Erkennungsmerkmal gespeichert");
      })
    );
    feld.focus({ preventScroll: true });
  }
  function zuordnenPopup(anker, a0) {
    const a = arbeitAktuell(a0.id) || a0;
    const name = ab.arbeitName(a);
    const zd = tresor.daten();
    const v = ab.vorschlag(zd, zd.leistungen.find((x) => x.id === l.id));
    const popup = oeffnePopup({ kicker: `${l.titel} · ${name}`, titel: "Wer könnte es sein?", anker });
    const GRUND = { benotet: "hat schon eine Note", fehlt: "fehlt", nachschreiben: "schreibt nach", nb: "NB" };
    const chip = (p, klasse = "") => h("button", { type: "button", class: `chip kurs-chip kf-${k.farbe} ${klasse}`.trim(), onclick: () => bestaetigen(p) }, nm.vollerName(p));
    const zeichne = () => {
      ersetze(
        popup.koerper,
        !v.erfasst ? hinweis(`Für den ${m.datumDeutsch(l.datum)} ist keine Anwesenheit erfasst – die Vorschläge sind ungenauer.`, { art: "hinweis-butter" }) : null,
        v.inFrage.length === 1 ? h("p", { class: "zo-nur" }, "Passt nur auf: ", h("strong", {}, nm.vollerName(v.inFrage[0]))) : null,
        a.merkmal ? h("p", { class: "klein leise" }, `Erkennungsmerkmal: ${a.merkmal}`) : null,
        h("h3", { class: "zo-gruppe" }, `Kommt in Frage (${v.inFrage.length})`),
        v.inFrage.length ? h("div", { class: "chips" }, v.inFrage.map((p) => chip(p))) : h("p", { class: "klein leise" }, "Niemand – alle Mitschreibenden haben schon eine Note."),
        v.vielleicht.length ? [h("h3", { class: "zo-gruppe" }, `Vielleicht (${v.vielleicht.length})`), h("p", { class: "klein leise" }, "Anwesenheit nicht erfasst, noch keine Note."), h("div", { class: "chips zo-vielleicht" }, v.vielleicht.map((p) => chip(p, "zo-blass")))] : null,
        v.nicht.length
          ? h("details", { class: "zo-nicht" }, h("summary", {}, `Kommt nicht in Frage (${v.nicht.length})`), h("ul", { class: "klein" }, v.nicht.map((x) => h("li", {}, `${nm.vollerName(x.person)} – ${GRUND[x.grund] || x.grund}`))))
          : null
      );
      ersetze(popup.fuss);
    };
    const bestaetigen = (p) => {
      const pn = nm.vollerName(p);
      popup.setzeTitel(`${l.titel} · ${name}`, "Zuordnen?");
      ersetze(popup.koerper, h("p", {}, `${name} ${pn} zuordnen?`), h("p", { class: "klein leise" }, hatNote(a.eintrag) ? `Note ${nm.minus(a.eintrag.note)} geht auf ${pn} über.` : "Die Arbeit hat noch keine Note."));
      ersetze(
        popup.fuss,
        knopfHaupt("Zuordnen", () => {
          popup.schliessen();
          speichern((ld) => void ab.zuordnen(ld, a.id, p.id, jetzt()), `${name} → ${pn} zugeordnet`);
        }),
        textlink("Zurück", () => (popup.setzeTitel(`${l.titel} · ${name}`, "Wer könnte es sein?"), zeichne()), { pfeil: false, klasse: "textlink-leise" })
      );
    };
    zeichne();
  }
  function verlaufPopup(anker) {
    const zd = tresor.daten();
    const ld = zd.leistungen.find((x) => x.id === l.id);
    const popup = oeffnePopup({ kicker: l.titel, titel: "Verlauf", anker });
    anhaengen(
      popup.koerper,
      h("p", { class: "klein leise" }, "Nur für dich sichtbar – nicht in Gesprächen, PDFs oder Exporten."),
      h(
        "ul",
        { class: "zo-verlauf" },
        [...(ld.korrektur.verlauf || [])].reverse().map((v) =>
          h("li", {}, h("span", {}, ab.verlaufText(zd, v)), !v.zurueck && !lesen ? textlink("Rückgängig", () => (popup.schliessen(), speichern((d) => void ab.zuordnungZurueck(d, v.id, jetzt()), "Zuordnung rückgängig gemacht")), { pfeil: false, klasse: "textlink-leise" }) : null)
        )
      )
    );
  }
  function eingesammeltPopup(anker) {
    const popup = oeffnePopup({ kicker: l.titel, titel: "Eingesammelt", anker });
    const feld = eingabe("number", l.korrektur.eingesammelt ?? "", { min: 0, max: 99, step: 1, inputmode: "numeric", "aria-label": "Anzahl eingesammelter Arbeiten" });
    anhaengen(popup.koerper, h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Eingesammelte Arbeiten"), feld));
    anhaengen(
      popup.fuss,
      knopfHaupt("Speichern", () => {
        popup.schliessen();
        const w = feld.value === "" ? null : Math.max(0, Math.round(Number(feld.value)));
        speichern((ld) => void (ld.korrektur.eingesammelt = Number.isFinite(w) ? w : null), "Gespeichert");
      })
    );
    feld.focus({ preventScroll: true });
  }

  /** Kleine Zusatzwege im Pop-up: nachschreiben / NB (füllt einen Stern gestrichelt). */
  function klein(popup, p, name) {
    return h(
      "div",
      { class: "aktionen" },
      textlink("nachschreiben", () => (popup.schliessen(), speichern((ld) => n.eintragSetzen(ld, p.id, { nachschreiben: true, note: null, nb: null }), `${name}: nachschreiben`)), { pfeil: false, klasse: "textlink-leise" }),
      textlink("NB", () => (popup.schliessen(), speichern((ld) => n.eintragSetzen(ld, p.id, { nb: true, note: null, nachschreiben: null }), `${name}: NB`)), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  // ---------- Pop-up: gefüllter Stern ----------
  function gefuellterStern(anker, p) {
    const e = ein(p.id);
    const name = nm.vollerName(p) || namen.get(p.id) || p.vorname;
    const popup = oeffnePopup({ kicker: `${k.name} · ${l.titel}`, titel: name, anker });
    anhaengen(
      popup.koerper,
      h("p", {}, hatNote(e) ? `Note ${e.note}` : e.nb ? "NB – nicht bewertbar" : "fehlt – schreibt nach"),
      h(
        "div",
        { class: "menue-liste" },
        h("button", { type: "button", class: "menue-eintrag", onclick: () => notenSchritt(popup, p) }, symbol("bearbeiten"), h("span", {}, hatNote(e) ? "Note ändern" : "Note eintragen")),
        hatNote(e) ? h("button", { type: "button", class: "menue-eintrag", onclick: () => (popup.schliessen(), werIstFertig(anker, { tauschVon: p.id })) }, symbol("tauschen"), h("span", {}, "Andere Person (verwechselt)")) : null,
        h(
          "button",
          { type: "button", class: "menue-eintrag warnung", onclick: () => (popup.schliessen(), speichern((ld) => n.eintragSetzen(ld, p.id, { note: null, nb: null, nachschreiben: null }), `${name}: zurückgenommen`)) },
          symbol("wiederherstellen"),
          h("span", {}, "Zurücknehmen (Stern wieder offen)")
        )
      )
    );
  }

  // ---------- Belohnung ----------
  function belohnungPopup(anker) {
    const popup = oeffnePopup({ kicker: l.titel, titel: "Belohnung", anker });
    const feld = h("input", { type: "text", maxlength: "40", placeholder: "z. B. Eis am Rhein", "aria-label": "Belohnung" });
    feld.value = l.korrektur.belohnung || "";
    anhaengen(popup.koerper, feld);
    anhaengen(popup.fuss, knopfHaupt("Speichern", () => (popup.schliessen(), speichern((ld) => void (ld.korrektur.belohnung = feld.value.trim() || undefined), "Belohnung gespeichert"))));
    feld.focus({ preventScroll: true });
  }

  const schreibzeile = (wort, inhalt, onclick = null) =>
    h(
      "div",
      { class: "stk-zeile" },
      h("span", { class: "stk-wort" }, wort),
      onclick && !lesen ? h("button", { type: "button", class: "stk-linie", onclick: (ev) => onclick(ev.currentTarget), "aria-label": `${wort} eintragen` }, inhalt) : h("span", { class: "stk-linie" }, inhalt)
    );

  const ds = spiegel.durchschnitt;
  return h(
    "div",
    { class: "stk-block" },
    h(
      "section",
      { class: `stk-karte kf-${k.farbe}` },
      h("div", { class: "stk-rechts" }, menue, journalAuge(neu)),
      h(
        "header",
        { class: "stk-kopf" },
        h("div", { class: "stk-kicker" }, `${k.name} · ${f.korrigiert}/${f.gesamt}`),
        h(ebene, { class: "stk-titel" }, l.titel),
        geschafft ? h("div", { class: "stk-geschafft" }, "geschafft!") : null
      ),
      hinweisZeilen(),
      modus
        ? h(
            "div",
            { class: "stk-modus", role: "group", "aria-label": "Anwesenheit erfassen" },
            h("span", { class: "stk-modus-text" }, "Anwesenheit: Fehlende antippen"),
            textlink("Alle anwesend", () => {
              const zd = tresor.daten();
              anwesenheitSpeichern(ab.alleAnwesend(zd, zd.leistungen.find((x) => x.id === l.id)), "Alle anwesend – jetzt die Fehlenden antippen");
            }, { symbolName: "haken", pfeil: false }),
            knopfHaupt("Fertig", () => (anwesenheitsModus.delete(l.id), neu()))
          )
        : null,
      h("div", { class: "stk-sterne" }, sterne),
      h(
        "div",
        { class: "stk-zeilen" },
        schreibzeile("Rückgabe", r ? `${WT[m.ausIso(r).getDay()]}, ${m.tagMonat(r)}` : ""),
        schreibzeile("Belohnung", geschafft && l.korrektur.belohnung ? h("mark", { class: "textmarker" }, l.korrektur.belohnung) : l.korrektur.belohnung || "", belohnungPopup)
      )
    ),
    h(
      "div",
      { class: "stk-unter" },
      !verdeckt && ds !== null ? h("span", { class: "kt-j-schnitt" }, `Ø ${sekII ? `${komma(ds, 1)} P.` : komma(ds, 1)}`) : null,
      !verdeckt ? h("span", { class: "kt-j-spiegel", "aria-label": "Notenspiegel" }, spiegel.reihen.filter(([, a]) => a).map(([note, anzahl]) => h("span", { class: "kt-j-reihe" }, h("strong", {}, note), " ", striche(anzahl)))) : null,
      zusatz,
      mitLink ? textlink("Zur Korrektur", () => (location.hash = `#/korrekturen/${l.id}`), { klasse: "textlink-leise" }) : null
    ),
    lesen
      ? null
      : h(
          "div",
          { class: "stk-aktionen" },
          modus ? null : textlink("Anwesenheit erfassen", () => (anwesenheitsModus.add(l.id), neu()), { symbolName: "haken", pfeil: false, klasse: l.datum === m.isoDatum(jetzt()) ? "" : "textlink-leise" }),
          textlink("Arbeit ohne Namen", () => speichern((ld) => void ab.arbeitAnlegen(ld), "Arbeit ohne Namen angelegt"), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }),
          textlink(zaehl.eingesammelt !== null ? `Eingesammelt: ${zaehl.eingesammelt}` : "Eingesammelt: __", (ev) => eingesammeltPopup(ev && ev.currentTarget), { pfeil: false, klasse: "textlink-leise" }),
          zaehl.fehlen.length
            ? textlink(`Alle Fehlenden (${zaehl.fehlen.length}) auf nachschreiben setzen`, () => speichern((ld) => void ab.fehlendeNachschreiben(tresor.daten(), ld), "Fehlende schreiben nach"), { symbolName: "wiederherstellen", pfeil: false, klasse: "textlink-leise" })
            : null,
          (l.korrektur.verlauf || []).length ? textlink("Verlauf", (ev) => verlaufPopup(ev && ev.currentTarget), { symbolName: "verlauf", pfeil: false, klasse: "textlink-leise" }) : null
        )
  );

  /** Hinweise oben in der Karte: Arbeiten ohne Namen, Eingesammelt/mitgeschrieben, mitgeschrieben ohne Note. */
  function hinweisZeilen() {
    const n0 = zaehl.mitgeschriebenOhneNote.length;
    const zeilen = [
      zaehl.ohneNamen ? h("span", { class: "stk-hinweis stk-hinweis-warm" }, `${zaehl.ohneNamen} ${zaehl.ohneNamen === 1 ? "Arbeit" : "Arbeiten"} ohne Namen`) : null,
      zaehl.eingesammelt !== null
        ? h("span", { class: "stk-hinweis" + (zaehl.erfasst && zaehl.eingesammelt !== zaehl.mitgeschrieben ? " stk-hinweis-warm" : "") }, `Eingesammelt ${zaehl.eingesammelt} · mitgeschrieben ${zaehl.mitgeschrieben}`)
        : null,
      // „am Ende“: wenige ohne Note übrig (oder Arbeiten ohne Namen da) → Liste, wessen Arbeit fehlt
      zaehl.erfasst && n0 && (n0 <= 5 || zaehl.ohneNamen)
        ? h("span", { class: "stk-hinweis" }, `${n0} mitgeschrieben, aber noch ohne Note: `, zaehl.mitgeschriebenOhneNote.map((p) => nm.vollerName(p)).join(", "))
        : null,
    ].filter(Boolean);
    return zeilen.length ? h("div", { class: "stk-hinweise" }, zeilen) : null;
  }
}

// =====================================================================
// Vorschau-Karten (Auftrag 15): klein, ohne Namen und Noten. Antippen → große Karte als Pop-up.
// Dieselben Daten wie die große Karte (sternReihe, korr.fortschritt) – nichts wird kopiert.
// =====================================================================
/** Ist eine Korrektur fertig? (alle Sterne gefüllt oder ausdrücklich abgeschlossen) */
export function istFertig(z, l) {
  if (l.korrektur && l.korrektur.abgeschlossen === true) return true;
  const { belegt, offen, personen } = sternReihe(z, l);
  const ein = (pid) => (l.eintraege || {})[pid] || {};
  return personen.length > 0 && offen === 0 && belegt.every((p) => hatNote(ein(p.id)) || ein(p.id).nb);
}

/** Offene zuerst (nach Rückgabetermin, wie geliefert), fertige dahinter. */
export function vorschauReihenfolge(z, liste) {
  return [...liste.filter((l) => !istFertig(z, l)), ...liste.filter((l) => istFertig(z, l))];
}

export function korrekturVorschau(z, l, { neu = () => {} } = {}) {
  const k = m.kurs(z, l.kurs);
  const { belegt, offen } = sternReihe(z, l);
  const ein = (pid) => (l.eintraege || {})[pid] || {};
  const f = korr.fortschritt(z, l);
  const fertig = istFertig(z, l);
  const r = l.korrektur.rueckgabe;
  // Kleine Karte: Mini-Sterne mit der Note darunter (ohne Namen – die stehen in der großen Karte)
  const sekII = m.istSekII(k);
  const verdeckt = augeZu();
  const sterne = [
    ...belegt.map((p) => {
      const e = ein(p.id);
      return h("span", { class: "stv-stern" }, sternBild(hatNote(e) || e.nb ? "voll" : "gestrichelt"), nm.unterPunkt({ note: hatNote(e) ? e.note : null, sonder: nm.sonderVon(e), sekII, verdeckt }));
    }),
    ...Array.from({ length: offen }, () => h("span", { class: "stv-stern" }, sternBild("offen"))),
  ];
  const fuss = fertig ? "geschafft ✓" : `${f.korrigiert} / ${f.gesamt}` + (r ? ` · Rückgabe ${WT[m.ausIso(r).getDay()]} ${m.tagMonat(r)}` : "");
  const karte = h(
    "button",
    {
      type: "button",
      class: `stk-karte stv-karte kf-${k.farbe}` + (fertig ? " stv-fertig" : ""),
      "aria-label": `${k.name}, ${l.titel}: ${fertig ? "geschafft" : `${f.korrigiert} von ${f.gesamt} korrigiert`}. Große Karte öffnen`,
      onclick: () => korrekturGross(l.id, { neu }),
    },
    h("span", { class: "stk-kicker" }, k.name),
    h("span", { class: "stk-titel" }, l.titel),
    h("span", { class: "stv-sterne", "aria-hidden": "true" }, sterne),
    h("span", { class: "stv-fuss" }, fuss)
  );
  // Nachtrag 11.12.: Am Tag der Arbeit direkt „Anwesenheit erfassen“ (öffnet die große Karte im Anwesenheitsmodus)
  if (l.datum !== m.isoDatum(jetzt()) || m.kursNurLesen(z, k) || fertig) return karte;
  return h(
    "div",
    { class: "stv-mit-aktion" },
    karte,
    textlink("Anwesenheit erfassen", () => (anwesenheitStarten(l.id), korrekturGross(l.id, { neu })), { symbolName: "haken", pfeil: false, klasse: "textlink-leise stv-anwesenheit" })
  );
}

/** Große Sternen-Karte als Pop-up in der Bildschirmmitte. Nach dem Schließen: neu() (Vorschau aktualisieren). */
export function korrekturGross(leistungId, { neu = () => {} } = {}) {
  const popup = oeffnePopup({ beimSchliessen: neu });
  popup.fenster.classList.add("stk-popup");
  const zeichne = () => {
    const z = tresor.daten();
    const l = (z.leistungen || []).find((x) => x.id === leistungId);
    if (!l || !l.korrektur) return popup.schliessen();
    ersetze(popup.koerper, korrekturTracker(z, l, { neu: zeichne }));
  };
  zeichne();
}

/** Auge im Kartenkopf (dasselbe gemerkte Auge wie im Noten-Tracker). */
function journalAuge(neu) {
  const kopf = journalKopf({ auge: true, beiAuge: neu });
  return kopf.querySelector(".jr-auge");
}


// =====================================================================
// Noten direkt zuweisen – der Stapel in einem Durchgang (Nachtrag „Korrektur schnell anlegen“).
// Ein Tipp öffnet sofort die Notenauswahl (bzw. bei Aufgabenpunkten die Punkte-Eingabe) für eine Person;
// nach der Note geht es automatisch zur nächsten offenen Person in der Stapelreihenfolge („Nächste: …“).
// Gespeichert wird sofort (mit „Rückgängig“), die Note steht nur an einer Stelle (in der Leistung).
// =====================================================================
const istOffen = (e) => ["offen", "angefangen"].includes(korr.stand(e));

/** Nächste offene Person in der Stapelreihenfolge nach `nachPid` (von vorn, falls dahinter keine mehr ist). */
export function naechsteOffenePerson(z, l, nachPid = null, ausser = new Set()) {
  const reihe = korr.reihenfolge(z, l, "stapel");
  const ein = (pid) => (l.eintraege || {})[pid] || {};
  const i = nachPid ? reihe.findIndex((p) => p.id === nachPid) : -1;
  const danach = [...reihe.slice(i + 1), ...reihe.slice(0, Math.max(0, i + 1))];
  return danach.find((p) => p.id !== nachPid && !ausser.has(p.id) && istOffen(ein(p.id))) || null;
}

export function stapelBenoten(leistungId, { startPid = null, neu = () => {} } = {}) {
  const popup = oeffnePopup({ beimSchliessen: () => neu() });
  popup.fenster.classList.add("noten-popup", "stapel-popup");
  const daten = () => {
    const z = tresor.daten();
    const l = (z.leistungen || []).find((x) => x.id === leistungId);
    const k = l && m.kurs(z, l.kurs);
    return { z, l, k, sekII: m.istSekII(k) };
  };
  const uebersprungen = new Set();
  let aktuell = startPid || ((naechsteOffenePerson(daten().z, daten().l) || {}).id ?? null);
  let erster = true;

  const speichern = (fn, text, danach) => {
    const { k } = daten();
    return notenAendern((d) => {
      m.pruefeKursBeschreibbar(d, k);
      fn(d.leistungen.find((x) => x.id === leistungId));
    }, text, danach);
  };
  function weiter() {
    const { z, l } = daten();
    const naechste = naechsteOffenePerson(z, l, aktuell, uebersprungen);
    if (!naechste) {
      popup.schliessen();
      return meldung(uebersprungen.size ? "Keine weitere offene Person – Übersprungene sind noch offen." : "Alle eingetragen.");
    }
    aktuell = naechste.id;
    erster = false;
    zeige();
  }
  function zeige() {
    const { z, l, k, sekII } = daten();
    if (!l || !k) return popup.schliessen();
    if (!aktuell) {
      popup.setzeTitel(`${k.name} · ${l.titel}`, "Alle eingetragen");
      return ersetze(popup.koerper, h("p", {}, "Es gibt keine offene Person mehr."), h("div", { class: "aktionen" }, textlink("Fertig", () => popup.schliessen(), { pfeil: false })));
    }
    const personen = korr.reihenfolge(z, l, "stapel");
    const namen = anzeigeNamen(personen);
    const p = m.person(z, aktuell);
    const name = namen.get(aktuell) || (p ? p.vorname : "");
    popup.setzeTitel(`${k.name} · ${l.titel}`, erster ? name : `Nächste: ${name}`);
    const e = (l.eintraege || {})[aktuell] || {};
    const klein = (text, fn) => textlink(text, fn, { pfeil: false, klasse: "textlink-leise" });
    const zusatz = h(
      "div",
      { class: "noten-extras stapel-extras" },
      klein("angefangen", () => speichern((ld) => n.eintragSetzen(ld, aktuell, { korrektur: { ...((ld.eintraege[aktuell] || {}).korrektur || {}), angefangen: true } }), `${name}: angefangen`, weiter)),
      klein("nachschreiben", () => speichern((ld) => n.eintragSetzen(ld, aktuell, { nachschreiben: true, note: null, nb: null }), `${name}: nachschreiben`, weiter)),
      klein("NB", () => speichern((ld) => n.eintragSetzen(ld, aktuell, { nb: true, note: null, nachschreiben: null }), `${name}: NB`, weiter)),
      klein("überspringen", () => (uebersprungen.add(aktuell), weiter())),
      klein("andere Person", () => personWaehlen()),
      textlink("Fertig", () => popup.schliessen(), { pfeil: false })
    );
    if (l.korrektur && l.korrektur.aufgabenAn && (l.korrektur.aufgaben || []).length) {
      // Aufgabenpunkte: Punkte-Eingabe dieser Person, die Note ergibt sich aus dem Schlüssel
      const punkte = { ...((e.korrektur || {}).punkte || {}) };
      const anzeige = h("p", { class: "stern-berechnet" });
      const zeigeSumme = () => {
        const b = korr.berechnung(l.korrektur, sekII, { punkte });
        anzeige.textContent = b.vollstaendig ? `${komma(b.summe, 1).replace(",0", "")} / ${b.max} Punkte · Note ${b.note}` : `${b.ausgefuellt} von ${(l.korrektur.aufgaben || []).length} Aufgaben eingetragen`;
      };
      const felder = (l.korrektur.aufgaben || []).map((a, i) => {
        const f = eingabe("number", punkte[a.id] ?? "", { min: 0, max: a.max, step: 0.5, inputmode: "decimal", "aria-label": `${a.name} (max. ${a.max})` });
        f.addEventListener("input", () => ((punkte[a.id] = f.value === "" ? undefined : Number(f.value)), zeigeSumme()));
        f.addEventListener("keydown", (ev) => ev.key === "Enter" && (ev.preventDefault(), i === (l.korrektur.aufgaben || []).length - 1 ? sichernUndWeiter() : felder[i + 1].querySelector("input").focus()));
        return h("label", { class: "stern-punkt-feld" }, h("span", {}, a.name, h("small", { class: "leise" }, ` / ${a.max}`)), f);
      });
      const sichernUndWeiter = () => speichern((ld) => {
        for (const a of l.korrektur.aufgaben || []) korr.punkteSetzen(ld, aktuell, a.id, punkte[a.id] ?? null, sekII);
      }, `${name}: Punkte gespeichert`, weiter);
      zeigeSumme();
      ersetze(popup.koerper, h("div", { class: "stern-punkte" }, felder), anzeige, h("div", { class: "aktionen" }, knopfHaupt("Weiter zur nächsten Person", sichernUndWeiter, { symbolName: "pfeil" })), zusatz);
      setTimeout(() => felder[0] && felder[0].querySelector("input").focus(), 50);
      return;
    }
    ersetze(
      popup.koerper,
      notenAuswahl(sekII, e.note ?? null, (w) => speichern((ld) => korr.noteSetzen(ld, aktuell, w), `${name}: Note ${w}`, weiter)),
      zusatz
    );
  }
  function personWaehlen() {
    const { z, l, k } = daten();
    const personen = korr.reihenfolge(z, l, "stapel");
    const namen = anzeigeNamen(personen);
    popup.setzeTitel(`${k.name} · ${l.titel}`, "Wer ist fertig?");
    ersetze(
      popup.koerper,
      h("div", { class: "chips stern-namen" }, personen.map((p) => h("button", { type: "button", class: `chip kurs-chip kf-${k.farbe}`, "aria-pressed": String(p.id === aktuell), onclick: () => ((aktuell = p.id), (erster = true), zeige()) }, namen.get(p.id) || p.vorname)))
    );
  }
  zeige();
}
