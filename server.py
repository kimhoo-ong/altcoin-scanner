#!/usr/bin/env python3
"""
ALTSCANNER - Binance Futures Tracker
Run: python server.py
Then open: http://localhost:8765
"""
import json
import urllib.request
import urllib.error
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import traceback

BINANCE = "https://fapi.binance.com"

def binance(path, params=""):
    url = f"{BINANCE}{path}?{params}" if params else f"{BINANCE}{path}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read())

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # suppress noisy logs

    def send_json(self, data, status=200):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", len(body))
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path, mime):
        try:
            with open(path, "rb") as f:
                body = f.read()
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", len(body))
            self.end_headers()
            self.wfile.write(body)
        except FileNotFoundError:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)

        if parsed.path == "/" or parsed.path == "/index.html":
            self.send_file("index.html", "text/html")

        elif parsed.path == "/api/exchange":
            try:
                data = binance("/fapi/v1/exchangeInfo")
                self.send_json(data)
            except Exception as e:
                self.send_json({"error": str(e)}, 500)

        elif parsed.path == "/api/tickers":
            try:
                data = binance("/fapi/v1/ticker/24hr")
                self.send_json(data)
            except Exception as e:
                self.send_json({"error": str(e)}, 500)

        elif parsed.path == "/api/klines":
            try:
                sym = qs.get("symbol", [""])[0]
                interval = qs.get("interval", ["1h"])[0]
                limit = qs.get("limit", ["120"])[0]
                data = binance("/fapi/v1/klines", f"symbol={sym}&interval={interval}&limit={limit}")
                self.send_json(data)
            except Exception as e:
                self.send_json({"error": str(e)}, 500)
        else:
            self.send_response(404)
            self.end_headers()

if __name__ == "__main__":
    port = 8765
    server = HTTPServer(("", port), Handler)
    print(f"""
╔══════════════════════════════════════╗
║   ALTSCANNER — Binance Tracker       ║
╠══════════════════════════════════════╣
║  Server running at:                  ║
║  http://localhost:{port}               ║
║                                      ║
║  Open the URL in your browser        ║
║  Press Ctrl+C to stop                ║
╚══════════════════════════════════════╝
""")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
