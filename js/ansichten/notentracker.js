// ===================================================================
// Noten-Tracker eines Kurses (Auftrag 12) – Standardansicht im Reiter „Noten“.
// Liest NUR: Noten aus der zentralen Berechnung (noten.berechneKurs), Smileys aus der Schnellbewertung.
// Eingaben nutzen die bestehenden Pop-ups (Pop-up am Platz, Noteneingabe, Detailberechnung, Leistung bearbeiten).
// ===================================================================
import { fehlzeitSymbol } from "../funktionen/fehlzeitanzeige.js";
import { fehlzeitVon } from "../funktionen/notensperrung.js";
import * as qu from "../funktionen/quartale.js";
import * as nm from "../funktionen/notenmarke.js";
import * as mk from "../funktionen/merkmale.js";
import * as lt from "../speicher/leistungstypen.js";
import { schloss } from "../funktionen/notensperrung.js";
import { h } from "../kern/dom.js";
import { jetzt } from "../kern/zeit.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as b from "../speicher/bewertung.js";
import * as li from "../speicher/listen.js";
import { sitzplanFuer, sitzReihenfolge } from "../speicher/sitzplan.js";
import { blickrichtung } from "./sitzplanansicht.js";
import { bewertungsPopup } from "../funktionen/bewerten.js";
import { adresseVon } from "./schnellbewertung.js";
import { journalKopf, journalFuss, journalRaster, punkt, stufeVonNote, augeZu, istOffen, offenUmschalten } from "../funktionen/journal.js";

const TAG = ["S", "M", "D", "M", "D", "F", "S"];
const zeitraumName = (k) => (n.ZEITRAEUME.find(([x]) => x === k) || [k, k])[1];

/** Kurztitel einer Leistung: „Test 1“ → „T1“, „Vokabeltest 3“ → „V3“. */
/** Leistungstyp als Zusatz („ · Projekt“), wenn er nicht schon der Titel ist. */
function typName(l) {
  const t = l.typ ? lt.typ(tresor.daten(), l.typ) : null;
  return t && t.name !== l.titel ? ` · ${t.name}` : "";
}

export function kurztitel(titel) {
  const t = String(titel || "").trim();
  if (t.length <= 4) return t || "–";
  const woerter = t.split(/\s+/);
  const ziffern = (t.match(/\d+/) || [""])[0];
  const buchstaben = woerter.filter((w) => !/^\d+$/.test(w)).map((w) => w.charAt(0).toUpperCase()).join("").slice(0, 3);
  return (buchstaben + ziffern).slice(0, 5) || t.slice(0, 4);
}

/**
 * Tracker zeichnen. e = Ergebnis der zentralen Notenberechnung (berechneKurs).
 * pop = { notePopup, detailPopup, leistungPopup } aus der Notenseite (dieselben Pop-ups wie in der Tabelle).
 * sortierung: "alpha" | "sitzplan"
 */
export function notenTracker(e, lesen, zeichne, pop, { sortierung = "alpha", sichtbar = null } = {}) {
  const z = tresor.daten();
  const k = e.kurs;
  const sekII = e.sekII;
  const verdeckt = augeZu();
  let personen = m.personenSortiert([...e.personen.keys()].map((id) => m.person(z, id)).filter(Boolean));
  if (!personen.length) return h("section", { class: "karte" }, h("p", {}, "Noch niemand in diesem Kurs."));
  if (sichtbar) personen = personen.filter((p) => sichtbar.has(p.id)); // Filter (Nachtrag 09.12.)
  if (sortierung === "sitzplan") {
    const sitz = sitzplanFuer(k.id);
    if (sitz.status === "ok") {
      const rang = sitzReihenfolge(sitz, blickrichtung());
      personen = [...personen].sort((a, c) => (rang.has(a.id) ? rang.get(a.id) : 1e6) - (rang.has(c.id) ? rang.get(c.id) : 1e6));
    }
  }
  const anzeige = (p) => ({ id: p.id, anzeige: `${p.vorname} ${p.nachname}`.trim() });
  const textVon = (x) => n.wertKurz(sekII, x, e.halbe);
  // Nachtrag 09.12.: Note immer UNTER dem Punkt (Sek II: Punkte, darunter klein grau die Note)
  const notePunkt = (wert, { form = "voll", titel = "", text = null, ueberschrieben = false, gesperrt = false } = {}) =>
    wert === null || wert === undefined
      ? form === "ring" ? punkt({ form: "gestrichelt", klasse: "jp-leer", verdeckt: true }) : null
      : punkt({ stufe: stufeVonNote(sekII, wert), form, verdeckt, titel, unter: nm.unterPunkt({ note: text ?? textVon(wert), sekII, ueberschrieben, gesperrt, verdeckt }) });
  const eintragPunkt = (ein) => {
    if (!ein) return null;
    if (ein.nb || ein.nachschreiben) return punkt({ form: "gestrichelt", klasse: "jp-leer", verdeckt: true, titel: ein.nb ? "NB" : "nachschreiben", unter: nm.unterPunkt({ sonder: nm.sonderVon(ein), verdeckt }) });
    const w = n.notenWert(sekII, ein);
    return w === null ? null : punkt({ stufe: stufeVonNote(sekII, w), verdeckt, unter: nm.unterPunkt({ note: String(ein.note), sekII, ueberschrieben: !!(ein.korrektur && ein.korrektur.ueberschrieben), verdeckt }) });
  };

  const gruppen = [];
  const bereiche = e.bereiche;
  const leistungenVon = (bereichId) => e.leistungen.filter((l) => l.bereich === bereichId).sort((a, c) => (a.datum < c.datum ? -1 : 1));

  // ---------- Sonstige Mitarbeit: je Bereich eine Untergruppe (einklappbar) ----------
  const heute = m.isoDatum(jetzt());
  for (const ber of bereiche) {
    const offen = istOffen(k.id, ber.id);
    const umschalten = () => offenUmschalten(k.id, ber.id).then(zeichne);
    let spalten;
    if (!offen) {
      spalten = [{ id: `b:${ber.id}`, unten: "Note", oben: "", titel: `${ber.name}: Note im Zeitraum`, art: "bereich", bereich: ber.id, beiZelle: (zl, s, anker) => pop.detailPopup(e, m.person(z, zl.id), ber.id, zeichne, lesen) }];
    } else if (ber.art === "eva") {
      // EVA / OLZ / Hausaufgaben: eine Spalte pro Liste (Note aus der EINEN Erfüllungsberechnung)
      const listen = (z.listen || []).filter((l) => l.kurs === k.id && li.bewertet(l)).filter((l) => {
        const q = li.quartalVon(z, l);
        return q && ["q1", "q2", "q3", "q4"].includes(q) && (e.zeitraum === q || (e.zeitraum === "h1" && ["q1", "q2"].includes(q)) || (e.zeitraum === "h2" && ["q3", "q4"].includes(q)));
      });
      spalten = listen.map((l) => ({
        id: `eva:${l.id}`,
        oben: l.datum ? m.tagMonat(l.datum).slice(0, 5) : "",
        unten: kurztitel(l.titel),
        titel: `${l.titel} (${li.artName(l.art)})`,
        art: "evaliste",
        liste: l,
        beiKopf: () => (location.hash = `#/kurse/${k.id}/listen/${l.id}`),
        beiZelle: (zl, s, anker) => pop.detailPopup(e, m.person(z, zl.id), ber.id, zeichne, lesen),
      }));
      if (!spalten.length) spalten = [{ id: `b:${ber.id}`, unten: "–", titel: "Noch keine EVA-/Hausaufgaben-Liste in diesem Zeitraum", art: "bereich", bereich: ber.id }];
    } else if (ber.art === "muendlich") {
      // eine Spalte pro Unterrichtsstunde im Zeitraum (bis heute), dazu die Anzahl je Smiley
      const bis = e.bis < heute ? e.bis : heute;
      const stunden = e.von <= bis ? b.stundenDesKurses(z, k.id, e.von, bis) : [];
      spalten = stunden.map((st) => {
        const ein = b.eintragVon(z, st);
        const aus = b.istAusgefallen(ein, st);
        const d = m.ausIso(st.datum);
        return {
          id: `s:${st.kennung}`,
          oben: TAG[d.getDay()],
          unten: String(d.getDate()),
          titel: `${b.stundenText(st)}${aus ? " · ausgefallen" : ""}`,
          schraffiert: aus,
          schmal: aus,
          art: "stunde",
          datum: st.datum,
          stunde: st,
          eintrag: ein,
          beiKopf: () => (location.hash = adresseVon(st)),
          beiZelle: lesen ? null : (zl, s, anker) => bewertungsPopup(st, anzeige(m.person(z, zl.id)), anker, zeichne),
        };
      });
      spalten.push({ id: `sum:${ber.id}`, unten: "Σ", titel: "Anzahl je Smiley im Zeitraum", art: "summe", breit: true });
    } else {
      spalten = leistungenVon(ber.id).map((l) => ({
        id: `l:${l.id}`,
        oben: m.tagMonat(l.datum).slice(0, 5),
        unten: kurztitel(l.titel),
        titel: `${l.titel}${typName(l)} · ${m.datumDeutsch(l.datum)}`,
        art: "leistung",
        datum: l.datum,
        leistung: l,
        beiKopf: lesen ? null : () => pop.leistungPopup(k, l, zeichne),
        beiZelle: lesen ? null : (zl, s, anker) => pop.notePopup(k, l, m.person(z, zl.id), anker, zeichne),
      }));
      // Bereich ohne Einzelleistungen: wenigstens die Bereichsnote zeigen
      if (!spalten.length) spalten = [{ id: `b:${ber.id}`, unten: "–", titel: `${ber.name}: noch keine Leistung`, art: "bereich", bereich: ber.id }];
    }
    gruppen.push({ id: ber.id, titel: ber.name, klappbar: true, offen, beiKlappen: umschalten, spalten });
  }

  // ---------- Schriftlich: Klassenarbeiten immer einzeln ----------
  const schriftlich = leistungenVon("schriftlich");
  if (schriftlich.length || Number(k.noten && k.noten.schriftlich) > 0)
    gruppen.push({
      id: "schriftlich",
      titel: "Schriftlich",
      spalten: schriftlich.length
        ? schriftlich.map((l) => ({
            id: `l:${l.id}`,
            oben: m.tagMonat(l.datum).slice(0, 5),
            unten: kurztitel(l.titel),
            titel: `${l.titel}${typName(l)} · ${m.datumDeutsch(l.datum)}`,
            art: "leistung",
            datum: l.datum,
            leistung: l,
            beiKopf: lesen ? null : () => pop.leistungPopup(k, l, zeichne),
            beiZelle: lesen ? null : (zl, s, anker) => pop.notePopup(k, l, m.person(z, zl.id), anker, zeichne),
          }))
        : [{ id: "schriftlich-leer", unten: "–", titel: "Noch keine schriftliche Leistung", art: "leer" }],
    });

  // ---------- Ø (Gesamtnote als Ring) ----------
  // Nachtrag 11.12.: Halbjahr → Ø-Gruppe aufklappbar, links daneben die beiden Quartale (Zustand wie in der Notentabelle)
  const hjQuartale = qu.quartaleVon(e.zeitraum);
  const qOffen = !!hjQuartale && qu.quartaleOffen();
  const quartalsSpalten = qOffen
    ? qu.quartalsErgebnisse(z, k.id, e.zeitraum).map((x) => ({ id: `q:${x.q}`, unten: x.name, titel: `Quartalsnote ${x.name}`, art: "quartal", quartal: x, beiZelle: (zl, s, anker) => pop.detailPopup(x.e, m.person(z, zl.id), "gesamt", zeichne, lesen) }))
    : [];
  gruppen.push({
    id: "gesamt",
    titel: hjQuartale ? (qOffen ? "Quartale · Ø" : "Ø") : "Ø",
    klappbar: !!hjQuartale,
    offen: qOffen,
    beiKlappen: async () => (await qu.quartaleUmschalten(), zeichne()),
    spalten: [...quartalsSpalten, { id: "gesamt", unten: "Ø", titel: "Aktueller Stand der Gesamtnote", art: "gesamt", beiZelle: (zl, s, anker) => pop.detailPopup(e, m.person(z, zl.id), "gesamt", zeichne, lesen) }],
  });

  let summenCache = null; // Anzahl je Smiley: einmal für alle Personen berechnen
  const zelle = (zl, s) => {
    const r = e.personen.get(zl.id);
    if (!r) return null;
    if (s.art === "bereich") {
      const t = r.bereiche[s.bereich];
      return t ? notePunkt(t.wert, { ueberschrieben: !!t.ueberschrieben }) : null;
    }
    if (s.art === "stunde") {
      if (s.schraffiert) return null;
      const p = (s.eintrag && s.eintrag.eintraege && s.eintrag.eintraege[zl.id]) || null;
      if (!p) return null;
      if (b.fehlt(p)) return h("span", { class: "jp-fehlt", title: "fehlt" }, "×");
      if (!p.leistung) return null;
      const stufe = Math.min(5, Math.max(1, Number(String(p.leistung).charAt(0)) || 3));
      return punkt({ stufe, text: String(p.leistung).replace("-", "–"), verdeckt });
    }
    if (s.art === "summe") {
      if (verdeckt) return null;
      summenCache = summenCache || b.summen(z, k.id, e.von, e.bis < heute ? e.bis : heute);
      const sum = summenCache.fuer(zl.id);
      // Anzahl je Smiley: kleiner Punkt in der Smiley-Farbe + Anzahl
      return h(
        "span",
        { class: "jr-summe-text", title: b.leistungKurz(sum.leistung) },
        ["1", "2", "3", "4", "5"].filter((st) => sum.leistung[st]).map((st) => h("span", { class: "jr-sum-teil" }, punkt({ stufe: Number(st), klasse: "jp-mini" }), String(sum.leistung[st]))),
        sum.fehlt ? h("span", { class: "jr-sum-teil" }, "×", String(sum.fehlt)) : null
      );
    }
    if (s.art === "leistung") return eintragPunkt((s.leistung.eintraege || {})[zl.id]);
    if (s.art === "evaliste") {
      const ef = li.erfuellung(z, k.id, zl.id, e.von, e.bis, { nurListe: s.liste.id });
      if (ef.notenwert === null) return null;
      const w = sekII ? li.punkteAus(ef.notenwert) : ef.notenwert;
      return notePunkt(w, { titel: `${Math.round(ef.quote * 100)} % erfüllt` });
    }
    if (s.art === "quartal") {
      const rq = s.quartal.e.personen.get(zl.id);
      if (!rq) return null;
      const tq = rq.gesamt;
      return notePunkt(tq.wert, { form: "ring", text: rq.gesperrt ? rq.gesperrt.anzeige : null, gesperrt: !!rq.gesperrt, ueberschrieben: !rq.gesperrt && !!tq.ueberschrieben, titel: rq.gesperrt ? `eingetragen: ${rq.gesperrt.anzeige}${rq.gesperrt.uebernommen ? " (übernommen)" : ""}` : "" });
    }
    if (s.art === "gesamt") {
      const t = r.gesamt;
      return notePunkt(t.wert, { form: t.vorlaeufig || r.schriftlich.wert === null ? "gestrichelt" : "ring", text: r.gesperrt ? r.gesperrt.anzeige : null, gesperrt: !!r.gesperrt, ueberschrieben: !r.gesperrt && !!t.ueberschrieben, titel: r.gesperrt ? `eingetragen: ${r.gesperrt.anzeige}` : t.vorlaeufig ? "vorläufig (ohne schriftliche Leistung)" : "" });
    }
    return null;
  };

  // Nachtrag 16.12.: Fehlzeiten-Symbol neben dem Namen
  const zeilen = personen.map((p) => ({ id: p.id, name: `${p.nachname}, ${p.vorname}`.replace(/, $/, ""), unter: mk.angabenUnterNameAn(z) ? mk.angabenText(z, k, p, null) || null : null, beiName: () => (location.hash = `#/schueler/${p.id}`), zusatz: fehlzeitSymbol(fehlzeitVon(z, e, p.id), { name: `${p.vorname} ${p.nachname}`, zeitraum: e.zeitraum }) }));
  const zr = zeitraumName(e.zeitraum);
  const sjQ = m.schuljahr(z, k.schuljahr);
  const zrQ = sjQ ? b.zeitraeume(sjQ) : null;
  const raster = journalRaster({ gruppen, zeilen, zelle, quartalsBeginne: zrQ ? [zrQ.q2[0], zrQ.q3[0], zrQ.q4[0]] : [] });
  // Aufgeklappte Stunden: zu den neuesten Stunden scrollen (rechts), die Namensspalte bleibt stehen
  if (gruppen.some((g) => g.offen)) requestAnimationFrame(() => (raster.scrollLeft = raster.scrollWidth));
  return h(
    "section",
    { class: `karte journal nt-tracker kf-${k.farbe}` },
    journalKopf({ kicker: `${k.name} · ${zr}`, titel: "Noten-Tracker", markiert: "Noten", farbe: k.farbe, auge: true, beiAuge: zeichne }),
    raster,
    h("p", { class: "klein leise nt-tracker-hilfe" }, "▸ klappt einen Bereich auf (Einzelbewertungen) · Punkt antippen: bearbeiten bzw. Berechnung · Spaltenkopf: Stunde bzw. Leistung öffnen · Name: Schülerseite"),
    journalFuss([zr.toUpperCase(), "Noten", "TRACKER"])
  );
}
