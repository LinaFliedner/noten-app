// ===================================================================
// Die EINE Sitzplan-Darstellung: Raster mit Tafel, Tischen, Plätzen und Namen.
// Genutzt vom Sitzplan-Editor, der Kursseite, der Übersicht, dem Raumeditor
// und später der Schnellbewertung.
//
//   sitzplanAnsicht(ergebnis, {
//     blickrichtung: "vorne" | "hinten",
//     modus:         "anzeige" | "editor" | "raum" | "mini",
//     beiPlatzTipp:  (platz, element) => …   Plätze werden antippbar (z. B. Schnellbewertung)
//     platzZusatz:   (platz) => Node         Zusatzinhalt je Platz (z. B. Bewertungssymbole)
//     platzKlasse:   (platz) => "…"          zusätzliche CSS-Klasse je Platz (z. B. „fehlt“)
//     hervorheben:   Platz-id
//     zuschnitt:     true → nur die belegte Fläche zeigen (leere Randreihen weg, Lücken schmal) – reine Anzeige
//     maxZelle:      größte Kästchenhöhe in Pixeln (Schnellbewertung: größer, damit Name und Smiley gut lesbar sind)
//     passend:       true → Raster passt ohne Scrollen in die freie Fläche; "locker" → passt nach dem Scrollen auf den Bildschirm
//   })
//
// ergebnis kommt immer aus sitzplanFuer() (bzw. für den Raumeditor aus raumAlsErgebnis()).
// Die Darstellung verändert nie Daten.
// ===================================================================
import { h } from "../kern/dom.js";
import * as tresor from "../speicher/tresor.js";
import { anliegend, zellen } from "../speicher/raeume.js";

// ---------- Blickrichtung ----------
// Voreinstellung aus den Einstellungen; ein Umschalten in Editor oder Kursseite gilt für diese Sitzung
// in allen Sitzplanansichten und speichert nichts.
let sitzungsRichtung = null;
export function blickrichtung() {
  return sitzungsRichtung || (tresor.istEntsperrt() && tresor.daten().einstellungen.blickrichtung) || "vorne";
}
export function setzeBlickrichtung(richtung) {
  sitzungsRichtung = richtung;
}
export function setzeSitzungsRichtungZurueck() {
  sitzungsRichtung = null;
}

/** Umschalter für die Blickrichtung (gilt für alle Sitzplanansichten, speichert nichts). */
export function blickUmschalter(danach) {
  const aktuell = blickrichtung();
  return h(
    "div",
    { class: "chips chips-klein", role: "group", "aria-label": "Blickrichtung" },
    [
      ["vorne", "Von vorne (Tafel unten)"],
      ["hinten", "Von hinten (Tafel oben)"],
    ].map(([w, text]) =>
      h("button", { type: "button", class: "chip", "aria-pressed": String(w === aktuell), onclick: () => (setzeBlickrichtung(w), danach()) }, text)
    )
  );
}

/** Ein Raum ohne Personen als Ergebnis (für Raumeditor und Raumvorschau). */
export function raumAlsErgebnis(raum) {
  const plaetze = [];
  for (const t of raum.tische) zellen(t).forEach((c, n) => plaetze.push({ id: t.plaetze[n], x: c.x, y: c.y, tisch: t.id, person: null }));
  return { status: "raum", raum, raster: { breite: raum.breite, tiefe: raum.tiefe }, pult: raum.pult, tische: raum.tische, plaetze, ohnePlatz: [], frei: [] };
}

const SEITEN_GEDREHT = { oben: "unten", unten: "oben", links: "rechts", rechts: "links" };

/**
 * Spalten und Reihen, die gezeigt werden. Mit „zuschnitt“ (Schnellbewertung) fallen leere Randreihen
 * und -spalten weg, leere Reihen/Spalten zwischen Tischen werden schmal (Abstände bleiben erkennbar).
 * Reine Anzeige – die Daten des Raums und des Sitzplans bleiben unverändert.
 */
const SCHMAL = 0.3;
function spuren(ergebnis, zuschnitt) {
  const { breite, tiefe } = ergebnis.raster;
  const alle = (n) => Array.from({ length: n }, (_, i) => ({ wert: i, schmal: false }));
  if (!zuschnitt) return { xs: alle(breite), ys: alle(tiefe) };
  // Nur Plätze machen eine Reihe/Spalte „voll“. Das Pult bleibt sichtbar, darf aber in schmalen Spuren liegen.
  const bx = new Set();
  const by = new Set();
  for (const t of ergebnis.tische) for (const c of zellen(t)) bx.add(c.x), by.add(c.y);
  if (!bx.size) return { xs: alle(breite), ys: alle(tiefe) };
  const rx = [...bx];
  const ry = [...by];
  if (ergebnis.pult) for (const c of zellen({ ...ergebnis.pult, typ: "pult" })) rx.push(c.x), ry.push(c.y);
  const bereich = (set, rand) => {
    const min = Math.min(...rand);
    const max = Math.max(...rand);
    return Array.from({ length: max - min + 1 }, (_, i) => ({ wert: min + i, schmal: !set.has(min + i) }));
  };
  return { xs: bereich(bx, rx), ys: bereich(by, ry) };
}

export function sitzplanAnsicht(ergebnis, { blickrichtung: richtung = blickrichtung(), modus = "anzeige", beiPlatzTipp = null, beiPlatzLangDruck = null, platzZusatz = null, platzKlasse = null, hervorheben = null, passend = false, reserve = 24, ausgewaehlt = null, kursFarbe = null, zuschnitt = false, maxZelle = 80, startZelle = null } = {}) {
  const vorne = richtung === "vorne";
  // Von vorne wird alles um 180° gedreht (Reihenfolge der Spalten und Reihen umgekehrt), Schrift bleibt lesbar.
  const { xs, ys } = spuren(ergebnis, zuschnitt);
  const spaltenFolge = vorne ? [...xs].reverse() : xs;
  const reihenFolge = vorne ? [...ys].reverse() : ys;
  const spaltenIndex = new Map(spaltenFolge.map((s, i) => [s.wert, i + 1]));
  const reihenIndex = new Map(reihenFolge.map((s, i) => [s.wert, i + (vorne ? 1 : 2)]));
  const spalte = (x) => spaltenIndex.get(x);
  const zeile = (y) => reihenIndex.get(y);
  const spur = (s, groesse) => (s.schmal ? `calc(${groesse} * ${SCHMAL})` : groesse);
  const reihenSpuren = reihenFolge.map((s) => spur(s, "var(--zelle)")).join(" ");

  const flaeche = h("div", {
    class: "sp-flaeche",
    style:
      `grid-template-columns:${spaltenFolge.map((s) => spur(s, "var(--zelle-b)")).join(" ")};` +
      (vorne ? `grid-template-rows:${reihenSpuren} var(--tafel-hoehe)` : `grid-template-rows:var(--tafel-hoehe) ${reihenSpuren}`),
    role: "grid",
    "aria-label": vorne ? "Sitzplan, Blick von vorne (Tafel unten)" : "Sitzplan, Blick von hinten (Tafel oben)",
  });
  flaeche.append(h("div", { class: "sp-tafel", style: `grid-row:${vorne ? reihenFolge.length + 1 : 1};grid-column:1 / -1` }, h("span", {}, "Tafel")));
  const anzahl = (liste) => liste.reduce((n, s) => n + (s.schmal ? SCHMAL : 1), 0);
  const groesse = { breite: anzahl(xs), tiefe: anzahl(ys) };

  const bereich = (teil) => {
    const c = zellen(teil);
    const xs = c.map((p) => spalte(p.x));
    const ys = c.map((p) => zeile(p.y));
    return `grid-column:${Math.min(...xs)} / ${Math.max(...xs) + 1};grid-row:${Math.min(...ys)} / ${Math.max(...ys) + 1}`;
  };

  if (ergebnis.pult) {
    const pc = zellen({ ...ergebnis.pult, typ: "pult" });
    flaeche.append(h("div", { class: "sp-pult", "data-teil": "pult", style: bereich({ ...ergebnis.pult, typ: "pult" }) }, holzTisch(pc, { pult: true }), h("span", {}, "Pult")));
  }

  const raumFuerSeiten = { tische: ergebnis.tische };
  for (const t of ergebnis.tische) {
    const seiten = anliegend(raumFuerSeiten, t);
    const klassen = Object.entries(seiten)
      .filter(([, an]) => an)
      .map(([s]) => " an-" + (vorne ? SEITEN_GEDREHT[s] : s))
      .join("");
    flaeche.append(
      h("div", {
        class: "sp-tisch" + klassen + (ausgewaehlt && ausgewaehlt.has(t.id) ? " ausgewaehlt" : ""),
        "data-teil": t.id,
        style: bereich(t),
      }, modus === "mini" || modus === "bewertung" ? null : holzTisch(zellen(t), { form: t.form, vorne }))
    );
  }

  // Für schlichte Kästen (Schnellbewertung): Plätze nach dem ersten eines Tisches bekommen eine feine Trennlinie
  const tischVon = new Map(ergebnis.tische.map((t) => [t.id, t]));
  const trennKlasse = (p) => {
    const t = tischVon.get(p.tisch);
    if (!t || t.plaetze.indexOf(p.id) < 1) return "";
    return t.richtung === "v" ? (vorne ? " trenn-unten" : " trenn-oben") : vorne ? " trenn-rechts" : " trenn-links";
  };
  for (const p of ergebnis.plaetze) {
    const tippbar = !!beiPlatzTipp;
    const inhalt = [];
    if (p.person && modus !== "mini") {
      inhalt.push(h("span", { class: "sp-name" }, p.person.anzeige));
      if (p.person.hinweis) inhalt.push(h("span", { class: "hinweis-punkt sp-punkt", "aria-label": "Hinweis vorhanden" }));
    }
    if (platzZusatz) {
      const zusatz = platzZusatz(p);
      if (zusatz) inhalt.push(zusatz);
    }
    const el = h(
      tippbar ? "button" : "div",
      {
        type: tippbar ? "button" : null,
        class: "sp-platz" + (p.person ? " besetzt" : " frei") + trennKlasse(p) + (p.id === hervorheben ? " hervorgehoben" : "") + (platzKlasse ? " " + (platzKlasse(p) || "") : ""),
        "data-platz": p.id,
        "data-person": p.person ? p.person.id : null,
        "data-ablage": modus === "editor" ? "platz" : null,
        "aria-label": p.person ? p.person.anzeige : "freier Platz",
        style: `grid-column:${spalte(p.x)};grid-row:${zeile(p.y)}`,
      },
      inhalt
    );
    if (tippbar) {
      // Langes Drücken (z. B. ganzen Tisch auswählen): danach wird der Klick nicht mehr ausgewertet
      let lang = false;
      if (beiPlatzLangDruck) {
        let timer = null;
        let start = null;
        const stopp = () => (clearTimeout(timer), (timer = null));
        el.addEventListener("pointerdown", (ev) => {
          lang = false;
          start = [ev.clientX, ev.clientY];
          stopp();
          timer = setTimeout(() => {
            lang = true;
            timer = null;
            beiPlatzLangDruck(p, el);
          }, 550);
        });
        el.addEventListener("pointermove", (ev) => start && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 10 && stopp());
        el.addEventListener("pointerup", stopp);
        el.addEventListener("pointercancel", stopp);
        el.addEventListener("pointerleave", stopp);
        el.addEventListener("contextmenu", (ev) => ev.preventDefault());
      }
      el.addEventListener("click", () => {
        if (lang) return void (lang = false);
        beiPlatzTipp(p, el);
      });
    }
    flaeche.append(el);
  }

  // Große Plätze (Nachtrag „Tische größer“): überall außer Mini-Vorschau und kleinen Auswahl-Rastern (maxZelle < 80)
  const gross = modus !== "mini" && maxZelle >= 80;
  const scroller = h("div", { class: "sp-scroll" }, flaeche);
  const wurzel = h("div", { class: `sitzplan sp-${modus}` + (vorne ? " sp-vorne" : "") + (zuschnitt ? " sp-zugeschnitten" : "") + (kursFarbe ? ` kf-${kursFarbe}` : "") + (gross ? " sp-gross" : "") }, scroller);
  if (modus === "mini") {
    wurzel.style.setProperty("--zelle", "12px");
    wurzel.style.setProperty("--zelle-b", "12px");
  }
  else {
    // Zuletzt berechnete Größe sofort übernehmen, damit beim Neuzeichnen nichts springt
    if (startZelle) {
      wurzel.style.setProperty("--zelle", `${startZelle.hoehe}px`);
      wurzel.style.setProperty("--zelle-b", `${startZelle.breite}px`);
    }
    const raumId = ergebnis.raum ? ergebnis.raum.id : null;
    if (gross) anpassenGross(wurzel, scroller, groesse, { passend, reserve, maxZelle, modus, raumId });
    else anpassen(wurzel, groesse, passend, reserve, maxZelle);
  }
  return wurzel;
}

// =====================================================================
// Große Plätze und Zoom (Nachtrag „Sitzplan überall verknüpfen · Tische größer“)
// Der Plan füllt die Breite der Karte. Ein Platz ist mindestens 88 × 52 px (Bewertung: Höhe 76 px für Name und
// Smiley); ist der Raum größer, lässt sich die Fläche verschieben. Zoom mit zwei Fingern oder − / + / Einpassen,
// pro Raum auf diesem Gerät gemerkt (verschlüsselter Gerätewert „sitzZoom“, keine Schülerdaten).
// =====================================================================
const ZOOM = { min: 0.6, max: 2.5, schritt: 1.2 };
let zoomWerte = null; // { <Raum-id>: Faktor }
let zoomLaden = null;
function zoomWerteLaden() {
  if (zoomWerte) return Promise.resolve(zoomWerte);
  if (!zoomLaden)
    zoomLaden = (tresor.istEntsperrt() ? tresor.geraetWertLesen("sitzZoom") : Promise.resolve(null))
      .then((w) => (zoomWerte = w && typeof w === "object" ? w : {}))
      .catch(() => (zoomWerte = {}));
  return zoomLaden;
}
const zoomVon = (raumId) => (zoomWerte && raumId && zoomWerte[raumId]) || 1;
function zoomMerken(raumId, wert) {
  if (!raumId) return;
  zoomWerte = { ...(zoomWerte || {}), [raumId]: wert };
  if (Math.abs(wert - 1) < 0.01) delete zoomWerte[raumId];
  if (tresor.istEntsperrt()) tresor.geraetWertSchreiben("sitzZoom", zoomWerte).catch(() => {});
}

function anpassenGross(wurzel, scroller, { breite, tiefe }, { passend, reserve, maxZelle, modus, raumId }) {
  const bewertung = modus === "bewertung";
  const verhaeltnis = bewertung ? 0.72 : 0.58; // Höhe : Breite eines Platzes (110 × 64)
  const minB = 88;
  const minH = bewertung ? 76 : 52;
  const maxH = Math.max(maxZelle, 130);
  let zoom = zoomVon(raumId);
  let war = false;
  const berechnen = () => {
    if (!wurzel.isConnected) {
      if (war) {
        window.removeEventListener("resize", berechnen);
        beobachter.disconnect();
      }
      return;
    }
    war = true;
    const w = Math.max(200, wurzel.clientWidth - 2);
    let b = Math.min(w / breite, maxH / verhaeltnis, 240);
    let hh = b * verhaeltnis;
    if (passend) {
      const oben = wurzel.getBoundingClientRect().top;
      const strikt = window.innerHeight - Math.max(0, oben) - reserve;
      const frei = passend === "locker" ? Math.max(strikt, window.innerHeight * 0.62) : strikt;
      const passt = frei / (tiefe + 0.55);
      // Höhe darf zum Einpassen schrumpfen, aber nicht unter 64 px (bzw. 76 px beim Bewerten)
      if (hh > passt) hh = Math.max(passt, bewertung ? 76 : 64);
    }
    // Untergrenzen gelten beim normalen Zoom; mit „−“ darf es bewusst kleiner werden (alles auf einen Blick)
    const klein = Math.min(1, zoom);
    hh = Math.max(minH * klein, hh * zoom);
    b = Math.max(minB * klein, b * zoom, hh / 0.9);
    const hoeheK = Math.floor(hh);
    const breiteK = Math.floor(b);
    const altH = parseFloat(wurzel.style.getPropertyValue("--zelle")) || 0;
    const altB = parseFloat(wurzel.style.getPropertyValue("--zelle-b")) || 0;
    if (Math.abs(altH - hoeheK) > 1 || Math.abs(altB - breiteK) > 1) {
      wurzel.style.setProperty("--zelle", `${hoeheK}px`);
      wurzel.style.setProperty("--zelle-b", `${breiteK}px`);
    }
    wurzel.dataset.zelle = String(hoeheK);
    const verschiebbar = scroller.scrollWidth > scroller.clientWidth + 2 || scroller.scrollHeight > scroller.clientHeight + 2;
    wurzel.classList.toggle("sp-verschiebbar", verschiebbar);
    verschiebenHinweis.hidden = !verschiebbar;
    wurzel.dispatchEvent(new CustomEvent("zellgroesse", { detail: { hoehe: hoeheK, breite: breiteK } }));
  };
  const setzeZoom = (neu, merken = true) => {
    zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, neu));
    berechnen();
    if (merken) zoomMerken(raumId, zoom);
  };
  const verschiebenHinweis = h("p", { class: "klein leise sp-verschieben-hinweis", hidden: true }, "Nicht alles passt: zum Verschieben wischen – oder „−“ tippen.");
  wurzel.append(verschiebenHinweis);
  // Knöpfe − / + / Einpassen
  const knopf = (text, label, fn) => h("button", { type: "button", class: "sp-zoom-knopf", "aria-label": label, title: label, onclick: fn }, text);
  wurzel.prepend(
    h("div", { class: "sp-zoom", role: "group", "aria-label": "Zoom" },
      knopf("−", "Kleiner", () => setzeZoom(zoom / ZOOM.schritt)),
      knopf("+", "Größer", () => setzeZoom(zoom * ZOOM.schritt)),
      knopf("Einpassen", "Einpassen", () => setzeZoom(1)))
  );
  // Zwei Finger: zoomen (ein Finger verschiebt wie gewohnt)
  const finger = new Map();
  let pinch = null;
  scroller.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType !== "touch") return;
    finger.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (finger.size === 2) {
      const [a, c] = [...finger.values()];
      pinch = { abstand: Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, zoom };
    }
  });
  scroller.addEventListener("pointermove", (ev) => {
    if (!finger.has(ev.pointerId)) return;
    finger.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pinch && finger.size === 2) {
      const [a, c] = [...finger.values()];
      setzeZoom(pinch.zoom * (Math.hypot(a[0] - c[0], a[1] - c[1]) / pinch.abstand), false);
    }
  });
  const loslassen = (ev) => {
    finger.delete(ev.pointerId);
    if (pinch && finger.size < 2) {
      pinch = null;
      zoomMerken(raumId, zoom);
    }
  };
  scroller.addEventListener("pointerup", loslassen);
  scroller.addEventListener("pointercancel", loslassen);
  const beobachter = new ResizeObserver(berechnen);
  beobachter.observe(wurzel);
  requestAnimationFrame(berechnen);
  window.addEventListener("resize", berechnen, { passive: true });
  wurzel.neuBerechnen = berechnen;
  if (!zoomWerte) zoomWerteLaden().then(() => {
    const z2 = zoomVon(raumId);
    if (z2 !== zoom) (zoom = z2), berechnen();
  });
}

/** Kästchengröße so wählen, dass das Raster in die Breite (und bei „passend“ auch in die Höhe) passt. */
function anpassen(wurzel, { breite, tiefe }, passend, reserve, maxZelle) {
  let war = false;
  const berechnen = () => {
    if (!wurzel.isConnected) {
      if (war) {
        window.removeEventListener("resize", berechnen);
        beobachter.disconnect();
      }
      return;
    }
    war = true;
    // Alle Kästchen sind gleich groß. Damit Namen lesbar bleiben, dürfen sie etwas breiter als hoch sein.
    const w = wurzel.clientWidth;
    let breiteK = w / breite;
    let hoeheK = breiteK;
    if (passend) {
      const oben = wurzel.getBoundingClientRect().top;
      // Liegt der Plan weiter unten auf der Seite, soll er nach dem Scrollen ganz auf den Bildschirm passen.
      // „locker“ (z. B. Kursseite): weiter unten auf der Seite darf der Plan nach dem Scrollen ganz sichtbar sein.
      const strikt = window.innerHeight - Math.max(0, oben) - reserve;
      const frei = passend === "locker" ? Math.max(strikt, window.innerHeight * 0.62) : strikt;
      hoeheK = Math.min(breiteK, frei / (tiefe + 0.55));
    }
    hoeheK = Math.max(26, Math.min(maxZelle, Math.floor(hoeheK)));
    breiteK = Math.max(hoeheK, Math.min(Math.floor(breiteK), Math.floor(hoeheK * 1.7), Math.max(120, maxZelle)));
    // Winzige Unterschiede (Rundung) nicht übernehmen, damit nichts zuckt
    const altH = parseFloat(wurzel.style.getPropertyValue("--zelle")) || 0;
    const altB = parseFloat(wurzel.style.getPropertyValue("--zelle-b")) || 0;
    if (Math.abs(altH - hoeheK) <= 2 && Math.abs(altB - breiteK) <= 3) (hoeheK = altH), (breiteK = altB);
    wurzel.style.setProperty("--zelle", `${hoeheK}px`);
    wurzel.style.setProperty("--zelle-b", `${breiteK}px`);
    wurzel.dataset.zelle = String(hoeheK);
    wurzel.dispatchEvent(new CustomEvent("zellgroesse", { detail: { hoehe: hoeheK, breite: breiteK } }));
  };
  const beobachter = new ResizeObserver(berechnen);
  beobachter.observe(wurzel);
  requestAnimationFrame(berechnen);
  window.addEventListener("resize", berechnen, { passive: true });
  wurzel.neuBerechnen = berechnen;
}

// =====================================================================
// Tische wie echte Tische (Auftrag 16, Teil I): helles Holz mit Maserung, dunklere Kante, grüne Beine,
// Plätze durch feine gestrichelte Linien getrennt. Als SVG – passt sich Größe und Platzzahl an.
// Formen: rechteckig (Standard) · geschwungen (Vorderkante nach innen gebogen) · trapezförmig.
// Farben nur über Klassen aus der Stil-Datei.
// =====================================================================
const NS_SVG = "http://www.w3.org/2000/svg";
export const TISCHFORMEN = [["rechteckig", "Rechteckig"], ["geschwungen", "Leicht geschwungen"], ["trapez", "Trapezförmig"]];
function holzTisch(zellenListe, { form = "rechteckig", pult = false, vorne = false } = {}) {
  const xs = new Set(zellenListe.map((c) => c.x));
  const ys = new Set(zellenListe.map((c) => c.y));
  const quer = xs.size >= ys.size; // Plätze nebeneinander
  const W = xs.size * 100;
  const H = ys.size * 100;
  const r = 16; // Ecken deutlich abgerundet
  const e = 6; // Innenabstand der Platte zur Zelle
  let platte;
  if (form === "geschwungen") {
    // Vorderkante (zur Klasse hin) leicht nach innen gebogen
    const tief = quer ? H * 0.16 : W * 0.16;
    platte = quer
      ? `M${e + r},${e} H${W - e - r} Q${W - e},${e} ${W - e},${e + r} V${H - e - r} Q${W - e},${H - e} ${W - e - r},${H - e} Q${W / 2},${H - e - tief} ${e + r},${H - e} Q${e},${H - e} ${e},${H - e - r} V${e + r} Q${e},${e} ${e + r},${e} Z`
      : `M${e + r},${e} H${W - e - r} Q${W - e},${e} ${W - e},${e + r} Q${W - e - tief},${H / 2} ${W - e},${H - e - r} Q${W - e},${H - e} ${W - e - r},${H - e} H${e + r} Q${e},${H - e} ${e},${H - e - r} V${e + r} Q${e},${e} ${e + r},${e} Z`;
  } else if (form === "trapez") {
    const ein = quer ? W * 0.05 : H * 0.05;
    platte = quer
      ? `M${e + ein + r},${e} H${W - e - ein - r} Q${W - e - ein},${e} ${W - e - ein + 2},${e + r} L${W - e},${H - e - r} Q${W - e},${H - e} ${W - e - r},${H - e} H${e + r} Q${e},${H - e} ${e},${H - e - r} L${e + ein - 2},${e + r} Q${e + ein},${e} ${e + ein + r},${e} Z`
      : `M${e + r},${e + ein} H${W - e - r} Q${W - e},${e} ${W - e},${e + r} V${H - e - r} Q${W - e},${H - e} ${W - e - r},${H - e} H${e + r} Q${e},${H - e - ein} ${e},${H - e - ein - r} V${e + ein + r} Q${e},${e + ein} ${e + r},${e + ein} Z`;
  } else platte = `M${e + r},${e} H${W - e - r} Q${W - e},${e} ${W - e},${e + r} V${H - e - r} Q${W - e},${H - e} ${W - e - r},${H - e} H${e + r} Q${e},${H - e} ${e},${H - e - r} V${e + r} Q${e},${e} ${e + r},${e} Z`;
  // Beine: kleine abgerundete Stummel an den vier Ecken, unten unter der Platte sichtbar
  const bein = (x, y) => `<rect class="tisch-bein" x="${x}" y="${y}" width="12" height="26" rx="6"/>`;
  const beine = bein(e + 6, H - e - 14) + bein(W - e - 18, H - e - 14) + bein(e + 1, e - 6) + bein(W - e - 13, e - 6);
  // Maserung: zwei bis drei feine, leicht wellige Linien
  const masern = [0.3, 0.55, 0.78]
    .map((f) => (quer ? `M${e + 14},${H * f} C${W * 0.3},${H * f - 4} ${W * 0.6},${H * f + 4} ${W - e - 14},${H * f - 1}` : `M${W * f},${e + 14} C${W * f - 4},${H * 0.3} ${W * f + 4},${H * 0.6} ${W * f - 1},${H - e - 14}`))
    .map((d) => `<path class="tisch-maserung" d="${d}"/>`)
    .join("");
  // Trennlinien zwischen den Plätzen
  const n = quer ? xs.size : ys.size;
  let trenner = "";
  for (let i = 1; i < n; i++) trenner += quer ? `<path class="tisch-trenner" d="M${i * 100},${e + 12} V${H - e - 12}"/>` : `<path class="tisch-trenner" d="M${e + 12},${i * 100} H${W - e - 12}"/>`;
  const svg = document.createElementNS(NS_SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("class", "holz-tisch" + (pult ? " holz-pult" : "") + (vorne ? " holz-vorne" : ""));
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = beine + `<path class="tisch-platte" d="${platte}"/>` + masern + trenner;
  return svg;
}
