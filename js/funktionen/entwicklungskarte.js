// Bereiche „So hast du dich entwickelt“, „Unser Ziel aus dem letzten Quartal“ und „Dein Ziel fürs nächste Quartal“
// in der Karte „Rückmeldung“ (Nachtrag 13.12., Fassung 2). Rechnung: speicher/entwicklung.js.
// Kurve als eigenes SVG (keine Bibliothek). Auslöser nur in der normalen Ansicht – Gesprächsansicht/PDF nur Sätze.
// In der Gesprächsansicht ist nur die Zielauswahl bedienbar. Keine Namen, Noten oder Sätze in Logs.
import { h, anhaengen, knopfHaupt, textlink } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { protokolliere } from "../kern/geraet.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as en from "../speicher/entwicklung.js";
import * as qu from "./quartale.js";

const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attr = {}, ...kinder) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attr)) if (v !== null && v !== undefined) el.setAttribute(k, String(v));
  for (const k of kinder.flat()) if (k) el.append(k);
  return el;
};
const WORTE = ["sehr gut", "gut", "befriedigend", "ausreichend", "mangelhaft", "ungenügend"];
const STERN = (() => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const w = (Math.PI * i) / 5 - Math.PI / 2;
    const r = i % 2 ? 2.6 : 6.2;
    p.push(`${(r * Math.cos(w)).toFixed(2)},${(r * Math.sin(w)).toFixed(2)}`);
  }
  return `M${p.join("L")}Z`;
})();
const zusatzLinien = { an: false }; // Schalter „Hausaufgaben“ / „EVA/OLZ“ (Standard aus, nur Arbeitsspeicher)

/** Weicher Pfad durch Punkte (Catmull-Rom → Bézier). */
function weicherPfad(pkt) {
  if (!pkt.length) return "";
  if (pkt.length === 1) return `M${pkt[0][0]},${pkt[0][1]}`;
  let d = `M${pkt[0][0].toFixed(1)},${pkt[0][1].toFixed(1)}`;
  for (let i = 0; i < pkt.length - 1; i++) {
    const p0 = pkt[i - 1] || pkt[i];
    const p1 = pkt[i];
    const p2 = pkt[i + 1];
    const p3 = pkt[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
const kurz = (t) => {
  const s = String(t || "").replace(/Vokabeltest/i, "Vok-Test").replace(/Klassenarbeit/i, "KA").replace(/Lernzielkontrolle/i, "LZK");
  return s.length > 14 ? `${s.slice(0, 13)}…` : s;
};

/** Kurve: Mitarbeit (geglättet), Sterne für Arbeiten und Tests, Quartalsgrenze, Wort-Achse. */
export function kurve(z, p, kurs, zeitraum, von, bis, neu) {
  const info = en.zeitraumInfo(z, kurs, zeitraum, von, bis);
  const wo = en.wochen(z, kurs.id, p.id, von, bis);
  const sekII = m.istSekII(kurs);
  const leist = en.leistungen(z, kurs, p.id, bis).filter((x) => x.datum >= von && x.alsNote !== null);
  if (wo.mitarbeit.length < 4)
    return h("div", { class: "ew-kurve-leer" }, h("p", { class: "klein leise" }, "Für eine Kurve gibt es noch zu wenige Bewertungen."), leist.length ? sterneListe(leist) : null);
  const B = 640;
  const H = 230;
  const L = 92;
  const R = 14;
  const O = 14;
  const U = 46;
  const t0 = m.ausIso(von).getTime();
  const t1 = m.ausIso(bis).getTime();
  const x = (iso) => L + ((m.ausIso(iso).getTime() - t0) / Math.max(1, t1 - t0)) * (B - L - R);
  const y = (note) => O + ((Math.min(6, Math.max(1, note)) - 1) / 5) * (H - O - U);
  const yQuote = (q) => y(1 + (1 - q) * 5);
  const mitte = (iso) => {
    const d = m.ausIso(iso);
    d.setDate(d.getDate() + 3);
    return m.isoDatum(d);
  };
  const svg = svgEl("svg", { viewBox: `0 0 ${B} ${H}`, class: `ew-kurve kf-${kurs.farbe}`, role: "img", "aria-label": "Kurve der Mitarbeit mit Arbeiten und Tests" });
  // Bullet-Journal-Punkte
  const muster = svgEl("pattern", { id: `ew-punkte-${p.id.slice(0, 8)}`, width: 14, height: 14, patternUnits: "userSpaceOnUse" }, svgEl("circle", { cx: 7, cy: 7, r: 0.9, class: "ew-punkt" }));
  svg.append(svgEl("defs", {}, muster), svgEl("rect", { x: L, y: O, width: B - L - R, height: H - O - U, fill: `url(#${muster.id})` }));
  // Achse mit Worten
  WORTE.forEach((w, i) => {
    svg.append(svgEl("line", { x1: L, x2: B - R, y1: y(i + 1), y2: y(i + 1), class: "ew-raster" }));
    const t = svgEl("text", { x: L - 8, y: y(i + 1) + 4, class: "ew-achse", "text-anchor": "end" });
    t.textContent = w;
    svg.append(t);
  });
  // Quartalsgrenze (Halbjahr)
  if (info.quartale) {
    const gx = x(info.haelften[1][0]);
    svg.append(svgEl("line", { x1: gx, x2: gx, y1: O - 4, y2: H - U + 6, class: "ew-grenze" }));
    for (const [i, q] of info.quartale.entries()) {
      const t = svgEl("text", { x: i ? (gx + B - R) / 2 : (L + gx) / 2, y: H - 8, class: "ew-quartal", "text-anchor": "middle" });
      t.textContent = q.toUpperCase();
      svg.append(t);
    }
  }
  // Zusatzlinien
  if (zusatzLinien.an) {
    for (const [liste, klasse] of [[wo.hausaufgaben, "ew-ha"], [wo.eva, "ew-eva"]])
      if (liste.length >= 2) svg.append(svgEl("path", { d: weicherPfad(liste.map((w) => [x(mitte(w.woche)), yQuote(w.quote)])), class: `ew-zusatz ${klasse}` }));
  }
  // Mitarbeit
  svg.append(svgEl("path", { d: weicherPfad(wo.geglaettet.map((w) => [x(mitte(w.woche)), y(w.wert)])), class: "ew-linie" }));
  // Sterne (Arbeiten gefüllt, Tests/Leistungen Umriss); nahe Beschriftungen abwechselnd über/unter den Stern
  const gesetzt = [];
  for (const s of [...leist].sort((a, c) => (a.datum < c.datum ? -1 : 1))) {
    const sx = x(s.datum);
    const sy = y(s.alsNote);
    // Beschriftung unter dem Stern; überlappt sie eine gesetzte, darüber; sonst weiter nach unten
    const frei = (ly) => !gesetzt.some((q) => Math.abs(q.x - sx) < 80 && Math.abs(q.ly - ly) < 12);
    const kandidaten = [sy + 16, sy - 10, sy + 28, sy - 22, sy + 40];
    const ly = kandidaten.find(frei) ?? sy + 16;
    gesetzt.push({ x: sx, ly });
    const g = svgEl("g", { transform: `translate(${sx.toFixed(1)},${sy.toFixed(1)})` }, svgEl("path", { d: STERN, class: s.art === "arbeit" ? "ew-stern ew-stern-voll" : "ew-stern" }));
    const t = svgEl("text", { y: (ly - sy).toFixed(1), class: "ew-stern-text", "text-anchor": "middle" });
    t.textContent = `${kurz(s.titel)} · ${s.note}`;
    g.append(t);
    svg.append(g);
  }
  const unter = [];
  if (info.quartale) {
    for (const q of info.quartale) {
      const e = n.berechneKurs(z, kurs.id, q);
      const r = e.personen.get(p.id);
      unter.push(h("span", { class: "ew-qnote" }, `${q.toUpperCase()}: ${qu.quartalText(e, p.id)}`, r && r.gesperrt ? symbol("schloss") : null));
    }
  }
  return h(
    "div",
    { class: "ew-kurve-rahmen" },
    svg,
    h(
      "div",
      { class: "ew-legende" },
      h("span", { class: "ew-leg ew-leg-linie" }, "Mitarbeit"),
      h("span", { class: "ew-leg ew-leg-voll" }, sekII ? "Klausur" : "Klassenarbeit"),
      h("span", { class: "ew-leg ew-leg-umriss" }, "Test / Leistung"),
      ...unter,
      h(
        "button",
        { type: "button", class: "chip chip-klein ew-schalter", "aria-pressed": String(zusatzLinien.an), onclick: () => ((zusatzLinien.an = !zusatzLinien.an), neu()) },
        "Hausaufgaben · EVA/OLZ"
      )
    )
  );
}
const sterneListe = (leist) => h("p", { class: "klein" }, leist.map((s) => `${s.titel}: ${s.note}`).join(" · "));

// =====================================================================
/**
 * Bereiche 2–4 der Rückmeldekarte. Gibt { knoten, tipps } zurück (tipps: zu gewählten ↘-Sätzen).
 */
export function entwicklungsBereiche(p, kurs, zeitraum, von, bis, { gespraech = false, lesen = false, neu, rmEinst, tpuTipp }) {
  const z = tresor.daten();
  const opt = { person: p.id, kurs, zeitraum, von, bis };
  const a = en.anzeige(z, opt);
  const tipps = en.tippsZu(z, a.saetze.filter((x) => x.an), rmEinst, tpuTipp);
  const bearbeiten = !gespraech && !lesen;

  async function speichern(saetze) {
    try {
      await tresor.aendern((d) => void en.auswahlSetzen(d, p.id, kurs.id, zeitraum, saetze));
    } catch (f) {
      protokolliere("Entwicklung speichern", f);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    neu();
  }
  async function aendernDaten(fn, text = "") {
    try {
      await tresor.aendern(fn);
      if (text) meldung(text);
    } catch (f) {
      protokolliere("Ziel speichern", f);
      meldung(f && f.message === "ZWEI_ZIELE" ? "Es sind schon zwei Ziele vereinbart." : "Das hat nicht geklappt.", { fehler: true });
    }
    neu();
  }

  // ---------- 2. So hast du dich entwickelt ----------
  const gruppen = [...en.GRUPPEN, ["abschluss", ""]].map(([g, titel]) => {
    const liste = a.saetze.filter((x) => (x.gruppe || "stabil") === g && (bearbeiten || x.an));
    if (!liste.length) return null;
    return h(
      "div",
      { class: `ew-gruppe ew-${g}` },
      titel ? h("div", { class: "ew-gruppe-titel" }, titel) : null,
      h(
        "ul",
        { class: "rm-liste" },
        liste.map((x) =>
          h(
            "li",
            { class: "rm-satz" + (x.an ? "" : " aus") },
            bearbeiten
              ? h("label", { class: "rm-zeile" }, h("input", { type: "checkbox", checked: x.an, "aria-label": "Satz verwenden", onchange: (ev) => ((x.an = ev.target.checked), speichern(a.saetze)) }), h("span", { class: "rm-text" }, x.text))
              : h("span", {}, x.text),
            bearbeiten
              ? h(
                  "div",
                  { class: "rm-unter" },
                  x.ausloeser ? h("span", { class: "rm-ausloeser" }, x.eigen ? "eigener Satz" : `Auslöser: ${x.ausloeser}`) : null,
                  h("button", { type: "button", class: "textlink textlink-leise", onclick: () => satzPopup(x) }, "ändern")
                )
              : null
          )
        )
      )
    );
  });
  function satzPopup(x) {
    const popup = oeffnePopup({ kicker: "So hast du dich entwickelt", titel: x ? "Satz ändern" : "Eigener Satz", breit: true });
    const feld = h("textarea", { rows: "3", maxlength: "300", "aria-label": "Satz", "data-kein-entwurf": "" });
    feld.value = x ? x.text : "";
    let gruppe = x ? x.gruppe || "stabil" : "auf";
    const gruppenWahl = h(
      "div",
      { class: "chips chips-klein", role: "group", "aria-label": "Gruppe" },
      en.GRUPPEN.map(([g, t]) => {
        const knopf = h("button", { type: "button", class: "chip", "aria-pressed": String(g === gruppe), onclick: () => ((gruppe = g), [...gruppenWahl.children].forEach((k) => k.setAttribute("aria-pressed", String(k === knopf)))) }, t);
        return knopf;
      })
    );
    // Tauschen: andere Sätze aus dem Vorschlag (auch die nicht gezeigten)
    const andere = a.v.alle.filter((y) => !a.saetze.some((s) => s.schluessel === y.schluessel));
    anhaengen(
      popup.koerper,
      feld,
      gruppenWahl,
      andere.length
        ? h(
            "details",
            { class: "rm-katalog" },
            h("summary", {}, "Gegen einen anderen passenden Satz tauschen"),
            h("ul", { class: "rm-katalog-liste" }, andere.map((y) => h("li", {}, h("button", { type: "button", class: "rm-katalog-satz", onclick: () => uebernehmen(y.text, y.schluessel, y.gruppe) }, y.text, h("small", { class: "leise" }, ` · ${y.ausloeser}`)))))
          )
        : null
    );
    const uebernehmen = (text, schluessel = null, g = gruppe) => {
      popup.schliessen();
      if (x) Object.assign(x, { text, gruppe: g, an: true, geaendert: !schluessel, ...(schluessel ? { schluessel } : {}) });
      else a.saetze.push({ schluessel: schluessel || `eigen|${Date.now()}`, text, gruppe: g, an: true, eigen: !schluessel || undefined });
      speichern(a.saetze);
    };
    anhaengen(
      popup.fuss,
      knopfHaupt("Übernehmen", () => feld.value.trim() && uebernehmen(feld.value.trim()), { symbolName: "haken" }),
      x ? textlink("Entfernen", () => (popup.schliessen(), speichern(a.saetze.filter((y) => y !== x))), { pfeil: false, klasse: "textlink-warnung" }) : null,
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }
  const entwicklung = h(
    "section",
    { class: "ew-bereich ew-entwicklung" },
    h("div", { class: "rm-kopf" }, h("span", { class: "kicker" }, "So hast du dich entwickelt")),
    kurve(z, p, kurs, zeitraum, von, bis, neu),
    a.saetze.some((x) => x.an) || bearbeiten ? gruppen : null,
    !a.saetze.length ? h("p", { class: "klein leise" }, "Für diesen Zeitraum gibt es noch zu wenige Daten für eine Entwicklung.") : null,
    bearbeiten
      ? h(
          "div",
          { class: "aktionen" },
          textlink("+ eigener Satz", () => satzPopup(null), { pfeil: false, klasse: "textlink-leise" }),
          a.gespeichert ? textlink("Vorschläge neu laden", async () => (await tresor.aendern((d) => void en.auswahlLoeschen(d, p.id, kurs.id, zeitraum)), neu()), { pfeil: false, klasse: "textlink-leise" }) : null
        )
      : null
  );

  // ---------- 3. Unser Ziel aus dem letzten Quartal ----------
  const rueck = en.zieleFuer(z, p.id, kurs.id, zeitraum);
  const STATUS = [["erreicht", "erreicht"], ["teilweise", "teilweise erreicht"], ["nicht", "noch nicht erreicht"]];
  const rueckblick = rueck.length
    ? h(
        "section",
        { class: "ew-bereich ew-rueckblick" },
        h("div", { class: "rm-kopf" }, symbol("haken"), h("span", { class: "kicker" }, "Unser Ziel aus dem letzten Quartal")),
        rueck.map((ziel) => {
          const vorschlag = en.zielPruefen(z, ziel);
          const st = ziel.auswertung ? ziel.auswertung.status : vorschlag;
          return h(
            "div",
            { class: "ew-ziel-rueck" },
            h("p", { class: "ew-ziel-text" }, `„${ziel.text}“`),
            bearbeiten
              ? [
                  h("p", { class: "klein leise" }, ziel.auswertung ? "Von dir bestätigt." : vorschlag ? `Vorschlag aus dem Prüfmerkmal: ${STATUS.find(([k]) => k === vorschlag)[1]}` : "Prüfung von Hand – bitte wählen."),
                  h(
                    "div",
                    { class: "chips chips-klein", role: "group", "aria-label": "Ziel erreicht?" },
                    STATUS.map(([k, t]) => h("button", { type: "button", class: "chip", "aria-pressed": String(st === k), onclick: () => aendernDaten((d) => void en.zielBewerten(d, ziel.id, k, jetzt())) }, t))
                  ),
                ]
              : h("p", { class: "ew-ziel-status" }, st ? STATUS.find(([k]) => k === st)[1] : "–")
          );
        })
      )
    : null;

  // ---------- 4. Dein Ziel fürs nächste Quartal ----------
  const naechster = en.NAECHSTER[zeitraum];
  let zielBereich = null;
  if (naechster && !lesen) {
    const vereinbart = en.zieleAus(z, p.id, kurs.id, zeitraum);
    const vorschlaege = en.zielVorschlaege(z, opt, a.v);
    const gewaehlt = zielWahl.get(`${p.id}|${kurs.id}|${zeitraum}`) || [];
    const setzeWahl = (l) => (zielWahl.set(`${p.id}|${kurs.id}|${zeitraum}`, l), neu());
    const istGewaehlt = (v) => gewaehlt.some((g) => g.katalog === v.katalog && g.katalog);
    const frei = 2 - vereinbart.length;
    zielBereich = h(
      "section",
      { class: "ew-bereich ew-ziel" },
      h("div", { class: "rm-kopf" }, h("span", { class: "ew-fahne", "aria-hidden": "true" }, "⚑"), h("span", { class: "kicker" }, "Dein Ziel fürs nächste Quartal"), h("span", { class: "klein leise" }, ` (${naechster.toUpperCase()})`)),
      vereinbart.length
        ? h(
            "ul",
            { class: "ew-vereinbart" },
            vereinbart.map((ziel) =>
              h(
                "li",
                {},
                symbol("haken"),
                h("span", {}, ziel.text),
                h("small", { class: "leise" }, ` · vereinbart am ${m.datumDeutsch(ziel.vereinbart.slice(0, 10))}`),
                !gespraech ? textlink("Entfernen", () => aendernDaten((d) => void en.zielEntfernen(d, ziel.id), "Ziel entfernt"), { pfeil: false, klasse: "textlink-leise" }) : null
              )
            )
          )
        : null,
      frei > 0
        ? [
            h("p", { class: "klein leise" }, vereinbart.length ? "Ihr könnt noch ein zweites Ziel wählen." : "Wählt gemeinsam ein Ziel aus (höchstens zwei)."),
            h(
              "ul",
              { class: "ew-vorschlaege" },
              [...vorschlaege, ...gewaehlt.filter((g) => !vorschlaege.some((v) => v.katalog && v.katalog === g.katalog))].map((v) => {
                const an = istGewaehlt(v) || gewaehlt.includes(v);
                const eigen = gewaehlt.find((g) => g.katalog === v.katalog && g.katalog) || v;
                return h(
                  "li",
                  {},
                  h(
                    "button",
                    {
                      type: "button",
                      class: "ew-vorschlag" + (an ? " an" : ""),
                      "aria-pressed": String(an),
                      onclick: () => {
                        if (an) return setzeWahl(gewaehlt.filter((g) => g !== eigen && g !== v));
                        if (gewaehlt.length >= frei) return meldung(frei === 1 ? "Es ist nur noch ein Ziel möglich." : "Höchstens zwei Ziele.");
                        setzeWahl([...gewaehlt, { ...v }]);
                      },
                    },
                    h("span", { class: "ew-kreis", "aria-hidden": "true" }, an ? symbol("haken") : null),
                    h("span", { class: "ew-vorschlag-text" }, eigen.text),
                    !gespraech && v.hinweis ? h("small", { class: "ew-pruef" }, `Prüfmerkmal: ${v.hinweis}`) : null
                  ),
                  an ? textlink("Wortlaut anpassen", () => wortlautPopup(eigen), { pfeil: false, klasse: "textlink-leise ew-anpassen" }) : null
                );
              })
            ),
            h(
              "div",
              { class: "aktionen" },
              textlink("+ eigenes Ziel", () => wortlautPopup(null), { pfeil: false, klasse: "textlink-leise" }),
              knopfHaupt(gewaehlt.length > 1 ? "Ziele vereinbaren" : "Ziel vereinbaren", () => {
                if (!gewaehlt.length) return meldung("Bitte zuerst ein Ziel antippen.");
                zielWahl.delete(`${p.id}|${kurs.id}|${zeitraum}`);
                aendernDaten((d) => {
                  for (const g of gewaehlt) en.zielVereinbaren(d, { person: p.id, kurs, zeitraum, text: g.text, katalog: g.katalog || null }, jetzt());
                }, gewaehlt.length > 1 ? `Ziele für ${naechster.toUpperCase()} vereinbart` : `Ziel für ${naechster.toUpperCase()} vereinbart`);
              }, { symbolName: "haken" })
            ),
          ]
        : null
    );
    function wortlautPopup(g) {
      const popup = oeffnePopup({ kicker: "Ziel", titel: g ? "Wortlaut anpassen" : "Eigenes Ziel" });
      const feld = h("textarea", { rows: "2", maxlength: "160", placeholder: "Ich …", "aria-label": "Ziel", "data-kein-entwurf": "" });
      feld.value = g ? g.text : "";
      anhaengen(popup.koerper, feld, !g ? h("p", { class: "klein leise" }, "Eigenes Ziel: ohne automatisches Prüfmerkmal – du prüfst es beim nächsten Gespräch von Hand.") : null);
      anhaengen(
        popup.fuss,
        knopfHaupt("Übernehmen", () => {
          const t = feld.value.trim();
          if (!t) return;
          popup.schliessen();
          if (g) {
            g.text = t;
            setzeWahl([...gewaehlt.filter((x) => x !== g), g]);
          } else {
            if (gewaehlt.length >= frei) return meldung("Höchstens zwei Ziele.");
            setzeWahl([...gewaehlt, { katalog: null, text: t, eigen: true }]);
          }
        })
      );
      feld.focus({ preventScroll: true });
    }
  }
  return { knoten: [entwicklung, rueckblick, zielBereich], tipps };
}
// Gewählte, noch nicht vereinbarte Ziele (nur Arbeitsspeicher, je Person|Kurs|Zeitraum)
const zielWahl = new Map();
tresor.beiSperre(() => zielWahl.clear());

/** Zeile „Unser Ziel: …“ für den laufenden Zeitraum (oben auf der Schülerseite). */
export function unserZielZeile(z, p, kurs, sj) {
  const q = n.zeitraumAm(sj, m.isoDatum(jetzt()));
  const ziele = en.aktuelleZiele(z, p.id, kurs.id, q);
  if (!ziele.length) return null;
  return h("p", { class: "ew-unser-ziel" }, h("span", { class: "ew-fahne", "aria-hidden": "true" }, "⚑"), h("strong", {}, ziele.length > 1 ? "Unsere Ziele: " : "Unser Ziel: "), ziele.map((x) => x.text).join(" · "));
}

/** Vereinbarte Ziele als Text (Feedbackbogen-PDF, „Vereinbarung“): im Zeitraum [von, bis] vereinbart (ohne Grenzen: alle). */
export function vereinbarungText(z, pid, kursIds, von = null, bis = null) {
  const ziele = (z.ziele || []).filter((x) => x.person === pid && kursIds.includes(x.kurs) && (!von || x.vereinbart.slice(0, 10) >= von) && (!bis || x.vereinbart.slice(0, 10) <= bis));
  return ziele.map((x) => `Unser Ziel für ${x.fuer.toUpperCase()}: ${x.text}`).join("\n");
}
