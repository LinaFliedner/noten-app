// Notenübersicht als PDF: eine druckfertige Seite (DIN A4 quer) im Stil der App.
// Gespeichert wird über die Druckfunktion des Geräts: iPad „Teilen → Drucken → Als PDF sichern“,
// Mac „Drucken → Als PDF sichern“. Keine fremden Programmteile, alles bleibt auf dem Gerät.
import { symbol } from "../kern/symbole.js";
import { h, knopfHaupt, textlink, hinweis, anhaengen } from "../kern/dom.js";
import { oeffnePopup } from "../kern/popup.js";
import { jetzt, datumLang } from "../kern/zeit.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";

const NAMEN = Object.fromEntries(n.ZEITRAEUME);

export function druckeNoten(z, kursId, zeitraum) {
  const popup = oeffnePopup({ kicker: "Export", titel: "Notenübersicht als PDF" });
  popup.koerper.append(
    hinweis("Die PDF-Datei enthält Noten und ist nicht verschlüsselt. Speichere sie nur an einem sicheren Ort.", { art: "hinweis-warm" }),
    h("p", { class: "klein leise" }, "Im nächsten Schritt öffnet sich das Drucken-Fenster. Mac: unten links „PDF“ → „Als PDF sichern“. iPad: im Drucken-Fenster oben auf das Teilen-Symbol tippen → „In Dateien sichern“.")
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Notenübersicht", () => (popup.schliessen(), drucken(z, kursId, zeitraum, false)), { symbolName: "datei" }),
    zeitraum === "h1" || zeitraum === "h2" ? textlink("Nur Zeugnisnoten", () => (popup.schliessen(), drucken(z, kursId, zeitraum, true)), { pfeil: false }) : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function drucken(z, kursId, zeitraum, nurZeugnis) {
  const e = n.berechneKurs(z, kursId, zeitraum);
  const k = e.kurs;
  const sj = m.schuljahr(z, k.schuljahr);
  const personen = m.personenSortiert([...e.personen.keys()].map((id) => m.person(z, id)).filter(Boolean));
  const kurz = (x) => (x === null || x === undefined ? "–" : n.wertKurz(e.sekII, x, e.halbe));
  const mitStift = (t) => kurz(t.wert) + (t.ueberschrieben ? " ✎" : "");
  const zeugnis = (r) => (r.zeugnis !== null ? String(r.zeugnis) + (e.sekII ? " P." : "") : "–");

  let tabelle;
  if (nurZeugnis) {
    tabelle = h("table", { class: "druck-tabelle schmal" }, h("thead", {}, h("tr", {}, h("th", {}, "Name"), h("th", {}, "Zeugnisnote"))), h("tbody", {}, personen.map((p) => h("tr", {}, h("td", {}, `${p.nachname}, ${p.vorname}`), h("td", {}, zeugnis(e.personen.get(p.id)))))));
  } else {
    const schrift = (Number(k.noten.schriftlich) || 0) > 0;
    const kopf = ["Name", ...e.bereiche.map((b) => b.name), "SoMi", ...(schrift ? [e.sekII ? "Klausuren" : "Schriftlich"] : []), "Gesamt", ...(zeitraum === "h1" || zeitraum === "h2" ? ["Zeugnis"] : [])];
    tabelle = h(
      "table",
      { class: "druck-tabelle" },
      h("thead", {}, h("tr", {}, kopf.map((t) => h("th", {}, t)))),
      h(
        "tbody",
        {},
        personen.map((p) => {
          const r = e.personen.get(p.id);
          return h(
            "tr",
            {},
            h("td", {}, `${p.nachname}, ${p.vorname}`),
            e.bereiche.map((b) => h("td", {}, mitStift(r.bereiche[b.id]) + (b.art === "muendlich" && r.bereiche[b.id].anzahl ? ` (${r.bereiche[b.id].anzahl})` : ""))),
            h("td", {}, mitStift(r.somi)),
            schrift ? h("td", {}, r.schriftlich.zaehlt === false ? "—" : mitStift(r.schriftlich)) : null,
            // eingetragene Note: genau so, mit Schloss (ohne Hinweis auf abweichende Berechnung)
            h("td", {}, r.gesperrt ? [r.gesperrt.anzeige, h("span", { class: "sperr-schloss druck" }, symbol("schloss"))] : mitStift(r.gesamt) + (r.gesamt.vorlaeufig ? " (vorl.)" : "")),
            zeitraum === "h1" || zeitraum === "h2" ? h("td", {}, zeugnis(r)) : null
          );
        })
      )
    );
  }

  const bereich = h(
    "div",
    { id: "druckbereich" },
    h(
      "header",
      { class: "druck-kopf" },
      h("div", { class: "titel" }, nurZeugnis ? "Zeugnisnoten" : "Notenübersicht"),
      h("div", { class: "druck-angaben" }, `${k.name} · Schuljahr ${sj.name} · ${NAMEN[zeitraum]} (${m.datumDeutsch(e.von)} – ${m.datumDeutsch(e.bis)}) · erstellt am ${datumLang(jetzt())}`)
    ),
    tabelle,
    h("p", { class: "druck-fuss" }, nurZeugnis ? "Festgelegte Zeugnisnoten. – = noch nicht festgelegt." : `✎ = von der Lehrkraft überschrieben · (vorl.) = vorläufig, ohne schriftliche Leistung · Mündliche Mitarbeit mit Anzahl der Bewertungen · ${e.sekII ? "Punkte" : "Noten mit Tendenz"}`)
  );
  document.getElementById("druckbereich")?.remove();
  document.body.append(bereich);
  document.documentElement.classList.add("druck-aktiv");
  const aufraeumen = () => {
    document.documentElement.classList.remove("druck-aktiv");
    bereich.remove();
    window.removeEventListener("afterprint", aufraeumen);
  };
  window.addEventListener("afterprint", aufraeumen);
  setTimeout(() => window.print(), 50);
}
