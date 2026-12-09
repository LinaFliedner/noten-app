// Automatische Tests: zweite Klasse in der Klassenleitung, „Wer ist in der Klasse?“ (Nachtrag 09.12.). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const kl = await import("../../js/speicher/klassen.js");
const ml = await import("../../js/speicher/kursliste.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.personen = [
    { ...m.neuePerson({ vorname: "Testkind", nachname: "A" }), id: "a", klassen: { sj: "7B" } },
    { ...m.neuePerson({ vorname: "Testkind", nachname: "B" }), id: "b", klassen: { sj: "9A" } },
    { ...m.neuePerson({ vorname: "Testkind", nachname: "C" }), id: "c", klassen: {} },
  ];
  z.klassen = [kl.neueKlasse({ schuljahr: "sj", bezeichnung: "7B", farbe: "course-03" })];
  return z;
}

// Zweite Klasse: 7B bleibt unverändert
let z = stand();
const vorher = JSON.stringify(z.klassen[0]);
z.klassen.push(kl.neueKlasse({ schuljahr: "sj", bezeichnung: "9A", farbe: "course-07", rolle: "co" }));
gleich("Zwei Klassen, 7B unverändert", [kl.meineKlassen(z, "sj").map((k) => k.bezeichnung), JSON.stringify(z.klassen[0]) === vorher], [["7B", "9A"], true]);
gleich("Rolle der zweiten Klasse", kl.rolleText(z.klassen[1]), "Co-Klassenleitung");
const k9 = z.klassen[1];

// Maske: vorhandene Person mit 9A erscheint sofort
gleich("Maske zeigt vorhandene 9A-Person", ml.zeilenAusKlasse(z, k9).filter((x) => x.personId).map((x) => x.personId), ["b"]);
// Neue Zeilen: „Testkind C“ existiert schon (ohne Klasse) → keine Doppelanlage; „Testkind D“ ist neu
const zeilen = [...ml.zeilenAusKlasse(z, k9).filter((x) => x.personId), { ...ml.leereZeile(), vorname: "Testkind", nachname: "C" }, { ...ml.leereZeile(), vorname: "Testkind", nachname: "D", mail: "eltern.d@example.org", geschlecht: "w" }];
const r = ml.maskeSpeichernKlasse(z, k9.id, zeilen);
gleich("Gespeichert: 1 neu, 2 aktualisiert, keine Doppelanlage", [r.neu, r.aktualisiert, z.personen.length], [1, 2, 4]);
gleich("Mitglieder 9A über die Klassenangabe", kl.mitglieder(z, k9).map((p) => p.nachname), ["B", "C", "D"]);
gleich("7B unverändert", kl.mitglieder(z, z.klassen[0]).map((p) => p.nachname), ["A"]);
// Zeile gelöscht → Klassenangabe entfernt, Person bleibt
const r2 = ml.maskeSpeichernKlasse(z, k9.id, ml.zeilenAusKlasse(z, k9).filter((x) => x.nachname !== "C"));
gleich("Gelöschte Zeile: Klassenangabe weg, Person bleibt", [r2.entfernt, kl.mitglieder(z, k9).length, z.personen.length, m.klasseVon(z.personen.find((p) => p.id === "c"), "sj")], [1, 2, 4, ""]);

// Archivieren: aus der Seitenleiste weg, Daten bleiben
k9.archiviert = true;
gleich("Archiviert: nicht mehr in „meine Klassen“, mit Archiv weiter da", [kl.meineKlassen(z, "sj").length, kl.meineKlassen(z, "sj", { mitArchiv: true }).length, kl.mitglieder(z, k9).length], [1, 2, 2]);

// Datenformat 26 → 27
const alt = { ...stand(), formatVersion: 26 };
delete alt.klassen[0].rolle;
delete alt.klassen[0].archiviert;
const neu = f.aufAktuellenStand(alt);
gleich("Format 27: Rolle Klassenleitung, nicht archiviert, sonst gleich", [neu.formatVersion, neu.klassen[0].rolle, neu.klassen[0].archiviert, neu.klassen[0].bezeichnung], [f.FORMAT_VERSION, "leitung", false, "7B"]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
