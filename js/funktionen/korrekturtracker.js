// ===================================================================
// Korrekturtracker als Sternen-Karte (Auftrag 13) – Startseite und Kopf der Korrekturansicht.
// Wie eine Stempelkarte: ein Stern pro Arbeit. Die Sterne gehören keiner festen Person, sie füllen sich
// der Reihe nach – in der Reihenfolge, in der Noten (bzw. NB/nachschreiben) eingetragen wurden (eintraege[pid].benotet).
// KEINE Kopie: Alles wird aus der schriftlichen Leistung abgelesen; gespeichert wird mit denselben Funktionen
// wie in Notentabelle und Korrekturliste (korr.noteSetzen, korr.punkteSetzen, noten.eintragSetzen).
// ===================================================================
import * as nm from "./notenmarke.js";
import { h, anhaengen, ersetze, textlink, knopfHaupt, eingabe } from "../kern/dom.js";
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
  const r = l.korrektur.rueckgabe;
  const speichern = (fn, text) =>
    notenAendern((d) => {
      m.pruefeKursBeschreibbar(d, k);
      fn(d.leistungen.find((x) => x.id === l.id));
    }, text, neu);

  // ---------- Sterne ----------
  const sterne = [
    ...belegt.map((p) => {
      const e = ein(p.id);
      const art = hatNote(e) ? "voll" : "gestrichelt";
      // Nachtrag 09.12.: Name voll und gut lesbar, Note immer UNTER dem Stern (gemeinsame Komponente)
      const mitAufgaben = l.korrektur && (l.korrektur.aufgaben || []).length && e.korrektur && e.korrektur.punkte;
      return h(
        "button",
        { type: "button", class: `stern stern-${art}`, disabled: lesen, "aria-label": `${nm.vollerName(p)}: ${hatNote(e) ? (verdeckt ? "korrigiert" : `Note ${e.note}`) : e.nb ? "NB" : "nachschreiben"}`, onclick: (ev) => gefuellterStern(ev.currentTarget, p) },
        h("span", { class: "stern-form" }, sternBild(art)),
        nm.unterPunkt({
          name: nm.vollerName(p),
          note: hatNote(e) ? e.note : null,
          sonder: nm.sonderVon(e),
          sekII,
          ueberschrieben: !!(e.korrektur && e.korrektur.ueberschrieben),
          aufgabenpunkte: mitAufgaben ? korr.berechnung(l.korrektur, sekII, e.korrektur).summe : null,
          verdeckt,
        })
      );
    }),
    ...Array.from({ length: offen }, (_, i) =>
      // Nachtrag: ein Tipp öffnet sofort die Notenauswahl für die nächste offene Person (Stapel-Durchgang)
      h("button", { type: "button", class: "stern stern-offen", disabled: lesen, "aria-label": `Offener Stern ${i + 1}: Note für die nächste Person`, onclick: () => stapelBenoten(l.id, { neu }) }, h("span", { class: "stern-form" }, sternBild("offen")))
    ),
  ];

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
    const name = namen.get(p.id) || p.vorname;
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
    if (l.korrektur.aufgabenAn && (l.korrektur.aufgaben || []).length) {
      // Aufgabenpunkte: Felder je Aufgabe, berechnete Note
      const e0 = ein(p.id);
      const punkte = { ...((e0.korrektur || {}).punkte || {}) };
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
      ersetze(
        popup.fuss,
        knopfHaupt("Speichern", () => {
          popup.schliessen();
          speichern((ld) => {
            for (const a of l.korrektur.aufgaben || []) korr.punkteSetzen(ld, p.id, a.id, punkte[a.id] ?? null, sekII);
            nachTausch(ld);
          }, `${name}: Punkte gespeichert`);
        }),
        klein(popup, p, name)
      );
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
    const name = namen.get(p.id) || p.vorname;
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
    )
  );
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
  return h(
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
