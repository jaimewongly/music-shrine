"""Run the shrine on your own computer: python dev-server.py  (then open http://localhost:8180)

On Vercel, /api/deezer is a serverless function (api/deezer.js). This file serves the
site and does the same Deezer go-between job locally, so you don't need Node or Vercel.
"""

import http.server
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ALLOWED_PATH = re.compile(r"^(search/artist|artist/\d+(/(top|albums))?)$")
ROOT = Path(__file__).resolve().parent


class ShrineHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        if url.path == "/api/deezer":
            return self.proxy_deezer(urllib.parse.parse_qs(url.query))
        return super().do_GET()

    def end_headers(self):
        # Always serve the newest files while you're working on them.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def proxy_deezer(self, query):
        path = query.get("path", [""])[0]
        if not ALLOWED_PATH.match(path):
            return self.send_json(400, {"error": "That isn't a path the shrine knows about."})
        params = {k: query[k][0][:100] for k in ("q", "limit") if k in query}
        target = f"https://api.deezer.com/{path}?{urllib.parse.urlencode(params)}"
        try:
            with urllib.request.urlopen(target, timeout=8) as res:
                return self.send_json(200, json.load(res))
        except Exception as error:  # noqa: BLE001 - any failure is "couldn't reach"
            print("Deezer API error:", error, file=sys.stderr)
            return self.send_json(502, {"error": "Couldn't reach Deezer."})

    def send_json(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8180
    print(f"Music Shrine is open at http://localhost:{port}")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), ShrineHandler).serve_forever()
