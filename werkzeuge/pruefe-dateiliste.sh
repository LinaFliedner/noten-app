#!/bin/sh
# Prüft, ob alle Programmdateien in der Offline-Liste von sw.js stehen.
cd "$(dirname "$0")/.."
fehlt=0
for datei in index.html manifest.webmanifest $(find css js fonts icons assets -type f \( -name '*.js' -o -name '*.css' -o -name '*.ttf' -o -name '*.png' -o -name '*.svg' \) | sort); do
  if ! grep -q "\"./$datei\"" sw.js; then echo "Fehlt in sw.js: $datei"; fehlt=1; fi
done
[ $fehlt -eq 0 ] && echo "Alle Dateien sind in der Offline-Liste."
exit $fehlt
