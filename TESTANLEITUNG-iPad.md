# Testanleitung für das iPad

Bitte nacheinander abhaken. Wenn etwas nicht klappt: Nummer notieren und kurz beschreiben, was passiert ist.
Für den Test **keine echten Schülerdaten** verwenden.

Voraussetzung: iPadOS 18 oder neuer, Touch ID oder Face ID ist in den iPad-Einstellungen eingerichtet.

## A. Installation

- [ ] 1. In Safari `https://linafliedner.github.io/noten-app/` öffnen. Es erscheint der Hinweis „Auf den Home-Bildschirm“.
- [ ] 2. Teilen-Symbol → „Zum Home-Bildschirm“ → Hinzufügen. Auf dem Home-Bildschirm erscheint das grüne Notizblock-Symbol „Noten-App“.
- [ ] 3. Die App über das neue Symbol öffnen. Sie startet **ohne Safari-Leiste** und **ohne** den Home-Bildschirm-Hinweis.

## B. Einrichtung mit Touch ID / Face ID

- [ ] 4. „Neu einrichten“ → einen Test-Code mit 6 Ziffern zweimal eingeben → Häkchen „Ich habe den Code notiert“ → Weiter.
- [ ] 5. „Jetzt einrichten“ tippen. Das iPad fragt nach Touch ID / Face ID und bietet an, einen Passkey „Noten-App“ zu sichern → bestätigen.
      (Falls das iPad zweimal fragt, ist das normal.)
- [ ] 6. Es erscheint „Fertig – Alles bereit“ mit dem Satz „Touch ID / Face ID ist eingerichtet“.
      Falls stattdessen „Dieses Gerät unterstützt … nicht“ erscheint: bitte melden.

## C. Entsperren

- [ ] 7. App ganz schließen (vom unteren Rand hochwischen, App nach oben wegschieben) und neu öffnen. Die Abfrage startet **von selbst** oder nach Tippen auf „Mit Touch ID / Face ID entsperren“. Bitte notieren, welches von beiden.
- [ ] 8. Nach Bestätigung erscheint die Startseite (evtl. mit dem Pop-up „Wochensicherung fällig“).
- [ ] 9. Sperren (Seitenleiste unten „Jetzt sperren“) → „Mit Code entsperren“ → Code eingeben → Startseite erscheint.
- [ ] 10. Sperren → falschen Code eingeben → „Der Code stimmt nicht.“ erscheint.

## D. Datenschutz im App-Umschalter

- [ ] 11. App entsperrt lassen, zum Home-Bildschirm wechseln und den App-Umschalter öffnen. Das Vorschaubild der Noten-App zeigt **nur „Noten-App“ auf gepunktetem Papier**, keine Inhalte.
- [ ] 12. Einstellungen → „Automatisch sperren nach“ auf **1 Min.** stellen. App 2 Minuten im Hintergrund lassen, wieder öffnen → sie ist gesperrt.

## E. Code ändern und Fingerabdruck neu einrichten

- [ ] 13. Einstellungen → „Code ändern“ → „Mit Touch ID / Face ID bestätigen“ → neuen Code zweimal → „Dein Code wurde geändert“.
- [ ] 14. Sperren und mit dem **neuen** Code entsperren. Einstellungen sind unverändert (z. B. 1 Min.).
- [ ] 15. Einstellungen → Touch ID / Face ID „Neu einrichten“ → bestätigen. Danach sperren und per Fingerabdruck entsperren. Daten sind unverändert.

## F. Wochensicherung

- [ ] 16. Einstellungen → „Sicherung jetzt erstellen“. Das Teilen-Fenster des iPads öffnet sich.
- [ ] 17. „In Dateien sichern“ → „Auf meinem iPad“ → Sichern. Die Datei heißt `Noten-App-Sicherung_JJJJ-MM-TT.notenapp`.
- [ ] 18. In den Einstellungen steht jetzt „Letzte Wochensicherung: … (heute)“.

## G. Wiederherstellen

- [ ] 19. Einstellungen → „Automatisch sperren nach“ auf 15 Min. ändern.
- [ ] 20. Einstellungen → „Sicherung wiederherstellen“ → Fläche antippen → die Datei aus Schritt 17 auswählen.
- [ ] 21. „Mit Touch ID / Face ID öffnen“ (oder Code eingeben). Es erscheint die Vorschau mit Datum und App-Version.
- [ ] 22. „Sicherung wiederherstellen“ → die Einstellung steht wieder auf dem Wert von Schritt 16.
- [ ] 23. Unter „Sicherungspunkte“ steht ein neuer Eintrag „Vor einer Wiederherstellung“.
- [ ] 24. „Sicherung wiederherstellen“ mit einer beliebigen anderen Datei (z. B. einem Foto oder PDF) → Meldung „Diese Datei ist keine Sicherung der Noten-App. Es wurde nichts verändert.“

## H. Offline und Updates

- [ ] 25. Flugmodus einschalten, App schließen und neu öffnen. Sie startet und lässt sich entsperren.
- [ ] 26. Flugmodus aus. Wenn ich eine neue Version veröffentlicht habe, erscheint unten „Neue Version verfügbar – jetzt aktualisieren“. Erst nach Tippen lädt die App neu.

## I. Speicher

- [ ] 27. Einstellungen → Speicher: „Läuft vom Home-Bildschirm: ja“. Bitte notieren, was bei „Daten dauerhaft gespeichert“ steht.

## J. Nach dem Update auf Version 0.2.0

- [ ] 28. Die App zeigt „Neue Version verfügbar – jetzt aktualisieren“ → antippen. Danach entsperren.
- [ ] 29. Es erscheint „Erstes Schuljahr“ mit vorausgefüllten Daten (z. B. 2026/27). Prüfen → „Weiter“ → Stundenraster an die Zeiten der Schule anpassen → „Speichern“.
- [ ] 30. Einstellungen → Sicherungspunkte: Dort steht „Vor der Umwandlung auf ein neues Datenformat“. Die Einstellung „Automatisch sperren nach“ ist unverändert.

## K. Schuljahr

- [ ] 31. Seitenleiste oben auf das Schuljahr tippen → „Schuljahre verwalten“. „Ferien eintragen“ → z. B. Weihnachtsferien mit erstem und letztem Ferientag. „Freien Tag eintragen“ → z. B. Pädagogischer Tag.
- [ ] 32. Die Liste ist nach Datum sortiert. Einen Eintrag über den Stift bearbeiten und wieder speichern.

## L. Kurse und Schüler (nur erfundene Namen!)

- [ ] 33. Kurse → „Kurs“ → Name „8A Test“, Jahrgang 8, Hauptfach, eine Farbe → „Kurs anlegen“.
- [ ] 34. Auf der Kursseite „Schüler“ → „Liste einfügen“ → z. B. drei erfundene Namen als „Nachname, Vorname“ einfügen → „Vorschau anzeigen“ → Klasse für alle „8A“ → übernehmen.
- [ ] 35. Noch einmal dieselbe Liste einfügen: In der Vorschau steht „Schon vorhanden – vorhandene verwenden“.
- [ ] 36. Einen Sek-II-Kurs anlegen (z. B. „EF Test GK“), Schüler hinzufügen, bei einer Person die Belegung „Schriftlich“ wählen.
- [ ] 37. Eine Person über „…“ aus dem Kurs entfernen → Sie ist unter „Schüler“ weiterhin vorhanden.
- [ ] 38. Schülerseite öffnen: „Kontakt“ und „Unterstützung und Organisation“ sind zugeklappt. Öffnen, etwas eintragen, Seite verlassen und wieder öffnen → wieder zugeklappt, Eintrag gespeichert.

## M. Stundenplan und Startseite

- [ ] 39. Stundenplan → auf ein Feld tippen → Kurs wählen. Zwei Felder untereinander mit demselben Kurs erscheinen als ein Block („Doppelstunde“).
- [ ] 40. Hochformat und Querformat: Alle Felder sind gut lesbar und lassen sich antippen.
- [ ] 41. Startseite: Die Karte „Heute“ zeigt die heutigen Stunden. Während einer Stunde steht dort „Jetzt“.

## N. Sicherung mit neuen Daten

- [ ] 42. Einstellungen → „Sicherung wiederherstellen“ → die Sicherung aus Schritt 17 (Version 0.1.0) auswählen und öffnen. Die Vorschau zeigt „Datenformat: Version 1 – wird auf Version 2 umgewandelt“. **Abbrechen.**
- [ ] 43. Eine neue Sicherung erstellen und in der Vorschau beim Wiederherstellen prüfen: Anzahl Schuljahre, Kurse und Schüler stimmen. **Abbrechen.**

## O. Räume (Version 0.3.0)

- [ ] 44. Nach dem Update: Einstellungen → Sicherungspunkte enthält „Vor der Umwandlung auf ein neues Datenformat“.
- [ ] 45. Sitzpläne → Reiter „Räume“ → „Raum“ → Name „Test 1“ → anlegen. Der Raumeditor öffnet sich.
- [ ] 46. Mehrmals „Doppeltisch“ und „Einzeltisch“ antippen, außerdem „Lehrerpult“. Einen Tisch mit dem Finger ziehen: Er rastet im Raster ein.
- [ ] 47. Einen Tisch auf einen anderen ziehen → er springt zurück, kurzer Hinweis.
- [ ] 48. Zwei Tische direkt aneinanderschieben → sie wirken wie ein Gruppentisch.
- [ ] 49. Tisch antippen → „Drehen“ → er steht senkrecht.
- [ ] 50. „Mehrere auswählen“ → zwei Tische antippen → einen davon ziehen → beide bewegen sich.
- [ ] 51. Ohne zu speichern auf „Kurse“ tippen → Frage „Seite verlassen?“ → „Weiter bearbeiten“ → „Raum speichern“.

## P. Sitzplan

- [ ] 52. Kursseite → „Raum … festlegen“ → Test-Raum wählen. Umschalter „Sitzplan“ → „Sitzplan anlegen“.
- [ ] 53. Ein Namenskärtchen mit dem Finger auf einen Platz ziehen. Einen freien Platz antippen → Name aus der Liste wählen.
- [ ] 54. Eine Person auf einen besetzten Platz ziehen → beide tauschen. Eine Person zurück nach „Ohne Platz“ ziehen.
- [ ] 55. „Zufällig verteilen“ → alle ohne Platz bekommen einen Platz. Oben steht „Entwurf – noch nicht gespeichert“.
- [ ] 56. Einstellungen → Automatisch sperren nach 1 Min. Im Sitzplan etwas ändern, nicht speichern, iPad 2 Minuten liegen lassen. Nach dem Entsperren ist der Entwurf wieder da.
- [ ] 57. „Sitzplan speichern“ → „Gespeichert am …“. Noch eine Änderung speichern → „1 frühere Version“ → antippen → ältere Version ansehen.
- [ ] 58. „Von hinten (Tafel oben)“ / „Von vorne (Tafel unten)“ umschalten: Namen bleiben lesbar. Hochkant und quer passt der ganze Plan auf den Bildschirm.
- [ ] 59. Kursseite → „Liste“ → „Nach Sitzplan sortieren“. Schülerseite zeigt „Sitzt in Raum …, … Reihe“.
- [ ] 60. Stundenplan → Feld des Kurses antippen → „Raum: Standard … · ändern“ → anderen Raum wählen. Der Raum steht klein im Feld.

## Q. Schnellbewertung (Version 0.4.0)

- [ ] 61. Während einer Stunde laut Stundenplan: Startseite zeigt „Jetzt: … · Raum …“ → „Schnellbewertung“. Die laufende Stunde öffnet sich.
- [ ] 62. Platz antippen → „+“ antippen. Das Pop-up schließt sich, auf dem Platz steht „+“. Unten erscheint kurz „Rückgängig“.
- [ ] 63. Denselben Platz → „+“ noch einmal → die Bewertung ist weg.
- [ ] 64. Platz → „x unentschuldigt“ → Platz ausgegraut, eine vorhandene Bewertung verschwindet.
- [ ] 65. Platz → „verspätet“ → „10“ → das Pop-up bleibt offen → „o“ → „Material fehlt“ einschalten.
- [ ] 66. Umschalter „Liste“ → eine Person direkt in der Zeile bewerten. App schließen und neu öffnen: Die Liste ist für diesen Kurs gemerkt.
- [ ] 67. Pfeile ‹ › blättern zu den Stunden davor und danach. Kopfzeile antippen → Datum ändern → „Andere Stunde“ → Stunde wählen → öffnen.
- [ ] 68. „…“ oben → „Stunde fiel aus“ → „Doch nicht ausgefallen“.
- [ ] 69. Während der Bewertung die App sperren lassen (1 Min.). Nach dem Entsperren: dieselbe Stunde, alle Einträge da.

## R. Fehlzeiten, Verlauf, Erinnerung

- [ ] 70. Kursseite → „Fehlzeiten“: Eintrag antippen schaltet zwischen entschuldigt und unentschuldigt. Eine Doppelstunde zählt 2 Fehlstunden.
- [ ] 71. Kursseite → „Verlauf“: seitlich wischen, die Namen bleiben links stehen. Eine Zelle antippen und ändern.
- [ ] 72. Schülerseite: „Mitarbeit und Fehlzeiten“ zeigt die Anzahl je Symbol; „Alle Einträge“ zeigt die Liste.
- [ ] 73. Am nächsten Tag entsperren: Pop-up „Für heute“ mit „Stunde bewerten“ (Chips in Kursfarbe). Antippen öffnet genau diese Stunde. „Ausgefallen“ und „…“ → „Keine Bewertung nötig“ entfernen eine Zeile.
- [ ] 74. Einstellungen → Erinnerung „Stunde bewerten“: aus/an, 3/7/14 Tage.

## S. Smileys und größere Plätze (Version 0.4.2)

- [ ] 75. Schnellbewertung im Sitzplan: Jeder Platz zeigt oben den Namen und darunter Platz für den Smiley. Quer und hochkant sind die Plätze groß genug zum sicheren Tippen.
- [ ] 76. Bewertung vergeben, ändern, entfernen: Der Platz ändert seine Größe nicht.
- [ ] 77. Eine Person mit Smiley + „verspätet“ + „Material fehlt“: Name, Smiley und die kleinen Zeichen unten in den Ecken sind alle zu sehen.
- [ ] 78. Die fünf Smileys sind farbig und auch klein (Verlauf) gut zu unterscheiden.
- [ ] 79. Einstellungen → Schnellbewertung → Darstellung „Symbole“: überall schwarze ++ · + · o · − · −−. Zurück auf „Smileys“: Die Bewertungen sind unverändert.

## T. Stufen und „fehlt“ (Version 0.5.0, ab 0.5.3 fünf Stufen)

- [ ] 80. Schnellbewertung: Das Pop-up zeigt fünf Smileys in einer Reihe (1 · 2 · 3 · 4 · 5). Bisherige Bewertungen sind erhalten (aus ++ wurde 1, aus −− wurde 5).
- [ ] 81. „fehlt“ antippen: Auf dem Platz erscheint ein graues X, eine vorhandene Bewertung verschwindet. Noch einmal „fehlt“ → zurückgenommen.
- [ ] 82. Einstellungen → Schnellbewertung → Darstellung „Ziffern“: überall 1 · 2 · 3 · 4 · 5 in Schwarz. Zurück auf „Smileys“.

## U. Noten

- [ ] 83. Seitenleiste → Noten → Kurs wählen. Oben Zeitraum Q1 · Q2 · 1. HJ · Q3 · Q4 · 2. HJ.
- [ ] 84. „Gewichtung“: Anteil schriftlich und Bereiche einstellen, die Summe muss 100 % ergeben → speichern.
- [ ] 85. „Leistung“ → Klassenarbeit anlegen → Schnelleingabe: Note tippen, dann + oder −. Über „…“: NB, nachschreiben, Notiz. Der Notenspiegel zählt mit.
- [ ] 86. Notentabelle: seitlich wischen, die Namen bleiben stehen. Zelle antippen → Note ändern. Spaltenkopf → Leistung bearbeiten oder löschen.
- [ ] 87. Ergebnis (z. B. „Gesamt“) antippen → Berechnung nachvollziehen → „Überschreiben“ mit Grund → in der Tabelle steht ✎. „Überschreibung entfernen“.
- [ ] 88. 1. HJ: Zeugnis-Vorschlag (grau) antippen → übernehmen; „alle übernehmen“.
- [ ] 89. „PDF“ → Hinweis lesen → Drucken-Fenster → als PDF sichern (iPad: Teilen-Symbol im Drucken-Fenster → In Dateien sichern).
- [ ] 90. Sek-II-Kurs: Klausur in Punkten eintragen; Personen mit Belegung „Mündlich“ sind ausgegraut.
- [ ] 91. Schülerseite: Abschnitt „Noten“ mit Gesamtnote; antippen zeigt die Berechnung.

## V. Fünf Stufen und alte Zwischenstufen (Version 0.5.3)

- [ ] 92. Nach dem Update entsperren: Gibt es noch Bewertungen mit 2–3 oder 3–4, erscheint „Alte Zwischenstufen – wie umwandeln?“ mit der Anzahl. „Später“ lässt alles unverändert (sie erscheinen bis dahin als Ziffer „2–3“ bzw. „3–4“ und zählen wie bisher).
- [ ] 93. „Zur besseren Note“ (2–3 → 2, 3–4 → 3) oder „Zur schlechteren Note“ (2–3 → 3, 3–4 → 4) wählen. Danach zeigen Sitzplan, Liste und Verlauf nur noch die fünf Smileys. Unter Einstellungen → Sicherungspunkte steht „Vor Umwandlung der Zwischenstufen“.
- [ ] 94. Smileys sind scharf: auf dem Sitzplatz klein (ca. 28 px), im Pop-up und in der Liste 40 px.

## W. Beobachtungen und Feedbackbogen (Version 0.6.0)

- [ ] 95. Seitenleiste → Beobachtungen: Karten pro Kurs mit Anzahl im Quartal und „… Personen ohne Beobachtung“.
- [ ] 96. Schnellbewertung → Platz antippen → unten „Beobachtung ＋“ → oben „Häufig“, darunter Kategorien. Chip antippen: „Gespeichert …“ mit Rückgängig, die Auswahl bleibt offen. Gleichen Chip noch einmal: „Bereits eingetragen“. „Fertig“ schließt.
- [ ] 97. „Zusatz (optional)“ aufklappen, ein paar Wörter eintippen, dann Chip antippen → der Zusatz steht im Pop-up am Platz.
- [ ] 98. Auf dem Platz erscheint unten rechts ein kleiner Stift (ohne Hinweis auf Stärke oder Entwicklungsbereich). Name und Smiley bleiben sichtbar. Im Pop-up lässt sich die Beobachtung mit × entfernen.
- [ ] 99. (ab 0.12.0 ersetzt durch die Stempelleiste, siehe Abschnitt AC)
- [ ] 100. Listenansicht: „…“ zeigt „Beobachtung ＋“; im Auswahlmodus ganze Zeilen antippen.
- [ ] 101. Schülerseite → „Beobachtungen“ ist zugeklappt. Aufklappen: Zeitraum und Kurs, je Kategorie ＋/△, häufigste Kurzbeobachtungen, Entwicklung über Quartale, Verlauf mit „…“ (Zusatz ändern, löschen mit Rückgängig).
- [ ] 102. Kursseite → „Beobachtungen“: Tabelle Personen × Kategorien, Namensspalte bleibt beim Wischen stehen, Zelle antippen zeigt die Beobachtungen, Hinweis auf Personen ohne Beobachtung.
- [ ] 103. Schülerseite → „Feedbackbogen erstellen“: Zeitraum, Kurs, Empfänger (Du-Form oder Eltern), Schwelle. Zeilen an-/abwählen, „Weitere ergänzen“, Freitext, „Mitarbeit einfügen“. Die Vorschau zeigt keine Häufigkeiten.
- [ ] 104. „PDF erstellen“ → Hinweis „nicht verschlüsselt“ → Drucken-Fenster → Teilen-Symbol → In Dateien sichern. DIN A4 hoch.
- [ ] 105. Kursübersicht → „Feedbackbögen für alle“ → Einstellungen → Durchsicht mit ‹ ›. Personen ohne Beobachtungen sind markiert und standardmäßig ohne Seite. Ergebnis: eine PDF, eine Seite pro Person.
- [ ] 106. Einstellungen → Beobachtungen: Bibliothek bearbeiten (hinzufügen, umbenennen mit Hinweis „Wird auch bei … früheren Beobachtungen geändert“, verschieben, ausblenden; verwendete Einträge haben kein „Löschen“), Schwelle, Name für den PDF-Kopf, Unterschriftszeilen, „Häufig“ automatisch oder fest.
- [ ] 107. Noten eines Kurses vor und nach dem Erfassen von Beobachtungen vergleichen: unverändert.

## X. Korrekturtracker (Version 0.7.0)

- [ ] 108. Seitenleiste → Korrekturen → „Korrektur“: Kurs, vorhandene Arbeit wählen oder „＋ neu anlegen“, Rückgabe, Aufgabenpunkte ja/nein. Eine neu angelegte Arbeit steht sofort in der Notentabelle.
- [ ] 109. Notentabelle → Spaltenkopf einer Klassenarbeit/Klausur → „Als Korrektur verfolgen“. Danach zeigt der Spaltenkopf ein kleines Korrektur-Symbol mit „14/27“.
- [ ] 110. Sek-II-Kurs: In der Liste stehen nur LK1, LK2, AB3, AB4, Schriftlich. „Mündlich“ fehlt; ohne Belegung erscheint „Belegung fehlt – bitte im Kurs festlegen“.
- [ ] 111. Kreis antippen: offen ↔ angefangen. Note eintragen → Haken. Note entfernen → halber Kreis. „…“ → NB, fehlt – nachschreiben, herausnehmen (unten „wieder aufnehmen“).
- [ ] 112. Für einen Nachschreiber eine Note eintragen → korrigiert mit „nachgeschrieben“.
- [ ] 113. Eine Note im Tracker eintragen → Notentabelle zeigt sie sofort. Eine Note in der Tabelle ändern → Tracker zeigt sie sofort.
- [ ] 114. „Stapelreihenfolge“: am Griff ziehen. „Nächste offene“ springt zur nächsten offenen Person.
- [ ] 115. Mit Aufgabenpunkten: Aufgaben und Notenschlüssel festlegen (Vorschlag, Tendenzen, „Als meine Vorlage speichern“). Große Zahlenfelder mit Ziffernblock, halbe Punkte mit Komma, „Weiter“ springt zur nächsten Aufgabe bzw. Person. Summe, Prozent, Note laut Schlüssel.
- [ ] 116. „Note überschreiben“ → ✎, die berechnete bleibt sichtbar. Schlüssel ändern → Rückfrage „Noten neu berechnen?“; überschriebene Noten bleiben.
- [ ] 117. Kopf: „14 von 27 korrigiert …“, Balken, Rückgabe „noch … Tage“, „ca. … pro Tag“ (Ferien zählen nicht). Nach der letzten Note: Notenspiegel, Durchschnitt, ggf. Drittel-Hinweis.
- [ ] 118. „Korrektur abschließen“ mit offenem Nachschreiber: bleibt mit „nachschreiben offen“ sichtbar. „Wieder öffnen“ über „…“.
- [ ] 119. Übersicht nach Rückgabetermin, „überfällig“ ohne rote Farbe, „Abgeschlossen“ zugeklappt, Reiter „Nachschreiben“. Startseite: Karte „Korrekturen“.
- [ ] 120. „…“ → Ergebnisse als PDF, mit und ohne Namen (DIN A4 hoch).

## Y. Sitzplan-Historie, Regeln und Vorschlag (Version 0.8.0)

- [ ] 121. Kursseite → Sitzplan → „Regeln & Wünsche“: „Regel“ → Regelart, Personen (mit Suche), Optionen. Regeln stehen in einfachen Sätzen, gruppiert nach „Harte Regeln“ und „Empfehlungen“. Schalter an/aus, „…“ → Bearbeiten, Löschen.
- [ ] 122. Eine Paar-Regel mit „in allen meinen Kursen, in denen beide sind“ anlegen → sie erscheint auch im anderen Kurs.
- [ ] 123. „Möglichst nebeneinander“ und „nicht nebeneinander“ für dasselbe Paar → oben erscheint ein Widerspruch.
- [ ] 124. „Wünsche eintragen“: Person für Person bis zu 3 Namen antippen, „Weiter“. Gegenseitige Wünsche sind markiert. „Wünsche nicht berücksichtigen“. Unten „Alle Wünsche zurücksetzen“.
- [ ] 125. Sitzplan-Editor: Platz antippen → „Fixieren“ (Stecknadel gefüllt). „Vorschlag erstellen“ → Optionen → nach etwa 1 Sekunde ein Entwurf mit Erklärung. Zeile antippen hebt die Plätze kurz hervor. „Neuer Vorschlag“, „Zurück zum vorherigen Vorschlag“. Die fixierte Person bleibt sitzen.
- [ ] 126. Ohne „Sitzplan speichern“ ändert sich nichts: Seite verlassen → Nachfrage, „Entwurf verwerfen“ → alter Plan bleibt.
- [ ] 127. Zu viele „Platz frei“- oder „vorne“-Regeln → verständliche Erklärung statt Vorschlag, „Ohne diese Regel versuchen“.
- [ ] 128. Von Hand zwei Personen mit „nicht nebeneinander“ zusammensetzen → dezenter Hinweis „Regel verletzt …“. „Sitzplan speichern“ → „Trotzdem speichern?“.
- [ ] 129. „Historie“: Versionen mit Zeitraum und Dauer, „Ansehen“ → „Als Entwurf übernehmen“. „Sitzpaare“: antippen → ＋ / ○ / △ mit Notiz; bei △ „Daraus eine Regel machen?“.
- [ ] 130. Schülerseite → bei „Sitzt in Raum …“ zugeklappt „Frühere Sitznachbarn“ mit Dauer, Monat und Bewertung.
- [ ] 131. Schnellbewertung, Kursseite und PDFs zeigen weder Regeln noch Stecknadeln noch Bewertungen.
- [ ] 132. Schnellbewertung → Stempel wählen → langes Drücken auf einen Gruppentisch stempelt alle Tische des Blocks.

## Z. Neue Seitenleiste, Startseite und Schülerseite (Version 0.9.0)

- [ ] 133. Seitenleiste: Gruppen „Unterricht · Werkzeuge · Einstellungen“ in der Kicker-Schrift. Alle Kurse direkt mit Punkt in Kursfarbe; der Kurs der laufenden Stunde ist mit „· jetzt“ markiert. Bei wenig Höhe klappen Werkzeuge und Einstellungen zu (Überschrift antippen öffnet sie).
- [ ] 134. Notenrechner und Arbeitszeiterfassung zeigen „folgt bald“ (Kalender und Klassenleitung gibt es inzwischen).
- [ ] 135. Kurs antippen → Kursseite mit den Reitern Schüler · Noten · Beobachtungen · Korrekturen · Listen · Sitzplan (ab 0.14.0). Alles wie bisher bedienbar (Notentabelle, Verlauf, Beobachtungsübersicht, Korrekturen, Sitzplan mit Regeln und Historie).
- [ ] 136. Name antippen → Schülerseite: Kurs-Chips, Zeitraum, vier Karten (Gesamtnote mit Balken, Mitarbeit als Smiley-Zeitleiste, Klassenarbeiten mit Notenspiegel ohne Namen, Beobachtungen). Gesamtnote antippen → Berechnung.
- [ ] 137. Unten abgesetzt und zugeklappt: Beobachtungen im Detail, Kurse und frühere Sitznachbarn, Kontakt, Unterstützung und Organisation, Notizen, Grunddaten.
- [ ] 138. „Gesprächsansicht“ einschalten: Band oben, nichts bearbeitbar, interne Bereiche fehlen, in der Berechnung keine Gründe für Überschreibungen. Seite verlassen und zurück → wieder aus.
- [ ] 139. Startseite: Wochenstundenplan (heute mit Textmarker, laufende Stunde umrandet, Ausfall durchgestrichen, Ferien grau), ‹ › und „Heute“. Feld antippen: heute/vergangen → Schnellbewertung, Zukunft → Kursseite.
- [ ] 140. „Heute“: Jetzt-Karte, bewertete Stunden ✓ und blass unten, „noch nicht bewertet“, × für Ausfall, bei Ausfall „…“ → Doch nicht ausgefallen. iPad hochkant: „Heute“ steht oben.
- [ ] 141. Korrekturtracker: ein Feld pro Person (○ offen, ⦸ angefangen, ⊗ korrigiert, ⟲ nachschreiben, NB). Tippen: offen → angefangen → Note eintragen. Lange drücken: nachschreiben, NB, zurück. Änderungen stehen sofort in Korrektur und Notentabelle.
- [ ] 142. (ab 0.14.0) Noten im Tracker sind sichtbar; das Auge blendet sie aus.

## AA. Klassenleitung (Version 0.10.0)

- [ ] 143. Klassenleitung → „Klasse“: vorhandene Klasse antippen (z. B. 8A), Co-Klassenleitung, Raum, Farbe. Eine zweite Klasse anlegen → beide stehen einzeln in der Seitenleiste.
- [ ] 144. Klassenliste: alle mit dieser Klassenangabe, Geburtstag und Alter, Stern bei Geburtstagen in den nächsten 7 Tagen, „Nach Geburtstag sortieren“. „Kontakte“ aufklappen → Telefonnummer antippen öffnet Telefon/FaceTime, E-Mail öffnet Mail.
- [ ] 145. „Schüler“: neue Person anlegen oder vorhandene Person zuordnen → erscheint sofort (in der Schülerverwaltung steht die neue Klasse).
- [ ] 146. „PDF“: Spalten wählen, 2 Abhak-Spalten mit Überschrift → Drucken-Fenster → als PDF sichern.
- [ ] 147. Gespräche: „Gespräch“ mit einer und mit zwei Personen, Art, Teilnehmende, Anlass, Inhalt, Vereinbarungen, Wiedervorlage heute. Textfelder wachsen mit. Schließen mit Änderungen → Nachfrage.
- [ ] 148. Wiedervorlage erscheint oben auf der Klassenseite (mit Namen) und auf der Startseite unten (ohne Namen). Antippen öffnet das Gespräch, „Erledigt“ entfernt sie.
- [ ] 149. Schülerseite → „Notizen“ zeigt die Gesprächsnotizen; in der Gesprächsansicht sind sie nicht zu sehen.
- [ ] 150. Noten: Tabelle Personen × deine Kurse, Zeitraum wechseln, △ bei Note 5 oder schlechter, Zelle antippen → Schülerseite mit diesem Kurs.
- [ ] 151. Dienste: Klassenbuch, Tafel (2 Personen), Ordnung anlegen. „Diese Woche“/„Nächste Woche“. Person ausnehmen, eine Woche tauschen (danach geht es normal weiter). „PDF Dienstplan“: Ferienwochen stehen als „Ferien“ da.
- [ ] 152. Startseite unten: „Geburtstag heute: …“, montags/freitags auch die Geburtstage vom Wochenende.

## AB. Teacher Workspace und Kalender (Version 0.11.0)

Beispieldateien (erfunden) liegen im Projekt unter `testdaten/`. Zum Testen auf dem iPad eine davon in „Dateien“ ablegen oder ihren Inhalt kopieren.

- [ ] 153. Einstellungen → Teacher Workspace → „Aus Teacher Workspace übernehmen“ → „Datei auswählen“ (`teacher-workspace-fuer-noten-app_2026-12-06.json`). Es erscheint „Kurse zuordnen“ mit Vorschlägen. Je Kurs: verknüpfen, als neuen Kurs anlegen oder nicht übernehmen.
- [ ] 154. Vorschau: „Neu · Geändert · Gelöscht · Unverändert“, Bereiche aufklappbar. Unten „Als schriftliche Leistung anlegen?“ für Klassenarbeiten (einzeln oder „Alle“). „Übernehmen“ → „Übernommen“. Einstellungen → Sicherheit und Sicherung: Sicherungspunkt „Vor der Übernahme aus Teacher Workspace“.
- [ ] 155. Dieselbe Datei noch einmal → „Alles ist schon aktuell“. Die Datei vom 08.12. → nur die Änderungen (ein Termin neu, einer geändert, einer gelöscht …). `aeltere-datei_…` → Hinweis „älter als die zuletzt übernommene“, Übernehmen erst nach „Trotzdem übernehmen“.
- [ ] 156. Fehlerhafte Dateien (`fehler-…`) → verständliche Meldung, „Es wurde nichts verändert.“
- [ ] 157. „Aus Zwischenablage einfügen“: Inhalt einer Beispieldatei kopieren und einfügen (falls die App nicht direkt lesen darf, erscheint ein Feld zum Einfügen).
- [ ] 158. Stundenplan: übernommene Pläne mit „TW“, nur der Raum je Feld ist änderbar und bleibt bei einer neuen Übernahme erhalten. Ein eigener Plan für die Zeit davor bleibt sichtbar.
- [ ] 159. Schuljahre und Ferien: Ferien und freie Tage mit „TW“ und Hinweis; keine Knöpfe zum Bearbeiten mehr.
- [ ] 160. Startseite: Ausfall aus Teacher Workspace durchgestrichen mit „fällt aus (Grund) TW“, „…“ zeigt nur „in Teacher Workspace ändern“. Eigene Ausfälle lassen sich weiter zurücknehmen. Klassenarbeit mit ★ in der Woche. Erinnerung „Stunde bewerten“ ohne ausgefallene Stunden.
- [ ] 161. Kalender: Monat (heute mit Textmarker, Ferien als Fläche, Termine mit Uhrzeit, ★ Klassenarbeiten in Kursfarbe, Klemmbrett für Rückgaben). Eintrag antippen → Details. Klassenarbeit: „Zur schriftlichen Leistung“ bzw. „Als schriftliche Leistung anlegen“. Woche: Stunden mit × bei Ausfall.
- [ ] 162. Einstellungen → Teacher Workspace → Verknüpfte Kurse: Zuordnung ändern; bei Abweichung „Name/Farbe aus Teacher Workspace übernehmen“.
- [ ] 163. „Aufgaben an Teacher Workspace übergeben“ (Einstellungen oder Korrektur → „…“): „Als Datei speichern“ öffnet das Teilen-Fenster, „In die Zwischenablage kopieren“ kopiert. In der Datei stehen keine Schülernamen. Danach „Seitdem neu oder geändert: 0“; Korrektur abschließen → 1.
- [ ] 164. Testdatum 9 Tage nach der Übernahme → Startseite oben dezent „Daten aus Teacher Workspace seit 9 Tagen nicht aktualisiert →“.
- [ ] 165. Sicherung erstellen und wiederherstellen → Verknüpfungen und übernommene Daten sind wieder da.

## AC. Kurse-Menü und Stempelleiste (Version 0.12.0)

- [ ] 166. Seitenleiste: „Kurse ▾“ antippen → zugeklappt, daneben bzw. darunter „· jetzt …“ (antippbar). App schließen und wieder öffnen → Zustand bleibt. Aufgeklappt am Ende „＋ Kurs“.
- [ ] 167. Schnellbewertung, iPad quer: Stempelleiste rechts (fünf Smileys, fehlt, Material fehlt, ＋ Bemerkung positiv, △ Bemerkung negativ, Radierer, Rückgängig). Hochkant: unten. Name und Smiley auf den Plätzen bleiben sichtbar.
- [ ] 168. Smiley-Stempel antippen → dunkler Ring (kein Band). Mehrere Plätze antippen → sofort gespeichert, Zahl am Stempel zählt mit. Gleichen Platz noch einmal → entfernt. Anderer Smiley ersetzt.
- [ ] 169. „fehlt“-Stempel auf eine Person mit Smiley → Smiley weg. Smiley-Stempel auf eine Person mit „fehlt“ → „fehlt“ weg, Smiley da. „Material fehlt“ und Beobachtung kommen dazu.
- [ ] 170. ＋ antippen → Pop-up nur mit Stärken (oben „nur ＋ (ohne Text)“, „Häufig“, Kategorien); △ → nur Entwicklungsbereiche. Bemerkung wählen → sie steht klein am Stempel. Mehrere Plätze antippen → Stift-Zeichen auf dem Platz. Aktiven Stempel noch einmal antippen → aus.
- [ ] 171. Radierer entfernt Smiley bzw. „fehlt“. Rückgängig ↶ mehrmals → Schritt für Schritt zurück.
- [ ] 172. Lange auf einen Smiley-Stempel drücken → „Allen ohne Smiley geben?“ → Bestätigung → alle Anwesenden ohne Smiley haben ihn; ein Rückgängig nimmt alle zurück. Langes Drücken auf einen Tisch stempelt alle daran.
- [ ] 173. Kein Stempel aktiv (aktiven Stempel noch einmal antippen) → Tippen öffnet wie gewohnt das Pop-up. Listenansicht: mit Stempel ganze Zeile antippen.
- [ ] 174. Stunde wechseln (‹ ›), Seite verlassen oder automatische Sperre → kein Stempel mehr aktiv. „Mehrere auswählen“ gibt es nicht mehr.
- [ ] 175. Liegen zwei Stunden zur selben Zeit (z. B. eine früher bewertete Stunde und eine aus dem neuen Stundenplan), stehen sie in der Woche der Startseite und im Kalender nebeneinander; beide lassen sich antippen.

## AD. Bullet-Journal-Ansichten (Version 0.14.0)

- [ ] 176. Startseite → Korrekturtracker: Washi-Tape, Kicker „KORREKTUR · RÜCKGABE …“, Titel mit Textmarker, „noch … Tage“. Kästchen: leer, Schrägstrich, Häkchen mit Note unten rechts, gestrichelt mit Pfeil (nachschreiben), gestrichelt „NB“. Punktereihe, „14 / 27“, „Ø …“, Strichliste.
- [ ] 177. Tippen: offen → angefangen → Note eintragen; lange drücken: nachschreiben, NB, zurück. Dieselbe Änderung steht sofort in Korrektur und Notentabelle.
- [ ] 178. Auge oben rechts → Noten, Ø und Strichliste verschwinden; noch einmal → wieder da. Bleibt nach dem Neustart gemerkt.
- [ ] 179. Korrekturansicht: oben derselbe Tracker; „…“ und „Rückgabe ändern“ funktionieren.
- [ ] 180. Kurs → „Noten“: Tracker (Standard) | Tabelle. Tracker: je Bereich eine Spalte „Note“, Schriftlich einzeln, Ø als Ring (gestrichelt = vorläufig, ✎ = überschrieben). Punkte in den Smiley-Farben.
- [ ] 181. „▸ Mündliche Mitarbeit“ → eine Spalte pro Stunde (M D M D F + Datum), ausgefallene Stunden schraffiert, × = fehlt, Σ = Anzahl je Smiley. Namensspalte bleibt beim seitlichen Wischen stehen. Zustand bleibt gemerkt.
- [ ] 182. Punkt einer Stunde antippen → Pop-up wie in der Schnellbewertung; Punkt einer Leistung → Noteneingabe; Bereichs- oder Ø-Punkt → Berechnung; Spaltenkopf → Stunde bzw. Leistung; Name → Schülerseite.
- [ ] 183. Den Reiter „Mitarbeit“ gibt es nicht mehr; ein alter Link dorthin öffnet „Noten“.
- [ ] 184. Kurs → „Listen“ → „Liste“ → Vorlage „Einverständnis + Geld“, Titel, Frist. Kästchen tippen: offen → ✓ → ✓ mit Uhr → – → offen; nach der Frist zuerst „verspätet“. Lange drücken: Zustand und Notiz. Spaltenkopf → „Alle übrigen als abgegeben markieren“. Unten „22 / 27“.
- [ ] 185. Liste ganz abgehakt → rutscht in „Erledigt“. Klassenleitung → „Listen“ genauso für die ganze Klasse. Einstellungen → Sicherheit und Sicherung → „Vorlagen“ bearbeiten.
- [ ] 186. Startseite unten: „Ausflug Zoo · 4 noch offen · Frist …“ (ohne Namen), wenn die Frist in höchstens 3 Tagen ist oder vorbei. „…“ → „Als PDF / drucken“ → Hinweis „nicht verschlüsselt“.

## AE. Farbkonzept, schlanker Kopf, Sternen-Karte (Version 0.15.0)

- [ ] 187. Nach dem Update: Erinnerung „Neue Kursfarben wie in Teacher Workspace“ mit der Liste „alt → Farbe …“ → „Verstanden“. Die App ist heller und kühler (Farben wie Teacher Workspace).
- [ ] 188. Kurs → ✎ → Kursfarbe: 23 runde Farbfelder. Farbe wechseln → Seitenleiste, Kopf, Stundenplan und Sternen-Karte passen sich an.
- [ ] 189. Kursseite: schmaler weißer Kopf mit Farbstreifen links, Name und Kicker in einer Zeile, darunter Zeiten · Anzahl · Raum (Zeiten antippen → Stundenplan; „Raum festlegen“ bzw. Raum antippen → Standardraum). Rechts „Schnellbewertung“ und ✎. Nach unten scrollen → schmale Leiste bleibt oben. Gleich auf der Klassenseite.
- [ ] 190. Startseite: Sternen-Karten (quer 3, hochkant 2 nebeneinander), Schlaufen-Bordüre in Kursfarbe, Überschrift mittig, Rückgabe- und Belohnungszeile unten auf einer Höhe.
- [ ] 191. Offenen Stern antippen → „Wer ist fertig?“ → Name → Note → der nächste Stern füllt sich mit Note und Name; die Note steht sofort in Notentabelle und Korrekturliste.
- [ ] 192. Gefüllten Stern antippen → Note ändern / Andere Person / Zurücknehmen. Im Pop-up „nachschreiben“ bzw. „NB“ → gestrichelter Stern.
- [ ] 193. Korrektur mit Aufgabenpunkten: im Pop-up Punktefelder mit berechneter Note.
- [ ] 194. Belohnungszeile antippen → Text eintragen. Alle Sterne gefüllt → „geschafft!“ und die Belohnung mit Textmarker. Auge blendet die Noten in den Sternen aus.

## AF. Kursseite neu, Listen, Auslosen (Version 0.16.0)

- [ ] 195. Kursseite: Reiter Schüler*innen · Noten · Listen · Auslosen · Sitzplan · Einstellungen; ⚡ Schnellbewertung im Kopf; ✎ öffnet „Einstellungen“.
- [ ] 196. Schüler*innen: E/G antippen (E → G → leer), Sek II Belegung, Symbole FB · DaZ · SB · NA (antippen zeigt die Bedeutung), Stern bei Geburtstag. Auge oben blendet die sensiblen Symbole aus.
- [ ] 197. „Notengespräch“ öffnet die Schülerseite für diesen Kurs in der Gesprächsansicht. „Stammdaten“ öffnet Grunddaten, Kontakt, Unterstützung (mit Nachteilsausgleich) – dieselben Daten wie die Schülerverwaltung.
- [ ] 198. Noten: oben die Sternen-Karten der offenen Korrekturen, „＋ Korrektur“, abgeschlossene zugeklappt; darunter Tracker mit Bereich „EVA / OLZ / Hausaufgaben“.
- [ ] 199. Listen → „Liste“ → Art wählen (oder Vorlage). Abhaken: leer → ✓ → V → MV → leer. Sonstige Liste: Kategorien antippen ordnet zu (Mehrfachauswahl schaltbar). EVA/Hausaufgaben: leer → ✓ → ✓★ → N → U → – → leer; lange drücken: alle Status + Freitext.
- [ ] 200. EVA-Liste mit ✓, N, – → im Noten-Tracker erscheint die Bereichsnote (100+45+0 → 48 % → 3,58). Gewicht des Bereichs in „Einstellungen → Gewichtung“ einstellen (bestehende Kurse: 0 %).
- [ ] 201. Liste öffnen → „Sitzplan“: dieselben Einträge auf dem Sitzplan; Tippen ändert nur den Status, nie den Platz. Filter nach Quartal und Art, Suche, Reihenfolge durch Ziehen der Karten.
- [ ] 202. Schülerseite → Beobachtungen: „Aus Listen (EVA, OLZ, Hausaufgaben)“ mit Zuverlässigkeit und Arbeitshaltung, getrennt von den echten Beobachtungen.
- [ ] 203. Auslosen → Einzelperson: „Drehen“ bzw. Nabe „Spin!“, Ergebnis mit rosa Textmarker, „Schon dran gewesen“, „Alle wieder rein“, „Bewerten →“, Vollbild.
- [ ] 204. Zufallsgruppen: Anzahl oder Größe, Sitzregeln beachten, „Neu mischen“, Namen auf andere Gruppe ziehen, „Als Liste speichern“. Gruppen planen: Name antippen, dann Gruppe antippen.
- [ ] 205. Klassenleitung → „Listen“: dieselben Listen für die ganze Klasse (ohne Noten). Alte Abhaklisten sind als „Abhaken“ übernommen (verspätet → ✓ mit Freitext).

## AG. Kurs archivieren, Glücksrad ohne Scrollen (Version 0.16.1)

- [ ] 206. Kurs → Einstellungen → „Kurs archivieren …“ → „Archivieren“. Der Kurs verschwindet aus dem Kurse-Menü, dem Stundenplan, der Schnellbewertung und der Erinnerung.
- [ ] 207. Kurse-Übersicht → unten „Archivierte Kurse“ → Kurs öffnen: gelber Hinweis „nur lesen“, Noten, Listen und Sitzplan sind sichtbar, aber nicht änderbar.
- [ ] 208. Einstellungen → „Wieder aktivieren“: Der Kurs ist wieder überall da, alle Daten unverändert.
- [ ] 209. Auslosen auf dem iPad quer: Rad links, Ergebnis, „Drehen“ und Schalter rechts daneben – alles ohne Scrollen. Hochkant: alles untereinander, ebenfalls ohne Scrollen.

## AH. Startseite neu, Korrektur-Vorschauen, Papier-Hintergrund (Version 0.17.0)

- [ ] 210. Überall zerknittertes Papier als Hintergrund (Startseite, Kurs, Schülerseite, Einstellungen, Sperrbildschirm). Beim Scrollen steht es still, auch beim Nachfedern am Seitenende kein Rand. Offline (Flugmodus) ebenfalls sichtbar.
- [ ] 211. Kurs → Einstellungen: Zeile „Kürzel“ (z. B. „8A E“). ✎ → Feld „Kürzel“ ändern (höchstens 5 Zeichen).
- [ ] 212. Woche: jede Stunde ein eigenes, gleich großes Feld mit dem Kürzel. Offen in Kursfarbe, angefangen mit kleinem Kreis in der Ecke, eingetragen durchscheinend, ausgefallen gestrichelt und durchgestrichen, ★ bei Klassenarbeit, Ring um die laufende Stunde. Lange drücken: Ausgefallen / Doch nicht ausgefallen / Zur Kursseite.
- [ ] 213. Heute: eine Zeile pro Stunde (auch bei Doppelstunden). Leerer Kreis = offen, halb gefüllter Kreis = angefangen, voller Kreis + durchscheinende Zeile = eingetragen, grau durchgestrichen = ausgefallen (ohne Blitz). Blitz rechts öffnet die Schnellbewertung. Lange drücken: Menü inkl. „Keine Bewertung nötig“.
- [ ] 214. Schnellbewertung: oben „Zwischenstand gespeichert · x von y“. „Stunde abschließen“ → auf der Startseite eingetragen. „Stunde wieder öffnen“ nimmt es zurück. „Zwischenstand speichern“ schließt die Schnellbewertung, die Stunde bleibt „angefangen“.
- [ ] 215. Korrekturen auf der Startseite und im Reiter Noten als kleine Vorschau-Karten. Antippen → große Karte in der Mitte (× / daneben tippen / Esc schließt), danach ist die Vorschau aktuell. Fertige Korrekturen blass mit „geschafft ✓“ dahinter.
- [ ] 216. iPad quer: Woche und Heute nebeneinander, gleich hoch. Hochkant: Heute oben, Woche darunter.
- [ ] 217. Glücksrad: gezogener Name in normaler, fetter Schrift ohne farbige Unterlegung.

## AI. Papier dezenter (Version 0.17.1)

- [ ] 218. Der Papier-Hintergrund ist heller und ruhiger; die Knitter sind nur noch leicht zu sehen. Auch auf dem Sperrbildschirm.

## AJ. Noten mit Tendenz direkt auswählbar (Version 0.17.2)

- [ ] 219. Sternen-Karte → offener Stern → Person → „2−“ antippen: 2− ist gespeichert, der Stern gefüllt, erst dann schließt sich das Pop-up. Unten kurz „Rückgängig“.
- [ ] 220. Alle 16 Sek-I-Noten (1+ … 5−, 6) bzw. in Sek II alle Punkte 15 … 0 sind direkt wählbar; eine vorhandene Note hat einen dunklen Ring.
- [ ] 221. Darunter „nachschreiben“, „NB“ und bei vorhandener Note „Note entfernen“ – alle funktionieren.
- [ ] 222. Dieselbe Auswahl in: Korrekturliste, Schnelleingabe einer Leistung (Knopf mit der Note → Pop-up), Notentabelle/Noten-Tracker, „Überschreiben“ (Grund zuerst, dann Note antippen) und Zeugnisnote (nur ganze Noten).
- [ ] 223. iPad quer und hochkant: Die Auswahl passt ohne Scrollen.

## AK. Notenrechner (Version 0.18.0)

- [ ] 224. Werkzeuge → Notenrechner: oben Titel, Stufe und Gesamtpunktzahl, darunter die Reiter Bepunktung · Englisch · Notenschlüssel · Gespeichert (immer nur ein Block sichtbar). Reiter „Bepunktung“: Gesamtpunktzahl 60 → AFB I 18 · II 30 · III 12. AFB II = 25 eintippen → Gesamt 50, I 15, III 10.
- [ ] 225. „＋ Aufgabe“: Name, AFB (I/II/III) und Punkte. Die Balken bei den AFB zeigen den Ist-Stand („18 von 18“).
- [ ] 226. Reiter „Englisch“: In der Auswahlliste „Jahrgang und Kurs“ „Klasse 8 · E-Kurs (40 %)“ wählen, „Punkte der anderen Aufgaben“ 73 eintippen → Schreibteil 49, Gesamt 122. Inhalt/Sprache nach Standard der Schule 40 % / 60 % → Inhalt 20, Sprache 29 (Wortschatz 10, Grammatik 10, Rechtschreibung/Zeichensetzung 9). „ändern“ erlaubt eine andere Aufteilung nur für diese Arbeit, „Standard 40 / 60“ setzt zurück. Sek II: Schreibanteil frei, Aufteilung ebenfalls 40 / 60.
- [ ] 227. Überall nur ganze Punkte; die Teile ergeben immer genau die Summe (z. B. 47 Punkte → AFB 14 / 24 / 9). Reiter „Notenschlüssel“: Tabelle (Sek I mit oder ohne Tendenzen, Sek II 15 … 0). „Erreichte Punkte“ 42 von 60 → 3+, 41 → 3.
- [ ] 228. „Planung speichern“ → Reiter „Gespeichert“; später wieder öffnen; „…“ → Löschen (mit Rückfrage).
- [ ] 229. „Als Aufgaben in eine Korrektur übernehmen“ → Korrektur wählen → die Aufgaben stehen in der Korrektur (Korrekturen mit schon eingetragenen Aufgabenpunkten sind gesperrt).
- [ ] 230. PDF des Notenschlüssels (weiß, ohne Schülerdaten).
- [ ] 231. Notenschlüssel = Tabelle der Schule: Bei 100 Punkten Sek I 1+ 97–100, 1 92–96 … 5− 20–26, 6 0–19; Sek II 15 = 95–100 … 4 = 40–44 … 0 = 0–19. Andere Gesamtpunktzahl: Grenzen kaufmännisch gerundet (60 Punkte: 1+ ab 58).
- [ ] 232. Neue Korrektur → „Aufgaben und Notenschlüssel“: Der Schulschlüssel ist eingetragen (Hinweis „kaufmännisch gerundet“). Ältere Korrekturen behalten ihren Schlüssel; dort lädt „Schulschlüssel laden“ den neuen.

## AL. Erinnerung „Wie lief's heute?“ (Version 0.19.0)

- [ ] 233. Nach der letzten Stunde des Tages die App öffnen bzw. entsperren: Der Zettel „Wie lief's heute?“ mit Kaffeetasse erscheint – nur mit den Stunden von heute (Doppelstunde = ein Stern), ohne Zähler.
- [ ] 234. Sterne: Umriss = offen, linke Hälfte gefüllt = Zwischenstand, ganz gefüllt = eingetragen, grau gestrichelt = ausgefallen.
- [ ] 235. Stern antippen → Schnellbewertung → „Stunde abschließen“ → zurück: Der Zettel ist wieder da, der Stern füllt sich mit einer kleinen Animation (mit „Bewegung reduzieren“ ohne Animation).
- [ ] 236. Stern lange drücken → „Stunde ist ausgefallen“ (bzw. „Doch stattgefunden“).
- [ ] 237. Alle Sterne gefüllt/ausgefallen → „Alles festgehalten – schönen Feierabend!“, der Zettel schließt sich nach etwa 2,5 Sekunden.
- [ ] 238. „Später“ → frühestens nach 2 Stunden höchstens noch einmal. „Heute nicht mehr erinnern“ → heute nicht mehr, morgen wieder mit den neuen Stunden. Vor dem Ende der letzten Stunde, am Wochenende und in den Ferien: nichts.
- [ ] 239. Startseite → Heute: Stern-Knopf „Wie lief's heute?“ öffnet den Zettel jederzeit. Die Zeile „x Stunden der Woche noch offen“ gibt es nicht mehr; ältere offene Stunden sieht man in der Woche.
- [ ] 240. Einstellungen → Schnellbewertung: Erinnerung an/aus, Zeitraum „nur heute“ / „heute und gestern“ (dann zweite kleine Linie „gestern“). Freitags mit ausstehender Wochensicherung: Zeile „Magst du noch kurz die Woche sichern?“.
- [ ] 241. Im Flugmodus ist die Kaffeetasse trotzdem zu sehen.

## AM. Grade Garden (Version 0.20.0, Auftrag 16)

- [ ] 242. Überall „Grade Garden“: Seitentitel, Kopfzeile mit Pflanzen-Logo, Sperrbildschirm mit Logo. Alle bisherigen Daten sind da.
- [ ] 243. Einstellungen → „Über Grade Garden“: Schritt-für-Schritt-Anleitung für neues Icon ohne Datenverlust (erst übertragen, dann entfernen, neu hinzufügen, einlesen).
- [ ] 244. Sicherungsstern rechts neben dem Schriftzug: Terracotta, wenn eine Sicherung nötig ist, sonst grau. Antippen → Sicherungsfenster. Die Sicherungs-Erinnerung kommt höchstens alle 3 Tage (nie am selben Öffnen wie „Wie lief's heute?“).
- [ ] 245. Disketten-Symbol an allen Speichern- und Sichern-Knöpfen.
- [ ] 246. „Auf anderes Gerät übertragen“ öffnet das Teilen-Menü → AirDrop an den Mac. Auf dem Mac „Sicherung einlesen“: Vorschau mit Gerät, Datum, Kursen, Schüler*innen, Noten; Hinweis bei neueren Änderungen; danach liegt ein Sicherungspunkt vor.
- [ ] 247. Klausurpunkte für 5 Testkinder eintippen, App aus dem App-Umschalter wischen, neu öffnen und entsperren: gleiche Seite, gleiche Werte. „Weiter, wo du warst“ mit „Entwurf verwerfen“.
- [ ] 248. Notenrechner → Englisch: eine Zeile „Kurs [Klasse 8 · E-Kurs · 40 %] · Andere Aufgaben [73] P.“, Ergebnis erst nach der Eingabe (49 / 20 / 29, gesamt 122).
- [ ] 249. Notenschlüssel → „Für Word kopieren“ → in Word (Mac und iPad) einfügen: 16 gleich breite Spalten, 3 Zeilen, zweite Zeile grau, Rahmen. Einstellungen: Schrift, Größe, Notenpunkte-Zeile.
- [ ] 250. Teacher-Workspace-Datei zweimal einlesen → „Keine Neuerungen“. Einstellungen → Teacher Workspace → „Doppelte Termine aufräumen“ zeigt Doppelungen, löscht erst nach Bestätigung.
- [ ] 251. Startseite: „Noch 10 Schultage bis zu den Weihnachtsferien“ (Sonne) und – wenn eingetragen – „Noch 23 Tage bis zur Noteneintragung (Do, 31.12.)“. Kalender → „Noteneintragung eintragen“.
- [ ] 252. Sitzplan: Tische in hellem Holz mit Maserung, Kante und grünen Beinen; Namen gut lesbar. Raum bearbeiten → Tisch antippen → Form: rechteckig / leicht geschwungen / trapezförmig.
- [ ] 253. Kurs → Schüler*innen → „Angaben schnell setzen“: m / w / d und E / G pro Person, sofort gespeichert. Sitzplan → Vorschlag: „Jungen und Mädchen gemischt“ und „E- und G-Kurs gemischt“; darunter „Gemischt: … von … Tischen · … ohne Angabe“.

## AN. Ausfälle aus Teacher Workspace, Washi-Tape „heute“ (Version 0.20.1)

- [ ] 254. Teacher Workspace einlesen: In der Vorschau steht „Termine mit Unterrichtsausfall (sperrt): …“. Steht dort 0, obwohl Wandertage eingetragen sind, setzt Teacher Workspace das Feld nicht.
- [ ] 255. Sperrender Termin (z. B. Wandertag): Die Stunden dieses Tages sind in der Woche grau, in „Wie lief's heute?“ grau gestrichelt, lange drücken zeigt „Ausgefallen: Wandertag“. Mit Uhrzeit nur die überschneidenden Stunden, mit Kurs nur dieser Kurs.
- [ ] 256. Lange drücken → „Doch stattgefunden“. Dieselbe Datei erneut einlesen: Die Stunde bleibt „stattgefunden“.
- [ ] 257. Stunde mit Bewertung im Termin: bleibt bestehen; die Vorschau nennt sie („… hat schon Einträge und bleibt bestehen“).
- [ ] 258. Woche: Nur ein schräges Washi-Tape „heute“ über dem heutigen Tag, kein gelber Textmarker; in anderen Wochen, am Wochenende und in den Ferien kein Tape. Kalender-Monat: kleines Tape hinter der Tageszahl.
- [ ] 259. Mac: Safari → „Ablage → Zum Dock hinzufügen“: Vorschlag „Grade Garden“ mit dem Logo-Icon. Die Dock-App ist zuerst leer → „Sicherung einlesen“.

## AO. Korrektur schnell anlegen und Noten direkt zuweisen (Version 0.21.0)

- [ ] 260. Startseite → Korrekturen → „+ Korrektur“ (auch wenn gerade keine Korrektur offen ist): Pop-up „Neu auf dem Stapel“ mit Kurs, Art, Titel, „Geschrieben am“ (heute), „Rückgabe bis“, Bewertung.
- [ ] 261. Titel eingeben, Enter oder Diskette → die neue Korrektur öffnet sich, die Arbeit steht auch in der Notentabelle des Kurses. Mit „mit Aufgabenpunkten“ öffnet sich zuerst das Aufgaben-Fenster.
- [ ] 262. Gibt es in Teacher Workspace einen Klassenarbeitstermin für den Kurs, erscheint er als Vorschlag-Knopf und füllt Titel und Datum.
- [ ] 263. Testperson antippen (oder einen leeren Stern): Notenauswahl öffnet sich. Note antippen → gespeichert, oben steht „Nächste: …“. Drei Noten hintereinander, dann „Fertig“: Karte zeigt 3/28 und drei gefüllte Sterne.
- [ ] 264. In der Notenauswahl: „angefangen“, „nachschreiben“, „NB“, „überspringen“ und „andere Person“ funktionieren; „Rückgängig“ in der Meldung nimmt die letzte Note zurück.
- [ ] 265. Namen in der Liste lange drücken → Menü mit „angefangen“ / „zurück auf offen“.
- [ ] 266. Aufgaben an Teacher Workspace: Die neue Korrektur steht dort, ohne Rückgabe als „ohne Termin“ am Ende.

## AP. Kleinere Smileys · Eingabemaske „Wer ist im Kurs?“ (Version 0.22.0)

- [ ] 267. Schnellbewertung → „Liste“ mit 28 Testkindern: Smileys klein (ca. 34 px), keine Kästchen, Zeilen kompakt. Gewählter Smiley mit Ring in seiner Farbe, die anderen blass. Alle Smileys sind auf dem iPad gut zu treffen.
- [ ] 268. Werkzeugleiste rechts: Smileys und Symbole kleiner. Sitzplan-Ansicht: alles wie vorher.
- [ ] 269. Einstellungen → Schnellbewertung → „Smiley-Größe in der Liste: mittel“ → größere Smileys in der Liste; Sitzplan unverändert. Zurück auf „klein“.
- [ ] 270. Neuer Kurs, Jahrgang 7, Hauptfach: Schalter „Kurs mit E-/G-Differenzierung“ sichtbar. Bei Q1 und bei E-Kurs/G-Kurs kein Schalter.
- [ ] 271. „Kurs anlegen“ → „Wer ist im Kurs?“ öffnet sich. Mit Schalter: Spalte „Kurs“ (E · G · –), ohne Schalter keine. „Später eintragen“ springt zur Kursseite.
- [ ] 272. 5 Testkinder mit der Tastatur eintragen (Tab/Enter, bei Geschlecht m/w/d tippen) → Diskette → alle gespeichert, nach Nachnamen sortiert.
- [ ] 273. 12 Zeilen aus Numbers kopieren und in ein Feld einfügen → „12 Personen erkannt“, Spalten richtig, „weiblich“ → w, „E“ → E → „Übernehmen“.
- [ ] 274. Leerer Nachname, Mail ohne @, doppelter Name → jeweils ein ruhiger grauer Hinweis.
- [ ] 275. Kurs → Schüler*innen → „Liste bearbeiten“: alle stehen drin; „…“ → „Zeile löschen“ → „Rückgängig“ funktioniert.
- [ ] 276. „Angaben schnell setzen“ und Sitzplan-Vorschlag zeigen die Angaben aus der Maske.
- [ ] 277. Elternmail steht auf der Schülerseite unter Kontakte; nicht im Aufgaben-Export an Teacher Workspace, nicht im Klassenlisten-PDF (dort nur Name und Telefon).

## AQ. Sitzplan überall verknüpfen · Tische größer (Version 0.23.0)

- [ ] 278. Testkurs mit Sitzplan in Raum „C 108“, Stunde im Stundenplan in „C108“ → Schnellbewertung → „Sitzplan“ zeigt den Plan.
- [ ] 279. Testkurs mit Plan nur in B204, Stunde in C108 → Plan aus B204 mit Zeile „Sitzplan aus Raum B204 · Für C108 übernehmen“. Antippen → ab heute eigener Plan für C108 (leerer Raum bekommt die Tische mit).
- [ ] 280. Testkurs ohne Plan → „Noch kein Sitzplan“ → „Sitzplan anlegen“: Tische des Raums sind da, alle Schüler*innen stehen unter „Ohne Platz“.
- [ ] 281. Generator → Vorschlag → „Als Sitzplan übernehmen“ (Diskette) → sofort in der Schnellbewertung und bei „Nach Sitzplan“ in den Listen.
- [ ] 282. Schnellbewertung → „Anpassen“: Smileys und Stempel sind weg. Zwei Personen nacheinander antippen tauscht sie; Ziehen mit dem Finger geht auch; „Vom Platz nehmen“ und „Noch ohne Platz“ funktionieren. „Fertig“ → „Sitzplan gespeichert – gilt ab heute“, Historie hat eine Version mehr, alle Bewertungen der Stunde bleiben bei den Personen. „Rückgängig“ nimmt die Version wieder weg.
- [ ] 283. Kursseite → Reiter „Sitzplan“ → „Anpassen“: gleich wie in der Schnellbewertung.
- [ ] 284. Listen und Noten-Tracker „Nach Sitzplan“: von vorne links bis hinten rechts, Personen ohne Platz am Ende. Ohne Plan: „Noch kein Sitzplan – alphabetisch sortiert“.
- [ ] 285. Plätze deutlich größer, Namen gut lesbar (auch zweizeilig). Der Plan füllt die Breite. Großer Raum: Fläche lässt sich verschieben, Hinweis darunter.
- [ ] 286. Zwei Finger zoomen, „−“ / „+“ / „Einpassen“. App schließen und neu öffnen: Zoom für diesen Raum ist noch da.
- [ ] 287. Editor: „Ohne Platz“ steht als Leiste über dem Plan, Tische rasten weiter im Raster ein. Holzoptik unverändert.
- [ ] 288. Bestehende Sitzpläne und Historie sind nach dem Update unverändert da.

## AR. Schnellbewertung als Pop-up, Speichern, Bemerkungen (Version 0.24.0)

- [ ] 289. Seitenleiste → „Schnellbewertung“: großes Pop-up über der Startseite. × / daneben tippen / nach unten wischen → Startseite wie vorher. Der Eintrag „Schnellbewertung“ ist nicht als aktive Seite markiert.
- [ ] 290. Blitz in Woche oder Heute und „Wie lief's heute?“ öffnen ebenfalls das Pop-up.
- [ ] 291. Pop-up offen lassen, App aus dem App-Umschalter wischen, neu öffnen und entsperren: Pop-up ist wieder offen.
- [ ] 292. Kopfzeile: eine Zeile, weiß, Kursfarbe nur als Punkt; „x von y“, „Zurücksetzen“, „Stunde abschließen“. Kein „Zwischenstand speichern“ mehr.
- [ ] 293. Einstellungen → Schnellbewertung → „nur mit Speichern“: Smiley setzen → Terracotta-Punkt bei „Speichern“. Schließen → „Änderungen speichern?“; „Verwerfen“ → nichts gespeichert; „Speichern“ → gespeichert.
- [ ] 294. „nur mit Speichern“: Smileys setzen, App schließen, neu öffnen → Eingaben sind noch da (aber erst nach „Speichern“ gültig).
- [ ] 295. „Zurücksetzen“ (automatisch): Rückfrage → alle Eingaben der Stunde weg, 10 Sekunden „Rückgängig“. Andere Stunden unverändert. Einstellungen → Sicherungspunkte: „Vor dem Zurücksetzen einer Stunde“.
- [ ] 296. „Zurücksetzen“ (nur mit Speichern): „Zum letzten gespeicherten Stand“ und „Alle Eingaben dieser Stunde entfernen“.
- [ ] 297. Werkzeugleiste: eine schmale Spalte; ein Feld „Bemerkungen“. Pop-up: Kategorien aufklappen, links △, rechts +, Suche, „nur △ / nur + (ohne Text)“. Bemerkung wählen → steht im Feld → Personen antippen; × hebt die Auswahl auf.
- [ ] 298. Sitzplan im Pop-up: schlichte helle Kästen (kein Holz), Name und kleiner Smiley mittig, freie Plätze ohne Kreis. Sitzplan-Seite des Kurses: weiterhin Holztische.

## AS. TPU – gestufte Verwarnungen (Version 0.25.0)

- [ ] 299. Schnellbewertung → Werkzeug „TPU“: Tipp auf eine Testperson schaltet Keine → T → TP → TPU → Keine. Das Kürzel ist schlicht dunkelgrau. Werkzeug aus → Kürzel unsichtbar (Beamer). Einstellungen → „TPU-Kürzel immer anzeigen“ zeigt sie dauerhaft.
- [ ] 300. T → TP → TPU in derselben Stunde → TPU-Übersicht zeigt einen Eintrag mit Stufe TPU (kein T und TP zusätzlich). Zurück auf „Keine“ → Eintrag weg.
- [ ] 301. Langes Drücken auf die Person (TPU-Werkzeug aktiv): Detailfenster mit Stufe, Anlass, Notiz, „weitergegeben“, Entfernen.
- [ ] 302. Modus „nur mit Speichern“: TPU setzen, schließen, „Verwerfen“ → kein Eintrag. Modus automatisch → sofort gespeichert. „Zurücksetzen“ entfernt auch TPU.
- [ ] 303. Smiley und TPU gleichzeitig möglich; Noten-Tracker, Fehlzeiten und „x von y“ ändern sich durch TPU nicht.
- [ ] 304. Schülerseite → Karte „Regelverhalten“: Anzahl T / TP / TPU im gewählten Zeitraum und Kurs, Liste aufklappbar. Q2 gewählt → Einträge aus Q1 zählen nicht. Gesprächsansicht: keine Anlässe, keine Notizen (Anzahl nur mit Einstellung).
- [ ] 305. Werkzeuge → „TPU-Übersicht“: Filter Zeitraum, Kurs, „noch nicht weitergegeben“; Häkchen „weitergegeben“ bleibt nach dem Neuladen.
- [ ] 306. Feedbackbogen: 3× TP + 1× TPU → Satz zu TP mit „Vorgeschlagen wegen: 3× TP im Zeitraum“; 1× T + 1× TP + 1× TPU → allgemeiner Satz; 2 Verwarnungen → kein Satz. Im PDF nur der Satz, keine Zahlen oder Anlässe.
- [ ] 307. TPU-Eintrag und „stört den Unterricht“ in derselben Stunde → im Feedbackbogen zählt die Bemerkung nicht mit. Einstellungen → „Bemerkungen, die zu TPU gehören“.
- [ ] 308. Teacher-Workspace-Export (Aufgaben) enthält keine TPU-Angaben; Startseite, Listen und Auslosen zeigen nichts davon.

## AT. Bemerkungen mit „−“ und Farben · E-Mail-Verteiler (Version 0.26.0)

- [ ] 309. Bemerkungen-Pop-up: links rosa Zeilen mit „−“, rechts grüne mit „+“; Chips „nur − / nur + (ohne Text)“ in denselben Farben; gewählte Bemerkung in der Werkzeugleiste rosa bzw. grün.
- [ ] 310. Nirgends mehr ein Dreieck: Schülerseite, Beobachtungen, Feedback-Editor und PDF, Sitzplan-Historie.
- [ ] 311. Werkzeuge → „E-Mail-Verteiler“: Kurs wählen → alle ausgewählt, Adressen erscheinen. „Keinen“ → leer, Kopieren ausgegraut. „Alle“ → wieder alle.
- [ ] 312. Eine Testperson abwählen → Adressen und Zahlen ändern sich sofort.
- [ ] 313. „Schüler“ → Schülermails; Person ohne Schülermail → „Keine Adresse hinterlegt“.
- [ ] 314. Geschwister mit derselben Elternadresse (andere Groß-/Kleinschreibung) → nur einmal im Textfeld. Feld mit „a@example.org; b@example.org“ → zwei Adressen. Adresse ohne „@“ → „Adresse prüfen“.
- [ ] 315. Schülerseite → Kontakt → „nicht in Verteiler aufnehmen“ → Adresse erscheint nie; sind alle Kontakte ausgeschlossen, zählt die Person als „ohne Adresse“.
- [ ] 316. „Adressen kopieren“ → „Kopiert ✓“ → in Mail-App ins BCC-Feld einfügen: genau der Text aus dem Feld.
- [ ] 317. Kursseite und Klassenleitung → „E-Mail-Verteiler“: Kurs bzw. Klasse ist schon gewählt. Erneut öffnen → wieder alle ausgewählt.
- [ ] 318. Kursmaske → „Spalte „Schülermail“ zeigen“ → eintragen, speichern → im Verteiler unter „Schüler“.

## AU. „Note eingetragen“ · Rückmeldung (Version 0.27.0)

- [ ] 319. Noten → Tabelle → Q1: Gesamtnote einer Testperson antippen → „Note eingetragen“ → kleines Schloss. Auch im Tracker, auf der Schülerseite, in der Gesprächsansicht und im PDF.
- [ ] 320. Danach einen Smiley in Q1 nachtragen → eingetragene Note bleibt, daneben ein kleiner Punkt; Antippen: „Aktuell berechnet: …. Eingetragen: ….“ (nicht in Gesprächsansicht und PDF). „1 Eintrag nach Eintragung erfasst“.
- [ ] 321. Spaltenkopf „Gesamt“ → „alle eintragen“: Vorschau mit Namen und Noten; Personen ohne Note werden übersprungen und genannt.
- [ ] 322. 1. HJ: nutzt für Q1 den eingetragenen Stand (der nachgetragene Smiley ändert das Halbjahr nicht).
- [ ] 323. Bei eingetragener Note ist „Überschreiben“ (✎) gesperrt: „Erst Sperre aufheben“. „Sperre aufheben“ → Rückfrage → 10 Sekunden „Rückgängig“.
- [ ] 324. Mit eingetragener Noteneintragung: Startseite „· 3 Kurse noch nicht eingetragen“ → Liste „12 von 28 eingetragen“.
- [ ] 325. Schülerseite → Karte „Rückmeldung“: drei farbige Bereiche, Vorschläge mit „Vorgeschlagen wegen: …“. Satz abwählen, ändern, anderen aus dem Katalog wählen, „+ eigener Satz“ → bleibt für Person und Zeitraum gespeichert.
- [ ] 326. Gesprächsansicht: nur gewählte Sätze, keine Auslöser, keine Zahlen.
- [ ] 327. Feedbackbogen → Layout „Drei Bereiche“ → PDF ohne Zahlen.
- [ ] 328. Einstellungen → Beobachtungen → „Rückmeldesätze“: Sätze und Tipps je Bemerkung, datenbasierte Sätze, Grenzen, neutraler Satz bearbeiten.

## AV. Leistungstypen · Merkmale · Filter · Belegung (Version 0.28.0)

- [ ] 329. Noten → „Leistung“ → Leistungstyp „Quartals-/Halbjahresnote (bereits vergeben)“ → Q1 → 5 Testkindern Noten geben („Weiter zur nächsten Person“) → Speichern: Note mit Schloss und „übern.“; 1. HJ rechnet damit; Sperre aufheben → wieder berechnet.
- [ ] 330. Leistung vom Typ „Projekt“ (Bereich und Gewicht 2 vorgeschlagen) anlegen, Noten eintragen → fließt in die Berechnung. „+ eigener Typ“ „Hörverstehen“; Einstellungen → Leistungstypen: umbenennen, ausblenden.
- [ ] 331. Kursseite: Merkmal-Chips farbig (E, G, LK1 …, FB, DaZ, SB, NTA); sensible Chips verschwinden mit dem Auge-Schalter; nie in Sitzplan, Schnellbewertung, Gesprächsansicht, PDF.
- [ ] 332. Unter dem Namen klein „E · 8A“ bzw. „LK1 · Q1-2“ in Notentabelle, Tracker, Korrekturliste, Listen; Einstellungen: „Angaben unter dem Namen anzeigen“.
- [ ] 333. „Filter“ (Trichter): G + w → nur passende, „Gefiltert: x von y“; Leistung 5–6; „noch nicht eingetragen“; Zurücksetzen; anderer Kurs → Filter leer. Notentabelle: „Durchschnitt Auswahl“.
- [ ] 334. Schülerseite → Kontakt: Erziehungsberechtigte oben; „Zusatz: Kontakt Schüler*in“ zugeklappt; neuer Kontakt mit „Erziehungsberechtigte*r“.
- [ ] 335. „Angaben schnell setzen“: „Klasse: für alle setzen“ 8A (Rückfrage, wenn schon andere gesetzt); eine Person 8B. In Sek II heißt es „Tutorium“ und es gibt die Belegungs-Chips (zweiter Tipp hebt auf).
- [ ] 336. Nach dem Update: bisher „Schriftlich“ → GKS, „Mündlich“ → GKM. Einstellungen → „Wer schreibt Klausuren?“: AB4 aus → AB4 schreibt in der Korrektur nicht mit.

## AW. Seitenleiste scrollbar · zweite Klasse (Version 0.29.0)

- [ ] 337. Seitenleiste mit allen Kursen, zwei Klassen, aufgeklappten Werkzeugen und Einstellungen: alles per Scrollen erreichbar; Logo oben und „Jetzt sperren“ unten bleiben stehen; unten weicher Verlauf, beim Scrollen eine dünne Leiste.
- [ ] 338. Scrollen in der Seitenleiste bewegt den Inhalt nicht (und umgekehrt). Seite wechseln und App neu öffnen: Scrollposition bleibt.
- [ ] 339. Werkzeuge und Einstellungen zu- und aufklappen; nach dem Neustart wie verlassen.
- [ ] 340. iPad hochkant und quer, Mac im schmalen Fenster: nichts abgeschnitten.
- [ ] 341. „＋ Klasse“ → „9A“, Farbe, Rolle „Co-Klassenleitung“ → „Wer ist in der Klasse?“: vorhandene Personen mit 9A stehen schon drin, neue eintippen, keine Doppelanlage. Seitenleiste: „Klassenleitung“ aufklappbar mit 7B und 9A; 7B unverändert.
- [ ] 342. Mailverteiler, Filter, Listen, Geburtstage je Klasse; im Verteiler beide Klassen auswählbar.
- [ ] 343. Klasse → „…“ → „Klasse archivieren“: verschwindet aus der Seitenleiste, Daten bleiben; unter „Meine Klassen“ → wieder hervorholen.

## AX. Note immer unter dem Punkt · vollständige Namen (Version 0.30.0)

- [ ] 344. Korrektur mit vielen Testkindern öffnen, Noten 1+, 2, 3−, 6 eintragen: Die Note steht sofort fett unter dem Stern, darüber der volle Name (Vorname Nachname) in normaler Schrift.
- [ ] 345. Sek-II-Kurs: 13 eintragen → darunter klein grau „1−“; 0 → „6“; 15 → „1+“. Dasselbe in der Notentabelle und in der Notenauswahl (kleine graue Note auf jedem Knopf).
- [ ] 346. Korrektur mit Aufgabenpunkten: unter der Note klein grau „73 P.“. Einstellungen → Noten → „Aufgabenpunkte unter der Note anzeigen“ aus: nur die Note.
- [ ] 347. NB und „nachschreiben“: grau an derselben Stelle („NB“, „nachschr.“). Überschriebene Note: kleines ✎ daneben. Ohne Note: nichts unter dem Stern.
- [ ] 348. Langer Doppelname (z. B. „Anna-Lena Schmidt-Berger“): zwei Zeilen, keine „…“. Nur wenn zwei Zeilen nicht reichen: Vorname gekürzt („S. Müller-Lüdenscheidt“).
- [ ] 349. Startseite und Kursseite: kleine Karten zeigen unter den Mini-Sternen die Noten (ohne Namen). Antippen → große Karte mit Namen und Noten. Vollständige Korrekturansicht sieht gleich aus.
- [ ] 350. Noten-Tracker: Note unter dem Punkt, in Sek II mit grauer Note darunter; im Halbjahr eingetragene Noten mit Schloss; „nachschr.“ wird nicht abgeschnitten.
- [ ] 351. Einstellungen → „Namensreihenfolge: Nachname, Vorname“: Namen in den Sternen-Karten umgestellt. „Note unter Sek-II-Punkten“ aus: graue Note verschwindet überall.
- [ ] 352. Auge zu: nur die Namen, keine Noten. iPad hochkant und quer: Namen und Noten vollständig sichtbar.

## AY. Sitzplan als Bild exportieren (Version 0.31.0)

- [ ] 353. Kursseite → Sitzplan → „…“ → „Als Bild exportieren“: zuerst der Hinweis „Das Bild enthält Namen und ist nicht verschlüsselt …“. „Nicht mehr anzeigen“ ankreuzen → beim nächsten Mal kommt der Hinweis nicht mehr.
- [ ] 354. Pop-up mit Vorschau: Ansicht, Namen, Tische, Format. Standard: Lehrkraft (Tafel oben), Vorname Nachname, Holzoptik, Bild.
- [ ] 355. „Exportieren“ (Bild): Teilen-Menü öffnet sich (In Dateien sichern, Fotos, AirDrop, Drucken). Dateiname z. B. „sitzplan_8A-Englisch_204_2026-12-08.png“ – ohne Personennamen.
- [ ] 356. Bild ansehen: Kurs, Raum, „gültig ab …“, klein „Grade Garden“; Tafel, Pult, Tische, Namen. Keine Smileys, Noten, Chips, Hinweis-Punkte. Weißer Hintergrund, scharf auch beim Hineinzoomen.
- [ ] 357. Klassen-Ansicht: Plan um 180° gedreht, Tafel unten, Namen aufrecht. Namen „Vorname“ und „Nachname, Vorname“ ausprobieren. „Schlichte Kästen“ statt Holz.
- [ ] 358. Format PDF: eine Seite DIN A4 quer, ganzer Plan mit Rand; ausdrucken.
- [ ] 359. Im Sitzplan-Editor stark hineinzoomen → „…“ → „Als Bild exportieren“: trotzdem der ganze Plan im Bild.
- [ ] 360. Historie → ältere Version „Ansehen“ → „Als Bild exportieren“: „gültig ab“ zeigt das Datum dieser Version.

## AZ. Namen unter leeren Sternen · Anwesenheit · Arbeiten ohne Namen · Quartale (Version 0.32.0)

Beim ersten Start stellt die App das Datenformat auf 28 um (vorher Sicherungspunkt, keine Daten gehen verloren).

- [ ] 361. Neue Korrektur ohne Noten öffnen: unter jedem Stern steht der volle Name. Tipp auf einen leeren Stern → Notenauswahl genau für diese Person (mit „mitgeschrieben“ und „fehlt“).
- [ ] 362. Am Tag der Arbeit: „Anwesenheit erfassen“ → „Alle anwesend“ → zwei Personen antippen: grau gestrichelt mit „fehlt“, alle anderen mit kleinem Häkchen. Zweiter Tipp → wieder mitgeschrieben. „Fertig“.
- [ ] 363. Schnellbewertung derselben Stunde öffnen: die beiden stehen auf „fehlt“. Umgekehrt: in der Schnellbewertung jemanden auf „fehlt“ setzen → in der Korrektur „fehlt“.
- [ ] 364. Startseite am Tag der Arbeit: unter der Korrektur-Karte „Anwesenheit erfassen“ → große Karte im Anwesenheitsmodus.
- [ ] 365. „Alle Fehlenden auf nachschreiben setzen“ → Sterne gestrichelt mit „nachschr.“.
- [ ] 366. „Arbeit ohne Namen“ → Stern „Ohne Namen 1“ am Ende; Note 3 eintragen → zählt nicht im Notenspiegel; oben „1 Arbeit ohne Namen“. Erkennungsmerkmal eintragen.
- [ ] 367. „Ohne Namen 1“ → „Zuordnen“: „Kommt in Frage“ zeigt nur Mitschreibende ohne Note; „Kommt nicht in Frage“ zugeklappt. Bleibt eine Person: „Passt nur auf: …“.
- [ ] 368. Ohne erfasste Anwesenheit: Hinweis „Für den … ist keine Anwesenheit erfasst“, Vorschläge unter „Vielleicht“.
- [ ] 369. Zuordnen → Rückfrage → Note bei der Person, Notenspiegel aktualisiert. „Verlauf“ zeigt den Vermerk; „Rückgängig“ holt die Arbeit zurück.
- [ ] 370. „Eingesammelt: 26“ bei 27 mitgeschrieben → oben „Eingesammelt 26 · mitgeschrieben 27“ (fett).
- [ ] 371. Notentabelle, Zeitraum „1. HJ“: ▸ bei „Gesamt“ → Spalten Q1 und Q2 mit Schloss / „übern.“ / ✎; fehlende Quartalsnote „–“. Zuklappen; App neu öffnen → Zustand gemerkt.
- [ ] 372. Schülerseite, Gesamtnote „1. HJ“: Zeile „Quartale Q1: … · Q2: …“. Berechnung antippen: „Quartale“ als erste Zeile. Gesprächsansicht: ohne „übern.“/„eingetr.“.
- [ ] 373. Noten-Tracker, Zeitraum „1. HJ“: „▸ Ø“ klappt Q1 und Q2 als Spalten auf.

## BA. Notengespräch: Entwicklung mit Kurve und Ziele (Version 0.33.0)

Beim ersten Start stellt die App das Datenformat auf 29 um (vorher Sicherungspunkt, keine Daten gehen verloren).

- [ ] 374. Schülerseite → Zeitraum „1. HJ“ → Karte „Rückmeldung“: Bereich „So hast du dich entwickelt“ (zart blau) mit Kurve: Mitarbeit als Linie, Sterne für Klassenarbeiten (gefüllt) und Tests (Umriss) mit Kurzname und Note, gestrichelte Linie zwischen Q1 und Q2, darunter die Quartalsnoten, Achse mit Worten.
- [ ] 375. Schalter „Hausaufgaben · EVA/OLZ“: dünne gestrichelte Zusatzlinien. Mit wenig Bewertungen: „Für eine Kurve gibt es noch zu wenige Bewertungen.“
- [ ] 376. Sätze in den Gruppen ↗ / → / ↘, höchstens 8, höchstens 2 je Bereich; spezifisch (z. B. „von einer 4 auf eine 2“, „häufig … nur noch einmal“). Unter jedem Satz der Auslöser (nur für dich).
- [ ] 377. Satz abwählen, ändern, gegen einen anderen passenden tauschen, „+ eigener Satz“; Auswahl bleibt nach dem Neuöffnen.
- [ ] 378. Zu einem ↘-Satz erscheint der passende Tipp in „So kannst du dich verbessern“ (wenn dort Platz ist). „Mitarbeit verbessert/schwächer“ steht nicht mehr in den drei Spalten.
- [ ] 379. „Dein Ziel fürs nächste Quartal“ (zart terracotta): 3–5 Vorschläge mit Prüfmerkmal; eines antippen, „Wortlaut anpassen“, „+ eigenes Ziel“; „Ziel vereinbaren“ (höchstens zwei).
- [ ] 380. Im nächsten Quartal: oben „Unser Ziel: …“; in der Rückmeldung „Unser Ziel aus dem letzten Quartal“ mit Vorschlag (erreicht / teilweise / noch nicht) – ändern; passender Satz in der Entwicklung.
- [ ] 381. Gesprächsansicht: nur Sätze, keine Auslöser, keine Prüfmerkmale, keine Durchschnitte/Prozente; Zielauswahl bedienbar, sonst nichts.
- [ ] 382. Feedbackbogen (PDF): das vereinbarte Ziel steht unter „Vereinbarungen / nächste Schritte“.
- [ ] 383. Einstellungen → Beobachtungen → „Entwicklung und Ziele“: Sätze, Wörter und Ziele bearbeiten; leeres Feld = Startausstattung.

## BB. „V“ für Verspätung (Version 0.34.0)

Beim ersten Start stellt die App das Datenformat auf 30 um (vorher Sicherungspunkt, keine Daten gehen verloren).

- [ ] 384. Schnellbewertung: Werkzeug „V“ direkt unter ✕ (fehlt). Tipp auf eine Person → kleines „V“ oben links auf dem Platz; zweiter Tipp → weg. In der Liste steht das V neben dem Namen.
- [ ] 385. Person mit V auf „fehlt“ setzen → V verschwindet (und umgekehrt). Smiley trotz V möglich.
- [ ] 386. Kopfzeile: „… von 28 · 1 fehlt · 2 V“. „Zurücksetzen“ entfernt auch die V dieser Stunde. Speichern wie eingestellt (automatisch / „Speichern“).
- [ ] 387. Noten und Mitarbeit ändern sich durch ein V nicht; V ist keine Fehlzeit.
- [ ] 388. Schülerseite → Karte „Mitarbeit“: „Verspätungen im Zeitraum: …“ aufklappbar mit Daten. Gesprächsansicht: nur „Zu spät gekommen: mehrmals“ o. ä.
- [ ] 389. Rückmeldung: 0 V bei mindestens 15 Stunden → „immer pünktlich“; 2 V / 3–4 V / ab 5 V → Satz mit Tipp. Mit Bemerkung „ist pünktlich und vorbereitet“ kein doppelter Satz.
- [ ] 390. Entwicklung (1. HJ): Q1 viele V, Q2 wenige → „… kamst du häufig zu spät, … nur noch einmal …“. Ab 3 V Zielvorschlag „Ich bin zu Stundenbeginn pünktlich an meinem Platz.“
- [ ] 391. Klassenleitung → Noten: Spalte „V“ (deine Kurse, gewählter Zeitraum). Filter: Gruppe „Verspätungen: keine · 1–2 · 3 und mehr“.

## BC. Klickreihenfolge EVA/OLZ · Monatskästen · Fehlzeiten-Warnung (Version 0.35.0)

Beim ersten Start stellt die App das Datenformat auf 31 um (vorher Sicherungspunkt, keine Daten gehen verloren).

- [ ] 392. EVA/OLZ- und Hausaufgaben-Liste: Feld mehrmals antippen → leer → ✓ → – → N → ✓★ → U → leer. Langes Drücken: alle Status in derselben Reihenfolge. Quoten unverändert.
- [ ] 393. Notentabelle (1. HJ): über den Daten eine Zeile mit Monatskästen („Oktober 2026“, „November 2026“ …), an der Quartalsgrenze eine kräftigere Linie. Ø/Gesamt ohne Kasten.
- [ ] 394. Noten-Tracker (Bereich aufklappen) und Listen mit Datumsspalten: ebenso Monatskästen.
- [ ] 395. In der Tabelle senkrecht scrollen: Bereichs-, Monats- und Datumszeile bleiben oben stehen.
- [ ] 396. Person mit vielen „fehlt“: Symbol neben dem Namen (grau = Hinweis ab 25 %, terracotta = Warnung ab 50 %). Antippen: „Fehlt in … von … erfassten Stunden (… %) …“ und der Untis-Hinweis. Weniger als 6 erfasste Stunden: kein Symbol.
- [ ] 397. Warnung: an der Gesamtnote „Fehlzeiten prüfen“; „Note eingetragen“ → Rückfrage → trotzdem eintragen möglich.
- [ ] 398. Schülerseite → „Mitarbeit“: „Fehlzeiten im Zeitraum: … von … Stunden“. Rückmeldung: Hinweisbalken oben, Satz in „Das klappt noch nicht“, Tipp; Gesprächsansicht ohne Balken und ohne Zahlen.
- [ ] 399. Klassenleitung → Noten: Spalte „Fehlzeiten“ mit Quote und Symbol. Startseite: bei Warnungen im laufenden Quartal „… Personen mit hohen Fehlzeiten“ (ohne Namen) → Liste.
- [ ] 400. Filter „Fehlzeiten: Warnung“ zeigt nur Betroffene. Einstellungen → Noten → „Fehlzeiten-Warnung“: Grenzen ändern bzw. ausschalten → Anzeige passt sich an.

## BD. Sonstige Leistungen · PDF-Vorschau (Version 0.36.0)

Beim ersten Start stellt die App das Datenformat auf 32 um (vorher Sicherungspunkt, keine Daten gehen verloren).

- [ ] 401. Kurs → Noten: neue Gruppe „Sonstige Leistungen“ neben „Tests“. Gewichtung: „Sonstige Leistungen“ mit 0 %, alle Noten unverändert.
- [ ] 402. „+ Leistung“ → Typ „Projekt“ (ebenso Präsentation, Portfolio …): Bereich „Sonstige Leistungen“ ist vorgewählt. Typ „Vokabeltest“: „Tests“.
- [ ] 403. Kurs mit einem Projekt unter „Tests“: Gewichtung zeigt „1 Leistung (Projekt) liegt noch unter Tests“ → „verschieben“ → Prozente einstellen → speichern. Das Projekt steht jetzt unter „Sonstige Leistungen“.
- [ ] 404. Einstellungen → Leistungstypen: Auswahl „schriftlich · Tests · Sonstige Leistungen“; Änderung wirkt beim nächsten Anlegen.
- [ ] 405. Neuer Kurs: Gewichtung Mündlich 50 · Tests 15 · Sonstige Leistungen 15 · EVA 20 %.
- [ ] 406. Noten → PDF → „Notenübersicht“: Vorschau (quer) mit Papier. Notenrechner, Klassenliste, Abhakliste, Rückmeldebögen, Korrektur: Vorschau (hoch).
- [ ] 407. „Drucken“ öffnet das Druckmenü; gedruckt wird nur das Papier (ohne Knöpfe).
- [ ] 408. „Als PDF speichern“: Hinweis erscheint, Druckmenü → Teilen → „In Dateien sichern“ → PDF in Dateien prüfen. „Schließen“ bzw. ✕ führt zurück.

## BE. Ohne Bewertung abschließen · Korrektur-Archiv (Version 0.37.0)

Beim ersten Start stellt die App das Datenformat auf 33 um (vorher Sicherungspunkt, keine Daten gehen verloren). Stunden, die früher „Keine Bewertung nötig“ hatten, gelten jetzt als „ohne Bewertung“.

- [ ] 409. Schnellbewertung → „Ohne Bewertung abschließen“ → Grund „Film“ → „Abschließen“: oben „Ohne Bewertung abgeschlossen · Film“; keine Erinnerung mehr.
- [ ] 410. Heute und Woche: Stunde hell in Kursfarbe mit Strich, „ohne Bewertung · Film“. „Wie lief's heute?“: Stern hell mit Strich, „Alles festgehalten“.
- [ ] 411. Kurs mit Klassenarbeit/Test am selben Tag: „Klassenarbeit/Test“ ist vorausgewählt.
- [ ] 412. Vorher 3 Smileys gesetzt → Rückfrage „Bewertungen behalten?“ → „Behalten“: Smileys bleiben und zählen; „Entfernen“: weg.
- [ ] 413. Mitarbeit-Note vorher/nachher gleich (ohne behaltene Smileys). „fehlt“ in dieser Stunde zählt für die Fehlzeiten.
- [ ] 414. „Doch bewerten“ öffnet die Stunde wieder normal.
- [ ] 415. „Wie lief's heute?“: Stern lange drücken (oder „…“) → „Ohne Bewertung abschließen“. Ebenso lange auf eine Stunde in Heute/Woche drücken.
- [ ] 416. Korrekturen: oben „Archiv · n“ neben „Korrektur“. Korrektur abschließen → „Ins Archiv verschoben“ mit „Rückgängig“. Mit offenen Nachschreibern bleibt sie in der Übersicht.
- [ ] 417. Archiv: nach Kurs gruppiert, neueste zuerst; Ø und kleiner Notenspiegel; Filter Kurs/Quartal, Suche nach Titel.
- [ ] 418. Archiv-Eintrag antippen: nur ansehen (Hinweis oben). „…“ → „Wieder öffnen“ bzw. „Ergebnisse als PDF“. Noten in der Notentabelle unverändert.
- [ ] 419. Kursseite → Noten: kleiner Link „Archiv (n)“ nur für diesen Kurs. Frühere abgeschlossene Korrekturen stehen im Archiv.

## Nach dem Test

Wenn du die Test-Einrichtung löschen und mit echten Daten neu beginnen willst: App-Symbol lange drücken → „App entfernen“. Dabei werden alle Daten **dieser** App gelöscht. Den Passkey „Noten-App“ kannst du unter Einstellungen → Passwörter löschen.
