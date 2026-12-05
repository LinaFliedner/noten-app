// Ziehen und Ablegen mit Finger (iPad) und Maus/Trackpad (Mac) – über Pointer-Events.
// Während des Ziehens bewegt sich nur eine leichte Kopie des Elements (per CSS-Verschiebung).
// Es wird nichts gespeichert und die Seite wird nicht neu aufgebaut; erst beim Loslassen
// entscheidet die aufrufende Ansicht, was mit ihrem Entwurf passiert.
//
//   ziehenAktivieren(bereich, {
//     greifbar: "[data-ziehen]",                 // welche Elemente sich ziehen lassen
//     beginnen(element, ereignis) → daten | null, // null = nicht ziehen
//     bewegen(daten, x, y, ziel),                 // optional, z. B. Einrasten anzeigen
//     ablegen(daten, x, y, ziel),                 // ziel = nächstes Element mit [data-ablage] unter dem Finger
//     abbrechen(daten),                           // optional
//   })

const SCHWELLE = 6; // Pixel: darunter gilt es als Tippen

export function ziehenAktivieren(bereich, { greifbar, beginnen, bewegen = null, ablegen, abbrechen = null, geistAnzeigen = true }) {
  let start = null;
  let zug = null;
  let rahmenAnfrage = 0;
  let letzte = null;

  function aufraeumen() {
    window.removeEventListener("pointermove", beiBewegung);
    window.removeEventListener("pointerup", beiEnde);
    window.removeEventListener("pointercancel", beiAbbruch);
    cancelAnimationFrame(rahmenAnfrage);
    if (zug) {
      zug.geist && zug.geist.remove();
      zug.element.classList.remove("wird-gezogen");
      zug.ziel && zug.ziel.classList.remove("ablage-aktiv");
      document.documentElement.classList.remove("zieht");
    }
    start = null;
    zug = null;
  }

  function zielUnter(x, y) {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest("[data-ablage]") : null;
  }

  function beiBewegung(e) {
    if (!start || e.pointerId !== start.id) return;
    letzte = { x: e.clientX, y: e.clientY };
    if (!zug) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < SCHWELLE) return;
      const daten = beginnen(start.element, e);
      if (!daten) return aufraeumen();
      const r = start.element.getBoundingClientRect();
      let geist = null;
      if (geistAnzeigen) {
        geist = start.element.cloneNode(true);
        geist.classList.add("zieh-geist");
        geist.removeAttribute("data-ablage");
        Object.assign(geist.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", gridColumn: "auto", gridRow: "auto" });
        document.body.append(geist);
      }
      zug = { daten, element: start.element, geist, ziel: null, versatz: { x: start.x - r.left, y: start.y - r.top } };
      start.element.classList.add("wird-gezogen");
      document.documentElement.classList.add("zieht");
      try {
        start.element.setPointerCapture(e.pointerId);
      } catch {}
    }
    e.preventDefault();
    cancelAnimationFrame(rahmenAnfrage);
    rahmenAnfrage = requestAnimationFrame(() => {
      if (!zug || !letzte) return;
      if (zug.geist) zug.geist.style.transform = `translate(${letzte.x - start.x}px, ${letzte.y - start.y}px)`;
      const ziel = zielUnter(letzte.x, letzte.y);
      if (ziel !== zug.ziel) {
        zug.ziel && zug.ziel.classList.remove("ablage-aktiv");
        ziel && ziel.classList.add("ablage-aktiv");
        zug.ziel = ziel;
      }
      if (bewegen) bewegen(zug.daten, letzte.x, letzte.y, ziel, zug.versatz);
    });
  }

  function beiEnde(e) {
    if (!start || e.pointerId !== start.id) return;
    if (zug) {
      const { daten } = zug;
      const ziel = zielUnter(e.clientX, e.clientY);
      const versatz = zug.versatz;
      // Den Klick, der nach dem Loslassen folgt, nicht als Tippen werten
      const schlucken = (k) => (k.stopPropagation(), k.preventDefault());
      window.addEventListener("click", schlucken, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", schlucken, { capture: true }), 350);
      aufraeumen();
      ablegen(daten, e.clientX, e.clientY, ziel, versatz);
      return;
    }
    aufraeumen();
  }

  function beiAbbruch() {
    const daten = zug && zug.daten;
    aufraeumen();
    if (daten && abbrechen) abbrechen(daten);
  }

  bereich.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || start) return;
    const el = e.target.closest(greifbar);
    if (!el || !bereich.contains(el)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, element: el };
    window.addEventListener("pointermove", beiBewegung, { passive: false });
    window.addEventListener("pointerup", beiEnde);
    window.addEventListener("pointercancel", beiAbbruch);
  });
}
