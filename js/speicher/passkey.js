// Touch ID / Face ID über einen Passkey mit der PRF-Erweiterung (WebAuthn).
// Der Passkey liefert nach erfolgreicher Bestätigung einen geheimen Wert,
// aus dem der Schlüssel zum Auspacken des Datenschlüssels berechnet wird.
import { zufall, b64 } from "./krypto.js";

export class PasskeyFehler extends Error {
  constructor(code) {
    super(code);
    this.name = "PasskeyFehler";
    this.code = code;
  }
}

/** Grobe Vorabprüfung: Hat das Gerät Touch ID / Face ID für Webseiten? */
export async function passkeyMoeglich() {
  if (!window.PublicKeyCredential || !navigator.credentials) return false;
  try {
    if (PublicKeyCredential.getClientCapabilities) {
      const f = await PublicKeyCredential.getClientCapabilities();
      if (f && f["extension:prf"] === false) return false;
      if (f && f.userVerifyingPlatformAuthenticator === false) return false;
      if (f && f.userVerifyingPlatformAuthenticator === true) return true;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Legt einen neuen Passkey an und gibt den PRF-Wert zurück. */
export async function passkeyAnlegen(nutzerKennung) {
  const prfSalz = zufall(32);
  const zugang = await navigator.credentials.create({
    publicKey: {
      rp: { name: "Noten-App" },
      user: { id: nutzerKennung, name: "noten-app", displayName: "Noten-App" },
      challenge: zufall(32),
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
      timeout: 120000,
      extensions: { prf: { eval: { first: prfSalz } } },
    },
  });
  const erweiterung = zugang.getClientExtensionResults().prf;
  if (!erweiterung || erweiterung.enabled === false) throw new PasskeyFehler("NICHT_UNTERSTUETZT");
  const kennung = new Uint8Array(zugang.rawId);
  let ausgabe = erweiterung.results && erweiterung.results.first;
  // Manche Geräte liefern den Wert erst bei der ersten Abfrage (zweite Bestätigung nötig).
  if (!ausgabe) ausgabe = await prfAbfragen(kennung, prfSalz);
  return { kennung: b64(kennung), prfSalz: b64(prfSalz), ausgabe: new Uint8Array(ausgabe) };
}

/** Fragt Touch ID / Face ID ab und gibt den PRF-Wert zurück. */
export async function prfAbfragen(kennung, prfSalz) {
  const antwort = await navigator.credentials.get({
    publicKey: {
      challenge: zufall(32),
      allowCredentials: [{ type: "public-key", id: kennung }],
      userVerification: "required",
      timeout: 120000,
      extensions: { prf: { eval: { first: prfSalz } } },
    },
  });
  const erweiterung = antwort.getClientExtensionResults().prf;
  const ausgabe = erweiterung && erweiterung.results && erweiterung.results.first;
  if (!ausgabe) throw new PasskeyFehler("NICHT_UNTERSTUETZT");
  return new Uint8Array(ausgabe);
}

/** Verständliche Meldung zu einem Fehler. */
export function passkeyFehlertext(fehler) {
  const art = (fehler && (fehler.code || fehler.name)) || "";
  if (art === "NICHT_UNTERSTUETZT")
    return "Dieses Gerät unterstützt das Entsperren per Touch ID / Face ID für Web-Apps leider nicht. Die App funktioniert weiter mit deinem Code.";
  if (art === "PASST_NICHT") return "Dieser Fingerabdruck-Zugang passt nicht zu den Daten. Bitte nutze deinen Code.";
  if (art === "NotAllowedError") return "Nicht bestätigt oder abgebrochen. Du kannst es noch einmal versuchen.";
  if (art === "InvalidStateError") return "Auf diesem Gerät gibt es schon einen passenden Zugang. Bitte versuche es noch einmal.";
  if (art === "SecurityError") return "Touch ID / Face ID ist auf dieser Adresse nicht erlaubt.";
  return "Das hat leider nicht geklappt. Bitte versuche es noch einmal oder nutze deinen Code.";
}
