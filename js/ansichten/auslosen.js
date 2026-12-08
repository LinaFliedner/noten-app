// ===================================================================
// Reiter „Auslosen“ (Auftrag 14): Glücksrad (Einzelperson) · Zufallsgruppen · Gruppen planen.
// Zufall: kryptografischer Zufall des Browsers (crypto.getRandomValues), nicht vorhersagbar.
// Gruppen sind „Sonstige Listen“ (speicher/listen.js) – es gibt keine eigene Gruppenlogik.
// Gespeichert wird nur: der Stand „schon dran“ (z.auslosen[Kurs].gezogen, nach dem Drehen) und Gruppenlisten.
// ===================================================================
import { h, ersetze, anhaengen, knopfHaupt, textlink, schalter, chipAuswahl, eingabe } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import { ziehenAktivieren } from "../kern/ziehen.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as b from "../speicher/bewertung.js";
import * as li from "../speicher/listen.js";
import { anzeigeNamen } from "../speicher/sitzplan.js";
import { regelnFuer } from "../speicher/sitzregeln.js";
import { bewertungsPopup } from "../funktionen/bewerten.js";
import { kategoriePopup, listePopup } from "./abhaklisten.js";

// Nur im Arbeitsspeicher (Schalter und laufende Ergebnisse)
const zustand = { modus: "rad", herausnehmen: true, fehlendeRaus: true, regeln: true, nach: "anzahl", zahl: 4, gruppen: null, kurs: null, ergebnis: null, planListe: null, gewaehlt: null };
tresor.beiSperre(() => Object.assign(zustand, { gruppen: null, ergebnis: null, gewaehlt: null }));

/** Gleichverteilte Zufallszahl 0 … n−1 (kryptografisch). */
function zufall(n) {
  const max = Math.floor(0xffffffff / n) * n;
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a);
  while (a[0] >= max);
  return a[0] % n;
}
function mischen(liste) {
  const x = [...liste];
  for (let i = x.length - 1; i > 0; i--) {
    const j = zufall(i + 1);
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

/** Personen, die in der laufenden bzw. heutigen Stunde dieses Kurses „fehlt“ haben (Schnellbewertung). */
function fehlendeHeute(z, kursId) {
  const ids = new Set();
  for (const s of b.stundenEinesTages(z, jetzt()).stunden.filter((x) => x.kurs === kursId)) {
    const e = b.eintragVon(z, s);
    for (const [pid, p] of Object.entries((e && e.eintraege) || {})) if (b.fehlt(p)) ids.add(pid);
  }
  return ids;
}
/** Stunde für „Bewerten →“: laufende bzw. letzte Stunde heute in diesem Kurs. */
function stundeHeute(z, kursId) {
  const akt = b.aktuelleStunde(z, jetzt());
  if (akt && akt.stunde.kurs === kursId) return akt.stunde;
  const heute = b.stundenEinesTages(z, jetzt()).stunden.filter((x) => x.kurs === kursId);
  return heute.length ? heute[0] : null;
}

export function zeigeAuslosen(ziel, k, { lesen = false } = {}) {
  if (zustand.kurs !== k.id) Object.assign(zustand, { kurs: k.id, gruppen: null, ergebnis: null, planListe: null, gewaehlt: null });
  const bereich = h("div", { class: "al-bereich" });
  const neu = () => zeichne();
  function zeichne() {
    ersetze(
      bereich,
      h("div", { class: "al-modus" }, chipAuswahl([["rad", "Einzelperson"], ["zufall", "Zufallsgruppen"], ["planen", "Gruppen planen"]], zustand.modus, (w) => ((zustand.modus = w), zeichne()), { beschriftung: "Auslosen" })),
      zustand.modus === "rad" ? gluecksrad(k, lesen, neu) : zustand.modus === "zufall" ? zufallsgruppen(k, lesen, neu) : gruppenPlanen(k, lesen, neu)
    );
  }
  zeichne();
  anhaengen(ziel, bereich);
}

// =====================================================================
// Glücksrad
// =====================================================================
function gluecksrad(k, lesen, neu) {
  const z = tresor.daten();
  const alle = m.personenSortiert(m.mitgliederVon(z, k.id));
  const namen = anzeigeNamen(alle.map((p) => ({ id: p.id, vorname: p.vorname, nachname: p.nachname })));
  const gezogen = new Set(((z.auslosen || {})[k.id] || {}).gezogen || []);
  const fehlen = zustand.fehlendeRaus ? fehlendeHeute(z, k.id) : new Set();
  const im = alle.filter((p) => !fehlen.has(p.id) && !(zustand.herausnehmen && gezogen.has(p.id)));
  const n = im.length;

  const groesse = 420;
  const r = groesse / 2 - 8;
  const svgNs = "http://www.w3.org/2000/svg";
  const rad = document.createElementNS(svgNs, "svg");
  rad.setAttribute("viewBox", `0 0 ${groesse} ${groesse}`);
  rad.setAttribute("class", "al-rad");
  rad.setAttribute("role", "img");
  rad.setAttribute("aria-label", `Glücksrad mit ${n} Namen`);
  const drehteil = document.createElementNS(svgNs, "g");
  drehteil.setAttribute("class", "al-drehteil");
  const c = groesse / 2;
  const schrift = n > 30 ? 9 : n > 20 ? 11 : n > 12 ? 13 : 15;
  im.forEach((p, i) => {
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
    const seg = document.createElementNS(svgNs, "path");
    const gross = a1 - a0 > Math.PI ? 1 : 0;
    seg.setAttribute("d", n === 1 ? `M${c} ${c - r}A${r} ${r} 0 1 1 ${c - 0.01} ${c - r}Z` : `M${c} ${c}L${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)}A${r} ${r} 0 ${gross} 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}Z`);
    seg.setAttribute("class", `al-segment kf-${m.KURSFARBEN[(i * 5) % m.KURSFARBEN.length][0]}`);
    drehteil.append(seg);
    const mitte = (a0 + a1) / 2;
    const t = document.createElementNS(svgNs, "text");
    const tx = c + r * 0.62 * Math.cos(mitte);
    const ty = c + r * 0.62 * Math.sin(mitte);
    t.setAttribute("x", String(tx));
    t.setAttribute("y", String(ty));
    t.setAttribute("class", "al-name");
    t.setAttribute("font-size", String(schrift));
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("dominant-baseline", "middle");
    t.setAttribute("transform", `rotate(${(mitte * 180) / Math.PI} ${tx} ${ty})`);
    t.textContent = namen.get(p.id) || p.vorname;
    drehteil.append(t);
  });
  rad.append(drehteil);

  const ergebnis = h("p", { class: "al-ergebnis", role: "status", "aria-live": "polite" });
  const bewerten = h("div", { class: "al-bewerten" });
  let winkel = 0;
  let dreht = false;
  const knopf = knopfHaupt("Drehen", () => drehen(), { symbolName: "wiederherstellen" });
  const nabe = h("button", { type: "button", class: "al-nabe", "aria-label": "Drehen", onclick: () => drehen() }, "Spin!");

  function drehen() {
    if (dreht || !n) return;
    dreht = true;
    knopf.disabled = true;
    ersetze(ergebnis);
    ersetze(bewerten);
    const sieger = zufall(n); // echter Zufall
    const seg = 360 / n;
    const imSegment = (zufall(1000) / 1000) * 0.7 + 0.15; // nicht genau auf der Linie
    // Zeiger oben: Segment i liegt bei i·seg … (i+1)·seg (im Uhrzeigersinn ab oben)
    const ziel = 360 - (sieger + imSegment) * seg;
    const runden = 5 + zufall(2);
    winkel = winkel - (winkel % 360) + runden * 360 + ziel;
    drehteil.style.transition = "transform 4.6s cubic-bezier(0.12, 0.6, 0.12, 1)";
    drehteil.style.transform = `rotate(${winkel}deg)`;
    setTimeout(async () => {
      dreht = false;
      knopf.disabled = false;
      const p = im[sieger];
      zustand.ergebnis = p.id;
      ersetze(ergebnis, h("mark", { class: "textmarker al-marker" }, `${p.vorname} ${p.nachname}`.trim()));
      const st = stundeHeute(tresor.daten(), k.id);
      if (st && !lesen) ersetze(bewerten, textlink("Bewerten", (ev) => bewertungsPopup(st, { id: p.id, anzeige: namen.get(p.id) || p.vorname }, ev.currentTarget, () => {})));
      // Erst nach dem Stehenbleiben speichern (nie während der Drehung)
      if (zustand.herausnehmen && !lesen)
        try {
          await tresor.aendern((d) => {
            d.auslosen = d.auslosen || {};
            const alt = (d.auslosen[k.id] || {}).gezogen || [];
            d.auslosen[k.id] = { gezogen: [...new Set([...alt, p.id])] };
          });
          zaehler.textContent = schonDranText();
        } catch (f) {
          protokolliere("Auslosen", f);
        }
    }, 4700);
  }
  const schonDranText = () => `Schon dran gewesen: ${(((tresor.daten().auslosen || {})[k.id] || {}).gezogen || []).filter((id) => alle.some((p) => p.id === id)).length} / ${alle.length}`;
  const zaehler = h("span", { class: "klein" }, schonDranText());

  const vollbildKnopf = textlink("Vollbild", () => vollbild(buehne), { symbolName: "kurse", pfeil: false, klasse: "textlink-leise al-nur-normal" });
  const steuerung = h(
    "div",
    { class: "aktionen al-steuerung" },
    n ? knopf : null,
    vollbildKnopf,
    h("span", { class: "al-nur-normal" }, zaehler),
    textlink("Alle wieder rein", async () => {
      await tresor.aendern((d) => void (d.auslosen = { ...(d.auslosen || {}), [k.id]: { gezogen: [] } }));
      zustand.ergebnis = null;
      neu();
    }, { pfeil: false, klasse: "textlink-leise al-nur-normal" })
  );
  const schalterTeil = h(
    "div",
    { class: "al-schalter al-nur-normal" },
    schalter("Gezogene herausnehmen", zustand.herausnehmen, (an) => ((zustand.herausnehmen = an), neu())),
    schalter("Fehlende ausschließen", zustand.fehlendeRaus, (an) => ((zustand.fehlendeRaus = an), neu()), { hilfe: fehlen.size ? `heute ${fehlen.size} mit „fehlt“` : "„fehlt“ aus der Schnellbewertung dieser Stunde" })
  );
  // Quer: Rad links, Ergebnis und Bedienung rechts daneben – alles ohne Scrollen sichtbar (Nachtrag zu Auftrag 14).
  // Im Vollbild bleiben nur Rad, Ergebnis und „Drehen“ (al-nur-normal wird ausgeblendet).
  const buehne = h(
    "div",
    { class: "al-buehne al-rad-buehne" },
    h("div", { class: "al-rad-spalte" }, h("h2", { class: "al-ueberschrift" }, h("mark", { class: "textmarker" }, "Who's next?")), h("div", { class: "al-rad-rahmen" }, h("span", { class: "al-zeiger", "aria-hidden": "true" }), rad, nabe)),
    h("div", { class: "al-seite" }, ergebnis, bewerten, steuerung, schalterTeil)
  );
  return h(
    "section",
    { class: "karte journal al-karte" },
    n
      ? buehne
      : [h("p", { class: "liste-leer" }, alle.length ? "Alle waren schon dran (oder fehlen heute). Mit „Alle wieder rein“ geht es von vorn los." : "Noch niemand in diesem Kurs."), steuerung, schalterTeil]
  );
}

/** Vollbild für den Beamer: nur das Gezeigte (Rad bzw. Gruppen), sonst nichts. */
function vollbild(inhalt) {
  const platzhalter = h("div", {});
  inhalt.replaceWith(platzhalter);
  const schicht = h("div", { class: "al-vollbild journal" }, h("button", { type: "button", class: "symbolknopf al-vollbild-zu", "aria-label": "Vollbild beenden", onclick: () => beenden() }, symbol("schliessen")), inhalt);
  document.body.append(schicht);
  document.documentElement.classList.add("popup-offen");
  if (schicht.requestFullscreen) schicht.requestFullscreen().catch(() => {});
  const esc = (e) => e.key === "Escape" && beenden();
  document.addEventListener("keydown", esc);
  function beenden() {
    document.removeEventListener("keydown", esc);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    platzhalter.replaceWith(inhalt);
    schicht.remove();
    document.documentElement.classList.remove("popup-offen");
  }
}

// =====================================================================
// Zufallsgruppen
// =====================================================================
/** Harte Regeln „nicht nebeneinander / nicht in derselben Tischgruppe“: Paare, die nicht in eine Gruppe dürfen. */
function verbotenePaare(z, kursId) {
  return regelnFuer(z, kursId)
    .filter((x) => x.zustand === "aktiv" && x.regel.art === "nichtNeben")
    .map((x) => x.regel.personen);
}

export function gruppenBilden(ids, { anzahl, paare = [] }) {
  let beste = null;
  for (let versuch = 0; versuch < 200; versuch++) {
    const gemischt = mischen(ids);
    const gruppen = Array.from({ length: anzahl }, () => []);
    gemischt.forEach((id, i) => gruppen[i % anzahl].push(id));
    const konflikte = paare.filter(([a, c]) => gruppen.some((g) => g.includes(a) && g.includes(c))).length;
    if (!beste || konflikte < beste.konflikte) beste = { gruppen, konflikte };
    if (!konflikte) break;
  }
  return beste;
}

function zufallsgruppen(k, lesen, neu) {
  const z = tresor.daten();
  const alle = m.personenSortiert(m.mitgliederVon(z, k.id));
  const namen = anzeigeNamen(alle.map((p) => ({ id: p.id, vorname: p.vorname, nachname: p.nachname })));
  const fehlen = zustand.fehlendeRaus ? fehlendeHeute(z, k.id) : new Set();
  const ids = alle.filter((p) => !fehlen.has(p.id)).map((p) => p.id);
  const zahlFeld = eingabe("number", String(zustand.zahl), { min: 1, max: 30, inputmode: "numeric", "aria-label": zustand.nach === "anzahl" ? "Anzahl Gruppen" : "Gruppengröße", onchange: (ev) => (zustand.zahl = Math.max(1, Math.min(30, Number(ev.target.value) || 1))) });
  let hinweisText = "";
  const mischenJetzt = () => {
    const anzahl = Math.max(1, Math.min(ids.length || 1, zustand.nach === "anzahl" ? zustand.zahl : Math.ceil(ids.length / zustand.zahl)));
    const r = gruppenBilden(ids, { anzahl, paare: zustand.regeln ? verbotenePaare(z, k.id) : [] });
    zustand.gruppen = r.gruppen;
    hinweisText = r.konflikte ? "Nicht alle Sitzregeln ließen sich einhalten – bitte prüfen." : "";
    neu();
  };
  const zettel = h("div", { class: "al-zettel-raster" });
  if (zustand.gruppen)
    ersetze(
      zettel,
      zustand.gruppen.map((g, i) =>
        h(
          "div",
          { class: `al-zettel kf-${m.KURSFARBEN[(i * 5) % m.KURSFARBEN.length][0]}`, "data-ablage": String(i), style: `--neigung:${((i % 3) - 1) * 1.4}deg` },
          h("span", { class: "al-tape", "aria-hidden": "true" }),
          h("h3", { class: "al-zettel-titel" }, `Gruppe ${i + 1}`),
          h("ul", {}, g.map((pid) => h("li", { "data-ziehen": pid }, namen.get(pid) || "")))
        )
      )
    );
  ziehenAktivieren(zettel, {
    greifbar: "[data-ziehen]",
    beginnen: (el) => el.dataset.ziehen,
    ablegen: (pid, x, y, zielEl) => {
      if (!zielEl) return;
      const nach = Number(zielEl.dataset.ablage);
      zustand.gruppen = zustand.gruppen.map((g) => g.filter((x2) => x2 !== pid));
      zustand.gruppen[nach].push(pid);
      neu();
    },
  });
  const speichern = () => {
    if (!zustand.gruppen) return;
    const titel = `Gruppen ${m.datumDeutsch(m.isoDatum(jetzt()))}`;
    tresor
      .aendern((d) => {
        d.listen = d.listen || [];
        const l = li.neueListe({ kurs: k.id, art: "sonstige", titel, datum: m.isoDatum(jetzt()), kategorien: zustand.gruppen.map((_, i) => ({ name: `Gruppe ${i + 1}`, farbe: m.KURSFARBEN[(i * 5) % m.KURSFARBEN.length][0] })), mehrfach: false, angelegt: jetzt().toISOString(), pos: d.listen.length });
        zustand.gruppen.forEach((g, i) => g.forEach((pid) => (l.eintraege[l.spalten[0].id] = { ...(l.eintraege[l.spalten[0].id] || {}), [pid]: { kategorien: [l.kategorien[i].id] } })));
        d.listen.push(l);
      })
      .then(() => meldung(`Als Liste „${titel}“ gespeichert (Reiter Listen).`));
  };
  const buehne = h("div", { class: "al-buehne al-gruppen-buehne" }, h("h2", { class: "al-ueberschrift" }, h("mark", { class: "textmarker" }, "Gruppen")), zettel);
  return h(
    "section",
    { class: "karte journal al-karte" },
    h(
      "div",
      { class: "al-gruppen-eingabe" },
      chipAuswahl([["anzahl", "Anzahl Gruppen"], ["groesse", "Gruppengröße"]], zustand.nach, (w) => ((zustand.nach = w), neu()), { beschriftung: "Einteilen nach", klasse: "chips-klein" }),
      zahlFeld,
      schalter("Fehlende ausschließen", zustand.fehlendeRaus, (an) => ((zustand.fehlendeRaus = an), neu())),
      schalter("Sitzregeln beachten", zustand.regeln, (an) => (zustand.regeln = an), { hilfe: "harte Regeln „nicht nebeneinander / nicht in derselben Tischgruppe“" })
    ),
    h("div", { class: "aktionen" }, knopfHaupt(zustand.gruppen ? "Neu mischen" : "Gruppen bilden", mischenJetzt, { symbolName: "tauschen" }), zustand.gruppen ? textlink("Vollbild", () => vollbild(buehne), { pfeil: false, klasse: "textlink-leise" }) : null, zustand.gruppen && !lesen ? textlink("Als Liste speichern", speichern, { pfeil: false, symbolName: "liste" }) : null),
    hinweisText ? h("p", { class: "klein" }, hinweisText) : null,
    zustand.gruppen ? [buehne, h("p", { class: "klein leise" }, "Namen gedrückt halten und auf eine andere Gruppe ziehen.")] : h("p", { class: "klein leise" }, `${ids.length} Personen${fehlen.size ? ` (ohne ${fehlen.size} Fehlende)` : ""}.`)
  );
}

// =====================================================================
// Gruppen planen – eine Sonstige Liste mit Einzelauswahl
// =====================================================================
function gruppenPlanen(k, lesen, neu) {
  const z = tresor.daten();
  const ort = { kurs: k.id };
  const gruppenListen = li.listenVon(z, ort).filter((l) => l.art === "sonstige");
  if (!zustand.planListe || !gruppenListen.some((l) => l.id === zustand.planListe)) zustand.planListe = gruppenListen.length ? gruppenListen[gruppenListen.length - 1].id : null;
  const l = gruppenListen.find((x) => x.id === zustand.planListe);
  const neueGruppenliste = () =>
    listePopup(ort, null, neu, { vorgabe: { art: "sonstige", titel: "Gruppen", kategorien: ["Gruppe 1", "Gruppe 2", "Gruppe 3"], mehrfach: false }, danach: (id) => ((zustand.planListe = id), neu()) });
  if (!l)
    return h("section", { class: "karte" }, h("p", {}, "Hier bildest du Gruppen von Hand. Technisch ist das eine „Sonstige Liste“ – du findest sie danach auch im Reiter Listen."), lesen ? null : h("div", { class: "aktionen" }, knopfHaupt("Neue Gruppenliste", neueGruppenliste, { symbolName: "hinzufuegen" })));
  const alle = li.personen(z, l);
  const namen = anzeigeNamen(alle.map((p) => ({ id: p.id, vorname: p.vorname, nachname: p.nachname })));
  const ohne = alle.filter((p) => !li.kategorienVon(l, p.id).length);
  const zuordnen = async (pid, katId) => {
    if (lesen) return;
    await tresor.aendern((d) => {
      const x = d.listen.find((y) => y.id === l.id);
      const alt = li.kategorienVon(x, pid);
      li.setzen(d, l.id, x.spalten[0].id, pid, { kategorien: katId ? (x.mehrfach ? [...new Set([...alt, katId])] : [katId]) : [] });
    });
    zustand.gewaehlt = null;
    neu();
  };
  const name = (p, gruppe) =>
    h(
      "li",
      { "data-ziehen": p.id, class: zustand.gewaehlt === p.id ? "gewaehlt" : "" },
      h("button", { type: "button", class: "al-name-knopf", onclick: () => ((zustand.gewaehlt = zustand.gewaehlt === p.id ? null : p.id), neu()) }, namen.get(p.id) || p.vorname),
      gruppe && !lesen ? h("button", { type: "button", class: "symbolknopf klein-knopf", "aria-label": `${p.vorname} aus der Gruppe nehmen`, onclick: () => zuordnen(p.id, null) }, symbol("schliessen")) : null
    );
  const raster = h(
    "div",
    { class: "al-zettel-raster" },
    l.kategorien.map((kat, i) =>
      h(
        "div",
        { class: `al-zettel kf-${kat.farbe}`, "data-ablage": kat.id, style: `--neigung:${((i % 3) - 1) * 1.2}deg` },
        h("span", { class: "al-tape", "aria-hidden": "true" }),
        h("button", { type: "button", class: "al-zettel-titel al-zettel-knopf", onclick: () => (zustand.gewaehlt ? zuordnen(zustand.gewaehlt, kat.id) : kategoriePopup(l, kat, neu)) }, kat.name),
        h("ul", {}, alle.filter((p) => li.kategorienVon(l, p.id).includes(kat.id)).map((p) => name(p, true)))
      )
    ),
    h("div", { class: "al-zettel al-ohne", "data-ablage": "" }, h("h3", { class: "al-zettel-titel" }, `Ohne Gruppe (${ohne.length})`), h("ul", {}, ohne.map((p) => name(p, false))))
  );
  if (!lesen)
    ziehenAktivieren(raster, {
      greifbar: "[data-ziehen]",
      beginnen: (el) => el.dataset.ziehen,
      ablegen: (pid, x, y, zielEl) => zielEl && zuordnen(pid, zielEl.dataset.ablage || null),
    });
  return h(
    "section",
    { class: "karte journal al-karte" },
    h(
      "div",
      { class: "aktionen" },
      gruppenListen.length > 1 ? chipAuswahl(gruppenListen.map((x) => [x.id, x.titel]), l.id, (w) => ((zustand.planListe = w), neu()), { beschriftung: "Gruppenliste", klasse: "chips-klein" }) : h("strong", {}, l.titel),
      lesen ? null : textlink("Gruppe", () => kategoriePopup(l, null, neu), { symbolName: "hinzufuegen", pfeil: false, klasse: "textlink-leise" }),
      lesen ? null : textlink("Neue Gruppenliste", neueGruppenliste, { pfeil: false, klasse: "textlink-leise" })
    ),
    raster,
    h("p", { class: "klein leise" }, "Name antippen und dann den Gruppennamen antippen – oder den Namen auf eine Gruppe ziehen. Gespeichert wird sofort.")
  );
}
