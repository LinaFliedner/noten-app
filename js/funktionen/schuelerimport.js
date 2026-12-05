// Schülerinnen und Schüler anlegen: einzeln, als eingefügte Liste oder aus einer CSV-Datei.
// Immer mit Vorschau. Gespeichert wird erst bei „Übernehmen“.
import { h, ersetze, knopfHaupt, textlink, hinweis, feld, eingabe, chipAuswahl, verzoegert, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { namenslisteErkennen, csvDateiLesen, datumErkennen } from "../speicher/namensliste.js";

const MAX_DATEI = 2 * 1024 * 1024;
const WEGE = [
  ["einzeln", "Einzeln"],
  ["liste", "Liste einfügen"],
  ["datei", "Datei (CSV)"],
];

/**
 * modus: "einzeln" | "liste" | "datei"
 * kursId: Kurs, dem die neuen Personen direkt zugeordnet werden (vorausgewählt)
 */
export function schuelerAnlegenPopup({ modus = "einzeln", kursId = null, danach = () => {} } = {}) {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  const kurse = sj ? m.kurseSortiert(m.kurseImJahr(z, sj.id)) : [];
  const popup = oeffnePopup({ kicker: "Schüler", titel: "Hinzufügen", breit: true });
  const optionen = { kurs: kursId || "", klasse: "" };

  const wegeChips = chipAuswahl(WEGE, modus, (w) => zeigeWeg(w), { beschriftung: "Art des Anlegens" });
  const inhalt = h("div", { class: "popup-koerper" });
  anhaengen(popup.koerper, wegeChips, inhalt);

  function optionenFelder({ mitKlasse = true } = {}) {
    const kursWahl = h(
      "select",
      { onchange: (e) => (optionen.kurs = e.target.value) },
      h("option", { value: "" }, "keinem Kurs"),
      kurse.map((k) => h("option", { value: k.id, selected: k.id === optionen.kurs }, k.name))
    );
    const klasse = eingabe("text", optionen.klasse, { autocomplete: "off", placeholder: "z. B. 8A", oninput: (e) => (optionen.klasse = e.target.value) });
    return h(
      "div",
      { class: "formular-zeile" },
      mitKlasse ? feld(sj ? `Klasse für alle (${sj.name})` : "Klasse für alle", klasse, "Gilt, wenn in der Zeile keine Klasse steht.") : null,
      kurse.length ? feld("Direkt zuordnen zu", kursWahl) : null
    );
  }

  function zeigeWeg(w) {
    if (w === "einzeln") return einzeln();
    if (w === "liste") return liste();
    return datei();
  }

  // ---------- 1. Einzeln ----------
  function einzeln() {
    const vorname = eingabe("text", "", { autocomplete: "off", autocapitalize: "words" });
    const nachname = eingabe("text", "", { autocomplete: "off", autocapitalize: "words" });
    const klasse = eingabe("text", "", { autocomplete: "off", placeholder: "z. B. 8A" });
    const doppelt = h("div", {});
    const status = h("p", { class: "klein fehlertext", role: "status" });
    let wahl = "vorhanden";
    let vorhanden = null;

    const pruefen = verzoegert(() => {
      vorhanden = vorname.value.trim() && nachname.value.trim() ? m.findeDoppelte(tresor.daten(), { vorname: vorname.value, nachname: nachname.value }) : null;
      wahl = "vorhanden";
      ersetze(doppelt, vorhanden ? doppeltHinweis(vorhanden, wahl, (v) => (wahl = v)) : null);
    }, 300);
    vorname.addEventListener("input", pruefen);
    nachname.addEventListener("input", pruefen);

    ersetze(
      inhalt,
      h(
        "div",
        { class: "formular" },
        h("div", { class: "formular-zeile" }, feld("Vorname", vorname), feld("Nachname", nachname)),
        h("div", { class: "formular-zeile" }, feld(sj ? `Klasse (${sj.name})` : "Klasse", klasse), kurse.length ? optionenFelder({ mitKlasse: false }) : null)
      ),
      doppelt,
      h("p", { class: "klein leise" }, "Weitere Angaben (Geburtsdatum, Kontakte …) trägst du danach auf der Schülerseite ein."),
      status
    );
    ersetze(popup.fuss, 
      knopfHaupt("Übernehmen", async () => {
        pruefen.sofort();
        const zeile = { an: true, vorname: vorname.value.trim(), nachname: nachname.value.trim(), klasse: klasse.value.trim(), geburtsdatum: "", doppelt: vorhanden, wahl };
        if (!zeile.nachname || !zeile.vorname) return (status.textContent = "Bitte Vor- und Nachnamen eingeben.");
        const anzahl = await uebernehmen([zeile], status);
        if (anzahl === null) return;
        meldung(zeile.doppelt && wahl === "vorhanden" ? `${zeile.vorname} ${zeile.nachname} war schon vorhanden.` : `${zeile.vorname} ${zeile.nachname} angelegt.`);
        // Für die nächste Person leeren
        vorname.value = nachname.value = "";
        doppelt.replaceChildren();
        vorname.focus();
        danach();
      }),
      textlink("Fertig", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
    vorname.focus({ preventScroll: true });
  }

  // ---------- 2. Liste einfügen ----------
  function liste(text = "") {
    const feldText = h("textarea", { rows: "8", class: "liste-eingabe", placeholder: "Namen hier einfügen – eine Person pro Zeile.\nZum Beispiel:\nMustermann, Erika\noder: Erika Mustermann\noder Tabellenzeilen: Nachname · Vorname · Klasse · Geburtsdatum" });
    feldText.value = text;
    const status = h("p", { class: "klein fehlertext", role: "status" });
    ersetze(
      inhalt,
      h("p", {}, "Kopiere die Namen aus einer Tabelle oder E-Mail und füge sie hier ein."),
      feldText,
      status
    );
    ersetze(popup.fuss, 
      knopfHaupt("Vorschau anzeigen", () => {
        const { zeilen, format } = namenslisteErkennen(feldText.value);
        if (!zeilen.length) return (status.textContent = "Es wurden keine Namen erkannt.");
        vorschau(zeilen, format, () => liste(feldText.value));
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
    feldText.focus({ preventScroll: true });
  }

  // ---------- 3. Datei ----------
  function datei(fehlermeldung = "") {
    const eingabeDatei = h("input", { type: "file", accept: ".csv,.txt,text/csv,text/plain" });
    const ablage = h(
      "label",
      { class: "ablage" },
      symbol("datei"),
      h("strong", {}, "CSV-Datei auswählen"),
      h("span", { class: "klein leise" }, "Tippen zum Auswählen – auf dem Mac auch hierher ziehen."),
      eingabeDatei
    );
    const lesen = async (f) => {
      try {
        if (f.size > MAX_DATEI) return datei("Diese Datei ist zu groß für eine Namensliste.");
        const { zeilen, format } = namenslisteErkennen(await csvDateiLesen(f));
        if (!zeilen.length) return datei("In dieser Datei wurden keine Namen erkannt.");
        vorschau(zeilen, format, () => datei());
      } catch (fehler) {
        protokolliere("CSV lesen", fehler);
        datei("Die Datei konnte nicht gelesen werden.");
      }
    };
    eingabeDatei.addEventListener("change", () => eingabeDatei.files[0] && lesen(eingabeDatei.files[0]));
    ablage.addEventListener("dragover", (e) => {
      e.preventDefault();
      ablage.classList.add("ueber");
    });
    ablage.addEventListener("dragleave", () => ablage.classList.remove("ueber"));
    ablage.addEventListener("drop", (e) => {
      e.preventDefault();
      ablage.classList.remove("ueber");
      if (e.dataTransfer.files[0]) lesen(e.dataTransfer.files[0]);
    });
    ersetze(
      inhalt,
      h("p", {}, "Eine CSV-Datei mit Spalten wie Nachname · Vorname · Klasse · Geburtsdatum (z. B. aus Excel oder Numbers als CSV exportiert)."),
      ablage,
      fehlermeldung ? hinweis(fehlermeldung, { art: "hinweis-warm" }) : null
    );
    ersetze(popup.fuss, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  // ---------- Vorschau ----------
  function vorschau(erkannt, format, zurueck) {
    const zd = tresor.daten();
    const gesehen = new Set();
    const zeilen = erkannt.map((e) => {
      const schluessel = `${e.vorname.toLowerCase()}|${e.nachname.toLowerCase()}`;
      const inListeDoppelt = gesehen.has(schluessel);
      gesehen.add(schluessel);
      return { ...e, an: !inListeDoppelt, inListeDoppelt, doppelt: m.findeDoppelte(zd, e), wahl: "vorhanden" };
    });
    const tabelle = h("tbody", {});
    const status = h("p", { class: "klein fehlertext", role: "status" });
    const knopf = knopfHaupt("", () => los());

    function zaehle() {
      const n = zeilen.filter((r) => r.an).length;
      knopf.textContent = n === 1 ? "1 Person übernehmen" : `${n} Personen übernehmen`;
      knopf.disabled = n === 0;
    }

    function zeileZeichnen(r, tr) {
      const vorname = eingabe("text", r.vorname, { "aria-label": "Vorname", onchange: (e) => ((r.vorname = e.target.value.trim()), neuPruefen()) });
      const nachname = eingabe("text", r.nachname, { "aria-label": "Nachname", onchange: (e) => ((r.nachname = e.target.value.trim()), neuPruefen()) });
      const klasse = eingabe("text", r.klasse, { "aria-label": "Klasse", placeholder: optionen.klasse || "", onchange: (e) => (r.klasse = e.target.value.trim()) });
      const geb = eingabe("text", r.geburtsdatum ? m.datumDeutsch(r.geburtsdatum) : "", {
        "aria-label": "Geburtsdatum",
        placeholder: "TT.MM.JJJJ",
        onchange: (e) => {
          r.geburtsdatum = datumErkennen(e.target.value);
          e.target.classList.toggle("ungueltig", !!e.target.value && !r.geburtsdatum);
          neuPruefen();
        },
      });
      const an = h("input", { type: "checkbox", checked: r.an, "aria-label": "übernehmen", onchange: (e) => ((r.an = e.target.checked), tr.classList.toggle("abgewaehlt", !r.an), zaehle()) });
      function neuPruefen() {
        r.doppelt = r.vorname || r.nachname ? m.findeDoppelte(tresor.daten(), r) : null;
        zeileZeichnen(r, tr);
      }
      tr.className = r.an ? "" : "abgewaehlt";
      ersetze(
        tr,
        h("td", { class: "spalte-haken" }, h("label", { class: "haken-zeile" }, an, h("span", { class: "haken-kasten" }, symbol("haken")))),
        h("td", {}, vorname),
        h(
          "td",
          { class: "spalte-tauschen" },
          h("button", {
            type: "button",
            class: "symbolknopf",
            "aria-label": "Vor- und Nachnamen tauschen",
            title: "Vor- und Nachnamen tauschen",
            onclick: () => {
              [r.vorname, r.nachname] = [r.nachname, r.vorname];
              neuPruefen();
            },
          }, symbol("tauschen"))
        ),
        h("td", {}, nachname),
        h("td", { class: "spalte-klasse" }, klasse),
        h("td", { class: "spalte-datum" }, geb),
        h(
          "td",
          { class: "spalte-status" },
          r.doppelt
            ? h(
                "select",
                { class: "doppelt-wahl", "aria-label": "Schon vorhanden", onchange: (e) => (r.wahl = e.target.value) },
                h("option", { value: "vorhanden", selected: r.wahl === "vorhanden" }, "Schon vorhanden – vorhandene verwenden"),
                h("option", { value: "neu", selected: r.wahl === "neu" }, "Trotzdem neu anlegen")
              )
            : r.inListeDoppelt
              ? h("span", { class: "klein leise" }, "doppelt in der Liste")
              : h("span", { class: "klein leise" }, "neu")
        )
      );
    }

    for (const r of zeilen) {
      const tr = h("tr", {});
      zeileZeichnen(r, tr);
      anhaengen(tabelle, tr);
    }
    zaehle();
    const doppelteAnzahl = zeilen.filter((r) => r.doppelt).length;

    ersetze(
      inhalt,
      h("p", {}, `Erkannt: ${zeilen.length} ${zeilen.length === 1 ? "Person" : "Personen"} (Format: ${format}). Prüfe die Namen – du kannst sie hier korrigieren, tauschen oder abwählen.`),
      doppelteAnzahl ? hinweis(`${doppelteAnzahl === 1 ? "Eine Person ist" : `${doppelteAnzahl} Personen sind`} schon vorhanden. Standard: Die vorhandene Person wird verwendet.`, { art: "hinweis-butter" }) : null,
      optionenFelder(),
      h(
        "div",
        { class: "tabelle-rahmen" },
        h(
          "table",
          { class: "vorschau-tabelle" },
          h("thead", {}, h("tr", {}, h("th", {}, ""), h("th", {}, "Vorname"), h("th", {}, ""), h("th", {}, "Nachname"), h("th", {}, "Klasse"), h("th", {}, "Geburtsdatum"), h("th", {}, ""))),
          tabelle
        )
      ),
      h("p", { class: "klein leise" }, "Noch ist nichts gespeichert."),
      status
    );
    ersetze(popup.fuss, knopf, textlink("Zurück", zurueck, { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }));

    async function los() {
      for (const r of zeilen.filter((x) => x.an)) if (!r.nachname) return (status.textContent = "Bei mindestens einer Zeile fehlt der Nachname.");
      knopf.disabled = true;
      const anzahl = await uebernehmen(zeilen.filter((r) => r.an), status);
      if (anzahl === null) {
        knopf.disabled = false;
        return;
      }
      popup.schliessen();
      meldung((anzahl.neu === 1 ? "1 Person angelegt." : `${anzahl.neu} Personen angelegt.`) + (anzahl.vorhanden ? ` ${anzahl.vorhanden} vorhandene verwendet.` : ""));
      danach();
    }
  }

  /** Speichert alle Zeilen in EINER Änderung. Gibt { neu, vorhanden } zurück oder null bei Fehler. */
  async function uebernehmen(zeilen, status) {
    const heute = m.isoDatum(jetzt());
    const ergebnis = { neu: 0, vorhanden: 0 };
    try {
      await tresor.aendern((d) => {
        const sjId = d.aktivesSchuljahr;
        for (const r of zeilen) {
          const klasse = (r.klasse || optionen.klasse || "").trim();
          let pid;
          if (r.doppelt && r.wahl === "vorhanden" && d.personen.some((p) => p.id === r.doppelt.id)) {
            pid = r.doppelt.id;
            const p = d.personen.find((x) => x.id === pid);
            if (klasse && sjId) m.setzeKlasse(d, pid, sjId, klasse);
            if (r.geburtsdatum && !p.geburtsdatum) p.geburtsdatum = r.geburtsdatum;
            ergebnis.vorhanden += 1;
          } else {
            const p = m.neuePerson({ vorname: r.vorname, nachname: r.nachname, klasse, geburtsdatum: r.geburtsdatum, sjId });
            d.personen.push(p);
            pid = p.id;
            ergebnis.neu += 1;
          }
          if (optionen.kurs) m.inKursAufnehmen(d, optionen.kurs, pid, heute);
        }
      });
      return ergebnis;
    } catch (fehler) {
      protokolliere("Schüler übernehmen", fehler);
      status.textContent = "Das hat nicht geklappt. Es wurde nichts gespeichert.";
      return null;
    }
  }

  zeigeWeg(modus);
}

function doppeltHinweis(person, wahl, beiWahl) {
  const z = tresor.daten();
  const sj = m.aktivesSchuljahr(z);
  const klasse = sj ? m.klasseVon(person, sj.id) : "";
  return h(
    "div",
    { class: "hinweis hinweis-butter doppelt-hinweis" },
    symbol("info"),
    h(
      "div",
      { class: "formular" },
      h("span", {}, `Schon vorhanden: ${m.anzeigeName(person)}${klasse ? ` (${klasse})` : ""}${person.geburtsdatum ? `, geb. ${m.datumDeutsch(person.geburtsdatum)}` : ""}`),
      chipAuswahl(
        [
          ["vorhanden", "Vorhandene Person verwenden"],
          ["neu", "Trotzdem neu anlegen"],
        ],
        wahl,
        beiWahl,
        { klasse: "chips-klein" }
      )
    )
  );
}
