// Automatische Tests: TPU – gestufte Verwarnungen (Nachtrag 09.12.). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const m = await import("../../js/speicher/modell.js");
const b = await import("../../js/speicher/bewertung.js");
const bo = await import("../../js/speicher/beobachtungen.js");
const tpu = await import("../../js/speicher/tpu.js");
const auf = await import("../../js/speicher/aufgaben.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const eintrag = (datum = "2026-12-08", nr = 3) => ({ kurs: "k", datum, stunden: [nr], eintraege: {} });

// 1. Durchschalten
gleich("Keine → T → TP → TPU → Keine", ["", "T", "TP", "TPU"].map(tpu.naechsteStufe), ["T", "TP", "TPU", ""]);

// 2./3. Ein Eintrag pro Person und Stunde, Stufen ersetzen sich
let e = eintrag();
tpu.weiterschalten(e, "pA", "2026-12-08T09:00:00Z");
const id = e.tpu.pA.id;
tpu.weiterschalten(e, "pA", "2026-12-08T09:01:00Z");
tpu.weiterschalten(e, "pA", "2026-12-08T09:02:00Z");
gleich("T → TP → TPU: ein Eintrag, Stufe TPU, gleiche ID", [Object.keys(e.tpu).length, e.tpu.pA.stufe, e.tpu.pA.id === id], [1, "TPU", true]);
gleich("Gewicht −5 (nicht −1 −3 −5)", tpu.verhaltenswert([{ stufe: e.tpu.pA.stufe }]), -5);
tpu.angabenSetzen(e, "pA", { anlass: "Testanlass", weitergegeben: true });
tpu.stufeSetzen(e, "pA", "TPU");
gleich("Erneut speichern: kein Duplikat, Angaben bleiben", [Object.keys(e.tpu).length, e.tpu.pA.anlass, e.tpu.pA.weitergegeben], [1, "Testanlass", true]);
tpu.stufeSetzen(e, "pA", "");
gleich("Auf „Keine“ → Eintrag entfernt, Fach leer", [e.tpu, b.aufraeumen(e)], [undefined, null]);

// 5. Keine Note, keine Fehlzeit, Smiley unabhängig
e = eintrag();
e.eintraege.pA = { leistung: "2" };
tpu.stufeSetzen(e, "pA", "TP");
gleich("TPU ändert Smiley und „fehlt“ nicht", [e.eintraege.pA.leistung, b.fehlt(e.eintraege.pA)], ["2", false]);
const nurTpu = b.aufraeumen({ ...eintrag(), tpu: { pB: { id: "x", stufe: "T" } } });
gleich("Stunde nur mit TPU bleibt gespeichert, ohne Leistungen", [!!nurTpu, Object.keys(nurTpu.eintraege).length], [true, 0]);

// Zustand mit Schuljahr für Zeiträume, Doppelzählung, Export
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01" }, { id: "k2", schuljahr: "sj", name: "7B Anders", jahrgang: "7", kursart: "Hauptfach", farbe: "course-02" }];
  z.unterricht = { sj: {} };
  return z;
}
const setze = (z, kennung, kurs, datum, pid, stufe) => {
  const e0 = z.unterricht.sj[kennung] || { kurs, datum, stunden: [1], eintraege: {} };
  tpu.stufeSetzen(e0, pid, stufe, `${datum}T08:00:00Z`);
  z.unterricht.sj[kennung] = e0;
};

// 6. Keine Doppelzählung
let z = stand();
const stoert = z.beobachtungsBibliothek.eintraege.find((x) => x.text === "stört den Unterricht");
gleich("Neue Daten: „stört den Unterricht“ gehört zu TPU", tpu.einstellungen(z).zugeordnet, [stoert.id]);
setze(z, "s1", "k", "2026-09-10", "pA", "T");
z.unterricht.sj.s1.beobachtungen = { pA: [{ id: "b1", eintrag: stoert.id }] };
z.unterricht.sj.s2 = { kurs: "k", datum: "2026-09-11", stunden: [1], eintraege: {}, beobachtungen: { pA: [{ id: "b2", eintrag: stoert.id }] } };
const v = bo.vorauswahl(z, { person: "pA", kurse: ["k"], schwelle: 1 });
gleich("Bemerkung in der TPU-Stunde zählt nicht, in anderer Stunde schon", v.entwicklung.find((x) => x.eintrag === stoert.id).anzahl, 1);

// 7. Zeitraum und Kurs genau
z = stand();
setze(z, "q1a", "k", "2026-09-10", "pA", "TP");
setze(z, "q2a", "k", "2026-11-20", "pA", "T");
setze(z, "q2b", "k2", "2026-11-21", "pA", "TPU");
const [v2, b2] = tpu.zeitraumGrenzen(z.schuljahre[0], "q2");
gleich("Q2, Kurs k: nur der Q2-Eintrag aus k", tpu.zaehlen(tpu.filtern(z, { person: "pA", kurse: ["k"], von: v2, bis: b2 })), { T: 1, TP: 0, TPU: 0, gesamt: 1 });
gleich("Quartal aus dem Datum", [tpu.quartalVon(z.schuljahre[0], "2026-09-10"), tpu.quartalVon(z.schuljahre[0], "2027-06-15")], ["q1", "q4"]);

// 8. Feedback-Regel
const n = (T, TP, TPU) => ({ T, TP, TPU, gesamt: T + TP + TPU });
const vs = (x) => tpu.feedbackVorschlag(x);
gleich("3× TP + 1× TPU → TP-Satz mit Auslöser", [vs(n(0, 3, 1)).art, vs(n(0, 3, 1)).ausloeser], ["TP", "3× TP im Zeitraum"]);
gleich("3× TPU → TPU-Satz", vs(n(5, 3, 3)).art, "TPU");
gleich("1× T + 1× TP + 1× TPU → allgemeiner Satz", vs(n(1, 1, 1)).art, "allgemein");
gleich("2 Ereignisse → kein Satz", vs(n(1, 1, 0)), null);
gleich("Satz enthält keine Zahlen", /\d/.test(vs(n(0, 3, 0)).satz), false);

// 12. Export an Teacher Workspace ohne TPU
z = stand();
setze(z, "x", "k", "2026-12-08", "pA", "TPU");
tpu.angabenSetzen(z.unterricht.sj.x, "pA", { anlass: "GEHEIMER-ANLASS" });
z.leistungen = [{ id: "l", kurs: "k", bereich: "schriftlich", titel: "Klassenarbeit 1", datum: "2026-12-01", gewicht: 1, eintraege: {}, korrektur: { rueckgabe: "2026-12-15", status: {} } }];
const text = JSON.stringify(auf.dateiErstellen(z, new Date("2026-12-08T10:00:00")));
gleich("Aufgaben-Export enthält keine TPU-Daten", [text.includes("GEHEIMER-ANLASS"), /"TPU"|"stufe"/.test(text)], [false, false]);

// Datenformat 22 → 23
const alt = { ...stand(), formatVersion: 22 };
delete alt.einstellungen.tpu;
const neu = f.aufAktuellenStand(alt);
gleich("Format 23: Einstellungen ergänzt, „stört den Unterricht“ zugeordnet", [neu.formatVersion, neu.einstellungen.tpu.zugeordnet.length, neu.einstellungen.tpu.kuerzelImmer], [f.FORMAT_VERSION, 1, false]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
