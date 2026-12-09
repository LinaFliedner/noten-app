// Automatische Tests: E-Mail-Verteiler (Nachtrag 09.12.). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const v = await import("../../js/speicher/verteiler.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const k = (email, nichtVerteiler = false) => ({ id: email, name: "", beziehung: "", telefon: "", email, nichtVerteiler });
const personen = [
  { id: "a", nachname: "A", vorname: "Testkind", schuelermail: "kind.a@schule.example.org", kontakte: [k("eltern.a@example.org"), k("eltern.a2@example.org")] },
  { id: "b", nachname: "B", vorname: "Testkind", schuelermail: "", kontakte: [k("Eltern.A@Example.org")] }, // Geschwister, andere Schreibweise
  { id: "c", nachname: "C", vorname: "Testkind", schuelermail: "", kontakte: [k(" c1@example.org; c2@example.org\n")] },
  { id: "d", nachname: "D", vorname: "Testkind", schuelermail: "", kontakte: [k("d@example.org", true)] }, // ausgeschlossen
  { id: "e", nachname: "E", vorname: "Testkind", schuelermail: "", kontakte: [k("ohne-at.example.org")] },
];
const alle = personen.map((p) => p.id);

let r = v.verteiler(personen, alle, "eltern");
gleich("Alle: Adressen ohne Doppelte, erste Schreibweise", r.adressen, ["eltern.a@example.org", "eltern.a2@example.org", "c1@example.org", "c2@example.org"]);
gleich("Textfeld = kopierter Text (Komma + Leerzeichen)", r.text, "eltern.a@example.org, eltern.a2@example.org, c1@example.org, c2@example.org");
gleich("5 ausgewählt, 2 ohne Adresse (ausgeschlossen + ohne @)", [r.ausgewaehlt, r.ohneAdresse], [5, 2]);
gleich("Ausgeschlossener Kontakt erscheint nie", r.text.includes("d@example.org"), false);
gleich("Ohne @: „Adresse prüfen“", r.proPerson.get("e").pruefen, ["ohne-at.example.org"]);
gleich("Geschwister: eigene Adresse wird angezeigt, im Verteiler einmal", [r.proPerson.get("b").adressen, r.adressen.filter((a) => a.toLowerCase() === "eltern.a@example.org").length], [["Eltern.A@Example.org"], 1]);

r = v.verteiler(personen, ["b", "a"], "eltern");
gleich("Reihenfolge der Liste, nicht der Auswahl; erste Schreibweise aus Person A", r.adressen[0], "eltern.a@example.org");
r = v.verteiler(personen, [], "eltern");
gleich("Keinen ausgewählt → leer", [r.text, r.ausgewaehlt, r.ohneAdresse], ["", 0, 0]);
r = v.verteiler(personen, ["c"], "eltern");
gleich("„a; b“ in einem Feld → zwei Adressen", r.adressen.length, 2);
r = v.verteiler(personen, alle, "schueler");
gleich("Schüler: nur Schülermails, Rest ohne Adresse", [r.adressen, r.ohneAdresse], [["kind.a@schule.example.org"], 4]);

// Datenformat 23 → 24
const alt = { ...f.neuerZustand(new Date("2026-08-01T08:00:00")), formatVersion: 23, personen: [{ id: "x", vorname: "Testkind", nachname: "X", kontakte: [{ id: "c", email: "eltern.x@example.org" }] }] };
const neu = f.aufAktuellenStand(alt);
gleich("Format 24: Schülermail leer, Kontakte mit nichtVerteiler false, Mail unverändert", [neu.formatVersion, neu.personen[0].schuelermail, neu.personen[0].kontakte[0].nichtVerteiler, neu.personen[0].kontakte[0].email], [f.FORMAT_VERSION, "", false, "eltern.x@example.org"]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
