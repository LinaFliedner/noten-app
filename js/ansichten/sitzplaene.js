// Bereich „Sitzpläne“ mit zwei Reitern: Sitzpläne (pro Kurs) und Räume.
// Alle Sitzplan-Angaben kommen aus der zentralen Funktion sitzplanFuer().
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, hakenZeile } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as r from "../speicher/raeume.js";
import { sitzplanFuer } from "../speicher/sitzplan.js";
import { sitzplanAnsicht, raumAlsErgebnis } from "./sitzplanansicht.js";
import { angezeigtesSchuljahr, nurLesen } from "./schuljahrwahl.js";
import { ohneSchuljahr } from "./kurse.js";

export function zeigeSitzplaene(ziel, { param, neuZeichnen }) {
  const reiter = param === "raeume" ? "raeume" : "sitzplaene";
  const sj = angezeigtesSchuljahr();
  if (!sj && reiter === "sitzplaene") return ohneSchuljahr(ziel, "Sitzpläne");

  anhaengen(
    ziel,
    h(
      "div",
      { class: "seitenkopf" },
      ueberschrift(sj ? `Schuljahr ${sj.name}` : "Räume", reiter === "raeume" ? "Räume" : "Sitzpläne"),
      reiter === "raeume" ? knopfHaupt("Raum", () => raumAnlegen(), { symbolName: "hinzufuegen" }) : null
    ),
    h(
      "div",
      { class: "chips reiter", role: "tablist" },
      h("a", { class: "chip", role: "tab", href: "#/sitzplaene", "aria-selected": String(reiter === "sitzplaene"), "aria-pressed": String(reiter === "sitzplaene") }, "Sitzpläne"),
      h("a", { class: "chip", role: "tab", href: "#/sitzplaene/raeume", "aria-selected": String(reiter === "raeume"), "aria-pressed": String(reiter === "raeume") }, "Räume")
    )
  );

  if (reiter === "raeume") return raeumeReiter(ziel, neuZeichnen);
  sitzplaeneReiter(ziel, sj);
}

// ---------- Reiter „Sitzpläne“ ----------
function sitzplaeneReiter(ziel, sj) {
  const z = tresor.daten();
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  if (!kurse.length) {
    anhaengen(ziel, h("section", { class: "karte" }, h("p", {}, "In diesem Schuljahr gibt es noch keine Kurse.")));
    return;
  }
  if (!r.aktiveRaeume(z).length && !nurLesen())
    anhaengen(ziel, hinweis("Lege zuerst unter „Räume“ deine Räume an. Danach wählst du auf der Kursseite den Standardraum und erstellst den Sitzplan."));
  anhaengen(
    ziel,
    h(
      "div",
      { class: "kurs-raster" },
      kurse.map((k) => {
        const e = sitzplanFuer(k.id);
        const ziel2 = e.raum ? `#/sitzplan/${k.id}/${e.raum.id}` : `#/sitzplan/${k.id}`;
        return h(
          "a",
          { class: `kurs-karte sitzplan-karte kf-${k.farbe}`, href: ziel2 },
          h("span", { class: "kurs-karte-name" }, k.name),
          h("span", { class: "kurs-karte-art" }, e.raum ? `Raum ${e.raum.name}` : "noch kein Raum"),
          e.raum ? h("span", { class: "sitzplan-vorschau" }, sitzplanAnsicht(e, { modus: "mini", kursFarbe: k.farbe })) : null,
          h(
            "span",
            { class: "kurs-karte-fuss" },
            h("span", {}, e.status === "ok" ? `Gespeichert am ${m.datumDeutsch(e.gespeichert.slice(0, 10))}` : "Noch kein Sitzplan"),
            e.status === "ok" && e.ohnePlatz.length ? h("span", { class: "ohne-platz-marke" }, `${e.ohnePlatz.length} ohne Platz`) : null
          )
        );
      })
    )
  );
}

// ---------- Reiter „Räume“ ----------
/** Welche Kurse einen Raum nutzen (Standardraum, Stundenplan, Sitzplan) – im angezeigten Schuljahr. */
function kurseImRaum(z, raumId, sjId) {
  const ids = new Set();
  for (const k of z.kurse) if (k.standardRaum === raumId && (!sjId || k.schuljahr === sjId)) ids.add(k.id);
  for (const sp of z.sitzplaene) if (sp.raum === raumId) ids.add(sp.kurs);
  for (const sj of z.schuljahre) if (!sjId || sj.id === sjId) for (const plan of sj.stundenplaene) for (const f of Object.values(plan.felder)) if (f && f.raum === raumId) ids.add(f.kurs);
  return m.kurseSortiert([...ids].map((id) => m.kurs(z, id)).filter((k) => k && (!sjId || k.schuljahr === sjId)));
}

function raeumeReiter(ziel, neuZeichnen) {
  const z = tresor.daten();
  const sj = angezeigtesSchuljahr();
  const raeume = r.aktiveRaeume(z);
  if (!raeume.length) {
    anhaengen(ziel, h("section", { class: "karte" }, h("p", {}, "Noch keine Räume. Tippe oben auf „Raum“."), h("p", { class: "klein leise" }, "Räume gelten für alle Schuljahre – du zeichnest jeden Raum nur einmal.")));
    return;
  }
  anhaengen(
    ziel,
    h(
      "div",
      { class: "kurs-raster" },
      raeume.map((raum) => {
        const kurse = kurseImRaum(z, raum.id, sj && sj.id);
        const n = r.platzAnzahl(raum);
        return h(
          "div",
          { class: "karte raum-karte" },
          h(
            "div",
            { class: "karten-kopf" },
            h("a", { class: "raum-karte-name", href: `#/raum/${raum.id}` }, raum.name),
            h("button", { type: "button", class: "symbolknopf", "aria-label": `Aktionen für ${raum.name}`, onclick: (e) => raumMenue(e.currentTarget, raum, neuZeichnen) }, symbol("mehr"))
          ),
          h("a", { class: "sitzplan-vorschau", href: `#/raum/${raum.id}`, "aria-label": `${raum.name} bearbeiten` }, sitzplanAnsicht(raumAlsErgebnis(raum), { modus: "mini", blickrichtung: "hinten" })),
          h("span", { class: "klein" }, `${n} ${n === 1 ? "Platz" : "Plätze"}`),
          kurse.length ? h("div", { class: "chips chips-klein" }, kurse.map((k) => h("a", { class: `kurs-chip kf-${k.farbe}`, href: `#/kurse/${k.id}` }, k.name))) : h("span", { class: "klein leise" }, "Noch von keinem Kurs genutzt.")
        );
      })
    )
  );
}

function raumMenue(anker, raum, neuZeichnen) {
  aktionsMenue(anker, raum.name, [
    { text: "Bearbeiten", symbolName: "bearbeiten", aktion: () => (location.hash = `#/raum/${raum.id}`) },
    { text: "Duplizieren", symbolName: "hinzufuegen", aktion: () => raumAnlegen(raum) },
    { text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => raumLoeschen(raum, neuZeichnen) },
  ]);
}

/** Neuen Raum anlegen – oder einen vorhandenen als Vorlage duplizieren. */
function raumAnlegen(vorlage = null) {
  const popup = oeffnePopup({ kicker: "Raum", titel: vorlage ? "Duplizieren" : "Neuer Raum" });
  const name = eingabe("text", vorlage ? `${vorlage.name} (Kopie)` : "", { autocomplete: "off", placeholder: "z. B. 204 oder Bio-Raum" });
  const breite = eingabe("number", String(vorlage ? vorlage.breite : r.RAUM_STANDARD.breite), { min: r.RAUM_GRENZEN.min, max: r.RAUM_GRENZEN.max, inputmode: "numeric" });
  const tiefe = eingabe("number", String(vorlage ? vorlage.tiefe : r.RAUM_STANDARD.tiefe), { min: r.RAUM_GRENZEN.min, max: r.RAUM_GRENZEN.max, inputmode: "numeric" });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(
    popup.koerper,
    feld("Name", name),
    vorlage ? h("p", { class: "klein leise" }, "Tische und Lehrerpult werden übernommen. Die Kopie ist ein eigener Raum – Sitzpläne gehören weiter zum Original.") : h("div", { class: "formular-zeile" }, feld("Breite (Kästchen)", breite), feld("Tiefe (Kästchen)", tiefe)),
    status
  );
  anhaengen(
    popup.fuss,
    knopfHaupt(vorlage ? "Duplizieren" : "Raum anlegen", async () => {
      const n = name.value.trim();
      const b = Number(breite.value);
      const t = Number(tiefe.value);
      const { min, max } = r.RAUM_GRENZEN;
      if (!n) return (status.textContent = "Bitte gib einen Namen ein.");
      if (!vorlage && !(b >= min && b <= max && t >= min && t <= max)) return (status.textContent = `Breite und Tiefe müssen zwischen ${min} und ${max} liegen.`);
      const neu = vorlage ? r.raumKopie(vorlage, n) : r.neuerRaum(n, b, t);
      try {
        await tresor.aendern((d) => void d.raeume.push(neu));
      } catch (f) {
        protokolliere("Raum anlegen", f);
        return (status.textContent = "Das hat nicht geklappt.");
      }
      popup.schliessen();
      location.hash = `#/raum/${neu.id}`;
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  name.focus({ preventScroll: true });
}

function raumLoeschen(raum, neuZeichnen) {
  const z = tresor.daten();
  const plaene = z.sitzplaene.filter((sp) => sp.raum === raum.id).map((sp) => ({ sp, kurs: m.kurs(z, sp.kurs) })).filter((x) => x.kurs);
  const imAktiven = plaene.filter((x) => !m.schuljahr(z, x.kurs.schuljahr).archiviert);
  const imArchiv = plaene.length - imAktiven.length;
  const popup = oeffnePopup({ kicker: raum.name, titel: "Raum löschen?" });
  let verstanden = !imAktiven.length;
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(
    popup.koerper,
    plaene.length
      ? h(
          "ul",
          { class: "liste" },
          plaene.map(({ kurs }) => h("li", {}, h("span", {}, kurs.name), h("span", { class: "wert" }, m.schuljahr(z, kurs.schuljahr).archiviert ? `${m.schuljahr(z, kurs.schuljahr).name} · Archiv, bleibt lesbar` : "aktives Schuljahr")))
        )
      : h("p", {}, "Kein Sitzplan nutzt diesen Raum."),
    imAktiven.length
      ? hinweis(`${imAktiven.length === 1 ? "Ein Sitzplan" : `${imAktiven.length} Sitzpläne`} im aktiven Schuljahr ${imAktiven.length === 1 ? "nutzt" : "nutzen"} diesen Raum. Sie lassen sich danach nicht mehr bearbeiten. Kurse mit diesem Standardraum haben dann keinen Raum mehr.`, { art: "hinweis-warm" })
      : null,
    imArchiv ? h("p", { class: "klein leise" }, "Sitzpläne in archivierten Schuljahren bleiben lesbar: Der Raum wird dafür nur als „gelöscht“ markiert.") : null,
    h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."),
    imAktiven.length ? hakenZeile("Ich habe verstanden und möchte den Raum trotzdem löschen.", (an) => (verstanden = an)) : null,
    status
  );
  const knopf = knopfHaupt("Raum löschen", async () => {
    if (!verstanden) return (status.textContent = "Bitte bestätige zuerst mit dem Häkchen.");
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Löschen eines Raums");
      await tresor.aendern((d) => {
        const offen = (sjId) => {
          const s = d.schuljahre.find((x) => x.id === sjId);
          return s && !s.archiviert;
        };
        for (const k of d.kurse) if (k.standardRaum === raum.id && offen(k.schuljahr)) k.standardRaum = null;
        for (const s of d.schuljahre) if (!s.archiviert) for (const plan of s.stundenplaene) for (const f of Object.values(plan.felder)) if (f && f.raum === raum.id) f.raum = null;
        if (d.sitzplaene.some((sp) => sp.raum === raum.id)) d.raeume.find((x) => x.id === raum.id).geloescht = true;
        else d.raeume = d.raeume.filter((x) => x.id !== raum.id);
      });
    } catch (f) {
      protokolliere("Raum löschen", f);
      status.textContent = "Das hat nicht geklappt. Es wurde nichts gelöscht.";
      knopf.disabled = false;
      return;
    }
    popup.schliessen();
    meldung("Der Raum wurde gelöscht.");
    neuZeichnen();
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}
