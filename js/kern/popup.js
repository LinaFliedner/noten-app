// Alle Auswahl-, Bearbeitungs- und Bestätigungsfenster laufen über dieses Modul.
// Schließen über ×, Tippen daneben oder Esc. Die Seite darunter bleibt stehen.
import { h, ueberschrift, anhaengen } from "./dom.js";
import { symbol } from "./symbole.js";

const stapel = [];

/**
 * anker: Element, neben dem das Pop-up erscheinen soll (z. B. ein Stundenplan-Feld).
 * Auf dem iPad hochkant kommt es trotzdem als Blatt von unten.
 */
export function oeffnePopup({ kicker = "", titel = "", breit = false, beimSchliessen = null, anker = null } = {}) {
  const koerper = h("div", { class: "popup-koerper" });
  const fuss = h("div", { class: "popup-fuss" });
  const kopfInhalt = h("div", {});
  const fenster = h(
    "div",
    { class: "popup" + (breit ? " popup-breit" : ""), role: "dialog", "aria-modal": "true", tabindex: "-1" },
    h(
      "div",
      { class: "popup-kopf" },
      kopfInhalt,
      h("button", { type: "button", class: "symbolknopf", "aria-label": "Schließen", onclick: () => schliessen() }, symbol("schliessen"))
    ),
    koerper,
    fuss
  );
  const hintergrund = h("div", { class: "popup-hintergrund" }, fenster);
  hintergrund.addEventListener("click", (e) => {
    if (e.target === hintergrund) schliessen();
  });

  let geschlossen = false;
  const eintrag = { hintergrund, schliessen };

  function setzeTitel(k, t) {
    kopfInhalt.replaceChildren(t ? ueberschrift(k, t, "h2") : "");
  }

  function schliessen() {
    if (geschlossen) return;
    geschlossen = true;
    hintergrund.remove();
    const i = stapel.indexOf(eintrag);
    if (i >= 0) stapel.splice(i, 1);
    if (!stapel.length) document.documentElement.classList.remove("popup-offen");
    if (beimSchliessen) beimSchliessen();
  }

  setzeTitel(kicker, titel);
  stapel.push(eintrag);
  document.documentElement.classList.add("popup-offen");
  document.body.append(hintergrund);
  if (anker && !window.matchMedia("(max-width: 834px) and (orientation: portrait)").matches) {
    verankern(hintergrund, fenster, anker);
    // Der Inhalt kommt meist erst danach dazu: Position bei jeder Größenänderung neu anpassen
    const beobachter = new ResizeObserver(() => (fenster.isConnected ? verankern(hintergrund, fenster, anker) : beobachter.disconnect()));
    beobachter.observe(fenster);
  }
  fenster.focus({ preventScroll: true });

  return { koerper, fuss, fenster, schliessen, setzeTitel, istOffen: () => !geschlossen };
}

function verankern(hintergrund, fenster, anker) {
  hintergrund.classList.add("popup-verankert");
  fenster.classList.add("popup-klein");
  const r = anker.getBoundingClientRect();
  const platz = 12;
  const breite = fenster.offsetWidth;
  const hoehe = fenster.offsetHeight;
  let links = r.right + platz;
  if (links + breite > window.innerWidth - platz) links = r.left - breite - platz;
  if (links < platz) links = Math.max(platz, Math.min(r.left, window.innerWidth - breite - platz));
  let oben = Math.min(Math.max(platz, r.top), window.innerHeight - hoehe - platz);
  fenster.style.left = `${links}px`;
  fenster.style.top = `${Math.max(platz, oben)}px`;
}

export function schliesseAllePopups() {
  for (const eintrag of [...stapel].reverse()) eintrag.schliessen();
}

export function obersterPopup() {
  return stapel.length ? stapel[stapel.length - 1].hintergrund : null;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && stapel.length) {
    e.preventDefault();
    stapel[stapel.length - 1].schliessen();
  }
});

// ---------- Kurze Meldungen ----------
let meldungsBereich = null;
function bereich() {
  if (!meldungsBereich || !meldungsBereich.isConnected) {
    meldungsBereich = h("div", { class: "meldungen", role: "status", "aria-live": "polite" });
    document.body.append(meldungsBereich);
  }
  return meldungsBereich;
}

export function meldung(text, { fehler = false, dauer = 3200 } = {}) {
  const el = h("div", { class: "meldung" + (fehler ? " meldung-fehler" : "") }, text);
  bereich().append(el);
  setTimeout(() => el.remove(), dauer);
}

/** Dauerhafte Meldung mit Aktion (z. B. Update-Hinweis). */
export function dauerMeldung(inhalt, klasse = "") {
  const el = h("div", { class: ("meldung " + klasse).trim() }, inhalt);
  bereich().append(el);
  return el;
}

/** Kleines Aktionsmenü („…“) neben einem Element. eintraege: [{ text, symbolName, warnung, aktion }] */
export function aktionsMenue(anker, titel, eintraege) {
  const popup = oeffnePopup({ kicker: "", titel, anker });
  anhaengen(popup.koerper, 
    h(
      "div",
      { class: "menue-liste" },
      eintraege.filter(Boolean).map((e) =>
        h(
          "button",
          {
            type: "button",
            class: "menue-eintrag" + (e.warnung ? " warnung" : ""),
            onclick: () => {
              popup.schliessen();
              e.aktion();
            },
          },
          e.symbolName ? symbol(e.symbolName) : null,
          h("span", {}, e.text)
        )
      )
    )
  );
  return popup;
}
