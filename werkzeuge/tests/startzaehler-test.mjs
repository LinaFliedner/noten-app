// Automatische Tests: Ferientracker und „Tage bis zur Noteneintragung“ (Auftrag 16, Teil H). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const sz = await import("../../js/speicher/startzaehler.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const satz = (t) => (t.text ? t.text : `${t.vor}${t.fett}${t.nach}`);
function stand(ferien = true) {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: ferien ? [{ id: "w", name: "Weihnachtsferien", von: "2026-12-23", bis: "2027-01-06" }] : [], freieTage: ferien ? [{ id: "b", name: "Beweglicher Ferientag", datum: "2026-12-14" }] : [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  return z;
}
let z = stand();
// Di 08.12. bis Di 22.12.: Schultage 8.–11. (4), 15.–18. (4, 14.12. frei), 21.–22. (2) = 10
gleich("Normal: Schultage bis zu den Weihnachtsferien (heute zählt, freier Tag nicht)", satz(sz.ferientrackerText(sz.ferientracker(z, "2026-12-08"))), "Noch 10 Schultage bis zu den Weihnachtsferien");
gleich("Letzter Schultag (Di 22.12.)", satz(sz.ferientrackerText(sz.ferientracker(z, "2026-12-22"))), "Letzter Schultag – morgen sind Ferien!");
z.schuljahre[0].ferien[0].von = "2026-12-22"; z.schuljahre[0].ferien[0].bis = "2027-01-06";
gleich("Noch 1 Schultag (Sonntag 20.12., nur Mo 21.12. übrig)", satz(sz.ferientrackerText(sz.ferientracker(z, "2026-12-20"))), "Noch 1 Schultag bis zu den Weihnachtsferien");
gleich("In den Ferien: Schulbeginn am nächsten Schultag", satz(sz.ferientrackerText(sz.ferientracker(z, "2026-12-28"))), "Schöne Ferien! Schulbeginn am 07.01.");
gleich("Keine Ferien eingetragen", satz(sz.ferientrackerText(sz.ferientracker(stand(false), "2026-12-08"))), "Trag deine Ferien im Kalender ein, dann zähle ich mit.");
// Noteneintragung
z = stand();
gleich("Ohne Noteneintragung: keine Zeile", sz.noteneintragungText(sz.naechsteNoteneintragung(z, "2026-12-08")), null);
z.eigeneTermine = [{ id: "e", art: "noteneintragung", titel: "Noteneintragung", datum: "2026-12-31" }];
gleich("23 Tage (Do, 31.12.)", satz(sz.noteneintragungText(sz.naechsteNoteneintragung(z, "2026-12-08"))), "Noch 23 Tage bis zur Noteneintragung (Do, 31.12.)");
gleich("1 Tag (morgen)", satz(sz.noteneintragungText(sz.naechsteNoteneintragung(z, "2026-12-30"))), "Noch 1 Tag bis zur Noteneintragung (morgen)");
gleich("Heute", satz(sz.noteneintragungText(sz.naechsteNoteneintragung(z, "2026-12-31"))), "Heute ist Noteneintragung");
// Gleiche aus Teacher Workspace am selben Datum → nur ein Termin
z.tw = { jahre: { sj: { termine: { n: { id: "n", titel: "Notenschluss HJ 1", art: "sonstiges", datum: "2026-12-31" } } } }, kurse: {} };
gleich("Eigene + Teacher Workspace am selben Tag → ein Termin", sz.noteneintragungen(z).length, 1);
console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
