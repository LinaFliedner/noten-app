// Alle Auswahl-, Bearbeitungs- und Bestätigungsfenster laufen über dieses Modul.
// Schließen über ×, Tippen daneben oder Esc. Die Seite darunter bleibt stehen.
import { h, ueberschrift } from "./dom.js";
import { symbol } from "./symbole.js";

const stapel = [];

export function oeffnePopup({ kicker = "", titel = "", breit = false, beimSchliessen = null } = {}) {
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
  fenster.focus({ preventScroll: true });

  return { koerper, fuss, fenster, schliessen, setzeTitel, istOffen: () => !geschlossen };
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
