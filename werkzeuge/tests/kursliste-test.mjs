// Automatische Tests: Eingabemaske „Wer ist im Kurs?“ und Datenformat 22 (Nachtrag „Eingabemaske beim Kurs anlegen“).
// Nur erfundene Daten („Testkind A“, „eltern.a@example.org“).
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const kl = await import("../../js/speicher/kursliste.js");
const auf = await import("../../js/speicher/aufgaben.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
function stand({ eg = true, kursart = "Hauptfach", jahrgang = "8" } = {}) {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "8A Mathe", fach: "Mathe", jahrgang, kursart, farbe: "course-01", notiz: "", egDifferenzierung: eg }];
  return z;
}
const zeile = (vorname, nachname, mail = "", geschlecht = "", niveau = "") => ({ ...kl.leereZeile(), vorname, nachname, mail, geschlecht, niveau });

// E-/G-Spalte
gleich("E/G-Spalte: Sek I mit Schalter", kl.mitNiveau(stand().kurse[0]), true);
gleich("E/G-Spalte: ohne Schalter nicht", kl.mitNiveau(stand({ eg: false }).kurse[0]), false);
gleich("E/G-Spalte: Sek II nie", kl.mitNiveau(stand({ jahrgang: "Q1", kursart: "Grundkurs" }).kurse[0]), false);
gleich("E/G-Spalte: reiner E-Kurs nicht", kl.mitNiveau(stand({ kursart: "E-Kurs" }).kurse[0]), false);

// Erkennen
gleich("Geschlecht erkennen", ["m", "männlich", "W", "weiblich", "divers", "x", "?"].map(kl.geschlechtErkennen), ["m", "m", "w", "w", "d", "d", ""]);
gleich("Kurs erkennen", ["E", "g", "E-Kurs", "Grundkurs", "B"].map(kl.niveauErkennen), ["E", "G", "E", "G", ""]);
const text = [
  "Vorname\tNachname\tElternmail\tGeschlecht\tKurs",
  ...Array.from({ length: 12 }, (_, i) => `Testkind\t${String.fromCharCode(65 + i)}\teltern.${String.fromCharCode(97 + i)}@example.org\t${i % 2 ? "weiblich" : "m"}\t${i % 3 ? "E" : "G"}`),
].join("\r\n");
const erkannt = kl.listeErkennen(text);
gleich("12 Zeilen aus Tabellenkalkulation, Kopfzeile übersprungen", erkannt.length, 12);
gleich("Spalten richtig verteilt (weiblich → w, E → E)", erkannt[1], { personId: null, vorname: "Testkind", nachname: "B", mail: "eltern.b@example.org", schuelermail: "", geschlecht: "w", niveau: "E", klasse: "", belegung: "" });
gleich("Ohne Tabulator: „Nachname, Vorname“", kl.listeErkennen("A, Testkind\nTestkind B")
  .map((x) => [x.vorname, x.nachname]), [["Testkind", "A"], ["Testkind", "B"]]);
gleich("Mehrere Mails mit Komma", kl.mailsAus("eltern.a@example.org, eltern.a2@example.org;"), ["eltern.a@example.org", "eltern.a2@example.org"]);

// Prüfungen
const pr = kl.zeilenPruefen([zeile("Testkind", ""), zeile("Testkind", "C", "eltern.c-example.org"), zeile("Testkind", "D"), zeile("testkind", "d"), kl.leereZeile()]);
gleich("Leerer Nachname → Hinweis", !!pr[0].name, true);
gleich("Mail ohne @ → Hinweis", !!pr[1].mail, true);
gleich("Doppelter Name → „Gibt es schon in diesem Kurs.“", [pr[2].doppelt, pr[3].doppelt], [undefined, "Gibt es schon in diesem Kurs."]);
gleich("Leere Zeile ohne Hinweis", pr[4], {});

// Speichern: 5 Personen per Tastatur
let z = stand();
const fuenf = [zeile("Testkind", "E", "eltern.e@example.org", "w", "E"), zeile("Testkind", "A", "", "m", "G"), zeile("Testkind", "C"), zeile("Testkind", "B", "eltern.b@example.org, eltern.b2@example.org", "d"), zeile("Testkind", "D", "", "", "E"), zeile("Testkind", ""), kl.leereZeile()];
let r = kl.maskeSpeichern(z, "k", fuenf, "2026-12-08");
gleich("5 neu, 1 Zeile ohne Nachnamen übersprungen", [r.neu, r.uebersprungen], [5, 1]);
let zeilen = kl.zeilenAusKurs(z, "k");
gleich("Danach alphabetisch nach Nachname, mit leerer Zeile am Ende", zeilen.map((x) => x.nachname), ["A", "B", "C", "D", "E", ""]);
gleich("Geschlecht in der Person, E/G in der Zugehörigkeit", [m.person(z, zeilen[0].personId).geschlecht, z.zugehoerigkeiten.find((x) => x.person === zeilen[0].personId).niveau], ["m", "G"]);
gleich("Elternmails als Kontakte (zwei Adressen)", m.person(z, zeilen[1].personId).kontakte.map((c) => c.email), ["eltern.b@example.org", "eltern.b2@example.org"]);
gleich("Maske zeigt Elternmails wieder an", zeilen[1].mail, "eltern.b@example.org, eltern.b2@example.org");

// Bearbeiten: Mail ändern, Zeile löschen → verlässt Kurs, Einträge bleiben
zeilen[1].mail = "eltern.b@example.org";
const ohneC = zeilen.filter((x) => x.nachname !== "C");
r = kl.maskeSpeichern(z, "k", ohneC, "2026-12-09");
gleich("Gelöschte Zeile verlässt den Kurs (Person bleibt in der App)", [r.entfernt, m.mitgliedschaften(z, "k").length, z.personen.length], [1, 4, 5]);
gleich("Entfernte Mail ausgetragen", m.person(z, zeilen[1].personId).kontakte.map((c) => c.email), ["eltern.b@example.org"]);
// Vorhandene Person mit fehlendem Nachnamen bleibt trotzdem im Kurs
const z2 = kl.zeilenAusKurs(z, "k");
z2[0].nachname = "";
r = kl.maskeSpeichern(z, "k", z2, "2026-12-10");
gleich("Vorhandene Person mit leerem Nachnamen: bleibt im Kurs, Name unverändert", [r.entfernt, m.person(z, z2[0].personId).nachname], [0, "A"]);

// Person schon in der App (anderer Kurs): nur Fehlendes ergänzen
z = stand();
const alt = m.neuePerson({ vorname: "Testkind", nachname: "F" });
alt.geschlecht = "w";
z.personen.push(alt);
r = kl.maskeSpeichern(z, "k", [zeile("Testkind", "F", "eltern.f@example.org", "m", "E")], "2026-12-08");
gleich("Vorhandene Person: keine Doppelte, Geschlecht nicht überschrieben, Mail ergänzt", [r.neu, z.personen.length, alt.geschlecht, alt.kontakte.map((c) => c.email)], [0, 1, "w", ["eltern.f@example.org"]]);

// Einfügen in die Maske: gleiche Namen ergänzen nur
const zus = kl.zeilenZusammenfuehren([zeile("Testkind", "A", "", "", ""), kl.leereZeile()], [zeile("Testkind", "A", "eltern.a@example.org", "w", "E"), zeile("Testkind", "G")]);
gleich("Einfügen: 1 neu, 1 ergänzt", [zus.hinzu, zus.ergaenzt, zus.zeilen[0].mail, zus.zeilen[0].geschlecht], [1, 1, "eltern.a@example.org", "w"]);

// Ohne E/G-Differenzierung wird kein Niveau gespeichert
z = stand({ eg: false });
kl.maskeSpeichern(z, "k", [zeile("Testkind", "H", "", "m", "E")], "2026-12-08");
gleich("Ohne Differenzierung: kein E/G gespeichert", z.zugehoerigkeiten[0].niveau, undefined);

// Datenformat 21 → 22
const v21 = { ...stand(), formatVersion: 21 };
v21.kurse = [{ id: "k1", schuljahr: "sj", name: "A", jahrgang: "8", kursart: "Hauptfach" }, { id: "k2", schuljahr: "sj", name: "B", jahrgang: "8", kursart: "Hauptfach" }];
v21.zugehoerigkeiten = [{ id: "z1", kurs: "k1", person: "p", niveau: "E", seit: "2026-08-01", bis: null }];
const v22 = f.aufAktuellenStand(v21);
gleich("Format 22: Kurs mit vorhandenem E/G bekommt Differenzierung, anderer nicht, nichts verloren", [v22.formatVersion, v22.kurse.map((k) => k.egDifferenzierung), v22.zugehoerigkeiten[0].niveau], [f.FORMAT_VERSION, [true, false], "E"]);

// Elternmail geht nie an Teacher Workspace
z = stand();
kl.maskeSpeichern(z, "k", [zeile("Testkind", "A", "eltern.a@example.org")], "2026-12-08");
z.leistungen = [{ id: "l", kurs: "k", bereich: "schriftlich", titel: "Klassenarbeit 1", datum: "2026-12-01", gewicht: 1, eintraege: {}, korrektur: { rueckgabe: "2026-12-15", status: {} } }];
const exportText = JSON.stringify(auf.dateiErstellen(z, new Date("2026-12-08T10:00:00")));
gleich("Aufgaben-Export an Teacher Workspace enthält keine Elternmail", exportText.includes("example.org"), false);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
