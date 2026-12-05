#!/bin/sh
# Startet die App lokal unter http://localhost:8765/noten-app/ (wie später auf GitHub Pages).
# Es wird NUR der Ordner noten-app bereitgestellt, keine anderen Ordner.
# Der Testserver verbietet dem Browser das Zwischenspeichern, damit Änderungen sofort sichtbar sind.
set -e
projekt="$(cd "$(dirname "$0")/.." && pwd)"
basis="$(mktemp -d)"
ln -s "$projekt" "$basis/noten-app"
port="${PORT:-8765}"
echo "Noten-App läuft unter: http://localhost:$port/noten-app/"
exec python3 -c '
import http.server, sys, functools
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), functools.partial(H, directory=sys.argv[2])).serve_forever()
' "$port" "$basis"
