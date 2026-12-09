// Eingabemaske „Wer ist im Kurs?“ (Nachtrag „Eingabemaske beim Kurs anlegen“).
// Tabelle mit Vorname · Nachname · Elternmail · Geschlecht (m · w · d · –) · Kurs (E · G · –, nur mit E-/G-Differenzierung).
// Tab/Enter springt weiter, unten steht immer eine leere Zeile. Einfügen mehrerer Zeilen → Vorschau → „Übernehmen“.
// Gespeichert wird erst mit der Diskette. Rechnung in js/speicher/kursliste.js. Keine Namen oder Mails in Logs.
import { h, ersetze, ueberschrift, knopfHaupt, textlink, anhaengen } from "../kern/dom.js";
import { symbol } from "../kern/symbole.js";
import { oeffnePopup, meldung, aktionsMenue, dauerMeldung } from "../kern/popup.js";
import { jetzt } from "../kern/zeit.js";
import { protokolliere } from "../kern/geraet.js";
import * as tresor from "../speicher/tresor.js";
import * as m from "../speicher/modell.js";
import * as kl from "../speicher/kursliste.js";

const GESCHLECHT = [["m", "m"], ["w", "w"], ["d", "d"], ["", "–"]];
const NIVEAU = [["E", "E"], ["G", "G"], ["", "–"]];
const heuteIso = () => m.isoDatum(jetzt());
// Spalte „Schülermail“ einblenden (Nachtrag E-Mail-Verteiler) – nur für diese Sitzung gemerkt, Standard: aus
let smSpalte = false;
let klSpalte = false; // Spalte „Klasse/Tutorium“ (Nachtrag 09.12.)
tresor.beiSperre(() => ((smSpalte = false), (klSpalte = false)));

export function kurslisteMaske(ziel, k, { neu = false, klasse = null } = {}) {
  // Für eine Klasse (Nachtrag 09.12.): dieselbe Maske, Mitglieder über die Klassenangabe (keine zweite Liste);
  // k ist dann ein Ersatz-Objekt ohne E/G und Belegung, die Spalte „Klasse“ entfällt (steht fest).
  if (klasse) {
    k = { id: null, name: `Klasse ${klasse.bezeichnung}`, kursart: "", jahrgang: "5", schuljahr: klasse.schuljahr, egDifferenzierung: false };
    klSpalte = false;
  }
  const z = tresor.daten();
  const egSpalte = kl.mitNiveau(k);
  const sekII = m.istSekII(k);
  const klWort = sekII ? "Tutorium" : "Klasse";
  const BELEGUNG = [...m.BELEGUNGEN.map((b) => [b, b]), ["", "–"]];
  const festesNiveau = k.kursart === "E-Kurs" ? "E" : k.kursart === "G-Kurs" ? "G" : "";
  let zeilen = klasse ? kl.zeilenAusKlasse(z, klasse) : kl.zeilenAusKurs(z, k.id);
  let geaendert = false;
  const koerper = h("div", { class: "km-zeilen", role: "rowgroup" });
  const zaehler = h("span", { class: "klein leise", role: "status" });
  const zurKursseite = () => (location.hash = klasse ? `#/klassenleitung/${klasse.id}` : `#/kurse/${k.id}`);

  // ---------- eine Zeile ----------
  function umschalter(werte, aktuell, name, setzen, gesperrt = false) {
    const gruppe = h("div", { class: "km-umschalter", role: "radiogroup", "aria-label": name });
    const knoepfe = werte.map(([w, t]) =>
      h("button", {
        type: "button", class: "km-knopf", role: "radio", "aria-checked": String(aktuell === w), "aria-label": `${name}: ${w || "keine Angabe"}`,
        tabindex: aktuell === w ? "0" : "-1", disabled: gesperrt,
        onclick: () => setzen(w),
      }, t)
    );
    gruppe.addEventListener("keydown", (ev) => {
      const taste = ev.key.toLowerCase();
      const treffer = werte.find(([w]) => w && w.toLowerCase() === taste) || (taste === "-" ? werte.find(([w]) => !w) : null);
      if (treffer) {
        ev.preventDefault();
        setzen(treffer[0]);
      } else if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
        ev.preventDefault();
        const i = werte.findIndex(([w]) => w === aktuell);
        const n = werte[(i + (ev.key === "ArrowRight" ? 1 : werte.length - 1)) % werte.length];
        setzen(n[0]);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        weiterSpringen(ev.target);
      }
    });
    anhaengen(gruppe, knoepfe);
    return gruppe;
  }

  function zeileBauen(zeile, i, hinweis) {
    const leer = kl.istLeer(zeile);
    const text = (feldName, beschriftung, attr = {}) => {
      const el = h("input", {
        type: attr.type || "text", class: `km-eingabe km-${feldName}`, "aria-label": `${beschriftung}${leer ? " (neue Zeile)" : ""}`,
        autocomplete: "off", autocorrect: "off", spellcheck: "false", autocapitalize: attr.type === "email" ? "off" : "words",
        placeholder: attr.placeholder || "", "data-zeile": String(i), "data-feld": feldName,
      });
      el.value = zeile[feldName];
      el.addEventListener("input", () => {
        zeile[feldName] = el.value;
        geaendert = true;
        if (i === zeilen.length - 1 && !kl.istLeer(zeile)) {
          // die leere Zeile wird zur neuen Person – darunter eine neue leere Zeile
          neueLeereZeile();
        }
        hinweiseAktualisieren();
      });
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          weiterSpringen(el);
        }
      });
      el.addEventListener("paste", (ev) => einfuegen(ev));
      return el;
    };
    const setzeUndZeichne = (feldName) => (w) => {
      zeile[feldName] = w;
      geaendert = true;
      if (i === zeilen.length - 1 && !kl.istLeer(zeile)) zeilen.push(kl.leereZeile());
      zeichne({ fokus: { zeile: i, feld: feldName } });
    };
    // Die leere Zeile wird zur Person: Menü-Knopf ergänzen, darunter eine neue leere Zeile anhängen (ohne neu zu zeichnen,
    // damit Fokus und Tastatur bleiben)
    const neueLeereZeile = () => {
      zeilen.push(kl.leereZeile());
      const el = koerper.querySelector(`.km-zeile[data-zeile="${i}"]`);
      el?.querySelector(".km-z-mehr")?.append(h("button", { type: "button", class: "symbolknopf", "aria-label": "Zeile: weitere Aktionen", tabindex: "-1", onclick: (ev) => zeilenMenue(ev.currentTarget, i) }, symbol("mehr")));
      el?.querySelectorAll("input").forEach((x) => (x.placeholder = ""));
      koerper.append(zeileBauen(zeilen[zeilen.length - 1], zeilen.length - 1, {}));
    };
    const hinweisTexte = [hinweis.name, hinweis.doppelt].filter(Boolean);
    return h(
      "div",
      { class: "km-zeile" + (leer ? " km-leer" : "") + (hinweisTexte.length ? " km-mit-hinweis" : ""), role: "row", "data-zeile": String(i) },
      h("div", { class: "km-zelle km-z-vorname", role: "cell" }, text("vorname", "Vorname", { placeholder: leer ? "Vorname" : "" })),
      h("div", { class: "km-zelle km-z-nachname", role: "cell" }, text("nachname", "Nachname", { placeholder: leer ? "Nachname" : "" })),
      h(
        "div",
        { class: "km-zelle km-z-mail", role: "cell" },
        text("mail", "Elternmail", { type: "email", placeholder: leer ? "Elternmail (optional)" : "" }),
        hinweis.mail ? h("span", { class: "km-hinweis" }, hinweis.mail) : null
      ),
      smSpalte
        ? h("div", { class: "km-zelle km-z-smail", role: "cell" }, text("schuelermail", "Schülermail", { type: "email", placeholder: leer ? "Schülermail (optional)" : "" }), hinweis.schuelermail ? h("span", { class: "km-hinweis" }, hinweis.schuelermail) : null)
        : null,
      h("div", { class: "km-zelle km-z-geschlecht", role: "cell", "data-zeile": String(i), "data-feld": "geschlecht" }, umschalter(GESCHLECHT, zeile.geschlecht, "Geschlecht", setzeUndZeichne("geschlecht"))),
      egSpalte ? h("div", { class: "km-zelle km-z-niveau", role: "cell", "data-zeile": String(i), "data-feld": "niveau" }, umschalter(NIVEAU, zeile.niveau, "Kurs", setzeUndZeichne("niveau"))) : null,
      sekII ? h("div", { class: "km-zelle km-z-belegung", role: "cell", "data-zeile": String(i), "data-feld": "belegung" }, umschalter(BELEGUNG, zeile.belegung || "", "Belegung", setzeUndZeichne("belegung"))) : null,
      klSpalte ? h("div", { class: "km-zelle km-z-klasse", role: "cell" }, text("klasse", klWort, { placeholder: leer ? klWort : "" })) : null,
      h(
        "div",
        { class: "km-zelle km-z-mehr", role: "cell" },
        leer ? null : h("button", { type: "button", class: "symbolknopf", "aria-label": "Zeile: weitere Aktionen", tabindex: "-1", onclick: (ev) => zeilenMenue(ev.currentTarget, i) }, symbol("mehr"))
      ),
      hinweisTexte.length ? h("p", { class: "km-hinweis km-zeilen-hinweis" }, hinweisTexte.join(" ")) : null
    );
  }

  // ---------- Springen mit Tab/Enter ----------
  const reihenfolge = () => ["vorname", "nachname", "mail", ...(smSpalte ? ["schuelermail"] : []), "geschlecht", ...(egSpalte ? ["niveau"] : []), ...(sekII ? ["belegung"] : []), ...(klSpalte ? ["klasse"] : [])];
  function fokusSetzen({ zeile, feld, ende = false }) {
    const ort = koerper.querySelector(`[data-zeile="${zeile}"][data-feld="${feld}"]`);
    if (!ort) return;
    const ziel = ort.tagName === "INPUT" ? ort : ort.querySelector('[tabindex="0"]') || ort.querySelector("button");
    if (!ziel) return;
    ziel.focus({ preventScroll: false });
    if (ende && ziel.tagName === "INPUT" && ziel.type !== "email") ziel.setSelectionRange(ziel.value.length, ziel.value.length);
  }
  function weiterSpringen(el) {
    const zelle = el.closest("[data-feld]") || el;
    const zeile = Number(zelle.dataset.zeile);
    const felder = reihenfolge();
    const i = felder.indexOf(zelle.dataset.feld);
    if (i < felder.length - 1) return fokusSetzen({ zeile, feld: felder[i + 1] });
    fokusSetzen({ zeile: Math.min(zeile + 1, zeilen.length - 1), feld: "vorname" });
  }

  // ---------- Zeichnen ----------
  function hinweiseAktualisieren() {
    const hinweise = kl.zeilenPruefen(zeilen);
    koerper.querySelectorAll(".km-zeile").forEach((el) => {
      const i = Number(el.dataset.zeile);
      const hw = hinweise[i] || {};
      el.querySelector(".km-zeilen-hinweis")?.remove();
      el.querySelector(".km-z-mail .km-hinweis")?.remove();
      const texte = [hw.name, hw.doppelt].filter(Boolean);
      el.classList.toggle("km-mit-hinweis", texte.length > 0);
      el.classList.toggle("km-leer", kl.istLeer(zeilen[i]));
      if (texte.length) el.append(h("p", { class: "km-hinweis km-zeilen-hinweis" }, texte.join(" ")));
      if (hw.mail) el.querySelector(".km-z-mail").append(h("span", { class: "km-hinweis" }, hw.mail));
      el.querySelector(".km-z-smail .km-hinweis")?.remove();
      if (hw.schuelermail && el.querySelector(".km-z-smail")) el.querySelector(".km-z-smail").append(h("span", { class: "km-hinweis" }, hw.schuelermail));
    });
    zaehlerSetzen();
  }
  function zaehlerSetzen() {
    const n = zeilen.filter((x) => !kl.istLeer(x)).length;
    zaehler.textContent = n === 1 ? "1 Person" : `${n} Personen`;
  }
  function zeichne({ fokus = null } = {}) {
    const hinweise = kl.zeilenPruefen(zeilen);
    koerper.replaceChildren(...zeilen.map((x, i) => zeileBauen(x, i, hinweise[i])));
    zaehlerSetzen();
    if (fokus) fokusSetzen(fokus);
  }

  // ---------- Zeile löschen (mit Rückgängig) ----------
  function zeilenMenue(anker, i) {
    const x = zeilen[i];
    aktionsMenue(anker, x.vorname || x.nachname ? `${x.vorname} ${x.nachname}`.trim() : "Zeile", [
      { text: "Zeile löschen", symbolName: "loeschen", warnung: true, aktion: () => zeileLoeschen(i) },
    ]);
  }
  function zeileLoeschen(i) {
    const weg = zeilen[i];
    zeilen.splice(i, 1);
    geaendert = true;
    zeichne();
    const el = dauerMeldung(
      [
        h("span", {}, weg.personId ? (klasse ? "Zeile gelöscht – beim Speichern wird die Klassenangabe entfernt (die Person bleibt in Grade Garden)." : "Zeile gelöscht – beim Speichern verlässt die Person den Kurs (Einträge bleiben).") : "Zeile gelöscht."),
        h("button", { type: "button", class: "textlink", onclick: () => ((zeilen.splice(Math.min(i, zeilen.length - 1), 0, weg)), el.remove(), zeichne()) }, "Rückgängig"),
      ],
      "rueckgaengig-leiste"
    );
    setTimeout(() => el.remove(), 6000);
  }

  // ---------- Einfügen aus einer Liste ----------
  function einfuegen(ev) {
    const text = (ev.clipboardData || window.clipboardData)?.getData("text") || "";
    if (!/[\n\t]/.test(text.trim())) return; // ein einzelner Wert: normal einfügen
    ev.preventDefault();
    const erkannt = kl.listeErkennen(text);
    if (!erkannt.length) return meldung("In der eingefügten Liste habe ich keine Namen gefunden.");
    const popup = oeffnePopup({ kicker: "Liste einfügen", titel: erkannt.length === 1 ? "1 Person erkannt" : `${erkannt.length} Personen erkannt`, breit: true });
    const zeig = (w, liste) => (w ? liste.find(([x]) => x === w)?.[1] || w : "–");
    anhaengen(
      popup.koerper,
      h("p", { class: "klein leise" }, "Spalten: Vorname · Nachname · Elternmail · Geschlecht · Kurs. Namen, die schon in der Liste stehen, werden nur ergänzt."),
      h(
        "div",
        { class: "km-vorschau" },
        h("table", { class: "km-vorschau-tabelle" },
          h("thead", {}, h("tr", {}, ["Vorname", "Nachname", "Elternmail", "Geschl.", ...(egSpalte ? ["Kurs"] : [])].map((t) => h("th", {}, t)))),
          h("tbody", {}, erkannt.map((x) => h("tr", {}, h("td", {}, x.vorname || "–"), h("td", {}, x.nachname || "–"), h("td", {}, x.mail || "–"), h("td", {}, zeig(x.geschlecht, GESCHLECHT)), egSpalte ? h("td", {}, zeig(x.niveau, NIVEAU)) : null)))
        )
      )
    );
    ersetze(
      popup.fuss,
      knopfHaupt("Übernehmen", () => {
        const neuListe = erkannt.map((x) => ({ ...x, niveau: egSpalte ? x.niveau : "" }));
        const r = kl.zeilenZusammenfuehren(zeilen, neuListe);
        zeilen = [...r.zeilen, kl.leereZeile()];
        geaendert = true;
        popup.schliessen();
        zeichne();
        meldung(`${r.hinzu} neu${r.ergaenzt ? `, ${r.ergaenzt} ergänzt` : ""} – noch nicht gespeichert.`);
      }, { symbolName: "haken" }),
      textlink("Abbrechen", () => popup.schliessen(), { pfeil: false, klasse: "textlink-leise" })
    );
  }

  // ---------- Speichern ----------
  async function speichern() {
    let ergebnis;
    try {
      await tresor.aendern((d) => void (ergebnis = klasse ? kl.maskeSpeichernKlasse(d, klasse.id, zeilen) : kl.maskeSpeichern(d, k.id, zeilen, heuteIso())));
    } catch (f) {
      protokolliere("Kursliste speichern", f);
      meldung("Das hat nicht geklappt. Bitte versuche es noch einmal.", { fehler: true });
      return;
    }
    geaendert = false;
    const teile = [ergebnis.neu ? `${ergebnis.neu} neu` : "", ergebnis.aktualisiert ? `${ergebnis.aktualisiert} aktualisiert` : "", ergebnis.entfernt ? `${ergebnis.entfernt} ${klasse ? "aus der Klasse" : "aus dem Kurs"} genommen` : ""].filter(Boolean);
    meldung(`Gespeichert${teile.length ? `: ${teile.join(", ")}` : ""}.${ergebnis.uebersprungen ? ` ${ergebnis.uebersprungen} Zeile(n) nicht gespeichert (Name unvollständig oder doppelt).` : ""}`);
    zurKursseite();
  }
  const abbrechen = () => {
    if (!geaendert) return zurKursseite();
    const popup = oeffnePopup({ kicker: "Wer ist im Kurs?", titel: "Änderungen verwerfen?" });
    anhaengen(popup.koerper, h("p", {}, "Was du hier eingetragen hast, ist noch nicht gespeichert."));
    ersetze(
      popup.fuss,
      knopfHaupt("Weiter bearbeiten", () => popup.schliessen()),
      textlink("Verwerfen", () => (popup.schliessen(), zurKursseite()), { pfeil: false, klasse: "textlink-warnung" })
    );
  };

  // ---------- Seite ----------
  let karte = null;
  const kopfSpalten = () => ["Vorname", "Nachname", "Elternmail", ...(smSpalte ? ["Schülermail"] : []), "Geschlecht", ...(egSpalte ? ["Kurs"] : []), ...(sekII ? ["Belegung"] : []), ...(klSpalte ? [klWort] : []), ""];
  // Spaltenbreiten passend zu den eingeblendeten Spalten (Inline-Variable, gilt nur hier)
  const spaltenVorlage = () => ["minmax(0, 1fr)", "minmax(0, 1.1fr)", "minmax(0, 1.4fr)", ...(smSpalte ? ["minmax(0, 1.3fr)"] : []), "148px", ...(egSpalte ? ["112px"] : []), ...(sekII ? ["290px"] : []), ...(klSpalte ? ["90px"] : []), "40px"].join(" ");
  const tabelle = h("div", { class: "km-tabelle", role: "table", "aria-label": `Schülerliste ${k.name}` });
  const spaltenSetzen = () => (tabelle.style.cssText = `--km-spalten: ${spaltenVorlage()}`);
  const kopfZeile = h("div", { class: "km-kopf", role: "row" });
  const kopfZeichnen = () => ersetze(kopfZeile, kopfSpalten().map((t) => h("div", { class: "km-zelle", role: "columnheader" }, t)));
  kopfZeichnen();
  const smSchalter = h("label", { class: "haken-zeile klein km-smail-schalter" }, h("input", { type: "checkbox", checked: smSpalte, onchange: (ev) => {
    smSpalte = ev.target.checked;
    karte.classList.toggle("km-mit-smail", smSpalte);
    spaltenSetzen();
    kopfZeichnen();
    zeichne();
  } }), h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, "Spalte „Schülermail“ zeigen"));
  const klSchalter = h("label", { class: "haken-zeile klein km-smail-schalter" }, h("input", { type: "checkbox", checked: klSpalte, onchange: (ev) => {
    klSpalte = ev.target.checked;
    spaltenSetzen();
    kopfZeichnen();
    zeichne();
  } }), h("span", { class: "haken-kasten" }, symbol("haken")), h("span", {}, `Spalte „${klWort}“ zeigen`));
  anhaengen(
    ziel,
    neu ? null : h("div", { class: "aktionen" }, textlink("Zurück zu Schüler*innen", abbrechen, { symbolName: "zurueck", pfeil: false, klasse: "textlink-leise" })),
    (karte = h(
      "section",
      { class: "karte km-karte" + (egSpalte ? " km-mit-niveau" : "") + (smSpalte ? " km-mit-smail" : "") },
      ueberschrift(neu ? "Schritt 2" : k.name, klasse ? "Wer ist in der Klasse?" : "Wer ist im Kurs?", "h2"),
      h(
        "p",
        { class: "klein leise" },
        "Tab oder Enter springt ins nächste Feld. Unten ist immer eine leere Zeile frei. Eine Liste aus Excel, Numbers oder Untis kannst du direkt in ein Feld einfügen.",
        festesNiveau ? ` Alle sind im ${k.kursart}.` : ""
      ),
      h("div", { class: "km-schalter-zeile" }, smSchalter, klasse ? null : klSchalter),
      (anhaengen(tabelle, kopfZeile, koerper), spaltenSetzen(), tabelle),
      h("p", { class: "klein leise km-datenschutz" }, symbol("schloss"), " Elternmails bleiben verschlüsselt auf diesem Gerät. Sie gehen nie an Teacher Workspace und stehen in keinem Export."),
      h(
        "div",
        { class: "aktionen km-aktionen" },
        knopfHaupt("Speichern", speichern),
        neu ? textlink("Später eintragen", zurKursseite, { pfeil: false, klasse: "textlink-leise" }) : textlink("Abbrechen", abbrechen, { pfeil: false, klasse: "textlink-leise" }),
        zaehler
      )
    ))
  );
  zeichne({ fokus: neu ? { zeile: 0, feld: "vorname" } : null });
}
