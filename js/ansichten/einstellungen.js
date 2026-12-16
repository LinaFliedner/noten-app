// Einstellungen: Sicherheit, Sicherung, Speicherstatus, App-Version.
import * as fz from "../speicher/fehlzeiten.js";
import * as en from "../speicher/entwicklung.js";
import * as ek from "../speicher/entwicklungskatalog.js";
import { h, ersetze, ueberschrift, knopfHaupt, textlink, hinweis, schalter, anhaengen, chipAuswahl, eingabe } from "../kern/dom.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { symbol } from "../kern/symbole.js";
import { codefeld } from "./codefeld.js";
import * as tresor from "../speicher/tresor.js";
import { FORMAT_VERSION } from "../speicher/format.js";
import { aktivesSchuljahr } from "../speicher/modell.js";
import { STANDARD_SMILEY_PUNKTE } from "../speicher/format.js";
import { LEISTUNGEN } from "../speicher/bewertung.js";
import * as bo from "../speicher/beobachtungen.js";
import * as tpu from "../speicher/tpu.js";
import * as rm from "../speicher/rueckmeldung.js";
import * as lt from "../speicher/leistungstypen.js";
import * as m from "../speicher/modell.js";
import { beobachtungsChip } from "../funktionen/beobachten.js";
import { leistungZeichen } from "../funktionen/leistungsanzeige.js";
import { setzeSitzungsRichtungZurueck } from "./sitzplanansicht.js";
import { passkeyMoeglich, passkeyFehlertext } from "../speicher/passkey.js";
import { AUTO_SPERRE_STUFEN } from "../funktionen/autosperre.js";
import { sicherungsKnopf, wochensicherungText, SPEICHER_TIPP } from "../funktionen/wochensicherung.js";
import { sicherungsFenster, sterneAktualisieren, geraetNameFeld } from "../funktionen/sicherung.js";
import { logoBild } from "../funktionen/marke.js";
import { wordEinstellungen, WORD_STANDARD } from "../funktionen/wordtabelle.js";
import { wiederherstellenPopup } from "../funktionen/wiederherstellen.js";
import { zeigeTwEinstellungen } from "./teacherworkspace.js";
import { datumMitTag, uhrzeit } from "../kern/zeit.js";
import {
  istIpadOderIphone,
  laeuftVomHomeBildschirm,
  istSpeicherDauerhaft,
  dauerhaftenSpeicherAnfordern,
  protokolliere,
} from "../kern/geraet.js";

/** Smiley-Größe in der Liste der Schnellbewertung (Nachtrag): nur auf diesem Gerät gemerkt. */
function smileyGroesseFeld() {
  const ort = h("div", { class: "feld" });
  const zeichne = (wert) =>
    ort.replaceChildren(
      h("span", { class: "feld-name" }, "Smiley-Größe in der Liste"),
      chipAuswahl([["klein", "klein (Standard)"], ["mittel", "mittel"]], wert, async (w) => {
        await tresor.geraetWertSchreiben("smileyGroesseListe", w);
        zeichne(w);
      }, { beschriftung: "Smiley-Größe in der Liste", klasse: "chips-klein" }),
      h("span", { class: "klein leise" }, "Gilt nur für die Ansicht „Liste“ auf diesem Gerät. Der Sitzplan bleibt, wie er ist.")
    );
  zeichne("klein");
  tresor.geraetWertLesen("smileyGroesseListe").then((w) => w === "mittel" && zeichne("mittel"), () => {});
  return ort;
}

/** TPU (Nachtrag): Kürzel-Sichtbarkeit, Gesprächsansicht, Startsätze für den Feedbackbogen, Bemerkungen „gehört zu TPU“. */
function tpuKarte(neuZeichnen) {
  const e = tpu.einstellungen(tresor.daten());
  const speichern = async (neu, zeichnen = true) => {
    await tresor.aendern((z) => void (z.einstellungen.tpu = { ...tpu.einstellungen(z), ...neu }));
    if (zeichnen) neuZeichnen();
  };
  const satzFeld = (art, titel) => {
    const t = h("textarea", { rows: "3", maxlength: "400", "aria-label": `Satz ${titel}` });
    t.value = e.saetze[art];
    t.addEventListener("change", () => speichern({ saetze: { ...tpu.einstellungen(tresor.daten()).saetze, [art]: t.value.trim() || tpu.STANDARD_SAETZE[art] } }, false).then(() => meldung("Gespeichert.")));
    return h("label", { class: "feld" }, h("span", { class: "feld-name" }, titel), t);
  };
  const z = tresor.daten();
  const kandidaten = bo.kategorien(z).flatMap((k) => bo.eintraegeVon(z, k.id, "entwicklung").map((x) => ({ x, k })));
  const zugeordnet = new Set(e.zugeordnet);
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Verwarnungen", "TPU", "h2"),
    h("p", { class: "klein leise" }, "T / TP / TPU sind gestufte Verwarnungen – keine Noten, keine Fehlzeiten. Sie zählen nur im Regelverhalten (T −1, TP −3, TPU −5, nur intern)."),
    schalter("TPU-Kürzel immer anzeigen", e.kuerzelImmer, (an) => speichern({ kuerzelImmer: an }), { hilfe: "Aus: nur sichtbar, solange das TPU-Werkzeug aktiv ist (wegen Beamer)." }),
    schalter("Anzahl in der Gesprächsansicht zeigen", e.gespraechAnzahl, (an) => speichern({ gespraechAnzahl: an }), { hilfe: "Anlässe und Notizen sind dort nie zu sehen." }),
    h(
      "details",
      { class: "tpu-einst-details" },
      h("summary", {}, "Sätze für den Feedbackbogen"),
      satzFeld("TPU", "mindestens 3× TPU"),
      satzFeld("TP", "mindestens 3× TP"),
      satzFeld("T", "mindestens 3× T"),
      satzFeld("allgemein", "insgesamt mindestens 3 Verwarnungen")
    ),
    h(
      "details",
      { class: "tpu-einst-details" },
      h("summary", {}, `Bemerkungen, die zu TPU gehören (${zugeordnet.size})`),
      h("p", { class: "klein leise" }, "Gibt es in derselben Stunde einen TPU-Eintrag, zählt eine dieser Bemerkungen nicht noch einmal."),
      kandidaten.map(({ x, k }) =>
        h(
          "label",
          { class: "haken-zeile" },
          h("input", { type: "checkbox", checked: zugeordnet.has(x.id), onchange: (ev) => speichern({ zugeordnet: ev.target.checked ? [...new Set([...tpu.einstellungen(tresor.daten()).zugeordnet, x.id])] : tpu.einstellungen(tresor.daten()).zugeordnet.filter((y) => y !== x.id) }, false) }),
          h("span", { class: "haken-kasten" }, symbol("haken")),
          h("span", {}, x.text, h("span", { class: "leise" }, ` · ${k.name}`))
        )
      )
    )
  );
}

function erinnerungKarte(neuZeichnen) {
  const e = { an: true, zeitraum: "heute", ...(tresor.daten().einstellungen.erinnerungBewerten || {}) };
  const speichern = async (neu) => {
    await tresor.aendern((z) => void (z.einstellungen.erinnerungBewerten = { ...e, ...neu }));
    neuZeichnen();
  };
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Schnellbewertung", "Darstellung und Erinnerung", "h2"),
    h("span", { class: "feld-name" }, "Darstellung der Leistung (ändert nur die Anzeige, nie die Daten)"),
    chipAuswahl([["smileys", "Smileys"], ["ziffern", "Ziffern (1 · 2 · 3 · 4 · 5)"]], tresor.daten().einstellungen.leistungDarstellung === "ziffern" ? "ziffern" : "smileys", async (w) => {
      await tresor.aendern((z) => void (z.einstellungen.leistungDarstellung = w));
      neuZeichnen();
    }, { beschriftung: "Darstellung der Leistung", klasse: "chips-klein" }),
    smileyGroesseFeld(),
    h("span", { class: "feld-name" }, "Bewertungen speichern"),
    chipAuswahl([["auto", "automatisch"], ["klick", "nur mit „Speichern“"]], tresor.daten().einstellungen.schnellbewertungSpeichern === "klick" ? "klick" : "auto", async (w) => {
      await tresor.aendern((z) => void (z.einstellungen.schnellbewertungSpeichern = w));
      neuZeichnen();
    }, { beschriftung: "Bewertungen speichern", klasse: "chips-klein" }),
    h("p", { class: "klein leise" }, tresor.daten().einstellungen.schnellbewertungSpeichern === "klick"
      ? "Eingaben gelten erst nach „Speichern“. Bis dahin liegen sie verschlüsselt auf diesem Gerät – auch wenn die App geschlossen wird."
      : "Jede Eingabe wird sofort gespeichert (Smileys, fehlt, Material, Bemerkungen)."),
    h("span", { class: "feld-name" }, "Erinnerungen"),
    h("p", { class: "klein leise" }, "Nach der letzten Stunde des Tages erinnert ein kleiner Zettel „Wie lief's heute?“ an noch offene Stunden – höchstens einmal am Tag (nach „Später“ noch einmal). Frühere Tage summieren sich nicht auf; sie bleiben in der Woche auf der Startseite bewertbar."),
    schalter("Erinnerung „Wie lief's heute?“", e.an, (an) => speichern({ an })),
    e.an
      ? h(
          "div",
          { class: "feld" },
          h("span", { class: "feld-name" }, "Zeitraum"),
          chipAuswahl([["heute", "nur heute"], ["heute-gestern", "heute und gestern"]], e.zeitraum, (zeitraum) => speichern({ zeitraum }), { beschriftung: "Zeitraum der Erinnerung", klasse: "chips-klein" })
        )
      : null
  );
}

/** Bepunktungstabelle für Word (Auftrag 16, Teil F): Schrift, Größe, Zeile Notenpunkte. */
function wordKarte(neuZeichnen) {
  const e = wordEinstellungen(tresor.daten());
  const speichern = (neu) => tresor.aendern((z) => void (z.einstellungen.wordTabelle = { ...e, ...neu })).then(neuZeichnen);
  const schrift = eingabe("text", e.schrift, { maxlength: "40", autocomplete: "off", "aria-label": "Schriftart" });
  schrift.addEventListener("change", () => speichern({ schrift: schrift.value.trim() || WORD_STANDARD.schrift }));
  const zahl = (wert, name, schluessel) => {
    const f = eingabe("text", String(wert).replace(".", ","), { inputmode: "decimal", class: "nr-kompakt-zahl", "aria-label": name });
    f.addEventListener("change", () => {
      const w = Number(f.value.replace(",", "."));
      if (w >= 6 && w <= 20) speichern({ [schluessel]: w });
    });
    return f;
  };
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Werkzeuge", "Bepunktungstabelle für Word", "h2"),
    h("div", { class: "nr-zeile-kompakt" },
      h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Schrift"), schrift),
      h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Größe"), zahl(e.groesse, "Schriftgröße in Punkt", "groesse"), h("span", {}, "pt")),
      h("label", { class: "nr-kompakt-feld" }, h("span", {}, "Punktbereiche"), zahl(e.groesseBereich, "Schriftgröße der Punktbereiche in Punkt", "groesseBereich"), h("span", {}, "pt"))
    ),
    schalter("Zeile „Notenpunkte“ mitkopieren", e.punkteZeile, (an) => speichern({ punkteZeile: an }))
  );
}

/** Vorlagen für Abhaklisten (Auftrag 12): Titel und Spalten, mit Komma getrennt. */
function vorlagenKarte(neuZeichnen) {
  const vorlagen = tresor.daten().einstellungen.listenVorlagen || [];
  const speichern = (fn) => tresor.aendern((d) => void (d.einstellungen.listenVorlagen = fn(structuredClone(d.einstellungen.listenVorlagen || [])))).then(neuZeichnen);
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Abhaklisten", "Vorlagen", "h2"),
    h("p", { class: "klein leise" }, "Beim Anlegen einer Liste wählbar. Spalten mit Komma trennen."),
    h(
      "ul",
      { class: "liste" },
      vorlagen.map((v) => {
        const titel = h("input", { type: "text", maxlength: "50", "aria-label": "Titel der Vorlage" });
        titel.value = v.titel;
        const spalten = h("input", { type: "text", maxlength: "120", "aria-label": "Spalten der Vorlage" });
        spalten.value = (v.spalten || []).join(", ");
        const merken = () => speichern((liste) => liste.map((x) => (x.id === v.id ? { ...x, titel: titel.value.trim() || x.titel, spalten: spalten.value.split(",").map((t) => t.trim()).filter(Boolean) } : x)));
        titel.addEventListener("change", merken);
        spalten.addEventListener("change", merken);
        return h("li", { class: "vorlage-zeile" }, h("div", { class: "vorlage-felder" }, titel, spalten), h("button", { type: "button", class: "symbolknopf", "aria-label": `Vorlage ${v.titel} löschen`, onclick: () => speichern((liste) => liste.filter((x) => x.id !== v.id)) }, symbol("loeschen")));
      })
    ),
    h("div", { class: "aktionen" }, textlink("Vorlage", () => speichern((liste) => [...liste, { id: crypto.randomUUID(), titel: "Neue Vorlage", spalten: ["Spalte 1"] }]), { symbolName: "hinzufuegen", pfeil: false }))
  );
}

/** Einstellungen → Noten → Leistungstypen (Nachtrag 09.12.): umbenennen, Bereich/Gewichtung, ausblenden, eigene Typen. */
function leistungstypenKarte(neuZeichnen) {
  const z = tresor.daten();
  const aendern = async (fn) => {
    await tresor.aendern((d) => void fn(d));
    neuZeichnen();
  };
  const zeile = (t) =>
    h(
      "li",
      { class: "lt-zeile" + (t.ausgeblendet ? " aus" : "") },
      eingabe("text", t.name, { "aria-label": "Name", class: "lt-name", onchange: (ev) => ev.target.value.trim() && aendern((d) => lt.typSetzen(d, t.id, { name: ev.target.value.trim() })) }),
      h("select", { "aria-label": "Bereich", class: "nr-auswahl-kompakt", onchange: (ev) => aendern((d) => lt.typSetzen(d, t.id, { bereich: ev.target.value })) }, Object.entries(lt.BEREICH_NAMEN).map(([w, text]) => h("option", { value: w, selected: (t.bereich in lt.BEREICH_NAMEN ? t.bereich : "somi") === w }, text))),
      eingabe("number", String(t.gewicht || 1), { "aria-label": "Gewichtung", class: "lt-gewicht", min: 0.5, max: 10, step: 0.5, inputmode: "decimal", onchange: (ev) => aendern((d) => lt.typSetzen(d, t.id, { gewicht: Number(ev.target.value) || 1 })) }),
      textlink(t.ausgeblendet ? "einblenden" : "ausblenden", () => aendern((d) => lt.typSetzen(d, t.id, { ausgeblendet: !t.ausgeblendet })), { pfeil: false, klasse: "textlink-leise" }),
      !t.fest && !lt.verwendet(z, t.id) ? textlink("löschen", () => aendern((d) => lt.typLoeschen(d, t.id)), { pfeil: false, klasse: "textlink-warnung" }) : null
    );
  const gruppe = (stufe, titel) =>
    h(
      "details",
      { class: "rs-kategorie" },
      h("summary", {}, titel),
      h("ul", { class: "lt-liste" }, lt.alleTypen(z).filter((t) => t.stufe === stufe).map(zeile)),
      h("div", { class: "aktionen" }, textlink("+ eigener Typ", () => aendern((d) => lt.typAnlegen(d, { name: "Neuer Typ", stufe, bereich: "somi", gewicht: 1 })), { pfeil: false, klasse: "textlink-leise" }))
    );
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Noten", "Leistungstypen", "h2"),
    schalter("Angaben unter dem Namen anzeigen", ((z.einstellungen.kursseite || {}).angabenUnterName ?? true), async (an) => {
      await tresor.aendern((d) => void (d.einstellungen.kursseite = { ...(d.einstellungen.kursseite || {}), angabenUnterName: an }));
      neuZeichnen();
    }, { hilfe: "z. B. „E · 8A“ bzw. „LK1 · Q1-2“ klein unter dem Namen in Notentabelle, Tracker, Korrekturliste und Listen." }),
    h("p", { class: "klein leise" }, "Beim Anlegen einer Leistung wählbar; setzen Bereich und Gewichtung vor. „Tests“ und „Sonstige Leistungen“ sind Bereiche der sonstigen Mitarbeit. Benutzte Typen lassen sich nur ausblenden."),
    gruppe("I", "Sek I"),
    gruppe("II", "Sek II")
  );
}

/** Anzeige von Namen und Noten unter den Punkten (Nachtrag 09.12.). */
function anzeigeKarte(neuZeichnen) {
  const e = { namensfolge: "vorname", sek2Note: true, aufgabenpunkte: true, ...((tresor.daten().einstellungen || {}).anzeige || {}) };
  const speichern = async (neu) => {
    await tresor.aendern((d) => void (d.einstellungen.anzeige = { ...e, ...neu }));
    neuZeichnen();
  };
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Anzeige", "Namen und Noten unter dem Punkt", "h2"),
    h("span", { class: "feld-name" }, "Namensreihenfolge"),
    chipAuswahl([["vorname", "Vorname Nachname"], ["nachname", "Nachname, Vorname"]], e.namensfolge, (w) => speichern({ namensfolge: w }), { klasse: "chips-klein", beschriftung: "Namensreihenfolge" }),
    schalter("Note unter Sek-II-Punkten anzeigen", e.sek2Note !== false, (an) => speichern({ sek2Note: an }), { hilfe: "z. B. 13, darunter klein grau 1−" }),
    schalter("Aufgabenpunkte unter der Note anzeigen", e.aufgabenpunkte !== false, (an) => speichern({ aufgabenpunkte: an }), { hilfe: "z. B. 2, darunter klein grau 73 P." })
  );
}

/** Einstellungen → Noten → Sek II: Welche Belegung schreibt Klausuren? (Standard: alle außer GKM) */
/** Fehlzeiten-Warnung (Nachtrag 16.12.): Grenzwerte in Prozent und an/aus. */
function fehlzeitenKarte(neuZeichnen) {
  const e = fz.einstellungen(tresor.daten());
  const speichern = async (neu) => {
    await tresor.aendern((d) => {
      d.einstellungen.noten = d.einstellungen.noten || {};
      d.einstellungen.noten.fehlzeiten = { ...e, ...(d.einstellungen.noten.fehlzeiten || {}), ...neu };
    });
    neuZeichnen();
  };
  const zahl = (schl, text) => {
    const el = h("input", { type: "number", min: "1", max: "100", step: "1", inputmode: "numeric", class: "rs-grenze", "aria-label": text, onchange: (ev) => { const w = Math.round(Number(ev.target.value)); if (w >= 1 && w <= 100) speichern({ [schl]: w }); } });
    el.value = String(e[schl]);
    return h("label", { class: "rs-grenze-zeile" }, h("span", {}, text), el, h("span", {}, " %"));
  };
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Noten", "Fehlzeiten-Warnung", "h2"),
    h("p", { class: "klein leise" }, "Fehlquote = „fehlt“ ÷ erfasste, nicht ausgefallene Stunden (ab 6 Stunden). Verspätungen zählen nicht. " + fz.UNTIS_HINWEIS),
    schalter("Fehlzeiten-Warnung anzeigen", e.an, (an) => speichern({ an })),
    e.an ? [zahl("hinweis", "Hinweis ab"), zahl("warnung", "Warnung ab")] : null
  );
}

function klausurenKarte(neuZeichnen) {
  const z = tresor.daten();
  const an = new Set(m.klausurBelegungen(z));
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Noten · Sek II", "Wer schreibt Klausuren?", "h2"),
    h("p", { class: "klein leise" }, "Je Belegung: schreibt Klausuren ja/nein. Das kann je nach Halbjahr anders sein. Wer keine Klausuren schreibt, hat 100 % sonstige Mitarbeit."),
    m.BELEGUNGEN.map((b) =>
      schalter(`${b} – ${m.BELEGUNG_NAMEN[b]}`, an.has(b), async (ja) => {
        await tresor.aendern((d) => {
          d.einstellungen.noten = d.einstellungen.noten || {};
          d.einstellungen.noten.klausuren = { ...m.KLAUSUR_STANDARD, ...(d.einstellungen.noten.klausuren || {}), [b]: ja };
        });
        neuZeichnen();
      })
    )
  );
}

function notenKarte(neuZeichnen) {
  const e = { halbe: "zugunsten", smileyPunkte: { ...STANDARD_SMILEY_PUNKTE }, ...(tresor.daten().einstellungen.noten || {}) };
  e.smileyPunkte = { ...STANDARD_SMILEY_PUNKTE, ...(e.smileyPunkte || {}) };
  const speichern = async (neu) => {
    await tresor.aendern((z) => void (z.einstellungen.noten = { ...e, ...neu }));
    neuZeichnen();
  };
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Noten", "Rundung und Punkte", "h2"),
    h("span", { class: "feld-name" }, "Genau x,50 (z. B. 2,50) in Sek I"),
    chipAuswahl([["zugunsten", "zugunsten (→ 2−, Zeugnis 2)"], ["rechnerisch", "rechnerisch (→ 3+, Zeugnis 3)"]], e.halbe, (w) => speichern({ halbe: w }), { klasse: "chips-klein" }),
    h("p", { class: "klein leise" }, "Sek II: Punkte werden kaufmännisch gerundet (x,5 nach oben)."),
    h("span", { class: "feld-name" }, "Sek II: Punkte je Smiley-Stufe (mündliche Mitarbeit)"),
    h(
      "div",
      { class: "smiley-punkte" },
      LEISTUNGEN.map(([k, text]) =>
        h(
          "label",
          { class: "feld" },
          h("span", { class: "feld-name" }, leistungZeichen(k, { klasse: "klein" }), ` ${text}`),
          eingabe("number", String(e.smileyPunkte[k]), {
            min: 0,
            max: 15,
            step: 0.5,
            inputmode: "decimal",
            "aria-label": `Punkte für Stufe ${text}`,
            onchange: (ev) => {
              const w = Math.max(0, Math.min(15, Number(ev.target.value)));
              if (!Number.isNaN(w)) speichern({ smileyPunkte: { ...e.smileyPunkte, [k]: w } });
            },
          })
        )
      )
    )
  );
}

/**
 * „Entwicklung und Ziele“ (Nachtrag 13.12.): alle Sätze „So hast du dich entwickelt“, die Sätze zu Kurzbeobachtungen,
 * Häufigkeits- und Quotenwörter und die Ziele. Prüfmerkmale sind feste Regeln (nur als Text gezeigt).
 * Leeres Feld = Startausstattung. Keine Textgenerierung.
 */
function entwicklungKatalogKarte() {
  const z = tresor.daten();
  const kat = en.katalog(z);
  const speichern = (bereich, schl, standard) => async (ev) => {
    const v = ev.target.value.trim();
    await tresor.aendern((d) => {
      const e = (d.einstellungen.entwicklung = d.einstellungen.entwicklung || {});
      e[bereich] = { ...(e[bereich] || {}) };
      if (!v || v === standard) delete e[bereich][schl];
      else e[bereich][schl] = v;
    });
    meldung("Gespeichert.");
  };
  const feld = (wert, onchange, zeilen = "2") => {
    const t = h("textarea", { rows: zeilen, maxlength: "300", onchange });
    t.value = wert || "";
    return t;
  };
  const gruppen = new Map();
  for (const [id, x] of Object.entries(kat.saetze)) {
    if (!gruppen.has(x.gruppe)) gruppen.set(x.gruppe, []);
    gruppen.get(x.gruppe).push([id, x]);
  }
  return h(
    "section",
    { class: "karte rs-karte" },
    ueberschrift("Notenbesprechung", "Entwicklung und Ziele", "h2"),
    h("p", { class: "klein leise" }, "Sätze für „So hast du dich entwickelt“ und die Ziele fürs nächste Quartal. Platzhalter in geschweiften Klammern ({test}, {note_jetzt}, {q_jetzt} …) setzt die App ein – sonst nichts."),
    [...gruppen].map(([titel, liste]) =>
      h(
        "details",
        { class: "rs-kategorie" },
        h("summary", {}, titel, h("span", { class: "leise" }, ` (${liste.length})`)),
        liste.map(([id, x]) => h("label", { class: "feld rs-eintrag" }, h("span", { class: "feld-name" }, x.name), feld(x.text, speichern("saetze", id, ek.SAETZE[id].text))))
      )
    ),
    h(
      "details",
      { class: "rs-kategorie" },
      h("summary", {}, "Kurzbeobachtung ist weniger geworden (↗)", h("span", { class: "leise" }, ` (${Object.keys(kat.bemerkungen).length})`)),
      Object.entries(kat.bemerkungen).map(([text, satz]) => h("label", { class: "feld rs-eintrag" }, h("span", { class: "feld-name" }, text), feld(satz, speichern("bemerkungen", text, ek.BEMERKUNG_BESSER[text]))))
    ),
    h(
      "details",
      { class: "rs-kategorie" },
      h("summary", {}, "Häufigkeits- und Quotenwörter"),
      [["0", "0×"], ["1", "1×"], ["2", "2×"], ["mehrmals", "3–4×"], ["haeufig", "ab 5×"]].map(([k, t]) => h("label", { class: "feld rs-eintrag" }, h("span", { class: "feld-name" }, t), feld(kat.haeufig[k], speichern("haeufig", k, ek.HAEUFIG[k]), "1"))),
      [["fastImmer", "ab 90 %"], ["meistens", "70–89 %"], ["oft", "50–69 %"], ["manchmal", "unter 50 %"]].map(([k, t]) => h("label", { class: "feld rs-eintrag" }, h("span", { class: "feld-name" }, t), feld(kat.quote[k], speichern("quote", k, ek.QUOTE[k]), "1")))
    ),
    h(
      "details",
      { class: "rs-kategorie" },
      h("summary", {}, "Ziele fürs nächste Quartal", h("span", { class: "leise" }, ` (${Object.keys(kat.ziele).length})`)),
      Object.entries(kat.ziele).map(([id, x]) =>
        h("div", { class: "rs-eintrag" }, h("p", { class: "rs-bemerkung" }, x.anlass), h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Ziel (Ich-Satz)"), feld(x.text, speichern("ziele", id, ek.ZIELE[id].text))), h("p", { class: "klein leise" }, `Prüfmerkmal (feste Regel): ${x.hinweis}`))
      )
    )
  );
}

/**
 * „Rückmeldesätze“ (Nachtrag 09.12.): zu jeder Bemerkung der Satz (klappt gut bzw. klappt noch nicht) und bei
 * Entwicklungsbereichen der Tipp; dazu die datenbasierten Sätze, ihre Grenzen und der neutrale Satz.
 * Gespeichert wird beim Verlassen eines Feldes. Keine Textgenerierung.
 */
function rueckmeldeSaetzeKarte() {
  const z = tresor.daten();
  const speichernEintrag = (id, feld) => async (ev) => {
    await tresor.aendern((d) => void bo.eintragSetzen(d, id, { [feld]: ev.target.value.trim() }));
    meldung("Gespeichert.");
  };
  const speichernEinst = (fn) => async (ev) => {
    await tresor.aendern((d) => {
      const alt = (d.einstellungen.rueckmeldung = d.einstellungen.rueckmeldung || {});
      fn(alt, ev.target.value);
    });
    meldung("Gespeichert.");
  };
  const textFeld = (wert, onchange, platzhalter = "") => {
    const t = h("textarea", { rows: "2", maxlength: "300", placeholder: platzhalter, onchange });
    t.value = wert || "";
    return t;
  };
  const eintragZeile = (e) => {
    const s0 = rm.saetzeVon(e);
    return h(
      "div",
      { class: `rs-eintrag bem-${e.art}` },
      h("p", { class: "rs-bemerkung" }, h("span", { class: `bo-zeichen bo-${e.art}` }, bo.ARTEN[e.art].zeichen), ` ${e.text}`, s0.pruefen ? h("span", { class: "rm-pruefen" }, " · Satz prüfen") : null),
      h("label", { class: "feld" }, h("span", { class: "feld-name" }, e.art === "staerke" ? "Das klappt schon gut" : "Das klappt noch nicht"), textFeld(e.rmSatz || "", speichernEintrag(e.id, "rmSatz"), s0.satz)),
      e.art === "entwicklung" ? h("label", { class: "feld" }, h("span", { class: "feld-name" }, "So kannst du dich verbessern"), textFeld(e.rmTipp || "", speichernEintrag(e.id, "rmTipp"))) : null
    );
  };
  const einst = rm.einstellungen(z);
  const grenze = (schl, text, schritt = "0.1") => {
    const el = h("input", { type: "number", step: schritt, min: "0", class: "rs-grenze", "aria-label": text, onchange: speichernEinst((alt, v) => (alt.grenzen = { ...(alt.grenzen || {}), [schl]: Number(String(v).replace(",", ".")) || rm.GRENZEN[schl] })) });
    el.value = String(einst.grenzen[schl]);
    return h("label", { class: "rs-grenze-zeile" }, h("span", {}, text), el);
  };
  return h(
    "section",
    { class: "karte rs-karte" },
    ueberschrift("Notenbesprechung", "Rückmeldesätze", "h2"),
    h("p", { class: "klein leise" }, "Feste Sätze für die Karte „Rückmeldung“ und den Feedbackbogen „Drei Bereiche“. Die App setzt nur diese Sätze ein – sie erfindet keine Texte."),
    bo.kategorien(z).filter((k) => k.id !== "allgemein").map((k) => {
      const eintraege = [...bo.eintraegeVon(z, k.id, "staerke"), ...bo.eintraegeVon(z, k.id, "entwicklung")].filter((e) => !bo.istFest(e.id));
      return eintraege.length ? h("details", { class: "rs-kategorie" }, h("summary", {}, k.name, h("span", { class: "leise" }, ` (${eintraege.length})`)), eintraege.map(eintragZeile)) : null;
    }),
    h(
      "details",
      { class: "rs-kategorie" },
      h("summary", {}, "Datenbasierte Sätze (Schnellbewertung, Listen)"),
      Object.entries(einst.daten).map(([id, d]) =>
        h(
          "div",
          { class: `rs-eintrag bem-${d.bereich === "gut" ? "staerke" : "entwicklung"}` },
          h("p", { class: "rs-bemerkung" }, d.name),
          h("label", { class: "feld" }, h("span", { class: "feld-name" }, d.bereich === "gut" ? "Das klappt schon gut" : "Das klappt noch nicht"), textFeld(d.satz, speichernEinst((alt, v) => (alt.daten = { ...(alt.daten || {}), [id]: { ...((alt.daten || {})[id] || {}), satz: v.trim() || rm.DATEN_SAETZE[id].satz } })))),
          d.bereich === "noch" ? h("label", { class: "feld" }, h("span", { class: "feld-name" }, "So kannst du dich verbessern"), textFeld(d.tipp, speichernEinst((alt, v) => (alt.daten = { ...(alt.daten || {}), [id]: { ...((alt.daten || {})[id] || {}), tipp: v.trim() } })))) : null
        )
      ),
      h(
        "div",
        { class: "rs-grenzen" },
        h("p", { class: "feld-name" }, "Grenzen"),
        grenze("minStunden", "mindestens bewertete Stunden", "1"),
        grenze("minEintraege", "mindestens Hausaufgaben-/EVA-Einträge", "1"),
        grenze("mitarbeitGut", "Mitarbeit gut bis Ø"),
        grenze("mitarbeitSchwach", "Mitarbeit ausbaufähig ab Ø (schlechter als)"),
        grenze("trend", "Veränderung in den letzten 4 Wochen ab"),
        grenze("quoteGut", "Quote gut ab (0,9 = 90 %)", "0.05"),
        grenze("quoteSchwach", "Quote zu niedrig unter (0,7 = 70 %)", "0.05"),
        grenze("material", "„Material fehlt“ ab", "1")
      ),
      h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Neutraler Satz (wenn „Das klappt schon gut“ sonst leer bliebe)"), textFeld(einst.neutral, speichernEinst((alt, v) => (alt.neutral = v.trim() || rm.NEUTRAL))))
    )
  );
}

function beobachtungenKarte(neuZeichnen) {
  const z = tresor.daten();
  const e = bo.einstellungen(z);
  const speichern = async (neu, nachher = true) => {
    await tresor.aendern((d) => void (d.einstellungen.beobachtungen = { ...bo.einstellungen(d), ...neu }));
    if (nachher) neuZeichnen();
  };
  const name = h("input", { type: "text", maxlength: "60", placeholder: "z. B. Frau Muster", "aria-label": "Mein Name für den PDF-Kopf" });
  name.value = e.lehrkraftName || "";
  name.addEventListener("change", () => speichern({ lehrkraftName: name.value.trim() }, false).then(() => meldung("Gespeichert")));
  const fest = Array.isArray(e.haeufig);
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Beobachtungen", "Bibliothek und Feedbackbogen", "h2"),
    h("div", { class: "aktionen" }, textlink("Bibliothek bearbeiten", () => (location.hash = "#/beobachtungen/bibliothek"))),
    h("span", { class: "feld-name" }, "Vorauswahl im Feedbackbogen: Kurzbeobachtungen, die mindestens so oft vorkamen"),
    chipAuswahl([[1, "1-mal"], [2, "2-mal"], [3, "3-mal"]], Number(e.schwelle) || 2, (w) => speichern({ schwelle: w }), { beschriftung: "Schwelle für die Vorauswahl", klasse: "chips-klein" }),
    h("label", { class: "feld" }, h("span", { class: "feld-name" }, "Mein Name für den PDF-Kopf"), name),
    h("span", { class: "feld-name" }, "Unterschriftszeilen im Feedbackbogen"),
    chipAuswahl([["aus", "Aus"], ["lehrkraft", "Lehrkraft"], ["beide", "Lehrkraft und Erziehungsberechtigte"]], e.unterschrift, (w) => speichern({ unterschrift: w }), { beschriftung: "Unterschriftszeilen", klasse: "chips-klein" }),
    h("span", { class: "feld-name" }, "„Häufig“-Leiste in der Schnellbewertung"),
    chipAuswahl([["auto", "Automatisch (meistgenutzte)"], ["fest", "Feste Auswahl"]], fest ? "fest" : "auto", (w) => (w === "auto" ? speichern({ haeufig: "auto" }) : haeufigWaehlen(neuZeichnen)), { beschriftung: "Häufig-Leiste", klasse: "chips-klein" }),
    fest
      ? h("div", {}, h("p", { class: "klein leise" }, `${bo.haeufig(z).length} von 8 gewählt.`), textlink("Auswahl ändern", () => haeufigWaehlen(neuZeichnen), { pfeil: false }))
      : null
  );
}

/** Feste „Häufig“-Auswahl: bis zu 8 Kurzbeobachtungen antippen. Gespeichert wird erst mit „Übernehmen“. */
function haeufigWaehlen(neuZeichnen) {
  const z = tresor.daten();
  const e = bo.einstellungen(z);
  const gewaehlt = new Set(Array.isArray(e.haeufig) ? e.haeufig : bo.haeufig(z).map((x) => x.id));
  const popup = oeffnePopup({ kicker: "Häufig-Leiste", titel: "Bis zu 8 auswählen", breit: true });
  const zaehler = h("p", { class: "klein leise" });
  const liste = h("div", {});
  function zeichne() {
    zaehler.textContent = `${gewaehlt.size} von 8 gewählt`;
    ersetze(
      liste,
      bo.kategorien(z).map((k) =>
        h(
          "div",
          {},
          h("p", { class: "bo-gruppe-titel" }, k.name),
          h(
            "div",
            { class: "chips bo-chips" },
            ["staerke", "entwicklung"].flatMap((art) => bo.eintraegeVon(z, k.id, art)).map((x) =>
              beobachtungsChip(x, {
                gedrueckt: gewaehlt.has(x.id),
                onclick: () => {
                  if (gewaehlt.has(x.id)) gewaehlt.delete(x.id);
                  else if (gewaehlt.size < 8) gewaehlt.add(x.id);
                  else meldung("Höchstens 8.");
                  zeichne();
                },
              })
            )
          )
        )
      )
    );
  }
  zeichne();
  anhaengen(popup.koerper, zaehler, liste);
  anhaengen(
    popup.fuss,
    knopfHaupt("Übernehmen", async () => {
      await tresor.aendern((d) => void (d.einstellungen.beobachtungen = { ...bo.einstellungen(d), haeufig: [...gewaehlt] }));
      popup.schliessen();
      neuZeichnen();
    }),
    textlink("Abbrechen", () => (popup.schliessen(), neuZeichnen()), { pfeil: false, klasse: "textlink-leise" })
  );
}

function schuljahrKarte() {
  const sj = aktivesSchuljahr(tresor.daten());
  return h(
    "section",
    { class: "karte" },
    ueberschrift("Schuljahr", sj ? sj.name : "Noch keines", "h2"),
    h("p", { class: "klein leise" }, "Zeitraum, Ferien, freie Tage, Stundenraster und das Archiv früherer Schuljahre."),
    h("div", { class: "aktionen" }, textlink("Schuljahr verwalten", () => (location.hash = "#/schuljahr")))
  );
}

const zeile = (name, wert) => h("li", {}, h("span", {}, name), h("span", { class: "wert" }, wert));

export async function zeigeEinstellungen(ziel, { neuZeichnen, param }) {
  // Einzelne Einstellungsbereiche aus der Seitenleiste
  if (param === "beobachtungen") {
    anhaengen(ziel, ueberschrift("Einstellungen", "Beobachtungen"), h("div", { class: "raster" }, beobachtungenKarte(neuZeichnen)), rueckmeldeSaetzeKarte(), entwicklungKatalogKarte());
    return;
  }
  if (param === "teacherworkspace") return zeigeTwEinstellungen(ziel, { neuZeichnen });
  if (param === "schnellbewertung") {
    anhaengen(ziel, ueberschrift("Einstellungen", "Schnellbewertung"), h("div", { class: "raster" }, erinnerungKarte(neuZeichnen), tpuKarte(neuZeichnen)));
    return;
  }
  anhaengen(ziel, ueberschrift("Einstellungen", "Sicherheit und Sicherung"));

  const [hatPasskey, kannPasskey, punkte, zuletzt, dauerhaft] = await Promise.all([
    tresor.hatPasskey(),
    passkeyMoeglich(),
    tresor.sicherungspunkte(),
    tresor.letzteWochensicherung(),
    istSpeicherDauerhaft(),
  ]);
  if (!ziel.isConnected || !tresor.istEntsperrt()) return;
  const minuten = tresor.daten().einstellungen.autoSperreMinuten;

  // ---------- Sicherheit ----------
  const sicherheit = h(
    "section",
    { class: "karte" },
    ueberschrift("Sicherheit", "Zugang", "h2"),
    h(
      "ul",
      { class: "liste" },
      h("li", {}, h("span", {}, "Code"), textlink("Code ändern", () => codeAendern())),
      h(
        "li",
        {},
        h("span", {}, "Touch ID / Face ID", h("br"), h("span", { class: "klein leise" }, hatPasskey ? "eingerichtet" : kannPasskey ? "nicht eingerichtet" : "auf diesem Gerät nicht verfügbar")),
        kannPasskey || hatPasskey
          ? h(
              "span",
              { class: "aktionen" },
              kannPasskey ? textlink(hatPasskey ? "Neu einrichten" : "Einrichten", () => passkeyEinrichten(hatPasskey)) : null,
              hatPasskey ? textlink("Entfernen", passkeyEntfernen, { pfeil: false, klasse: "textlink-warnung" }) : null
            )
          : null
      )
    ),
    h("p", { class: "klein leise" }, "Automatisch sperren nach"),
    h(
      "div",
      { class: "chips", role: "group", "aria-label": "Automatisch sperren nach" },
      AUTO_SPERRE_STUFEN.map((m) =>
        h(
          "button",
          {
            type: "button",
            class: "chip",
            "aria-pressed": String(m === minuten),
            onclick: async () => {
              if (await tresor.aendern((z) => void (z.einstellungen.autoSperreMinuten = m))) neuZeichnen();
            },
          },
          `${m} Min.`
        )
      )
    ),
    h("div", { class: "aktionen" }, knopfHaupt("Jetzt sperren", () => tresor.sperren(), { symbolName: "schloss" }))
  );

  // ---------- Datenschutz in Listen ----------
  const datenschutz = h(
    "section",
    { class: "karte" },
    ueberschrift("Datenschutz", "Vor der Klasse und Sitzplan", "h2"),
    h("p", { class: "klein leise" }, "Sensible Angaben (Förderbedarf, Schulbegleitung, DaZ) und Kontakte erscheinen nie in Listen, Kursseiten oder später im Sitzplan. Auf der Schülerseite sind sie zugeklappt."),
    schalter("Hinweis-Punkt in Listen", tresor.daten().einstellungen.hinweisPunkt, async (an) => {
      await tresor.aendern((z) => void (z.einstellungen.hinweisPunkt = an));
    }, { hilfe: "Zeigt einen kleinen neutralen Punkt neben Namen mit sensiblen Angaben – ohne zu verraten, welche." }),
    schalter("Noten und Farben in Korrektur- und Noten-Tracker ausblenden (Auge)", !!((tresor.daten().einstellungen.journal || {}).auge), async (an) => {
      await tresor.aendern((z) => void (z.einstellungen.journal = { offen: {}, ...(z.einstellungen.journal || {}), auge: an }));
    }, { hilfe: "Dasselbe wie das Auge oben rechts im Tracker – z. B. vor dem Zeigen am Beamer einschalten." }),
    h("p", { class: "klein leise" }, "Blickrichtung im Sitzplan (Voreinstellung für alle Sitzplanansichten)"),
    chipAuswahl(
      [
        ["vorne", "Von vorne (Tafel unten)"],
        ["hinten", "Von hinten (Tafel oben)"],
      ],
      tresor.daten().einstellungen.blickrichtung || "vorne",
      async (w) => {
        await tresor.aendern((z) => void (z.einstellungen.blickrichtung = w));
        setzeSitzungsRichtungZurueck();
      },
      { beschriftung: "Blickrichtung im Sitzplan", klasse: "chips-klein" }
    )
  );

  // ---------- Sicherung ----------
  const sicherung = h(
    "section",
    { class: "karte" },
    ueberschrift("Sicherung", "Sichern und übertragen", "h2"),
    h("p", {}, wochensicherungText(zuletzt)),
    sicherungsKnopf({ text: "Jetzt sichern", nachErfolg: () => (sterneAktualisieren(), setTimeout(neuZeichnen, 2500)) }),
    h("p", { class: "klein leise" }, SPEICHER_TIPP),
    geraetNameFeld(),
    h(
      "div",
      { class: "aktionen" },
      textlink("Auf anderes Gerät übertragen", () => sicherungsFenster(), { symbolName: "teilen", pfeil: false }),
      textlink("Sicherung einlesen", () =>
        wiederherstellenPopup({
          nachErfolg: () => {
            meldung("Die Sicherung wurde eingelesen.");
            sterneAktualisieren();
            neuZeichnen();
          },
        })
      )
    )
  );

  // ---------- Sicherungspunkte ----------
  const sicherungspunkte = h(
    "section",
    { class: "karte" },
    ueberschrift("Sicherung", "Sicherungspunkte", "h2"),
    hinweis("Sicherungspunkte schützen vor versehentlichen Änderungen. Sie liegen auf diesem Gerät und ersetzen nicht die Sicherung."),
    punkte.length
      ? h(
          "ul",
          { class: "liste" },
          punkte.map((p) => {
            const d = new Date(p.zeit);
            return h(
              "li",
              {},
              h("span", {}, `${datumMitTag(d)}, ${uhrzeit(d)} Uhr`, h("br"), h("span", { class: "klein leise" }, p.grund)),
              textlink("Wiederherstellen", () => punktWiederherstellen(p))
            );
          })
        )
      : h("p", { class: "liste-leer" }, "Noch keine Sicherungspunkte.")
  );

  // ---------- Speicher und App ----------
  const speicher = h(
    "section",
    { class: "karte" },
    ueberschrift("Gerät", "Speicher", "h2"),
    h(
      "ul",
      { class: "liste" },
      h(
        "li",
        {},
        h("span", {}, "Daten dauerhaft gespeichert"),
        dauerhaft
          ? h("span", { class: "wert" }, "ja")
          : textlink("nein – anfordern", async () => {
              const ok = await dauerhaftenSpeicherAnfordern();
              meldung(ok ? "Der Speicher ist jetzt dauerhaft." : "Der Browser hat das abgelehnt. Auf dem iPad hilft: App vom Home-Bildschirm starten.");
              neuZeichnen();
            })
      ),
      istIpadOderIphone() ? zeile("Läuft vom Home-Bildschirm", laeuftVomHomeBildschirm() ? "ja" : "nein") : null,
      zeile("App-Version", tresor.appVersion()),
      zeile("Datenformat", `Version ${FORMAT_VERSION}`)
    ),
    istIpadOderIphone()
      ? laeuftVomHomeBildschirm()
        ? null
        : hinweis("Lege die App auf den Home-Bildschirm (Teilen → „Zum Home-Bildschirm“). Nur so bleiben deine Daten dauerhaft gespeichert.", { art: "hinweis-butter" })
      : h("p", { class: "klein leise" }, "Hinweis: Auf dem Mac läuft die App in Safari. Die Daten hier sind getrennt von denen auf dem iPad gespeichert.")
  );

  // ---------- Über Grade Garden (Teil A): Logo und Anleitung zum Icon-Wechsel ohne Datenverlust ----------
  const ueber = h(
    "section",
    { class: "karte ueber-karte" },
    ueberschrift("Über", "Grade Garden", "h2"),
    logoBild("grade-garden-logo", { klasse: "ueber-logo", alt: "Grade Garden" }),
    h("p", { class: "klein" }, "Neues Icon und neuer Name auf dem Home-Bildschirm erscheinen meist erst, wenn du die App entfernst und neu hinzufügst. Beim Entfernen löscht das iPad aber die Daten der App. Deshalb genau in dieser Reihenfolge:"),
    h(
      "ol",
      { class: "ueber-schritte" },
      h("li", {}, "Hier oben „Auf anderes Gerät übertragen“ tippen und die Sicherung per AirDrop auf deinen Mac schicken."),
      h("li", {}, "Auf dem Mac nachsehen: Die Datei „grade-garden_…json“ ist im Ordner „Downloads“ angekommen."),
      h("li", {}, "Erst dann auf dem iPad das App-Symbol lange drücken → „App entfernen“."),
      h("li", {}, "In Safari linafliedner.github.io/noten-app öffnen → Teilen → „Zum Home-Bildschirm“."),
      h("li", {}, "Die neue App öffnen → „Sicherung einlesen“ → die Datei per AirDrop zurückschicken und auswählen → mit dem Code dieser Sicherung öffnen.")
    ),
    h("p", { class: "klein leise" }, "Die App löscht dabei selbst nie etwas. Adresse und Speicher bleiben gleich – nur Name und Bild sind neu."),
    h("p", { class: "klein" }, h("strong", {}, "Mac-Dock: "), "In Safari „Ablage → Zum Dock hinzufügen“ – der Name lautet schon „Grade Garden“. Die Dock-App hat einen eigenen Speicher und ist zuerst leer: Dort „Sicherung einlesen“ wählen und die übertragene Datei öffnen. Eine schon vorhandene Dock-App erst entfernen, nachdem du gesichert hast – auch auf dem Mac kann das Entfernen ihre Daten löschen.")
  );

  anhaengen(ziel, h("div", { class: "raster" }, sicherheit, sicherung), h("div", { class: "raster" }, sicherungspunkte, speicher), h("div", { class: "raster" }, datenschutz, notenKarte(neuZeichnen)), h("div", { class: "raster" }, leistungstypenKarte(neuZeichnen), klausurenKarte(neuZeichnen)), h("div", { class: "raster" }, anzeigeKarte(neuZeichnen), fehlzeitenKarte(neuZeichnen)), h("div", { class: "raster" }, vorlagenKarte(neuZeichnen), wordKarte(neuZeichnen)), h("div", { class: "raster" }, ueber));

  // ---------- Abläufe in Pop-ups ----------
  function codeAendern() {
    const popup = oeffnePopup({ kicker: "Sicherheit", titel: "Code ändern" });
    let neuerCode = null;

    function bestaetigen() {
      const status = h("p", { class: "code-status zentriert" });
      const feld = codefeld({
        async onFertig(code) {
          if (await tresor.codeBestaetigen(code)) neuEingeben();
          else feld.fehler("Der Code stimmt nicht.");
        },
      });
      ersetze(popup.koerper,
        h("p", {}, "Bestätige zuerst mit deinem aktuellen Code."),
        hatPasskey
          ? knopfHaupt(
              "Mit Touch ID / Face ID bestätigen",
              async () => {
                try {
                  await tresor.passkeyBestaetigen();
                  neuEingeben();
                } catch (fehler) {
                  status.textContent = passkeyFehlertext(fehler);
                  status.classList.add("fehler");
                }
              },
              { symbolName: "finger", breit: true }
            )
          : null,
        hatPasskey ? status : null,
        feld.element
      );
    }

    function neuEingeben(fehlermeldung = "") {
      const feld = codefeld({
        okText: "Weiter",
        onFertig(code) {
          neuerCode = code;
          wiederholen();
        },
      });
      popup.koerper.replaceChildren(h("p", {}, "Gib deinen neuen Code ein (mindestens 6 Ziffern)."), feld.element);
      if (fehlermeldung) feld.fehler(fehlermeldung);
    }

    function wiederholen() {
      const feld = codefeld({
        okText: "Speichern",
        async onFertig(code) {
          if (code !== neuerCode) return neuEingeben("Die beiden Codes stimmen nicht überein. Bitte noch einmal.");
          try {
            await tresor.codeAendern(code);
            neuerCode = null;
            fertig();
          } catch (fehler) {
            protokolliere("Code ändern", fehler);
            feld.fehler("Das hat nicht geklappt. Dein alter Code gilt weiterhin.");
          }
        },
      });
      popup.koerper.replaceChildren(h("p", {}, "Gib den neuen Code noch einmal ein."), feld.element);
    }

    function fertig() {
      popup.koerper.replaceChildren(
        h("p", {}, "Dein Code wurde geändert. Alle Daten sind erhalten."),
        hinweis("Bitte notiere den neuen Code an einem sicheren Ort. Ältere Sicherungsdateien öffnen sich weiterhin mit dem Code, der beim Erstellen galt.", {
          art: "hinweis-warm",
        })
      );
      anhaengen(popup.fuss, knopfHaupt("Fertig", () => popup.schliessen()));
    }

    bestaetigen();
  }

  function passkeyEinrichten(neu) {
    const popup = oeffnePopup({ kicker: "Sicherheit", titel: neu ? "Neu einrichten" : "Touch ID / Face ID" });
    const status = h("p", { class: "code-status zentriert" });
    const knopf = knopfHaupt(
      "Jetzt einrichten",
      async () => {
        knopf.disabled = true;
        status.classList.remove("fehler");
        status.textContent = "";
        try {
          await tresor.passkeyEinrichten();
          popup.schliessen();
          meldung("Touch ID / Face ID ist eingerichtet.");
          neuZeichnen();
        } catch (fehler) {
          protokolliere("Passkey einrichten", fehler);
          status.textContent = passkeyFehlertext(fehler);
          status.classList.add("fehler");
          knopf.disabled = false;
        }
      },
      { symbolName: "finger", breit: true }
    );
    anhaengen(popup.koerper, 
      h(
        "p",
        {},
        neu
          ? "Der bisherige Fingerabdruck-Zugang wird ersetzt. Deine Daten bleiben vollständig erhalten."
          : "Entsperre die App künftig mit deinem Fingerabdruck oder deinem Gesicht. Dein Code funktioniert weiterhin."
      ),
      knopf,
      status
    );
  }

  function passkeyEntfernen() {
    const popup = oeffnePopup({ kicker: "Sicherheit", titel: "Entfernen?" });
    anhaengen(popup.koerper, 
      h("p", {}, "Die App lässt sich danach nur noch mit deinem Code entsperren. Deine Daten bleiben erhalten."),
      h("p", { class: "klein leise" }, "Den gespeicherten Passkey „Noten-App“ kannst du zusätzlich in den Einstellungen des iPads unter „Passwörter“ löschen.")
    );
    anhaengen(popup.fuss, 
      knopfHaupt("Entfernen", async () => {
        await tresor.passkeyEntfernen();
        popup.schliessen();
        meldung("Touch ID / Face ID wurde entfernt.");
        neuZeichnen();
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  function punktWiederherstellen(punkt) {
    const d = new Date(punkt.zeit);
    const popup = oeffnePopup({ kicker: "Sicherungspunkt", titel: "Wiederherstellen?" });
    const status = h("p", { class: "klein fehlertext", role: "status" });
    anhaengen(popup.koerper, 
      h("ul", { class: "liste" }, zeile("Sicherungspunkt", `${datumMitTag(d)}, ${uhrzeit(d)} Uhr`), zeile("Anlass", punkt.grund), zeile("App-Version", punkt.appVersion || "unbekannt")),
      hinweis("Die aktuellen Daten werden durch diesen Sicherungspunkt ersetzt. Vorher wird automatisch ein Sicherungspunkt angelegt.", { art: "hinweis-warm" }),
      status
    );
    const knopf = knopfHaupt("Wiederherstellen", async () => {
      knopf.disabled = true;
      try {
        await tresor.sicherungspunktWiederherstellen(punkt.id);
        popup.schliessen();
        meldung("Der Sicherungspunkt wurde wiederhergestellt.");
        neuZeichnen();
      } catch (fehler) {
        protokolliere("Sicherungspunkt wiederherstellen", fehler);
        status.textContent = "Das hat nicht geklappt. Deine aktuellen Daten sind unverändert.";
        knopf.disabled = false;
      }
    }, { symbolName: "wiederherstellen" });
    anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }
}
