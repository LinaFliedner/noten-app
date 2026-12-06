// Kurs löschen und Person vollständig löschen – jeweils mit Vorschau und automatischem Sicherungspunkt.
import { h, knopfHaupt, textlink, hinweis, anhaengen } from "../kern/dom.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";

const zeile = (name, wert) => h("li", {}, h("span", {}, name), h("span", { class: "wert" }, wert));

export function kursLoeschenPopup(kurs, { danach = () => {} } = {}) {
  const z = tresor.daten();
  const sj = m.schuljahr(z, kurs.schuljahr);
  if (!sj || sj.archiviert) {
    meldung("Kurse in archivierten Schuljahren können nicht gelöscht werden.", { fehler: true });
    return;
  }
  const vorschau = m.kursLoeschVorschau(z, kurs.id);
  const popup = oeffnePopup({ kicker: kurs.name, titel: "Kurs löschen?" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(popup.koerper, 
    h("p", {}, `Der Kurs ${kurs.name} wird gelöscht. Davon betroffen:`),
    h(
      "ul",
      { class: "liste" },
      zeile("Schüler-Zuordnungen", `${vorschau.zuordnungen} werden entfernt`),
      zeile("Stundenplan-Felder", `${vorschau.felder} werden geleert`),
      vorschau.sitzplaene ? zeile("Sitzpläne", `${vorschau.sitzplaene} werden gelöscht`) : null
    ),
    hinweis("Die Schülerinnen und Schüler bleiben in der Schülerverwaltung erhalten. Vorher wird automatisch ein Sicherungspunkt angelegt.", { art: "hinweis-warm" }),
    status
  );
  const knopf = knopfHaupt(`„${kurs.name}“ endgültig löschen`, async () => {
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen(`Vor dem Löschen eines Kurses`);
      await tresor.aendern((d) => m.kursLoeschen(d, kurs.id));
    } catch (fehler) {
      protokolliere("Kurs löschen", fehler);
      status.textContent = "Das hat nicht geklappt. Es wurde nichts gelöscht.";
      knopf.disabled = false;
      return;
    }
    popup.schliessen();
    meldung("Der Kurs wurde gelöscht.");
    danach();
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

export function personLoeschenPopup(person, { danach = () => {} } = {}) {
  const z = tresor.daten();
  const vorkommen = m.zugehoerigkeitenVon(z, person.id)
    .map((zu) => m.kurs(z, zu.kurs))
    .filter(Boolean);
  const nachJahr = new Map();
  for (const k of vorkommen) {
    const sj = m.schuljahr(z, k.schuljahr);
    if (!nachJahr.has(sj.name)) nachJahr.set(sj.name, new Set());
    nachJahr.get(sj.name).add(k.name);
  }
  for (const [sjId, klasse] of Object.entries(person.klassen || {})) {
    const sj = m.schuljahr(z, sjId);
    if (!sj) continue;
    if (!nachJahr.has(sj.name)) nachJahr.set(sj.name, new Set());
    nachJahr.set(sj.name, new Set([`Klasse ${klasse}`, ...nachJahr.get(sj.name)]));
  }

  // Sitzregeln, Wünsche und Paarbewertungen der Person (nur Anzahlen, keine Inhalte)
  const sitzRegeln = (z.sitzregeln || []).filter((r) => r.personen.includes(person.id)).length;
  const sitzWuensche = Object.values(z.sitzwuensche || {}).filter((w) => w[person.id] || Object.values(w).some((x) => x.wuensche.includes(person.id))).length;
  const sitzPaare = Object.keys(z.sitzpaare || {}).filter((k) => k.split("|").includes(person.id)).length;
  const gs = (z.gespraeche || []).filter((g) => g.personen.includes(person.id));
  const gWeg = gs.filter((g) => g.personen.length === 1).length;
  const gBleibt = gs.length - gWeg;
  const sitzText = [
    gWeg ? `${gWeg} ${gWeg === 1 ? "Gesprächsnotiz wird" : "Gesprächsnotizen werden"} gelöscht` : null,
    gBleibt ? `aus ${gBleibt} ${gBleibt === 1 ? "Gespräch" : "Gesprächen"} mit mehreren Personen wird sie herausgenommen` : null,sitzRegeln ? `${sitzRegeln} ${sitzRegeln === 1 ? "Sitzregel" : "Sitzregeln"}` : null, sitzWuensche ? `Sitzwünsche in ${sitzWuensche} ${sitzWuensche === 1 ? "Kurs" : "Kursen"}` : null, sitzPaare ? `${sitzPaare} ${sitzPaare === 1 ? "Paarbewertung" : "Paarbewertungen"}` : null].filter(Boolean).join(", ");

  const popup = oeffnePopup({ kicker: "Person", titel: "Vollständig löschen?" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(popup.koerper, 
    h("p", {}, h("strong", {}, m.anzeigeName(person)), " kommt hier vor:"),
    nachJahr.size
      ? h("ul", { class: "liste" }, [...nachJahr].map(([jahr, kurse]) => zeile(`Schuljahr ${jahr}`, [...kurse].join(", "))))
      : h("p", { class: "liste-leer" }, "in keinem Kurs"),
    sitzText ? h("p", { class: "klein" }, `Außerdem: ${sitzText}.`) : null,
    hinweis(
      "Alle Angaben zu dieser Person werden aus allen Schuljahren gelöscht: Grunddaten, Kontakte, Unterstützung, Kurszugehörigkeiten, Sitzplätze, Sitzregeln, Wünsche, Paarbewertungen und Gesprächsnotizen. Das lässt sich nur über einen Sicherungspunkt rückgängig machen. Vorher wird automatisch ein Sicherungspunkt angelegt.",
      { art: "hinweis-warm" }
    ),
    status
  );
  const knopf = knopfHaupt("Person endgültig löschen", async () => {
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Löschen einer Person");
      await tresor.aendern((d) => m.personLoeschen(d, person.id));
    } catch (fehler) {
      protokolliere("Person löschen", fehler);
      status.textContent = "Das hat nicht geklappt. Es wurde nichts gelöscht.";
      knopf.disabled = false;
      return;
    }
    popup.schliessen();
    meldung("Die Person wurde gelöscht.");
    danach();
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}
