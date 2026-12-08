// Raumeditor (#/raum/<id>): Tische und Lehrerpult im Raster anordnen.
// Alle Änderungen sind ein Entwurf, bis „Raum speichern“ getippt wird.
import { TISCHFORMEN } from "./sitzplanansicht.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import { ziehenAktivieren } from "../kern/ziehen.js";
import * as tresor from "../speicher/tresor.js";
import * as r from "../speicher/raeume.js";
import { sitzplanAnsicht, raumAlsErgebnis } from "./sitzplanansicht.js";
import { editorAnmelden, wartenderEntwurf, entwurfErledigt } from "../funktionen/entwurf.js";


export function zeigeRaumEditor(ziel, { param }) {
  const z = tresor.daten();
  const gespeichert = r.raum(z, param);
  if (!gespeichert || gespeichert.geloescht) {
    anhaengen(ziel, ueberschrift("Raum", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diesen Raum gibt es nicht (mehr)."), h("div", { class: "aktionen" }, textlink("Zu allen Räumen", () => (location.hash = "#/sitzplaene/raeume")))));
    return;
  }

  let basis = JSON.stringify(gespeichert);
  let entwurf = wartenderEntwurf("raum", gespeichert.id) || structuredClone(gespeichert);
  let mehrfach = false;
  const auswahl = new Set();
  const geaendert = () => JSON.stringify(entwurf) !== basis;

  const titel = h("div", {});
  const entwurfHinweis = h("p", { class: "entwurf-hinweis", role: "status" });
  const leiste = h("div", { class: "baustein-leiste" });
  const buehne = h("div", { class: "raum-buehne" });
  const info = h("p", { class: "klein leise zentriert" });
  const speichernKnopf = knopfHaupt("Raum speichern", () => speichern(), { symbolName: "haken" });

  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink("Alle Räume", () => (location.hash = "#/sitzplaene/raeume"), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    h("div", { class: "seitenkopf" }, titel, h("div", { class: "aktionen" }, entwurfHinweis, speichernKnopf)),
    leiste,
    buehne,
    info
  );

  editorAnmelden({
    art: "raum",
    schluessel: gespeichert.id,
    istGeaendert: geaendert,
    inhalt: () => entwurf,
    speichern,
    texte: { speichern: "Änderungen speichern", verwerfen: "Verwerfen", frage: "Die Änderungen an diesem Raum sind noch nicht gespeichert." },
  });

  async function speichern() {
    try {
      await tresor.aendern((d) => {
        const i = d.raeume.findIndex((x) => x.id === entwurf.id);
        if (i >= 0) d.raeume[i] = structuredClone(entwurf);
      });
      basis = JSON.stringify(entwurf);
      entwurfErledigt();
      meldung("Raum gespeichert.");
      zeichne();
      return true;
    } catch (fehler) {
      protokolliere("Raum speichern", fehler);
      meldung("Das hat nicht geklappt. Der Entwurf ist noch da.", { fehler: true });
      return false;
    }
  }

  // ---------- Zeichnen ----------
  function zeichne() {
    ersetze(titel, ueberschrift("Raum", entwurf.name));
    entwurfHinweis.textContent = geaendert() ? "Entwurf – noch nicht gespeichert" : "";
    const baustein = (typ, text) => h("button", { type: "button", class: "chip baustein", "data-neu": typ, onclick: () => hinzufuegen(typ) }, symbol("hinzufuegen"), text);
    ersetze(
      leiste,
      baustein("einzel", "Einzeltisch"),
      baustein("doppel", "Doppeltisch"),
      entwurf.pult ? null : baustein("pult", "Lehrerpult"),
      h("span", { class: "leiste-trenner" }),
      h(
        "button",
        {
          type: "button",
          class: "chip",
          "aria-pressed": String(mehrfach),
          onclick: () => {
            mehrfach = !mehrfach;
            auswahl.clear();
            zeichne();
          },
        },
        "Mehrere auswählen"
      ),
      textlink("Name und Größe", groessePopup, { symbolName: "bearbeiten", pfeil: false, klasse: "textlink-leise" })
    );
    const ansicht = sitzplanAnsicht(raumAlsErgebnis(entwurf), { modus: "raum", blickrichtung: "hinten", passend: true, reserve: 70, ausgewaehlt: auswahl });
    ersetze(buehne, ansicht);
    const anzahl = r.platzAnzahl(entwurf);
    info.textContent = `${anzahl} ${anzahl === 1 ? "Platz" : "Plätze"} · Raster ${entwurf.breite} × ${entwurf.tiefe}` + (mehrfach ? ` · ${auswahl.size} ausgewählt – ziehen, um gemeinsam zu verschieben` : "");
  }

  const teilVon = (id) => (id === "pult" ? { ...entwurf.pult, id: "pult", typ: "pult" } : entwurf.tische.find((t) => t.id === id));
  function teilIdAus(el) {
    if (el.dataset.teil) return el.dataset.teil;
    if (el.dataset.platz) {
      const t = entwurf.tische.find((x) => x.plaetze.includes(el.dataset.platz));
      return t ? t.id : null;
    }
    return null;
  }

  function hinzufuegen(typ, stelle = null) {
    const teil = typ === "pult" ? { typ: "pult", x: 0, y: 0, richtung: "h" } : r.neuerTisch(typ);
    const ort = stelle && r.passt(entwurf, { ...teil, ...stelle }) ? stelle : r.freieStelle(entwurf, teil);
    if (!ort) return meldung("Im Raster ist kein Platz mehr frei. Vergrößere den Raum unter „Name und Größe“.", { fehler: true });
    if (typ === "pult") entwurf.pult = { x: ort.x, y: ort.y, richtung: "h" };
    else entwurf.tische.push({ ...teil, ...ort });
    zeichne();
  }

  // ---------- Tippen: Drehen / Löschen / Auswählen ----------
  buehne.addEventListener("click", (e) => {
    const el = e.target.closest("[data-teil], [data-platz]");
    if (!el) return;
    const id = teilIdAus(el);
    if (!id) return;
    if (mehrfach && id !== "pult") {
      auswahl.has(id) ? auswahl.delete(id) : auswahl.add(id);
      return zeichne();
    }
    const teil = teilVon(id);
    aktionsMenue(el, id === "pult" ? "Lehrerpult" : teil.typ === "einzel" ? "Einzeltisch" : "Doppeltisch", [
      teil.typ !== "einzel" ? { text: "Drehen", symbolName: "wiederherstellen", aktion: () => drehen(id) } : null,
      // Tischform (Teil I): rechteckig (Standard) · leicht geschwungen · trapezförmig
      ...(id === "pult" ? [] : TISCHFORMEN.map(([form, text]) => ({ text: `${(teil.form || "rechteckig") === form ? "✓ " : ""}Form: ${text}`, symbolName: "bearbeiten", aktion: () => ((entwurf.tische.find((t) => t.id === id).form = form), zeichne()) }))),
      { text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => loeschen(id) },
    ]);
  });

  function drehen(id) {
    const teil = teilVon(id);
    const gedreht = { ...teil, richtung: teil.richtung === "v" ? "h" : "v" };
    if (!r.passt(entwurf, gedreht, new Set([id]))) return meldung("Zum Drehen ist hier nicht genug Platz.");
    if (id === "pult") entwurf.pult.richtung = gedreht.richtung;
    else entwurf.tische.find((t) => t.id === id).richtung = gedreht.richtung;
    zeichne();
  }

  function loeschen(id) {
    if (id === "pult") {
      entwurf.pult = null;
      return zeichne();
    }
    const tisch = entwurf.tische.find((t) => t.id === id);
    const plaetze = new Set(tisch.plaetze);
    const d = tresor.daten();
    const betroffen = d.sitzplaene.filter((sp) => {
      if (sp.raum !== entwurf.id || !sp.versionen.length) return false;
      const v = sp.versionen[sp.versionen.length - 1];
      return Object.keys(v.belegung).some((p) => plaetze.has(p));
    }).length;
    const weg = () => {
      entwurf.tische = entwurf.tische.filter((t) => t.id !== id);
      auswahl.delete(id);
      zeichne();
    };
    if (!betroffen) return weg();
    const popup = oeffnePopup({ kicker: "Tisch", titel: "Löschen?" });
    popup.koerper.append(
      hinweis(`An diesem Tisch sitzen in ${betroffen === 1 ? "einem Sitzplan" : `${betroffen} Sitzplänen`} Schülerinnen und Schüler. Sie werden dort zu „ohne Platz“.`, { art: "hinweis-warm" }),
      h("p", { class: "klein leise" }, "Es geht nichts verloren: Die Personen erscheinen danach im Sitzplan-Editor unter „Ohne Platz“. Gelöscht wird der Tisch erst mit „Raum speichern“.")
    );
    anhaengen(popup.fuss, knopfHaupt("Tisch löschen", () => (popup.schliessen(), weg()), { symbolName: "loeschen" }), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  }

  function groessePopup() {
    const popup = oeffnePopup({ kicker: "Raum", titel: "Name und Größe" });
    const name = eingabe("text", entwurf.name, { autocomplete: "off" });
    const breite = eingabe("number", String(entwurf.breite), { min: r.RAUM_GRENZEN.min, max: r.RAUM_GRENZEN.max, inputmode: "numeric" });
    const tiefe = eingabe("number", String(entwurf.tiefe), { min: r.RAUM_GRENZEN.min, max: r.RAUM_GRENZEN.max, inputmode: "numeric" });
    const status = h("p", { class: "klein fehlertext", role: "status" });
    popup.koerper.append(feld("Name", name), h("div", { class: "formular-zeile" }, feld("Breite (Kästchen)", breite), feld("Tiefe (Kästchen)", tiefe)), status);
    anhaengen(
      popup.fuss,
      knopfHaupt("Übernehmen", () => {
        const b = Number(breite.value);
        const t = Number(tiefe.value);
        const { min, max } = r.RAUM_GRENZEN;
        if (!name.value.trim()) return (status.textContent = "Bitte gib einen Namen ein.");
        if (!(b >= min && b <= max && t >= min && t <= max)) return (status.textContent = `Breite und Tiefe müssen zwischen ${min} und ${max} liegen.`);
        const probe = { ...entwurf, breite: b, tiefe: t };
        const teile = [...entwurf.tische, ...(entwurf.pult ? [{ ...entwurf.pult, id: "pult", typ: "pult" }] : [])];
        if (!r.passenAlle(probe, teile)) return (status.textContent = "So klein geht es nicht: Einige Tische lägen außerhalb. Verschiebe sie zuerst.");
        Object.assign(entwurf, { name: name.value.trim(), breite: b, tiefe: t });
        popup.schliessen();
        zeichne();
      }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  // ---------- Ziehen mit Einrasten ----------
  function zelleUnter(x, y) {
    const flaeche = buehne.querySelector(".sp-flaeche");
    if (!flaeche) return null;
    const rect = flaeche.getBoundingClientRect();
    const zeilen = getComputedStyle(flaeche).gridTemplateRows.split(" ").map(parseFloat);
    const tafel = zeilen[0];
    const zelleH = zeilen[1] || (rect.height - tafel) / entwurf.tiefe;
    const zelleB = rect.width / entwurf.breite;
    return { x: Math.floor((x - rect.left) / zelleB), y: Math.floor((y - rect.top - tafel) / zelleH) };
  }

  function schattenZeigen(teile, gueltig) {
    const flaeche = buehne.querySelector(".sp-flaeche");
    if (!flaeche) return;
    flaeche.querySelectorAll(".sp-schatten").forEach((s) => s.remove());
    for (const t of teile)
      for (const c of r.zellen(t))
        if (c.x >= 0 && c.y >= 0 && c.x < entwurf.breite && c.y < entwurf.tiefe)
          flaeche.append(h("div", { class: "sp-schatten" + (gueltig ? "" : " ungueltig"), style: `grid-column:${c.x + 1};grid-row:${c.y + 2}` }));
  }

  function verschobeneTeile(daten, x, y, versatz) {
    const zelle = zelleUnter(x - versatz.x + versatz.zelle / 2, y - versatz.y + versatz.zelleH / 2);
    if (!zelle) return null;
    const dx = zelle.x - daten.anker.x;
    const dy = zelle.y - daten.anker.y;
    return daten.teile.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
  }

  ziehenAktivieren(ziel, {
    greifbar: ".raum-buehne [data-teil], .raum-buehne [data-platz], .baustein-leiste [data-neu]",
    beginnen(el) {
      const rect = buehne.querySelector(".sp-flaeche").getBoundingClientRect();
      const zelle = rect.width / entwurf.breite;
      const zelleH = parseFloat(getComputedStyle(buehne.querySelector(".sp-flaeche")).gridTemplateRows.split(" ")[1]) || zelle;
      if (el.dataset.neu) {
        const typ = el.dataset.neu;
        const teil = typ === "pult" ? { id: "neu", typ: "pult", x: 0, y: 0, richtung: "h" } : { ...r.neuerTisch(typ), id: "neu" };
        return { neu: typ, teile: [teil], anker: { x: 0, y: 0 }, zelle, zelleH };
      }
      const id = teilIdAus(el);
      if (!id) return null;
      const ids = mehrfach && auswahl.has(id) ? [...auswahl] : [id];
      const teile = ids.map(teilVon);
      // Anker = das Kästchen, an dem gegriffen wurde
      let anker = { x: teilVon(id).x, y: teilVon(id).y };
      if (el.dataset.platz) {
        const t = entwurf.tische.find((x) => x.id === id);
        anker = r.zellen(t)[t.plaetze.indexOf(el.dataset.platz)];
      }
      return { teile, anker, zelle, zelleH };
    },
    bewegen(daten, x, y, _ziel, versatz) {
      versatz.zelle = daten.zelle;
      versatz.zelleH = daten.zelleH;
      if (daten.neu) (versatz.x = daten.zelle / 2), (versatz.y = daten.zelleH / 2);
      const neu = verschobeneTeile(daten, x, y, versatz);
      if (!neu) return;
      const gueltig = r.passenAlle(entwurf, neu.map((t) => ({ ...t })));
      schattenZeigen(neu, gueltig);
    },
    ablegen(daten, x, y, _ziel, versatz) {
      versatz.zelle = daten.zelle;
      versatz.zelleH = daten.zelleH;
      if (daten.neu) (versatz.x = daten.zelle / 2), (versatz.y = daten.zelleH / 2);
      const neu = verschobeneTeile(daten, x, y, versatz);
      const imRaster = neu && neu.every((t) => r.zellen(t).every((c) => c.x >= 0 && c.y >= 0 && c.x < entwurf.breite && c.y < entwurf.tiefe));
      if (daten.neu) {
        if (imRaster && r.passenAlle(entwurf, neu)) return hinzufuegen(daten.neu, { x: neu[0].x, y: neu[0].y });
        if (imRaster) meldung("Dort ist schon ein Tisch.");
        return zeichne();
      }
      if (!neu || !imRaster || !r.passenAlle(entwurf, neu)) {
        meldung(imRaster ? "Dort ist schon ein Tisch – zurück an die alte Stelle." : "Außerhalb des Raums – zurück an die alte Stelle.");
        return zeichne();
      }
      for (const t of neu) {
        if (t.id === "pult") Object.assign(entwurf.pult, { x: t.x, y: t.y });
        else Object.assign(entwurf.tische.find((x) => x.id === t.id), { x: t.x, y: t.y });
      }
      zeichne();
    },
    abbrechen: () => zeichne(),
  });

  zeichne();
}
