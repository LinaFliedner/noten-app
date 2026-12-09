# Noten-App

Eine Web-App für Lehrkräfte: Kurse, Schüler, Noten und Beobachtungen – **nur auf dem eigenen Gerät** und **verschlüsselt** gespeichert.

- Keine Cloud, kein Server, keine Statistik-Dienste. Die App lädt nichts aus dem Internet nach.
- Gedacht für das iPad (als App auf dem Home-Bildschirm), läuft aber auch in Safari auf dem Mac.
- Die Daten auf iPad und Mac sind getrennt. Es gibt keinen Abgleich.

Adresse: **https://linafliedner.github.io/noten-app/**

## Auf dem iPad installieren

1. Die Adresse oben in **Safari** öffnen.
2. Oben auf das **Teilen-Symbol** tippen (Quadrat mit Pfeil nach oben).
3. **„Zum Home-Bildschirm“** wählen und bestätigen.
4. Die App ab jetzt **immer über das neue Symbol** öffnen und dort einrichten.

Wichtig: Die App auf dem Home-Bildschirm hat einen eigenen, dauerhaften Speicher. Daten, die im normalen Safari-Tab eingegeben werden, sind dort nicht zu sehen.

## Aufbau der App (ab 0.9.0)

Seitenleiste in drei Gruppen:
- **Unterricht:** Startseite (Wochenstundenplan, „Heute“, Korrekturtracker, Geburtstage und Wiedervorlagen), Kalender (Monat/Woche, nur Anzeige), Klassenleitung (meine Klassen einzeln), alle Kurse direkt (Kursseite mit den Reitern Schüler*innen · Noten (Sternen-Karten + Tracker | Tabelle) · Listen · Auslosen · Sitzplan · Einstellungen), „＋ Kurs“, Schnellbewertung.
- **Werkzeuge:** Notenrechner (folgt), Sitzplangenerator (Sitzpläne, Räume, Vorschlag, Regeln, Historie), Arbeitszeiterfassung (folgt).
- **Einstellungen:** Schülerverwaltung, Schuljahre und Ferien, Stundenplan, Beobachtungen, Schnellbewertung, Teacher Workspace, Sicherheit und Sicherung.

Die Schülerseite ist eine Notengespräch-Seite (Gesamtnote mit Teilnoten, Smiley-Zeitleiste, Klassenarbeiten mit Notenspiegel ohne Namen, Beobachtungen) mit „Gesprächsansicht“ (nur ansehen, interne Bereiche ausgeblendet, beim Verlassen wieder aus).

## Was die App kann (Stand 0.29.0)

- **Schuljahre** mit zwei Halbjahren, Ferien und freien Tagen. Genau ein Schuljahr ist aktiv; frühere Schuljahre bleiben im Archiv lesbar. Einzelne Kurse lassen sich zusätzlich archivieren (Kurs → Einstellungen) und wieder aktivieren; zentrale Prüfung `kursNurLesen` / `pruefeKursBeschreibbar` in `modell.js`.
- **Kurse** (Sek I und Sek II) mit Kursart, Kursfarbe und – in Sek II – Belegung (LK1, LK2, AB3, AB4, Schriftlich, Mündlich).
- **Schülerverwaltung**: jede Person nur einmal, Klasse pro Schuljahr, Anlegen einzeln, per eingefügter Liste oder CSV-Datei (mit Vorschau und Erkennung von Doppelten).
- **Stundenplan**: festes Wochenraster Mo–Fr mit „gültig ab“. Eine zentrale Abfrage (`js/speicher/unterricht.js`) beantwortet „Welche Stunden habe ich an Tag X?“.
- Sensible Angaben und Kontakte sind auf der Schülerseite zugeklappt und erscheinen nie in Listen.
- **Räume** (für alle Schuljahre) mit Einzel- und Doppeltischen, Gruppentischen und Lehrerpult; jeder Platz hat eine feste Kennung.
- **Sitzpläne** pro Kurs und Raum, mit Versionen. Eine zentrale Funktion (`js/speicher/sitzplan.js`, `sitzplanFuer`) beantwortet „Welcher Sitzplan gilt?“; eine Darstellung (`js/ansichten/sitzplanansicht.js`) zeigt ihn überall gleich an. Gespeichert wird nur bei „Sitzplan speichern“ / „Raum speichern“.
- **Schnellbewertung** mit fünf Stufen (1 · 2 · 3 · 4 · 5) als Smileys oder Ziffern, „fehlt“ (graues X), „Material fehlt“, Ausfall. Gespeichert wird einmal pro Tipp, mit Rückgängig. Fehlzeiten selbst werden in Untis geführt.
- **Verlauf** pro Kurs, „Mitarbeit“ auf der Schülerseite, Erinnerung „Stunde bewerten“ im gemeinsamen Erinnerungs-Pop-up.
- **Noten**: Einzelleistungen, Bereiche und Gewichtungen pro Kurs, Sek I mit Tendenzen, Sek II in Punkten, mündliche Note direkt aus der Schnellbewertung, Überschreiben mit ✎, Zeugnisvorschlag, PDF über die Druckfunktion. Eine zentrale Berechnung: `js/speicher/noten.js`. Leere Noten zählen nie als 6 bzw. 0 Punkte.
- **Beobachtungen** (Arbeits- und Sozialverhalten): eigene Bibliothek mit Kategorien, Stärken (＋) und Entwicklungsbereichen (△); Erfassung in der Schnellbewertung über „Beobachtung ＋“, auch für mehrere Personen gleichzeitig (in der Stempelleiste als Bemerkung ＋/△, langes Drücken = ganzer Tisch); Übersicht auf der Schülerseite (zugeklappt) und pro Kurs; Feedbackbögen als PDF (eine Person oder ganzer Kurs). Beobachtungen sind keine Leistung und fließen nie in Noten ein. Eine zentrale Auswertung: `js/speicher/beobachtungen.js`. Keine KI, keine Textgenerierung.
- **Korrekturtracker**: Eine Korrektur ist die schriftliche Leistung aus der Notenverwaltung plus Korrekturdaten (keine Kopie, Noten nur an einer Stelle). Stände offen · angefangen · korrigiert · fehlt – nachschreiben · NB; Sek II nur mit schriftlicher Belegung; Stapelreihenfolge; optional Aufgabenpunkte mit Notenschlüssel (Vorlagen Sek I / Sek II); Rückgabetermin mit Tempo-Hinweis; Übersicht, Startseiten-Karte, Nachschreiber; Ergebnisse als PDF. Zentrale Funktionen: `js/speicher/korrekturen.js`.
- **Sitzplan-Historie, Sitzregeln und Vorschlag**: Historie aus den gespeicherten Versionen (keine zweite Speicherung), Sitzpaare bewerten, frühere Sitznachbarn auf der Schülerseite; harte Regeln, pädagogische Empfehlungen und Wünsche (bis 3, gegenseitige stärker) mit strenger Rangfolge; Stecknadel zum Fixieren; Vorschlag im Hintergrund (Web Worker) mit Erklärung, „Neuer Vorschlag“ und „Zurück“. Sensibel: nie auf dem Sitzplan, in der Schnellbewertung, in Listen oder PDFs. Zentral: `js/speicher/nachbarn.js` (Nachbarschaft), `js/speicher/sitzvorschlag.js` (Regelprüfung und Vorschlag).
- **Klassenleitung**: mehrere Klassen pro Schuljahr; Mitglieder aus der Klassenangabe der Personen (keine zweite Liste); Klassenliste mit Geburtstagen, Kontakten und PDF mit Abhak-Spalten; Gesprächsnotizen mit Vereinbarungen und Wiedervorlage; Notenüberblick in allen eigenen Kursen; Klassendienste mit automatischem Wechsel, Ferienpause, Ausnahmen, Tausch und PDF. Zentral: `js/speicher/klassen.js`.
- **Übernahme aus Teacher Workspace**: Stundenraster, Stundenpläne (mit „gültig ab“), Ferien und freie Tage, Termine, Ausfälle und Klassenarbeitstermine – nur per Datei oder Zwischenablage im Austauschformat „tw-noten-austausch“ Version 1, keine Verbindung über das Internet. Prüfen → Kurse zuordnen (dauerhaft, mit Vorschlägen) → Vorschau mit Zählern → Sicherungspunkt → Übernahme. Übernommene Daten liegen getrennt (`z.tw`, mit Teacher-Workspace-IDs); dieselbe Datei zweimal ändert nichts. Schüler, Noten, Bewertungen, Beobachtungen, Sitzpläne und Korrekturen werden nie verändert. Die zentrale Stundenabfrage berücksichtigt alles; „Ist die Stunde ausgefallen?“ steht an einer Stelle (`istAusgefallen`). Zentral: `js/speicher/tw.js`.
- **Stempelleiste** in der Schnellbewertung („Stempel zuerst“): fünf Smileys, fehlt, Material fehlt, Bemerkung positiv (＋) und negativ (△) – Antippen öffnet die Auswahl nur der Stärken bzw. Entwicklungsbereiche (oder „ohne Text“), die gewählte steht am Stempel –, Radierer, Rückgängig; Zähler je Stempel; kein Erklär-Band. Langes Drücken auf einen Smiley-Stempel: „Allen ohne Smiley geben“; auf einen Tisch: ganzer Tisch. ＋/△ sind feste Einträge der Kategorie „Allgemein“ (umbenennen/ausblenden möglich, nicht löschbar; im Feedbackbogen zunächst abgewählt). Pop-up, Liste und Leiste nutzen dieselbe Logik: `js/speicher/stempel.js`. Rechts (quer, Mac) bzw. unten (hochkant).
- **Seitenleiste**: „Kurse“ als Klappmenü (Zustand auf dem Gerät gemerkt), zugeklappt mit „· jetzt …“.
- **Bullet-Journal-Ansichten** (eine gemeinsame Darstellung: `js/funktionen/journal.js` – Raster, Punkt in Smiley-Farben, Kästchen, Kopf mit Textmarker und Wimpelkette, Auge):
  - **Korrekturtracker als Sternen-Karte** (Startseite und Kopf der Korrekturansicht, `js/funktionen/korrekturtracker.js`): ein Stern pro Arbeit, füllt sich der Reihe nach (Zeitpunkt der Noteneingabe), Pop-up „Wer ist fertig?“ → Note bzw. Aufgabenpunkte, Rückgabe- und Belohnungszeile, „geschafft!“; höchstens 3 Karten nebeneinander. Ab 0.17.0 auf Startseite und im Reiter Noten als kleine **Vorschau-Karten** (`korrekturVorschau`, ohne Namen und Noten); Antippen öffnet die große Karte als Pop-up (`korrekturGross`), die genau so hoch ist wie ihr Inhalt. Fertige Korrekturen blass mit „geschafft ✓“ dahinter.
  - **Startseite (0.17.0):** Woche als kompaktes Raster (jede Stunde ein eigenes Feld mit dem **Kurs-Kürzel**, max. 5 Zeichen, Vorschlag `kuerzelVorschlag` in `modell.js`), Heute als Bullet-Journal-Liste mit Kreis-Symbolen und Blitz-Knopf. Der Stundenstatus offen · angefangen · eingetragen · ausgefallen kommt nur aus `stundenStatus` / `bewertungsStand` in `bewertung.js` (auch für die Erinnerung). Schnellbewertung: „Zwischenstand gespeichert · x von y“, „Stunde abschließen“ / „Stunde wieder öffnen“ (Feld `abgeschlossen`).
  - **Seitenleiste scrollbar · zweite Klasse (0.29.0):** Seitenleiste mit festem Kopf (Logo, Sicherungsstern, Schuljahr) und Fuß („Jetzt sperren“), mittlerer Bereich scrollt unabhängig (`.navigation`, dezente 4-px-Leiste beim Scrollen, Verlauf unten); Werkzeuge, Einstellungen und Klassenleitung auf-/zuklappbar und auf dem Gerät gemerkt (`seitenleiste-gruppe-*`, `seitenleiste-klassen`); Scrollposition gemerkt (`seitenleiste-scroll`), aktiver Eintrag beim Öffnen sichtbar. Klassenleitung: eine Klasse „Klassenleitung 7B“ + „＋ Klasse“, ab zwei aufklappbar; „＋ Klasse“ mit Name, Farbe, Schuljahr, Rolle (Klassenleitung/Co-Klassenleitung, `klassen[].rolle`), danach „Wer ist in der Klasse?“ (dieselbe Maske, `kursliste.zeilenAusKlasse` / `maskeSpeichernKlasse`; Mitglieder über die Klassenangabe, keine Doppelanlage); „…“: bearbeiten, archivieren (`klassen[].archiviert`, Daten bleiben). Datenformat 27. Test: `zweite-klasse-test.mjs`.
  - **Leistungstypen · Merkmale · Filter · Belegung (0.28.0):** „Quartals-/Halbjahresnote (bereits vergeben)“ (`notensperre.uebernehmen`, Popup `uebernahmePopup`): gilt als Zeitraumnote, gesperrt, Vermerk „übernommen“; Halbjahr = Durchschnitt aus übernommenen Quartalsnoten und berechneter Note der übrigen Quartale. Leistungstypen (`js/speicher/leistungstypen.js`, `einstellungen.noten.leistungstypen`, `leistungen[].typ`) mit Standardbereich und -gewichtung, eigene Typen, Verwaltung in den Einstellungen. Farbige Merkmal-Chips (`js/funktionen/merkmale.js`, Farben `--merk-*`), Angaben unter dem Namen („E · 8A“, „LK1 · Q1-2“), gemeinsamer Filter (Kursniveau, Geschlecht, Leistung, Belegung, Klasse/Tutorium, Merkmale, Status) auf Kursseite, Noten, Listen, Klassenleitung und Verteiler, „Durchschnitt Auswahl“. Kontakte: Eltern zuerst, Schülerkontakt als Zusatz. Belegung LK1/LK2/GKS/GKM/AB3/AB4/AB5 (Migration Schriftlich/S → GKS, Mündlich/M → GKM), „schreibt Klausuren“ je Belegung (`m.klausurBelegungen`, Standard alle außer GKM). „Angaben schnell setzen“ und Kursmaske mit Klasse/Tutorium und Belegung. Datenformat 26. Test: `typen-merkmale-test.mjs`.
  - **„Note eingetragen“ · Rückmeldung (0.27.0):** Notensperren je Kurs, Zeitraum und Person (`z.notenSperren`, `js/speicher/notensperre.js`, Bedienung `js/funktionen/notensperrung.js`): angezeigte Note (auch ✎), Teilnoten, Schnappschuss der gezählten Einträge, Datum, Verlauf. Die zentrale Berechnung zeigt und verwendet die gesperrte Note; Halbjahre nutzen für gesperrte Quartale den Schnappschuss; Abweichungspunkt „Aktuell berechnet …“ nur für die Lehrkraft; ✎ gesperrt; „nach Eintragung erfasst“ per Vergleich mit dem Schnappschuss; Aufheben mit Rückfrage und 10 s Rückgängig; „alle eintragen“ mit Vorschau. Schloss in Tabelle, Tracker, Notengespräch, Gesprächsansicht und PDF. Startseite: „· 3 Kurse noch nicht eingetragen“. Rückmeldung (`js/speicher/rueckmeldung.js`, Karte `js/funktionen/rueckmeldekarte.js`): drei Bereiche aus Bemerkungen (Katalog `rmSatz`/`rmTipp`, Startausstattung in `beobachtungsstart.js`), Schnellbewertung, Listen und TPU; Auslöser nur für die Lehrkraft; Auswahl pro Person, Kurs und Zeitraum (`z.rueckmeldungen`). Feedbackbogen-Layout „Drei Bereiche“. Einstellungen → Beobachtungen → „Rückmeldesätze“. Keine Textgenerierung. Datenformat 25. Test: `sperre-rueckmeldung-test.mjs`.
  - **Bemerkungen mit „−“ und Farben · E-Mail-Verteiler (0.26.0):** Entwicklungsbereiche überall mit „−“ (U+2212) auf zartem Rosa (`--bem-minus-*`), Stärken mit „+“ auf zartem Grün (`--bem-plus-*`); kein Dreieck mehr (auch Sitzplan-Historie, Klassenleitung „!“). Werkzeuge → „E-Mail-Verteiler“ (`js/ansichten/verteiler.js`, auch über Kursseite und Klassenleitung mit Vorauswahl): Kurs oder Klasse, Eltern | Schüler, Alle/Keinen, Liste mit Adressen, Textfeld und „Adressen kopieren“, BCC-Hinweis; nichts wird gespeichert oder verschickt. Die eine Freigabe-Regel in `js/speicher/verteiler.js` (nur Kontakte ohne `nichtVerteiler`, mehrere Adressen je Feld, ohne „@“ → „Adresse prüfen“, Doppelte ohne Groß-/Kleinschreibung). Neues Feld `schuelermail` (Stammdaten, einblendbare Spalte in der Kursmaske), Häkchen „nicht in Verteiler aufnehmen“ je Elternkontakt. Elternmail der Kursmaske = Kontakte (eine Stelle). Datenformat 24. Test: `verteiler-test.mjs`.
  - **TPU – gestufte Verwarnungen (0.25.0):** Eine Stelle für die Daten: `unterricht[sj][kennung].tpu[<Person>] = { id, stufe T|TP|TPU, anlass, notiz, weitergegeben, erstellt, geaendert }` (`js/speicher/tpu.js`); Quartal/Halbjahr aus dem Datum. Werkzeug „TPU“ in der Schnellbewertung schaltet Keine → T → TP → TPU → Keine (Stufen ersetzen sich, gleiche ID), langes Drücken öffnet das Detailfenster (`js/funktionen/tpudetail.js`), Kürzel nur bei aktivem Werkzeug (Einstellung „immer anzeigen“). Speichern folgt dem Speicher-Modus, „Zurücksetzen“ nimmt TPU mit. Keine Wirkung auf Noten, Fehlzeiten oder Smileys; Gewichte (−1/−3/−5) und Anzahl getrennt, nur Regelverhalten. Keine Doppelzählung mit Bemerkungen „gehört zu TPU“ (`ohneDoppelte`, Standard: „stört den Unterricht“). Schülerseite: Karte „Regelverhalten“ (Zeitraum Q1…2. HJ, Kurs; Gesprächsansicht höchstens Anzahl). Werkzeuge → „TPU-Übersicht“ (`js/ansichten/tpuansicht.js`) mit „weitergegeben“. Feedbackbogen: höchstens ein Satz nach der Regel mit „Vorgeschlagen wegen: …“, im PDF nur der Satz. Nie in Startseite, Listen, Auslosen, Exporten an Teacher Workspace oder Logs. Datenformat 23. Test: `tpu-test.mjs`.
  - **Schnellbewertung als Pop-up (0.24.0):** Jede Adresse `#/schnellbewertung/…` öffnet ein großes Pop-up über der aktuellen Seite (`js/funktionen/sbfenster.js`; der Hauptrahmen fängt die Adresse ab und lässt die Seite darunter stehen). Schließen: ×, daneben tippen, Escape, nach unten wischen. „Weiterarbeiten“ merkt sich das offene Pop-up (`sb` im Ort). Einstellung „Bewertungen speichern: automatisch · nur mit „Speichern““ (`einstellungen.schnellbewertungSpeichern`); im Modus „nur mit Speichern“ arbeitet `bewerten.aendern` auf einer Arbeitskopie (`pufferStarten`, `pufferSpeichern`, `pufferVerwerfen`, Gerätewert `sb-puffer`), Terracotta-Punkt bei Ungespeichertem, Rückfrage beim Schließen. „Zurücksetzen“ nur für diese Stunde (Sicherungspunkt, 10 s Rückgängig). Ein Feld „Bemerkungen“ statt + / △ mit Pop-up (`js/funktionen/bemerkungswahl.js`: Kategorien zum Aufklappen, links △, rechts +, Suche, „nur △/+ ohne Text“). Schlanke Kopfzeile (eine Zeile, Kursfarbe als Punkt), Tische in der Schnellbewertung als schlichte Kästen (`--kasten-weiss`), Name und 26-px-Smiley mittig, Werkzeugleiste einspaltig (56 px). Kein neues Datenformat.
  - **Sitzplan überall verknüpfen · Tische größer (0.23.0):** Die zentrale Abfrage `sitzplanFuer` (mit `geltenderPlan`) vergleicht Räume ohne Groß-/Kleinschreibung, Leerzeichen und Bindestriche (`raumSchluessel`: „C108“ = „C 108“ = „c-108“); Stunden vor dem ersten Plan nutzen den ersten Plan; ohne Plan im Raum der Stunde gilt der zuletzt gültige Plan des Kurses aus einem anderen Raum (`andererRaum`, `stundenRaum`) mit „Für … übernehmen“ (`planFuerRaumUebernehmen`: Kopie ab heute, Tische werden mitkopiert, wenn der Zielraum leer ist). Editor und Historie arbeiten streng im gewählten Raum (`ausweichen: false`). „Anpassen“ (`js/funktionen/sitzanpassen.js`) in Schnellbewertung und Kursseite: tippen oder ziehen zum Tauschen, Leiste „Noch ohne Platz“, Smileys ausgeblendet, „Fertig“ = neue Version ab heute, Rückgängig. Generator: „Als Sitzplan übernehmen“. „Nach Sitzplan“ ohne Plan: „Noch kein Sitzplan – alphabetisch sortiert“. Große Plätze (`sp-gross`): füllen die Breite, mindestens 88 × 52 px (Bewerten 76 px hoch), Namen 14 px zweizeilig, Verschieben bei großen Räumen, Zoom − / + / Einpassen und zwei Finger, pro Raum als Gerätewert `sitzZoom`. Kein neues Datenformat. Test: `sitzverknuepfung-test.mjs`.
  - **Kleinere Smileys und Eingabemaske „Wer ist im Kurs?“ (0.22.0):** Schnellbewertung, Ansicht „Liste“: Smileys ca. 34 px ohne Kästchen (Tippfläche 44 px), gewählter Smiley mit Ring in seiner Farbe (`--jp-1` … `--jp-5`), die anderen blass; Zeilen ca. 52 px; Werkzeugleiste rechts mit 30-px-Smileys. Einstellungen → Schnellbewertung: „Smiley-Größe in der Liste: klein · mittel“ (Gerätewert `smileyGroesseListe`). Sitzplan-Ansicht unverändert. Kurs anlegen: Schalter „Kurs mit E-/G-Differenzierung“ (`kurse[].egDifferenzierung`, nur Sek I, Datenformat 22), danach Schritt 2 „Wer ist im Kurs?“ (`#/kurse/<id>/schueler/neu`, später „Liste bearbeiten“ → `/schueler/liste`; `js/funktionen/kurslistemaske.js`, Rechnung `js/speicher/kursliste.js`): Vorname, Nachname, Elternmail, m · w · d · –, E · G · –; Tab/Enter springt weiter, Einfügen aus Excel/Numbers/Untis mit Vorschau, freundliche Hinweise, Zeile löschen mit Rückgängig. Geschlecht und E/G sind dieselben Felder wie „Angaben schnell setzen“; Elternmails sind die Kontakte der Person (`kontakte[].email`), verschlüsselt, nie an Teacher Workspace, nie im PDF (Klassenliste druckt nur Name und Telefon). Test: `kursliste-test.mjs`.
  - **Korrektur schnell anlegen und Noten direkt zuweisen (0.21.0):** Startseite → Korrekturen → „+ Korrektur“ öffnet „Neu auf dem Stapel“ (`korrekturAnlegenPopup` in `js/ansichten/korrekturen.js`): Kurs, Art (Klassenarbeit/Klausur oder eigene schriftliche Bereiche), Titel, geschrieben am, Rückgabe bis, Bewertung „Note direkt“ oder „mit Aufgabenpunkten“, Vorschläge aus Teacher-Workspace-Klassenarbeitsterminen; legt die schriftliche Leistung samt Korrektur an. Stapel-Benoten (`stapelBenoten`, `naechsteOffenePerson` in `js/funktionen/korrekturtracker.js`): Antippen einer Person oder eines offenen Sterns öffnet die Notenauswahl, nach jeder Note kommt „Nächste: …“ in Stapelreihenfolge; dazu angefangen, nachschreiben, NB, überspringen, andere Person, Fertig. Langes Drücken auf den Namen öffnet das Menü. Jede Korrektur ist eine Aufgabe für Teacher Workspace, auch ohne Rückgabetermin („ohne Termin“). Kein neues Datenformat. Test: `stapel-test.mjs`.
  - **Ausfälle aus Teacher Workspace (0.20.1):** `tw.ausfallAm` wertet `ausfaelle` und Termine mit `sperrt: true` aus (ganztägig, mehrtägig, Uhrzeit-Überschneidung mit dem Stundenraster, `stunden`, `kursId`) – immer frisch aus der zuletzt übernommenen Datei. Nur voreingestellt: „Doch stattgefunden“ (`stattgefunden: true` am Unterrichtseintrag) und Stunden mit Einträgen bleiben (`unterricht.twAusfallGilt`). Vorschau `speicher/twausfaelle.js`. Washi-Tape „heute“ über dem Tageskopf der Woche (Startseite, Kalender). Datenformat 21.
  - **Grade Garden (0.20.0, Auftrag 16):** sichtbarer Name „Grade Garden“ mit Logo (`assets/bilder/`), Icons (`assets/icons/`), Manifest; intern unverändert „noten-app“ (Adresse, Speicher, Formate). Sicherungsstern in der Kopfzeile (Terracotta = Sicherung nötig: Änderungen und letzte Sicherung ≥ 3 Tage), Sicherungs-Erinnerung höchstens alle 3 Tage, Disketten-Symbol an allen Speichern-Knöpfen (`funktionen/sicherung.js`). Übertragen per Teilen-Menü/AirDrop (`grade-garden_JJJJ-MM-TT_HHMM_<gerät>.json`), Einlesen mit Vorschau. Weiterarbeiten an derselben Stelle mit Entwürfen, verschlüsselt nur auf dem Gerät (`funktionen/weiterarbeiten.js`). Schreibanteil in einer Zeile. „Für Word kopieren“ (`funktionen/wordtabelle.js`). Termine ohne Doppelungen (Inhaltsvergleich in `tw.abgleichen`, Aufräumen `tw.doppelteFinden`). Ferientracker und Noteneintragung auf der Startseite (`speicher/startzaehler.js`), eigene Noteneintragung im Kalender. Holztische im Sitzplan (drei Formen). Sitzplan-Generator mischt Jungen/Mädchen und E/G (`sitzvorschlag.mischKosten`), „Angaben schnell setzen“. Datenformat 20.
  - **Erinnerung „Wie lief's heute?“ (0.19.0):** ersetzt „Stunde bewerten“. Kleiner Zettel mit Kaffeetasse (`assets/bilder/kaffeetasse.png`) und einer Sternenlinie nur mit den Stunden von heute (Doppelstunde = ein Stern, nur vergangene Stunden; Zustand aus `stundenStatus`: offen · halb · voll · ausgefallen). Von selbst höchstens einmal am Tag nach der letzten Stunde (nach „Später“ höchstens noch einmal, frühestens 2 Stunden später), kein Zähler, keine älteren Tage (optional „heute und gestern“). Stern antippen → Schnellbewertung, danach zurück mit gefülltem Stern; langer Druck → ausgefallen. Regeln: `js/speicher/erinnerungheute.js`, Oberfläche: `js/funktionen/wieliefsheute.js`; Tageswerte verschlüsselt nur auf dem Gerät (`tresor.geraetWert…`), 14 Tage aufbewahrt. Datenformat 19.
  - **Notenrechner (0.18.0, Werkzeuge, Reiter Bepunktung · Englisch · Notenschlüssel · Gespeichert):** Bepunktung nach AFB I/II/III (Standard 30/50/20; Gesamtpunktzahl oder Punkte einer Kategorie eintippen), Aufgaben mit AFB und Ist-Stand, Englisch: Schreibteil nach der verbindlichen Tabelle der Schule (`SCHREIBANTEIL`: Klasse 5–6/7 30 %, 8 35/40 %, 9 40/50 %, 10 45/60 % für G/E; Schreibteil = Rest × Anteil ÷ (100 − Anteil), ganze Punkte) aus den Punkten der anderen Aufgaben, Auswahlliste Jahrgang/Kurs, dazu Inhalt/Sprache nach dem Standard der Schule 40 % / 60 % für alle Jahrgänge und Kursarten (`INHALT_PROZENT`, eine Tabellenzeile kann ausdrücklich abweichen; „ändern“ pro Arbeit; Sek II Schreibanteil frei) und Sprache zu gleichen Teilen in Wortschatz, Grammatik, Rechtschreibung/Zeichensetzung. **Grundregel: nur ganze Punkte, Teile ergeben immer genau die Summe** (`verteilen()`, Verfahren der größten Reste), Notenschlüssel als Tabelle (verbindlicher **Schulschlüssel** `SCHULSCHLUESSEL_SEK1/SEK2` in `korrekturen.js`: Sek I 16 Stufen einzeln 97/92/87/83/78/73/69/64/59/55/50/45/36/27/20/0 %, Sek II 95 … 40 (4 P.) … 20/0 %; Punktgrenzen kaufmännisch gerundet, zentral in `noteAusPunkten`/`punktGrenze` – auch für neue Korrekturen; ältere Korrekturen behalten ihren Schlüssel) mit „erreichte Punkte → Note“, PDF, gespeicherte Planungen (Datenformat 18), Übernahme der Aufgaben in eine Korrektur. Rechenkern: `js/speicher/notenrechner.js`.
  - **Notenauswahl (0.17.2):** eine zentrale Komponente (`js/funktionen/notenauswahl.js`: `notenAuswahl`, `notenWahlPopup`, `notenKnopf`) – alle Noten als einzelne Knöpfe (Sek I 1+ … 5− und 6, Sek II 15 … 0), ein Tipp = fertige Note, danach „Rückgängig“. Genutzt in Sternen-Karte, Korrekturliste, Schnelleingabe, Noten-Tracker/Tabelle, Überschreiben und Zeugnisnote (dort nur ganze Noten). Aufgabenpunkte unverändert.
  - **Papier-Hintergrund (0.17.0):** feststehende Ebene `body::before` mit `assets/hintergrund/papier-hintergrund.webp` (im Offline-Cache), Grundfarbe `--paper-bg`, darüber ein heller Schleier (`--paper-schleier-staerke`, 45 %), damit das Papier dezent bleibt – das Bild selbst ist unverändert; kein Punkteraster mehr (außer im Sitzplan-Editor als Platzierungshilfe); PDFs/Druck bleiben weiß.
  - **Noten-Tracker** (Reiter „Noten“, Standard; daneben die unveränderte Tabelle, `js/ansichten/notentracker.js`): Bereiche einklappbar (eine Note bzw. Einzelstunden/-leistungen), Schriftlich, Ø als Ring. Ersetzt den Reiter „Mitarbeit“.
  - **Listen** (Reiter „Listen“ in Kurs und Klassenleitung, `js/speicher/listen.js`, `js/ansichten/abhaklisten.js`): Abhaken (leer → ✓ → V → MV), Sonstige Liste (Kategorien, Farben, Mehrfachauswahl), EVA/OLZ/Zusatzaufgabe und Hausaufgaben (✓ · ★ · N · U · –) in Tabelle und auf dem Sitzplan. EVA/Hausaufgaben fließen über `listen.erfuellung` (6 − 5 × Quote) direkt in den Bereich „EVA / OLZ / Hausaufgaben“ der zentralen Notenberechnung; Lernverhalten aus Listen wird nur berechnet.
  - Das **Auge** blendet Noten und Farben aus (gemerkt).
- **Farbkonzept aus Teacher Workspace**: alle Farben nur im Farbblock oben in `css/stil.css`; 23 Kursfarben als Tokens (`course-01` …), Kurstöne per Farbmischung. Prüfung: `sh werkzeuge/pruefe-farben.sh`.
- **Schlanker Kopf** für Kurs- und Klassenseite (`js/funktionen/kopfleiste.js`), beim Scrollen als schmale Leiste.
- **Auslosen** (`js/ansichten/auslosen.js`): Glücksrad „Who's next?“ (kryptografischer Zufall, Gezogene herausnehmen, Fehlende ausschließen, Vollbild; quer Rad und Bedienung nebeneinander, ohne Scrollen), Zufallsgruppen mit Sitzregeln, Gruppen planen – Gruppen sind Sonstige Listen.
- **Kalender**: Monat (Standard) und Woche, nur lesen – Ferien, Termine, Klassenarbeiten (★), Ausfälle (×, Woche), Korrektur-Rückgaben.
- **Aufgaben an Teacher Workspace**: Korrekturen mit Rückgabetermin und Wiedervorlagen (ohne Namen) als Datei oder über die Zwischenablage; keine eigene To-do-Liste. Zentral: `js/speicher/aufgaben.js`.
- Automatische Tests: `node werkzeuge/tests/noten-test.mjs`, `beobachtungen-test.mjs`, `korrektur-test.mjs`, `sitzplan-test.mjs`, `klassen-test.mjs`, `tw-test.mjs`, `stempel-test.mjs`, `listen-test.mjs` und `sterne-test.mjs` (alle in `werkzeuge/tests/`). Erfundene Beispieldateien für die Übernahme liegen in `testdaten/`.

## Sicherheit in Kürze

- Ein zufälliger Datenschlüssel verschlüsselt alle Daten (AES-GCM, Web Crypto).
- Der Datenschlüssel ist zweifach „eingepackt“: mit dem Code und mit Touch ID / Face ID (Passkey).
- Der Code wird nirgends gespeichert. Es gibt keine Hintertür: Ohne Code und ohne Fingerabdruck sind die Daten nicht lesbar.
- Ein längerer Code (z. B. 8 statt 6 Ziffern) schützt besser, falls jemand das Gerät in die Hände bekommt.

## Sicherungen

- **Sicherungspunkte:** automatisch beim ersten Entsperren eines Tages und vor jeder Wiederherstellung. Die letzten 7 bleiben auf dem Gerät.
- **Wochensicherung:** ab Freitag erinnert die App. Die verschlüsselte Datei `Noten-App-Sicherung_JJJJ-MM-TT.notenapp` wird über das Teilen-Fenster abgelegt (am besten „Auf meinem iPad“).
- Eine Sicherungsdatei öffnet sich mit dem Code, der beim Erstellen galt.

## Veröffentlichen (für die Pflege)

Die App wird über **GitHub Pages** aus dem Zweig `main` (Ordner `/`) veröffentlicht. Es gibt keinen Bauschritt: Die Dateien im Repository sind genau die Dateien der App.

Neue Version:

1. Version erhöhen: `werkzeuge/version-erhoehen.sh 0.1.1`
2. Prüfen, ob alle Dateien offline verfügbar sind: `werkzeuge/pruefe-dateiliste.sh`
3. Änderungen committen und auf `main` pushen. Nach etwa einer Minute ist die neue Version online.
4. Auf dem iPad erscheint dann „Neue Version verfügbar – jetzt aktualisieren“. Die App lädt nie von selbst neu.

Lokal testen: `werkzeuge/testserver.sh` und dann `http://localhost:8765/noten-app/` öffnen.
Zum Testen lässt sich lokal ein Datum (und eine Uhrzeit) vorgeben: `http://localhost:8765/noten-app/?testdatum=2026-12-07&testzeit=10:15` (funktioniert nur auf dem eigenen Rechner).

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `index.html` | Einstieg |
| `css/stil.css` | **die** zentrale Stil-Datei (Farben, Schriften, Abstände, Karten, Pop-ups) |
| `js/speicher/tresor.js` | **die** zentrale Stelle für alle Daten (lesen, ändern, sichern) |
| `js/speicher/format.js` | Datenformat mit Versionsnummer und Umwandlungen (Aufbau der Daten steht dort oben) |
| `js/speicher/modell.js` | Schuljahre, Kurse, Personen, Kurszugehörigkeiten: lesen und ändern |
| `js/speicher/unterricht.js` | **die** zentrale Abfrage „Stunden an Datum X“ |
| `js/speicher/namensliste.js` | Namenslisten und CSV erkennen |
| `js/speicher/raeume.js` | Räume: Raster, Tische, Plätze (Rechenhilfen) |
| `js/speicher/sitzplan.js` | **die** zentrale Funktion „Welcher Sitzplan gilt?“ |
| `js/ansichten/sitzplanansicht.js` | **die** Sitzplan-Darstellung (Editor, Kursseite, später Schnellbewertung) |
| `js/speicher/noten.js` | **die** zentrale Notenberechnung (Formate, Rundung, Gewichte, Zeiträume) |
| `js/ansichten/noten.js` | Notenseite, Gewichtung, Detailansicht, Schnelleingabe |
| `js/funktionen/notendruck.js` | Notenübersicht als PDF (Druckansicht) |
| `assets/smileys/` | deine fünf Smiley-Bilder (smiley-1.png … smiley-5.png) |
| `js/speicher/bewertung.js` | Unterrichtsstunden, Einträge, Fehlzeiten, offene Stunden, Zeiträume |
| `js/ansichten/schnellbewertung.js` | Schnellbewertung (Sitzplan und Liste) |
| `js/ansichten/verlauf.js` | Verlauf und Fehlzeiten eines Kurses |
| `js/funktionen/bewerten.js` | Pop-up am Platz, Markierungen, Speichern mit Rückgängig |
| `js/speicher/beobachtungen.js` | **die** zentrale Auswertung der Beobachtungen (Bibliothek, Zählungen, Häufigkeiten, Vorauswahl) |
| `js/funktionen/beobachten.js` | Beobachtungsauswahl (eine oder mehrere Personen) und Abschnitt im Pop-up am Platz |
| `js/ansichten/beobachtungen.js` | Bereich Beobachtungen: Einstieg, Kursübersicht, Bibliothek |
| `js/ansichten/beobachtungenperson.js` | Abschnitt „Beobachtungen“ auf der Schülerseite |
| `js/ansichten/feedback.js` | Feedbackbogen (Person oder ganzer Kurs) mit Vorschau und PDF |
| `js/speicher/korrekturen.js` | Korrekturtracker: Stände, Aufgabenpunkte, Notenschlüssel, Termine (Noten bleiben in der Leistung) |
| `js/ansichten/korrekturen.js` | Korrekturen: Übersicht, Anlegen, Korrekturseite, Schlüssel, PDF |
| `js/speicher/nachbarn.js` | **die** Nachbarschafts-Funktion (nebeneinander, Tischgruppe, in der Nähe) |
| `js/speicher/sitzhistorie.js` | Historie aus den Sitzplan-Versionen, Paarbewertungen |
| `js/speicher/sitzregeln.js` | Sitzregeln, Wünsche, Fixierungen, Widersprüche, Aufbau des Vorschlags |
| `js/speicher/sitzvorschlag.js` | **die** Regelprüfung und der Vorschlags-Baustein (reine Rechnung) |
| `js/funktionen/vorschlag-worker.js` | rechnet den Vorschlag im Hintergrund |
| `js/ansichten/sitzregeln.js`, `sitzhistorie.js` | Seiten „Regeln & Wünsche“ (mit Wünsche-Modus) und „Historie“ |
| `js/ansichten/notengespraech.js` | Karten der Schülerseite für das Notengespräch |
| `js/ansichten/start.js` | Startseite: Wochenstundenplan, Heute, Korrekturtracker im Bullet-Journal-Stil |
| `js/speicher/klassen.js` | Klassenleitung: Mitglieder, Geburtstage, Gespräche, Wiedervorlagen, Dienste |
| `js/ansichten/klassenleitung.js` | Klassenleitung: Übersicht, Klassenseite mit Reitern, PDFs |
| `js/speicher/tw.js` | **die** Einlese-Stelle für Teacher Workspace (prüfen, Vorschau, übernehmen) und Lese-Hilfen für die Stundenabfrage |
| `js/speicher/stempel.js` | **die** Bewertungslogik für Pop-up, Liste und Stempelleiste (Setzen, Ersetzen, Entfernen) |
| `js/speicher/aufgaben.js` | **die** Stelle, an der die Aufgaben-Datei für Teacher Workspace entsteht |
| `js/ansichten/teacherworkspace.js` | Übernahme-Ablauf, Kurse zuordnen, Einstellungen → Teacher Workspace, Aufgaben übergeben |
| `js/ansichten/kalender.js` | Kalender (Monat und Woche, nur Anzeige) |
| `testdaten/` | erfundene Austauschdateien zum Testen (keine echten Daten) |
| `js/kern/ziehen.js` | Ziehen und Ablegen mit Finger und Maus |
| `js/funktionen/entwurf.js` | Entwürfe: Nachfrage beim Verlassen, Rettung über die automatische Sperre |
| `js/ansichten/` | Bildschirme (Einrichtung, Sperre, Start, Schuljahr, Kurse, Schüler, Stundenplan, Einstellungen, Seitenleiste) |
| `js/funktionen/` | Sicherung, Wiederherstellen, Erinnerungen, automatische Sperre, Updates, Schüler-Import, Kurszuordnung, Löschen |
| `sw.js` | Offline-Helfer (nur für `/noten-app/`) |
| `fonts/` | Schriften *Sue Ellen Francisco* (OFL) und *Homemade Apple* (Apache 2.0), lokal eingebunden |

Im Gerät liegen die Unterrichtseinträge je Schuljahr als eigenes verschlüsseltes Teilpaket (`unterricht-<Schuljahr>`), damit ein Tipp schnell gespeichert ist. Für alle Bereiche bleibt `tresor.js` die einzige Stelle; Sicherungen enthalten immer alles.

Alle Speicherorte im Browser tragen das Präfix `noten-app` (Datenbank `noten-app-db`, Cache `noten-app-…`).

## Regeln für das Repository

- Nur Programmcode. **Nie** echte Daten, Sicherungsdateien oder Listen mit echten Namen.
- Für Tests nur erfundene Namen verwenden.
