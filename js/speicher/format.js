// Datenformat mit Versionsnummer.
//
// Wenn spätere Aufträge das Format erweitern:
//   1. FORMAT_VERSION um 1 erhöhen.
//   2. In UMWANDLUNGEN eine Funktion für den Schritt alt → neu ergänzen.
//      Sie bekommt eine Kopie der alten Daten und gibt die neuen zurück. Nichts darf verloren gehen.
//   3. neuerZustand() an das neue Format anpassen.
// Vor jeder Umwandlung legt tresor.js automatisch einen Sicherungspunkt an.
//
// ---------------------------------------------------------------------------
// Aufbau ab Version 2 (alle Datumsangaben als "JJJJ-MM-TT", Uhrzeiten als "HH:MM"):
//
// einstellungen      { autoSperreMinuten, hinweisPunkt }
// aktivesSchuljahr   id des einen aktiven Schuljahres (oder null, solange keines angelegt ist)
// schuljahre[]       { id, name, beginn, ende, halbjahr2, archiviert,
//                      ferien[]     { id, name, von, bis },
//                      freieTage[]  { id, name, datum },
//                      stundenraster[] { nr, von, bis },
//                      stundenplaene[] { id, gueltigAb, felder: { "<Tag 1–5>-<Stunde>": { kurs, raum } } } }
//                      (raum ist vorbereitet für Auftrag 3 und bleibt bis dahin null)
// kurse[]            { id, schuljahr, name, kuerzel (ab 17, max. 5 Zeichen), fach, jahrgang, kursart, farbe, notiz, vorgaenger, archiviert?,
//                      egDifferenzierung (ab 22: Kurs mit E-/G-Differenzierung, nur Sek I) }
// Ab 23: unterricht[sj][kennung].tpu { <Person>: { id, stufe T|TP|TPU, anlass, notiz, weitergegeben, erstellt, geaendert } },
//        einstellungen.tpu { kuerzelImmer, gespraechAnzahl, saetze, zugeordnet[] } (siehe speicher/tpu.js)
//                      (Gewichtungen und Bewertungskategorien kommen in Auftrag 5 als weitere Felder dazu)
// personen[]         { id, vorname, nachname, geburtsdatum, geschlecht, klassen: { <Schuljahr-id>: "8A" },
//                      telefon, kontakte[] { id, name, beziehung, telefon, email, nichtVerteiler (ab 24) }, schuelermail (ab 24),
//                      foerderbedarf, foerderschwerpunkte[], schulbegleitung, schulbegleitungName,
//                      daz, ticket, notiz }
// zugehoerigkeiten[] { id, kurs, person, belegung, seit, bis }
//                      (bis = Tag, an dem die Person aus dem Kurs entfernt wurde; sonst null.
//                       belegung nur Sek II: LK1, LK2, AB3, AB4, Schriftlich, Mündlich – für Auftrag 7)
//
// Ab Version 3:
// einstellungen.blickrichtung  "vorne" (Tafel unten, Lehreransicht) oder "hinten" (Tafel oben)
// kurse[].standardRaum         id eines Raums oder null
// raeume[]           { id, name, breite, tiefe, pult: { x, y, richtung } | null, geloescht,
//                      tische[] { id, typ: "einzel" | "doppel", x, y, richtung: "h" | "v", plaetze: [Platz-id, …] } }
//                      Räume gelten für alle Schuljahre. Jeder Platz hat eine feste Kennung, die beim
//                      Verschieben und Drehen am Tisch bleibt. x = Spalte, y = Reihe (y = 0 direkt an der Tafel).
// sitzplaene[]       { id, kurs, raum, versionen[] { id, gespeichert, belegung: { <Platz-id>: <Person-id> } } }
//                      Jedes Speichern hängt eine Version an; die neueste gilt. Versionen werden nie gelöscht.
//
// Ab Version 4:
// einstellungen.erinnerungBewerten  { an: true, tage: 7 } – ab 19: { an: true, zeitraum: "heute" | "heute-gestern" } („Wie lief's heute?“)
// unterricht         { <Schuljahr-id>: { <Kennung Kurs|Datum|erste Stunde>: {
//                        kurs, datum, stunden: [3, 4], zusaetzlich, ausgefallen, keineBewertung (bis 32; ab 33 ohneBewertung { grund, text, behalten }), abgeschlossen (ab 17), stattgefunden (ab 21),
//                        eintraege: { <Person-id>: { leistung: "++"|"+"|"o"|"-"|"--", anwesenheit: "e"|"u"|"v", minuten, material } }
//                    } } }
//                      Leere Felder fehlen einfach (leer = nicht bewertet, nie schlecht).
//                      Leistung, Anwesenheit und Material sind getrennt; Auftrag 5 liest nur „leistung“.
//                      Im Gerät liegt jedes Schuljahr als eigenes verschlüsseltes Teilpaket (siehe tresor.js).
//
// Ab Version 5:
// unterricht…eintraege…leistung   Stufe "1" | "2" | "2-3" | "3" | "3-4" | "4" | "5" (Notenwert 1,0 … 5,0).
//                                 Früher ++/+/o/−/−− → "1"/"2"/"3"/"4"/"5".
// unterricht…eintraege…anwesenheit  nur noch "f" (fehlt). Früher e/u → "f"; Verspätungen entfallen.
// einstellungen.leistungDarstellung "smileys" | "ziffern"
// einstellungen.noten             { halbe: "zugunsten" | "rechnerisch", smileyPunkte: { "1": 14, "2": 11, "2-3": 9.5, "3": 8, "3-4": 6.5, "4": 5, "5": 2 } }
// kurse[].noten      { schriftlich: Prozent (0–100), jahr: "hj2" | "jahr",
//                      bereiche[] { id, name, prozent, art: "muendlich" | "frei", ausgeblendet, sonstige? } }
//                      (ab 32: sonstige: true = Bereich „Sonstige Leistungen“ – Ziel der Typen mit bereich "sonstige")
// leistungen[]       { id, kurs, bereich: "schriftlich" | Bereich-id, titel, datum, gewicht,
//                      eintraege: { <Person-id>: { note: "2+" (Sek I) | 11 (Sek II), nb, nachschreiben, notiz, korrektur } } }
//                      (korrektur: vorbereitet für den Korrekturtracker, Auftrag 7)
// ueberschreibungen  { <Kurs-id>: { <Zeitraum q1|q2|h1|q3|q4|h2>: { <Person-id>: { <Teil>: { wert, grund, berechnet } } } } }
//                      Teil: "gesamt" | "somi" | "schriftlich" | "muendlich" | Bereich-id
// zeugnis            { <Kurs-id>: { h1: { <Person-id>: Wert }, h2: { … } } }
//                      Fehlende Noten werden nie gespeichert – leer heißt „keine Note“, nie 6 oder 0 Punkte.
//
// Ab Version 6:
// unterricht…eintraege…leistung   nur noch fünf Stufen "1" … "5" (Notenwert 1,0 … 5,0).
//                                 Zwischenstufen "2-3"/"3-4" aus Version 5 werden NICHT still umgewandelt:
//                                 Sie bleiben gespeichert, bis die Lehrkraft in der App entscheidet
//                                 (zur besseren oder schlechteren Note; siehe zwischenstufen.js).
// einstellungen.noten.smileyPunkte { "1": 14, "2": 11, "3": 8, "4": 5, "5": 2 }
//
// Ab Version 7 (pädagogische Beobachtungen – nie Teil der Notenberechnung):
// beobachtungsBibliothek  { kategorien[] { id, name, ausgeblendet },
//                           eintraege[]  { id, kategorie, art: "staerke" | "entwicklung", text, ausgeblendet } }
//                           Gilt für alle Kurse und Schuljahre. Startausstattung beim ersten Start.
// unterricht…beobachtungen  { <Person-id>: [{ id, eintrag: <Kurzbeobachtungs-id>, zusatz, zeit }] }
//                           Eigenes Fach der Unterrichtsstunde, getrennt von eintraege (Smiley, fehlt, Material).
// einstellungen.beobachtungen { schwelle: 1 | 2 | 3, lehrkraftName, unterschrift: "aus" | "lehrkraft" | "beide",
//                               haeufig: "auto" | [Kurzbeobachtungs-ids] }
//
// Ab Version 8 (Korrekturtracker – keine Kopie, sondern ein Zusatzfach an der schriftlichen Leistung):
// leistungen[].korrektur   { angelegt, rueckgabe, abgeschlossen, aufgabenAn, aufgaben[{ id, name, max }],
//                            schluessel[{ note, ab }], tendenzen, stapel[Person-ids], ausgenommen[Person-ids] }
// leistungen[].eintraege[pid].korrektur  { angefangen, punkte{ <Aufgabe-id>: Zahl }, berechnet, ueberschrieben, nachgeschrieben }
//                            Die Note bleibt allein in eintraege[pid].note; NB und nachschreiben wie in Version 5.
// einstellungen.korrektur  { vorlageSekI: { schluessel, tendenzen, rundung? } | null, vorlageSekII: { schluessel, rundung? } | null }
//                         null = Schulschlüssel (korrekturen.js SCHULSCHLUESSEL_*); rundung "kaufmaennisch" = Punktgrenzen RUNDEN(Gesamt × %)
//
// Ab Version 9 (Sitzplan-Historie, Sitzregeln, Vorschlag – sensibel, nie auf dem Sitzplan oder in PDFs):
// sitzregeln[]      { id, art, personen[], kurs | null (= alle Kurse, in denen alle sind), optionen, aktiv, angelegt }
// sitzwuensche      { <Kurs-id>: { <Person-id>: { wuensche: [bis 3 ids], aus } } }
// sitzpaare         { "<a>|<b>": { verlauf: [{ datum, bewertung: "gut"|"neutral"|"schlecht", notiz }] } }
// sitzfixierungen   { "<Kurs-id>|<Raum-id>": [Platz-ids] }
// einstellungen.sitzplan { abwechslung: 0 | 1 | 2 }
// Die Sitzplan-Versionen bleiben unverändert; die Historie wird nur aus ihnen gelesen.
//
// Ab Version 10 (neue Anordnung der App – keine Datenänderung):
// einstellungen.start { notenImTracker: false }   Noten im Korrekturtracker der Startseite (Standard aus)
//
// Ab Version 11 (Klassenleitung – keine zweite Schülerliste):
// klassen[]     { id, schuljahr, bezeichnung, coLeitung, raum, farbe, angelegt, dienste: { liste, wechsel, reihenfolge,
//                 gemischt, ausgenommen, start, tausch } }  Mitglieder = Personen mit dieser Klassenangabe im Schuljahr
// gespraeche[]  { id, klasse, personen[], datum, art, teilnehmende, anlass, inhalt, vereinbarungen, wiedervorlage, erledigt, angelegt }
//
// Ab Version 12 (Übernahme aus Teacher Workspace – getrennt von den eigenen Daten, siehe tw.js):
// tw            { kurse: { <TW-Kurs-id>: { name, fach, stufe, farbe, aktiv, ziel, aus } },
//                 jahre: { <Schuljahr-id>: { schuljahr, raster, freieZeitenAktiv, stundenplaene{}, freieZeiten{},
//                          termine{}, ausfaelle{}, klassenarbeiten{} } },
//                 raeume: { "<Plan-id>|<Tag>-<Stunde>": Raum-id }, letzteUebernahme: { zeit, erstellt } | null,
//                 aufgaben: { korrekturen, wiedervorlagen, letzteUebergabe, stand: { <Aufgabe-id>: Aufgabe } } }
//               Eigene Ferien und Stundenpläne bleiben gespeichert; die zentrale Stundenabfrage entscheidet, was gilt.
//
// Ab Version 13:
// beobachtungsBibliothek  + Kategorie { id: "allgemein", fest } mit den festen Einträgen
//                           "bemerkung-positiv" (staerke) und "bemerkung-negativ" (entwicklung) für die Stempelleiste.
//
// Ab Version 14 (Bullet-Journal-Ansichten, Abhaklisten – nie Teil der Notenberechnung):
// listen[]                  { id, kurs | null, klasse | null, titel, frist, angelegt, spalten[{ id, titel, frist }],
//                             eintraege: { <Spalten-id>: { <Person-id>: { zustand, notiz } } } }  (nur Abweichungen von „offen“)
// einstellungen.journal     { auge: true = Ziffern/Farben ausgeblendet, offen: { <Kurs-id>: [Bereich-ids aufgeklappt] } }
// einstellungen.listenVorlagen [{ id, titel, spalten: [Kurztitel] }]
// (einstellungen.start.notenImTracker wird nicht mehr genutzt – das Auge ersetzt es.)
//
// Ab Version 15 (Farbkonzept aus Teacher Workspace, Sternen-Karte):
// kurse[].farbe, klassen[].farbe   Token "course-01" … "course-23" (Farbwerte nur in der Stil-Datei)
// leistungen[].eintraege[pid].benotet   Zeitpunkt der ersten Note/NB/nachschreiben (Reihenfolge der Sterne)
// leistungen[].korrektur.belohnung      freier Text der Sternen-Karte
// leistungen[].korrektur.anwesenheit    { <Person-id>: "m" (mitgeschrieben) | "f" (fehlt – nur ohne Unterrichtsstunde am Tag) }  (Format 28)
// leistungen[].korrektur.eingesammelt   Anzahl eingesammelter Arbeiten oder null
// unterricht[sj][k].eintraege[pid].verspaetet  true = kam zu spät (keine Fehlzeit, keine Note; Format 30)
// einstellungen.noten.fehlzeiten       { an, hinweis: 25, warnung: 50 }  Fehlzeiten-Warnung in % (Format 31)
// ziele                                [{ id, person, kurs, schuljahr, von, fuer, text, katalog, vereinbart, auswertung? }]  (Format 29)
// rueckmeldungen[…].entwicklung         [{ schluessel, text, an, gruppe }]  Auswahl „So hast du dich entwickelt“
// einstellungen.entwicklung             { saetze, ziele, bemerkungen, haeufig, quote }  eigene Katalogtexte
// leistungen[].korrektur.ohneNamen      [{ id, nr, merkmal, eintrag: { note, korrektur } }]  Arbeiten ohne Namen (zählen nicht)
// leistungen[].korrektur.verlauf        [{ id, art: "zugeordnet", person, zeit, arbeit, vorher, zurueck? }]  nur in der Korrektur sichtbar
// einstellungen.farbUmstellung          einmalige Liste der umgestellten Farben (wird nach dem Anzeigen entfernt)
//
// Ab Version 16 (Kursseite neu, Listen, Auslosen):
// listen[]        { id, kurs|klasse, art: abhaken|sonstige|eva|hausaufgaben, titel, datum, quartal, notiz, pos, angelegt,
//                   spalten[{ id, titel, datum, gewicht }], kategorien[{ id, name, farbe }], mehrfach,
//                   eintraege{ <Spalte>: { <Person>: { status, kategorien[], text } } } }   (leer = nicht gespeichert)
// kurse[].noten.bereiche  + { id: "eva", art: "eva" } – Note aus den EVA/Hausaufgaben-Listen (listen.erfuellung)
// zugehoerigkeiten[].niveau  "E" | "G" (Sek I, je Kurs)     personen[].nachteilsausgleich { an, notiz }
// kurse[].ohneErinnerung     true = keine Erinnerung „Stunde bewerten“ für diesen Kurs
// auslosen        { <Kurs-id>: { gezogen: [Person-ids] } }
// eigeneTermine[] (ab 20) { id, art: "noteneintragung", titel, datum, twId? } – twId = verknüpfter Termin aus Teacher Workspace
// notenrechner[]  (ab 18) Planungen des Notenrechners, siehe js/speicher/notenrechner.js – keine Schülerdaten
// einstellungen.kursseite  { sensibel: true }   (Auge im Reiter Schüler*innen)
//
// Eine einzelne Unterrichtsstunde wird eindeutig benannt durch Kurs + Datum + Stunde
// (siehe stundenKennung() in unterricht.js) – für Auftrag 4.
// ---------------------------------------------------------------------------

import { STANDARD_EINSTELLUNGEN, startBibliothek, allgemeinErgaenzen, katalogErgaenzen } from "./beobachtungsstart.js";
import { leererBereich } from "./tw.js";
import { ALTE_FARBEN, KURSFARBEN_WERTE, STANDARD_FARBE, kuerzelErgaenzen } from "./modell.js";

// Vorlagen für Abhaklisten (hier ohne weitere Abhängigkeiten, damit format.js schlank bleibt)
const zufallsId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
export const standardVorlagen = () => [
  { id: zufallsId(), art: "abhaken", titel: "Einverständnis + Geld", spalten: ["Einverständnis", "Geld"] },
  { id: zufallsId(), art: "abhaken", titel: "Mappe abgegeben", spalten: ["Mappe"] },
  { id: zufallsId(), art: "hausaufgaben", titel: "Hausaufgaben", spalten: ["HA 1"] },
  { id: zufallsId(), art: "eva", titel: "EVA", spalten: ["EVA 1"] },
  { id: zufallsId(), art: "sonstige", titel: "Gruppen", spalten: [], kategorien: ["Gruppe 1", "Gruppe 2", "Gruppe 3"] },
];
/** Abhakliste aus Auftrag 12 → Liste „Abhaken“ (offen → leer, abgegeben → ✓, verspätet → ✓ + „verspätet“, entfällt → leer + „entfällt“). */
function ausAbhaklisteAlt(alt) {
  const eintraege = {};
  for (const [sid, spalte] of Object.entries(alt.eintraege || {})) {
    eintraege[sid] = {};
    for (const [pid, a] of Object.entries(spalte || {})) {
      const neu = {};
      const texte = [];
      if (a.zustand === "abgegeben" || a.zustand === "verspaetet") neu.status = "ok";
      if (a.zustand === "verspaetet") texte.push("verspätet");
      if (a.zustand === "entfaellt") texte.push("entfällt");
      if (a.notiz) texte.push(a.notiz);
      if (texte.length) neu.text = texte.join(" · ");
      if (Object.keys(neu).length) eintraege[sid][pid] = neu;
    }
  }
  return { id: alt.id, kurs: alt.kurs || null, klasse: alt.klasse || null, art: "abhaken", titel: alt.titel, datum: alt.frist || null, quartal: null, notiz: "", angelegt: alt.angelegt || "", spalten: (alt.spalten || []).map((sp) => ({ id: sp.id, titel: sp.titel, datum: sp.frist || null, gewicht: 1 })), kategorien: [], eintraege };
}

/** Bereich „EVA / OLZ / Hausaufgaben“ der sonstigen Mitarbeit (Auftrag 14). */
export const EVA_BEREICH = (prozent = 0) => ({ id: "eva", name: "EVA / OLZ / Hausaufgaben", prozent, art: "eva", ausgeblendet: false });
/** Bereich „Sonstige Leistungen“ (Nachtrag 16.12.): Projekte, Präsentationen, Portfolios … – ein freier Bereich mit Kennzeichen. */
export const SONSTIGE_BEREICH = (prozent = 0) => ({ id: "sonstige", name: "Sonstige Leistungen", prozent, art: "frei", sonstige: true, ausgeblendet: false });
/** Leistungstypen der Startausstattung, die zu „Sonstige Leistungen“ gehören. */
export const SONSTIGE_TYPEN = ["projekt1", "praes1", "portfolio", "lesetagebuch", "plakat", "heft", "projekt2", "praes2", "protokoll"];

export const FORMAT_VERSION = 33;
export const STANDARD_SMILEY_PUNKTE = { "1": 14, "2": 11, "3": 8, "4": 5, "5": 2 };

export class FormatFehler extends Error {
  constructor(code) {
    super(code);
    this.name = "FormatFehler";
    this.code = code;
  }
}

export function neuerZustand(zeitpunkt) {
  const bibliothek = startBibliothek();
  return {
    formatVersion: FORMAT_VERSION,
    angelegt: zeitpunkt.toISOString(),
    geaendert: zeitpunkt.toISOString(),
    einstellungen: {
      autoSperreMinuten: 5,
      hinweisPunkt: false,
      blickrichtung: "vorne",
      erinnerungBewerten: { an: true, zeitraum: "heute" },
      leistungDarstellung: "smileys",
      noten: { halbe: "zugunsten", smileyPunkte: { ...STANDARD_SMILEY_PUNKTE }, leistungstypen: standardLeistungstypen(), klausuren: { LK1: true, LK2: true, GKS: true, GKM: false, AB3: true, AB4: true, AB5: true }, fehlzeiten: { an: true, hinweis: 25, warnung: 50 } },
      beobachtungen: { ...STANDARD_EINSTELLUNGEN },
      korrektur: { vorlageSekI: null, vorlageSekII: null },
      sitzplan: { abwechslung: 2 },
      start: { notenImTracker: false },
      journal: { auge: false, offen: {} },
      listenVorlagen: standardVorlagen(),
      tpu: { kuerzelImmer: false, gespraechAnzahl: false, zugeordnet: bibliothek.eintraege.filter((e) => e.text === "stört den Unterricht").map((e) => e.id) },
    },
    listen: [],
    notenSperren: {},
    rueckmeldungen: {},
    ziele: [],
    auslosen: {},
    notenrechner: [],
    eigeneTermine: [],
    sitzregeln: [],
    sitzwuensche: {},
    sitzpaare: {},
    sitzfixierungen: {},
    klassen: [],
    gespraeche: [],
    tw: leererBereich(),
    beobachtungsBibliothek: bibliothek,
    aktivesSchuljahr: null,
    schuljahre: [],
    kurse: [],
    personen: [],
    zugehoerigkeiten: [],
    raeume: [],
    sitzplaene: [],
    unterricht: {},
    leistungen: [],
    ueberschreibungen: {},
    zeugnis: {},
  };
}

// Schritt-für-Schritt-Umwandlungen: Schlüssel = alte Version.
const UMWANDLUNGEN = {
  // Version 1 → 2: Grunddaten kommen dazu. Alles Bisherige bleibt unverändert.
  1: (z) => ({
    ...z,
    formatVersion: 2,
    einstellungen: { hinweisPunkt: false, ...(z.einstellungen || {}) },
    aktivesSchuljahr: null,
    schuljahre: [],
    kurse: [],
    personen: [],
    zugehoerigkeiten: [],
  }),
  // Version 2 → 3: Räume und Sitzpläne kommen dazu, Kurse bekommen einen Standardraum.
  2: (z) => ({
    ...z,
    formatVersion: 3,
    einstellungen: { blickrichtung: "vorne", ...(z.einstellungen || {}) },
    kurse: (z.kurse || []).map((k) => ({ standardRaum: null, ...k })),
    raeume: [],
    sitzplaene: [],
  }),
  // Version 3 → 4: Unterrichtseinträge (Schnellbewertung, Fehlzeiten, Ausfälle) kommen dazu.
  3: (z) => ({
    ...z,
    formatVersion: 4,
    einstellungen: { erinnerungBewerten: { an: true, tage: 7 }, ...(z.einstellungen || {}) },
    unterricht: {},
  }),
  // Version 4 → 5: sieben Smiley-Stufen, vereinfachtes „fehlt“ und Notenverwaltung.
  4: (z) => {
    const alt = { "++": "1", "+": "2", o: "3", "-": "4", "--": "5", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "5" };
    const unterricht = {};
    for (const [sj, jahr] of Object.entries(z.unterricht || {})) {
      unterricht[sj] = {};
      for (const [kennung, e] of Object.entries(jahr)) {
        const eintraege = {};
        for (const [pid, p] of Object.entries(e.eintraege || {})) {
          const neu = { ...p };
          if (neu.leistung !== undefined) neu.leistung = alt[neu.leistung] || String(neu.leistung);
          // entschuldigt/unentschuldigt → „fehlt“; Verspätungen entfallen (eine Leistung bleibt erhalten)
          if (neu.anwesenheit === "e" || neu.anwesenheit === "u") {
            neu.anwesenheit = "f";
            delete neu.leistung;
          } else delete neu.anwesenheit;
          delete neu.minuten;
          if (Object.keys(neu).length) eintraege[pid] = neu;
        }
        unterricht[sj][kennung] = { ...e, eintraege };
      }
    }
    const darstellung = z.einstellungen && z.einstellungen.leistungDarstellung === "symbole" ? "ziffern" : "smileys";
    return {
      ...z,
      formatVersion: 5,
      einstellungen: { ...(z.einstellungen || {}), leistungDarstellung: darstellung, noten: { halbe: "zugunsten", smileyPunkte: { ...STANDARD_SMILEY_PUNKTE } } },
      kurse: (z.kurse || []).map((k) => ({ ...k, noten: k.noten || standardNoten(k) })),
      unterricht,
      leistungen: [],
      ueberschreibungen: {},
      zeugnis: {},
    };
  },
  // Version 5 → 6: fünf Smiley-Stufen. Zwischenstufen in den Einträgen bleiben unverändert (die
  // Lehrkraft entscheidet in der App); nur die Punkte-Einstellung für 2–3 und 3–4 entfällt.
  5: (z) => {
    const noten = { ...((z.einstellungen || {}).noten || {}) };
    if (noten.smileyPunkte) {
      noten.smileyPunkte = { ...noten.smileyPunkte };
      delete noten.smileyPunkte["2-3"];
      delete noten.smileyPunkte["3-4"];
    }
    return { ...z, formatVersion: 6, einstellungen: { ...(z.einstellungen || {}), noten } };
  },
  // Version 6 → 7: pädagogische Beobachtungen. Bibliothek mit Startausstattung, falls noch keine da ist.
  // Unterrichtseinträge, Noten und alles andere bleiben unverändert.
  6: (z) => ({
    ...z,
    formatVersion: 7,
    einstellungen: { ...(z.einstellungen || {}), beobachtungen: { ...STANDARD_EINSTELLUNGEN, ...((z.einstellungen || {}).beobachtungen || {}) } },
    beobachtungsBibliothek: z.beobachtungsBibliothek || startBibliothek(),
  }),
  // Version 7 → 8: Korrekturtracker. Nur leere Vorlagen für den Notenschlüssel; Leistungen und Noten bleiben unverändert.
  7: (z) => ({
    ...z,
    formatVersion: 8,
    einstellungen: { ...(z.einstellungen || {}), korrektur: { vorlageSekI: null, vorlageSekII: null, ...((z.einstellungen || {}).korrektur || {}) } },
  }),
  // Version 8 → 9: Sitzregeln, Wünsche, Paarbewertungen, Fixierungen. Sitzplan-Versionen bleiben unverändert.
  8: (z) => ({
    ...z,
    formatVersion: 9,
    einstellungen: { ...(z.einstellungen || {}), sitzplan: { abwechslung: 2, ...((z.einstellungen || {}).sitzplan || {}) } },
    sitzregeln: z.sitzregeln || [],
    sitzwuensche: z.sitzwuensche || {},
    sitzpaare: z.sitzpaare || {},
    sitzfixierungen: z.sitzfixierungen || {},
  }),
  // Version 9 → 10: nur die Einstellung für die neue Startseite; alle Daten bleiben unverändert.
  9: (z) => ({ ...z, formatVersion: 10, einstellungen: { ...(z.einstellungen || {}), start: { notenImTracker: false, ...((z.einstellungen || {}).start || {}) } } }),
  // Version 10 → 11: Klassenleitung. Nur leere Listen; alle Daten bleiben unverändert.
  10: (z) => ({ ...z, formatVersion: 11, klassen: z.klassen || [], gespraeche: z.gespraeche || [] }),
  // Version 11 → 12: leerer Bereich für Teacher Workspace; alle Daten bleiben unverändert.
  11: (z) => ({ ...z, formatVersion: 12, tw: z.tw || leererBereich() }),
  // Version 12 → 13: zwei feste Bemerkungen (+ / −) für die Stempelleiste in der Kategorie „Allgemein“.
  // Alle anderen Kurzbeobachtungen, Beobachtungen und Daten bleiben unverändert.
  12: (z) => ({ ...z, formatVersion: 13, beobachtungsBibliothek: allgemeinErgaenzen(z.beobachtungsBibliothek || startBibliothek()) }),
  // Version 13 → 14: Bullet-Journal-Ansichten. Leere Abhaklisten, Vorlagen, Merk-Zustand für Auge und Aufklappen.
  // Noten, Bewertungen und Korrekturen bleiben unverändert (der Tracker liest sie nur).
  13: (z) => ({
    ...z,
    formatVersion: 14,
    listen: z.listen || [],
    einstellungen: { ...(z.einstellungen || {}), journal: { auge: false, offen: {}, ...((z.einstellungen || {}).journal || {}) }, listenVorlagen: (z.einstellungen || {}).listenVorlagen || standardVorlagen() },
  }),
  // Version 14 → 15: Farbkonzept aus Teacher Workspace. Kurs- und Klassenfarben werden zu Tokens (course-01 …),
  // jeweils die ähnlichste der 23 Farben. Die Zuordnung wird einmal angezeigt (einstellungen.farbUmstellung).
  14: (z) => {
    const token = (f) => (KURSFARBEN_WERTE[f] ? f : ALTE_FARBEN[f] || STANDARD_FARBE);
    const umstellung = [];
    const kurse = (z.kurse || []).map((k) => {
      const neu = token(k.farbe);
      if (k.farbe !== neu) umstellung.push({ art: "kurs", id: k.id, alt: k.farbe || "", neu });
      return { ...k, farbe: neu };
    });
    const klassen = (z.klassen || []).map((k) => {
      const neu = token(k.farbe);
      if (k.farbe !== neu) umstellung.push({ art: "klasse", id: k.id, alt: k.farbe || "", neu });
      return { ...k, farbe: neu };
    });
    return { ...z, formatVersion: 15, kurse, klassen, einstellungen: { ...(z.einstellungen || {}), farbUmstellung: umstellung.length ? umstellung : undefined } };
  },
  // Version 15 → 16: Listen (Auftrag 14). Abhaklisten aus Auftrag 12 werden ohne Verlust zu „Abhaken“-Listen;
  // jeder Kurs bekommt den Bereich „EVA / OLZ / Hausaufgaben“ mit 0 % (keine vorhandene Note ändert sich).
  15: (z) => ({
    ...z,
    formatVersion: 16,
    listen: (z.listen || []).map((l, i) => (l.art ? l : { ...ausAbhaklisteAlt(l), pos: i })),
    kurse: (z.kurse || []).map((k) => (k.noten && !(k.noten.bereiche || []).some((b) => b.art === "eva") ? { ...k, noten: { ...k.noten, bereiche: [...(k.noten.bereiche || []), EVA_BEREICH(0)] } } : k)),
    auslosen: z.auslosen || {},
    einstellungen: { ...(z.einstellungen || {}), listenVorlagen: ((z.einstellungen || {}).listenVorlagen || standardVorlagen()).map((v) => ({ art: "abhaken", ...v })) },
  }),
  // Version 16 → 17: Kurs-Kürzel (Auftrag 15). Jeder Kurs bekommt einen änderbaren Vorschlag („8A E“), ohne Doppelte je Schuljahr.
  // Neu an Unterrichtseinträgen (nur bei Bedarf): abgeschlossen: true („Stunde abschließen“).
  16: (z) => ({ ...z, formatVersion: 17, kurse: kuerzelErgaenzen(z.kurse || []) }),
  // Version 17 → 18: Notenrechner – gespeicherte Bepunktungs-Planungen (ohne Schülerdaten).
  17: (z) => ({ ...z, formatVersion: 18, notenrechner: z.notenrechner || [] }),
  // Version 18 → 19: Erinnerung „Wie lief's heute?“ ersetzt „Stunde bewerten“. Die alte Auswahl 3/7/14 Tage entfällt,
  // an/aus bleibt, Zeitraum wird „nur heute“. Bewertungen, Zwischenstände und Ausfälle bleiben unberührt.
  18: (z) => {
    const alt = (z.einstellungen || {}).erinnerungBewerten || {};
    return { ...z, formatVersion: 19, einstellungen: { ...(z.einstellungen || {}), erinnerungBewerten: { an: alt.an !== false, zeitraum: "heute" } } };
  },
  // Version 19 → 20 (Auftrag 16): eigene Termine (nur Art „Noteneintragung“), Tischformen im Raum (Standard „rechteckig“),
  // Word-Einstellungen. Nichts Vorhandenes wird verändert.
  19: (z) => ({ ...z, formatVersion: 20, eigeneTermine: z.eigeneTermine || [] }),
  // Version 20 → 21: Ausfälle aus Teacher Workspace (sperrende Termine) sind nur voreingestellt; neu am Unterrichtseintrag
  // „stattgefunden: true“ = meine Entscheidung „Doch stattgefunden“ (wird von Übernahmen nie überschrieben). Nichts zu ändern.
  20: (z) => ({ ...z, formatVersion: 21 }),
  // Version 21 → 22 (Nachtrag „Eingabemaske beim Kurs anlegen“): kurse[].egDifferenzierung (true/false) –
  // Kurs mit E-/G-Differenzierung (nur Sek I). Kurse, in denen schon jemand E oder G hat, bekommen true,
  // damit nichts verschwindet. Elternmails stehen weiter in personen[].kontakte[].email (kein neues Feld).
  21: (z) => {
    const mitNiveau = new Set((z.zugehoerigkeiten || []).filter((x) => x.niveau).map((x) => x.kurs));
    return { ...z, formatVersion: 22, kurse: (z.kurse || []).map((k) => ({ ...k, egDifferenzierung: k.egDifferenzierung === true || mitNiveau.has(k.id) })) };
  },
  // Version 22 → 23 (Nachtrag TPU): neues Fach unterricht[sj][kennung].tpu (entsteht erst beim ersten Eintrag) und
  // einstellungen.tpu { kuerzelImmer, gespraechAnzahl, saetze, zugeordnet }. „Zu TPU gehörend“ wird vorab die
  // Bemerkung „stört den Unterricht“ markiert (keine Doppelzählung). Vorhandene Daten bleiben unverändert.
  22: (z) => {
    const eintraege = ((z.beobachtungsBibliothek || {}).eintraege || []).filter((e) => /^stört den unterricht$/i.test(String(e.text || "").trim()));
    const alt = (z.einstellungen || {}).tpu || {};
    return { ...z, formatVersion: 23, einstellungen: { ...(z.einstellungen || {}), tpu: { kuerzelImmer: false, gespraechAnzahl: false, ...alt, zugeordnet: Array.isArray(alt.zugeordnet) ? alt.zugeordnet : eintraege.map((e) => e.id) } } };
  },
  // Version 23 → 24 (Nachtrag E-Mail-Verteiler): personen[].schuelermail (optional, z. B. Schuladresse) und
  // personen[].kontakte[].nichtVerteiler (Elternkontakt nie in den Verteiler). Nichts Vorhandenes ändert sich.
  23: (z) => ({
    ...z,
    formatVersion: 24,
    personen: (z.personen || []).map((p) => ({ ...p, schuelermail: p.schuelermail || "", kontakte: (p.kontakte || []).map((c) => ({ ...c, nichtVerteiler: !!c.nichtVerteiler })) })),
  }),
  // Version 24 → 25 (Nachtrag „Note eingetragen“ · Rückmeldung): z.notenSperren { <Kurs>: { <Zeitraum>: { <Person>: Sperre } } }
  // (siehe speicher/notensperre.js), z.rueckmeldungen { "<Person>|<Kurs>|<Zeitraum>": Auswahl } (speicher/rueckmeldung.js),
  // Rückmeldesätze an den Bibliothekseinträgen (rmSatz, rmTipp) aus dem Startkatalog. Nichts Vorhandenes geht verloren.
  24: (z) => ({
    ...z,
    formatVersion: 25,
    notenSperren: z.notenSperren || {},
    rueckmeldungen: z.rueckmeldungen || {},
    beobachtungsBibliothek: katalogErgaenzen(z.beobachtungsBibliothek),
  }),
  // Version 25 → 26 (Nachtrag Leistungstypen · Merkmale · Belegung): Belegung „Schriftlich“ → GKS, „Mündlich“ → GKM
  // (auch „S“ → GKS, „M“ → GKM). LK1, LK2, AB3, AB4 bleiben. Leistungstypen (Startausstattung) und „schreibt Klausuren“
  // je Belegung in einstellungen.noten. Wer schreibt Klausuren: wie bisher (alle außer GKM). Nichts geht verloren.
  25: (z) => {
    const neu = { Schriftlich: "GKS", S: "GKS", Mündlich: "GKM", M: "GKM" };
    const noten = (z.einstellungen || {}).noten || {};
    return {
      ...z,
      formatVersion: 26,
      zugehoerigkeiten: (z.zugehoerigkeiten || []).map((zu) => (zu.belegung && neu[zu.belegung] ? { ...zu, belegung: neu[zu.belegung] } : zu)),
      einstellungen: { ...(z.einstellungen || {}), noten: { ...noten, leistungstypen: noten.leistungstypen || standardLeistungstypen(), klausuren: noten.klausuren || { LK1: true, LK2: true, GKS: true, GKM: false, AB3: true, AB4: true, AB5: true } } },
    };
  },
  // Version 26 → 27 (Nachtrag zweite Klasse): klassen[].rolle („leitung“ | „co“) und klassen[].archiviert.
  // Vorhandene Klassen: Rolle Klassenleitung, nicht archiviert – sonst unverändert.
  26: (z) => ({ ...z, formatVersion: 27, klassen: (z.klassen || []).map((k) => ({ ...k, rolle: k.rolle === "co" ? "co" : "leitung", archiviert: !!k.archiviert })) }),
  // Version 27 → 28 (Nachtrag 11.12.): Korrekturen bekommen anwesenheit {}, ohneNamen [], verlauf [], eingesammelt null.
  // Rein ergänzend – vorhandene Noten, Punkte und Angaben bleiben unverändert.
  27: (z) => ({
    ...z,
    formatVersion: 28,
    leistungen: (z.leistungen || []).map((l) =>
      l.korrektur ? { ...l, korrektur: { anwesenheit: {}, ohneNamen: [], verlauf: [], eingesammelt: null, ...l.korrektur } } : l
    ),
  }),
  // Version 28 → 29 (Nachtrag 13.12.): vereinbarte Ziele (ziele []) und eigene Texte für Entwicklung/Ziele
  // (einstellungen.entwicklung {}). Rein ergänzend – vorhandene Rückmeldungen bleiben unverändert.
  28: (z) => ({ ...z, formatVersion: 29, ziele: z.ziele || [], einstellungen: { ...(z.einstellungen || {}), entwicklung: (z.einstellungen || {}).entwicklung || {} } }),
  // Version 29 → 30 (Nachtrag 15.12.): Verspätung „V“ je Stunde (unterricht[sj][kennung].eintraege[pid].verspaetet = true).
  // Neue, optionale Angabe – vorhandene Daten bleiben unverändert.
  29: (z) => ({ ...z, formatVersion: 30 }),
  // Version 30 → 31 (Nachtrag 16.12.): Einstellung „Fehlzeiten-Warnung“ (einstellungen.noten.fehlzeiten).
  30: (z) => ({
    ...z,
    formatVersion: 31,
    einstellungen: { ...(z.einstellungen || {}), noten: { ...((z.einstellungen || {}).noten || {}), fehlzeiten: { an: true, hinweis: 25, warnung: 50, ...(((z.einstellungen || {}).noten || {}).fehlzeiten || {}) } } },
  }),
  // Version 31 → 32 (Nachtrag 16.12.): Bereich „Sonstige Leistungen“ in jedem Kurs (mit 0 % – keine Note ändert sich;
  // ein vorhandener Bereich gleichen Namens wird gekennzeichnet). Leistungstypen der Startausstattung (Projekt,
  // Präsentation, Portfolio …) zeigen auf „sonstige“. Vorhandene Leistungen bleiben in ihrem Bereich.
  31: (z) => {
    const noten = (z.einstellungen || {}).noten || {};
    return {
      ...z,
      formatVersion: 32,
      kurse: (z.kurse || []).map((k) => {
        if (!k.noten || (k.noten.bereiche || []).some((b) => b.sonstige)) return k;
        const bereiche = k.noten.bereiche || [];
        const gleich = bereiche.find((b) => b.art === "frei" && String(b.name || "").trim().toLocaleLowerCase("de") === "sonstige leistungen");
        if (gleich) return { ...k, noten: { ...k.noten, bereiche: bereiche.map((b) => (b === gleich ? { ...b, sonstige: true } : b)) } };
        const neu = SONSTIGE_BEREICH(0);
        if (bereiche.some((b) => b.id === neu.id)) neu.id = "sonstige-" + zufallsId();
        const evaPos = bereiche.findIndex((b) => b.art === "eva");
        const liste = [...bereiche];
        liste.splice(evaPos < 0 ? liste.length : evaPos, 0, neu);
        return { ...k, noten: { ...k.noten, bereiche: liste } };
      }),
      einstellungen: {
        ...(z.einstellungen || {}),
        noten: { ...noten, ...(noten.leistungstypen ? { leistungstypen: noten.leistungstypen.map((t) => (t.fest && SONSTIGE_TYPEN.includes(t.id) && t.bereich === "somi" ? { ...t, bereich: "sonstige" } : t)) } : {}) },
      },
    };
  },
  // Version 32 → 33 (Nachtrag 17.12.): „Keine Bewertung nötig“ (keineBewertung: true) → ohneBewertung { grund: "", text: "",
  // behalten: false } – wie bisher zählt die Stunde nicht für die Mitarbeit, Einträge bleiben gespeichert. Korrekturen:
  // abgeschlossen === true bedeutet ab jetzt „im Archiv“ (keine Datenänderung nötig).
  32: (z) => ({
    ...z,
    formatVersion: 33,
    unterricht: Object.fromEntries(
      Object.entries(z.unterricht || {}).map(([sj, jahr]) => [
        sj,
        Object.fromEntries(
          Object.entries(jahr || {}).map(([kennung, e]) => {
            if (!e || !e.keineBewertung) return [kennung, e];
            const { keineBewertung, ...rest } = e;
            return [kennung, { ...rest, ohneBewertung: { grund: "", text: "", behalten: false } }];
          })
        ),
      ])
    ),
  }),
};

/** Leistungstypen (Startausstattung). bereich: "schriftlich" | "somi" (Tests) | "sonstige"; stufe: "I" | "II". */
export function standardLeistungstypen() {
  const typ = (id, name, stufe, bereich, gewicht = 1) => ({ id, name, stufe, bereich: bereich === "somi" && SONSTIGE_TYPEN.includes(id) ? "sonstige" : bereich, gewicht, ausgeblendet: false, fest: true });
  return [
    typ("ka", "Klassenarbeit", "I", "schriftlich"),
    typ("test", "Test", "I", "somi"),
    typ("voka", "Vokabeltest", "I", "somi"),
    typ("lzk", "Lernzielkontrolle", "I", "somi"),
    typ("projekt1", "Projekt", "I", "somi", 2),
    typ("praes1", "Präsentation/Referat", "I", "somi"),
    typ("portfolio", "Portfolio", "I", "somi", 2),
    typ("lesetagebuch", "Lesetagebuch", "I", "somi"),
    typ("plakat", "Plakat", "I", "somi"),
    typ("heft", "Heftführung", "I", "somi"),
    typ("sonst1", "Sonstiges", "I", "somi"),
    typ("klausur", "Klausur", "II", "schriftlich"),
    typ("facharbeit", "Facharbeit", "II", "schriftlich", 1),
    typ("projekt2", "Projekt", "II", "somi", 2),
    typ("praes2", "Präsentation/Referat", "II", "somi"),
    typ("protokoll", "Protokoll", "II", "somi"),
    typ("sonst2", "Sonstiges", "II", "somi"),
  ];
}

/** Standard-Notenvorlage eines Kurses (Abschnitt 2 von Auftrag 5). */
export function standardNoten(kurs) {
  const sekII = ["EF", "Q1", "Q2"].includes(kurs.jahrgang);
  const zufall = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
  return {
    schriftlich: !sekII && kurs.kursart === "Nebenfach" ? 0 : 50,
    jahr: "hj2",
    bereiche: [
      { id: "muendlich", name: "Mündliche Mitarbeit", prozent: 50, art: "muendlich", ausgeblendet: false },
      { id: zufall(), name: "Tests", prozent: 15, art: "frei", ausgeblendet: false },
      SONSTIGE_BEREICH(15),
      EVA_BEREICH(20),
    ],
  };
}

export function aufAktuellenStand(zustand) {
  if (!zustand || typeof zustand !== "object" || typeof zustand.formatVersion !== "number") throw new FormatFehler("UNGUELTIG");
  if (zustand.formatVersion > FORMAT_VERSION) throw new FormatFehler("NEUERES_FORMAT");
  let z = zustand;
  while (z.formatVersion < FORMAT_VERSION) {
    const umwandeln = UMWANDLUNGEN[z.formatVersion];
    if (!umwandeln) throw new FormatFehler("UNGUELTIG");
    z = umwandeln(structuredClone(z));
  }
  return z;
}

/** Kurze Übersicht für die Vorschau beim Wiederherstellen (nur Anzahlen, keine Namen). */
export function zusammenfassung(zustand) {
  const aktiv = (zustand.schuljahre || []).find((s) => s.id === zustand.aktivesSchuljahr);
  return [
    ["Schuljahre", String((zustand.schuljahre || []).length) + (aktiv ? ` (aktiv: ${aktiv.name})` : "")],
    ["Kurse", String((zustand.kurse || []).length)],
    ["Schülerinnen und Schüler", String((zustand.personen || []).length)],
    ["Räume", String((zustand.raeume || []).filter((r) => !r.geloescht).length)],
    ["Sitzpläne", String((zustand.sitzplaene || []).length)],
    ["Einzelleistungen", String((zustand.leistungen || []).length)],
    ["Sitzregeln und Wünsche", String((zustand.sitzregeln || []).length + Object.values(zustand.sitzwuensche || {}).reduce((n, k) => n + Object.keys(k).length, 0))],
    ["Meine Klassen und Gespräche", `${(zustand.klassen || []).length} Klassen · ${(zustand.gespraeche || []).length} Gespräche`],
    ["Teacher Workspace", (() => {
      const tw = zustand.tw || {};
      const verkn = Object.values(tw.kurse || {}).filter((k) => k.ziel).length;
      return tw.letzteUebernahme ? `${verkn} verknüpfte Kurse · zuletzt übernommen am ${String(tw.letzteUebernahme.zeit).slice(8, 10)}.${String(tw.letzteUebernahme.zeit).slice(5, 7)}.` : "noch nichts übernommen";
    })()],
    ["Abhaklisten", String((zustand.listen || []).length)],
    ["Korrekturen", String((zustand.leistungen || []).filter((l) => l.korrektur).length)],
    ["Beobachtungen", String(Object.values(zustand.unterricht || {}).reduce((n, jahr) => n + Object.values(jahr).reduce((a, e) => a + Object.values(e.beobachtungen || {}).reduce((c, l) => c + l.length, 0), 0), 0))],
    ["Bewertete Stunden", String(Object.values(zustand.unterricht || {}).reduce((n, jahr) => n + Object.values(jahr).filter((e) => e.eintraege && Object.keys(e.eintraege).length).length, 0))],
    ["Datenformat", `Version ${zustand.formatVersion}`],
  ];
}
