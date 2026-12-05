// Namenslisten erkennen: eingefügter Text oder CSV-Datei → Zeilen für die Vorschau.
// Erkannt werden:
//   „Nachname, Vorname“ · „Vorname Nachname“ · Tabellenzeilen (Tabulator, Semikolon, Komma)
//   mit Nachname · Vorname · ggf. Klasse · ggf. Geburtsdatum (oder passender Kopfzeile).
// Es wird nichts gespeichert. Ergebnis: [{ vorname, nachname, klasse, geburtsdatum }]

const KOPF = {
  nachname: ["nachname", "name", "familienname", "zuname"],
  vorname: ["vorname", "rufname"],
  klasse: ["klasse", "lerngruppe"],
  geburtsdatum: ["geburtsdatum", "geb.", "geb", "geboren", "geburtstag"],
};

function kopfSpalte(text) {
  const t = text.trim().toLocaleLowerCase("de").replace(/[:*]/g, "");
  for (const [feld, namen] of Object.entries(KOPF)) if (namen.includes(t)) return feld;
  return null;
}

/** "3.4.2013", "03.04.13", "2013-04-03" → "2013-04-03" (sonst "") */
export function datumErkennen(text) {
  const t = (text || "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return pruefe(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  if (m) {
    let j = +m[3];
    if (j < 100) j += j > 50 ? 1900 : 2000;
    return pruefe(j, +m[2], +m[1]);
  }
  return "";
}
function pruefe(j, m, t) {
  const d = new Date(j, m - 1, t);
  if (d.getFullYear() !== j || d.getMonth() !== m - 1 || d.getDate() !== t) return "";
  return `${j}-${String(m).padStart(2, "0")}-${String(t).padStart(2, "0")}`;
}

/** Eine CSV-Zeile mit Anführungszeichen korrekt zerlegen. */
function zerlege(zeile, trenner) {
  const teile = [];
  let feld = "";
  let inAnf = false;
  for (let i = 0; i < zeile.length; i++) {
    const c = zeile[i];
    if (inAnf) {
      if (c === '"' && zeile[i + 1] === '"') {
        feld += '"';
        i++;
      } else if (c === '"') inAnf = false;
      else feld += c;
    } else if (c === '"') inAnf = true;
    else if (c === trenner) {
      teile.push(feld);
      feld = "";
    } else feld += c;
  }
  teile.push(feld);
  return teile.map((s) => s.trim());
}

function trennerErkennen(zeilen) {
  const probe = zeilen.slice(0, 5);
  for (const t of ["\t", ";"]) if (probe.some((z) => z.includes(t))) return t;
  // Komma nur als Tabellen-Trenner, wenn mehr als ein Komma pro Zeile oder eine Kopfzeile vorkommt
  if (probe.some((z) => (z.match(/,/g) || []).length >= 2) || (probe[0] && zerlege(probe[0], ",").some((s) => kopfSpalte(s)))) return ",";
  return null;
}

function leer(zeile) {
  return { vorname: "", nachname: "", klasse: "", geburtsdatum: "", ...zeile };
}

/** Text erkennen. Gibt { zeilen, format } zurück. */
export function namenslisteErkennen(text) {
  const zeilen = String(text || "")
    .replace(/^﻿/, "")
    .split(/\r\n|\r|\n/)
    .map((z) => z.trim())
    .filter((z) => z && !/^[;,\t\s]+$/.test(z));
  if (!zeilen.length) return { zeilen: [], format: "" };

  const trenner = trennerErkennen(zeilen);
  if (trenner) {
    let spalten = ["nachname", "vorname", "klasse", "geburtsdatum"];
    const erste = zerlege(zeilen[0], trenner);
    const kopf = erste.map(kopfSpalte);
    let daten = zeilen;
    if (kopf.filter(Boolean).length >= 1 && (kopf.includes("nachname") || kopf.includes("vorname"))) {
      spalten = kopf;
      daten = zeilen.slice(1);
    }
    const ergebnis = [];
    for (const z of daten) {
      const teile = zerlege(z, trenner);
      const e = leer({});
      spalten.forEach((feld, n) => {
        if (feld && teile[n] !== undefined && !e[feld]) e[feld] = teile[n];
      });
      // Klasse/Geburtsdatum vertauscht? Datum erkennen, egal in welcher Spalte
      if (e.klasse && datumErkennen(e.klasse) && !datumErkennen(e.geburtsdatum)) [e.klasse, e.geburtsdatum] = [e.geburtsdatum, e.klasse];
      e.geburtsdatum = datumErkennen(e.geburtsdatum);
      if (e.nachname && !e.vorname && spalten === kopf && !kopf.includes("vorname")) Object.assign(e, einzelName(e.nachname));
      if (e.vorname || e.nachname) ergebnis.push(e);
    }
    return { zeilen: ergebnis, format: trenner === "\t" ? "Tabelle" : "CSV" };
  }

  // Ohne Tabellen-Trenner: jede Zeile ein Name
  const ergebnis = zeilen.map((z) => leer(einzelName(z)));
  const format = zeilen.some((z) => z.includes(",")) ? "Nachname, Vorname" : "Vorname Nachname";
  return { zeilen: ergebnis.filter((e) => e.vorname || e.nachname), format };
}

const ZUSAETZE = ["von", "van", "de", "der", "den", "zu", "ten", "ter", "da", "di", "le", "la", "el", "al", "du"];

/** „Nachname, Vorname“ oder „Vorname Nachname“ (Nachname = letztes Wort). */
function einzelName(text) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.includes(",")) {
    const [nachname, ...rest] = t.split(",");
    return { nachname: nachname.trim(), vorname: rest.join(",").trim() };
  }
  const worte = t.split(" ");
  if (worte.length === 1) return { vorname: "", nachname: worte[0] };
  // Namenszusätze wie „von“, „van“, „de“ gehören zum Nachnamen
  let start = worte.length - 1;
  while (start > 1 && ZUSAETZE.includes(worte[start - 1].toLocaleLowerCase("de"))) start -= 1;
  return { vorname: worte.slice(0, start).join(" "), nachname: worte.slice(start).join(" ") };
}

/** CSV-Datei lesen: UTF-8, sonst Windows-Zeichensatz (ältere Excel-Dateien). */
export async function csvDateiLesen(datei) {
  const bytes = await datei.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
