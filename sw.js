// Offline-Helfer (Service Worker) von Grade Garden (intern weiter „noten-app“).
// Er speichert die Programmdateien auf dem Gerät, damit die App ohne Netz startet.
// Er gilt nur für den Pfad /noten-app/ und fasst nur eigene Caches (Präfix „noten-app-“) an.
// App-Version: 0.37.0
// (Die Zeile oben wird von werkzeuge/version-erhoehen.sh mitgeändert, damit Browser das Update sicher bemerken.)

importScripts("./js/version.js");

const PRAEFIX = "noten-app-";
const CACHE = PRAEFIX + self.NOTEN_APP_VERSION;

// Alle Dateien, die offline verfügbar sein müssen.
// Prüfen mit: werkzeuge/pruefe-dateiliste.sh
const DATEIEN = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/stil.css",
  "./css/druck-hoch.css",
  "./fonts/HomemadeApple-Regular.ttf",
  "./fonts/SueEllenFrancisco-Regular.ttf",
  "./assets/hintergrund/papier-hintergrund.webp",
  "./assets/bilder/kaffeetasse.png",
  "./assets/bilder/grade-garden-logo.webp",
  "./assets/bilder/grade-garden-logo.png",
  "./assets/bilder/logo-pflanzen.webp",
  "./assets/bilder/logo-pflanzen.png",
  "./assets/icons/apple-touch-icon-180.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/app-icon-1024.png",
  "./js/funktionen/marke.js",
  "./js/funktionen/sicherung.js",
  "./js/funktionen/weiterarbeiten.js",
  "./js/funktionen/wordtabelle.js",
  "./js/funktionen/kurslistemaske.js",
  "./js/funktionen/sitzanpassen.js",
  "./js/funktionen/sbfenster.js",
  "./js/funktionen/bemerkungswahl.js",
  "./js/funktionen/tpudetail.js",
  "./js/ansichten/tpuansicht.js",
  "./js/ansichten/verteiler.js",
  "./js/speicher/verteiler.js",
  "./js/speicher/notensperre.js",
  "./js/speicher/rueckmeldung.js",
  "./js/funktionen/notensperrung.js",
  "./js/funktionen/rueckmeldekarte.js",
  "./js/funktionen/merkmale.js",
  "./js/funktionen/notenmarke.js",
  "./js/funktionen/sitzplanbild.js",
  "./js/funktionen/quartale.js",
  "./js/speicher/abgabe.js",
  "./js/speicher/entwicklung.js",
  "./js/speicher/entwicklungskatalog.js",
  "./js/funktionen/entwicklungskarte.js",
  "./js/speicher/fehlzeiten.js",
  "./js/funktionen/fehlzeitanzeige.js",
  "./js/speicher/leistungstypen.js",
  "./js/speicher/tpu.js",
  "./js/speicher/startzaehler.js",
  "./js/speicher/twausfaelle.js",
  "./js/speicher/kursliste.js",
  "./icons/favicon.svg",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./assets/smileys/smiley-1.png",
  "./assets/smileys/smiley-2.png",
  "./assets/smileys/smiley-3.png",
  "./assets/smileys/smiley-4.png",
  "./assets/smileys/smiley-5.png",
  "./js/version.js",
  "./js/app.js",
  "./js/kern/dom.js",
  "./js/kern/geraet.js",
  "./js/kern/popup.js",
  "./js/kern/seite.js",
  "./js/kern/ziehen.js",
  "./js/kern/symbole.js",
  "./js/kern/zeit.js",
  "./js/speicher/format.js",
  "./js/speicher/idb.js",
  "./js/speicher/krypto.js",
  "./js/speicher/modell.js",
  "./js/speicher/namensliste.js",
  "./js/speicher/raeume.js",
  "./js/speicher/bewertung.js",
  "./js/speicher/beobachtungen.js",
  "./js/speicher/beobachtungsstart.js",
  "./js/speicher/korrekturen.js",
  "./js/speicher/klassen.js",
  "./js/speicher/tw.js",
  "./js/speicher/aufgaben.js",
  "./js/speicher/stempel.js",
  "./js/speicher/listen.js",
  "./js/speicher/nachbarn.js",
  "./js/speicher/sitzhistorie.js",
  "./js/speicher/sitzregeln.js",
  "./js/speicher/sitzvorschlag.js",
  "./js/speicher/noten.js",
  "./js/speicher/sitzplan.js",
  "./js/speicher/passkey.js",
  "./js/speicher/tresor.js",
  "./js/speicher/unterricht.js",
  "./js/funktionen/autosperre.js",
  "./js/funktionen/entwurf.js",
  "./js/funktionen/bewerten.js",
  "./js/funktionen/beobachten.js",
  "./js/funktionen/vorschlag.js",
  "./js/funktionen/druckhoch.js",
  "./js/funktionen/druckvorschau.js",
  "./js/funktionen/ohnebewertung.js",
  "./js/funktionen/twzeichen.js",
  "./js/funktionen/journal.js",
  "./js/funktionen/korrekturtracker.js",
  "./js/funktionen/kopfleiste.js",
  "./js/funktionen/wochenraster.js",
  "./js/funktionen/vorschlag-worker.js",
  "./js/funktionen/leistungsanzeige.js",
  "./js/funktionen/notenauswahl.js",
  "./js/funktionen/notendruck.js",
  "./js/funktionen/erinnerungen.js",
  "./js/funktionen/installhinweis.js",
  "./js/funktionen/kurszuordnung.js",
  "./js/funktionen/loeschen.js",
  "./js/funktionen/schuelerimport.js",
  "./js/funktionen/updates.js",
  "./js/funktionen/wiederherstellen.js",
  "./js/funktionen/wochensicherung.js",
  "./js/funktionen/zwischenstufen.js",
  "./js/ansichten/codefeld.js",
  "./js/ansichten/einrichtung.js",
  "./js/ansichten/einstellungen.js",
  "./js/ansichten/hauptrahmen.js",
  "./js/ansichten/kurse.js",
  "./js/ansichten/raumeditor.js",
  "./js/ansichten/schnellbewertung.js",
  "./js/ansichten/verlauf.js",
  "./js/ansichten/beobachtungen.js",
  "./js/ansichten/beobachtungenperson.js",
  "./js/ansichten/feedback.js",
  "./js/ansichten/korrekturen.js",
  "./js/ansichten/sitzregeln.js",
  "./js/ansichten/sitzhistorie.js",
  "./js/ansichten/notengespraech.js",
  "./js/ansichten/klassenleitung.js",
  "./js/ansichten/teacherworkspace.js",
  "./js/ansichten/kalender.js",
  "./js/ansichten/notenrechner.js",
  "./js/speicher/notenrechner.js",
  "./js/speicher/erinnerungheute.js",
  "./js/funktionen/wieliefsheute.js",
  "./js/ansichten/notentracker.js",
  "./js/ansichten/abhaklisten.js",
  "./js/ansichten/auslosen.js",
  "./js/ansichten/noten.js",
  "./js/ansichten/schueler.js",
  "./js/ansichten/schuljahr.js",
  "./js/ansichten/schuljahrwahl.js",
  "./js/ansichten/sitzplaene.js",
  "./js/ansichten/sitzplaneditor.js",
  "./js/ansichten/sitzplanansicht.js",
  "./js/ansichten/sperre.js",
  "./js/ansichten/start.js",
  "./js/ansichten/stundenplan.js",
];

self.addEventListener("install", (ereignis) => {
  ereignis.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" }))))
  );
  // Kein skipWaiting: Die neue Version wartet, bis die Lehrkraft „jetzt aktualisieren“ tippt.
});

self.addEventListener("activate", (ereignis) => {
  ereignis.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(PRAEFIX) && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (ereignis) => {
  if (ereignis.data === "noten-app:aktivieren") self.skipWaiting();
});

self.addEventListener("fetch", (ereignis) => {
  const anfrage = ereignis.request;
  if (anfrage.method !== "GET") return;
  const url = new URL(anfrage.url);
  const bereich = new URL(self.registration.scope);
  if (url.origin !== bereich.origin || !url.pathname.startsWith(bereich.pathname)) return;

  ereignis.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (anfrage.mode === "navigate") {
        const seite = await cache.match("./index.html");
        if (seite) return seite;
      }
      const treffer = await cache.match(anfrage, { ignoreSearch: true });
      if (treffer) return treffer;
      return fetch(anfrage);
    })()
  );
});
