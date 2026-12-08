// Einfacher Stundenplan: festes Wochenraster Mo–Fr, jede Woche gleich, mit „gültig ab“.
import { h, ersetze, ueberschrift, knopfHaupt, textlink, hinweis, feld, eingabe, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import { WOCHENTAGE_LANG, feldSchluessel, planAm, aktuellerGueltigerPlan } from "../speicher/unterricht.js";
import * as tw from "../speicher/tw.js";
import { twZeichen } from "../funktionen/twzeichen.js";
import { angezeigtesSchuljahr, nurLesen } from "./schuljahrwahl.js";
import { ohneSchuljahr } from "./kurse.js";
import { neuZeichnenAnOrt } from "../kern/seite.js";
import { aktiveRaeume, raum as raumVon } from "../speicher/raeume.js";

/** Name eines Raums, wenn es ihn (noch) gibt. */
function raumName(z, id) {
  const r = id && raumVon(z, id);
  return r && !r.geloescht ? r.name : null;
}

let gewaehlt = { sj: null, plan: null };
tresor.beiSperre(() => (gewaehlt = { sj: null, plan: null }));

const minuten = (hhmm) => {
  const [a, b] = hhmm.split(":").map(Number);
  return a * 60 + b;
};
const plaeneSortiert = (sj) => [...sj.stundenplaene].sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb));

export function zeigeStundenplan(ziel, { neuZeichnen }) {
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Stundenplan");
  const z = tresor.daten();
  const lesen = nurLesen();
  const heute = m.isoDatum(jetzt());

  anhaengen(ziel, ueberschrift(`Schuljahr ${sj.name}`, "Stundenplan"));

  if (!sj.stundenraster.length) {
    anhaengen(ziel, 
      h(
        "section",
        { class: "karte karte-pastell-butter" },
        h("p", {}, "Lege zuerst das Stundenraster fest: Wann beginnt und endet welche Stunde?"),
        lesen ? null : h("div", { class: "aktionen" }, knopfHaupt("Stundenraster festlegen", () => (location.hash = "#/schuljahr"), { symbolName: "bearbeiten" }))
      )
    );
    return;
  }

  // Eigene Pläne gelten bis zum ersten „gültig ab“ eines Plans aus Teacher Workspace, danach die übernommenen.
  const twAb = tw.twPlaeneAb(z, sj);
  const ersetzt = twAb ? sj.stundenplaene.filter((p) => p.gueltigAb >= twAb).sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb)) : [];
  const plaene = [...plaeneSortiert(sj).filter((p) => !twAb || p.gueltigAb < twAb), ...tw.twPlaene(z, sj).map((p) => tw.planUmwandeln(z, p))];
  const aktuellId = (aktuellerGueltigerPlan(z, sj, heute) || {}).id;
  let plan = gewaehlt.sj === sj.id ? plaene.find((p) => p.id === gewaehlt.plan) : null;
  if (!plan) plan = plaene.find((p) => p.id === aktuellId) || plaene[0];
  if (!plan) return;
  gewaehlt = { sj: sj.id, plan: plan.id };
  const index = plaene.indexOf(plan);
  const naechster = plaene[index + 1];
  const istAktuell = plan.id === aktuellId;
  const istTw = !!plan.tw;

  // ---------- Auswahl der Stundenpläne ----------
  anhaengen(ziel, 
    h(
      "div",
      { class: "plan-leiste" },
      h(
        "div",
        { class: "chips", role: "group", "aria-label": "Stundenplan wählen" },
        plaene.map((p) =>
          h(
            "button",
            {
              type: "button",
              class: "chip",
              "aria-pressed": String(p === plan),
              onclick: () => {
                gewaehlt = { sj: sj.id, plan: p.id };
                neuZeichnenAnOrt();
              },
            },
            `ab ${m.tagMonat(p.gueltigAb)}`,
            p.tw ? twZeichen() : null
          )
        )
      ),
      lesen || twAb ? null : textlink("Neuer Stundenplan ab …", () => neuerPlan(sj), { symbolName: "hinzufuegen", pfeil: false })
    ),
    h(
      "p",
      { class: "klein leise" },
      `Gilt vom ${m.datumDeutsch(plan.gueltigAb)} bis ${m.datumDeutsch(naechster ? vorTag(naechster.gueltigAb) : sj.ende)}`,
      istAktuell ? " · gilt heute" : "",
      lesen ? "" : istTw ? " · Tippe auf ein Feld, um den Raum festzulegen." : " · Tippe auf ein Feld, um einen Kurs einzutragen."
    ),
    istTw
      ? hinweis(
          h(
            "span",
            {},
            "Dieser Stundenplan kommt aus Teacher Workspace und wird dort gepflegt. Hier kannst du nur den Raum je Feld festlegen – er bleibt bei neuen Übernahmen erhalten.",
            ersetzt.length ? ` ${ersetzt.length === 1 ? "Dein eigener Stundenplan" : "Deine eigenen Stundenpläne"} ${ersetzt.map((p) => `„ab ${m.tagMonat(p.gueltigAb)}“`).join(", ")} ${ersetzt.length === 1 ? "gilt" : "gelten"} deshalb nicht mehr (${ersetzt.length === 1 ? "bleibt" : "bleiben"} gespeichert).` : ""
          ),
          { symbolName: "info" }
        )
      : twAb
        ? h("p", { class: "klein leise" }, `Ab ${m.datumDeutsch(twAb)} gilt der Stundenplan aus Teacher Workspace. Dieser eigene Plan bleibt für die Zeit davor erhalten.`)
        : null
  );

  // ---------- Wochenraster ----------
  const raster = h("div", { class: "wochenraster", role: "grid", "aria-label": "Wochenraster" });
  anhaengen(raster, h("div", { class: "wr-ecke" }), ...WOCHENTAGE_LANG.map((t, n) => h("div", { class: "wr-tag", role: "columnheader" }, h("span", { class: "wr-tag-lang" }, t), h("span", { class: "wr-tag-kurz" }, t.slice(0, 2)))));
  sj.stundenraster.forEach((s, n) => {
    const vorher = sj.stundenraster[n - 1];
    const pause = vorher ? minuten(s.von) - minuten(vorher.bis) : 0;
    const zusatz = pause >= 10 ? " nach-pause" : "";
    anhaengen(raster, h("div", { class: "wr-zeit" + zusatz }, h("strong", {}, `${s.nr}.`), h("span", {}, s.von), h("span", {}, s.bis)));
    for (let tag = 1; tag <= 5; tag++) {
      const eintrag = plan.felder[feldSchluessel(tag, s.nr)];
      const kRoh = eintrag && m.kurs(z, eintrag.kurs);
      const k = kRoh && !kRoh.archiviert ? kRoh : null; // einzeln archivierte Kurse: Feld wirkt frei
      // Übernommenes Feld mit (noch) nicht verknüpftem Kurs: Name aus Teacher Workspace, blass
      const twInfo = !k && eintrag && eintrag.twKurs ? tw.bereich(z).kurse[eintrag.twKurs] || {} : null;
      const twName = twInfo && !twInfo.aus ? twInfo.name || "Kurs aus Teacher Workspace" : null;
      const raumAnzeige = k ? raumName(z, eintrag.raum) || (istTw ? eintrag.raumText : null) || raumName(z, k.standardRaum) : null;
      const raumAbw = k && (istTw ? !!eintrag.raumEigen : !!raumName(z, eintrag.raum));
      const oben = sj.stundenraster[n - 1];
      const unten = sj.stundenraster[n + 1];
      const gleich = (nachbar) => {
        if (!nachbar || !k) return false;
        const f = plan.felder[feldSchluessel(tag, nachbar.nr)];
        return !!f && f.kurs === k.id;
      };
      const mitOben = gleich(oben) && pause < 10;
      const mitUnten = gleich(unten) && minuten(unten.von) - minuten(s.bis) < 10;
      anhaengen(raster, 
        h(
          "button",
          {
            type: "button",
            class: "plan-feld" + zusatz + (k ? ` belegt kf-${k.farbe}` : "") + (twName ? " tw-unverknuepft" : "") + (mitOben ? " verbunden-oben" : "") + (mitUnten ? " verbunden-unten" : ""),
            "aria-label": `${WOCHENTAGE_LANG[tag - 1]}, ${s.nr}. Stunde: ${k ? k.name : twName ? `${twName} (nicht verknüpft)` : "frei"}`,
            disabled: (lesen || istTw) && !k && !twName,
            onclick: (e) => (lesen ? k && (location.hash = `#/kurse/${k.id}`) : istTw ? twFeld(e.currentTarget, sj, plan, tag, s, k, eintrag, twName) : feldWaehlen(e.currentTarget, sj, plan, tag, s, k)),
          },
          k && !mitOben ? h("span", { class: "plan-feld-name" }, k.name) : null,
          twName ? h("span", { class: "plan-feld-name" }, twName) : null,
          k && !mitOben && raumAnzeige ? h("span", { class: "plan-feld-raum" + (raumAbw ? " abweichend" : "") }, raumAnzeige) : null,
          k && !mitOben && mitUnten ? h("span", { class: "plan-feld-zusatz" }, "Doppelstunde") : null
        )
      );
    }
  });
  anhaengen(ziel, h("section", { class: "karte karte-raster" }, raster));

  if (!lesen && index > 0 && !istTw)
    anhaengen(ziel, h("div", { class: "aktionen" }, textlink(`Stundenplan „ab ${m.tagMonat(plan.gueltigAb)}“ löschen`, () => planLoeschen(sj, plan), { pfeil: false, klasse: "textlink-warnung", symbolName: "loeschen" })));
  if (!m.kurseImJahr(z, sj.id).length && !lesen)
    anhaengen(ziel, hinweis("Du hast noch keine Kurse angelegt. Lege zuerst unter „Kurse“ deine Kurse an, dann kannst du sie hier eintragen."));
}

/** Feld eines übernommenen Plans: nur lesen, Raum selbst festlegen. */
function twFeld(anker, sj, plan, tag, stunde, k, eintrag, twName) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: `${WOCHENTAGE_LANG[tag - 1]} · ${stunde.nr}. Stunde`, titel: k ? k.name : twName, anker });
  anhaengen(popup.koerper, h("p", { class: "klein leise" }, `${stunde.von} – ${stunde.bis} Uhr · kommt aus Teacher Workspace `, twZeichen()));
  if (!k) {
    anhaengen(popup.koerper, h("p", {}, "Dieser Kurs aus Teacher Workspace ist noch mit keinem Kurs in Grade Garden verknüpft."), h("div", { class: "aktionen" }, textlink("Kurse zuordnen", () => (popup.schliessen(), (location.hash = "#/einstellungen/teacherworkspace")))));
    return;
  }
  const std = raumName(z, k.standardRaum);
  const eigen = eintrag.raumEigen ? raumName(z, eintrag.raum) : null;
  const ausTw = eintrag.raumText ? `${eintrag.raumText}${!eigen && eintrag.raum ? "" : !eigen ? " (nur als Text – kein Raum in Grade Garden mit diesem Namen)" : ""}` : null;
  async function raumSetzen(id) {
    try {
      await tresor.aendern((d) => {
        m.pruefeBeschreibbar(d, sj.id);
        tw.eigenerRaumSetzen(d, plan.id, tag, stunde.nr, id);
      });
    } catch (fehler) {
      protokolliere("Stundenplan-Raum", fehler);
    }
    popup.schliessen();
    neuZeichnenAnOrt();
  }
  anhaengen(
    popup.koerper,
    h("p", { class: "klein" }, eigen ? `Raum: ${eigen} (selbst festgelegt)` : ausTw ? `Raum aus Teacher Workspace: ${ausTw}` : `Raum: Standard${std ? ` (${std})` : " – keiner festgelegt"}`),
    h(
      "div",
      { class: "chips chips-klein" },
      h("button", { type: "button", class: "chip", "aria-pressed": String(!eigen), onclick: () => raumSetzen(null) }, eintrag.raumText ? `Wie Teacher Workspace (${eintrag.raumText})` : std ? `Standard (${std})` : "Standard"),
      aktiveRaeume(z).map((r) => h("button", { type: "button", class: "chip", "aria-pressed": String(!!eigen && eintrag.raum === r.id), onclick: () => raumSetzen(r.id) }, r.name))
    ),
    h("p", { class: "klein leise" }, "Kurs und Zeit änderst du in Teacher Workspace.")
  );
}

function vorTag(iso) {
  const d = m.ausIso(iso);
  d.setDate(d.getDate() - 1);
  return m.isoDatum(d);
}

function feldWaehlen(anker, sj, plan, tag, stunde, aktuell) {
  const z = tresor.daten();
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id));
  const popup = oeffnePopup({ kicker: `${WOCHENTAGE_LANG[tag - 1]} · ${stunde.nr}. Stunde`, titel: "Kurs wählen", anker });

  async function setzen(kursId) {
    try {
      await tresor.aendern((d) => {
        m.pruefeBeschreibbar(d, sj.id);
        const p = d.schuljahre.find((s) => s.id === sj.id).stundenplaene.find((x) => x.id === plan.id);
        const schluessel = feldSchluessel(tag, stunde.nr);
        if (kursId) p.felder[schluessel] = { kurs: kursId, raum: (p.felder[schluessel] && p.felder[schluessel].raum) || null };
        else delete p.felder[schluessel];
      });
    } catch (fehler) {
      protokolliere("Stundenplan", fehler);
      meldung("Das hat nicht geklappt.", { fehler: true });
    }
    popup.schliessen();
    neuZeichnenAnOrt();
  }

  anhaengen(popup.koerper, 
    h("p", { class: "klein leise" }, `${stunde.von} – ${stunde.bis} Uhr`),
    kurse.length
      ? h(
          "div",
          { class: "chips" },
          kurse.map((k) =>
            h("button", { type: "button", class: `kurs-chip kf-${k.farbe}`, "aria-pressed": String(!!aktuell && aktuell.id === k.id), onclick: () => setzen(k.id) }, aktuell && aktuell.id === k.id ? symbol("haken") : null, k.name)
          )
        )
      : h("p", {}, "Noch keine Kurse angelegt.")
  );
  // Raum dieses Feldes: Standardraum des Kurses oder abweichender Raum
  if (aktuell) {
    const eintrag = plan.felder[feldSchluessel(tag, stunde.nr)] || {};
    const std = raumName(z, aktuell.standardRaum);
    const eigen = raumName(z, eintrag.raum);
    const zeile = h("div", { class: "feld-raum-zeile" });
    const anzeigen = () =>
      ersetze(
        zeile,
        h("span", { class: "klein" }, eigen ? `Raum: ${eigen} (abweichend)` : `Raum: Standard${std ? ` (${std})` : " – keiner festgelegt"}`),
        textlink("ändern", waehlen, { klasse: "textlink-leise" })
      );
    const waehlen = () =>
      ersetze(
        zeile,
        h(
          "div",
          { class: "chips chips-klein" },
          h("button", { type: "button", class: "chip", "aria-pressed": String(!eigen), onclick: () => raumSetzen(null) }, std ? `Standard (${std})` : "Standard"),
          aktiveRaeume(z).map((r) => h("button", { type: "button", class: "chip", "aria-pressed": String(eintrag.raum === r.id), onclick: () => raumSetzen(r.id) }, r.name))
        )
      );
    async function raumSetzen(id) {
      try {
        await tresor.aendern((d) => {
          m.pruefeBeschreibbar(d, sj.id);
          const p = d.schuljahre.find((s) => s.id === sj.id).stundenplaene.find((x) => x.id === plan.id);
          const f = p.felder[feldSchluessel(tag, stunde.nr)];
          if (f) f.raum = id;
        });
      } catch (fehler) {
        protokolliere("Stundenplan-Raum", fehler);
      }
      popup.schliessen();
      neuZeichnenAnOrt();
    }
    anzeigen();
    anhaengen(popup.koerper, zeile);
  }
  anhaengen(popup.fuss, 
    aktuell ? textlink("Feld leeren", () => setzen(null), { pfeil: false, klasse: "textlink-warnung", symbolName: "loeschen" }) : null,
    !kurse.length ? textlink("Kurs anlegen", () => (location.hash = "#/kurse")) : null
  );
}

function neuerPlan(sj) {
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: "Neuer Stundenplan" });
  const morgen = m.isoDatum(new Date(jetzt().getTime() + 86400000));
  const start = sj.halbjahr2 > m.isoDatum(jetzt()) ? sj.halbjahr2 : morgen > sj.ende ? sj.ende : morgen < sj.beginn ? sj.halbjahr2 : morgen;
  const datum = eingabe("date", start, { min: sj.beginn, max: sj.ende });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  anhaengen(popup.koerper, 
    h("p", {}, "Ab wann gilt der neue Stundenplan? Die App kopiert den bisherigen Plan – du änderst danach nur, was anders ist."),
    feld("Gültig ab", datum),
    hinweis("Vergangene Tage bleiben dem bisherigen Plan zugeordnet."),
    status
  );
  anhaengen(popup.fuss, 
    knopfHaupt("Anlegen", async () => {
      const ab = datum.value;
      if (!ab || ab < sj.beginn || ab > sj.ende) return (status.textContent = "Das Datum muss im Schuljahr liegen.");
      if (sj.stundenplaene.some((p) => p.gueltigAb === ab)) return (status.textContent = "Ab diesem Tag gibt es schon einen Stundenplan.");
      const id = m.neueId();
      await tresor.aendern((d) => {
        m.pruefeBeschreibbar(d, sj.id);
        const s = d.schuljahre.find((x) => x.id === sj.id);
        const vorlage = planAm(s, ab) || plaeneSortiert(s)[0];
        s.stundenplaene.push({ id, gueltigAb: ab, felder: structuredClone(vorlage ? vorlage.felder : {}) });
      });
      gewaehlt = { sj: sj.id, plan: id };
      popup.schliessen();
      meldung(`Neuer Stundenplan ab ${m.datumDeutsch(ab)} angelegt.`);
      neuZeichnenAnOrt();
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

function planLoeschen(sj, plan) {
  const popup = oeffnePopup({ kicker: `Schuljahr ${sj.name}`, titel: "Stundenplan löschen?" });
  anhaengen(popup.koerper, h("p", {}, `Der Stundenplan „ab ${m.datumDeutsch(plan.gueltigAb)}“ wird gelöscht. Ab diesem Tag gilt dann wieder der vorherige Plan.`));
  anhaengen(popup.fuss, 
    knopfHaupt("Löschen", async () => {
      await tresor.aendern((d) => {
        m.pruefeBeschreibbar(d, sj.id);
        const s = d.schuljahre.find((x) => x.id === sj.id);
        s.stundenplaene = s.stundenplaene.filter((p) => p.id !== plan.id);
      });
      gewaehlt = { sj: null, plan: null };
      popup.schliessen();
      neuZeichnenAnOrt();
    }, { symbolName: "loeschen" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}
