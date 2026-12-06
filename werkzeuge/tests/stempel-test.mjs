// Automatische Tests der Stempel-Logik (gemeinsam für Pop-up und Stempelleiste; nur erfundene Daten).
// Starten:  node werkzeuge/tests/stempel-test.mjs
globalThis.self = globalThis;
const st = await import("../../js/speicher/stempel.js");
const b = await import("../../js/speicher/bewertung.js");

let fehler = 0;
function gleich(name, ist, soll) {
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  console.log(`${ok ? "ok  " : "FEHLER"}  ${name}: ${JSON.stringify(ist)}${ok ? "" : `  (erwartet ${JSON.stringify(soll)})`}`);
  if (!ok) fehler += 1;
}
const neu = () => ({ kurs: "k", datum: "2026-12-07", stunden: [1], eintraege: {} });
const p = (e, pid) => b.aufraeumen(structuredClone(e))?.eintraege[pid] || {};
const S2 = { art: "leistung", wert: "2" };
const S4 = { art: "leistung", wert: "4" };
const F = { art: "fehlt" };
const M = { art: "material" };
const O = { art: "beobachtung", eintrag: "hilft" };
const R = { art: "radierer" };

let e = neu();
st.tippen(e, "a", S2);
gleich("Smiley-Stempel setzt", p(e, "a"), { leistung: "2" });
st.tippen(e, "a", S2);
gleich("Gleicher Stempel noch einmal entfernt", p(e, "a"), {});
st.tippen(e, "a", S2);
st.tippen(e, "a", S4);
gleich("Anderer Smiley ersetzt", p(e, "a"), { leistung: "4" });
st.tippen(e, "a", F);
gleich("„fehlt“ entfernt den Smiley", p(e, "a"), { anwesenheit: "f" });
st.tippen(e, "a", S2);
gleich("Smiley auf „fehlt“ entfernt „fehlt“", p(e, "a"), { leistung: "2" });
st.tippen(e, "a", M);
st.tippen(e, "a", O, { zeit: "t1" });
gleich("Material und Beobachtung kommen dazu", [p(e, "a").leistung, p(e, "a").material, e.beobachtungen.a.length], ["2", true, 1]);
st.tippen(e, "a", O);
gleich("Beobachtung noch einmal → entfernt", e.beobachtungen.a.length, 0);
st.tippen(e, "a", R);
gleich("Radierer entfernt Smiley, Material bleibt", p(e, "a"), { material: true });

e = neu();
st.tippen(e, "c", F);
gleich("Ganzer Tisch: alle bekommen den Stempel", (st.mehrere(e, ["a", "b", "c"], S2), ["a", "b", "c"].map((x) => p(e, x).leistung)), ["2", "2", "2"]);
gleich("Ganzer Tisch noch einmal: bei allen entfernt", (st.mehrere(e, ["a", "b", "c"], S2), ["a", "b", "c"].map((x) => p(e, x).leistung || null)), [null, null, null]);
st.tippen(e, "a", S4);
st.tippen(e, "d", F);
gleich("Allen ohne Smiley: ohne „fehlt“", st.ohneSmiley(e, ["a", "b", "c", "d"]), ["b", "c"]);
gleich("Zähler", [st.anzahl(e, ["a", "b", "c", "d"], S4), st.anzahl(e, ["a", "b", "c", "d"], F)], [1, 1]);

console.log(fehler ? `\n${fehler} Test(s) fehlgeschlagen.` : "\nAlle Tests bestanden.");
process.exit(fehler ? 1 : 0);
