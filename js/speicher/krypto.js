// Verschlüsselung mit Web Crypto (im Browser eingebaut, keine fremde Bibliothek).
//
// Prinzip:
//   • Ein zufälliger Datenschlüssel (AES-GCM, 256 Bit) verschlüsselt alle Daten.
//   • Der Datenschlüssel wird „eingepackt“ (verschlüsselt) gespeichert:
//       – mit einem Schlüssel, der aus dem Code berechnet wird (PBKDF2, 600 000 Runden)
//       – mit einem Schlüssel, den nur Touch ID / Face ID freigibt (Passkey-PRF)
//   • Der Code selbst wird nirgends gespeichert.

const kodierer = new TextEncoder();
const dekodierer = new TextDecoder();

export const PBKDF2_RUNDEN = 600000;
const ZUSATZ = kodierer.encode("noten-app"); // bindet die verschlüsselten Daten an diese App

export function zufall(anzahl) {
  return crypto.getRandomValues(new Uint8Array(anzahl));
}

export function b64(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function b64d(text) {
  const s = atob(text);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

export function neuerDatenschluessel() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export async function schluesselAusCode(code, salz, runden) {
  const basis = await crypto.subtle.importKey("raw", kodierer.encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salz, iterations: runden, hash: "SHA-256" },
    basis,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"]
  );
}

export async function schluesselAusPasskey(prfAusgabe) {
  const basis = await crypto.subtle.importKey("raw", prfAusgabe, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: kodierer.encode("noten-app/passkey/v1") },
    basis,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"]
  );
}

/** Datenschlüssel einpacken → { iv, schluessel } (Base64) */
export async function einpacken(datenschluessel, huelle) {
  const iv = zufall(12);
  const eingepackt = await crypto.subtle.wrapKey("raw", datenschluessel, huelle, { name: "AES-GCM", iv });
  return { iv: b64(iv), schluessel: b64(eingepackt) };
}

/** Datenschlüssel auspacken. Wirft einen Fehler, wenn die Hülle nicht passt (falscher Code). */
export function auspacken(paket, huelle) {
  return crypto.subtle.unwrapKey(
    "raw",
    b64d(paket.schluessel),
    huelle,
    { name: "AES-GCM", iv: b64d(paket.iv) },
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

/** Objekt verschlüsseln → { iv, daten } (Base64) */
export async function verschluesseln(datenschluessel, objekt) {
  const iv = zufall(12);
  const klartext = kodierer.encode(JSON.stringify(objekt));
  const geheim = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: ZUSATZ }, datenschluessel, klartext);
  return { iv: b64(iv), daten: b64(geheim) };
}

export async function entschluesseln(datenschluessel, paket) {
  const klartext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64d(paket.iv), additionalData: ZUSATZ },
    datenschluessel,
    b64d(paket.daten)
  );
  return JSON.parse(dekodierer.decode(klartext));
}
