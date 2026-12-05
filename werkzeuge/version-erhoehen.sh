#!/bin/sh
# Neue App-Version setzen, z. B.:  werkzeuge/version-erhoehen.sh 0.1.1
# Ändert js/version.js (die eine Quelle) und die Kommentarzeile in sw.js,
# damit jeder Browser die neue Version sicher bemerkt.
set -e
cd "$(dirname "$0")/.."
neu="$1"
case "$neu" in
  [0-9]*.[0-9]*.[0-9]*) ;;
  *) echo "Aufruf: werkzeuge/version-erhoehen.sh 0.1.1"; exit 1 ;;
esac
sed -i '' "s/NOTEN_APP_VERSION = \"[^\"]*\"/NOTEN_APP_VERSION = \"$neu\"/" js/version.js
sed -i '' "s|^// App-Version: .*|// App-Version: $neu|" sw.js
grep -n "NOTEN_APP_VERSION =" js/version.js
grep -n "^// App-Version:" sw.js
