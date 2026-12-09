// Kurse: Übersicht (#/kurse), Kursseite (#/kurse/<id>), Kurs anlegen und bearbeiten.
import { sitzplanExportieren } from "../funktionen/sitzplanbild.js";
import * as mk from "../funktionen/merkmale.js";
import * as n from "../speicher/noten.js";
import { h, ersetze, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, hakenZeile, chipAuswahl, anhaengen, schalter } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { standardNoten } from "../speicher/format.js";
import { unterrichtszeiten } from "../speicher/unterricht.js";
import { angezeigtesSchuljahr, nurLesen } from "./schuljahrwahl.js";
import { schuelerHinzufuegenPopup } from "../funktionen/kurszuordnung.js";
import { kursLoeschenPopup } from "../funktionen/loeschen.js";
import { zeigeNoten } from "./noten.js";
import { listenBereich } from "./abhaklisten.js";
import { zeigeAuslosen } from "./auslosen.js";
import { notengespraechOeffnen, stammdatenPopup } from "./schueler.js";
import { gewichtungPopup } from "./noten.js";
import { kursKorrekturenKompakt } from "./korrekturen.js";
import { hatGeburtstagAm, meineKlassen } from "../speicher/klassen.js";
import { schuelerAnlegenPopup } from "../funktionen/schuelerimport.js";
import { schlankerKopf } from "../funktionen/kopfleiste.js";
import { zeigeBeobachtungen } from "./beobachtungen.js";
import { kursKorrekturen } from "./korrekturen.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import { aktiveRaeume, raum as raumVon } from "../speicher/raeume.js";
import { sitzplanFuer, sitzReihenfolge, planFuerRaumUebernehmen } from "../speicher/sitzplan.js";
import { sitzplanAnpassen } from "../funktionen/sitzanpassen.js";
import { sitzplanAnsicht, blickrichtung, blickUmschalter } from "./sitzplanansicht.js";
import * as bewertung from "../speicher/bewertung.js";
import { adresseVon, wechselPopup } from "./schnellbewertung.js";
import { kurslisteMaske } from "../funktionen/kurslistemaske.js";

// Ansicht der Kursseite (nur für diese Sitzung, wird nicht gespeichert)
const kursAnsicht = { modus: "liste", nachSitzplan: false };

const heuteIso = () => m.isoDatum(jetzt());

/** Hinweis „Zuerst ein Schuljahr anlegen“ für Seiten, die ein Schuljahr brauchen. */
export function ohneSchuljahr(ziel, titel) {
  anhaengen(ziel, 
    ueberschrift("Noch kein Schuljahr", titel),
    h(
      "section",
      { class: "karte karte-pastell-butter" },
      h("p", {}, "Lege zuerst dein Schuljahr an. Danach kannst du hier loslegen."),
      h("div", { class: "aktionen" }, knopfHaupt("Schuljahr anlegen", () => (location.hash = "#/schuljahr"), { symbolName: "hinzufuegen" }))
    )
  );
}

/** Kleiner neutraler Punkt für Personen mit sensiblen Angaben (nur, wenn in den Einstellungen eingeschaltet). */
export function hinweisPunkt(z, p) {
  return z.einstellungen.hinweisPunkt && m.hatSensibleAngaben(p) ? h("span", { class: "hinweis-punkt", title: "Hinweis vorhanden", "aria-label": "Hinweis vorhanden" }) : null;
}

/** Kurs als Chip in Kursfarbe. */
export function kursChip(k, { link = true, zusatz = "" } = {}) {
  return h(
    link ? "a" : "span",
    { class: `kurs-chip kf-${k.farbe}`, href: link ? `#/kurse/${k.id}` : null },
    h("span", {}, k.name),
    zusatz ? h("span", { class: "kurs-chip-zusatz" }, zusatz) : null
  );
}

export function zeigeKurse(ziel, { neuZeichnen, param, params }) {
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Meine Kurse");
  if (param) return kursSeite(ziel, param, neuZeichnen, params && params[1], params && params[2]);

  const z = tresor.daten();
  const lesen = nurLesen();
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  const archiviert = m.kurseSortiert(m.kurseImJahr(z, sj.id, { mitArchiv: true }).filter((k) => k.archiviert));
  // Einzeln archivierte Kurse (Auftrag 14, Nachtrag): unten, nur lesen
  const archivTeil = () =>
    archiviert.length
      ? h(
          "details",
          { class: "karte kurs-archiv" },
          h("summary", {}, `Archivierte Kurse (${archiviert.length})`),
          h("p", { class: "klein leise" }, "Nur lesen. Noten, Listen und Sitzpläne bleiben erhalten. Zurückholen: Kurs öffnen → Einstellungen → „Wieder aktivieren“."),
          h("ul", { class: "liste" }, archiviert.map((k) => h("li", {}, h("a", { href: `#/kurse/${k.id}`, class: "textlink" }, h("span", { class: `kurs-punkt kf-${k.farbe}`, "aria-hidden": "true" }), k.name), h("span", { class: "wert klein leise" }, `${k.kursart} · Jahrgang ${k.jahrgang}`))))
        )
      : null;

  anhaengen(ziel, 
    h(
      "div",
      { class: "seitenkopf" },
      ueberschrift(`Schuljahr ${sj.name}`, "Meine Kurse"),
      lesen ? null : knopfHaupt("Kurs", () => kursFormular({ sj, danach: (id) => (location.hash = `#/kurse/${id}`) }), { symbolName: "hinzufuegen" })
    )
  );

  if (!kurse.length) {
    anhaengen(ziel, 
      h(
        "section",
        { class: "karte" },
        h("p", {}, lesen ? "In diesem Schuljahr gab es keine Kurse." : "Du hast in diesem Schuljahr noch keine Kurse angelegt."),
        lesen ? null : h("p", { class: "klein leise" }, "Tippe oben auf „Kurs“. Kurse aus dem Vorjahr kannst du dort übernehmen.")
      ),
      archivTeil()
    );
    return;
  }

  for (const gruppe of ["Sek I", "Sek II"]) {
    const liste = kurse.filter((k) => m.stufe(k.jahrgang) === gruppe);
    if (!liste.length) continue;
    anhaengen(ziel, 
      h("h2", { class: "gruppen-titel" }, gruppe),
      h(
        "div",
        { class: "kurs-raster" },
        liste.map((k) => {
          const zeiten = unterrichtszeiten(z, k, heuteIso());
          const anzahl = m.mitgliedschaften(z, k.id).length;
          return h(
            "a",
            { class: `kurs-karte kf-${k.farbe}`, href: `#/kurse/${k.id}` },
            h("span", { class: "kurs-karte-name" }, k.name),
            h("span", { class: "kurs-karte-art" }, `${k.kursart} · Jahrgang ${k.jahrgang}`),
            h(
              "span",
              { class: "kurs-karte-fuss" },
              h("span", {}, anzahl === 1 ? "1 Schüler/in" : `${anzahl} Schüler/innen`),
              h("span", {}, zeiten || "noch nicht im Stundenplan")
            )
          );
        })
      )
    );
  }
  anhaengen(ziel, archivTeil());
}

// =====================================================================
// Kursseite
// =====================================================================
// Endgültige Reiterfolge (Auftrag 14). Schnellbewertung nur als Knopf im Kopf.
export const REITER = [
  ["schueler", "Schüler*innen"],
  ["noten", "Noten"],
  ["listen", "Listen"],
  ["auslosen", "Auslosen"],
  ["sitzplan", "Sitzplan"],
  ["einstellungen", "Einstellungen"],
];

function kursSeite(ziel, id, neuZeichnen, reiter = "schueler", modus = "") {
  // „Mitarbeit“ ist im Noten-Tracker aufgegangen (Auftrag 12): alte Adressen führen dorthin
  // Korrekturen stehen jetzt im Reiter „Noten“ (Auftrag 14)
  if (reiter === "mitarbeit" || reiter === "korrekturen") {
    history.replaceState(null, "", `#/kurse/${id}/noten`);
    reiter = "noten";
  }
  // Beobachtungen im Kurs: kein eigener Reiter mehr, aber über den Reiter Schüler*innen erreichbar
  const extraBeobachtungen = reiter === "beobachtungen";
  if (!REITER.some(([r]) => r === reiter) && !extraBeobachtungen) reiter = "schueler";
  const z = tresor.daten();
  const k = m.kurs(z, id);
  if (!k) {
    anhaengen(ziel, ueberschrift("Kurse", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Kurs gibt es nicht mehr."), h("div", { class: "aktionen" }, textlink("Zu allen Kursen", () => (location.hash = "#/kurse")))));
    return;
  }
  const sj = m.schuljahr(z, k.schuljahr);
  const lesen = m.kursNurLesen(z, k);
  const sekII = m.istSekII(k);
  const zeiten = unterrichtszeiten(z, k, heuteIso());
  document.title = `${k.name} · Grade Garden`;

  // Schlanker Kopf (Auftrag 13): Name + Kicker, darunter Zeiten · Anzahl · Raum; rechts ⚡ und ✎
  const raum = k.standardRaum && raumVon(z, k.standardRaum);
  const anzahl = m.mitgliedschaften(z, k.id).length;
  anhaengen(
    ziel,
    schlankerKopf({
      farbe: k.farbe,
      titel: k.name,
      kicker: `${k.kursart} · ${m.stufe(k.jahrgang)}`,
      teile: [
        { text: zeiten || "keine Unterrichtszeiten", onclick: () => (location.hash = "#/stundenplan") },
        `${anzahl} Schüler`,
        raum && !raum.geloescht ? (lesen ? `Raum ${raum.name}` : { text: `Raum ${raum.name}`, onclick: (el) => standardRaumPopup(k, el) }) : lesen ? null : { text: "Raum festlegen", leer: true, onclick: (el) => standardRaumPopup(k, el) },
      ],
      knopf: lesen ? null : { text: "Schnellbewertung", symbolName: "schnellbewertung", onclick: () => schnellbewertungOeffnen(k) },
      bearbeiten: () => (location.hash = `#/kurse/${k.id}/einstellungen`),
      bearbeitenText: "Kurs bearbeiten",
    }),
    k.archiviert && !sj.archiviert
      ? hinweis(h("span", {}, "Dieser Kurs ist archiviert – nur lesen. ", h("a", { href: `#/kurse/${k.id}/einstellungen`, class: "textlink" }, "Wieder aktivieren")), { art: "hinweis-butter" })
      : null
  );

  // Reiter: Schüler · Noten (Tracker | Tabelle) · Beobachtungen · Korrekturen · Listen · Sitzplan (bestehende Ansichten, eingebettet)
  anhaengen(
    ziel,
    h(
      "nav",
      { class: "kurs-reiter", "aria-label": "Bereiche des Kurses" },
      REITER.map(([r, text]) => h("a", { href: `#/kurse/${k.id}${r === "schueler" ? "" : "/" + r}`, class: "kurs-reiter-tab", "aria-current": r === reiter ? "page" : null }, text))
    )
  );
  const inhalt = h("div", { class: "kurs-reiter-inhalt" });
  ziel.append(inhalt);
  const o = { param: k.id, params: [k.id], neuZeichnen, eingebettet: true };
  if (reiter === "noten") {
    // Offene Korrekturen als Sternen-Karten oben, darunter Tracker | Tabelle
    kursKorrekturenKompakt(inhalt, k, neuZeichnenAnOrt);
    return zeigeNoten(inhalt, o);
  }
  if (reiter === "listen") return listenBereich(inhalt, { kurs: k.id, farbe: k.farbe, lesen, neu: neuZeichnenAnOrt });
  if (reiter === "auslosen") return zeigeAuslosen(inhalt, k, { lesen });
  if (reiter === "einstellungen") return kursEinstellungen(inhalt, k, sj, lesen, neuZeichnen);
  if (extraBeobachtungen) return anhaengen(inhalt, h("div", { class: "aktionen" }, textlink("Zurück zu Schüler*innen", () => (location.hash = `#/kurse/${k.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }))), zeigeBeobachtungen(inhalt, o);
  // Sitzplan: ausschließlich über die zentrale Funktion
  const sitzplan = sitzplanFuer(k.id);
  if (reiter === "sitzplan") return anhaengen(inhalt, h("section", { class: "karte" }, ueberschrift(sitzplan.raum ? `Raum ${sitzplan.raum.name}` : "Sitzplan", "Sitzplan", "h2"), sitzplanBereich(k, sitzplan, lesen)));
  ziel = inhalt;
  if (modus === "angaben") return angabenSchnell(inhalt, k, sj, lesen);
  if ((modus === "liste" || modus === "neu") && !lesen) return kurslisteMaske(inhalt, k, { neu: modus === "neu" });

  // ---------- Schüler*innen (Auftrag 14) ----------
  let mitglieder = m.mitgliedschaften(z, k.id)
    .map((zu) => ({ zu, p: m.person(z, zu.person) }))
    .filter((x) => x.p)
    .sort((a, b) => a.p.nachname.localeCompare(b.p.nachname, "de") || a.p.vorname.localeCompare(b.p.vorname, "de"));
  const mitSitzplan = sitzplan.status === "ok";
  if (kursAnsicht.nachSitzplan && mitSitzplan) {
    const rang = sitzReihenfolge(sitzplan, blickrichtung());
    const r = (p) => (rang.has(p.id) ? rang.get(p.id) : 100000);
    mitglieder = [...mitglieder].sort((a, b) => r(a.p) - r(b.p));
  }
  const klassen = new Set(mitglieder.map((x) => m.klasseVon(x.p, sj.id)));
  const klasseZeigen = klassen.size > 1 || ["E-Kurs", "G-Kurs"].includes(k.kursart) || sekII;
  const fehlend = sekII ? mitglieder.filter((x) => !x.zu.belegung).length : 0;
  const sensibel = ((z.einstellungen.kursseite || {}).sensibel ?? true);
  const heute = heuteIso();
  const festesNiveau = k.kursart === "E-Kurs" ? "E" : k.kursart === "G-Kurs" ? "G" : null;

  // Kleines Info-Symbol: schwarz-weiß, Beschriftung beim Antippen und für Bedienungshilfen
  const info = (text, label, klasse = "") => h("button", { type: "button", class: `info-symbol ${klasse}`.trim(), "aria-label": label, title: label, onclick: () => meldung(label) }, text);
  const niveauKnopf = (zu, p) => {
    if (sekII) return null;
    const wert = festesNiveau || zu.niveau || "";
    if (festesNiveau || lesen) return wert ? info(wert, wert === "E" ? "Erweiterungsniveau (E)" : "Grundniveau (G)", `niveau merk-chip merk-${wert.toLowerCase()}`) : null;
    return h(
      "button",
      {
        type: "button",
        class: "info-symbol niveau" + (wert ? ` merk-chip merk-${wert.toLowerCase()}` : " leer"),
        "aria-label": `Kursniveau von ${m.anzeigeName(p)}: ${wert || "nicht festgelegt"} (antippen: E → G → leer)`,
        title: "Kursniveau: E → G → leer",
        onclick: async () => {
          const neu = wert === "" ? "E" : wert === "E" ? "G" : null;
          await tresor.aendern((d) => {
            const x = d.zugehoerigkeiten.find((y) => y.id === zu.id);
            if (neu) x.niveau = neu;
            else delete x.niveau;
          });
          neuZeichnenAnOrt();
        },
      },
      wert || "E/G"
    );
  };
  // Farbige Merkmal-Chips (Nachtrag 09.12.): FB, DaZ, SB, NTA nur mit „Sensible Symbole anzeigen“
  const symbole = (p) => [
    ...mk.sensibleChips(z, p),
    hatGeburtstagAm(p, heute) ? h("span", { class: "info-stern geb-stern", title: "Hat heute Geburtstag", "aria-label": "Hat heute Geburtstag" }, symbol("stern")) : null,
  ];
  // Filter (Nachtrag 09.12.): bleibt, solange man im Kurs ist; ändert nichts an den Daten
  const zeitraumFilter = n.zeitraumAm(sj, heute);
  const filter = mk.filterBedienung(z, `kurs:${k.id}`, mitglieder.map((x) => x.p), { kurs: k, zeitraum: zeitraumFilter, sj }, neuZeichnenAnOrt);
  const sichtbar = new Set(filter.gefiltert(mitglieder.map((x) => x.p)).map((p) => p.id));
  mitglieder = mitglieder.filter((x) => sichtbar.has(x.p.id));

  const liste = mitglieder.length
    ? h(
        "ul",
        { class: "personen-liste kursliste" },
        mitglieder.map(({ zu, p }) =>
          h(
            "li",
            {},
            h(
              "span",
              { class: "person-link" },
              h("span", { class: "person-name" }, h("strong", {}, p.nachname), p.vorname ? `, ${p.vorname}` : ""),
              klasseZeigen && m.klasseVon(p, sj.id) ? h("span", { class: "klassen-marke" }, m.klasseVon(p, sj.id)) : null
            ),
            h("span", { class: "info-symbole" }, niveauKnopf(zu, p), sekII ? belegungsAuswahl(zu, lesen, p) : null, symbole(p)),
            h(
              "span",
              { class: "zeilen-knoepfe" },
              h("button", { type: "button", class: "chip chip-klein", onclick: () => notengespraechOeffnen(p.id, k.id) }, "Notengespräch"),
              h("button", { type: "button", class: "chip chip-klein", onclick: () => stammdatenPopup(p.id, sj, neuZeichnenAnOrt) }, symbol("bearbeiten"), "Stammdaten"),
              lesen ? null : h("button", { type: "button", class: "symbolknopf", "aria-label": `Weitere Aktionen für ${m.anzeigeName(p)}`, onclick: (e) => aktionsMenue(e.currentTarget, m.anzeigeName(p), [{ text: "Schülerseite öffnen", symbolName: "person", aktion: () => (location.hash = `#/schueler/${p.id}`) }, { text: "Aus dem Kurs entfernen", symbolName: "loeschen", warnung: true, aktion: () => entfernenPopup(k, p) }]) }, symbol("mehr"))
            )
          )
        )
      )
    : h("p", { class: "liste-leer" }, lesen ? "Keine Schülerinnen und Schüler." : "Noch niemand in diesem Kurs. Tippe auf „Schüler“.");

  anhaengen(
    ziel,
    h(
      "section",
      { class: "karte" },
      h(
        "div",
        { class: "karten-kopf" },
        ueberschrift(`${m.mitgliedschaften(z, k.id).length} im Kurs`, "Schülerinnen und Schüler", "h2"),
        h(
          "div",
          { class: "aktionen" },
          h(
            "button",
            {
              type: "button",
              class: "symbolknopf" + (sensibel ? "" : " jr-auge zu"),
              "aria-pressed": String(sensibel),
              "aria-label": sensibel ? "Sensible Symbole ausblenden" : "Sensible Symbole anzeigen",
              title: "Sensible Symbole anzeigen (Förderbedarf, DaZ, Schulbegleitung, Nachteilsausgleich)",
              onclick: async () => {
                await tresor.aendern((d) => void (d.einstellungen.kursseite = { ...(d.einstellungen.kursseite || {}), sensibel: !sensibel }));
                neuZeichnenAnOrt();
              },
            },
            symbol("beobachtungen"),
            sensibel ? null : h("span", { class: "jr-auge-strich", "aria-hidden": "true" })
          ),
          lesen ? null : knopfHaupt("Schüler", () => schuelerHinzufuegenPopup(k, { danach: neuZeichnenAnOrt }), { symbolName: "hinzufuegen" })
        )
      ),
      h(
        "div",
        { class: "ansicht-leiste" },
        h(
          "div",
          { class: "chips chips-klein", role: "group", "aria-label": "Reihenfolge" },
          h("button", { type: "button", class: "chip", "aria-pressed": String(!kursAnsicht.nachSitzplan), onclick: () => ((kursAnsicht.nachSitzplan = false), neuZeichnenAnOrt()) }, "Nach Nachname"),
          h("button", { type: "button", class: "chip", "aria-pressed": String(kursAnsicht.nachSitzplan), onclick: () => ((kursAnsicht.nachSitzplan = true), neuZeichnenAnOrt()) }, "Nach Sitzplan"),
          kursAnsicht.nachSitzplan && !mitSitzplan ? h("span", { class: "klein leise" }, "Noch kein Sitzplan – alphabetisch sortiert") : null,
          filter.knopf
        ),
        h(
          "div",
          { class: "aktionen" },
          lesen ? null : textlink("Liste bearbeiten", () => (location.hash = `#/kurse/${k.id}/schueler/liste`), { pfeil: false, klasse: "textlink-leise", symbolName: "bearbeiten" }),
          lesen ? null : textlink("Import", () => schuelerAnlegenPopup({ modus: "liste", kursId: k.id, danach: neuZeichnenAnOrt }), { pfeil: false, klasse: "textlink-leise", symbolName: "datei" }),
          textlink("Feedbackbögen für alle", () => (location.hash = `#/feedback/kurs/${k.id}`), { pfeil: false, klasse: "textlink-leise" }),
          textlink("E-Mail-Verteiler", () => (location.hash = `#/verteiler/kurs/${k.id}`), { symbolName: "mail", pfeil: false, klasse: "textlink-leise" }),
          lesen ? null : textlink("Angaben schnell setzen", () => (location.hash = `#/kurse/${k.id}/schueler/angaben`), { pfeil: false, klasse: "textlink-leise" }),
          textlink("Beobachtungen im Kurs", () => (location.hash = `#/kurse/${k.id}/beobachtungen`), { klasse: "textlink-leise" })
        )
      ),
      sekII && fehlend ? h("p", { class: "klein leise" }, `Belegung: bei ${fehlend === 1 ? "einer Person" : `${fehlend} Personen`} noch nicht festgelegt (gestrichelt markiert).`) : null,
      filter.leiste,
      liste
    )
  );
}

/** Reiter „Einstellungen“ (Auftrag 14): Kursdaten, Noten, Erinnerung, Löschen – gebündelt. */
/**
 * „Angaben schnell setzen“ (Auftrag 16, Teil J): alle Namen mit je zwei kleinen Umschaltern – Geschlecht (m / w / d)
 * und Kursniveau (E / G). Ein Tipp pro Angabe, sofort gespeichert. Geschlecht steht in den Stammdaten der Person,
 * E/G in der Kurszugehörigkeit (dieselben Felder wie überall). Bleibt lokal, geht nie an Teacher Workspace.
 */
function angabenSchnell(ziel, k, sj, lesen) {
  const z = tresor.daten();
  const sekII = m.istSekII(k);
  const festesNiveau = k.kursart === "E-Kurs" ? "E" : k.kursart === "G-Kurs" ? "G" : null;
  const mitglieder = m.mitgliedschaften(z, k.id)
    .map((zu) => ({ zu, p: m.person(z, zu.person) }))
    .filter((x) => x.p)
    .sort((a, b) => a.p.nachname.localeCompare(b.p.nachname, "de") || a.p.vorname.localeCompare(b.p.vorname, "de"));
  const umschalter = (werte, aktuell, setzen, name, gesperrt) =>
    h(
      "div",
      { class: "angaben-umschalter", role: "group", "aria-label": name },
      werte.map(([w, t]) => h("button", { type: "button", class: "angaben-knopf", "aria-pressed": String(aktuell === w), disabled: gesperrt, onclick: () => setzen(aktuell === w ? "" : w) }, t))
    );
  const speichern = async (fn) => {
    await tresor.aendern((d) => void fn(d));
    neuZeichnenAnOrt();
  };
  const klasseWort = sekII ? "Tutorium" : "Klasse";
  /** Klasse/Tutorium wählen: bekannte Werte (Klassenleitung und vergebene) als Chips, „+ neu“. Für mehrere: Rückfrage beim Überschreiben. */
  function klasseWaehlen(personen) {
    const zd = tresor.daten();
    const bekannt = [...new Set([...meineKlassen(zd, sj.id).map((x) => x.bezeichnung), ...zd.personen.map((x) => m.klasseVon(x, sj.id))].filter(Boolean))].sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
    const popup = oeffnePopup({ kicker: personen.length > 1 ? `${klasseWort} für alle` : m.anzeigeName(personen[0]), titel: klasseWort });
    const neuFeld = eingabe("text", "", { placeholder: sekII ? "z. B. Q1-2" : "z. B. 8A", autocomplete: "off", "aria-label": `Neue ${klasseWort}` });
    const setzen = (wert) => {
      const schon = personen.filter((x) => m.klasseVon(x, sj.id) && m.klasseVon(x, sj.id) !== wert);
      const los = () => (popup.schliessen(), speichern((d) => personen.forEach((x) => m.setzeKlasse(d, x.id, sj.id, wert))));
      if (personen.length > 1 && schon.length) {
        ersetze(popup.koerper, h("p", {}, `${schon.length} ${schon.length === 1 ? "Person hat" : "Personen haben"} schon eine andere ${klasseWort}. Überschreiben?`));
        ersetze(popup.fuss, knopfHaupt("Alle überschreiben", los), textlink("Nur leere setzen", () => ((personen = personen.filter((x) => !m.klasseVon(x, sj.id))), los()), { pfeil: false }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
        return;
      }
      los();
    };
    anhaengen(
      popup.koerper,
      bekannt.length ? h("div", { class: "chips chips-klein" }, bekannt.map((b) => h("button", { type: "button", class: "chip", onclick: () => setzen(b) }, b))) : h("p", { class: "klein leise" }, "Noch keine Werte."),
      h("div", { class: "formular-zeile" }, neuFeld, textlink("+ neu", () => neuFeld.value.trim() && setzen(neuFeld.value.trim()), { pfeil: false }))
    );
  }
  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink("Zurück zu Schüler*innen", () => (location.hash = `#/kurse/${k.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    h(
      "section",
      { class: "karte" },
      ueberschrift(k.name, "Angaben schnell setzen", "h2"),
      h("p", { class: "klein leise" }, `Für den Sitzplan-Generator (Jungen/Mädchen und E/G gemischt)${sekII ? ", die Klausuren (Belegung)" : ""} und die Angaben unter dem Namen. Nochmal tippen nimmt die Angabe zurück.${festesNiveau ? ` Alle sind im ${k.kursart}.` : ""}`),
      lesen ? null : h("div", { class: "aktionen" }, textlink(`${klasseWort}: für alle setzen`, () => klasseWaehlen(mitglieder.map((x) => x.p)), { pfeil: false, klasse: "textlink-leise" })),
      h(
        "ul",
        { class: "angaben-liste" },
        mitglieder.map(({ zu, p }) =>
          h(
            "li",
            {},
            h("span", { class: "angaben-name" }, h("strong", {}, p.nachname), `, ${p.vorname}`),
            umschalter([["m", "m"], ["w", "w"], ["d", "d"]], p.geschlecht || "", (w) => speichern((d) => (d.personen.find((x) => x.id === p.id).geschlecht = w)), `Geschlecht von ${m.anzeigeName(p)}`, lesen),
            sekII
              ? // Sek-II-Belegung (Nachtrag 09.12.): genau eine pro Person und Kurs; zweiter Tipp hebt auf
                h(
                  "div",
                  { class: "angaben-umschalter belegung-chips", role: "group", "aria-label": `Belegung von ${m.anzeigeName(p)}` },
                  m.BELEGUNGEN.map((b) =>
                    h("button", { type: "button", class: `angaben-knopf merk-chip-knopf ${zu.belegung === b ? `merk-${b.toLowerCase()}` : ""}`.trim(), "aria-pressed": String(zu.belegung === b), title: m.BELEGUNG_NAMEN[b], disabled: lesen, onclick: () => speichern((d) => {
                      const x = d.zugehoerigkeiten.find((y) => y.id === zu.id);
                      x.belegung = x.belegung === b ? null : b;
                    }) }, b)
                  )
                )
              : umschalter([["E", "E"], ["G", "G"]], festesNiveau || zu.niveau || "", (w) => speichern((d) => {
                  const x = d.zugehoerigkeiten.find((y) => y.id === zu.id);
                  if (w) x.niveau = w;
                  else delete x.niveau;
                }), `Kursniveau von ${m.anzeigeName(p)}`, lesen || !!festesNiveau),
            // Klasse bzw. Tutorium (Sek II): dasselbe Feld „Klasse im Schuljahr“, keine zweite Angabe
            h("button", { type: "button", class: "angaben-knopf klasse-knopf" + (m.klasseVon(p, sj.id) ? "" : " leer"), disabled: lesen, "aria-label": `${klasseWort} von ${m.anzeigeName(p)}`, onclick: () => klasseWaehlen([p]) }, m.klasseVon(p, sj.id) || `${klasseWort} …`)
          )
        )
      )
    )
  );
}

function kursEinstellungen(ziel, k, sj, lesen, neuZeichnen) {
  const z = tresor.daten();
  const raum = k.standardRaum && raumVon(z, k.standardRaum);
  const vorlage = k.noten || { schriftlich: 50, bereiche: [] };
  const zeile = (name, wert) => h("li", {}, h("span", {}, name), h("span", { class: "wert" }, wert));
  anhaengen(
    ziel,
    h(
      "div",
      { class: "raster" },
      h(
        "section",
        { class: "karte" },
        ueberschrift("Kurs", "Kursdaten", "h2"),
        h("ul", { class: "liste" }, zeile("Name", k.name), zeile("Kürzel", m.kuerzelVon(k)), zeile("Fach", k.fach || "–"), zeile("Jahrgangsstufe", `${k.jahrgang} · ${m.stufe(k.jahrgang)}`), zeile("Kursart", k.kursart), h("li", {}, h("span", {}, "Kursfarbe"), h("span", { class: "wert" }, h("span", { class: `kurs-punkt kf-${k.farbe}` }))), zeile("Standardraum", raum ? raum.name : "–"), k.notiz ? zeile("Notiz", k.notiz) : null),
        lesen
          ? null
          : h(
              "div",
              { class: "aktionen" },
              knopfHaupt("Kursdaten bearbeiten", () => kursFormular({ sj, kurs: k, danach: neuZeichnen }), { symbolName: "bearbeiten" }),
              textlink("Standardraum", (e) => standardRaumPopup(k, e.currentTarget), { pfeil: false, klasse: "textlink-leise" })
            )
      ),
      h(
        "section",
        { class: "karte" },
        ueberschrift("Noten", "Gewichtung", "h2"),
        h(
          "ul",
          { class: "liste" },
          zeile("Schriftlich", `${Number(vorlage.schriftlich) || 0} %`),
          zeile("Sonstige Mitarbeit", `${100 - (Number(vorlage.schriftlich) || 0)} %`),
          (vorlage.bereiche || []).filter((b) => !b.ausgeblendet).map((b) => zeile(`· ${b.name}`, `${Number(b.prozent) || 0} %`)),
          zeile("2. Halbjahr", vorlage.jahr === "jahr" ? "ganzes Schuljahr" : "nur 2. Halbjahr")
        ),
        lesen ? null : h("div", { class: "aktionen" }, textlink("Gewichtung und Bereiche bearbeiten", () => gewichtungPopup(k, neuZeichnen), { symbolName: "bearbeiten", pfeil: false }))
      ),
      h(
        "section",
        { class: "karte" },
        ueberschrift("Schnellbewertung", "Erinnerung", "h2"),
        schalter("Erinnerung „Stunde bewerten“ für diesen Kurs", !k.ohneErinnerung, async (an) => {
          await tresor.aendern((d) => {
            const x = d.kurse.find((y) => y.id === k.id);
            if (an) delete x.ohneErinnerung;
            else x.ohneErinnerung = true;
          });
        }, { gesperrt: lesen, hilfe: "Aus: Stunden dieses Kurses erscheinen nicht in der Erinnerung." })
      ),
      sj.archiviert
        ? null
        : k.archiviert
          ? h(
              "section",
              { class: "karte" },
              ueberschrift("Kurs", "Archiviert", "h2"),
              h("p", { class: "klein leise" }, "Dieser Kurs ist archiviert: nur lesen, nicht im Stundenplan, nicht in der Schnellbewertung und nicht in der Erinnerung. Es ist nichts verloren gegangen."),
              h("div", { class: "aktionen" }, knopfHaupt("Wieder aktivieren", () => archivSetzen(k, false), { symbolName: "archiv" }))
            )
          : h(
              "section",
              { class: "karte" },
              ueberschrift("Kurs", "Archivieren oder löschen", "h2"),
              h("p", { class: "klein leise" }, "Archivieren nimmt den Kurs aus Menü, Stundenplan, Schnellbewertung und Erinnerung. Noten, Listen und Sitzpläne bleiben lesbar, und du kannst ihn jederzeit wieder aktivieren. Löschen entfernt den Kurs mit allen Noten, Listen und Sitzplänen – vorher siehst du eine Vorschau."),
              h(
                "div",
                { class: "aktionen" },
                textlink("Kurs archivieren …", () => archivPopup(k), { symbolName: "archiv", pfeil: false }),
                textlink("Kurs löschen …", () => kursLoeschenPopup(k, { danach: () => (location.hash = "#/start") }), { symbolName: "loeschen", pfeil: false, klasse: "textlink-warnung" })
              )
            )
    )
  );
}

/** „Kurs archivieren?“ mit kurzer Erklärung (Auftrag 14, Nachtrag). */
function archivPopup(k) {
  const popup = oeffnePopup({ kicker: k.name, titel: "Kurs archivieren?" });
  anhaengen(
    popup.koerper,
    h(
      "ul",
      { class: "liste" },
      h("li", {}, h("span", {}, "Kurse-Menü, Stundenplan, Schnellbewertung, Erinnerung"), h("span", { class: "wert" }, "nicht mehr sichtbar")),
      h("li", {}, h("span", {}, "Noten, Listen, Sitzpläne, Beobachtungen"), h("span", { class: "wert" }, "bleiben erhalten, nur lesen")),
      h("li", {}, h("span", {}, "Zurückholen"), h("span", { class: "wert" }, "jederzeit: Einstellungen → Wieder aktivieren"))
    ),
    h("p", { class: "klein leise" }, "Vorher legt die App einen Sicherungspunkt an."),
    h(
      "div",
      { class: "aktionen" },
      knopfHaupt("Archivieren", async () => {
        popup.schliessen();
        await archivSetzen(k, true);
      }, { symbolName: "archiv" }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    )
  );
}

async function archivSetzen(k, an) {
  try {
    await tresor.sicherungspunktAnlegen(an ? "Vor dem Archivieren eines Kurses" : "Vor dem Wiederaktivieren eines Kurses");
    await tresor.aendern((d) => {
      const x = d.kurse.find((y) => y.id === k.id);
      m.pruefeBeschreibbar(d, x.schuljahr);
      if (an) x.archiviert = true;
      else delete x.archiviert;
    });
    meldung(an ? `${k.name} ist archiviert.` : `${k.name} ist wieder aktiv.`);
  } catch (f) {
    protokolliere("Kurs archivieren", f);
    meldung("Das hat nicht geklappt.", { fehler: true });
  }
  neuZeichnenAnOrt();
}

/** Schnellbewertung für diesen Kurs: laufende bzw. letzte Stunde, sonst Auswahl. */
function schnellbewertungOeffnen(k) {
  const z = tresor.daten();
  const akt = bewertung.aktuelleStunde(z, jetzt());
  if (akt && akt.stunde.kurs === k.id) return (location.hash = adresseVon(akt.stunde));
  for (let n = 0; n <= 60; n++) {
    const d = new Date(jetzt());
    d.setDate(d.getDate() - n);
    const liste = bewertung.stundenEinesTages(z, d).stunden.filter((s) => s.kurs === k.id && bewertung.istVorbei(s, jetzt()));
    if (liste.length) return (location.hash = adresseVon(liste[liste.length - 1]));
  }
  wechselPopup(null, k);
}

/** „Raum: 204 · ändern“ im Kurskopf (Standardraum). */
function standardRaumPopup(k, anker) {
  const raeume = aktiveRaeume(tresor.daten());
  const popup = oeffnePopup({ kicker: k.name, titel: "Standardraum", anker });
  const setzen = async (id) => {
    try {
      await tresor.aendern((d) => {
        const kurs = d.kurse.find((x) => x.id === k.id);
        m.pruefeKursBeschreibbar(d, kurs);
        kurs.standardRaum = id;
      });
    } catch (f) {
      protokolliere("Standardraum", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    popup.schliessen();
    neuZeichnenAnOrt();
  };
  anhaengen(
    popup.koerper,
    raeume.length
      ? h("div", { class: "chips chips-klein" }, raeume.map((r) => h("button", { type: "button", class: "chip", "aria-pressed": String(r.id === k.standardRaum), onclick: () => setzen(r.id) }, r.name)))
      : h("p", { class: "klein leise" }, "Es gibt noch keine Räume.")
  );
  anhaengen(
    popup.fuss,
    k.standardRaum ? textlink("Kein Standardraum", () => setzen(null), { pfeil: false, klasse: "textlink-leise" }) : null,
    textlink("Räume verwalten", () => (popup.schliessen(), (location.hash = "#/sitzplaene/raeume")))
  );
}

/** Sitzplan-Ansicht auf der Kursseite: nur anzeigen, Name antippen → Schülerseite. */
let kursAnpassen = null; // Kurs-id, deren Sitzplan gerade angepasst wird (nur Arbeitsspeicher)
function sitzplanBereich(k, e, lesen) {
  if (e.status === "ok" && kursAnpassen === k.id && !lesen)
    return sitzplanAnpassen(e, {
      kurs: k,
      ansichtOptionen: { passend: "locker", zuschnitt: true },
      beiFertig: () => ((kursAnpassen = null), neuZeichnenAnOrt()),
      beiAbbrechen: () => ((kursAnpassen = null), neuZeichnenAnOrt()),
    });
  if (e.status === "kein-raum")
    return h("div", { class: "sitzplan-leer" }, h("p", {}, "Für diesen Kurs ist noch kein Raum festgelegt. Lege oben einen Standardraum fest."), lesen ? null : h("div", { class: "aktionen" }, textlink("Sitzplan anlegen", () => (location.hash = `#/sitzplan/${k.id}`))));
  if (e.status === "kein-sitzplan")
    return h("div", { class: "sitzplan-leer" }, h("p", {}, "Noch kein Sitzplan für diesen Kurs."), h("p", { class: "klein leise" }, e.raum.tische.length ? `Die Tische aus Raum ${e.raum.name} sind schon da, alle Schüler*innen stehen bereit.` : "Alle Schüler*innen des Kurses stehen schon bereit."), lesen ? null : h("div", { class: "aktionen" }, knopfHaupt("Sitzplan anlegen", () => (location.hash = `#/sitzplan/${k.id}/${e.raum.id}`), { symbolName: "sitzplaene" })));
  return h(
    "div",
    { class: "formular" },
    h("div", { class: "aktionen" }, blickUmschalter(neuZeichnenAnOrt), h("span", { class: "klein leise" }, `Raum ${e.raum.name} · gültig ab ${m.datumDeutsch(e.gespeichert.slice(0, 10))}`), lesen ? null : textlink("Anpassen", () => ((kursAnpassen = k.id), neuZeichnenAnOrt()), { symbolName: "bearbeiten", pfeil: false, klasse: "textlink-leise sb-anpassen" })),
    e.andererRaum && e.stundenRaum
      ? h("p", { class: "klein leise sb-sitz-herkunft" }, `Sitzplan aus Raum ${e.raum.name} · `, lesen ? null : h("button", { type: "button", class: "textlink", onclick: () => planUebernehmen(k, e) }, `Für ${e.stundenRaum.name} übernehmen`))
      : null,
    sitzplanAnsicht(e, { modus: "anzeige", kursFarbe: k.farbe, passend: "locker", zuschnitt: true, beiPlatzTipp: (p) => p.person && (location.hash = `#/schueler/${p.person.id}`) }),
    e.ohnePlatz.length ? h("p", { class: "klein leise" }, `Ohne Platz: ${e.ohnePlatz.map((p) => p.anzeige).join(", ")}`) : null,
    h(
      "div",
      { class: "aktionen" },
      textlink(lesen ? "Sitzplan ansehen" : "Sitzplan bearbeiten", () => (location.hash = `#/sitzplan/${k.id}/${e.raum.id}`)),
      textlink("Historie", () => (location.hash = `#/sitzhistorie/${k.id}`), { pfeil: false, klasse: "textlink-leise" }),
      textlink("Regeln & Wünsche", () => (location.hash = `#/sitzregeln/${k.id}`), { pfeil: false, klasse: "textlink-leise" }),
      h("button", { type: "button", class: "symbolknopf", "aria-label": "Weitere Aktionen für den Sitzplan", onclick: (ev) => aktionsMenue(ev.currentTarget, "Sitzplan", [{ text: "Als Bild exportieren", symbolName: "teilen", aktion: () => sitzplanExportieren(k, e) }]) }, symbol("mehr"))
    )
  );
}

async function planUebernehmen(k, e) {
  const belegung = Object.fromEntries(e.plaetze.filter((p) => p.person).map((p) => [p.id, p.person.id]));
  let r = null;
  try {
    await tresor.aendern((d) => void (r = planFuerRaumUebernehmen(d, k.id, e.raum.id, e.stundenRaum.id, belegung, jetzt())));
  } catch (f) {
    protokolliere("Sitzplan übernehmen", f);
    meldung("Das hat nicht geklappt.", { fehler: true });
    return;
  }
  meldung(`Sitzplan für ${e.stundenRaum.name} übernommen – gilt ab heute.` + (r.tischeKopiert ? " Die Tische wurden mitkopiert." : ""));
  neuZeichnenAnOrt();
}

function belegungsAuswahl(zu, lesen, p) {
  const auswahl = h(
    "select",
    {
      class: "belegung" + (zu.belegung ? ` merk-${zu.belegung.toLowerCase()}` : " fehlt"),
      "aria-label": `Belegung von ${m.anzeigeName(p)}`,
      disabled: lesen,
      onchange: async (e) => {
        const wert = e.target.value || null;
        e.target.classList.toggle("fehlt", !wert);
        try {
          await tresor.aendern((d) => {
            const eintrag = d.zugehoerigkeiten.find((x) => x.id === zu.id);
            m.pruefeBeschreibbar(d, d.kurse.find((x) => x.id === eintrag.kurs).schuljahr);
            eintrag.belegung = wert;
          });
        } catch (fehler) {
          protokolliere("Belegung", fehler);
          meldung("Das hat nicht geklappt.", { fehler: true });
        }
      },
    },
    h("option", { value: "" }, "Belegung …"),
    m.BELEGUNGEN.map((b) => h("option", { value: b, selected: zu.belegung === b }, b))
  );
  return auswahl;
}

function entfernenPopup(k, p) {
  const popup = oeffnePopup({ kicker: k.name, titel: "Aus dem Kurs entfernen?" });
  anhaengen(popup.koerper, 
    h("p", {}, `${m.anzeigeName(p)} wird aus dem Kurs ${k.name} entfernt.`),
    hinweis("Die Person bleibt in der Schülerverwaltung erhalten. Spätere Bewertungen aus diesem Kurs bleiben ebenfalls erhalten.")
  );
  anhaengen(popup.fuss, 
    knopfHaupt("Entfernen", async () => {
      await tresor.aendern((d) => m.ausKursEntfernen(d, k.id, p.id, heuteIso()));
      popup.schliessen();
      meldung(`${m.anzeigeName(p)} wurde aus dem Kurs entfernt.`);
      neuZeichnenAnOrt();
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

// =====================================================================
// Kurs anlegen / bearbeiten
// =====================================================================
export function farbAuswahl(z, sjId, wert, beiWahl, eigeneId = null) {
  const vergeben = new Set(m.kurseImJahr(z, sjId).filter((k) => k.id !== eigeneId).map((k) => k.farbe));
  const gruppe = h("div", { class: "farb-auswahl", role: "group", "aria-label": "Kursfarbe" });
  function zeichne(aktuell) {
    gruppe.replaceChildren(
      ...m.KURSFARBEN.map(([schluessel, name]) =>
        h(
          "button",
          {
            type: "button",
            class: `farbfeld kf-${schluessel}` + (vergeben.has(schluessel) ? " vergeben" : ""),
            "aria-pressed": String(schluessel === aktuell),
            "aria-label": name + (vergeben.has(schluessel) ? " (schon vergeben)" : ""),
            title: name + (vergeben.has(schluessel) ? " · schon vergeben" : ""),
            onclick: () => {
              zeichne(schluessel);
              beiWahl(schluessel);
            },
          },
          schluessel === aktuell ? symbol("haken") : null
        )
      )
    );
  }
  zeichne(wert);
  return gruppe;
}

/** Erste noch freie Farbe des Schuljahres. */
function freieFarbe(z, sjId) {
  const vergeben = new Set(m.kurseImJahr(z, sjId).map((k) => k.farbe));
  return (m.KURSFARBEN.find(([f]) => !vergeben.has(f)) || m.KURSFARBEN[0])[0];
}

export function kursFormular({ sj, kurs = null, danach = () => {} }) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: kurs ? "Kurs bearbeiten" : "Neuer Kurs" });
  const archivKurse = m.kurseSortiert(z.kurse.filter((k) => m.schuljahr(z, k.schuljahr)?.archiviert));

  function formular(start, vorlage = null) {
    const w = { ...start };
    const name = eingabe("text", w.name, { autocomplete: "off", placeholder: "z. B. 8A Englisch" });
    const kuerzel = eingabe("text", w.kuerzel || "", { autocomplete: "off", maxlength: String(m.KUERZEL_LAENGE), placeholder: "z. B. 8A E" });
    const fach = eingabe("text", w.fach, { autocomplete: "off", placeholder: "z. B. Englisch" });
    const notiz = h("textarea", { rows: "2", "data-wachsen": true, placeholder: "optional" });
    notiz.value = w.notiz || "";
    const stufenText = h("span", { class: "klein leise" });
    const kursartBereich = h("div", {});
    const status = h("p", { class: "klein fehlertext", role: "status" });
    let schuelerUebernehmen = true;

    function zeichneKursart() {
      const sek = w.jahrgang ? m.stufe(w.jahrgang) : null;
      stufenText.textContent = sek ? `→ ${sek}` : "";
      if (sek && !m.KURSARTEN[sek].includes(w.kursart)) w.kursart = "";
      kursartBereich.replaceChildren(
        sek ? feld("Kursart", chipAuswahl(m.KURSARTEN[sek], w.kursart, (v) => ((w.kursart = v), zeichneEg()), { beschriftung: "Kursart" })) : h("p", { class: "klein leise" }, "Wähle zuerst den Jahrgang, dann die Kursart."),
        egBereich
      );
      zeichneEg();
    }

    // Schalter „Kurs mit E-/G-Differenzierung“ (Nachtrag): nur Sek I, nicht bei reinen E- oder G-Kursen
    const egBereich = h("div", {});
    function zeichneEg() {
      const sichtbar = !!w.jahrgang && m.stufe(w.jahrgang) === "Sek I" && !["E-Kurs", "G-Kurs"].includes(w.kursart);
      egBereich.replaceChildren(
        sichtbar ? schalter("Kurs mit E-/G-Differenzierung", !!w.egDifferenzierung, (an) => (w.egDifferenzierung = an), { hilfe: "Dann gibt es in der Schülerliste eine Spalte „Kurs“ (E · G)." }) : null
      );
    }

    const fachChips = m.faecher(z).length
      ? h("div", { class: "chips chips-klein" }, m.faecher(z).map((f) => h("button", { type: "button", class: "chip", onclick: () => (fach.value = f) }, f)))
      : null;

    const anzahlVorlage = vorlage ? m.mitgliedschaften(z, vorlage.id).length : 0;
    ersetze(
      popup.koerper,
      vorlage ? hinweis(`Übernommen aus ${vorlage.name} (${m.schuljahr(z, vorlage.schuljahr).name}). Der alte Kurs bleibt unverändert im Archiv.`) : null,
      h(
        "div",
        { class: "formular" },
        feld("Name", name, "So erscheint der Kurs überall."),
        feld("Kürzel", kuerzel, "Höchstens 5 Zeichen – für Stellen mit wenig Platz (Wochenraster). Leer lassen: Die App schlägt eins vor."),
        feld("Fach", fach),
        fachChips,
        h(
          "div",
          { class: "feld" },
          h("span", { class: "feld-name" }, "Jahrgangsstufe ", stufenText),
          chipAuswahl(m.JAHRGAENGE, w.jahrgang, (v) => {
            w.jahrgang = v;
            zeichneKursart();
          }, { beschriftung: "Jahrgangsstufe" })
        ),
        kursartBereich,
        h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Kursfarbe"), farbAuswahl(z, sj.id, w.farbe, (f) => (w.farbe = f), kurs && kurs.id), h("span", { class: "klein leise" }, "Ein kleiner Punkt zeigt: Diese Farbe hat schon ein anderer Kurs.")),
        feld("Notiz", notiz)
      ),
      vorlage && anzahlVorlage
        ? (() => {
            const haken = hakenZeile(`Schülerliste übernehmen (${anzahlVorlage} Personen)`, (an) => (schuelerUebernehmen = an));
            haken.querySelector("input").checked = true;
            return haken;
          })()
        : null,
      status
    );
    zeichneKursart();

    ersetze(popup.fuss, 
      knopfHaupt(kurs ? "Speichern" : "Kurs anlegen", async () => {
        w.name = name.value.trim();
        w.fach = fach.value.trim();
        w.notiz = notiz.value.trim();
        w.kuerzel = kuerzel.value.trim().slice(0, m.KUERZEL_LAENGE);
        if (!w.name) return (status.textContent = "Bitte gib einen Namen ein.");
        if (!w.jahrgang) return (status.textContent = "Bitte wähle die Jahrgangsstufe.");
        if (!w.kursart) return (status.textContent = "Bitte wähle die Kursart.");
        const id = kurs ? kurs.id : m.neueId();
        try {
          await tresor.aendern((d) => {
            m.pruefeBeschreibbar(d, sj.id);
            const belegt = new Set(d.kurse.filter((x) => x.schuljahr === sj.id && x.id !== (kurs && kurs.id)).map((x) => x.kuerzel).filter(Boolean));
            const egErlaubt = m.stufe(w.jahrgang) === "Sek I" && !["E-Kurs", "G-Kurs"].includes(w.kursart);
            const felder = { name: w.name, fach: w.fach, jahrgang: w.jahrgang, kursart: w.kursart, farbe: w.farbe, notiz: w.notiz, egDifferenzierung: egErlaubt && !!w.egDifferenzierung };
            felder.kuerzel = w.kuerzel || m.kuerzelVorschlag(felder, belegt);
            if (kurs) {
              Object.assign(d.kurse.find((k) => k.id === kurs.id), felder);
              return;
            }
            const neuerKurs = { id, schuljahr: sj.id, ...felder, standardRaum: vorlage ? vorlage.standardRaum || null : null, vorgaenger: vorlage ? vorlage.id : null };
            neuerKurs.noten = vorlage && vorlage.noten && m.stufe(vorlage.jahrgang) === m.stufe(felder.jahrgang) ? structuredClone(vorlage.noten) : standardNoten(neuerKurs);
            d.kurse.push(neuerKurs);
            if (vorlage && schuelerUebernehmen) {
              const beideSekII = m.istSekII(vorlage) && m.stufe(w.jahrgang) === "Sek II";
              for (const zu of d.zugehoerigkeiten.filter((x) => x.kurs === vorlage.id && !x.bis))
                m.inKursAufnehmen(d, id, zu.person, heuteIso(), beideSekII ? zu.belegung : undefined);
            }
          });
        } catch (fehler) {
          protokolliere("Kurs speichern", fehler);
          status.textContent = "Das hat nicht geklappt. Bitte versuche es noch einmal.";
          return;
        }
        popup.schliessen();
        meldung(kurs ? "Gespeichert." : `Kurs ${w.name} angelegt.`);
        // Neuer Kurs: zweiter Schritt „Wer ist im Kurs?“ (lässt sich mit „Später eintragen“ überspringen)
        if (!kurs) location.hash = `#/kurse/${id}/schueler/neu`;
        else danach(id);
      }),
      kurs
        ? textlink("Kurs löschen", () => {
            popup.schliessen();
            kursLoeschenPopup(kurs, { danach: () => (location.hash = "#/kurse") });
          }, { pfeil: false, klasse: "textlink-warnung", symbolName: "loeschen" })
        : null,
      !kurs && !vorlage && archivKurse.length ? textlink("Aus Vorjahr übernehmen", vorjahrWaehlen, { symbolName: "archiv", pfeil: false }) : null,
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
    name.focus({ preventScroll: true });
  }

  function vorjahrWaehlen() {
    popup.setzeTitel(`Schuljahr ${sj.name}`, "Aus Vorjahr übernehmen");
    const nachJahr = new Map();
    for (const k of archivKurse) {
      if (!nachJahr.has(k.schuljahr)) nachJahr.set(k.schuljahr, []);
      nachJahr.get(k.schuljahr).push(k);
    }
    const jahre = [...nachJahr.keys()].map((id) => m.schuljahr(z, id)).sort((a, b) => b.beginn.localeCompare(a.beginn));
    ersetze(
      popup.koerper,
      h("p", {}, "Wähle den Kurs aus dem Archiv. Fach, Kursart und Farbe werden übernommen, Jahrgang und Name eine Stufe höher vorgeschlagen."),
      jahre.map((s) =>
        h(
          "div",
          { class: "formular" },
          h("span", { class: "feld-name" }, s.name),
          h(
            "div",
            { class: "chips" },
            nachJahr.get(s.id).map((k) =>
              h(
                "button",
                {
                  type: "button",
                  class: `kurs-chip kf-${k.farbe}`,
                  onclick: () => {
                    const jg = m.naechsterJahrgang(k.jahrgang);
                    popup.setzeTitel(`Schuljahr ${sj.name}`, "Neuer Kurs");
                    formular({ name: m.naechsterKursname(k.name, k.jahrgang, jg), fach: k.fach, jahrgang: jg, kursart: m.stufe(jg) === m.stufe(k.jahrgang) ? k.kursart : "", farbe: k.farbe, notiz: k.notiz, egDifferenzierung: !!k.egDifferenzierung }, k);
                  },
                },
                k.name
              )
            )
          )
        )
      )
    );
    ersetze(popup.fuss, 
      textlink("Zurück", () => {
        popup.setzeTitel(`Schuljahr ${sj.name}`, "Neuer Kurs");
        formular(leer());
      }, { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })
    );
  }

  const leer = () => ({ name: "", fach: "", jahrgang: "", kursart: "", farbe: freieFarbe(z, sj.id), notiz: "", egDifferenzierung: false });
  formular(kurs ? { ...kurs } : leer());
}
