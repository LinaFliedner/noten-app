// Fragen an das Gerät: iPad? Vom Home-Bildschirm gestartet? Dauerhafter Speicher?

/** iPad oder iPhone (iPadOS gibt sich als Mac aus, hat aber einen Touchscreen). */
export function istIpadOderIphone() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

export function laeuftVomHomeBildschirm() {
  return navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

export async function istSpeicherDauerhaft() {
  try {
    return navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
  } catch {
    return false;
  }
}

/** Bittet den Browser, die Daten nicht von selbst zu löschen. */
export async function dauerhaftenSpeicherAnfordern() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function technikVorhanden() {
  return !!(window.crypto && crypto.subtle && window.indexedDB && window.TextEncoder);
}

/** Fehler ins Protokoll schreiben – ohne Inhalte, nur Ort und Fehlerart. */
export function protokolliere(ort, fehler) {
  console.error(`[noten-app] ${ort}: ${(fehler && fehler.name) || "Fehler"}`);
}
