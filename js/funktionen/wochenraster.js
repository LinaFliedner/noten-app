// Wochenraster (Startseite und Kalender-Woche): Stunden, die sich an einem Tag zeitlich überschneiden,
// stehen nebeneinander statt übereinander. Nur Anzeige – an den Daten ändert sich nichts.
import { h } from "../kern/dom.js";

/**
 * eintraege: [{ von, bis, el }] – von/bis = Rasterzeilen (wie grid-row, bis einschließlich).
 * Gibt die Elemente für eine Tagesspalte zurück: Einzelne Stunden stehen direkt im Raster,
 * überschneidende Gruppen in einem Kasten, der sich die Zeilen des Rasters teilt (subgrid) und in Spuren aufteilt.
 */
export function tagesZellen(eintraege, spalte) {
  const liste = [...eintraege].sort((a, b) => a.von - b.von || b.bis - a.bis);
  const gruppen = [];
  for (const x of liste) {
    const g = gruppen[gruppen.length - 1];
    if (g && x.von <= g.bis) {
      g.teile.push(x);
      g.bis = Math.max(g.bis, x.bis);
    } else gruppen.push({ von: x.von, bis: x.bis, teile: [x] });
  }
  const ergebnis = [];
  for (const g of gruppen) {
    if (g.teile.length === 1) {
      const x = g.teile[0];
      x.el.style.gridRow = `${x.von} / ${x.bis + 1}`;
      x.el.style.gridColumn = String(spalte);
      ergebnis.push(x.el);
      continue;
    }
    // Spuren vergeben: jede Stunde in die erste Spur, in der sie nichts überdeckt
    const spurEnde = [];
    for (const x of g.teile) {
      let s = spurEnde.findIndex((ende) => ende < x.von);
      if (s < 0) s = spurEnde.length;
      spurEnde[s] = x.bis;
      x.spur = s;
    }
    const kasten = h("div", { class: "sw-spuren" });
    kasten.style.gridRow = `${g.von} / ${g.bis + 1}`;
    kasten.style.gridColumn = String(spalte);
    kasten.style.gridTemplateColumns = `repeat(${spurEnde.length}, minmax(0, 1fr))`;
    for (const x of g.teile) {
      x.el.style.gridRow = `${x.von - g.von + 1} / ${x.bis - g.von + 2}`;
      x.el.style.gridColumn = String(x.spur + 1);
      kasten.append(x.el);
    }
    ergebnis.push(kasten);
  }
  return ergebnis;
}
