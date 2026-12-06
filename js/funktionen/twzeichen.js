// Kleines, dezentes Herkunftszeichen für Einträge aus Teacher Workspace (Auftrag 11).
import { h } from "../kern/dom.js";

export const twZeichen = (klasse = "") => h("span", { class: ("tw-zeichen " + klasse).trim(), title: "kommt aus Teacher Workspace", "aria-label": "aus Teacher Workspace" }, "TW");
