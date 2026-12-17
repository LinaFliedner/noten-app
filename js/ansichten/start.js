// Startseite: Wochenstundenplan (klein), Spalte „Heute“ und Korrekturtracker im Bullet-Journal-Stil.
// Stunden ausschließlich aus der zentralen Stundenabfrage (stundenAm / stundenEinesTages),
// Korrekturstände und Noten ausschließlich aus den bestehenden Daten (keine Kopie).
// Keine Noten (außer klein im Korrekturtracker, wenn eingeschaltet), keine sensiblen Angaben.
import * as fz from "../speicher/fehlzeiten.js";
import * as ns from "../speicher/notensperre.js";
import * as n from "../speicher/noten.js";
import { h, ueberschrift, textlink, knopfHaupt, anhaengen, ersetze } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, aktionsMenue } from "../kern/popup.js";
import * as bw from "../speicher/bewertung.js";
import { aendern, ausfallAktionen } from "../funktionen/bewerten.js";
import { adresseVon } from "./schnellbewertung.js";
import { zeigeWieLiefsHeute } from "../funktionen/wieliefsheute.js";
import * as sz from "../speicher/startzaehler.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import { jetzt, datumTagMonat, gruss } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { stundenAm, WOCHENTAGE } from "../speicher/unterricht.js";
import * as korr from "../speicher/korrekturen.js";
import * as kl from "../speicher/klassen.js";
import { korrekturVorschau, vorschauReihenfolge } from "../funktionen/korrekturtracker.js";
import { korrekturAnlegenPopup } from "./korrekturen.js";
import { listenStartZeilen } from "./abhaklisten.js";
import * as tw from "../speicher/tw.js";
import { tagesZellen } from "../funktionen/wochenraster.js";
import { twZeichen } from "../funktionen/twzeichen.js";
import { langDruck } from "../funktionen/journal.js";
import { ohneBewertungAktion } from "../funktionen/ohnebewertung.js";

let wochenVersatz = 0;
tresor.beiSperre(() => (wochenVersatz = 0));

const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const plusTage = (iso, k) => {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + k);
  return m.isoDatum(d);
};

export async function zeigeStart(ziel) {
  const heute = jetzt();
  const z = tresor.daten();
  anhaengen(ziel, ueberschrift(datumTagMonat(heute), gruss(heute)), zaehlerZeilen(z, heute));
  if (!z.schuljahre.length) {
    anhaengen(
      ziel,
      h("section", { class: "karte" }, h("p", {}, "Lege zuerst dein Schuljahr an. Danach erscheinen hier dein Stundenplan und deine heutigen Stunden."), h("div", { class: "aktionen" }, knopfHaupt("Schuljahr anlegen", () => (location.hash = "#/schuljahr"), { symbolName: "hinzufuegen" })))
    );
    return;
  }
  const woche = h("section", { class: "karte start-woche" });
  const heuteKarte = h("section", { class: "karte start-heute" });
  const tracker = h("div", { class: "start-tracker" });
  anhaengen(ziel, twHinweis(z, heute), h("div", { class: "start-oben" }, woche, heuteKarte), tracker, klassenZeile());
  zeichneWoche(woche);
  zeichneHeute(heuteKarte);
  zeichneTracker(tracker);
  // Jede Minute aktualisieren, damit „Jetzt“ zur laufenden Stunde wandert.
  const takt = setInterval(() => {
    if (!heuteKarte.isConnected || !tresor.istEntsperrt()) return clearInterval(takt);
    zeichneWoche(woche);
    zeichneHeute(heuteKarte);
  }, 60000);
}

// =====================================================================
// Gemeinsam für Woche und Heute (Auftrag 15): Status nur aus bw.stundenStatus (zentrale Logik)
// =====================================================================
const NS = "http://www.w3.org/2000/svg";
/** Bullet-Journal-Kreis: offen leer · angefangen halb durchscheinend · eingetragen voll · ausgefallen gestrichelt. */
function statusKreis(status) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("class", `bj-kreis bj-${status}`);
  svg.setAttribute("aria-hidden", "true");
  const c = document.createElementNS(NS, "circle");
  c.setAttribute("cx", "10");
  c.setAttribute("cy", "10");
  c.setAttribute("r", "7");
  svg.append(c);
  if (status === "ohneBewertung") {
    const strich = document.createElementNS(NS, "line");
    for (const [a, w] of [["x1", "6.5"], ["x2", "13.5"], ["y1", "10"], ["y2", "10"]]) strich.setAttribute(a, w);
    svg.append(strich);
  }
  return svg;
}
const STATUS_TEXT = { offen: "noch nicht bewertet", angefangen: "angefangen", eingetragen: "eingetragen", ausgefallen: "ausgefallen", ohneBewertung: "ohne Bewertung" };

function klassenarbeit(z, s, k) {
  return tw.klassenarbeitenAm(z, s.datum, k.id).find((x) => !x.stunden.length || x.stunden.some((nr) => s.stunden.includes(nr)));
}

/** Langer Druck auf eine Stunde: kleines Menü (Uhrzeit im Titel). */
function stundenMenue(anker, s, k, { keineBewertung = true } = {}) {
  const z = tresor.daten();
  const e = bw.eintragVon(z, s);
  // Grund im Titel: „Ausgefallen: Wandertag“ (Ausfall aus Teacher Workspace ist nur voreingestellt)
  const titel = s.ausfallTw ? `${k.name} · Ausgefallen${s.ausfallTw.grund ? `: ${s.ausfallTw.grund}` : ""}` : `${k.name} · ${s.von}–${s.bis}`;
  const aus = !!(e && e.ausgefallen) || !!s.ausfallTw;
  aktionsMenue(anker, titel, [
    ...(m.kursNurLesen(z, k) ? [] : ausfallAktionen(s, k.name, neuZeichnenAnOrt)),
    keineBewertung && !aus && !m.kursNurLesen(z, k) ? ohneBewertungAktion(s, k.name, neuZeichnenAnOrt) : null,
    { text: "Zur Kursseite", symbolName: "kurse", aktion: () => (location.hash = `#/kurse/${k.id}`) },
  ]);
}

/** Washi-Tape „heute“ (Nachtrag): nur heute, nur an Schultagen (nicht in Ferien/an freien Tagen). */
export const washiHeute = ({ klein = false } = {}) => h("span", { class: "washi-heute" + (klein ? " washi-klein" : ""), "aria-label": "heute" }, klein ? null : "heute");
export function istHeuteMarke(z, iso, heuteIso) {
  if (iso !== heuteIso) return false;
  const t = stundenAm(iso, z);
  return t.art !== "ferien" && t.art !== "frei" && t.art !== "wochenende" && t.art !== "ausserhalb";
}

// =====================================================================
// Woche (kompaktes Raster): jede Stunde ein eigenes, gleich großes Feld mit dem Kürzel
// =====================================================================
function zeichneWoche(karte) {
  const z = tresor.daten();
  const jetztZeit = jetzt();
  const heuteIso = m.isoDatum(jetztZeit);
  const zeit = hhmm(jetztZeit);
  const wt = (jetztZeit.getDay() + 6) % 7; // 0 = Montag
  const montag = plusTage(heuteIso, -wt + wochenVersatz * 7);
  const tage = [0, 1, 2, 3, 4].map((i) => plusTage(montag, i));
  const sj = m.schuljahrAm(z, tage[0]) || m.schuljahrAm(z, tage[4]) || m.aktivesSchuljahr(z);
  const raster = sj ? sj.stundenraster : [];
  const zeilen = raster.map((s) => s.nr);
  const zeileVon = new Map(zeilen.map((nr, i) => [nr, i + 2]));
  const zeitVon = new Map(raster.map((r) => [r.nr, r]));
  const zellen = [];
  // Kopf: Tagesnamen (heute mit gelbem Textmarker)
  zellen.push(h("span", { class: "sw-ecke", style: "grid-row:1;grid-column:1" }));
  tage.forEach((iso, i) =>
    zellen.push(h("span", { class: "sw-tag", style: `grid-row:1;grid-column:${i + 2}` }, istHeuteMarke(z, iso, heuteIso) ? washiHeute() : null, WOCHENTAGE[i], h("small", {}, ` ${m.tagMonat(iso)}`)))
  );
  zeilen.forEach((nr, k) => zellen.push(h("span", { class: "sw-nr", style: `grid-row:${k + 2};grid-column:1` }, String(nr))));
  tage.forEach((iso, i) => {
    const spalte = i + 2;
    const t = stundenAm(iso, z);
    if (t.art === "ferien" || t.art === "frei" || t.art === "ausserhalb") {
      zellen.push(h("span", { class: "sw-frei", style: `grid-row:2 / ${zeilen.length + 2};grid-column:${spalte}` }, t.art === "ausserhalb" ? "–" : t.name));
      return;
    }
    const tagesListe = [];
    for (const s of bw.stundenEinesTages(z, iso).stunden) {
      const k = m.kurs(z, s.kurs);
      if (!k) continue;
      const status = bw.stundenStatus(z, s);
      const ka = klassenarbeit(z, s, k);
      const ziel = iso <= heuteIso ? adresseVon(s) : `#/kurse/${k.id}`;
      // Keine Doppelstunden-Blöcke: jede Stunde des Blocks ein eigenes Feld (gleiche Daten, gleicher Status)
      for (const nr of s.stunden) {
        const zeile = zeileVon.get(nr);
        if (!zeile) continue;
        const r = zeitVon.get(nr) || s;
        const laufend = iso === heuteIso && r.von <= zeit && zeit < r.bis;
        const kuerzel = m.kuerzelVon(k);
        const el = h(
          "a",
          {
            class: `sw-stunde kf-${k.farbe} st-${status}` + (laufend ? " laufend" : ""),
            href: ziel,
            "aria-label": `${k.name}, ${nr}. Stunde, ${r.von}–${r.bis}: ${status === "ohneBewertung" ? bw.ohneBewertungText(bw.eintragVon(z, s)) : STATUS_TEXT[status]}${ka ? `, Klassenarbeit ${ka.titel}` : ""}`,
            title: status === "ohneBewertung" ? bw.ohneBewertungText(bw.eintragVon(z, s)) : null,
            title: `${k.name} · ${r.von}–${r.bis}${ka ? ` · ${ka.titel}` : ""}`,
          },
          h("span", { class: "sw-kuerzel" }, kuerzel),
          ka ? h("span", { class: "sw-ka" }, symbol("stern")) : null,
          status === "angefangen" ? h("span", { class: "sw-angefangen", "aria-hidden": "true" }) : null,
          status === "ohneBewertung" ? h("span", { class: "sw-ohne-strich", "aria-hidden": "true" }) : null
        );
        langDruck(el, () => stundenMenue(el, s, k));
        tagesListe.push({ von: zeile, bis: zeile, el });
      }
    }
    // Zwei Kurse in derselben Stunde: nebeneinander
    zellen.push(...tagesZellen(tagesListe, spalte));
  });
  const kw = (() => {
    const d = m.ausIso(tage[3]);
    const jan4 = new Date(d.getFullYear(), 0, 4);
    return 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
  })();
  ersetze(
    karte,
    h(
      "div",
      { class: "sw-kopf" },
      ueberschrift(`KW ${kw} · ${m.tagMonat(tage[0])}–${m.tagMonat(tage[4])}`, "Woche", "h2"),
      h(
        "div",
        { class: "sw-blaettern" },
        h("button", { type: "button", class: "symbolknopf", "aria-label": "Vorherige Woche", onclick: () => ((wochenVersatz -= 1), zeichneWoche(karte)) }, symbol("links")),
        wochenVersatz ? h("button", { type: "button", class: "textlink textlink-leise", onclick: () => ((wochenVersatz = 0), zeichneWoche(karte)) }, "Heute") : null,
        h("button", { type: "button", class: "symbolknopf", "aria-label": "Nächste Woche", onclick: () => ((wochenVersatz += 1), zeichneWoche(karte)) }, symbol("rechts"))
      )
    ),
    zeilen.length
      ? h("div", { class: "sw-raster sw-kompakt", style: `grid-template-rows:auto repeat(${zeilen.length}, 28px)` }, zellen)
      : h("p", { class: "klein leise" }, "Noch kein Stundenraster. ", h("a", { href: "#/schuljahr" }, "Schuljahr einrichten"))
  );
}

// =====================================================================
// Heute: Tagesliste im Bullet-Journal-Stil – eine Zeile pro Stunde, Reihenfolge bleibt
// =====================================================================
function zeichneHeute(karte) {
  const z = tresor.daten();
  const jetztZeit = jetzt();
  const tag = stundenAm(jetztZeit);
  const wochentag = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][jetztZeit.getDay()];
  const kopf = ueberschrift(`Heute · ${wochentag}`, "Unterricht", "h2");
  // Kein Aufsummieren mehr: offene Stunden früherer Tage sieht man in der Woche. Stattdessen öffnet ein kleiner
  // Stern-Knopf jederzeit die Erinnerung „Wie lief's heute?“ (Nachtrag).
  const offenLink = tag.art === "unterricht" ? h("p", { class: "start-offen" }, h("button", { type: "button", class: "hj-wlh", onclick: () => zeigeWieLiefsHeute() }, symbol("stern"), "Wie lief's heute?")) : null;
  let inhalt;
  if (tag.art === "ausserhalb") inhalt = [h("p", { class: "heute-frei" }, "Heute liegt außerhalb des Schuljahres.")];
  else if (tag.art === "ferien" || tag.art === "frei") inhalt = [h("p", { class: "heute-frei" }, tag.name)];
  else if (tag.art === "wochenende") inhalt = [h("p", { class: "heute-frei" }, "Heute kein Unterricht")];
  else {
    const stunden = bw.stundenEinesTages(z, jetztZeit).stunden;
    const sj = m.schuljahrAm(z, m.isoDatum(jetztZeit));
    const zeitVon = new Map(((sj && sj.stundenraster) || []).map((r) => [r.nr, r]));
    const zeit = hhmm(jetztZeit);
    if (!stunden.length) inhalt = [h("p", { class: "heute-frei" }, "Heute kein Unterricht")];
    else {
      const zeilen = [];
      for (const s of stunden) {
        const k = m.kurs(z, s.kurs);
        if (!k) continue;
        const status = bw.stundenStatus(z, s);
        const ka = klassenarbeit(z, s, k);
        for (const nr of s.stunden) {
          const r = zeitVon.get(nr) || s;
          const jetztHier = r.von <= zeit && zeit < r.bis;
          const haupt = h(
            "a",
            { class: "hj-haupt", href: adresseVon(s), "aria-label": `${nr}. Stunde, ${r.von}–${r.bis}, ${k.name}: ${status === "ohneBewertung" ? bw.ohneBewertungText(bw.eintragVon(z, s)) : STATUS_TEXT[status]}` },
            h("span", { class: "hj-std" }, `${nr}. Std.`, jetztHier ? h("span", { class: "hj-jetzt" }, "Jetzt") : null),
            statusKreis(status),
            h("span", { class: "hj-name" }, k.name, ka ? h("span", { class: "hj-ka", title: ka.titel }, symbol("stern")) : null, status === "ohneBewertung" ? h("small", { class: "hj-ohne" }, bw.ohneBewertungText(bw.eintragVon(z, s))) : null)
          );
          langDruck(haupt, () => stundenMenue(haupt, s, k, { keineBewertung: true }));
          zeilen.push(
            h(
              "li",
              { class: `hj-zeile kf-${k.farbe} st-${status}` + (jetztHier ? " jetzt" : "") },
              haupt,
              status === "ausgefallen"
                ? null
                : h("a", { class: "hj-blitz", href: adresseVon(s), "aria-label": `Schnellbewertung ${k.name}, ${nr}. Stunde` }, symbol("schnellbewertung"))
            )
          );
        }
      }
      inhalt = [h("ul", { class: "hj-liste" }, zeilen)];
    }
  }
  ersetze(karte, kopf, inhalt, offenLink);
}

/** Ausfall aus Teacher Workspace: nur Hinweis, in der Noten-App nicht zurücknehmbar. */
export function twAusfallHinweis(anker, titel, ausfall, stunde = null) {
  const popup = oeffnePopup({ kicker: "Ausfall", titel, anker });
  anhaengen(
    popup.koerper,
    h("p", {}, `Ausgefallen${ausfall && ausfall.grund ? `: ${ausfall.grund}` : ""} – voreingestellt aus Teacher Workspace `, twZeichen()),
    stunde
      ? h("div", { class: "aktionen" }, textlink("Doch stattgefunden", () => (popup.schliessen(), aendern(stunde, (x) => ((x.stattgefunden = true), (x.ausgefallen = false), x), "Doch stattgefunden", neuZeichnenAnOrt)), { symbolName: "haken", pfeil: false }))
      : h("p", { class: "klein leise" }, "Lange auf die Stunde drücken → „Doch stattgefunden“.")
  );
}

/** Dezenter Hinweis, wenn die letzte Übernahme aus Teacher Workspace älter als 7 Tage ist. */
function twHinweis(z, heute) {
  const tage = tw.tageSeitUebernahme(z, heute);
  if (tage === null || tage <= 7) return null;
  return h("p", { class: "start-tw-hinweis klein" }, h("a", { href: "#/einstellungen/teacherworkspace", class: "textlink textlink-leise" }, `Daten aus Teacher Workspace seit ${tage} Tagen nicht aktualisiert`, symbol("pfeil")));
}

// =====================================================================
// Korrekturtracker im Bullet-Journal-Stil (dieselben Daten wie Korrektur und Notentabelle)
// =====================================================================
function zeichneTracker(bereich) {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  const offen = sj ? korr.offeneKorrekturen(z, sj.id) : [];
  // Kopfzeile mit „+ Korrektur“ – auch wenn gerade keine Korrektur offen ist (Nachtrag „Korrektur schnell anlegen“)
  const kopf = sj && !sj.archiviert ? h("div", { class: "start-tracker-kopf" }, h("span", { class: "kicker" }, "Korrekturen"), textlink("Korrektur", () => korrekturAnlegenPopup({}), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" })) : null;
  const fzZeile = fehlzeitenZeile(z, sj);
  if (!offen.length) return ersetze(bereich, kopf, fzZeile);
  // Vorschau-Karten (Auftrag 15): offene nach Rückgabetermin, fertige blass dahinter; Antippen → große Karte als Pop-up.
  // Abgeschlossene Korrekturen erscheinen hier nicht mehr (offeneKorrekturen).
  const reihe = vorschauReihenfolge(z, offen);
  ersetze(
    bereich,
    kopf,
    h("div", { class: "stv-raster" }, reihe.slice(0, 6).map((l) => korrekturVorschau(z, l, { neu: () => zeichneTracker(bereich) }))),
    offen.length > 6 ? h("div", { class: "aktionen" }, textlink(`Alle Korrekturen (${offen.length})`, () => (location.hash = "#/korrekturen"))) : null,
    fzZeile
  );
}

/**
 * Nachtrag 16.12.: ruhige Zeile „2 Personen mit hohen Fehlzeiten“ (nur bei Warnungen, laufendes Quartal).
 * Keine Namen auf der Startseite (Beamer) – Antippen öffnet die Liste.
 */
function fehlzeitenZeile(z, sj) {
  if (!sj || sj.archiviert || !fz.einstellungen(z).an) return null;
  const heute = m.isoDatum(jetzt());
  const q = n.zeitraumAm(sj, heute);
  const [von, bis] = bw.zeitraeume(sj)[q] || [];
  if (!von) return null;
  const liste = [];
  for (const k of m.kurseSortiert(m.kurseImJahr(z, sj.id)).filter((k) => !k.archiviert))
    for (const [pid, r] of fz.kursUebersicht(z, k.id, von, bis, heute)) if (r.stufe === "warnung") liste.push({ k, p: m.person(z, pid), r });
  const personen = new Set(liste.map((x) => x.p && x.p.id));
  if (!liste.length) return null;
  return h(
    "p",
    { class: "start-zaehler fz-start" },
    h("span", { class: "fz-symbol fz-warnung" }, symbol("warnung")),
    h(
      "button",
      {
        type: "button",
        class: "textlink textlink-leise",
        onclick: () => {
          const popup = oeffnePopup({ kicker: `${fz.ZEITRAUM_WORT[q] ? fz.ZEITRAUM_WORT[q].replace("im ", "") : ""}`, titel: "Hohe Fehlzeiten", breit: true });
          anhaengen(
            popup.koerper,
            h("ul", { class: "liste" }, liste.map((x) => h("li", {}, h("a", { href: `#/schueler/${x.p.id}`, onclick: () => popup.schliessen() }, `${x.k.name} · ${x.p.vorname} ${x.p.nachname}`), h("span", { class: "wert" }, `${x.r.fehlt} von ${x.r.gehalten} (${fz.prozent(x.r.quote)})`)))),
            h("p", { class: "klein leise" }, fz.UNTIS_HINWEIS)
          );
        },
      },
      `${personen.size} ${personen.size === 1 ? "Person" : "Personen"} mit hohen Fehlzeiten`
    )
  );
}

// =====================================================================
// Ferientracker und Tage bis zur Noteneintragung (Auftrag 16, Teil H): zwei schlichte Zeilen
// =====================================================================
function zaehlerZeilen(z, heute) {
  if (!z.schuljahre.length) return null;
  const iso = m.isoDatum(heute);
  const zeile = (symbolName, t) =>
    t ? h("p", { class: "start-zaehler" }, symbol(symbolName), t.text ? h("span", {}, t.text) : h("span", {}, t.vor, h("strong", {}, t.fett), t.nach)) : null;
  const ne = sz.naechsteNoteneintragung(z, iso);
  const neZeile = zeile("heft", sz.noteneintragungText(ne));
  // „Note eingetragen“ (Nachtrag 09.12.): Kurse, deren Noten für diesen Zeitraum noch nicht eingetragen sind
  if (neZeile && ne) {
    const sj = m.schuljahrAm(z, ne.datum) || m.aktivesSchuljahr(z);
    if (sj) {
      const st = ns.nochNichtEingetragen(z, sj, ne.datum);
      if (st.offen.length)
        neZeile.append(
          h("button", { type: "button", class: "textlink textlink-leise start-eintragung-offen", onclick: () => eintragungsListe(st) }, `· ${st.offen.length} ${st.offen.length === 1 ? "Kurs" : "Kurse"} noch nicht eingetragen`)
        );
    }
  }
  return h("div", { class: "start-zaehler-block" }, zeile("sonne", sz.ferientrackerText(sz.ferientracker(z, iso))), neZeile);
}

/** Liste der Kurse mit Stand „12 von 28 eingetragen“ für den Zeitraum der Noteneintragung. */
function eintragungsListe(st) {
  const name = (n.ZEITRAEUME.find(([k]) => k === st.schluessel) || [st.schluessel, st.schluessel])[1];
  const popup = oeffnePopup({ kicker: `Noteneintragung · ${name}`, titel: "Noten eingetragen?" });
  anhaengen(
    popup.koerper,
    h(
      "ul",
      { class: "liste" },
      st.alle.map((x) =>
        h("li", {}, h("a", { href: `#/kurse/${x.kurs.id}/noten`, onclick: () => popup.schliessen() }, x.kurs.name), h("span", { class: "wert" + (x.eingetragen < x.mitNote ? "" : " leise") }, `${x.eingetragen} von ${x.mitNote} eingetragen`))
      )
    ),
    h("p", { class: "klein leise" }, "Eingetragen wird in der Notentabelle: Note antippen → „Note eingetragen“, oder oben „alle eintragen“.")
  );
}

// =====================================================================
// Ganz unten: Geburtstage meiner Klassen und Wiedervorlagen (ohne Namen) – nur, wenn es etwas gibt
// =====================================================================
function klassenZeile() {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  if (!sj) return null;
  const heute = m.isoDatum(jetzt());
  const geb = kl.geburtstageFuerStart(z, sj.id, heute);
  const wv = kl.wiedervorlagen(z, heute).filter((g) => (kl.klasse(z, g.klasse) || {}).schuljahr === sj.id);
  const listen = listenStartZeilen(z, sj.id);
  if (!geb.length && !wv.length && !listen.length) return null;
  const tagText = (iso) => (iso === heute ? "heute" : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][m.ausIso(iso).getDay()] + " " + m.tagMonat(iso));
  return h(
    "div",
    { class: "start-zeile" },
    geb.map((x) => h("span", { class: "start-zeile-eintrag" }, symbol("stern"), `Geburtstag ${tagText(x.datum)}: ${x.person.vorname || x.person.nachname} (${x.klasse.bezeichnung})`)),
    wv.map((g) => {
      const k = kl.klasse(z, g.klasse);
      return h("a", { class: "start-zeile-eintrag", href: `#/klassenleitung/${k.id}/gespraeche/${g.id}` }, symbol("uhr"), `Wiedervorlage: Gespräch ${k.bezeichnung} (${m.tagMonat(g.wiedervorlage)})`, symbol("pfeil"));
    }),
    // Abhaklisten mit Frist in den nächsten 3 Tagen oder überfällig (ohne Namen)
    listen
  );
}
