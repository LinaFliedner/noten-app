// ===================================================================
// Kalender (Auftrag 11) – nur Anzeige. Termine werden in Teacher Workspace gepflegt.
//   #/kalender                    Monat (Standard), aktueller Monat
//   #/kalender/monat/JJJJ-MM-TT   Monat, in dem der Tag liegt
//   #/kalender/woche/JJJJ-MM-TT   Woche, in der der Tag liegt
// Zeigt: Ferien und freie Tage, Termine und Klassenarbeiten aus Teacher Workspace, Korrektur-Rückgaben
// der Noten-App; in der Wochenansicht die Stunden aus der zentralen Stundenabfrage (mit Ausfällen).
// ===================================================================
import { h, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as tw from "../speicher/tw.js";
import * as bw from "../speicher/bewertung.js";
import { WOCHENTAGE } from "../speicher/unterricht.js";
import { raum as raumVon } from "../speicher/raeume.js";
import { twZeichen } from "../funktionen/twzeichen.js";
import { tagesZellen } from "../funktionen/wochenraster.js";
import { adresseVon } from "./schnellbewertung.js";
import { uebernahmeStarten, zuletztText } from "./teacherworkspace.js";
import { twAusfallHinweis, washiHeute, istHeuteMarke } from "./start.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";

const TAGE_LANG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const TAGE_KURZ = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const fMonat = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" });
const plusTage = (iso, k) => {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() + k);
  return m.isoDatum(d);
};
const montagVon = (iso) => plusTage(iso, -((m.ausIso(iso).getDay() + 6) % 7));
const datumLang = (iso) => `${TAGE_LANG[(m.ausIso(iso).getDay() + 6) % 7]}, ${m.datumDeutsch(iso)}`;

/** Alle Einträge des Kalenders für einen Tag. */
function eintraegeAm(z, iso, alleTermine) {
  const sj = m.schuljahrAm(z, iso);
  return {
    frei: tw.freiAm(z, sj, iso),
    termine: alleTermine.filter((t) => t.datum <= iso && iso <= t.ende).sort((a, b) => Number(b.ganztaegig) - Number(a.ganztaegig) || a.von.localeCompare(b.von)),
    klassenarbeiten: tw.klassenarbeitenAm(z, iso),
    rueckgaben: (z.leistungen || []).filter((l) => l.korrektur && l.korrektur.rueckgabe === iso && m.kurs(z, l.kurs)),
  };
}
// Jeder Termin nur einmal (gleicher Titel + Datum = derselbe Termin, auch über Schuljahre hinweg – Auftrag 16, Teil G)
const alleTermineVon = (z) => {
  const gesehen = new Set();
  return Object.values(tw.bereich(z).jahre || {})
    .flatMap((j) => Object.values(j.termine || {}))
    .concat(eigeneNoteneintragungen(z))
    .filter((t) => {
      const k = tw.inhaltsSchluessel("termine", t);
      if (gesehen.has(k)) return false;
      gesehen.add(k);
      return true;
    });
};
/** Eigene Noteneintragungen, die nicht schon aus Teacher Workspace kommen (gleiches Datum = verknüpft). */
function eigeneNoteneintragungen(z) {
  const twDaten = new Set(Object.values(tw.bereich(z).jahre || {}).flatMap((j) => Object.values(j.termine || {})).filter(tw.istNoteneintragung).map((t) => t.datum));
  return (z.eigeneTermine || []).filter((e) => !twDaten.has(e.datum)).map((e) => ({ id: e.id, titel: e.titel || "Noteneintragung", art: "noteneintragung", datum: e.datum, ende: e.datum, ganztaegig: true, von: "", bis: "", kursId: null, eigen: true }));
}

/** „Noteneintragung eintragen“: Datum wählen, als eigener Termin speichern. */
function noteneintragungPopup() {
  const popup = oeffnePopup({ kicker: "Kalender", titel: "Noteneintragung eintragen" });
  const datum = h("input", { type: "date", "aria-label": "Datum der Noteneintragung" });
  anhaengen(
    popup.koerper,
    h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Datum"), datum),
    h("p", { class: "klein leise" }, "Kommt die Noteneintragung später auch aus Teacher Workspace (am selben Tag), gilt dieser Termin – doppelt steht sie nie im Kalender.")
  );
  anhaengen(popup.fuss, knopfHaupt("Eintragen", async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum.value)) return meldung("Bitte ein Datum wählen.");
    try {
      await tresor.aendern((d) => void (d.eigeneTermine = [...(d.eigeneTermine || []), { id: m.neueId(), art: "noteneintragung", titel: "Noteneintragung", datum: datum.value }]));
      popup.schliessen();
      meldung("Noteneintragung eingetragen.");
      neuZeichnenAnOrt();
    } catch (f) {
      protokolliere("Noteneintragung", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
  }, { symbolName: "hinzufuegen" }));
}

export function zeigeKalender(ziel, { params }) {
  const z = tresor.daten();
  const heute = m.isoDatum(jetzt());
  const ansicht = params[0] === "woche" ? "woche" : "monat";
  const bezug = /^\d{4}-\d{2}-\d{2}$/.test(params[1] || "") ? params[1] : heute;
  const alleTermine = alleTermineVon(z);

  // ---------- Kopf ----------
  let kicker;
  let zurueck;
  let vor;
  if (ansicht === "monat") {
    const erster = `${bezug.slice(0, 7)}-01`;
    kicker = fMonat.format(m.ausIso(erster));
    const d = m.ausIso(erster);
    zurueck = m.isoDatum(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    vor = m.isoDatum(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  } else {
    const mo = montagVon(bezug);
    kicker = `KW ${kw(mo)} · ${m.tagMonat(mo)}–${m.datumDeutsch(plusTage(mo, 6))}`;
    zurueck = plusTage(mo, -7);
    vor = plusTage(mo, 7);
  }
  const geh = (a, iso) => (location.hash = `#/kalender/${a}/${iso}`);
  anhaengen(
    ziel,
    h(
      "div",
      { class: "kal-kopf" },
      ueberschrift(kicker, "Kalender"),
      h("div", { class: "kal-oben-rechts" }, textlink("Aus Teacher Workspace übernehmen", () => uebernahmeStarten({ danach: () => geh(ansicht, bezug) }), { pfeil: false, symbolName: "verbindung" }))
    ),
    h(
      "div",
      { class: "kal-leiste" },
      h(
        "div",
        { class: "chips chips-klein", role: "group", "aria-label": "Ansicht" },
        h("button", { type: "button", class: "chip", "aria-pressed": String(ansicht === "monat"), onclick: () => geh("monat", bezug) }, "Monat"),
        h("button", { type: "button", class: "chip", "aria-pressed": String(ansicht === "woche"), onclick: () => geh("woche", bezug) }, "Woche")
      ),
      h(
        "div",
        { class: "sw-blaettern" },
        h("button", { type: "button", class: "symbolknopf", "aria-label": ansicht === "monat" ? "Vorheriger Monat" : "Vorherige Woche", onclick: () => geh(ansicht, zurueck) }, symbol("links")),
        h("button", { type: "button", class: "textlink textlink-leise", onclick: () => geh(ansicht, heute) }, "Heute"),
        h("button", { type: "button", class: "symbolknopf", "aria-label": ansicht === "monat" ? "Nächster Monat" : "Nächste Woche", onclick: () => geh(ansicht, vor) }, symbol("rechts"))
      )
    )
  );

  anhaengen(
    ziel,
    // Teil H: eigene Noteneintragung (nur diese eine Art – alle anderen Termine kommen aus Teacher Workspace)
    h("div", { class: "aktionen" }, textlink("Noteneintragung eintragen", () => noteneintragungPopup(), { symbolName: "heft", pfeil: false, klasse: "textlink-leise" })),
    ansicht === "monat" ? monat(z, bezug, heute, alleTermine) : woche(z, bezug, heute, alleTermine)
  );

  anhaengen(
    ziel,
    h(
      "p",
      { class: "klein leise kal-fuss" },
      "Termine pflegst du in Teacher Workspace. ",
      zuletztText(z),
      " · ",
      h("span", { class: "kal-legende" }, h("span", { class: "ka-stern" }, "★"), " Klassenarbeit · ", symbol("klemmbrett"), " Korrektur-Rückgabe · ", twZeichen(), " aus Teacher Workspace")
    )
  );
}

function kw(montagIso) {
  const d = m.ausIso(plusTage(montagIso, 3));
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

// ---------- Bausteine für einen Eintrag ----------
function terminZeile(z, t, iso) {
  return h(
    "button",
    { type: "button", class: "kal-eintrag kal-termin", onclick: (e) => terminPopup(z, t, e.currentTarget) },
    t.ganztaegig || (t.datum !== iso && t.ende !== iso) ? null : h("span", { class: "kal-zeit" }, t.datum === iso ? t.von : ""),
    h("span", { class: "kal-text" }, t.titel),
    twZeichen("tw-mini")
  );
}
function kaZeile(z, ka) {
  const kursId = tw.kursVonTw(z, ka.kursId);
  const k = kursId && m.kurs(z, kursId);
  const name = k ? k.name : (tw.bereich(z).kurse[ka.kursId] || {}).name || "Kurs";
  return h(
    "button",
    { type: "button", class: `kal-eintrag kal-ka${k ? ` kf-${k.farbe}` : ""}`, onclick: (e) => kaPopup(z, ka, e.currentTarget) },
    h("span", { class: "ka-stern", "aria-label": "Klassenarbeit" }, "★"),
    h("span", { class: "kal-text" }, `${name} · ${ka.titel}`),
    twZeichen("tw-mini")
  );
}
function rueckgabeZeile(z, l) {
  const k = m.kurs(z, l.kurs);
  return h(
    "button",
    { type: "button", class: "kal-eintrag kal-rueckgabe", onclick: (e) => rueckgabePopup(z, l, e.currentTarget) },
    symbol("klemmbrett"),
    h("span", { class: "kal-text" }, `Rückgabe ${k.name} · ${l.titel}`)
  );
}

// ---------- Monatsansicht (ohne Unterrichtsstunden) ----------
function monat(z, bezug, heute, alleTermine) {
  const erster = m.ausIso(`${bezug.slice(0, 7)}-01`);
  const monatNr = erster.getMonth();
  const start = montagVon(m.isoDatum(erster));
  const zellen = TAGE_KURZ.map((t, i) => h("div", { class: "kal-wt" + (i > 4 ? " kal-we" : "") }, t));
  for (let iso = start, i = 0; i < 42; i++, iso = plusTage(iso, 1)) {
    const d = m.ausIso(iso);
    if (i >= 35 && d.getMonth() !== monatNr) break;
    const e = eintraegeAm(z, iso, alleTermine);
    const vorher = i % 7 === 0 || d.getDate() === 1 ? null : tw.freiAm(z, m.schuljahrAm(z, plusTage(iso, -1)), plusTage(iso, -1));
    const freiName = e.frei && !(vorher && vorher.name === e.frei.name) ? e.frei.name : null;
    zellen.push(
      h(
        "div",
        { class: "kal-tag" + (d.getMonth() !== monatNr ? " kal-anders" : "") + (i % 7 > 4 ? " kal-we" : "") + (e.frei ? ` kal-frei kal-${e.frei.art}` : "") + (iso === heute ? " kal-heute" : "") },
        h(
          "button",
          { type: "button", class: "kal-tagnr", "aria-label": `${datumLang(iso)} – Woche ansehen`, onclick: () => (location.hash = `#/kalender/woche/${iso}`) },
          istHeuteMarke(z, iso, heute) ? [washiHeute({ klein: true }), h("span", { class: "kal-tageszahl" }, String(d.getDate()))] : String(d.getDate())
        ),
        freiName ? h("button", { type: "button", class: "kal-frei-name", onclick: (ev) => freiPopup(e.frei, iso, ev.currentTarget) }, freiName, e.frei.tw ? twZeichen("tw-mini") : null) : null,
        e.klassenarbeiten.map((ka) => kaZeile(z, ka)),
        e.termine.map((t) => terminZeile(z, t, iso)),
        e.rueckgaben.map((l) => rueckgabeZeile(z, l))
      )
    );
  }
  return h("section", { class: "karte kal-monat-karte" }, h("div", { class: "kal-monat" }, zellen));
}

// ---------- Wochenansicht (mit Stunden aus der zentralen Stundenabfrage) ----------
function woche(z, bezug, heute, alleTermine) {
  const mo = montagVon(bezug);
  const tage = [0, 1, 2, 3, 4].map((i) => plusTage(mo, i));
  const sj = m.schuljahrAm(z, tage[0]) || m.schuljahrAm(z, tage[4]) || m.aktivesSchuljahr(z);
  const raster = sj ? sj.stundenraster : [];
  const zeileVon = new Map(raster.map((s, i) => [s.nr, i + 3]));
  const zellen = [h("span", { class: "sw-ecke", style: "grid-row:1;grid-column:1" }), h("span", { class: "kal-ganztag-nr", style: "grid-row:2;grid-column:1" }, "")];
  tage.forEach((iso, i) => {
    const spalte = i + 2;
    const e = eintraegeAm(z, iso, alleTermine);
    zellen.push(h("span", { class: "sw-tag", style: `grid-row:1;grid-column:${spalte}` }, istHeuteMarke(z, iso, heute) ? washiHeute() : null, WOCHENTAGE[i], h("small", {}, ` ${m.tagMonat(iso)}`)));
    // Ganztägiges und Termine oben
    zellen.push(
      h(
        "div",
        { class: "kal-ganztag", style: `grid-row:2;grid-column:${spalte}` },
        e.klassenarbeiten.map((ka) => kaZeile(z, ka)),
        e.termine.map((t) => terminZeile(z, t, iso)),
        e.rueckgaben.map((l) => rueckgabeZeile(z, l))
      )
    );
    if (e.frei || !raster.length) {
      if (raster.length) zellen.push(h("button", { type: "button", class: `sw-frei kal-${e.frei.art}`, style: `grid-row:3 / ${raster.length + 3};grid-column:${spalte}`, title: e.frei.tw ? "aus Teacher Workspace" : null, onclick: (ev) => freiPopup(e.frei, iso, ev.currentTarget) }, e.frei.name));
      return;
    }
    const tag = bw.stundenEinesTages(z, iso);
    if (tag.art === "ausserhalb" || tag.art === "wochenende") return;
    const tagesListe = [];
    for (const s of tag.stunden) {
      const k = m.kurs(z, s.kurs);
      const von = zeileVon.get(s.stunden[0]);
      const bis = zeileVon.get(s.stunden[s.stunden.length - 1]);
      if (!k || !von) continue;
      const eintrag = bw.eintragVon(z, s);
      const aus = bw.istAusgefallen(eintrag, s);
      const ka = tw.klassenarbeitenAm(z, iso, k.id).find((x) => !x.stunden.length || x.stunden.some((nr) => s.stunden.includes(nr)));
      const r = s.raum && raumVon(z, s.raum);
      tagesListe.push({
        von,
        bis: bis || von,
        el: h(
          s.ausfallTw ? "button" : "a",
          {
            class: `sw-stunde kf-${k.farbe}` + (aus ? " ausgefallen" : ""),
            href: s.ausfallTw ? null : iso <= heute ? adresseVon(s) : `#/kurse/${k.id}`,
            type: s.ausfallTw ? "button" : null,
            onclick: s.ausfallTw ? (ev) => twAusfallHinweis(ev.currentTarget, k.name, s.ausfallTw, s) : null,
            title: `${k.name} · ${s.von}–${s.bis}${aus ? " · ausgefallen" : ""}`,
          },
          h("span", { class: "sw-name" }, ka ? h("span", { class: "ka-stern" }, "★ ") : null, k.name),
          r || s.raumText ? h("small", { class: "kal-raum" }, r ? r.name : s.raumText) : null,
          aus ? h("span", { class: "sw-aus", "aria-label": "ausgefallen" }, "×") : null
        ),
      });
    }
    // Überschneidende Stunden nebeneinander
    zellen.push(...tagesZellen(tagesListe, spalte));
  });
  raster.forEach((s, i) => zellen.push(h("span", { class: "sw-nr", style: `grid-row:${i + 3};grid-column:1` }, `${s.nr}.`)));

  // Wochenende: nur Einträge (kein Unterricht)
  const we = [5, 6].map((i) => plusTage(mo, i)).map((iso) => [iso, eintraegeAm(z, iso, alleTermine)]).filter(([, e]) => e.termine.length || e.klassenarbeiten.length || e.rueckgaben.length);
  return h(
    "section",
    { class: "karte kal-woche-karte" },
    h("div", { class: "sw-raster kal-woche", style: `grid-template-rows:auto auto repeat(${raster.length}, minmax(34px, auto))` }, zellen),
    !raster.length ? hinweis("Für die Stunden fehlt noch das Stundenraster des Schuljahres.") : null,
    we.length
      ? h(
          "div",
          { class: "kal-wochenende" },
          we.map(([iso, e]) => h("div", {}, h("span", { class: "klein leise" }, `${TAGE_KURZ[(m.ausIso(iso).getDay() + 6) % 7]} ${m.tagMonat(iso)}`), e.klassenarbeiten.map((ka) => kaZeile(z, ka)), e.termine.map((t) => terminZeile(z, t, iso)), e.rueckgaben.map((l) => rueckgabeZeile(z, l))))
        )
      : null
  );
}

// ---------- Pop-ups (nur lesen) ----------
function freiPopup(frei, iso, anker) {
  const popup = oeffnePopup({ kicker: frei.art === "ferien" ? "Ferien" : "Unterrichtsfrei", titel: frei.name, anker });
  const e = frei.eintrag;
  anhaengen(
    popup.koerper,
    h("p", {}, e ? (e.von === e.bis ? datumLang(e.von) : `${datumLang(e.von)} bis ${datumLang(e.bis)}`) : datumLang(iso)),
    frei.tw ? h("p", { class: "klein leise" }, "Kommt aus Teacher Workspace ", twZeichen(), " – dort ändern.") : h("p", { class: "klein leise" }, "Selbst eingetragen (Schuljahre und Ferien).")
  );
}

function terminPopup(z, t, anker) {
  const popup = oeffnePopup({ kicker: "Termin", titel: t.titel, anker });
  const kursId = t.kursId && tw.kursVonTw(z, t.kursId);
  anhaengen(
    popup.koerper,
    h(
      "ul",
      { class: "liste" },
      h("li", {}, h("span", {}, "Wann"), h("span", { class: "wert" }, t.datum === t.ende ? datumLang(t.datum) : `${m.datumDeutsch(t.datum)} – ${m.datumDeutsch(t.ende)}`)),
      h("li", {}, h("span", {}, "Uhrzeit"), h("span", { class: "wert" }, t.ganztaegig ? "ganztägig" : `${t.von}${t.bis ? ` – ${t.bis}` : ""} Uhr`)),
      t.art ? h("li", {}, h("span", {}, "Art"), h("span", { class: "wert" }, t.art.charAt(0).toUpperCase() + t.art.slice(1))) : null,
      kursId ? h("li", {}, h("span", {}, "Kurs"), h("span", { class: "wert" }, m.kurs(z, kursId).name)) : null
    ),
    t.eigen
      ? h("div", { class: "aktionen" }, textlink("Noteneintragung löschen", async () => {
          await tresor.aendern((d) => void (d.eigeneTermine = (d.eigeneTermine || []).filter((e) => e.id !== t.id)));
          popup.schliessen();
          neuZeichnenAnOrt();
        }, { symbolName: "loeschen", pfeil: false, klasse: "textlink-warnung" }))
      : h("p", { class: "klein leise" }, "Kommt aus Teacher Workspace ", twZeichen(), ". Termine pflegst du in Teacher Workspace.")
  );
}

function kaPopup(z, ka, anker) {
  const kursId = tw.kursVonTw(z, ka.kursId);
  const k = kursId && m.kurs(z, kursId);
  const popup = oeffnePopup({ kicker: k ? k.name : "Klassenarbeit", titel: `★ ${ka.titel}`, anker });
  const leistung = tw.leistungZuKlassenarbeit(z, ka);
  anhaengen(
    popup.koerper,
    h("p", {}, datumLang(ka.datum), ka.stunden.length ? ` · ${ka.stunden.join(". und ")}. Stunde` : ""),
    h("p", { class: "klein leise" }, "Kommt aus Teacher Workspace ", twZeichen(), ".")
  );
  if (!k) {
    anhaengen(popup.koerper, h("p", {}, "Der Kurs ist noch mit keinem Kurs in Grade Garden verknüpft."), h("div", { class: "aktionen" }, textlink("Kurse zuordnen", () => (popup.schliessen(), (location.hash = "#/einstellungen/teacherworkspace")))));
    return;
  }
  if (leistung) {
    anhaengen(popup.fuss, textlink("Zur schriftlichen Leistung", () => (popup.schliessen(), (location.hash = `#/leistung/${leistung.id}`))));
    return;
  }
  const lesen = m.kursNurLesen(z, k);
  if (lesen) return;
  anhaengen(
    popup.fuss,
    knopfHaupt("Als schriftliche Leistung anlegen", async () => {
      const id = m.neueId();
      try {
        await tresor.aendern((d) => {
          m.pruefeKursBeschreibbar(d, k);
          if ((d.leistungen || []).some((l) => l.kurs === k.id && l.bereich === "schriftlich" && l.datum === ka.datum)) return;
          d.leistungen.push({ id, kurs: k.id, bereich: "schriftlich", titel: ka.titel, datum: ka.datum, gewicht: 1, eintraege: {} });
        });
        popup.schliessen();
        meldung(`„${ka.titel}“ als schriftliche Leistung angelegt.`);
        location.hash = `#/leistung/${id}`;
      } catch (fehler) {
        protokolliere("Klassenarbeit anlegen", fehler);
        meldung("Das hat nicht geklappt.", { fehler: true });
      }
    }, { symbolName: "hinzufuegen" })
  );
}

function rueckgabePopup(z, l, anker) {
  const k = m.kurs(z, l.kurs);
  const popup = oeffnePopup({ kicker: k.name, titel: `Rückgabe: ${l.titel}`, anker });
  anhaengen(
    popup.koerper,
    h("p", {}, `Geplante Rückgabe am ${datumLang(l.korrektur.rueckgabe)}.`),
    h("p", { class: "klein leise" }, l.korrektur.abgeschlossen === true ? "Die Korrektur ist abgeschlossen." : "Die Korrektur ist noch offen.")
  );
  anhaengen(popup.fuss, textlink("Zur Korrektur", () => (popup.schliessen(), (location.hash = `#/korrekturen/${l.id}`))));
}
