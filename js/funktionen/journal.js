// ===================================================================
// Bullet-Journal-Bausteine (Auftrag 12) – EINE Darstellung für Korrekturtracker, Noten-Tracker und Abhaklisten.
//
//   journalKopf({ kicker, titel, markiert, farbe, auge, rechts })   Handschrift-Titel mit Textmarker, Wimpelkette, Auge
//   journalFuss(["2. QUARTAL", "Noten", "TRACKER"])               Fußzeile (mittleres Wort mit Textmarker)
//   journalRaster({ gruppen, zeilen, zelle, fuss })                Raster mit Namensspalte (steht beim Scrollen)
//   punkt({ stufe, text, form, verdeckt })                         Punkt in Smiley-Farbe (voll · ring · gestrichelt)
//   kaestchen({ zustand, note, ecke, verdeckt })                   Kästchen (leer · schraeg · haken · uhr · strich · gestrichelt)
//   stufeVonNote(sekII, wert)                                      ganze Note → Farbstufe 1–5
//
// Die Bausteine zeigen nur an. Woher die Werte kommen (zentrale Notenberechnung, Schnellbewertung,
// Korrektur, Listen) und was beim Antippen passiert, bestimmen die Ansichten.
// ===================================================================
import { h } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import * as tresor from "../speicher/tresor.js";
import { entsprechung, ganzePunkte } from "../speicher/noten.js";

// ---------- Auge (Ziffern und Farben ausblenden) – gemerkt in den Einstellungen ----------
export const augeZu = () => !!((tresor.daten().einstellungen.journal || {}).auge);
export async function augeUmschalten() {
  await tresor.aendern((d) => void (d.einstellungen.journal = { offen: {}, ...(d.einstellungen.journal || {}), auge: !augeZu() }));
}

/** Auf-/Zuklappen von Bereichen pro Kurs (gemerkt in den Einstellungen). */
export const istOffen = (kursId, bereichId) => (((tresor.daten().einstellungen.journal || {}).offen || {})[kursId] || []).includes(bereichId);
export async function offenUmschalten(kursId, bereichId) {
  await tresor.aendern((d) => {
    const j = (d.einstellungen.journal = { auge: false, offen: {}, ...(d.einstellungen.journal || {}) });
    const liste = new Set(j.offen[kursId] || []);
    liste.has(bereichId) ? liste.delete(bereichId) : liste.add(bereichId);
    j.offen = { ...j.offen, [kursId]: [...liste] };
  });
}

// ---------- Farben ----------
/** Ganze Note → Farbstufe 1–5 (6 bzw. 0 Punkte wie 5). Tendenz zählt nicht: 2− ist 2. */
export function stufeVonNote(sekII, wert) {
  if (wert === null || wert === undefined || Number.isNaN(Number(wert))) return null;
  let note;
  if (sekII) note = Number(String(entsprechung(ganzePunkte(Number(wert)))).charAt(0));
  else {
    const v = Number(wert);
    // „2−“ = 2,3 → 2; „3+“ = 2,7 → 3: die ganze Note ist die nächstgelegene ganze Zahl der Tendenz
    note = Math.round(v);
  }
  return Math.min(5, Math.max(1, note));
}

// ---------- Punkt ----------
export function punkt({ stufe = null, text = "", form = "voll", verdeckt = false, titel = "", klasse = "", zusatz = null, unter = null } = {}) {
  const st = verdeckt || !stufe ? "neutral" : `s${stufe}`;
  const p0 = h(
    "span",
    { class: `jp-punkt jp-${form} jp-${st} ${klasse}`.trim(), title: titel || null, role: titel ? "img" : null, "aria-label": titel || null },
    verdeckt || unter ? null : h("span", { class: "jp-text" }, text),
    unter ? null : zusatz
  );
  // Nachtrag 09.12.: Note (und ggf. Zusatz) UNTER dem Punkt statt darin – gemeinsame Komponente notenmarke.js
  return unter ? h("span", { class: "jp-mit-unter" }, p0, unter) : p0;
}

// ---------- Kästchen ----------
// zustand: "leer" | "schraeg" | "haken" | "uhr" (Häkchen + Uhr) | "strich" | "gestrichelt"
const HAKEN = '<path d="M4.5 12.8c1.6 1.3 3 2.9 4.2 4.7 2.2-4.6 5.4-8.6 10.4-12.1"/>';
export function kaestchen({ zustand = "leer", note = null, inhalt = null, ecke = false, verdeckt = false, klasse = "" } = {}) {
  const teile = [];
  if (zustand === "haken" || zustand === "uhr") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "jk-hakenbild");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = HAKEN;
    teile.push(svg);
    if (zustand === "uhr") teile.push(h("span", { class: "jk-uhrzeichen" }, symbol("uhr")));
  }
  if (zustand === "strich") teile.push(h("span", { class: "jk-strichbild", "aria-hidden": "true" }));
  if (inhalt) teile.push(h("span", { class: "jk-inhalt" }, inhalt));
  if (note !== null && note !== undefined && note !== "" && !verdeckt) teile.push(h("span", { class: "jk-note" }, String(note)));
  if (ecke) teile.push(h("span", { class: "jk-ecke", title: "Frist abgelaufen – noch offen" }));
  return h("span", { class: `jk-kaestchen jk-${zustand} ${klasse}`.trim() }, teile);
}

// ---------- Kopf und Fuß ----------
/**
 * Kopf im Journal-Stil. titel: Text; markiert: Wort im Titel, das den Textmarker bekommt.
 * auge: true → Auge-Knopf (blendet Ziffern und Farben aus). farbe: Kursfarbe für Wimpelkette/Washi-Tape.
 */
export function journalKopf({ kicker = "", titel = "", markiert = "", farbe = "course-06", auge = false, beiAuge = null, rechts = null, washi = false, ebene = "h2" } = {}) {
  let titelEl;
  const i = markiert ? titel.lastIndexOf(markiert) : -1;
  if (i >= 0) titelEl = h(ebene, { class: "titel" }, titel.slice(0, i), h("mark", { class: "textmarker" }, markiert), titel.slice(i + markiert.length));
  else titelEl = h(ebene, { class: "titel" }, titel);
  return h(
    "div",
    { class: `jr-kopf kf-${farbe}` },
    washi ? h("span", { class: "jr-washi", "aria-hidden": "true" }) : null,
    h("div", { class: "jr-kopf-text" }, kicker ? h("div", { class: "kicker" }, kicker) : null, titelEl, h("span", { class: "schwung", "aria-hidden": "true" })),
    h(
      "div",
      { class: "jr-kopf-rechts" },
      h("span", { class: "jr-wimpel", "aria-hidden": "true" }, [0, 1, 2, 3, 4, 5].map((n) => h("span", { class: `jr-wimpel-${n % 3}` }))),
      h(
        "div",
        { class: "jr-kopf-knoepfe" },
        rechts,
        auge
          ? h(
              "button",
              { type: "button", class: "symbolknopf jr-auge" + (augeZu() ? " zu" : ""), "aria-pressed": String(augeZu()), "aria-label": augeZu() ? "Noten und Farben einblenden" : "Noten und Farben ausblenden", title: augeZu() ? "Noten einblenden" : "Noten ausblenden (z. B. am Beamer)", onclick: () => augeUmschalten().then(() => beiAuge && beiAuge()) },
              symbol("beobachtungen"),
              augeZu() ? h("span", { class: "jr-auge-strich", "aria-hidden": "true" }) : null
            )
          : null
      )
    )
  );
}

export function journalFuss(teile) {
  return h("div", { class: "jr-fuss", "aria-hidden": "true" }, teile.map((t, i) => (i === 1 ? h("mark", { class: "textmarker jr-fuss-wort" }, t) : h("span", {}, t))));
}

// ---------- Raster ----------
/**
 * gruppen: [{ id, titel, klappbar, offen, beiKlappen, spalten: [{ id, oben, unten, titel, beiKopf, schmal, schraffiert, art }] }]
 * zeilen:  [{ id, name, beiName }]
 * zelle(zeile, spalte, gruppe) → Inhalt (Node) oder null; das Rasterfeld wird ein Knopf, wenn spalte.beiZelle gesetzt ist.
 * fuss(spalte, gruppe) → kurzer Text unter der Spalte (z. B. „22 / 27“) oder null.
 */
export function journalRaster({ gruppen, zeilen, zelle, fuss = null, beiZelle = null, namensTitel = "", klasse = "", quartalsBeginne = [] }) {
  const sichtbar = gruppen.filter((g) => g.spalten.length);
  // Nachtrag 16.12.: Monatszeile (Kästen über den Spalten eines Monats) und Linie an Quartalsgrenzen –
  // nur für Spalten mit Datum (s.datum, ISO). Spalten ohne Datum bekommen keinen Kasten.
  const mitMonaten = sichtbar.some((g) => g.spalten.some((s) => s.datum));
  const qGrenze = (vor, jetzt) => !!(vor && jetzt && quartalsBeginne.some((q) => vor < q && jetzt >= q));
  for (const g of sichtbar) {
    let vor = null;
    for (const s of g.spalten) {
      s.quartalsGrenze = !!(s.datum && qGrenze(vor, s.datum));
      if (s.datum) vor = s.datum;
    }
  }
  const kopf1 = h(
    "tr",
    { class: "jr-gruppen" },
    h("th", { class: "jr-name jr-ecke", rowspan: mitMonaten ? "3" : "2", scope: "col" }, namensTitel),
    sichtbar.map((g, gi) =>
      h(
        "th",
        { colspan: String(g.spalten.length), class: "jr-gruppe" + (gi ? " jr-trenn" : ""), scope: "colgroup" },
        g.klappbar
          ? h("button", { type: "button", class: "jr-klapp", "aria-expanded": String(!!g.offen), onclick: g.beiKlappen }, h("span", { class: "jr-pfeil" }, g.offen ? "▾" : "▸"), h("span", {}, g.titel))
          : h("span", {}, g.titel)
      )
    )
  );
  const monatsZeile = mitMonaten ? h("tr", { class: "jr-monate" }, sichtbar.flatMap((g, gi) => monatsZellen(g.spalten, gi))) : null;
  const kopf2 = h(
    "tr",
    { class: "jr-spalten" },
    sichtbar.flatMap((g, gi) =>
      g.spalten.map((s, si) =>
        h(
          "th",
          { scope: "col", class: "jr-spalte" + (gi && !si ? " jr-trenn" : "") + (s.quartalsGrenze ? " jr-qgrenze" : "") + (s.schmal ? " jr-schmal" : "") + (s.breit ? " jr-breit" : "") + (s.schraffiert ? " jr-schraffiert" : ""), title: s.titel || null },
          s.beiKopf
            ? h("button", { type: "button", class: "jr-kopf-knopf", onclick: (ev) => s.beiKopf(ev.currentTarget), "aria-label": s.titel || `${s.oben || ""} ${s.unten || ""}`.trim() }, s.oben ? h("small", {}, s.oben) : null, h("span", {}, s.unten ?? ""))
            : [s.oben ? h("small", {}, s.oben) : null, h("span", {}, s.unten ?? "")]
        )
      )
    )
  );
  const koerper = zeilen.map((z) =>
    h(
      "tr",
      {},
      h("th", { scope: "row", class: "jr-name" + (z.zusatz ? " jr-name-mit" : "") }, z.beiName ? h("button", { type: "button", class: "jr-name-knopf", onclick: z.beiName }, z.name, z.unter ? h("small", { class: "name-angaben" }, z.unter) : null) : [z.name, z.unter ? h("small", { class: "name-angaben" }, z.unter) : null], z.zusatz || null),
      sichtbar.flatMap((g, gi) =>
        g.spalten.map((s, si) => {
          const inhalt = zelle(z, s, g);
          const klick = s.beiZelle || beiZelle;
          const td = h("td", { class: "jr-zelle" + (gi && !si ? " jr-trenn" : "") + (s.quartalsGrenze ? " jr-qgrenze" : "") + (s.schmal ? " jr-schmal" : "") + (s.breit ? " jr-breit" : "") + (s.schraffiert ? " jr-schraffiert" : "") });
          if (klick && !s.schraffiert) {
            const knopf = h("button", { type: "button", class: "jr-feld", "aria-label": `${z.name}: ${s.titel || s.unten || ""}` }, inhalt);
            knopf.addEventListener("click", (ev) => klick(z, s, ev.currentTarget, g));
            if (s.beiLang || g.beiLang) langDruck(knopf, () => (s.beiLang || g.beiLang)(z, s, knopf, g));
            td.append(knopf);
          } else if (inhalt) td.append(inhalt);
          return td;
        })
      )
    )
  );
  const fussZeile = fuss
    ? h(
        "tr",
        { class: "jr-summe" },
        h("th", { scope: "row", class: "jr-name" }, ""),
        sichtbar.flatMap((g, gi) => g.spalten.map((s, si) => h("td", { class: "jr-zelle" + (gi && !si ? " jr-trenn" : "") + (s.schmal ? " jr-schmal" : "") }, fuss(s, g) || "")))
      )
    : null;
  return h("div", { class: `jr-scroll ${klasse}`.trim() }, h("table", { class: "jr-tabelle" }, h("thead", {}, kopf1, monatsZeile, kopf2), h("tbody", {}, koerper, fussZeile)));
}

/** Langer Druck (550 ms) auf ein Element; danach wird der Klick nicht ausgewertet. */
export function langDruck(el, fn) {
  let timer = null;
  let lang = false;
  el.addEventListener("pointerdown", () => {
    lang = false;
    clearTimeout(timer);
    timer = setTimeout(() => ((lang = true), navigator.vibrate && navigator.vibrate(15), fn()), 550);
  });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) el.addEventListener(ev, () => clearTimeout(timer));
  el.addEventListener("contextmenu", (ev) => (ev.preventDefault(), clearTimeout(timer), (lang = true), fn()));
  el.addEventListener(
    "click",
    (ev) => {
      if (lang) {
        lang = false;
        ev.stopImmediatePropagation();
        ev.preventDefault();
      }
    },
    true
  );
}

// ---------- Monatskästen (Nachtrag 16.12.) ----------
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const MONATE_KURZ = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
/** Monatsname: lang bei genug Spalten, sonst kurz („Dez. 26“). */
export function monatsName(iso, spaltenAnzahl) {
  const [j, mo] = iso.split("-").map(Number);
  return spaltenAnzahl >= 2 ? `${MONATE[mo - 1]} ${j}` : `${MONATE_KURZ[mo - 1]} ${String(j).slice(2)}`;
}
/** Läufe gleicher Monate über einer Spaltenliste: [{ monat: "2026-12" | null, anzahl, quartalsGrenze, datum }] */
export function monatsLaeufe(spalten) {
  const laeufe = [];
  for (const s of spalten) {
    const monat = s.datum ? s.datum.slice(0, 7) : null;
    const letzter = laeufe[laeufe.length - 1];
    if (letzter && letzter.monat === monat && !s.quartalsGrenze) letzter.anzahl += 1;
    else laeufe.push({ monat, anzahl: 1, quartalsGrenze: !!s.quartalsGrenze, datum: s.datum || null });
  }
  return laeufe;
}
/** Zellen der Monatszeile für eine Gruppe (th mit colspan; Kasten nur bei Datum). */
export function monatsZellen(spalten, gi = 0, { tag = "th" } = {}) {
  return monatsLaeufe(spalten).map((x, i) =>
    h(
      tag,
      { colspan: String(x.anzahl), class: "jr-monat" + (gi && !i ? " jr-trenn" : "") + (x.quartalsGrenze ? " jr-qgrenze" : ""), scope: x.monat ? "colgroup" : null },
      x.monat ? h("span", { class: "monats-kasten", title: monatsName(x.datum, 3) }, monatsName(x.datum, x.anzahl)) : null
    )
  );
}
