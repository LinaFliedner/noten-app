#!/bin/sh
# Prüft, dass Farbwerte NUR im Farbblock der zentralen Stil-Datei stehen (Auftrag 13).
# Erlaubt: der :root-Block in css/stil.css und die Token-Liste KURSFARBEN_WERTE in js/speicher/modell.js
# (nur zum Zuordnen von Farbcodes aus Teacher Workspace). Aufruf: sh werkzeuge/pruefe-farben.sh
cd "$(dirname "$0")/.."
fehler=0
treffer=$(awk '/^\/\* ---------- Grundlagen ---------- \*\//{f=1} f' css/stil.css | grep -n -E "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" )
if [ -n "$treffer" ]; then echo "Farbwerte außerhalb des Farbblocks in css/stil.css:"; echo "$treffer"; fehler=1; fi
treffer=$(grep -n -E "#[0-9a-fA-F]{3,8}\b|rgba?\(" css/druck-hoch.css)
if [ -n "$treffer" ]; then echo "Farbwerte in css/druck-hoch.css:"; echo "$treffer"; fehler=1; fi
treffer=$(grep -rn -E "['\"]#[0-9a-fA-F]{6}['\"]|rgba?\( *[0-9]" js | grep -v "^js/speicher/modell.js:.*course-" )
if [ -n "$treffer" ]; then echo "Farbwerte im Programmcode:"; echo "$treffer"; fehler=1; fi
[ $fehler = 0 ] && echo "Keine verstreuten Farbwerte. Alle Farben stehen im Farbblock der Stil-Datei."
exit $fehler
