// „Regeln & Wünsche“ eines Kurses (#/sitzregeln/<Kurs>) und der Wünsche-Modus (#/sitzregeln/<Kurs>/wuensche).
// Sensibel: erscheint nur hier, in der Historie und als Hinweis im Sitzplan-Editor – nie auf dem Sitzplan,
// in der Schnellbewertung, in Listen oder PDFs. Jede Änderung wird sofort gespeichert.
import { h, ersetze, anhaengen, ueberschrift, knopfHaupt, textlink, hinweis, chipAuswahl, schalter } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as sr from "../speicher/sitzregeln.js";
import { raeumeDesKurses, raumFuerKurs } from "../speicher/sitzplan.js";
import { raum as raumVon } from "../speicher/raeume.js";
import { sitzplanAnsicht, raumAlsErgebnis } from "./sitzplanansicht.js";

const wunschModus = { index: 0, kurs: null };
tresor.beiSperre(() => Object.assign(wunschModus, { index: 0, kurs: null }));

export function zeigeSitzregeln(ziel, { params, neuZeichnen }) {
  const [kursId, modus] = params;
  const z = tresor.daten();
  const kurs = m.kurs(z, kursId);
  if (!kurs) return anhaengen(ziel, ueberschrift("Regeln & Wünsche", "Nicht gefunden"));
  document.title = `Regeln & Wünsche ${kurs.name} · Noten-App`;
  if (modus === "wuensche") return wuenscheModus(ziel, kurs, neuZeichnen);
  regelnSeite(ziel, kurs, neuZeichnen);
}

/** Speichern mit kurzer Meldung (eine Speicherung pro Änderung). */
async function aendern(fn, text, danach) {
  try {
    const ok = await tresor.aendern((d) => void fn(d));
    if (ok && text) meldung(text);
    if (danach) danach();
    return true;
  } catch (fehler) {
    protokolliere("Sitzregeln", fehler); // ohne Namen oder Regelinhalte
    meldung("Das hat nicht geklappt.", { fehler: true });
    return false;
  }
}

const lesbar = (z, kurs) => !m.schuljahr(z, kurs.schuljahr).archiviert;

// =====================================================================
// Übersicht der Regeln und Wünsche
// =====================================================================
function regelnSeite(ziel, kurs, neuZeichnen) {
  const z = tresor.daten();
  const darf = lesbar(z, kurs);
  const neu = () => {
    const y = window.scrollY;
    neuZeichnen();
    window.scrollTo(0, y);
  };
  const liste = sr.regelnFuer(z, kurs.id);
  const namen = sr.kurzNamen(z, liste.flatMap((x) => x.regel.personen));
  const wider = sr.widersprueche(z, kurs.id);
  anhaengen(
    ziel,
    h(
      "div",
      { class: "aktionen" },
      textlink("Zum Sitzplan", () => (location.hash = `#/sitzplan/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" }),
      textlink("Historie", () => (location.hash = `#/sitzhistorie/${kurs.id}`), { pfeil: false, klasse: "textlink-leise" })
    ),
    h("div", { class: "seitenkopf" }, ueberschrift(`${kurs.name} · Sitzplan`, "Regeln & Wünsche"), darf ? knopfHaupt("Regel", () => regelPopup(kurs, null, neu), { symbolName: "hinzufuegen" }) : null),
    h("p", { class: "klein leise" }, "Vertraulich: Regeln und Wünsche erscheinen nie auf dem Sitzplan, in der Schnellbewertung, in Listen oder PDFs. Sie werden nur beim Sitzplan-Vorschlag und als Hinweis im Editor genutzt."),
    wider.length ? hinweis(h("div", {}, h("strong", {}, "Widersprüche:"), h("ul", { class: "sr-wider" }, wider.map((t) => h("li", {}, t)))), { art: "hinweis-butter" }) : null
  );
  for (const [ebene, titel, unter] of sr.EBENEN.slice(0, 2)) {
    const regeln = liste.filter((x) => x.ebene === ebene);
    ziel.append(
      h(
        "section",
        { class: "karte" },
        ueberschrift(unter, titel, "h2"),
        regeln.length
          ? h(
              "ul",
              { class: "liste sr-liste" },
              regeln.map(({ regel: r, zustand, uebergreifend }) =>
                h(
                  "li",
                  { class: zustand !== "aktiv" ? "sr-ruht" : "" },
                  h(
                    "span",
                    { class: "sr-text" },
                    sr.regelText(z, r, namen),
                    r.kurs === null ? h("small", { class: "leise" }, " · in allen Kursen, in denen beide sind") : null,
                    zustand === "inaktiv" ? h("small", { class: "leise" }, " · inaktiv (jemand ist nicht mehr im Kurs)") : zustand === "aus" ? h("small", { class: "leise" }, " · ausgeschaltet") : null
                  ),
                  darf && zustand !== "inaktiv"
                    ? h(
                        "label",
                        { class: "sr-schalter", title: "Regel an/aus" },
                        h("input", { type: "checkbox", role: "switch", checked: r.aktiv !== false, "aria-label": "Regel aktiv", onchange: (e) => aendern((d) => (d.sitzregeln.find((x) => x.id === r.id).aktiv = e.target.checked), e.target.checked ? "Regel eingeschaltet" : "Regel ausgeschaltet", neu) }),
                        h("span", { class: "schalter", "aria-hidden": "true" })
                      )
                    : null,
                  darf
                    ? h(
                        "button",
                        {
                          type: "button",
                          class: "symbolknopf",
                          "aria-label": "Regel bearbeiten oder löschen",
                          onclick: (ev) =>
                            aktionsMenue(ev.currentTarget, "Regel", [
                              { text: "Bearbeiten", symbolName: "bearbeiten", aktion: () => regelPopup(kurs, r, neu) },
                              { text: "Löschen", symbolName: "loeschen", warnung: true, aktion: () => regelLoeschen(r, neu) },
                            ]),
                        },
                        symbol("mehr")
                      )
                    : null
                )
              )
            )
          : h("p", { class: "liste-leer" }, ebene === "hart" ? "Noch keine harten Regeln." : "Noch keine Empfehlungen.")
      )
    );
  }
  // Wünsche
  const w = sr.wuenscheFuer(z, kurs.id);
  const mit = m.personenSortiert(m.mitgliederVon(z, kurs.id)).filter((p) => w[p.id]);
  const wn = sr.kurzNamen(z, m.mitgliederVon(z, kurs.id).map((p) => p.id));
  ziel.append(
    h(
      "section",
      { class: "karte" },
      h(
        "div",
        { class: "karten-kopf" },
        ueberschrift(sr.EBENEN[2][2], sr.EBENEN[2][1], "h2"),
        darf ? h("div", { class: "aktionen" }, textlink("Wünsche eintragen", () => ((wunschModus.index = 0), (location.hash = `#/sitzregeln/${kurs.id}/wuensche`)), { symbolName: "bearbeiten" })) : null
      ),
      mit.length
        ? h(
            "ul",
            { class: "liste sr-liste" },
            mit.map((p) =>
              h(
                "li",
                { class: w[p.id].aus ? "sr-ruht" : "" },
                h(
                  "span",
                  { class: "sr-text" },
                  h("strong", {}, wn.get(p.id)),
                  w[p.id].wuensche.length ? ` wünscht sich: ${w[p.id].wuensche.map((q) => wn.get(q) + (sr.gegenseitig(z, kurs.id, p.id, q) ? " (gegenseitig)" : "")).join(", ")}` : "",
                  w[p.id].aus ? h("small", { class: "leise" }, " · Wünsche werden nicht berücksichtigt") : null
                )
              )
            )
          )
        : h("p", { class: "liste-leer" }, "Noch keine Wünsche eingetragen."),
      darf && Object.keys(w).length ? h("div", { class: "aktionen" }, textlink("Alle Wünsche zurücksetzen", () => wuenscheZuruecksetzen(kurs, neu), { pfeil: false, klasse: "textlink-warnung" })) : null
    )
  );
}

function regelLoeschen(r, danach) {
  const popup = oeffnePopup({ kicker: "Regel", titel: "Regel löschen?" });
  popup.koerper.append(h("p", {}, sr.regelText(tresor.daten(), r)), h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."));
  const k = knopfHaupt("Löschen", async () => {
    k.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Löschen einer Sitzregel");
    } catch (f) {
      protokolliere("Sicherungspunkt", f);
    }
    popup.schliessen();
    aendern((d) => (d.sitzregeln = d.sitzregeln.filter((x) => x.id !== r.id)), "Regel gelöscht", danach);
  }, { symbolName: "loeschen" });
  k.classList.add("knopf-warnung");
  anhaengen(popup.fuss, k, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

function wuenscheZuruecksetzen(kurs, danach) {
  const popup = oeffnePopup({ kicker: kurs.name, titel: "Alle Wünsche zurücksetzen?" });
  popup.koerper.append(h("p", {}, "Alle Sitzwünsche dieses Kurses werden gelöscht (auch „Wünsche nicht berücksichtigen“)."), h("p", { class: "klein leise" }, "Vorher wird automatisch ein Sicherungspunkt angelegt."));
  const k = knopfHaupt("Zurücksetzen", async () => {
    k.disabled = true;
    try {
      await tresor.sicherungspunktAnlegen("Vor dem Zurücksetzen der Sitzwünsche");
    } catch (f) {
      protokolliere("Sicherungspunkt", f);
    }
    popup.schliessen();
    aendern((d) => {
      d.sitzwuensche = { ...(d.sitzwuensche || {}) };
      delete d.sitzwuensche[kurs.id];
    }, "Alle Wünsche zurückgesetzt", danach);
  }, { symbolName: "loeschen" });
  k.classList.add("knopf-warnung");
  anhaengen(popup.fuss, k, textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" }));
}

// =====================================================================
// Regel anlegen / bearbeiten
// =====================================================================
export function regelPopup(kurs, regel, danach = () => {}, vorlage = null) {
  const z = tresor.daten();
  const entwurf = regel ? structuredClone(regel) : { id: m.neueId(), art: (vorlage && vorlage.art) || "nichtNeben", personen: (vorlage && vorlage.personen) || [], kurs: kurs.id, optionen: (vorlage && vorlage.optionen) || {}, aktiv: true, angelegt: jetzt().toISOString() };
  const popup = oeffnePopup({ kicker: kurs.name, titel: regel ? "Regel bearbeiten" : "Neue Regel", breit: true });
  const mitglieder = m.personenSortiert(m.mitgliederVon(z, kurs.id));
  const namen = sr.kurzNamen(z, mitglieder.map((p) => p.id));
  let suche = "";
  const bereich = h("div", { class: "formular" });
  const status = h("p", { class: "klein fehlertext", role: "status" });

  function raumWahl() {
    const raeume = raeumeDesKurses(z, kurs);
    const std = raumFuerKurs(z, kurs, m.isoDatum(jetzt()));
    if (!entwurf.optionen.raum) entwurf.optionen.raum = std || (raeume[0] && raeume[0].id) || null;
    const r = entwurf.optionen.raum && raumVon(z, entwurf.optionen.raum);
    return h(
      "div",
      { class: "feld" },
      h("span", { class: "feld-name" }, "Platz antippen"),
      raeume.length > 1 ? chipAuswahl(raeume.map((x) => [x.id, x.name]), entwurf.optionen.raum, (w) => ((entwurf.optionen.raum = w), (entwurf.optionen.platz = null), zeichne()), { klasse: "chips-klein" }) : null,
      r
        ? h("div", { class: "sr-raum" }, sitzplanAnsicht(raumAlsErgebnis(r), { modus: "anzeige", hervorheben: entwurf.optionen.platz, beiPlatzTipp: (p) => ((entwurf.optionen.platz = p.id), zeichne()), maxZelle: 44 }))
        : h("p", { class: "klein leise" }, "Für diesen Kurs ist noch kein Raum festgelegt.")
    );
  }

  function zeichne() {
    const art = sr.ARTEN[entwurf.art];
    const anzahl = art.paar ? 2 : 1;
    entwurf.personen = entwurf.personen.slice(0, anzahl);
    const gefiltert = mitglieder.filter((p) => !suche || m.anzeigeName(p).toLocaleLowerCase("de").includes(suche.toLocaleLowerCase("de")));
    const sucheFeld = h("input", { type: "search", placeholder: "Name suchen", "aria-label": "Name suchen", autocomplete: "off" });
    sucheFeld.value = suche;
    sucheFeld.addEventListener("input", () => {
      suche = sucheFeld.value;
      const pos = sucheFeld.selectionStart;
      zeichne();
      const neuFeld = bereich.querySelector('input[type="search"]');
      neuFeld.focus();
      neuFeld.setSelectionRange(pos, pos);
    });
    const zusatz = entwurf.kurs === null || art.paar ? null : null;
    const wider = sr.widersprueche(z, kurs.id, entwurf.personen.length === anzahl ? { ...entwurf, aktiv: true } : null).filter((t) => entwurf.personen.some((p) => t.includes(namen.get(p) || "§")));
    ersetze(
      bereich,
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, "Regelart"),
        ...sr.EBENEN.slice(0, 2).map(([ebene, titel]) =>
          h(
            "div",
            { class: "sr-arten" },
            h("small", { class: "leise" }, titel),
            h(
              "div",
              { class: "chips chips-klein" },
              Object.entries(sr.ARTEN)
                .filter(([, a]) => a.ebene === ebene)
                .map(([k, a]) => h("button", { type: "button", class: "chip", "aria-pressed": String(entwurf.art === k), onclick: () => ((entwurf.art = k), (entwurf.optionen = {}), (entwurf.kurs = kurs.id), zeichne()) }, a.name))
            )
          )
        )
      ),
      h(
        "div",
        { class: "feld" },
        h("span", { class: "feld-name" }, anzahl === 2 ? "Zwei Personen wählen" : "Person wählen"),
        sucheFeld,
        h(
          "div",
          { class: "chips chips-klein sr-personen" },
          gefiltert.map((p) =>
            h(
              "button",
              {
                type: "button",
                class: "chip",
                "aria-pressed": String(entwurf.personen.includes(p.id)),
                onclick: () => {
                  if (entwurf.personen.includes(p.id)) entwurf.personen = entwurf.personen.filter((x) => x !== p.id);
                  else entwurf.personen = anzahl === 1 ? [p.id] : [...entwurf.personen, p.id].slice(-2);
                  zeichne();
                },
              },
              m.anzeigeName(p)
            )
          )
        )
      ),
      entwurf.art === "nichtNeben" ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Wie streng?"), chipAuswahl(sr.STUFEN, entwurf.optionen.stufe || "neben", (w) => ((entwurf.optionen.stufe = w), zeichne()), { klasse: "chips-klein" })) : null,
      entwurf.art === "vorne" ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Vorne heißt"), chipAuswahl([[1, "erste Reihe"], [2, "vordere 2 Reihen"]], entwurf.optionen.reihen || 1, (w) => (entwurf.optionen.reihen = w), { klasse: "chips-klein" })) : null,
      entwurf.art === "moeglichstVorne" ? chipAuswahl([["vorne", "möglichst vorne"], ["nichtHinten", "möglichst nicht hinten"]], entwurf.optionen.wie || "vorne", (w) => (entwurf.optionen.wie = w), { klasse: "chips-klein" }) : null,
      entwurf.art === "rand" ? chipAuswahl([["rand", "möglichst am Rand"], ["keineGruppe", "möglichst nicht in einer Tischgruppe"]], entwurf.optionen.wie || "rand", (w) => (entwurf.optionen.wie = w), { klasse: "chips-klein" }) : null,
      entwurf.art === "festerPlatz" ? raumWahl() : null,
      art.paar ? h("div", { class: "feld" }, h("span", { class: "feld-name" }, "Gilt"), chipAuswahl([["kurs", `nur in ${kurs.name}`], ["alle", "in allen meinen Kursen, in denen beide sind"]], entwurf.kurs === null ? "alle" : "kurs", (w) => (entwurf.kurs = w === "alle" ? null : kurs.id), { klasse: "chips-klein" })) : null,
      wider.length ? hinweis(h("div", {}, h("strong", {}, "Achtung, Widerspruch: "), wider.join(" ")), { art: "hinweis-butter" }) : null,
      zusatz
    );
  }
  zeichne();
  anhaengen(popup.koerper, bereich, status);
  anhaengen(
    popup.fuss,
    knopfHaupt("Speichern", async () => {
      const anzahl = sr.ARTEN[entwurf.art].paar ? 2 : 1;
      if (entwurf.personen.length !== anzahl) return (status.textContent = anzahl === 2 ? "Bitte zwei Personen wählen." : "Bitte eine Person wählen.");
      if (entwurf.art === "festerPlatz" && !entwurf.optionen.platz) return (status.textContent = "Bitte einen Platz antippen.");
      const ok = await aendern((d) => {
        d.sitzregeln = [...(d.sitzregeln || []).filter((x) => x.id !== entwurf.id), entwurf];
      }, regel ? "Regel gespeichert" : "Regel angelegt");
      if (ok) popup.schliessen(), danach();
    }),
    textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
  );
}

/** Schnell eine Regel „nicht nebeneinander“ anlegen (z. B. aus einer Paarbewertung). */
export function nichtNebenAnlegen(kursId, a, b, danach) {
  return aendern((d) => {
    d.sitzregeln = [...(d.sitzregeln || []), { id: m.neueId(), art: "nichtNeben", personen: [a, b], kurs: kursId, optionen: { stufe: "neben" }, aktiv: true, angelegt: jetzt().toISOString() }];
  }, "Regel angelegt: nicht nebeneinander", danach);
}

// =====================================================================
// Wünsche eintragen – Person für Person
// =====================================================================
function wuenscheModus(ziel, kurs, neuZeichnen) {
  const z0 = tresor.daten();
  const personen = m.personenSortiert(m.mitgliederVon(z0, kurs.id));
  if (wunschModus.kurs !== kurs.id) Object.assign(wunschModus, { kurs: kurs.id, index: 0 });
  const bereich = h("section", { class: "karte sr-wunsch" });
  anhaengen(
    ziel,
    h("div", { class: "aktionen" }, textlink("Zu Regeln & Wünsche", () => (location.hash = `#/sitzregeln/${kurs.id}`), { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    ueberschrift(`${kurs.name} · Sitzwünsche`, "Wünsche eintragen"),
    h("p", { class: "klein leise" }, "Pro Person bis zu 3 Wunschnachbarn antippen. Gespeichert wird sofort. Gegenseitige Wünsche werden etwas stärker berücksichtigt."),
    bereich
  );
  if (!personen.length) return ersetze(bereich, h("p", {}, "Niemand im Kurs."));
  const namen = sr.kurzNamen(z0, personen.map((p) => p.id));

  function zeichne() {
    const z = tresor.daten();
    wunschModus.index = Math.max(0, Math.min(wunschModus.index, personen.length - 1));
    const p = personen[wunschModus.index];
    const eintrag = sr.wuenscheFuer(z, kurs.id)[p.id] || { wuensche: [], aus: false };
    ersetze(
      bereich,
      h(
        "div",
        { class: "fb-blaettern" },
        h("button", { type: "button", class: "symbolknopf", "aria-label": "Vorherige Person", disabled: wunschModus.index === 0, onclick: () => ((wunschModus.index -= 1), zeichne()) }, symbol("links")),
        h("div", { class: "fb-blaettern-name" }, h("strong", { class: "sr-wunsch-name" }, m.anzeigeName(p)), h("span", { class: "klein leise" }, ` ${wunschModus.index + 1} von ${personen.length} · ${eintrag.wuensche.length} von 3 gewählt`)),
        h("button", { type: "button", class: "symbolknopf", "aria-label": "Nächste Person", disabled: wunschModus.index >= personen.length - 1, onclick: () => ((wunschModus.index += 1), zeichne()) }, symbol("rechts"))
      ),
      h(
        "div",
        { class: "chips sr-personen" },
        personen
          .filter((q) => q.id !== p.id)
          .map((q) =>
            h(
              "button",
              {
                type: "button",
                class: "chip",
                "aria-pressed": String(eintrag.wuensche.includes(q.id)),
                onclick: () => {
                  const drin = eintrag.wuensche.includes(q.id);
                  if (!drin && eintrag.wuensche.length >= 3) return meldung("Höchstens 3 Wünsche.");
                  aendern((d) => sr.wunschSetzen(d, kurs.id, p.id, { wuensche: drin ? eintrag.wuensche.filter((x) => x !== q.id) : [...eintrag.wuensche, q.id] }), null, zeichne);
                },
              },
              namen.get(q.id),
              sr.gegenseitig(z, kurs.id, p.id, q.id) ? h("small", { class: "leise" }, " · gegenseitig") : null
            )
          )
      ),
      schalter("Wünsche dieser Person nicht berücksichtigen", eintrag.aus, (an) => aendern((d) => sr.wunschSetzen(d, kurs.id, p.id, { aus: an }), null, zeichne)),
      h(
        "div",
        { class: "aktionen" },
        wunschModus.index < personen.length - 1 ? knopfHaupt("Weiter", () => ((wunschModus.index += 1), zeichne()), { symbolName: "pfeil" }) : knopfHaupt("Fertig", () => (location.hash = `#/sitzregeln/${kurs.id}`), { symbolName: "haken" })
      )
    );
  }
  zeichne();
}
