// Sitzplan als Bild exportieren (Nachtrag 09.12.).
// Das Bild wird NICHT vom Bildschirm abfotografiert, sondern vollständig lokal neu gezeichnet – direkt aus dem
// Sitzplan-Ergebnis (sitzplanFuer). Dadurch ist immer der ganze Plan drauf (unabhängig von Zoom/Scrollen) und es
// können keine Smileys, Noten, Merkmal-Chips oder Hinweis-Punkte hineingeraten.
// Inhalt: Kopf (Kurs, Raum, gültig ab, „Grade Garden“), Tafel, Pult, Tische, Namen. Weißer Hintergrund.
// PDF: eine Seite DIN A4 quer, ohne Bibliothek (Bild als JPEG eingebettet). Keine Namen in Logs.
import { h, ersetze, anhaengen, knopfHaupt, chipAuswahl, hakenZeile } from "../kern/dom.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { zellen } from "../speicher/raeume.js";
import { ausgeben } from "./wochensicherung.js";

export const OPTIONEN = {
  ansicht: [["lehrkraft", "Lehrkraft (Tafel oben)"], ["klasse", "Klasse (Tafel unten)"]],
  namen: [["vorname", "Vorname"], ["voll", "Vorname Nachname"], ["nachname", "Nachname, Vorname"]],
  tische: [["holz", "Holzoptik"], ["kasten", "Schlichte Kästen"]],
  format: [["png", "Bild (PNG)"], ["pdf", "PDF (DIN A4 quer)"]],
};
export const STANDARD = { ansicht: "lehrkraft", namen: "voll", tische: "holz", format: "png" };

/** Name im gewählten Format. */
export function nameIm(format, p) {
  const v = ((p && p.vorname) || "").trim();
  const n = ((p && p.nachname) || "").trim();
  if (format === "vorname") return v || n;
  if (format === "nachname") return [n, v].filter(Boolean).join(", ");
  return [v, n].filter(Boolean).join(" ");
}

/** Dateiname ohne Personennamen: sitzplan_<kurs>_<raum>_JJJJ-MM-TT.<endung> */
export function dateiName(kursName, raumName, iso, endung) {
  const sauber = (t) =>
    String(t || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ß/g, "ss")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "x";
  return `sitzplan_${sauber(kursName)}_${sauber(raumName)}_${iso}.${endung}`;
}

/**
 * Geometrie: belegte Fläche (Tische + Pult), Lehrkraft-Ansicht = Tafel oben (wie im Raum gespeichert),
 * Klassen-Ansicht = um 180° gedreht (Tafel unten). Gibt Zellen-Rechtecke in Rasterkoordinaten zurück.
 */
export function geometrie(ergebnis, ansicht) {
  const teile = [...ergebnis.tische.map((t) => zellen(t)), ...(ergebnis.pult ? [zellen({ ...ergebnis.pult, typ: "pult" })] : [])].flat();
  const xs = teile.map((c) => c.x);
  const ys = teile.map((c) => c.y);
  const minX = xs.length ? Math.min(...xs) : 0;
  const maxX = xs.length ? Math.max(...xs) : 0;
  const minY = ys.length ? Math.min(...ys) : 0;
  const maxY = ys.length ? Math.max(...ys) : 0;
  const gedreht = ansicht === "klasse";
  const pos = (c) => (gedreht ? { x: maxX - c.x, y: maxY - c.y } : { x: c.x - minX, y: c.y - minY });
  const rechteck = (cs) => {
    const p = cs.map(pos);
    const x = Math.min(...p.map((q) => q.x));
    const y = Math.min(...p.map((q) => q.y));
    return { x, y, b: Math.max(...p.map((q) => q.x)) - x + 1, t: Math.max(...p.map((q) => q.y)) - y + 1 };
  };
  // Leere Spalten/Reihen zwischen den Tischen werden schmal (wie „zuschnitt“ in der App) – Abstände bleiben erkennbar
  const volleX = new Set(teile.map((c) => pos(c).x));
  const volleY = new Set(teile.map((c) => pos(c).y));
  return {
    spaltenVoll: Array.from({ length: maxX - minX + 1 }, (_, i) => volleX.has(i)),
    reihenVoll: Array.from({ length: maxY - minY + 1 }, (_, i) => volleY.has(i)),
    spalten: maxX - minX + 1,
    reihen: maxY - minY + 1,
    tafelUnten: gedreht,
    tische: ergebnis.tische.map((t) => ({ ...rechteck(zellen(t)), quer: t.richtung !== "v", anzahl: zellen(t).length })),
    pult: ergebnis.pult ? rechteck(zellen({ ...ergebnis.pult, typ: "pult" })) : null,
    plaetze: ergebnis.plaetze.map((p) => ({ ...pos(p), person: p.person ? p.person.id : null })),
  };
}

/** Text auf höchstens zwei Zeilen umbrechen (an Leerzeichen und nach Bindestrichen); Schrift wird kleiner statt abzuschneiden. */
export function umbrechen(ctx, text, breite, groesse, schrift, { min = 10 } = {}) {
  for (let g = groesse; g >= min; g -= 1) {
    ctx.font = `${g}px ${schrift}`;
    const teile = String(text).split(/(?<=[ -])/);
    const zeilen = [];
    let aktuell = "";
    for (const t of teile) {
      const probe = aktuell + t;
      if (aktuell && ctx.measureText(probe.trimEnd()).width > breite) {
        zeilen.push(aktuell.trimEnd());
        aktuell = t;
      } else aktuell = probe;
    }
    if (aktuell) zeilen.push(aktuell.trimEnd());
    if (zeilen.length <= 2 && zeilen.every((z) => ctx.measureText(z).width <= breite)) return { zeilen, groesse: g };
  }
  // Notfall (extrem lang): kleinste Schrift, zwei Zeilen, Breite über die Schriftgröße eingepasst – nie abgeschnitten
  ctx.font = `${min}px ${schrift}`;
  const mitte = Math.ceil(String(text).length / 2);
  const zeilen = [String(text).slice(0, mitte), String(text).slice(mitte)];
  const w = Math.max(...zeilen.map((z) => ctx.measureText(z).width));
  return { zeilen, groesse: Math.max(4, Math.floor((min * breite) / w)) };
}

const farbe = (name) => (getComputedStyle(document.documentElement).getPropertyValue(name) || "").trim();

function rundRechteck(ctx, x, y, b, t, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + b, y, x + b, y + t, r);
  ctx.arcTo(x + b, y + t, x, y + t, r);
  ctx.arcTo(x, y + t, x, y, r);
  ctx.arcTo(x, y, x + b, y, r);
  ctx.closePath();
}

/**
 * Zeichnet den Sitzplan auf eine Leinwand. ergebnis: aus sitzplanFuer(); kopf: { kurs, raum, ab } (Texte).
 * Mindestbreite 2400 px.
 */
export function zeichneSitzplan(ergebnis, { ansicht = "lehrkraft", namen = "voll", tische = "holz", kopf = {}, personen = null, breite = 2400 } = {}) {
  const g = geometrie(ergebnis, ansicht);
  const personVon = personen || new Map((tresor.daten().personen || []).map((p) => [p.id, p]));
  const F = {
    holz: farbe("--holz"), maserung: farbe("--holz-maserung"), kante: farbe("--holz-kante"),
    pult: farbe("--pult-holz"), bein: farbe("--tischbein"), trenner: farbe("--platz-linie"),
    tafel: farbe("--line"), tafelText: farbe("--surface"), text: farbe("--ink"),
    leise: farbe("--muted"), kasten: farbe("--ink"), weiss: farbe("--surface"),
  };
  const schrift = farbe("--schrift-text") || "sans-serif";
  const rand = Math.round(breite * 0.04);
  const SCHMAL = 0.3;
  const gew = (voll) => (voll ? 1 : SCHMAL);
  const einheitenB = g.spaltenVoll.reduce((n, v) => n + gew(v), 0);
  const einheitenH = g.reihenVoll.reduce((n, v) => n + gew(v), 0);
  const zelleB = Math.max(150, Math.floor((breite - 2 * rand) / einheitenB));
  const zelleH = Math.round(zelleB * 0.62);
  const planB = Math.round(zelleB * einheitenB);
  const versatz = (liste, groesse) => liste.reduce((a, v) => (a.push(a[a.length - 1] + gew(v) * groesse), a), [0]);
  const xVersatz = versatz(g.spaltenVoll, zelleB);
  const yVersatz = versatz(g.reihenVoll, zelleH);
  const B = Math.max(breite, planB + 2 * rand);
  const kopfH = Math.round(B * 0.075);
  const tafelH = Math.round(zelleH * 0.42);
  const abstand = Math.round(zelleH * 0.3);
  const planH = Math.round(zelleH * einheitenH);
  const H = rand + kopfH + tafelH + abstand + planH + rand;
  const leinwand = document.createElement("canvas");
  leinwand.width = B;
  leinwand.height = H;
  const ctx = leinwand.getContext("2d");
  ctx.fillStyle = F.weiss;
  ctx.fillRect(0, 0, B, H);

  // ---------- Kopf ----------
  const k1 = Math.round(kopfH * 0.42);
  ctx.fillStyle = F.text;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `700 ${k1}px ${schrift}`;
  ctx.fillText(kopf.kurs || "", rand, rand + k1);
  ctx.font = `400 ${Math.round(k1 * 0.6)}px ${schrift}`;
  ctx.fillStyle = F.leise;
  ctx.fillText([kopf.raum ? `Raum ${kopf.raum}` : "", kopf.ab ? `gültig ab ${kopf.ab}` : "", ansicht === "klasse" ? "Ansicht der Klasse" : "Ansicht der Lehrkraft"].filter(Boolean).join(" · "), rand, rand + k1 + Math.round(k1 * 0.95));
  ctx.textAlign = "right";
  ctx.font = `400 ${Math.round(k1 * 0.42)}px ${schrift}`;
  ctx.fillText("Grade Garden", B - rand, rand + k1);

  // ---------- Fläche ----------
  const ox = Math.round((B - planB) / 2);
  const oben = rand + kopfH;
  const planY = g.tafelUnten ? oben : oben + tafelH + abstand;
  const tafelY = g.tafelUnten ? oben + planH + abstand : oben;
  // Tafel
  ctx.fillStyle = F.tafel;
  rundRechteck(ctx, ox + zelleB * 0.6, tafelY, planB - zelleB * 1.2, tafelH, tafelH * 0.25);
  ctx.fill();
  ctx.fillStyle = F.tafelText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(tafelH * 0.42)}px ${schrift}`;
  ctx.fillText("T A F E L", ox + planB / 2, tafelY + tafelH / 2);

  const px = (x) => ox + xVersatz[x];
  const py = (y) => planY + yVersatz[y];
  const einzug = Math.round(zelleH * 0.07);
  const linie = Math.max(2, Math.round(zelleB / 90));

  const tisch = (r, { pult = false } = {}) => {
    const x = px(r.x) + einzug;
    const y = py(r.y) + einzug;
    const b = px(r.x + r.b) - px(r.x) - 2 * einzug;
    const t = py(r.y + r.t) - py(r.y) - 2 * einzug;
    const radius = Math.min(b, t) * 0.14;
    if (tische === "holz") {
      // Beine
      ctx.fillStyle = F.bein;
      const bb = Math.round(zelleB * 0.05);
      const bh = Math.round(zelleH * 0.18);
      for (const [lx, ly] of [[x + bb, y + t - bh * 0.5], [x + b - 2 * bb, y + t - bh * 0.5], [x + bb * 0.6, y - bh * 0.35], [x + b - 1.6 * bb, y - bh * 0.35]]) {
        rundRechteck(ctx, lx, ly, bb, bh, bb / 2);
        ctx.fill();
      }
      ctx.fillStyle = pult ? F.pult : F.holz;
      rundRechteck(ctx, x, y, b, t, radius);
      ctx.fill();
      ctx.lineWidth = linie;
      ctx.strokeStyle = F.kante;
      ctx.stroke();
      // Maserung
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = F.maserung;
      ctx.lineWidth = Math.max(1, linie / 2);
      for (const f of [0.3, 0.55, 0.78]) {
        ctx.beginPath();
        if (r.b >= r.t) {
          ctx.moveTo(x + radius, y + t * f);
          ctx.bezierCurveTo(x + b * 0.3, y + t * f - 4, x + b * 0.6, y + t * f + 4, x + b - radius, y + t * f - 1);
        } else {
          ctx.moveTo(x + b * f, y + radius);
          ctx.bezierCurveTo(x + b * f - 4, y + t * 0.3, x + b * f + 4, y + t * 0.6, x + b * f - 1, y + t - radius);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = F.weiss;
      rundRechteck(ctx, x, y, b, t, radius * 0.5);
      ctx.fill();
      ctx.lineWidth = linie;
      ctx.strokeStyle = F.kasten;
      ctx.stroke();
    }
    // Trennlinien zwischen den Plätzen
    if (!pult) {
      ctx.save();
      ctx.strokeStyle = tische === "holz" ? F.trenner : F.kasten;
      ctx.lineWidth = Math.max(1, linie * 0.7);
      ctx.setLineDash([linie * 3, linie * 2]);
      for (let i = 1; i < r.b; i++) {
        ctx.beginPath();
        ctx.moveTo(px(r.x + i), y + t * 0.12);
        ctx.lineTo(px(r.x + i), y + t * 0.88);
        ctx.stroke();
      }
      for (let i = 1; i < r.t; i++) {
        ctx.beginPath();
        ctx.moveTo(x + b * 0.08, py(r.y + i));
        ctx.lineTo(x + b * 0.92, py(r.y + i));
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  if (g.pult) {
    tisch(g.pult, { pult: true });
    ctx.fillStyle = F.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(zelleH * 0.2)}px ${schrift}`;
    ctx.fillText("Pult", (px(g.pult.x) + px(g.pult.x + g.pult.b)) / 2, (py(g.pult.y) + py(g.pult.y + g.pult.t)) / 2);
  }
  for (const t of g.tische) tisch(t);

  // ---------- Namen ----------
  const nameGroesse = Math.round(zelleB * 0.14);
  const innen = zelleB - 2 * einzug - Math.round(zelleB * 0.08);
  ctx.fillStyle = F.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const p of g.plaetze) {
    if (!p.person) continue;
    const text = nameIm(namen, personVon.get(p.person));
    if (!text) continue;
    const { zeilen, groesse } = umbrechen(ctx, text, innen, nameGroesse, schrift, { min: Math.round(nameGroesse * 0.55) });
    ctx.font = `500 ${groesse}px ${schrift}`;
    const zh = groesse * 1.18;
    const mx = px(p.x) + zelleB / 2;
    const my = py(p.y) + zelleH / 2 - ((zeilen.length - 1) * zh) / 2;
    zeilen.forEach((z, i) => ctx.fillText(z, mx, my + i * zh));
  }
  return leinwand;
}

// ---------- PDF (DIN A4 quer, eine Seite, Ränder 1 cm) ----------
const kodiere = (t) => new TextEncoder().encode(t);

/** Baut ein einseitiges PDF (A4 quer) mit dem JPEG-Bild, auf die Seite eingepasst. Gibt einen Blob zurück. */
export function pdfAusJpeg(jpeg, bildB, bildH) {
  const seiteB = 841.89;
  const seiteH = 595.28;
  const rand = 28.35; // 1 cm
  const s = Math.min((seiteB - 2 * rand) / bildB, (seiteH - 2 * rand) / bildH);
  const w = bildB * s;
  const hh = bildH * s;
  const x = (seiteB - w) / 2;
  const y = (seiteH - hh) / 2;
  const inhalt = `q ${w.toFixed(2)} 0 0 ${hh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Bild Do Q`;
  const teile = [];
  const versaetze = [];
  let laenge = 0;
  const schreibe = (x) => {
    const b = typeof x === "string" ? kodiere(x) : x;
    teile.push(b);
    laenge += b.length;
  };
  const objekt = (nr, kopfText, strom = null) => {
    versaetze[nr] = laenge;
    schreibe(`${nr} 0 obj\n${kopfText}\n`);
    if (strom) {
      schreibe("stream\n");
      schreibe(strom);
      schreibe("\nendstream\n");
    }
    schreibe("endobj\n");
  };
  schreibe("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  objekt(1, "<< /Type /Catalog /Pages 2 0 R >>");
  objekt(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  objekt(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${seiteB} ${seiteH}] /Resources << /XObject << /Bild 4 0 R >> >> /Contents 5 0 R >>`);
  objekt(4, `<< /Type /XObject /Subtype /Image /Width ${bildB} /Height ${bildH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  objekt(5, `<< /Length ${kodiere(inhalt).length} >>`, kodiere(inhalt));
  const xref = laenge;
  let tabelle = "xref\n0 6\n0000000000 65535 f \n";
  for (let i = 1; i <= 5; i++) tabelle += `${String(versaetze[i]).padStart(10, "0")} 00000 n \n`;
  schreibe(tabelle);
  schreibe(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(teile, { type: "application/pdf" });
}

const alsBlob = (leinwand, typ, qualitaet) => new Promise((ok) => leinwand.toBlob(ok, typ, qualitaet));

/** Erzeugt die Datei (PNG oder PDF). */
export async function dateiErzeugen(ergebnis, wahl, kopf, name) {
  const leinwand = zeichneSitzplan(ergebnis, { ...wahl, kopf });
  if (wahl.format === "pdf") {
    const jpeg = new Uint8Array(await (await alsBlob(leinwand, "image/jpeg", 0.92)).arrayBuffer());
    return new File([pdfAusJpeg(jpeg, leinwand.width, leinwand.height)], name, { type: "application/pdf" });
  }
  return new File([await alsBlob(leinwand, "image/png")], name, { type: "image/png" });
}

// ---------- Bedienung ----------
const HINWEIS_AUS = "sitzbild-hinweis-aus";
let letzteWahl = null; // nur Arbeitsspeicher

/**
 * „Als Bild exportieren“: erst (einmalig abschaltbar) der Datenschutzhinweis, dann Pop-up mit Vorschau und Optionen.
 * kurs: Kursobjekt; ergebnis: sitzplanFuer(...) – auch eine ältere Version aus der Historie.
 */
export function sitzplanExportieren(kurs, ergebnis) {
  if (!ergebnis || !ergebnis.raum || !ergebnis.plaetze) return meldung("Für diesen Kurs gibt es noch keinen Sitzplan.");
  if (tresor.ansichtVon(HINWEIS_AUS)) return exportPopup(kurs, ergebnis);
  const popup = oeffnePopup({ kicker: "Sitzplan", titel: "Als Bild exportieren" });
  let aus = false;
  anhaengen(
    popup.koerper,
    h("p", {}, "Das Bild enthält Namen und ist nicht verschlüsselt. Speichere es nur an einem sicheren Ort."),
    hakenZeile("Nicht mehr anzeigen", (an) => (aus = an))
  );
  anhaengen(
    popup.fuss,
    knopfHaupt("Verstanden", async () => {
      if (aus) await tresor.ansichtMerken(HINWEIS_AUS, true);
      popup.schliessen();
      exportPopup(kurs, ergebnis);
    })
  );
}

function exportPopup(kurs, ergebnis) {
  const wahl = { ...STANDARD, ...(letzteWahl || {}) };
  const iso = (ergebnis.gespeichert || new Date().toISOString()).slice(0, 10);
  const kopf = { kurs: kurs.name, raum: ergebnis.raum.name, ab: ergebnis.gespeichert ? m.datumDeutsch(iso) : "" };
  const popup = oeffnePopup({ kicker: `${kurs.name} · Raum ${ergebnis.raum.name}`, titel: "Sitzplan als Bild", breit: true });
  const vorschau = h("div", { class: "spb-vorschau" });
  const optionen = h("div", { class: "spb-optionen" });
  const zeichne = () => {
    const bild = zeichneSitzplan(ergebnis, { ...wahl, kopf, breite: 1200 });
    bild.setAttribute("aria-label", "Vorschau des Sitzplan-Bildes");
    bild.setAttribute("role", "img");
    ersetze(vorschau, bild);
    ersetze(
      optionen,
      ...[["ansicht", "Ansicht"], ["namen", "Namen"], ["tische", "Tische"], ["format", "Format"]].map(([schluessel, text]) =>
        h("div", { class: "spb-zeile" }, h("span", { class: "feld-name" }, text), chipAuswahl(OPTIONEN[schluessel], wahl[schluessel], (w) => ((wahl[schluessel] = w), (letzteWahl = { ...wahl }), zeichne()), { klasse: "chips-klein", beschriftung: text }))
      )
    );
  };
  zeichne();
  anhaengen(popup.koerper, vorschau, optionen);
  let laeuft = false;
  anhaengen(
    popup.fuss,
    knopfHaupt("Exportieren", async () => {
      if (laeuft) return;
      laeuft = true;
      try {
        const datei = await dateiErzeugen(ergebnis, wahl, kopf, dateiName(kurs.name, ergebnis.raum.name, iso, wahl.format));
        const r = await ausgeben(datei);
        if (r === "brauchtTippen") meldung("Bitte noch einmal auf „Exportieren“ tippen.");
        else if (r !== "abgebrochen") popup.schliessen();
      } catch {
        meldung("Das Bild konnte nicht erstellt werden.", { fehler: true });
      } finally {
        laeuft = false;
      }
    }, { symbolName: "teilen" })
  );
}
