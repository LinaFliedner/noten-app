// Eingabemaske „Wer ist im Kurs?“ (Nachtrag „Eingabemaske beim Kurs anlegen“) – reine Rechnung, gut testbar.
// Eine Zeile = { personId?, vorname, nachname, mail, geschlecht ("m"|"w"|"d"|""), niveau ("E"|"G"|"") }.
// Geschlecht steht in den Stammdaten der Person, E/G in der Kurszugehörigkeit (dieselben Felder wie
// „Angaben schnell setzen“ und der Sitzplan-Generator). Elternmails stehen in personen[].kontakte[].email –
// kein zweites Feld. Nichts hier schreibt Namen oder Mailadressen in Logs.
import * as m from "./modell.js";

export const leereZeile = () => ({ personId: null, vorname: "", nachname: "", mail: "", schuelermail: "", geschlecht: "", niveau: "", klasse: "", belegung: "" });
export const istLeer = (z) => !z.vorname.trim() && !z.nachname.trim() && !z.mail.trim() && !(z.schuelermail || "").trim() && !z.geschlecht && !z.niveau && !(z.klasse || "").trim() && !z.belegung;

/** Kurs hat eine E/G-Spalte? Nur Sek I, nur mit Schalter, nicht bei reinen E- oder G-Kursen. */
export function mitNiveau(k) {
  return !!k && !m.istSekII(k) && !!k.egDifferenzierung && !["E-Kurs", "G-Kurs"].includes(k.kursart);
}

/** „m“, „männlich“, „Junge“ … → m · w · d · "" */
export function geschlechtErkennen(t) {
  const s = String(t || "").trim().toLocaleLowerCase("de").replace(/\.$/, "");
  if (["m", "männlich", "maennlich", "mann", "junge", "j", "male"].includes(s)) return "m";
  if (["w", "weiblich", "frau", "mädchen", "maedchen", "f", "female"].includes(s)) return "w";
  if (["d", "divers", "x"].includes(s)) return "d";
  return "";
}

/** „E“, „E-Kurs“, „Erweiterungskurs“ → E; entsprechend G. */
export function niveauErkennen(t) {
  const s = String(t || "").trim().toLocaleLowerCase("de").replace(/[-\s]?kurs$/, "");
  if (["e", "erweiterung", "erweiterungs", "erweitert"].includes(s)) return "E";
  if (["g", "grund", "grundniveau", "grundkurs"].includes(s)) return "G";
  return "";
}

/** Mehrere Adressen, getrennt durch Komma, Semikolon oder Leerzeichen. */
export function mailsAus(text) {
  return [...new Set(String(text || "").split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean))];
}
export const mailOk = (a) => /^[^@\s]+@[^@\s]+$/.test(a);

/** Elternmails einer Person (aus den Kontakten), mit Komma getrennt. */
export function elternmailsVon(p) {
  return ((p && p.kontakte) || []).map((c) => (c.email || "").trim()).filter(Boolean).join(", ");
}

const kopfzeile = (zellen) => zellen.some((c) => /^(vorname|nachname|name|e-?mail|elternmail|geschlecht)$/i.test(c.trim()));

/**
 * Eingefügten Text in Zeilen verteilen. Spalten durch Tabulator getrennt (Excel, Numbers, Untis);
 * Reihenfolge Vorname · Nachname · Elternmail · Geschlecht · Kurs. Ohne Tabulator: „Nachname, Vorname“
 * oder „Vorname Nachname“ pro Zeile. Kopfzeilen werden übersprungen.
 */
export function listeErkennen(text) {
  const zeilen = [];
  for (const roh of String(text || "").replace(/\r\n?/g, "\n").split("\n")) {
    if (!roh.trim()) continue;
    let zellen;
    if (roh.includes("\t")) zellen = roh.split("\t").map((c) => c.trim());
    else if (roh.includes(";")) zellen = roh.split(";").map((c) => c.trim());
    else if (/^[^,]+,[^,@]+$/.test(roh.trim())) {
      const [nach, vor] = roh.split(",").map((c) => c.trim());
      zellen = [vor, nach];
    } else {
      const teile = roh.trim().split(/\s+/);
      zellen = [teile.slice(0, -1).join(" "), teile[teile.length - 1]];
    }
    if (kopfzeile(zellen)) continue;
    const [vorname = "", nachname = "", mail = "", g = "", n = "", schuelermail = ""] = zellen;
    zeilen.push({ ...leereZeile(), vorname, nachname, mail: mailsAus(mail).join(", "), schuelermail: schuelermail.trim(), geschlecht: geschlechtErkennen(g), niveau: niveauErkennen(n) });
  }
  return zeilen;
}

const schluessel = (z) => `${z.vorname.trim().toLocaleLowerCase("de")}|${z.nachname.trim().toLocaleLowerCase("de")}`;

/** Eingefügte Zeilen in die Maske übernehmen: gleiche Namen ergänzen nur fehlende Angaben. */
export function zeilenZusammenfuehren(vorhanden, neu) {
  const liste = vorhanden.filter((z) => !istLeer(z)).map((z) => ({ ...z }));
  const index = new Map(liste.map((z) => [schluessel(z), z]));
  let ergaenzt = 0;
  let hinzu = 0;
  for (const n of neu) {
    const da = index.get(schluessel(n));
    if (da) {
      for (const f of ["mail", "schuelermail", "geschlecht", "niveau"]) if (!da[f] && n[f]) da[f] = n[f];
      ergaenzt += 1;
    } else {
      const z = { ...n };
      liste.push(z);
      index.set(schluessel(z), z);
      hinzu += 1;
    }
  }
  return { zeilen: liste, ergaenzt, hinzu };
}

/**
 * Freundliche Hinweise je Zeile (Index → [Text]). Leere Zeilen haben keine Hinweise.
 * name: Vor- oder Nachname fehlt (Zeile wird nicht gespeichert) · mail: Adresse ohne @ · doppelt: Name schon in der Maske.
 */
export function zeilenPruefen(zeilen) {
  const hinweise = zeilen.map(() => ({}));
  const gesehen = new Set();
  zeilen.forEach((z, i) => {
    if (istLeer(z)) return;
    if (!z.vorname.trim() || !z.nachname.trim()) hinweise[i].name = "Vor- oder Nachname fehlt noch – diese Zeile wird so nicht gespeichert.";
    const falsch = mailsAus(z.mail).filter((a) => !mailOk(a));
    if (falsch.length) hinweise[i].mail = "Bitte prüfen: Eine Mailadresse braucht ein @.";
    if ((z.schuelermail || "").trim() && !mailOk(z.schuelermail.trim())) hinweise[i].schuelermail = "Bitte prüfen: Eine Mailadresse braucht ein @.";
    if (z.vorname.trim() && z.nachname.trim()) {
      const k = schluessel(z);
      if (gesehen.has(k)) hinweise[i].doppelt = "Gibt es schon in diesem Kurs.";
      gesehen.add(k);
    }
  });
  return hinweise;
}

/** Zeilen der Maske für einen Kurs: alle aktuellen Mitglieder, alphabetisch, dazu eine leere Zeile. */
export function zeilenAusKurs(z, kursId) {
  const k = m.kurs(z, kursId);
  const fest = k && k.kursart === "E-Kurs" ? "E" : k && k.kursart === "G-Kurs" ? "G" : "";
  const liste = m.mitgliedschaften(z, kursId)
    .map((zu) => ({ zu, p: m.person(z, zu.person) }))
    .filter((x) => x.p)
    .sort((a, b) => a.p.nachname.localeCompare(b.p.nachname, "de") || a.p.vorname.localeCompare(b.p.vorname, "de"))
    .map(({ zu, p }) => ({ personId: p.id, vorname: p.vorname, nachname: p.nachname, mail: elternmailsVon(p), schuelermail: p.schuelermail || "", geschlecht: p.geschlecht || "", niveau: fest || zu.niveau || "", klasse: k ? m.klasseVon(p, k.schuljahr) : "", belegung: zu.belegung || "" }));
  return [...liste, leereZeile()];
}

/** Elternmails einer Person an die Maske angleichen: neue Adressen als Kontakt, entfernte Adressen austragen. */
function mailsSetzen(p, text) {
  const soll = mailsAus(text);
  p.kontakte = p.kontakte || [];
  const sollKlein = new Set(soll.map((a) => a.toLocaleLowerCase("de")));
  for (const c of [...p.kontakte]) {
    const a = (c.email || "").trim();
    if (!a || sollKlein.has(a.toLocaleLowerCase("de"))) continue;
    if (!(c.name || "").trim() && !(c.telefon || "").trim()) p.kontakte = p.kontakte.filter((x) => x !== c);
    else c.email = "";
  }
  const ist = new Set(p.kontakte.map((c) => (c.email || "").trim().toLocaleLowerCase("de")).filter(Boolean));
  for (const a of soll) if (!ist.has(a.toLocaleLowerCase("de"))) p.kontakte.push({ id: m.neueId(), name: "", beziehung: "Eltern", telefon: "", email: a, nichtVerteiler: false });
}

/**
 * Maske speichern (innerhalb von tresor.aendern). Gibt { neu, aktualisiert, entfernt, uebersprungen } zurück.
 * - Zeilen mit personId: Angaben übernehmen (Namen, Geschlecht, E/G, Elternmail).
 * - Neue Zeilen: gibt es die Person schon in der App (gleicher Name), wird sie aufgenommen und nur Fehlendes ergänzt;
 *   sonst wird sie neu angelegt.
 * - Mitglieder, deren Zeile gelöscht wurde, verlassen den Kurs (ihre Einträge bleiben erhalten).
 * Zeilen ohne Vor- oder Nachnamen und doppelte Namen werden übersprungen.
 */
export function maskeSpeichern(d, kursId, zeilen, heute) {
  const k = d.kurse.find((x) => x.id === kursId);
  if (!k) throw new Error("Kurs fehlt");
  m.pruefeBeschreibbar(d, k.schuljahr);
  const niveauErlaubt = mitNiveau(k);
  const hinweise = zeilenPruefen(zeilen);
  const ergebnis = { neu: 0, aktualisiert: 0, entfernt: 0, uebersprungen: 0 };
  const behalten = new Set();
  // Klasse/Tutorium (dasselbe Feld „Klasse im Schuljahr“) und Sek-II-Belegung (Nachtrag 09.12.)
  const sekII = m.istSekII(k);
  const zusatzSetzen = (personId, z0, nurLeer = false) => {
    if (z0.klasse !== undefined && (z0.klasse || "").trim() && !(nurLeer && m.klasseVon(d.personen.find((x) => x.id === personId) || {}, k.schuljahr))) m.setzeKlasse(d, personId, k.schuljahr, z0.klasse.trim());
    else if (z0.klasse !== undefined && !nurLeer && z0.personId === personId && !(z0.klasse || "").trim()) m.setzeKlasse(d, personId, k.schuljahr, "");
    if (sekII && z0.belegung !== undefined) {
      const zu = d.zugehoerigkeiten.find((x) => x.kurs === kursId && x.person === personId && !x.bis);
      if (zu && (!nurLeer || !zu.belegung) && (z0.belegung || !nurLeer)) zu.belegung = z0.belegung || null;
    }
  };
  const niveauSetzen = (personId, niveau) => {
    if (!niveauErlaubt) return;
    const zu = d.zugehoerigkeiten.find((x) => x.kurs === kursId && x.person === personId && !x.bis);
    if (!zu) return;
    if (niveau) zu.niveau = niveau;
    else delete zu.niveau;
  };
  zeilen.forEach((z, i) => {
    if (istLeer(z)) return;
    if (hinweise[i].name || hinweise[i].doppelt) {
      if (z.personId) behalten.add(z.personId); // vorhandene Person bleibt im Kurs, nur die Änderung wird nicht gespeichert
      return void (ergebnis.uebersprungen += 1);
    }
    const vorname = z.vorname.trim();
    const nachname = z.nachname.trim();
    let p = z.personId ? d.personen.find((x) => x.id === z.personId) : null;
    if (p) {
      p.vorname = vorname;
      p.nachname = nachname;
      p.geschlecht = z.geschlecht || "";
      mailsSetzen(p, z.mail);
      p.schuelermail = (z.schuelermail || "").trim();
      m.inKursAufnehmen(d, kursId, p.id, heute);
      niveauSetzen(p.id, z.niveau);
      zusatzSetzen(p.id, z);
      ergebnis.aktualisiert += 1;
    } else {
      p = m.findeDoppelte(d, { vorname, nachname });
      if (p) {
        // Schon in der App (z. B. aus einem anderen Kurs): nur fehlende Angaben ergänzen
        if (!p.geschlecht && z.geschlecht) p.geschlecht = z.geschlecht;
        if (!elternmailsVon(p) && z.mail.trim()) mailsSetzen(p, z.mail);
        if (!p.schuelermail && (z.schuelermail || "").trim()) p.schuelermail = z.schuelermail.trim();
        m.inKursAufnehmen(d, kursId, p.id, heute);
        const zu = d.zugehoerigkeiten.find((x) => x.kurs === kursId && x.person === p.id && !x.bis);
        if (zu && !zu.niveau && z.niveau) niveauSetzen(p.id, z.niveau);
        zusatzSetzen(p.id, z, true);
        ergebnis.aktualisiert += 1;
      } else {
        p = m.neuePerson({ vorname, nachname });
        p.geschlecht = z.geschlecht || "";
        mailsSetzen(p, z.mail);
        p.schuelermail = (z.schuelermail || "").trim();
        d.personen.push(p);
        m.inKursAufnehmen(d, kursId, p.id, heute);
        niveauSetzen(p.id, z.niveau);
        zusatzSetzen(p.id, z);
        ergebnis.neu += 1;
      }
    }
    behalten.add(p.id);
  });
  for (const zu of d.zugehoerigkeiten.filter((x) => x.kurs === kursId && !x.bis)) {
    if (behalten.has(zu.person)) continue;
    zu.bis = heute;
    ergebnis.entfernt += 1;
  }
  return ergebnis;
}

// ---------- Klasse (Nachtrag 09.12.: „Wer ist in der Klasse?“) ----------
// Mitglieder einer Klasse sind alle Personen mit dieser Klassenangabe im Schuljahr – keine zweite Liste.
import { mitglieder as klassenMitglieder } from "./klassen.js";

/** Zeilen der Maske für eine Klasse: alle Personen mit dieser Klassenangabe, alphabetisch, plus leere Zeile. */
export function zeilenAusKlasse(z, klasse) {
  const liste = klassenMitglieder(z, klasse).map((p) => ({ ...leereZeile(), personId: p.id, vorname: p.vorname, nachname: p.nachname, mail: elternmailsVon(p), schuelermail: p.schuelermail || "", geschlecht: p.geschlecht || "", klasse: klasse.bezeichnung }));
  return [...liste, leereZeile()];
}

/**
 * Maske einer Klasse speichern (innerhalb von tresor.aendern):
 * vorhandene Zeilen → Angaben übernehmen; neue Zeilen → gibt es die Person schon (gleicher Name), bekommt sie die
 * Klassenangabe und nur fehlende Angaben, sonst wird sie angelegt; gelöschte Mitglieder verlieren die Klassenangabe.
 */
export function maskeSpeichernKlasse(d, klassenId, zeilen) {
  const klasse = (d.klassen || []).find((x) => x.id === klassenId);
  if (!klasse) throw new Error("Klasse fehlt");
  m.pruefeBeschreibbar(d, klasse.schuljahr);
  const vorher = new Set(klassenMitglieder(d, klasse).map((p) => p.id));
  const hinweise = zeilenPruefen(zeilen);
  const ergebnis = { neu: 0, aktualisiert: 0, entfernt: 0, uebersprungen: 0 };
  const behalten = new Set();
  zeilen.forEach((z, i) => {
    if (istLeer(z)) return;
    if (hinweise[i].name || hinweise[i].doppelt) {
      if (z.personId) behalten.add(z.personId);
      return void (ergebnis.uebersprungen += 1);
    }
    const vorname = z.vorname.trim();
    const nachname = z.nachname.trim();
    let p = z.personId ? d.personen.find((x) => x.id === z.personId) : null;
    if (p) {
      Object.assign(p, { vorname, nachname, geschlecht: z.geschlecht || "", schuelermail: (z.schuelermail || "").trim() });
      mailsSetzen(p, z.mail);
      ergebnis.aktualisiert += 1;
    } else {
      p = m.findeDoppelte(d, { vorname, nachname });
      if (p) {
        if (!p.geschlecht && z.geschlecht) p.geschlecht = z.geschlecht;
        if (!elternmailsVon(p) && z.mail.trim()) mailsSetzen(p, z.mail);
        if (!p.schuelermail && (z.schuelermail || "").trim()) p.schuelermail = z.schuelermail.trim();
        ergebnis.aktualisiert += 1;
      } else {
        p = m.neuePerson({ vorname, nachname });
        p.geschlecht = z.geschlecht || "";
        p.schuelermail = (z.schuelermail || "").trim();
        mailsSetzen(p, z.mail);
        d.personen.push(p);
        ergebnis.neu += 1;
      }
    }
    m.setzeKlasse(d, p.id, klasse.schuljahr, klasse.bezeichnung);
    behalten.add(p.id);
  });
  for (const pid of vorher) {
    if (behalten.has(pid)) continue;
    m.setzeKlasse(d, pid, klasse.schuljahr, "");
    ergebnis.entfernt += 1;
  }
  return ergebnis;
}
