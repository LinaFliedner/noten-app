// Klassenleitung:
//   #/klassenleitung                              Übersicht meiner Klassen
//   #/klassenleitung/<Klasse>[/<Reiter>[/<Gespräch>]]   Klassenseite: Klassenliste · Gespräche · Noten · Dienste
// Keine zweite Schülerliste: Mitglieder kommen aus der Klassenangabe der Personen (speicher/klassen.js).
// Noten nur über die zentrale Notenberechnung. Gesprächsnotizen sind sensibel (nie in Listen, Sitzplänen,
// Feedbackbögen; PDF nur auf ausdrücklichen Wunsch). Gespeichert wird pro Eingabe bzw. beim Schließen
// des Gesprächs-Fensters – nie beim Öffnen einer Ansicht.
import * as fz from "../speicher/fehlzeiten.js";
import { fehlzeitSymbol } from "../funktionen/fehlzeitanzeige.js";
import * as bw from "../speicher/bewertung.js";
import { kurslisteMaske } from "../funktionen/kurslistemaske.js";
import * as mk from "../funktionen/merkmale.js";
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, chipAuswahl, schalter, eingabe, feld } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { jetzt, datumKurz } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as n from "../speicher/noten.js";
import * as kl from "../speicher/klassen.js";
import { listenBereich } from "./abhaklisten.js";
import { schlankerKopf } from "../funktionen/kopfleiste.js";
import { aktiveRaeume, raum as raumVon } from "../speicher/raeume.js";
import { anzeigeNamen } from "../speicher/sitzplan.js";
import { angezeigtesSchuljahr } from "./schuljahrwahl.js";
import { ohneSchuljahr, farbAuswahl } from "./kurse.js";
import { kursVorwaehlen } from "./notengespraech.js";
import { druckenHoch } from "../funktionen/druckhoch.js";

const heuteIso = () => m.isoDatum(jetzt());
const REITER = [
  ["liste", "Klassenliste"],
  ["gespraeche", "Gespräche"],
  ["noten", "Noten"],
  ["dienste", "Dienste"],
  ["listen", "Listen"],
];
const wahl = { nachGeburtstag: false, zeitraum: null, gPerson: "", gZeitraum: "alle" };
tresor.beiSperre(() => Object.assign(wahl, { nachGeburtstag: false, zeitraum: null, gPerson: "", gZeitraum: "alle" }));

async function speichern(fn, text, danach) {
  try {
    const ok = await tresor.aendern((d) => void fn(d));
    if (ok && text) meldung(text);
    if (danach) danach();
    return true;
  } catch (fehler) {
    protokolliere("Klassenleitung", fehler); // ohne Namen und Inhalte
    meldung(fehler && fehler.code === "ARCHIVIERT" ? "Archiviert – nur lesen." : "Das hat nicht geklappt.", { fehler: true });
    return false;
  }
}

export function zeigeKlassenleitung(ziel, { params, neuZeichnen }) {
  const [klId, reiter, gId] = params;
  if (!klId) return uebersicht(ziel, neuZeichnen);
  klassenSeite(ziel, klId, reiter || "liste", gId, neuZeichnen);
}

// =====================================================================
// Übersicht
// =====================================================================
function uebersicht(ziel, neuZeichnen) {
  const sj = angezeigtesSchuljahr();
  if (!sj) return ohneSchuljahr(ziel, "Klassenleitung");
  const z = tresor.daten();
  const klassen = kl.meineKlassen(z, sj.id);
  const archiv = kl.meineKlassen(z, sj.id, { mitArchiv: true }).filter((x) => x.archiviert);
  anhaengen(
    ziel,
    archiv.length
      ? h("section", { class: "karte kl-archiv" }, h("p", { class: "klein leise" }, "Archivierte Klassen (alle Daten erhalten):"), h("div", { class: "chips chips-klein" }, archiv.map((x) => h("a", { class: "chip", href: `#/klassenleitung/${x.id}` }, x.bezeichnung))))
      : null,
    h("div", { class: "seitenkopf" }, ueberschrift("Klassenleitung", "Meine Klassen"), sj.archiviert ? null : knopfHaupt("Klasse", () => klassePopup(sj, null, neuZeichnen), { symbolName: "hinzufuegen" })),
    klassen.length
      ? h(
          "div",
          { class: "kurs-raster" },
          klassen.map((k) => {
            const anzahl = kl.mitglieder(z, k).length;
            const wv = kl.wiedervorlagen(z, heuteIso(), k.id).length;
            return h(
              "a",
              { class: `kurs-karte kf-${k.farbe}`, href: `#/klassenleitung/${k.id}` },
              h("span", { class: "kurs-karte-name" }, k.bezeichnung),
              h("span", { class: "kurs-karte-art" }, `${anzahl} Schülerinnen und Schüler`),
              h("span", { class: "kurs-karte-fuss" }, h("span", {}, k.coLeitung ? `mit ${k.coLeitung}` : ""), wv ? h("span", { class: "ohne-platz-marke" }, wv === 1 ? "1 Wiedervorlage" : `${wv} Wiedervorlagen`) : null)
            );
          })
        )
      : h("section", { class: "karte" }, h("p", {}, "Du hast noch keine Klasse angelegt."), h("p", { class: "klein leise" }, "Die Schülerinnen und Schüler kommen automatisch aus ihrer Klassenangabe in der Schülerverwaltung – du legst keine zweite Liste an."))
  );
}

/** Klasse anlegen oder bearbeiten. */
/** Klasse archivieren bzw. wieder hervorholen – alle Daten bleiben erhalten. */
async function archivieren(k, an) {
  const ok = await speichern((d) => {
    const x = d.klassen.find((y) => y.id === k.id);
    if (x) x.archiviert = an;
  }, an ? "Klasse archiviert" : "Klasse wieder da");
  if (!ok) return;
  meldung(an ? `Klasse ${k.bezeichnung} archiviert – alle Daten bleiben erhalten.` : `Klasse ${k.bezeichnung} ist wieder in der Seitenleiste.`);
  location.hash = an ? "#/klassenleitung" : `#/klassenleitung/${k.id}`;
}

/** „+ Klasse“ aus der Seitenleiste: Pop-up, danach „Wer ist in der Klasse?“. */
export function klasseAnlegen(sj) {
  klassePopup(sj, null, () => {});
}

function klassePopup(sj, k, danach) {
  let z = tresor.daten();
  let rolle = k ? k.rolle || "leitung" : "leitung";
  // Schuljahr (nur beim Anlegen): aktives vorausgewählt
  const jahre = m.schuljahreSortiert(z).filter((x) => !x.archiviert);
  let sjWahl = sj.id;
  const vorhanden = m.klassenImJahr(z, sj.id).filter((b) => !kl.meineKlassen(z, sj.id).some((x) => x.id !== (k && k.id) && kl.gleicheKlasse(x.bezeichnung, b)));
  const popup = oeffnePopup({ kicker: "Klassenleitung", titel: k ? `Klasse ${k.bezeichnung} bearbeiten` : "Neue Klasse" });
  const bez = eingabe("text", k ? k.bezeichnung : "", { placeholder: "z. B. 8A", autocomplete: "off", maxlength: "20" });
  const co = eingabe("text", k ? k.coLeitung : "", { placeholder: "optional", autocomplete: "off", maxlength: "60" });
  let raum = k ? k.raum : null;
  let farbe = k ? k.farbe : m.KURSFARBEN[(kl.meineKlassen(z, sj.id).length * 3) % m.KURSFARBEN.length][0];
  const status = h("p", { class: "klein fehlertext", role: "status" });
  const raeume = aktiveRaeume(z);
  anhaengen(
    popup.koerper,
    h(
      "div",
      { class: "feld" },
      h("span", { class: "feld-name" }, "Klasse"),
      vorhanden.length ? h("div", { class: "chips chips-klein" }, vorhanden.map((b) => h("button", { type: "button", class: "chip", onclick: () => (bez.value = b) }, b))) : null,
      bez,
      h("span", { class: "klein leise" }, k ? "Die Mitglieder ergeben sich aus der Klassenangabe in der Schülerverwaltung." : "Vorhandene Klassen antippen oder eine neue Bezeichnung eintippen.")
    ),
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Deine Rolle"), chipAuswahl(kl.ROLLEN, rolle, (w) => (rolle = w), { klasse: "chips-klein", beschriftung: "Rolle" })),
    !k && jahre.length > 1 ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Schuljahr"), chipAuswahl(jahre.map((x) => [x.id, x.name]), sjWahl, (w) => (sjWahl = w), { klasse: "chips-klein", beschriftung: "Schuljahr" })) : null,
    feld("Kollegin/Kollege (Co- bzw. Klassenleitung)", co),
    raeume.length ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Klassenraum"), chipAuswahl([["", "keiner"], ...raeume.map((r) => [r.id, r.name])], raum || "", (w) => (raum = w || null), { klasse: "chips-klein" })) : null,
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Klassenfarbe"), farbAuswahl(z, sj.id, farbe, (w) => (farbe = w))),
    status
  );
  anhaengen(
    popup.fuss,
    knopfHaupt(k ? "Speichern" : "Klasse anlegen", async () => {
      const b = bez.value.trim();
      if (!b) return (status.textContent = "Bitte eine Klassenbezeichnung eingeben.");
      const zielJahr = k ? sj.id : sjWahl;
      if (kl.meineKlassen(tresor.daten(), zielJahr).some((x) => x.id !== (k && k.id) && kl.gleicheKlasse(x.bezeichnung, b))) return (status.textContent = "Diese Klasse hast du schon angelegt.");
      const neu = k ? null : kl.neueKlasse({ schuljahr: zielJahr, bezeichnung: b, coLeitung: co.value, raum, farbe, angelegt: jetzt().toISOString(), rolle });
      const ok = await speichern((d) => {
        m.pruefeBeschreibbar(d, zielJahr);
        d.klassen = d.klassen || [];
        if (k) Object.assign(d.klassen.find((x) => x.id === k.id), { bezeichnung: b, coLeitung: co.value.trim(), raum, farbe, rolle });
        else d.klassen.push(neu);
      }, k ? "Gespeichert" : "Klasse angelegt");
      if (!ok) return;
      popup.schliessen();
      if (k) danach();
      // Neue Klasse: direkt „Wer ist in der Klasse?“ (überspringbar)
      else location.hash = `#/klassenleitung/${neu.id}/wer`;
    }),
    k ? textlink("Klasse entfernen", () => (popup.schliessen(), klasseEntfernen(k)), { pfeil: false, klasse: "textlink-warnung" }) : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
  if (!k) setTimeout(() => bez.focus(), 50);
}

function klasseEntfernen(k) {
  const z = tresor.daten();
  const gs = kl.gespraecheDerKlasse(z, k.id).length;
  const popup = oeffnePopup({ kicker: "Klassenleitung", titel: `Klasse ${k.bezeichnung} entfernen?` });
  anhaengen(
    popup.koerper,
    h("p", {}, "Die Klasse verschwindet aus deiner Klassenleitung. Die Schülerinnen und Schüler und ihre Klassenangabe bleiben unverändert."),
    gs ? hinweis(`${gs} ${gs === 1 ? "Gesprächsnotiz wird" : "Gesprächsnotizen werden"} mitgelöscht.`, { art: "hinweis-warm" }) : null,
    (z.listen || []).some((l) => l.klasse === k.id) ? hinweis(`Die Abhaklisten der Klasse (${(z.listen || []).filter((l) => l.klasse === k.id).length}) werden mitgelöscht.`, { art: "hinweis-warm" }) : null,
    h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt.")
  );
  const knopf = knopfHaupt("Entfernen", async () => {
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Entfernen einer Klasse");
    } catch (f) {
      protokolliere("Sicherungspunkt", f);
    }
    popup.schliessen();
    speichern((d) => {
      d.klassen = (d.klassen || []).filter((x) => x.id !== k.id);
      d.listen = (d.listen || []).filter((l) => l.klasse !== k.id);
      d.gespraeche = (d.gespraeche || []).filter((g) => g.klasse !== k.id);
    }, "Klasse entfernt", () => (location.hash = "#/klassenleitung"));
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

// =====================================================================
// Klassenseite
// =====================================================================
function klassenSeite(ziel, klId, reiter, gId, neuZeichnen) {
  const z = tresor.daten();
  const k = kl.klasse(z, klId);
  if (!k) return anhaengen(ziel, ueberschrift("Klassenleitung", "Nicht gefunden"), h("div", { class: "karte" }, h("p", {}, "Diese Klasse gibt es nicht (mehr).")));
  // „Wer ist in der Klasse?“ (Nachtrag 09.12.): dieselbe Eingabemaske wie beim Kurs
  if (reiter === "wer" && !m.schuljahr(z, k.schuljahr).archiviert) {
    document.title = `Klasse ${k.bezeichnung} · Grade Garden`;
    return kurslisteMaske(ziel, null, { klasse: k, neu: kl.mitglieder(z, k).length === 0 });
  }
  if (!REITER.some(([r]) => r === reiter)) reiter = "liste";
  const sj = m.schuljahr(z, k.schuljahr);
  const lesen = sj.archiviert;
  const mitglieder = kl.mitglieder(z, k);
  const r = k.raum && raumVon(z, k.raum);
  document.title = `Klasse ${k.bezeichnung} · Grade Garden`;
  const neu = () => {
    const y = window.scrollY;
    neuZeichnen();
    window.scrollTo(0, y);
  };

  anhaengen(
    ziel,
    // Derselbe schlanke Kopf wie auf der Kursseite (Klassenfarbe statt Kursfarbe)
    schlankerKopf({
      farbe: k.farbe,
      titel: `Klasse ${k.bezeichnung}`,
      kicker: "Klassenleitung",
      teile: [`${mitglieder.length} Schüler`, kl.rolleText(k), r ? `Raum ${r.name}` : null, k.coLeitung ? `${k.rolle === "co" ? "Klassenleitung" : "Co-Klassenleitung"}: ${k.coLeitung}` : null, k.archiviert ? "archiviert" : null, lesen ? "archiviert – nur lesen" : null],
      bearbeiten: lesen ? null : () => klassePopup(sj, k, neu),
      bearbeitenText: "Klasse bearbeiten",
      mehr: lesen ? null : (anker) =>
        aktionsMenue(anker, `Klasse ${k.bezeichnung}`, [
          { text: "Klasse bearbeiten", symbolName: "bearbeiten", aktion: () => klassePopup(sj, k, neu) },
          { text: "Wer ist in der Klasse?", symbolName: "schueler", aktion: () => (location.hash = `#/klassenleitung/${k.id}/wer`) },
          k.archiviert
            ? { text: "Wieder hervorholen", symbolName: "archiv", aktion: () => archivieren(k, false) }
            : { text: "Klasse archivieren", symbolName: "archiv", aktion: () => archivieren(k, true) },
        ]),
    }),
    wiedervorlagenBox(z, k, lesen, neu),
    h("nav", { class: "kurs-reiter", "aria-label": "Bereiche der Klasse" }, REITER.map(([rr, text]) => h("a", { href: `#/klassenleitung/${k.id}${rr === "liste" ? "" : "/" + rr}`, class: "kurs-reiter-tab", "aria-current": rr === reiter ? "page" : null }, text)))
  );
  const inhalt = h("div", { class: "kurs-reiter-inhalt" });
  ziel.append(inhalt);
  if (reiter === "liste") klassenliste(inhalt, z, k, mitglieder, lesen, neu);
  if (reiter === "gespraeche") gespraeche(inhalt, z, k, mitglieder, lesen, neu, gId);
  if (reiter === "noten") notenUeberblick(inhalt, z, k, mitglieder, neu);
  if (reiter === "dienste") dienste(inhalt, z, k, mitglieder, lesen, neu);
  if (reiter === "listen") listenBereich(inhalt, { klasse: k.id, farbe: k.farbe, lesen, neu });
}

function wiedervorlagenBox(z, k, lesen, neu) {
  const faellig = kl.wiedervorlagen(z, heuteIso(), k.id);
  if (!faellig.length) return null;
  const namen = (g) => g.personen.map((id) => m.person(z, id)).filter(Boolean).map((p) => m.anzeigeName(p)).join(", ");
  return h(
    "section",
    { class: "karte kl-wiedervorlagen" },
    h("p", { class: "bo-gruppe-titel" }, symbol("uhr"), " Wiedervorlagen"),
    h(
      "ul",
      { class: "liste" },
      faellig.map((g) =>
        h(
          "li",
          {},
          h("span", {}, h("strong", {}, m.datumDeutsch(g.wiedervorlage)), g.wiedervorlage < heuteIso() ? h("small", { class: "leise" }, " · überfällig") : null, h("br"), h("span", { class: "klein" }, `${kl.artText(g.art)} · ${namen(g)}`)),
          h(
            "span",
            { class: "aktionen" },
            textlink("Öffnen", () => (location.hash = `#/klassenleitung/${k.id}/gespraeche/${g.id}`), { pfeil: false, klasse: "textlink-leise" }),
            lesen ? null : textlink("Erledigt", () => speichern((d) => (d.gespraeche.find((x) => x.id === g.id).erledigt = true), "Wiedervorlage erledigt", neu), { pfeil: false, symbolName: "haken" })
          )
        )
      )
    )
  );
}

// =====================================================================
// 1. Klassenliste
// =====================================================================
function klassenliste(ziel, z, k, mitglieder, lesen, neu) {
  const heute = heuteIso();
  // Filter (Nachtrag 09.12.): Geschlecht, Klasse, Merkmale – ändert nichts
  const filter = mk.filterBedienung(z, `klasse:${k.id}`, mitglieder, { sj: m.schuljahr(z, k.schuljahr) }, neu);
  let liste = filter.gefiltert([...mitglieder]);
  if (wahl.nachGeburtstag) liste.sort((a, b) => (kl.tageBisGeburtstag(a, heute) ?? 9999) - (kl.tageBisGeburtstag(b, heute) ?? 9999));
  const geb = (p) => {
    const g = kl.geburtstag(p);
    if (!g) return h("span", { class: "leise" }, "–");
    const bis = kl.tageBisGeburtstag(p, heute);
    return h("span", { class: "kl-geburtstag" }, bis <= 7 ? h("span", { class: "kl-stern", title: bis === 0 ? "Geburtstag heute" : `Geburtstag in ${bis} Tagen`, "aria-label": bis === 0 ? "Geburtstag heute" : `Geburtstag in ${bis} Tagen` }, symbol("stern")) : null, `${String(g.tag).padStart(2, "0")}.${String(g.monat).padStart(2, "0")}.`, h("small", { class: "leise" }, ` · ${kl.alter(p, heute)} J.`));
  };
  const kontakte = (p) => {
    const tel = (nr) => (nr ? h("a", { class: "kl-link", href: `tel:${nr.replace(/[^\d+]/g, "")}` }, symbol("telefon"), nr) : null);
    const mail = (adr) => (adr ? h("a", { class: "kl-link", href: `mailto:${adr}` }, symbol("mail"), adr) : null);
    const leer = !p.telefon && !(p.kontakte || []).length;
    return h(
      "details",
      { class: "kl-kontakte" },
      h("summary", {}, "Kontakte"),
      leer
        ? h("p", { class: "klein leise" }, "Keine Kontakte eingetragen (Schülerseite → Kontakt).")
        : h(
            "div",
            { class: "kl-kontakt-liste" },
            p.telefon ? h("p", {}, h("span", { class: "leise" }, "Selbst: "), tel(p.telefon)) : null,
            (p.kontakte || []).map((c) => h("p", {}, h("strong", {}, c.name || "–"), c.beziehung ? h("span", { class: "leise" }, ` (${c.beziehung})`) : null, " ", tel(c.telefon), " ", mail(c.email)))
          )
    );
  };
  anhaengen(
    ziel,
    h(
      "div",
      { class: "reiter-aktionen kl-leiste" },
      h("label", { class: "haken-zeile klein" }, (() => {
        const c = h("input", { type: "checkbox", checked: wahl.nachGeburtstag, onchange: (e) => ((wahl.nachGeburtstag = e.target.checked), neu()) });
        return [c, h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, "Nach Geburtstag sortieren")];
      })()),
      textlink("PDF", () => listePdfPopup(k, mitglieder), { symbolName: "datei", pfeil: false, klasse: "textlink-leise" }),
      textlink("E-Mail-Verteiler", () => (location.hash = `#/verteiler/klasse/${k.id}`), { symbolName: "mail", pfeil: false, klasse: "textlink-leise" }),
      filter.knopf,
      lesen ? null : knopfHaupt("Schüler", () => schuelerPopup(k, neu), { symbolName: "hinzufuegen" })
    ),
    filter.leiste,
    h(
      "section",
      { class: "karte" },
      liste.length
        ? h(
            "ul",
            { class: "liste kl-liste" },
            liste.map((p) => h("li", {}, h("a", { class: "kl-name", href: `#/schueler/${p.id}` }, h("strong", {}, p.nachname), p.vorname ? `, ${p.vorname}` : ""), geb(p), kontakte(p)))
          )
        : h("p", { class: "liste-leer" }, `Noch niemand mit der Klassenangabe „${k.bezeichnung}“. Tippe auf „Schüler“ oder setze die Klasse in der Schülerverwaltung.`)
    )
  );
}

/** „＋ Schüler“: neue Person mit dieser Klasse anlegen oder vorhandene Person dieser Klasse zuordnen. */
function schuelerPopup(k, danach) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: `Klasse ${k.bezeichnung}`, titel: "Schüler hinzufügen", breit: true });
  let modus = "neu";
  let suche = "";
  const bereich = h("div", { class: "formular" });
  const vorname = eingabe("text", "", { placeholder: "Vorname", autocomplete: "off" });
  const nachname = eingabe("text", "", { placeholder: "Nachname", autocomplete: "off" });
  const geburt = eingabe("date", "");
  const status = h("p", { class: "klein fehlertext", role: "status" });
  function zeichne() {
    const kandidaten = m
      .personenSortiert(z.personen.filter((p) => !kl.gleicheKlasse(m.klasseVon(p, k.schuljahr), k.bezeichnung)))
      .filter((p) => !suche || m.anzeigeName(p).toLocaleLowerCase("de").includes(suche.toLocaleLowerCase("de")))
      .slice(0, 40);
    const sucheFeld = h("input", { type: "search", placeholder: "Name suchen", "aria-label": "Name suchen" });
    sucheFeld.value = suche;
    sucheFeld.addEventListener("input", () => {
      suche = sucheFeld.value;
      zeichne();
      bereich.querySelector('input[type="search"]').focus();
    });
    ersetze(
      bereich,
      chipAuswahl([["neu", "Neue Person anlegen"], ["vorhanden", "Vorhandene Person zuordnen"]], modus, (w) => ((modus = w), zeichne()), { klasse: "chips-klein" }),
      modus === "neu"
        ? [h("div", { class: "formular-zeile" }, feld("Vorname", vorname), feld("Nachname", nachname)), feld("Geburtsdatum (optional)", geburt)]
        : [
            sucheFeld,
            h(
              "ul",
              { class: "liste" },
              kandidaten.map((p) =>
                h(
                  "li",
                  {},
                  h("span", {}, m.listenName(p), h("small", { class: "leise" }, m.klasseVon(p, k.schuljahr) ? ` · bisher ${m.klasseVon(p, k.schuljahr)}` : " · ohne Klasse")),
                  textlink("Zuordnen", () => speichern((d) => m.setzeKlasse(d, p.id, k.schuljahr, k.bezeichnung), `${p.vorname} ist jetzt in ${k.bezeichnung}`, () => (popup.schliessen(), danach())), { pfeil: false })
                )
              )
            ),
            h("p", { class: "klein leise" }, "Die Klassenangabe der Person wird für dieses Schuljahr auf diese Klasse gesetzt – wie in der Schülerverwaltung."),
          ],
      status
    );
  }
  zeichne();
  anhaengen(popup.koerper, bereich);
  anhaengen(
    popup.fuss,
    knopfHaupt("Anlegen", async () => {
      if (modus !== "neu") return popup.schliessen();
      if (!vorname.value.trim() || !nachname.value.trim()) return (status.textContent = "Bitte Vor- und Nachnamen eingeben.");
      const doppelt = m.findeDoppelte(tresor.daten(), { vorname: vorname.value, nachname: nachname.value, geburtsdatum: geburt.value });
      if (doppelt) return (status.textContent = "Diese Person gibt es schon. Wähle „Vorhandene Person zuordnen“.");
      const p = m.neuePerson({ vorname: vorname.value, nachname: nachname.value, klasse: k.bezeichnung, geburtsdatum: geburt.value, sjId: k.schuljahr });
      const ok = await speichern((d) => {
        m.pruefeKursBeschreibbar(d, k);
        d.personen.push(p);
      }, `${p.vorname} angelegt`);
      if (ok) popup.schliessen(), danach();
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** Klassenliste als PDF mit wählbaren Spalten und freien Abhak-Spalten. */
function listePdfPopup(k, mitglieder) {
  const z = tresor.daten();
  const opt = { geburtstag: true, kontakte: false, abhak: 2, titel: ["", "", "", "", "", ""] };
  const popup = oeffnePopup({ kicker: `Klasse ${k.bezeichnung}`, titel: "Klassenliste als PDF" });
  const spalten = h("div", { class: "formular" });
  function zeichne() {
    ersetze(
      spalten,
      schalter("Geburtstag", opt.geburtstag, (an) => (opt.geburtstag = an)),
      schalter("Kontakte der Erziehungsberechtigten", opt.kontakte, (an) => (opt.kontakte = an), { hilfe: "Name und Telefon – Mailadressen stehen nie im PDF." }),
      h("span", { class: "feld-name" }, "Leere Spalten zum Abhaken"),
      chipAuswahl([0, 1, 2, 3, 4, 5, 6].map((x) => [x, String(x)]), opt.abhak, (w) => ((opt.abhak = w), zeichne()), { klasse: "chips-klein" }),
      opt.abhak
        ? h(
            "div",
            { class: "kl-abhak-titel" },
            Array.from({ length: opt.abhak }, (_, i) => {
              const f = eingabe("text", opt.titel[i], { placeholder: `Spalte ${i + 1}, z. B. Elternbrief`, maxlength: "24" });
              f.addEventListener("input", () => (opt.titel[i] = f.value));
              return f;
            })
          )
        : null
    );
  }
  zeichne();
  anhaengen(popup.koerper, hinweis("Die PDF-Datei enthält personenbezogene Angaben und ist nicht verschlüsselt. Speichere sie nur an einem sicheren Ort.", { art: "hinweis-warm" }), spalten, h("p", { class: "klein leise" }, "Im nächsten Schritt siehst du eine Vorschau. Dort wählst du „Drucken“ oder „Als PDF speichern“."));
  anhaengen(
    popup.fuss,
    knopfHaupt("PDF erstellen", () => {
      popup.schliessen();
      const kopf = ["Name", ...(opt.geburtstag ? ["Geburtstag"] : []), ...(opt.kontakte ? ["Erziehungsberechtigte"] : []), ...Array.from({ length: opt.abhak }, (_, i) => opt.titel[i] || "")];
      druckenHoch(
        [
          h("header", { class: "druck-kopf" }, h("div", { class: "titel" }, `Klasse ${k.bezeichnung}`), h("div", { class: "druck-angaben" }, `${mitglieder.length} Schülerinnen und Schüler · Stand ${datumKurz(jetzt())}`)),
          h(
            "table",
            { class: "druck-tabelle kl-druck" },
            h("thead", {}, h("tr", {}, kopf.map((t, i) => h("th", { class: i > (opt.geburtstag ? 1 : 0) + (opt.kontakte ? 1 : 0) ? "abhak" : "" }, t)))),
            h(
              "tbody",
              {},
              mitglieder.map((p) => {
                const g = kl.geburtstag(p);
                return h(
                  "tr",
                  {},
                  h("td", {}, m.listenName(p)),
                  opt.geburtstag ? h("td", {}, g ? `${String(g.tag).padStart(2, "0")}.${String(g.monat).padStart(2, "0")}.` : "") : null,
                  opt.kontakte ? h("td", { class: "kl-druck-kontakt" }, // Elternmails nie im PDF (Nachtrag „Eingabemaske“): nur Name, Beziehung und Telefon
                    (p.kontakte || []).filter((c) => c.name || c.telefon).map((c) => h("div", {}, [c.name, c.beziehung ? `(${c.beziehung})` : "", c.telefon].filter(Boolean).join(" · ")))) : null,
                  Array.from({ length: opt.abhak }, () => h("td", { class: "abhak" }, ""))
                );
              })
            )
          ),
        ],
        "kl-druckbereich",
        "Klassenliste"
      );
    }, { symbolName: "datei" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

// =====================================================================
// 2. Gespräche
// =====================================================================
function gespraeche(ziel, z, k, mitglieder, lesen, neu, gId) {
  const alle = kl.gespraecheDerKlasse(z, k.id);
  const heute = heuteIso();
  const grenze = { alle: null, wochen4: (() => { const d = m.ausIso(heute); d.setDate(d.getDate() - 28); return m.isoDatum(d); })(), halbjahr: null, jahr: null };
  const sj = m.schuljahr(z, k.schuljahr);
  if (wahl.gZeitraum === "halbjahr") grenze.halbjahr = heute >= sj.halbjahr2 ? sj.halbjahr2 : sj.beginn;
  if (wahl.gZeitraum === "jahr") grenze.jahr = sj.beginn;
  const ab = grenze[wahl.gZeitraum] || null;
  const mitGespraech = m.personenSortiert([...new Set(alle.flatMap((g) => g.personen))].map((id) => m.person(z, id)).filter(Boolean));
  if (wahl.gPerson && !mitGespraech.some((p) => p.id === wahl.gPerson)) wahl.gPerson = "";
  const liste = alle.filter((g) => (!wahl.gPerson || g.personen.includes(wahl.gPerson)) && (!ab || g.datum >= ab));
  const name = (id) => {
    const p = m.person(z, id);
    return p ? m.anzeigeName(p) : "(gelöscht)";
  };
  anhaengen(
    ziel,
    h(
      "div",
      { class: "reiter-aktionen kl-leiste" },
      h("p", { class: "klein leise" }, "Vertraulich – erscheint nie in Listen, Sitzplänen oder Feedbackbögen."),
      lesen ? null : knopfHaupt("Gespräch", () => gespraechPopup(k, null, neu), { symbolName: "hinzufuegen" })
    ),
    alle.length
      ? h(
          "div",
          { class: "kl-filter" },
          chipAuswahl([["alle", "Alle"], ["wochen4", "Letzte 4 Wochen"], ["halbjahr", "Dieses Halbjahr"], ["jahr", "Schuljahr"]], wahl.gZeitraum, (w) => ((wahl.gZeitraum = w), neu()), { beschriftung: "Zeitraum", klasse: "chips-klein" }),
          mitGespraech.length > 1 ? chipAuswahl([["", "Alle Personen"], ...mitGespraech.map((p) => [p.id, m.anzeigeName(p)])], wahl.gPerson, (w) => ((wahl.gPerson = w), neu()), { beschriftung: "Person", klasse: "chips-klein" }) : null
        )
      : null,
    liste.length
      ? h(
          "ul",
          { class: "kl-gespraeche" },
          liste.map((g) =>
            h(
              "li",
              { class: "karte kl-gespraech" },
              h(
                "button",
                { type: "button", class: "kl-gespraech-knopf", onclick: () => gespraechPopup(k, g, neu) },
                h("span", { class: "kicker" }, `${m.datumDeutsch(g.datum)} · ${kl.artText(g.art)}`),
                h("strong", {}, g.personen.map(name).join(", ")),
                g.anlass ? h("span", { class: "klein" }, g.anlass) : null,
                g.wiedervorlage ? h("span", { class: "klein leise" }, symbol("uhr"), ` Wiedervorlage ${m.datumDeutsch(g.wiedervorlage)}${g.erledigt ? " · erledigt" : ""}`) : null
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "symbolknopf",
                  "aria-label": "Weitere Aktionen",
                  onclick: (ev) =>
                    aktionsMenue(ev.currentTarget, "Gespräch", [
                      { text: lesen ? "Ansehen" : "Bearbeiten", symbolName: "bearbeiten", aktion: () => gespraechPopup(k, g, neu) },
                      !lesen && g.wiedervorlage && !g.erledigt ? { text: "Wiedervorlage erledigt", symbolName: "haken", aktion: () => speichern((d) => (d.gespraeche.find((x) => x.id === g.id).erledigt = true), "Wiedervorlage erledigt", neu) } : null,
                      { text: "Als PDF …", symbolName: "datei", aktion: () => gespraechPdf(k, g) },
                      lesen ? null : { text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => gespraechLoeschen(g, neu) },
                    ]),
                },
                symbol("mehr")
              )
            )
          )
        )
      : h("section", { class: "karte" }, h("p", { class: "liste-leer" }, alle.length ? "Keine Gespräche für diese Auswahl." : "Noch keine Gesprächsnotizen."))
  );
  // Direkt ein Gespräch öffnen (z. B. aus einer Wiedervorlage)
  if (gId) {
    const g = kl.gespraech(z, gId);
    if (g) setTimeout(() => gespraechPopup(k, g, neu), 30);
  }
}

/** Gespräch anlegen/bearbeiten. Speichern mit „Speichern“; beim Schließen mit Änderungen kommt eine Nachfrage. */
export function gespraechPopup(k, g, danach, vorbelegt = []) {
  const z = tresor.daten();
  const lesen = m.kursNurLesen(z, k);
  const mitglieder = kl.mitglieder(z, k);
  const e = g ? structuredClone(g) : { id: m.neueId(), klasse: k.id, personen: [...vorbelegt], datum: heuteIso(), art: "eltern", teilnehmende: "", anlass: "", inhalt: "", vereinbarungen: "", wiedervorlage: "", erledigt: false, angelegt: jetzt().toISOString() };
  const start = JSON.stringify(e);
  let gespeichert = false;
  const popup = oeffnePopup({
    kicker: `Klasse ${k.bezeichnung} · vertraulich`,
    titel: g ? "Gespräch" : "Neues Gespräch",
    breit: true,
    beimSchliessen: () => {
      if (gespeichert || lesen || JSON.stringify(e) === start) return;
      // Ungespeicherte Änderungen: nachfragen
      const frage = oeffnePopup({ kicker: "Gespräch", titel: "Änderungen speichern?" });
      frage.koerper.append(h("p", {}, "Das Gespräch hat Änderungen, die noch nicht gespeichert sind."));
      anhaengen(frage.fuss, knopfHaupt("Speichern", () => (frage.schliessen(), sichern())), textlink("Verwerfen", () => frage.schliessen(), { pfeil: false, klasse: "textlink-warnung" }));
    },
  });
  const status = h("p", { class: "klein fehlertext", role: "status" });
  const text = (schl, ph) => {
    const t = h("textarea", { rows: "2", "data-wachsen": true, placeholder: ph, disabled: lesen });
    t.value = e[schl] || "";
    t.addEventListener("input", () => (e[schl] = t.value));
    return t;
  };
  const einz = (schl, typ, ph = "") => {
    const f = eingabe(typ, e[schl] || "", { placeholder: ph, disabled: lesen, autocomplete: "off" });
    f.addEventListener("input", () => (e[schl] = f.value));
    f.addEventListener("change", () => (e[schl] = f.value));
    return f;
  };
  const personen = h("div", { class: "chips chips-klein kl-personen" });
  const zeichnePersonen = () =>
    ersetze(
      personen,
      [...mitglieder, ...e.personen.filter((id) => !mitglieder.some((p) => p.id === id)).map((id) => m.person(z, id)).filter(Boolean)].map((p) =>
        h("button", { type: "button", class: "chip", disabled: lesen, "aria-pressed": String(e.personen.includes(p.id)), onclick: () => ((e.personen = e.personen.includes(p.id) ? e.personen.filter((x) => x !== p.id) : [...e.personen, p.id]), zeichnePersonen()) }, m.anzeigeName(p))
      )
    );
  zeichnePersonen();
  anhaengen(
    popup.koerper,
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Person(en)"), personen),
    h("div", { class: "formular-zeile" }, feld("Datum", einz("datum", "date")), feld("Wiedervorlage am (optional)", einz("wiedervorlage", "date"))),
    h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Art"), chipAuswahl(kl.ARTEN, e.art, (w) => (e.art = w), { klasse: "chips-klein", gesperrt: lesen })),
    feld("Teilnehmende", einz("teilnehmende", "text", "z. B. Mutter, Schulsozialarbeit")),
    feld("Anlass", text("anlass", "Worum ging es?")),
    feld("Inhalt / Notizen", text("inhalt", "")),
    feld("Vereinbarungen", text("vereinbarungen", "")),
    g && g.wiedervorlage && !lesen ? schalter("Wiedervorlage erledigt", e.erledigt, (an) => (e.erledigt = an)) : null,
    status
  );
  async function sichern() {
    if (!e.personen.length) {
      status.textContent = "Bitte mindestens eine Person wählen.";
      return false;
    }
    if (!e.datum) {
      status.textContent = "Bitte ein Datum wählen.";
      return false;
    }
    const sauber = { ...e, teilnehmende: e.teilnehmende.trim(), anlass: e.anlass.trim(), inhalt: e.inhalt.trim(), vereinbarungen: e.vereinbarungen.trim(), wiedervorlage: e.wiedervorlage || "", erledigt: e.wiedervorlage ? !!e.erledigt : false };
    const ok = await speichern((d) => {
      m.pruefeKursBeschreibbar(d, k);
      d.gespraeche = [...(d.gespraeche || []).filter((x) => x.id !== sauber.id), sauber];
    }, "Gespräch gespeichert");
    if (ok) {
      gespeichert = true;
      danach();
    }
    return ok;
  }
  anhaengen(
    popup.fuss,
    lesen ? null : knopfHaupt("Speichern", async () => (await sichern()) && popup.schliessen()),
    textlink(lesen ? "Schließen" : "Abbrechen", () => ((gespeichert = true), popup.schliessen()), { pfeil: false, klasse: "textlink-leise" })
  );
}

function gespraechLoeschen(g, neu) {
  const popup = oeffnePopup({ kicker: "Gespräch", titel: "Gesprächsnotiz löschen?" });
  popup.koerper.append(h("p", {}, `Gespräch vom ${m.datumDeutsch(g.datum)} wird gelöscht.`), h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."));
  const knopf = knopfHaupt("Löschen", async () => {
    knopf.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Löschen einer Gesprächsnotiz");
    } catch (f) {
      protokolliere("Sicherungspunkt", f);
    }
    popup.schliessen();
    speichern((d) => (d.gespraeche = d.gespraeche.filter((x) => x.id !== g.id)), "Gespräch gelöscht", neu);
  }, { symbolName: "loeschen" });
  knopf.classList.add("knopf-warnung");
  anhaengen(popup.fuss, knopf, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

function gespraechPdf(k, g) {
  const z = tresor.daten();
  const popup = oeffnePopup({ kicker: "Export", titel: "Gespräch als PDF" });
  anhaengen(popup.koerper, hinweis("Gesprächsnotizen sind vertraulich. Die PDF-Datei ist nicht verschlüsselt – erstelle sie nur, wenn du sie wirklich brauchst, und speichere sie nur an einem sicheren Ort.", { art: "hinweis-warm" }));
  anhaengen(
    popup.fuss,
    knopfHaupt("PDF erstellen", () => {
      popup.schliessen();
      const abschnitt = (titel, t) => (t ? h("section", { class: "fb-abschnitt" }, h("h3", {}, titel), h("p", { class: "kl-druck-text" }, t)) : null);
      druckenHoch(
        h(
          "article",
          { class: "fb-seite" },
          h("header", { class: "druck-kopf" }, h("div", { class: "titel" }, kl.artText(g.art)), h("div", { class: "druck-angaben" }, `Klasse ${k.bezeichnung} · ${m.datumDeutsch(g.datum)} · ${g.personen.map((id) => m.person(z, id)).filter(Boolean).map((p) => m.anzeigeName(p)).join(", ")}`)),
          abschnitt("Teilnehmende", g.teilnehmende),
          abschnitt("Anlass", g.anlass),
          abschnitt("Inhalt / Notizen", g.inhalt),
          abschnitt("Vereinbarungen", g.vereinbarungen),
          g.wiedervorlage ? abschnitt("Wiedervorlage", m.datumDeutsch(g.wiedervorlage)) : null
        ),
        "fb-druck",
        "Gesprächsnotiz"
      );
    }, { symbolName: "datei" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

// =====================================================================
// 3. Noten (nur meine Kurse, zentrale Notenberechnung)
// =====================================================================
function notenUeberblick(ziel, z, k, mitglieder, neu) {
  const sj = m.schuljahr(z, k.schuljahr);
  const zr = wahl.zeitraum || n.zeitraumAm(sj, heuteIso(), { halbjahr: true });
  const ids = new Set(mitglieder.map((p) => p.id));
  const kurse = m.kurseSortiert(m.kurseImJahr(z, sj.id).filter((ku) => m.mitgliedschaften(z, ku.id).some((zu) => ids.has(zu.person))));
  const ergebnisse = new Map(kurse.map((ku) => [ku.id, n.berechneKurs(z, ku.id, zr)]));
  // Nachtrag 15.12.: Verspätungen in MEINEN Kursen im gewählten Zeitraum (keine Fehlzeit, keine Note)
  const [vVon, vBis] = bw.zeitraeume(sj)[zr] || [sj.beginn, sj.ende];
  const vAnzahl = (pid) => bw.verspaetungen(z, kurse.map((ku) => ku.id), pid, vVon, vBis).length;
  // Nachtrag 16.12.: Fehlzeiten über MEINE Kurse im Zeitraum (erfasste Stunden)
  const fzVon = (pid) => fz.ueberKurse(z, kurse.map((ku) => ku.id), pid, vVon, vBis, heuteIso());
  const zelle = (ku, p) => {
    const e = ergebnisse.get(ku.id);
    const r = e.personen.get(p.id);
    if (!r) return { text: "", schwach: false };
    const zeugnis = (zr === "h1" || zr === "h2") && r.zeugnis !== null && r.zeugnis !== undefined;
    const wert = zeugnis ? n.ueberschreibungZahl(e.sekII, r.zeugnis) : r.gesamt.wert;
    if (wert === null || wert === undefined || Number.isNaN(wert)) return { text: "–", schwach: false };
    const schwach = e.sekII ? wert < 5 : Math.round(wert) >= 5;
    return { text: zeugnis ? `${r.zeugnis}${e.sekII ? " P." : ""}` : n.wertKurz(e.sekII, wert, e.halbe), schwach, zeugnis };
  };
  anhaengen(
    ziel,
    h("div", { class: "kl-filter" }, chipAuswahl(n.ZEITRAEUME, zr, (w) => ((wahl.zeitraum = w), neu()), { beschriftung: "Zeitraum", klasse: "chips-klein" })),
    kurse.length && mitglieder.length
      ? h(
          "div",
          { class: "vl-rahmen" },
          h(
            "table",
            { class: "vl-tabelle kl-noten" },
            h("thead", {}, h("tr", {}, h("th", { class: "vl-name" }, "Name"), kurse.map((ku) => h("th", { class: `kl-kurs-kopf kf-${ku.farbe}` }, ku.name)), h("th", {}, "Hinweise"), h("th", { class: "kl-v", title: "Verspätungen in meinen Kursen im Zeitraum (keine Fehlzeit)" }, "V"), h("th", { class: "kl-fz", title: fz.UNTIS_HINWEIS }, "Fehlzeiten"))),
            h(
              "tbody",
              {},
              mitglieder.map((p) => {
                const zellen = kurse.map((ku) => [ku, zelle(ku, p)]);
                const hinweise = zellen.filter(([, x]) => x.schwach).length;
                return h(
                  "tr",
                  {},
                  h("th", { class: "vl-name", scope: "row" }, h("a", { href: `#/schueler/${p.id}` }, m.listenName(p))),
                  zellen.map(([ku, x]) =>
                    h(
                      "td",
                      {},
                      x.text
                        ? h("button", { type: "button", class: "vl-zelle", title: "Schülerseite mit diesem Kurs", onclick: () => (kursVorwaehlen(p.id, ku.id), (location.hash = `#/schueler/${p.id}`)) }, x.zeugnis ? h("strong", {}, x.text) : x.text, x.schwach ? h("span", { class: "kl-hinweis", title: "Note 5 oder schlechter", "aria-label": "Hinweis: Note 5 oder schlechter" }, " !") : null)
                        : ""
                    )
                  ),
                  h("td", { class: "kl-hinweise" }, hinweise ? `Hinweis: ${hinweise}` : ""),
                  h("td", { class: "kl-v" }, String(vAnzahl(p.id) || "")),
                  (() => {
                    const r = fzVon(p.id);
                    return h("td", { class: "kl-fz" }, r.gehalten ? fz.prozent(r.quote) : "", fehlzeitSymbol(r, { name: `${p.vorname} ${p.nachname}`, zeitraum: zr }));
                  })()
                );
              })
            )
          )
        )
      : h("section", { class: "karte" }, h("p", { class: "liste-leer" }, "Keine deiner Kurse mit Mitgliedern dieser Klasse.")),
    h("p", { class: "klein leise" }, "Es werden nur Fächer angezeigt, die du selbst unterrichtest. Fett = festgelegte Zeugnisnote. ! = Note 5 oder schlechter. V = Verspätungen in deinen Kursen (keine Fehlzeit). Fehlzeiten = „fehlt“ in erfassten Stunden deiner Kurse – maßgeblich ist Untis. Zelle antippen öffnet die Schülerseite mit diesem Kurs.")
  );
}

// =====================================================================
// 4. Dienste
// =====================================================================
const VORSCHLAEGE = ["Klassenbuch", "Tafel", "Ordnung", "Fegen", "Blumen"];

function dienste(ziel, z, k, mitglieder, lesen, neu) {
  const d = k.dienste || { liste: [] };
  const namen = anzeigeNamen(mitglieder);
  const nameVon = (p) => namen.get(p.id) || m.anzeigeName(p);
  const diese = kl.montagVon(heuteIso());
  const naechste = (() => {
    const x = m.ausIso(diese);
    x.setDate(x.getDate() + 7);
    return m.isoDatum(x);
  })();
  const setze = (fn, text) => speichern((dd) => kl.dienstSetzen(dd, k.id, (dienste) => {
    if (!dienste.start) dienste.start = diese;
    fn(dienste);
  }), text, neu);

  const wocheKarte = (titel, montag) => {
    const e = kl.einteilung(z, k, montag);
    const bis = (() => {
      const x = m.ausIso(montag);
      x.setDate(x.getDate() + 4);
      return m.isoDatum(x);
    })();
    return h(
      "section",
      { class: "karte kl-woche" },
      ueberschrift(`${m.tagMonat(montag)}–${m.tagMonat(bis)}`, titel, "h2"),
      e.pausiert
        ? h("p", { class: "leise" }, "Ferien – der Wechsel pausiert.")
        : d.liste && d.liste.length
          ? h(
              "ul",
              { class: "liste" },
              e.dienste.map((x) =>
                h(
                  "li",
                  {},
                  h("span", {}, h("strong", {}, x.dienst.name)),
                  h("span", { class: "wert" }, x.personen.map(nameVon).join(" und ") || "–", x.getauscht ? h("small", { class: "leise" }, " · getauscht") : null),
                  lesen ? null : textlink(x.getauscht ? "ändern" : "tauschen", () => tauschPopup(k, montag, x, mitglieder, nameVon, setze), { pfeil: false, klasse: "textlink-leise" })
                )
              )
            )
          : h("p", { class: "klein leise" }, "Noch keine Dienste angelegt.")
    );
  };

  anhaengen(
    ziel,
    h("div", { class: "reiter-aktionen kl-leiste" }, d.liste && d.liste.length ? textlink("PDF Dienstplan", () => dienstplanPdf(k, nameVon), { symbolName: "datei", pfeil: false, klasse: "textlink-leise" }) : null),
    h("div", { class: "ng-karten" }, wocheKarte("Diese Woche", diese), wocheKarte("Nächste Woche", naechste)),
    h(
      "section",
      { class: "karte" },
      ueberschrift("Einstellungen", "Dienste", "h2"),
      (d.liste || []).length
        ? h(
            "ul",
            { class: "liste" },
            d.liste.map((x) =>
              h(
                "li",
                {},
                h("span", {}, x.name),
                h(
                  "span",
                  { class: "aktionen" },
                  chipAuswahl([[1, "1 Person"], [2, "2 Personen"]], Number(x.anzahl) || 1, (w) => setze((ds) => (ds.liste.find((y) => y.id === x.id).anzahl = w), "Gespeichert"), { klasse: "chips-klein", gesperrt: lesen }),
                  lesen ? null : h("button", { type: "button", class: "symbolknopf", "aria-label": `Dienst ${x.name} entfernen`, onclick: () => setze((ds) => (ds.liste = ds.liste.filter((y) => y.id !== x.id)), "Dienst entfernt") }, symbol("schliessen"))
                )
              )
            )
          )
        : h("p", { class: "liste-leer" }, "Noch keine Dienste."),
      lesen
        ? null
        : h(
            "div",
            { class: "chips chips-klein" },
            VORSCHLAEGE.filter((v) => !(d.liste || []).some((x) => x.name === v)).map((v) => h("button", { type: "button", class: "chip", onclick: () => setze((ds) => ds.liste.push({ id: m.neueId(), name: v, anzahl: 1 }), `Dienst „${v}“ angelegt`) }, `＋ ${v}`)),
            h("button", { type: "button", class: "chip", onclick: () => eigenerDienst(setze) }, "＋ eigener Dienst")
          ),
      h("span", { class: "feld-name" }, "Wechsel"),
      chipAuswahl([[1, "wöchentlich"], [2, "alle 2 Wochen"]], Number(d.wechsel) || 1, (w) => setze((ds) => (ds.wechsel = w), "Gespeichert"), { klasse: "chips-klein", gesperrt: lesen }),
      h("p", { class: "klein leise" }, "In den Ferien pausiert der Wechsel."),
      h("span", { class: "feld-name" }, "Reihenfolge"),
      h(
        "div",
        { class: "aktionen" },
        chipAuswahl([["alpha", "alphabetisch"], ["gemischt", "zufällig gemischt"]], d.reihenfolge || "alpha", (w) => setze((ds) => {
          ds.reihenfolge = w;
          if (w === "gemischt") ds.gemischt = mischen(mitglieder.map((p) => p.id));
        }, w === "gemischt" ? "Einmal gemischt – die Reihenfolge bleibt jetzt fest" : "Alphabetisch"), { klasse: "chips-klein", gesperrt: lesen }),
        !lesen && d.reihenfolge === "gemischt" ? textlink("neu mischen", () => setze((ds) => (ds.gemischt = mischen(mitglieder.map((p) => p.id))), "Neu gemischt"), { pfeil: false, klasse: "textlink-leise" }) : null
      ),
      h("span", { class: "feld-name" }, "Von Diensten ausgenommen"),
      h(
        "div",
        { class: "chips chips-klein" },
        mitglieder.map((p) => h("button", { type: "button", class: "chip", disabled: lesen, "aria-pressed": String((d.ausgenommen || []).includes(p.id)), onclick: () => setze((ds) => (ds.ausgenommen = (ds.ausgenommen || []).includes(p.id) ? ds.ausgenommen.filter((x) => x !== p.id) : [...(ds.ausgenommen || []), p.id]), "Gespeichert") }, nameVon(p)))
      )
    )
  );
}

function mischen(ids) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function eigenerDienst(setze) {
  const popup = oeffnePopup({ kicker: "Dienste", titel: "Eigener Dienst" });
  const f = eingabe("text", "", { placeholder: "z. B. Fenster", maxlength: "30" });
  const ok = () => f.value.trim() && (popup.schliessen(), setze((ds) => ds.liste.push({ id: m.neueId(), name: f.value.trim(), anzahl: 1 }), "Dienst angelegt"));
  f.addEventListener("keydown", (e) => e.key === "Enter" && ok());
  popup.koerper.append(f);
  anhaengen(popup.fuss, knopfHaupt("Anlegen", ok), textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
  setTimeout(() => f.focus(), 50);
}

/** Tausch für genau eine Woche (die weitere Reihenfolge bleibt unverändert). */
function tauschPopup(k, montag, eintrag, mitglieder, nameVon, setze) {
  const anzahl = Number(eintrag.dienst.anzahl) || 1;
  let gewaehlt = eintrag.personen.map((p) => p.id);
  const popup = oeffnePopup({ kicker: `${eintrag.dienst.name} · Woche ab ${m.tagMonat(montag)}`, titel: "Tauschen" });
  const chips = h("div", { class: "chips chips-klein" });
  const zeichne = () =>
    ersetze(
      chips,
      mitglieder.map((p) =>
        h("button", { type: "button", class: "chip", "aria-pressed": String(gewaehlt.includes(p.id)), onclick: () => ((gewaehlt = gewaehlt.includes(p.id) ? gewaehlt.filter((x) => x !== p.id) : [...gewaehlt, p.id].slice(-anzahl)), zeichne()) }, nameVon(p))
      )
    );
  zeichne();
  anhaengen(popup.koerper, h("p", { class: "klein leise" }, `${anzahl === 1 ? "Eine Person" : "Zwei Personen"} wählen. Gilt nur für diese Woche – danach geht es in der gewohnten Reihenfolge weiter.`), chips);
  anhaengen(
    popup.fuss,
    knopfHaupt("Übernehmen", () => {
      if (gewaehlt.length !== anzahl) return meldung(anzahl === 1 ? "Bitte eine Person wählen." : "Bitte zwei Personen wählen.");
      popup.schliessen();
      setze((ds) => (ds.tausch = { ...(ds.tausch || {}), [montag]: { ...((ds.tausch || {})[montag] || {}), [eintrag.dienst.id]: gewaehlt } }), "Für diese Woche getauscht");
    }),
    eintrag.getauscht
      ? textlink("Tausch zurücknehmen", () => {
          popup.schliessen();
          setze((ds) => {
            const w = { ...((ds.tausch || {})[montag] || {}) };
            delete w[eintrag.dienst.id];
            ds.tausch = { ...(ds.tausch || {}), [montag]: w };
            if (!Object.keys(w).length) delete ds.tausch[montag];
          }, "Tausch zurückgenommen");
        }, { pfeil: false, klasse: "textlink-leise" })
      : null,
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** Dienstplan als PDF (6 Wochen im Voraus) – nur Kurznamen, keine weiteren Daten. */
function dienstplanPdf(k, nameVon) {
  const popup = oeffnePopup({ kicker: `Klasse ${k.bezeichnung}`, titel: "Dienstplan als PDF" });
  let wochen = 6;
  anhaengen(popup.koerper, h("p", { class: "klein" }, "Zum Aushängen: Es stehen nur Vornamen bzw. Kurznamen darauf, keine weiteren Daten."), h("span", { class: "feld-name" }, "Wochen"), chipAuswahl([[4, "4"], [6, "6"], [8, "8"], [12, "12"]], wochen, (w) => (wochen = w), { klasse: "chips-klein" }), h("p", { class: "klein leise" }, "Die PDF-Datei ist nicht verschlüsselt."));
  anhaengen(
    popup.fuss,
    knopfHaupt("PDF erstellen", () => {
      popup.schliessen();
      const z = tresor.daten();
      const kk = kl.klasse(z, k.id);
      let montag = kl.montagVon(heuteIso());
      const zeilen = [];
      for (let i = 0; i < wochen; i++) {
        const e = kl.einteilung(z, kk, montag);
        const bis = m.ausIso(montag);
        bis.setDate(bis.getDate() + 4);
        zeilen.push(h("tr", {}, h("td", {}, `${m.tagMonat(montag)}–${m.tagMonat(m.isoDatum(bis))}`), e.dienste.map((x) => h("td", {}, e.pausiert ? "Ferien" : x.personen.map(nameVon).join(", ")))));
        const n7 = m.ausIso(montag);
        n7.setDate(n7.getDate() + 7);
        montag = m.isoDatum(n7);
      }
      druckenHoch(
        [
          h("header", { class: "druck-kopf" }, h("div", { class: "titel" }, "Klassendienste"), h("div", { class: "druck-angaben" }, `Klasse ${kk.bezeichnung}`)),
          h("table", { class: "druck-tabelle kl-dienstplan" }, h("thead", {}, h("tr", {}, h("th", {}, "Woche"), kk.dienste.liste.map((x) => h("th", {}, x.name)))), h("tbody", {}, zeilen)),
        ],
        "kl-druckbereich",
        "Klassendienste"
      );
    }, { symbolName: "datei" }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}
