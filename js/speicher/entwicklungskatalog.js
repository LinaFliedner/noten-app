// Katalog „So hast du dich entwickelt“ und „Ziele fürs nächste Quartal“ (Nachtrag 13.12., Fassung 2).
// Startausstattung – alle Texte sind in den Einstellungen bearbeitbar (einstellungen.entwicklung).
// KEINE Textgenerierung: Die App setzt nur festgelegte Platzhalter ein:
//   {test} {testtyp} {leistung} {note_vorher} {note_jetzt} {haeufig_vorher} {haeufig_jetzt} {quote_wort} {q_vorher} {q_jetzt} {ziel}

export const SAETZE = {
  // Mitarbeit
  mitarbeitDeutlichBesser: { gruppe: "Mitarbeit", name: "deutlich verbessert", text: "Deine Mitarbeit hat sich {q_jetzt} deutlich verbessert – du bist viel öfter aktiv dabei als {q_vorher}." },
  mitarbeitLeichtBesser: { gruppe: "Mitarbeit", name: "leicht verbessert", text: "Deine Mitarbeit ist {q_jetzt} besser geworden als {q_vorher}." },
  mitarbeitStabilGut: { gruppe: "Mitarbeit", name: "stabil gut", text: "Du arbeitest durchgehend gut mit – darauf kannst du stolz sein." },
  mitarbeitStabilMittel: { gruppe: "Mitarbeit", name: "stabil mittel", text: "Deine Mitarbeit ist gleichmäßig; mit etwas mehr Einsatz ist noch mehr drin." },
  mitarbeitStabilSchwach: { gruppe: "Mitarbeit", name: "stabil schwach", text: "Deine Mitarbeit ist noch nicht richtig in Schwung gekommen." },
  mitarbeitLeichtSchlechter: { gruppe: "Mitarbeit", name: "leicht schwieriger", text: "Deine Mitarbeit ist {q_jetzt} etwas schwächer geworden." },
  mitarbeitDeutlichSchlechter: { gruppe: "Mitarbeit", name: "deutlich schwieriger", text: "Deine Mitarbeit hat {q_jetzt} deutlich nachgelassen." },
  mitarbeitWendeAuf: { gruppe: "Mitarbeit", name: "Wende ↗", text: "Nach einer schwierigeren Phase hast du in den letzten Wochen wieder richtig aufgeholt." },
  mitarbeitWendeAb: { gruppe: "Mitarbeit", name: "Wende ↘", text: "Am Anfang lief es gut, in den letzten Wochen ist es schwieriger geworden." },
  mitarbeitSchwankend: { gruppe: "Mitarbeit", name: "schwankend", text: "Deine Mitarbeit schwankt noch stark – an manchen Tagen läuft es sehr gut, an anderen weniger." },
  // Klassenarbeiten / Klausuren
  arbeitBesser: { gruppe: "Klassenarbeiten / Klausuren", name: "verbessert", text: "In {test} hast du dich von einer {note_vorher} auf eine {note_jetzt} verbessert." },
  arbeitGleichGut: { gruppe: "Klassenarbeiten / Klausuren", name: "gleich, gut", text: "Deine Klassenarbeiten sind konstant gut ({note_vorher} und {note_jetzt})." },
  arbeitGleich: { gruppe: "Klassenarbeiten / Klausuren", name: "gleich, sonst", text: "Deine Klassenarbeiten sind auf gleichem Niveau geblieben." },
  arbeitSchlechter: { gruppe: "Klassenarbeiten / Klausuren", name: "schwieriger", text: "{test} ist mit einer {note_jetzt} schwächer ausgefallen als die Arbeit davor." },
  // Tests
  testBesser: { gruppe: "Tests", name: "verbessert", text: "Im {test} hast du dich gegenüber dem letzten Test von einer {note_vorher} auf eine {note_jetzt} verbessert." },
  testReihe: { gruppe: "Tests", name: "Reihe besser", text: "Deine {testtyp}-Ergebnisse werden von Test zu Test besser." },
  testKonstantGut: { gruppe: "Tests", name: "konstant gut", text: "In deinen {testtyp}s bist du konstant gut." },
  testSchlechter: { gruppe: "Tests", name: "schwieriger", text: "Im {test} lief es mit einer {note_jetzt} schlechter als beim letzten Mal." },
  vokabelZusatz: { gruppe: "Tests", name: "Vokabeltest schwieriger (Zusatz)", text: "Beim Vokabellernen lohnt es sich, wieder regelmäßiger dranzubleiben." },
  // Weitere Leistungen
  leistungGelungen: { gruppe: "Weitere Leistungen", name: "gelungen", text: "Dein {leistung} ist dir besonders gut gelungen." },
  leistungSchwierig: { gruppe: "Weitere Leistungen", name: "schwieriger", text: "Bei deinem {leistung} hat noch einiges gefehlt." },
  // Quartale
  quartalBesser: { gruppe: "Quartale", name: "verbessert", text: "{q_jetzt} hast du dich insgesamt gegenüber {q_vorher} verbessert." },
  quartalGleich: { gruppe: "Quartale", name: "gleich", text: "Deine Leistungen sind über beide Quartale stabil geblieben." },
  quartalSchlechter: { gruppe: "Quartale", name: "schwieriger", text: "{q_jetzt} ist es insgesamt schwieriger geworden als {q_vorher}." },
  // Hausaufgaben und Lernzeit
  hausaufgabenBesser: { gruppe: "Hausaufgaben und Lernzeit", name: "Hausaufgaben verbessert", text: "Deine Hausaufgaben hast du {q_jetzt} {quote_wort} erledigt – deutlich zuverlässiger als {q_vorher}." },
  hausaufgabenStabilGut: { gruppe: "Hausaufgaben und Lernzeit", name: "Hausaufgaben stabil gut", text: "Deine Hausaufgaben erledigst du {quote_wort}." },
  hausaufgabenSchlechter: { gruppe: "Hausaufgaben und Lernzeit", name: "Hausaufgaben schwieriger", text: "Deine Hausaufgaben sind {q_jetzt} öfter ausgeblieben als {q_vorher}." },
  evaBesser: { gruppe: "Hausaufgaben und Lernzeit", name: "EVA/OLZ verbessert", text: "Deine Aufgaben in der Lernzeit erledigst du inzwischen {quote_wort} – ein großer Schritt nach vorn." },
  evaStabilGut: { gruppe: "Hausaufgaben und Lernzeit", name: "EVA/OLZ stabil gut", text: "In der Lernzeit erledigst du deine Aufgaben {quote_wort}." },
  evaSchlechter: { gruppe: "Hausaufgaben und Lernzeit", name: "EVA/OLZ schwieriger", text: "In der Lernzeit hast du {q_jetzt} weniger geschafft als {q_vorher}." },
  // Material
  materialBesser: { gruppe: "Material", name: "verbessert", text: "{q_vorher} fehlte dein Material {haeufig_vorher}, {q_jetzt} nur noch {haeufig_jetzt}." },
  materialStabilGut: { gruppe: "Material", name: "stabil gut", text: "Dein Material hast du zuverlässig dabei." },
  materialSchlechter: { gruppe: "Material", name: "schwieriger", text: "{q_jetzt} fehlte dein Material {haeufig_jetzt} – öfter als {q_vorher}." },
  // Pünktlichkeit (Nachtrag 15.12.)
  verspaetungBesser: { gruppe: "Pünktlichkeit", name: "deutlich weniger", text: "{q_vorher} kamst du {haeufig_vorher} zu spät, {q_jetzt} nur noch {haeufig_jetzt} – du bist deutlich pünktlicher geworden." },
  verspaetungSchlechter: { gruppe: "Pünktlichkeit", name: "deutlich mehr", text: "{q_jetzt} kamst du öfter zu spät als {q_vorher}." },
  // Anwesenheit (Nachtrag 16.12.)
  fehlzeitBesser: { gruppe: "Anwesenheit", name: "deutlich regelmäßiger", text: "{q_jetzt} warst du deutlich regelmäßiger im Unterricht als {q_vorher}." },
  fehlzeitSchlechter: { gruppe: "Anwesenheit", name: "deutlich häufiger gefehlt", text: "{q_jetzt} hast du deutlich häufiger gefehlt als {q_vorher}." },
  // Regelverhalten inkl. TPU
  regelBesser: { gruppe: "Regelverhalten", name: "verbessert", text: "Du hast {q_jetzt} deutlich seltener Ermahnungen gebraucht – das ist ein echter Fortschritt." },
  regelSchlechter: { gruppe: "Regelverhalten", name: "schwieriger", text: "{q_jetzt} hast du öfter Ermahnungen gebraucht als {q_vorher}." },
  // Bemerkungen (Vorsätze)
  staerkeNeu: { gruppe: "Bemerkungen", name: "Stärke neu (Vorsatz)", text: "Neu ist: " },
  entwicklungZuletzt: { gruppe: "Bemerkungen", name: "schwieriger geworden (Vorsatz)", text: "Zuletzt: " },
  staerkeWeg: { gruppe: "Bemerkungen", name: "Stärke weggefallen", text: "{bereich} lief es {q_vorher} besser als zuletzt." },
  // Ziel aus dem letzten Quartal
  zielErreicht: { gruppe: "Ziel", name: "erreicht", text: "Dein Ziel „{ziel}“ hast du erreicht – super!" },
  zielTeilweise: { gruppe: "Ziel", name: "teilweise erreicht", text: "An deinem Ziel „{ziel}“ hast du gut gearbeitet – du bist schon ein gutes Stück weitergekommen." },
  zielNicht: { gruppe: "Ziel", name: "noch nicht erreicht", text: "Dein Ziel „{ziel}“ hast du noch nicht ganz erreicht – wir schauen gemeinsam, was dir dabei helfen kann." },
  // Abschluss
  abschluss: { gruppe: "Abschluss", name: "auf gutem Weg (optional)", text: "Du bist auf einem guten Weg – mach weiter so!" },
  // Tipp zu Tests (für „So kannst du dich verbessern“)
  tippTest: { gruppe: "Tipps", name: "Tipp zu Tests", text: "Fang ein paar Tage vor dem nächsten Test an zu lernen und übe in kleinen Portionen." },
};

// Bemerkungen: Entwicklungsbereich ist weniger geworden (↗) – Schlüssel = Text der Kurzbeobachtung (klein)
export const BEMERKUNG_BESSER = {
  "lässt sich leicht ablenken": "Du lässt dich inzwischen deutlich seltener ablenken.",
  "beginnt aufgaben erst nach aufforderung": "Du fängst mit Aufgaben inzwischen viel öfter von selbst an.",
  "arbeitet oberflächlich": "Deine Ergebnisse sind inzwischen genauer und vollständiger.",
  "hausaufgaben fehlen": "Deine Hausaufgaben fehlen inzwischen viel seltener.",
  "hält absprachen nicht ein": "Auf deine Absprachen kann man sich inzwischen besser verlassen.",
  "braucht häufig unterstützung beim start": "Der Start in Aufgaben gelingt dir inzwischen öfter allein.",
  "wartet auf hilfe, statt es selbst zu versuchen": "Du versuchst Aufgaben inzwischen öfter zuerst selbst.",
  "hefter unvollständig": "Dein Hefter ist inzwischen deutlich vollständiger.",
  "arbeitsblätter fehlen": "Deine Arbeitsblätter hast du inzwischen viel öfter dabei.",
  "nutzt tablet/handy für unterrichtsfremdes": "Das Tablet nutzt du inzwischen meistens für die Aufgabe.",
  "geht unachtsam mit material um": "Mit Material gehst du inzwischen sorgfältiger um.",
  "beteiligt sich selten": "Du beteiligst dich inzwischen häufiger am Unterrichtsgespräch.",
  "ruft rein": "Früher hast du öfter hineingerufen – inzwischen meldest du dich und wartest, bis du drankommst.",
  "bringt wenig eigene ideen ein": "Du bringst inzwischen öfter eigene Ideen ein.",
  "stört die gruppenarbeit": "In der Gruppenarbeit trägst du inzwischen mehr zum gemeinsamen Ergebnis bei.",
  "geht unfreundlich mit anderen um": "Im Umgang mit anderen bist du inzwischen freundlicher.",
  "stört den unterricht": "Du störst den Unterricht inzwischen deutlich seltener.",
  "hält gesprächsregeln nicht ein": "Die Gesprächsregeln hältst du inzwischen besser ein.",
  "wirkt unsicher": "Du wirkst inzwischen sicherer und traust dir mehr zu.",
  "reagiert ablehnend auf kritik": "Mit Rückmeldungen gehst du inzwischen gelassener um.",
};

// Bereichs-Einsetzungen für „{bereich} lief es … besser“ (Kategorie der Kurzbeobachtung)
export const BEREICH_EINSETZUNG = {
  "arbeitshaltung und leistungsbereitschaft": "Bei deiner Arbeitshaltung",
  "zuverlässigkeit": "Bei deiner Zuverlässigkeit",
  "selbstständigkeit": "Beim selbstständigen Arbeiten",
  "organisation": "Bei deiner Organisation",
  "umgang mit material und medien": "Beim Umgang mit Material und Medien",
  "mündliche beteiligung": "Bei deiner mündlichen Beteiligung",
  "kreativität": "Bei deinen eigenen Ideen",
  "sozialverhalten": "Im Umgang mit anderen",
  "regelverhalten": "Beim Einhalten der Regeln",
  "persönliche entwicklung": "Bei deiner persönlichen Entwicklung",
};

export const HAEUFIG = { 0: "kein einziges Mal", 1: "einmal", 2: "zweimal", mehrmals: "mehrmals", haeufig: "häufig" };
export const QUOTE = { fastImmer: "fast immer", meistens: "meistens", oft: "oft, aber nicht immer", manchmal: "nur manchmal" };

// Ziele: anlass = Schlüssel für die Auswahl; pruefung = feste Regel (siehe entwicklung.js zielPruefen); hinweis = Prüfmerkmal als Text
export const ZIELE = {
  mitarbeit: { anlass: "Mitarbeit schwach/↘", text: "Ich melde mich in jeder Stunde mindestens zweimal.", hinweis: "Mitarbeit im Zeitraum mindestens 0,5 besser oder ≥ 3× „meldet sich häufig“" },
  beteiligt: { anlass: "beteiligt sich selten", text: "Ich melde mich in jeder Stunde mindestens einmal – auch eine Frage zählt.", hinweis: "„beteiligt sich selten“ ≤ 1× und Mitarbeit nicht schlechter" },
  reinrufen: { anlass: "ruft rein", text: "Ich melde mich und warte, bis ich drankomme.", hinweis: "„ruft rein“ ≤ 1×" },
  ablenkung: { anlass: "lässt sich leicht ablenken", text: "Ich lege zu Beginn jeder Arbeitsphase alles weg, was ich nicht brauche.", hinweis: "„lässt sich leicht ablenken“ höchstens halb so oft wie vorher und ≤ 1×" },
  beginnt: { anlass: "beginnt erst nach Aufforderung", text: "Ich fange spätestens zwei Minuten nach dem Arbeitsauftrag an.", hinweis: "Bemerkung ≤ 1×" },
  oberflaechlich: { anlass: "arbeitet oberflächlich", text: "Ich kontrolliere am Ende jede Aufgabe noch einmal auf Vollständigkeit.", hinweis: "Bemerkung ≤ 1×" },
  hilfe: { anlass: "wartet auf Hilfe / braucht Unterstützung", text: "Ich versuche es zuerst allein, schaue dann ins Heft und frage erst danach.", hinweis: "beide Bemerkungen zusammen ≤ 1× oder „löst Aufgaben selbstständig“ ≥ 2×" },
  hausaufgaben: { anlass: "Hausaufgaben ↘/fehlen", text: "Ich habe meine Hausaufgaben jedes Mal vollständig dabei.", hinweis: "Hausaufgaben-Quote ≥ 90 %" },
  eva: { anlass: "EVA/OLZ ↘", text: "Ich erledige in der Lernzeit alle Pflichtaufgaben.", hinweis: "EVA/OLZ-Quote ≥ 90 %" },
  anwesenheit: { anlass: "Fehlzeiten ab Hinweis-Stufe", text: "Ich bin in jeder Stunde da – und wenn ich fehle, hole ich den Stoff bis zur nächsten Stunde nach.", hinweis: "Fehlquote im nächsten Zeitraum unter 25 %" },
  puenktlich: { anlass: "mindestens 3 Verspätungen", text: "Ich bin zu Stundenbeginn pünktlich an meinem Platz.", hinweis: "höchstens 1 Verspätung im nächsten Zeitraum" },
  material: { anlass: "Material fehlt", text: "Ich packe meine Tasche am Abend vorher nach dem Stundenplan.", hinweis: "„Material fehlt“ ≤ 1×" },
  hefter: { anlass: "Hefter unvollständig / Arbeitsblätter fehlen", text: "Ich hefte jedes Blatt sofort ein und vergleiche einmal pro Woche meinen Hefter.", hinweis: "Bemerkungen ≤ 1×" },
  tablet: { anlass: "Tablet/Handy", text: "Ich nutze das Tablet nur für die Aufgabe.", hinweis: "Bemerkung ≤ 1×" },
  gruppe: { anlass: "stört die Gruppenarbeit", text: "Ich übernehme in jeder Gruppenarbeit eine feste Rolle.", hinweis: "Bemerkung ≤ 1× oder „arbeitet gut im Team“ ≥ 2×" },
  unfreundlich: { anlass: "geht unfreundlich mit anderen um", text: "Ich spreche mit allen so, wie ich selbst angesprochen werden möchte.", hinweis: "Bemerkung 0×" },
  regel: { anlass: "Regelverhalten / TPU / stört den Unterricht", text: "Ich setze eine Erinnerung sofort um, damit es bei einer Ermahnung bleibt.", hinweis: "Verwarnungen und „stört den Unterricht“ zusammen höchstens halb so oft wie vorher" },
  test: { anlass: "Test/Arbeit ≤ 4 oder ↘", text: "Ich fange drei Tage vor jedem Test an zu lernen und mache mir einen kleinen Lernplan.", hinweis: "nächste Test-/Arbeitsnote mindestens eine Note besser" },
  vokabel: { anlass: "Vokabeltest ↘", text: "Ich lerne an jedem Schultag zehn Minuten Vokabeln.", hinweis: "nächster Vokabeltest mindestens eine Note besser oder ≤ 2" },
  unsicher: { anlass: "wirkt unsicher", text: "Ich stelle jede Woche mindestens eine Frage, wenn ich etwas nicht verstehe.", hinweis: "„wirkt unsicher“ ≤ 1× oder „traut sich mehr zu“ ≥ 1×" },
  kritik: { anlass: "reagiert ablehnend auf Kritik", text: "Ich höre mir Rückmeldungen ruhig an und setze einen Tipp davon um.", hinweis: "Bemerkung 0× oder „nimmt Feedback an“ ≥ 1×" },
  staerkeHelfen: { anlass: "Stärke ausbauen: hilft anderen / Team", text: "Ich unterstütze einmal pro Woche jemanden, der Hilfe braucht.", hinweis: "„hilft anderen“ ≥ 2×", staerke: true },
  staerkeMitarbeit: { anlass: "Stärke ausbauen: Mitarbeit gut", text: "Ich präsentiere in diesem Quartal mindestens einmal ein Ergebnis vor der Klasse.", hinweis: "von Hand", staerke: true },
  staerkeTests: { anlass: "Stärke ausbauen: Tests gut", text: "Ich nehme mir jede Woche eine Zusatz- oder Knobelaufgabe vor.", hinweis: "von Hand", staerke: true },
  staerkeIdeen: { anlass: "Stärke ausbauen: Kreativität", text: "Ich bringe in jeder Unterrichtsreihe eine eigene Idee ein.", hinweis: "„bringt eigene Ideen ein“ ≥ 2×", staerke: true },
};

// Kurzbeobachtung (Text, klein) → Ziel
export const BEMERKUNG_ZIEL = {
  "beteiligt sich selten": "beteiligt",
  "ruft rein": "reinrufen",
  "lässt sich leicht ablenken": "ablenkung",
  "beginnt aufgaben erst nach aufforderung": "beginnt",
  "arbeitet oberflächlich": "oberflaechlich",
  "wartet auf hilfe, statt es selbst zu versuchen": "hilfe",
  "braucht häufig unterstützung beim start": "hilfe",
  "hausaufgaben fehlen": "hausaufgaben",
  "hefter unvollständig": "hefter",
  "arbeitsblätter fehlen": "hefter",
  "nutzt tablet/handy für unterrichtsfremdes": "tablet",
  "stört die gruppenarbeit": "gruppe",
  "geht unfreundlich mit anderen um": "unfreundlich",
  "stört den unterricht": "regel",
  "hält gesprächsregeln nicht ein": "regel",
  "wirkt unsicher": "unsicher",
  "reagiert ablehnend auf kritik": "kritik",
  // Stärken → „Stärke ausbauen“
  "hilft anderen": "staerkeHelfen",
  "arbeitet gut im team": "staerkeHelfen",
  "bringt eigene ideen ein": "staerkeIdeen",
  "findet originelle lösungen": "staerkeIdeen",
};
