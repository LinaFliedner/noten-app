// Startseite: Wochenstundenplan (klein), Spalte „Heute“ und Korrekturtracker im Bullet-Journal-Stil.
// Stunden ausschließlich aus der zentralen Stundenabfrage (stundenAm / stundenEinesTages),
// Korrekturstände und Noten ausschließlich aus den bestehenden Daten (keine Kopie).
// Keine Noten (außer klein im Korrekturtracker, wenn eingeschaltet), keine sensiblen Angaben.
import { h, ueberschrift, textlink, knopfHaupt, anhaengen, ersetze } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, aktionsMenue } from "../kern/popup.js";
import * as bw from "../speicher/bewertung.js";
import { raum as raumVon } from "../speicher/raeume.js";
import { aendern } from "../funktionen/bewerten.js";
import { adresseVon } from "./schnellbewertung.js";
import { zeigeFaelligeErinnerungen } from "../funktionen/erinnerungen.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import { jetzt, datumTagMonat, gruss } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import { stundenAm, WOCHENTAGE } from "../speicher/unterricht.js";
import { anzeigeNamen } from "../speicher/sitzplan.js";
import * as korr from "../speicher/korrekturen.js";
import { rueckgabeText } from "./korrekturen.js";
import { notenAuswahl, notenAendern } from "../funktionen/notenauswahl.js";
import * as kl from "../speicher/klassen.js";
import * as tw from "../speicher/tw.js";
import { tagesZellen } from "../funktionen/wochenraster.js";
import { twZeichen } from "../funktionen/twzeichen.js";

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
  anhaengen(ziel, ueberschrift(datumTagMonat(heute), gruss(heute)));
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
// Wochenstundenplan (klein)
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
  const zellen = [];
  // Kopf: Tagesnamen (heute mit Textmarker)
  zellen.push(h("span", { class: "sw-ecke", style: "grid-row:1;grid-column:1" }));
  tage.forEach((iso, i) =>
    zellen.push(h("span", { class: "sw-tag", style: `grid-row:1;grid-column:${i + 2}` }, iso === heuteIso ? h("mark", { class: "textmarker" }, WOCHENTAGE[i]) : WOCHENTAGE[i], h("small", {}, ` ${m.tagMonat(iso)}`)))
  );
  zeilen.forEach((nr, k) => zellen.push(h("span", { class: "sw-nr", style: `grid-row:${k + 2};grid-column:1` }, `${nr}.`)));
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
      const von = zeileVon.get(s.stunden[0]);
      const bis = zeileVon.get(s.stunden[s.stunden.length - 1]);
      if (!von) continue;
      const e = bw.eintragVon(z, s);
      const aus = bw.istAusgefallen(e, s);
      const laufend = iso === heuteIso && s.von <= zeit && zeit < s.bis;
      const ziel = iso <= heuteIso ? adresseVon(s) : `#/kurse/${k.id}`;
      // Klassenarbeit aus Teacher Workspace in dieser Stunde: ★
      const ka = tw.klassenarbeitenAm(z, iso, k.id).find((x) => !x.stunden.length || x.stunden.some((nr) => s.stunden.includes(nr)));
      tagesListe.push({
        von,
        bis: bis || von,
        el: h(
          "a",
          { class: `sw-stunde kf-${k.farbe}` + (aus ? " ausgefallen" : "") + (laufend ? " laufend" : ""), href: ziel, title: `${k.name} · ${s.von}–${s.bis}${ka ? ` · ${ka.titel}` : ""}${aus ? ` · ausgefallen${s.ausfallTw && s.ausfallTw.grund ? ` (${s.ausfallTw.grund})` : ""}` : ""}` },
          h("span", { class: "sw-name" }, ka ? h("span", { class: "ka-stern", "aria-label": "Klassenarbeit" }, "★ ") : null, k.name),
          aus ? h("span", { class: "sw-aus", "aria-label": "ausgefallen" }, "×") : null
        ),
      });
    }
    // Überschneidende Stunden nebeneinander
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
      ? h("div", { class: "sw-raster", style: `grid-template-rows:auto repeat(${zeilen.length}, minmax(30px, auto))` }, zellen)
      : h("p", { class: "klein leise" }, "Noch kein Stundenraster. ", h("a", { href: "#/schuljahr" }, "Schuljahr einrichten"))
  );
}

// =====================================================================
// Heute
// =====================================================================
function zeichneHeute(karte) {
  const z = tresor.daten();
  const jetztZeit = jetzt();
  const tag = stundenAm(jetztZeit);
  const kopf = ueberschrift("Heute", "Unterricht", "h2");
  const e7 = z.einstellungen.erinnerungBewerten || { an: true, tage: 7 };
  const offen = e7.an ? bw.offeneStunden(z, jetztZeit, e7.tage).length : 0;
  const offenLink = offen ? h("p", { class: "klein start-offen" }, textlink(`Noch nicht bewertet (letzte ${e7.tage} Tage): ${offen}`, () => zeigeFaelligeErinnerungen())) : null;
  let inhalt;
  if (tag.art === "ausserhalb") inhalt = [h("p", { class: "heute-frei" }, "Heute liegt außerhalb des Schuljahres.")];
  else if (tag.art === "ferien" || tag.art === "frei") inhalt = [h("p", { class: "heute-frei" }, tag.name), h("p", { class: "klein leise" }, tag.art === "ferien" ? "Ferien – kein Unterricht." : "Unterrichtsfreier Tag.")];
  else if (tag.art === "wochenende") inhalt = [h("p", { class: "heute-frei" }, "Wochenende – kein Unterricht.")];
  else {
    const stunden = bw.stundenEinesTages(z, jetztZeit).stunden;
    if (!stunden.length) inhalt = [h("p", { class: "heute-frei" }, "Heute kein Unterricht.")];
    else {
      const zeit = hhmm(jetztZeit);
      const laufend = stunden.find((s) => s.von <= zeit && zeit < s.bis);
      const info = (s) => {
        const e = bw.eintragVon(z, s);
        const aus = bw.istAusgefallen(e, s);
        return { s, k: m.kurs(z, s.kurs), aus, ausTw: !!s.ausfallTw, eigenAus: !!(e && e.ausgefallen), bewertet: bw.hatEintraege(e) && !aus, vorbei: !!s.bis && s.bis <= zeit };
      };
      // Bewertete Stunden rutschen nach unten
      const liste = stunden.map(info).sort((a, b) => Number(a.bewertet) - Number(b.bewertet) || a.s.stunden[0] - b.s.stunden[0]);
      const jetztBlock = laufend
        ? (() => {
            const k = m.kurs(z, laufend.kurs);
            const r = laufend.raum && raumVon(z, laufend.raum);
            const raumName = r ? r.name : laufend.raumText;
            return h("a", { class: `jetzt-karte kf-${k.farbe}`, href: adresseVon(laufend) }, h("span", { class: "jetzt-marke" }, "Jetzt"), h("span", { class: "jetzt-text" }, `${k.name}${raumName ? ` · Raum ${raumName}` : ""}`), h("span", { class: "jetzt-weiter" }, "Schnellbewertung", symbol("pfeil")));
          })()
        : null;
      inhalt = [
        jetztBlock,
        h(
          "ul",
          { class: "heute-liste" },
          liste.map(({ s, k, aus, ausTw, eigenAus, bewertet, vorbei }) => {
            const r = s.raum && raumVon(z, s.raum);
            const raumName = r ? r.name : s.raumText;
            const ka = tw.klassenarbeitenAm(z, s.datum, k.id).find((x) => !x.stunden.length || x.stunden.some((nr) => s.stunden.includes(nr)));
            const nummern = s.stunden.length > 1 ? `${s.stunden[0]}.–${s.stunden[s.stunden.length - 1]}.` : `${s.stunden[0]}.`;
            const istJetzt = laufend && laufend.kennung === s.kennung;
            return h(
              "li",
              { class: "heute-zeile" },
              h(
                "a",
                { class: `heute-stunde kf-${k.farbe}` + (istJetzt ? " jetzt" : "") + (bewertet ? " bewertet" : "") + (aus ? " ausgefallen" : ""), href: adresseVon(s), title: "Schnellbewertung" },
                h("span", { class: "heute-zeit" }, h("strong", {}, `${nummern} Std.`), h("span", {}, `${s.von} – ${s.bis}`)),
                h(
                  "span",
                  { class: "heute-kurs" },
                  ka ? h("span", { class: "ka-stern", title: ka.titel, "aria-label": "Klassenarbeit" }, "★ ") : null,
                  k.name,
                  raumName ? h("small", { class: "leise" }, ` · ${raumName}`) : null,
                  ausTw ? h("small", { class: "leise" }, ` · fällt aus${s.ausfallTw.grund ? ` (${s.ausfallTw.grund})` : ""} `, twZeichen()) : null,
                  vorbei && !bewertet && !aus ? h("small", { class: "heute-offen" }, " · noch nicht bewertet") : null
                ),
                bewertet ? h("span", { class: "heute-haken", title: "Schon bewertet" }, symbol("haken")) : null,
                aus ? h("span", { class: "heute-aus-zeichen", "aria-label": "ausgefallen" }, "×") : null
              ),
              aus
                ? h(
                    "button",
                    {
                      type: "button",
                      class: "symbolknopf",
                      "aria-label": `${k.name}: weitere Aktionen`,
                      onclick: (ev) =>
                        ausTw
                          ? twAusfallHinweis(ev.currentTarget, k.name, s.ausfallTw)
                          : aktionsMenue(ev.currentTarget, k.name, [eigenAus ? { text: "Doch nicht ausgefallen", symbolName: "haken", aktion: () => aendern(s, (x) => ((x.ausgefallen = false), x), `${k.name}: nicht ausgefallen`, neuZeichnenAnOrt) } : null]),
                    },
                    symbol("mehr")
                  )
                : h(
                    "button",
                    { type: "button", class: "symbolknopf heute-aus", "aria-label": `${k.name}: Stunde fiel aus`, title: "Ausgefallen", onclick: () => aendern(s, (x) => ((x.ausgefallen = true), x), `${k.name}: ausgefallen`, neuZeichnenAnOrt) },
                    symbol("schliessen")
                  )
            );
          })
        ),
      ];
    }
  }
  ersetze(karte, kopf, inhalt, offenLink);
}

/** Ausfall aus Teacher Workspace: nur Hinweis, in der Noten-App nicht zurücknehmbar. */
export function twAusfallHinweis(anker, titel, ausfall) {
  const popup = oeffnePopup({ kicker: "Ausfall", titel, anker });
  anhaengen(
    popup.koerper,
    h("p", {}, "Diese Stunde fällt laut Teacher Workspace aus", ausfall && ausfall.grund ? `: ${ausfall.grund}` : "", ". ", twZeichen()),
    h("p", { class: "klein leise" }, "Das kannst du nur in Teacher Workspace ändern. Danach die Daten neu übernehmen.")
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
const ZEICHEN = { offen: "kreis", angefangen: "angefangen", korrigiert: "erledigt", nachschreiben: "nach", nb: "nb" };

function zeichneTracker(bereich) {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  const offen = sj ? korr.offeneKorrekturen(z, sj.id) : [];
  if (!offen.length) return ersetze(bereich);
  const notenZeigen = !!((z.einstellungen.start || {}).notenImTracker);
  ersetze(
    bereich,
    h("div", { class: "kt-bj-kopf" }, ueberschrift("Korrekturtracker", "Was noch auf dem Stapel liegt", "h2")),
    offen.slice(0, 3).map((l) => trackerKarte(z, l, notenZeigen, () => zeichneTracker(bereich))),
    offen.length > 3 ? h("div", { class: "aktionen" }, textlink(`Alle Korrekturen (${offen.length})`, () => (location.hash = "#/korrekturen"))) : null
  );
}

function trackerKarte(z, l, notenZeigen, neu) {
  const k = m.kurs(z, l.kurs);
  const sekII = m.istSekII(k);
  const lesen = m.schuljahr(z, k.schuljahr).archiviert;
  const f = korr.fortschritt(z, l);
  const personen = korr.reihenfolge(z, l, "stapel");
  const namen = anzeigeNamen(personen);
  const anteil = f.gesamt ? Math.round(((f.korrigiert + f.nb) / f.gesamt) * 100) : 0;
  const speichern = (fn, text) =>
    notenAendern((d) => {
      m.pruefeBeschreibbar(d, k.schuljahr);
      fn(d.leistungen.find((x) => x.id === l.id));
    }, text, neu);

  const feld = (p) => {
    const e = (l.eintraege || {})[p.id] || {};
    const st = korr.stand(e);
    const knopf = h(
      "button",
      { type: "button", class: `kt-bj-feld st-${st}`, disabled: lesen, "aria-label": `${namen.get(p.id)}: ${korr.STAENDE[st].name}` },
      h("span", { class: `kt-bj-zeichen z-${ZEICHEN[st]}`, "aria-hidden": "true" }, st === "nachschreiben" ? "⟲" : st === "nb" ? "NB" : ""),
      h("span", { class: "kt-bj-name" }, namen.get(p.id)),
      notenZeigen && st === "korrigiert" ? h("span", { class: "kt-bj-note" }, sekII ? `${e.note} P.` : String(e.note)) : null
    );
    // Tipp: offen → angefangen; angefangen/korrigiert → Note eintragen; sonst Menü. Langer Druck: Menü.
    let lang = false;
    let timer = null;
    knopf.addEventListener("pointerdown", () => {
      lang = false;
      clearTimeout(timer);
      timer = setTimeout(() => ((lang = true), menue(knopf, p, e, st)), 550);
    });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) knopf.addEventListener(ev, () => clearTimeout(timer));
    knopf.addEventListener("contextmenu", (ev) => (ev.preventDefault(), clearTimeout(timer), (lang = true), menue(knopf, p, e, st)));
    knopf.addEventListener("click", () => {
      if (lang) return void (lang = false);
      if (st === "offen") return speichern((ld) => n.eintragSetzen(ld, p.id, { korrektur: { ...(e.korrektur || {}), angefangen: true } }), `${namen.get(p.id)}: angefangen`);
      if (st === "angefangen" || st === "korrigiert") return notePopup(knopf, p, e);
      menue(knopf, p, e, st);
    });
    return knopf;
  };

  function notePopup(anker, p, e) {
    const popup = oeffnePopup({ kicker: l.titel, titel: namen.get(p.id), anker });
    anhaengen(
      popup.koerper,
      l.korrektur.aufgabenAn ? h("p", { class: "klein leise" }, "Diese Korrektur nutzt Aufgabenpunkte. ", textlink("Punkte eintragen", () => (popup.schliessen(), (location.hash = `#/korrekturen/${l.id}`)), { pfeil: false })) : null,
      notenAuswahl(sekII, e.note ?? null, (w) => {
        popup.schliessen();
        speichern((ld) => korr.noteSetzen(ld, p.id, w), `${namen.get(p.id)}: ${w === null ? "Note entfernt" : "Note eingetragen"}`);
      })
    );
  }

  function menue(anker, p, e, st) {
    aktionsMenue(anker, namen.get(p.id), [
      { text: e.nachschreiben ? "Nachschreiben zurücknehmen" : "fehlt – nachschreiben", symbolName: "uhr", aktion: () => speichern((ld) => n.eintragSetzen(ld, p.id, { nachschreiben: !e.nachschreiben, note: null, nb: null }), `${namen.get(p.id)}: ${e.nachschreiben ? "zurückgenommen" : "nachschreiben"}`) },
      { text: e.nb ? "NB zurücknehmen" : "NB – nicht bewertbar", symbolName: "schliessen", aktion: () => speichern((ld) => n.eintragSetzen(ld, p.id, { nb: !e.nb, note: null, nachschreiben: null }), `${namen.get(p.id)}: ${e.nb ? "NB zurückgenommen" : "NB"}`) },
      st !== "offen"
        ? {
            text: st === "korrigiert" ? "Note entfernen, zurück auf offen" : "Zurück auf offen",
            symbolName: "wiederherstellen",
            aktion: () =>
              speichern((ld) => {
                n.eintragSetzen(ld, p.id, { note: null, nb: null, nachschreiben: null });
                const x = ld.eintraege[p.id];
                if (x && x.korrektur) n.eintragSetzen(ld, p.id, { korrektur: { ...x.korrektur, angefangen: false } });
              }, `${namen.get(p.id)}: offen`),
          }
        : null,
    ]);
  }

  return h(
    "section",
    { class: `karte kt-bj kf-${k.farbe}` },
    h(
      "div",
      { class: "kt-bj-karten-kopf" },
      h("span", { class: `kurs-chip kf-${k.farbe}` }, k.name),
      h("strong", { class: "kt-bj-titel" }, l.titel),
      h("span", { class: "klein" }, rueckgabeText(z, l)),
      h("span", { class: "kt-bj-fortschritt" }, `${f.korrigiert} / ${f.gesamt}`, h("span", { class: "kt-balken", "aria-hidden": "true" }, h("span", { class: "kt-balken-fuellung", style: `width:${anteil}%` })))
    ),
    h("div", { class: "kt-bj-raster" }, personen.map(feld)),
    h("div", { class: "aktionen" }, textlink("Zur Korrektur", () => (location.hash = `#/korrekturen/${l.id}`)), h("span", { class: "klein leise" }, "Tippen: offen → angefangen → Note · lange drücken: nachschreiben, NB, zurück"))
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
  if (!geb.length && !wv.length) return null;
  const tagText = (iso) => (iso === heute ? "heute" : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][m.ausIso(iso).getDay()] + " " + m.tagMonat(iso));
  return h(
    "div",
    { class: "start-zeile" },
    geb.map((x) => h("span", { class: "start-zeile-eintrag" }, symbol("stern"), `Geburtstag ${tagText(x.datum)}: ${x.person.vorname || x.person.nachname} (${x.klasse.bezeichnung})`)),
    wv.map((g) => {
      const k = kl.klasse(z, g.klasse);
      return h("a", { class: "start-zeile-eintrag", href: `#/klassenleitung/${k.id}/gespraeche/${g.id}` }, symbol("uhr"), `Wiedervorlage: Gespräch ${k.bezeichnung} (${m.tagMonat(g.wiedervorlage)})`, symbol("pfeil"));
    })
  );
}
