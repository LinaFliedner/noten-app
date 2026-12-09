// Automatische Tests: „Note eingetragen“ (Notensperre) und Rückmeldung (Nachtrag 09.12.). Nur erfundene Daten.
globalThis.self = globalThis;
const f = await import("../../js/speicher/format.js");
const n = await import("../../js/speicher/noten.js");
const ns = await import("../../js/speicher/notensperre.js");
const rm = await import("../../js/speicher/rueckmeldung.js");
const tpu = await import("../../js/speicher/tpu.js");
let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}${ok ? "" : `: ${JSON.stringify(ist)}  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const datum = (tag) => `2026-${tag}`;
function stand() {
  const z = f.neuerZustand(new Date("2026-08-01T08:00:00"));
  z.schuljahre = [{ id: "sj", name: "2026/27", beginn: "2026-08-01", ende: "2027-07-31", halbjahr2: "2027-02-01", archiviert: false, ferien: [], freieTage: [], stundenraster: [{ nr: 1, von: "08:00", bis: "08:45" }], stundenplaene: [] }];
  z.aktivesSchuljahr = "sj";
  z.kurse = [{ id: "k", schuljahr: "sj", name: "7B Test", jahrgang: "7", kursart: "Hauptfach", farbe: "course-01", noten: { schriftlich: 0, jahr: "hj2", bereiche: [{ id: "muendlich", name: "Mündlich", prozent: 100, art: "muendlich" }] } }];
  z.personen = ["a", "b"].map((id) => ({ id, vorname: "Testkind", nachname: id.toUpperCase(), klassen: {}, kontakte: [] }));
  z.zugehoerigkeiten = z.personen.map((p) => ({ id: "z" + p.id, kurs: "k", person: p.id, seit: "2026-08-01", bis: null }));
  z.unterricht = { sj: {} };
  return z;
}
const smiley = (z, tag, pid, stufe, extra = {}) => {
  const kennung = `k|${datum(tag)}|1`;
  const e = (z.unterricht.sj[kennung] = z.unterricht.sj[kennung] || { kurs: "k", datum: datum(tag), stunden: [1], eintraege: {} });
  e.eintraege[pid] = { ...(stufe ? { leistung: String(stufe) } : {}), ...extra };
  return e;
};
const frisch = (z) => JSON.parse(JSON.stringify(z)); // neuer Datenstand (Rechen-Zwischenspeicher hängt am Objekt)

// ---------- Teil 1: Note eingetragen ----------
let z = stand();
for (const [tag, s] of [["09-01", 2], ["09-08", 2], ["09-15", 2], ["11-20", 3]]) smiley(z, tag, "a", s); // Q1 (2) und Q2 (3)
const q1vorher = n.ergebnisFuer(z, "k", "q1", "a").gesamt.wert;
let d = frisch(z);
let r = ns.sperren(d, z, "k", "q1", ["a", "b"], new Date("2026-10-20T10:00:00Z"));
gleich("Q1 sperren: a gesperrt, b ohne Note übersprungen", [r.gesperrt, r.ohneNote], [["a"], ["b"]]);
z = d;
smiley(z, "09-22", "a", 5); // Smiley in Q1 nachgetragen
z = frisch(z);
let e = n.ergebnisFuer(z, "k", "q1", "a");
gleich("Gesperrte Note unverändert, Hinweis auf Abweichung", [e.gesamt.wert === q1vorher, e.gesperrt.anzeige, e.gesperrt.aktuell, e.gesperrt.abweichung], [true, "2", "3+", true]);
gleich("Nach Eintragung erfasst: der neue Smiley", [...ns.nachEintragung(z, "k", "q1", "a")], ["m|k|2026-09-22|1|5"]);
const h1 = n.ergebnisFuer(z, "k", "h1", "a");
gleich("Halbjahr nutzt die gesperrte Q1 (Schnappschuss 2,2,2 + Q2 3) – nicht den nachgetragenen Smiley", h1.gesamt.wert, (2 + 2 + 2 + 3) / 4);
d = frisch(z);
const vorher = structuredClone(ns.sperreVon(d, "k", "q1", "a"));
ns.aufheben(d, "k", "q1", "a", new Date("2026-10-25T10:00:00Z"));
z = frisch(d);
gleich("Sperre aufgehoben → rechnet wieder (mit 5)", [ns.istGesperrt(z, "k", "q1", "a"), n.ergebnisFuer(z, "k", "q1", "a").gesamt.wert], [false, (2 + 2 + 2 + 5) / 4]);
gleich("Verlauf: eingetragen, aufgehoben", ns.sperreVon(z, "k", "q1", "a").verlauf.map((x) => x.art), ["eingetragen", "aufgehoben"]);
d = frisch(z);
ns.wiederherstellen(d, "k", "q1", "a", vorher);
z = frisch(d);
gleich("Rückgängig: wieder gesperrt", [ns.istGesperrt(z, "k", "q1", "a"), n.ergebnisFuer(z, "k", "q1", "a").gesamt.gesperrt.anzeige], [true, "2"]);
// ✎-Note wird so gesperrt, wie sie dasteht
z = stand();
smiley(z, "09-01", "a", 3);
z.ueberschreibungen = { k: { q1: { a: { gesamt: { wert: "2−", berechnet: "3" } } } } };
d = frisch(z);
ns.sperren(d, z, "k", "q1", ["a"], new Date());
gleich("✎-Note: gesperrt wird „2−“", ns.sperreVon(d, "k", "q1", "a").anzeige, "2−");
// Stand für die Noteneintragung
z = stand();
smiley(z, "09-01", "a", 2);
smiley(z, "09-01", "b", 3);
d = frisch(z);
ns.sperren(d, z, "k", "q1", ["a"], new Date());
z = frisch(d);
gleich("Stand Q1: 1 von 2 eingetragen", ns.stand(z, "k", "q1"), { eingetragen: 1, mitNote: 2, gesamt: 2 });
const offen = ns.nochNichtEingetragen(z, z.schuljahre[0], "2026-10-05");
gleich("Noteneintragung im Q1: Kurs noch nicht vollständig eingetragen", [offen.schluessel, offen.offen.length], ["q1", 1]);

// ---------- Teil 2: Rückmeldung ----------
z = stand();
const id = (text) => z.beobachtungsBibliothek.eintraege.find((x) => x.text === text).id;
const beob = (tag, pid, text, i = 0) => {
  const e0 = smiley(z, tag, pid, 2);
  e0.beobachtungen = e0.beobachtungen || {};
  e0.beobachtungen[pid] = [...(e0.beobachtungen[pid] || []), { id: `${tag}-${i}-${text}`, eintrag: id(text) }];
};
["09-01", "09-08", "09-15", "09-22"].forEach((t) => beob(t, "a", "arbeitet konzentriert"));
["09-01", "09-08", "09-15"].forEach((t) => beob(t, "a", "ruft rein", 1));
z.listen = [{ id: "ha", kurs: "k", art: "hausaufgaben", titel: "HA", datum: "2026-09-10", quartal: null, spalten: [1, 2, 3, 4, 5].map((i) => ({ id: `s${i}`, titel: `${i}`, gewicht: 1 })), eintraege: Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`s${i}`, { a: { status: "ok" } }])) }];
const grenzen = { person: "a", kurse: ["k"], von: "2026-08-01", bis: "2027-01-31" };
let v = rm.vorschlaege(z, grenzen);
gleich("Gut: konzentriert und Hausaufgaben", v.gut.map((x) => x.schluessel).sort(), [`b|${id("arbeitet konzentriert")}`, "d|hausaufgabenGut"].sort());
gleich("Noch nicht: ruft rein; verbessern: passender Tipp", [v.noch.map((x) => x.text), v.tipp.map((x) => x.text)], [["Du rufst noch häufig in den Unterricht hinein."], ["Melde dich und warte, bis du drankommst. Schreib dir deine Idee so lange auf."]]);
gleich("Auslöser sichtbar (für die Lehrkraft)", v.gut.map((x) => x.ausloeser).sort(), ["Hausaufgaben 100 %", "arbeitet konzentriert 4×"]);

// Kategorie mit mehr + als −: −-Satz erst bei doppelter Schwelle
z = stand();
["09-01", "09-08", "09-15", "09-22", "09-29"].forEach((t) => beob(t, "a", "meldet sich häufig"));
["10-06", "10-13"].forEach((t) => beob(t, "a", "beteiligt sich selten", 2));
v = rm.vorschlaege(z, grenzen);
gleich("5× + und 2× − (Schwelle 2): kein −-Satz", v.noch.length, 0);
["10-20", "10-27"].forEach((t) => beob(t, "a", "beteiligt sich selten", 3));
v = rm.vorschlaege(z, grenzen);
gleich("mit 4× −: vorgeschlagen", v.noch.map((x) => x.text), ["Du beteiligst dich noch selten am Unterrichtsgespräch."]);

// Keine Doppelung: Bemerkung zu Hausaufgaben + Quote → nur der Bemerkungs-Satz
z = stand();
["09-01", "09-08"].forEach((t) => beob(t, "a", "erledigt Hausaufgaben zuverlässig"));
z.listen = [{ id: "ha", kurs: "k", art: "hausaufgaben", titel: "HA", datum: "2026-09-10", quartal: null, spalten: [1, 2, 3, 4].map((i) => ({ id: `s${i}`, titel: `${i}`, gewicht: 1 })), eintraege: Object.fromEntries([1, 2, 3, 4].map((i) => [`s${i}`, { a: { status: "ok" } }])) }];
v = rm.vorschlaege(z, grenzen);
gleich("Nur ein Hausaufgaben-Satz (Bemerkung hat Vorrang)", v.gut.filter((x) => /Hausaufgaben/.test(x.text)).map((x) => x.schluessel), [`b|${id("erledigt Hausaufgaben zuverlässig")}`]);

// Weniger als 6 bewertete Stunden → kein Mitarbeit-Satz; leeres „gut“ → neutraler Satz
z = stand();
["09-01", "09-08", "09-15"].forEach((t) => smiley(z, t, "a", 1));
v = rm.vorschlaege(z, grenzen);
gleich("3 Stunden: kein Mitarbeit-Satz, neutraler Satz", [v.gut.length, v.gut[0].neutral], [1, true]);
["09-22", "09-29", "10-06"].forEach((t) => smiley(z, t, "a", 1));
v = rm.vorschlaege(z, grenzen);
gleich("6 Stunden mit Ø 1: Mitarbeit-Satz", v.gut.map((x) => x.schluessel), ["d|mitarbeitGut"]);

// TPU 3× TP → Satz aus dem TPU-Nachtrag + Tipp
z = stand();
["09-01", "09-08", "09-15"].forEach((t) => {
  const e0 = smiley(z, t, "a", 2);
  tpu.stufeSetzen(e0, "a", "TP");
});
v = rm.vorschlaege(z, grenzen);
gleich("TPU 3× TP: Satz und Tipp, keine Zahlen im Satz", [v.noch[0].schluessel, /\d/.test(v.noch[0].text), v.tipp.length], ["tpu|TP", false, 1]);

// Auswahl speichern: ändern, abwählen, eigenen Satz
d = frisch(z);
const a0 = rm.anzeige(d, { person: "a", kursId: "k", zeitraum: "h1", ...grenzen });
a0.noch[0].text = "Geänderter Satz.";
a0.noch[0].geaendert = true;
a0.tipp[0].an = false;
a0.gut.push({ schluessel: "eigen|1", text: "Eigener Testsatz.", an: true, eigen: true });
rm.auswahlSetzen(d, "a", "k", "h1", a0);
const a1 = rm.anzeige(frisch(d), { person: "a", kursId: "k", zeitraum: "h1", ...grenzen });
gleich("Auswahl gespeichert pro Person und Zeitraum", [a1.gespeichert, a1.noch[0].text, a1.tipp[0].an, a1.gut.at(-1).text], [true, "Geänderter Satz.", false, "Eigener Testsatz."]);
gleich("Gesprächsansicht/PDF: nur gewählte Texte ohne Zahlen", rm.gewaehlt(a1).tipp, []);
gleich("Anderer Zeitraum: eigene Auswahl", rm.anzeige(frisch(d), { person: "a", kursId: "k", zeitraum: "q2", ...grenzen }).gespeichert, false);

// Katalog vollständig, Format 25
gleich("Katalog: alle Startbemerkungen haben einen Satz", stand().beobachtungsBibliothek.eintraege.filter((x) => !x.fest && !x.rmSatz).length, 0);
const alt = { ...stand(), formatVersion: 24 };
delete alt.notenSperren;
delete alt.rueckmeldungen;
alt.beobachtungsBibliothek = { ...alt.beobachtungsBibliothek, eintraege: alt.beobachtungsBibliothek.eintraege.map(({ rmSatz, rmTipp, ...x }) => x) };
const neu = f.aufAktuellenStand(alt);
gleich("Format 25: Sperren/Auswahl leer, Katalog ergänzt", [neu.formatVersion, neu.notenSperren, neu.rueckmeldungen, neu.beobachtungsBibliothek.eintraege.filter((x) => x.rmSatz).length > 40], [f.FORMAT_VERSION, {}, {}, true]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
