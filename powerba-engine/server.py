#!/usr/bin/env python3
"""PowerBA engine server: full DashCraft Rust engine behind HTTP.

Spawns `dashcraft serve --stdio` (JSON-lines RPC, pbi-ops registry) and
exposes it to the browser:
  GET  /            engine page (upload .pbix, canvas render, click)
  GET  /health      {"ok":true,"engine":"dashcraft","commands":N}
  POST /upload      multipart file -> saved under uploads/, doc.open
  POST /rpc         {"method":"canvas.render","params":{...}}
Static files are served from this folder and ../ (charts, logo).
DashCraft: MIT OR Apache-2.0, copyright Jack Sweeney and contributors.
"""
import json, os, subprocess, sys, threading, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent
UPLOADS = ROOT / "uploads"
UPLOADS.mkdir(exist_ok=True)
BIN = os.environ.get("POWERBA_ENGINE_BIN") or str(
    Path.home() / "workspace/dashcraft-src/target/release/dashcraft")
PORT = int(os.environ.get("PORT", "8791"))

class Engine:
    def __init__(self):
        self.lock = threading.Lock()
        self.seq = 0
        self.proc = subprocess.Popen(
            [BIN, "serve", "--stdio", "--read-root", str(UPLOADS),
             "--write-root", str(UPLOADS)],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, text=True, bufsize=1)
    def call(self, method, params):
        with self.lock:
            self.seq += 1
            rid = self.seq
            self.proc.stdin.write(json.dumps(
                {"jsonrpc": "2.0", "id": rid, "method": method,
                 "params": params or {}}) + "\n")
            self.proc.stdin.flush()
            while True:
                line = self.proc.stdout.readline()
                if not line:
                    raise RuntimeError("engine stopped")
                msg = json.loads(line)
                if msg.get("id") == rid:
                    if "error" in msg:
                        raise RuntimeError(json.dumps(msg["error"]))
                    return msg.get("result")

ENGINE = None
def engine():
    global ENGINE
    if ENGINE is None:
        ENGINE = Engine()
    return ENGINE

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/health":
            try:
                cmds = engine().call("commands.list", {})
                n = len(cmds.get("commands", cmds)) if isinstance(cmds, dict) else 0
                return self.send_json({"ok": True, "engine": "dashcraft-rust",
                                       "commands": n})
            except Exception as e:
                return self.send_json({"ok": False, "error": str(e)}, 500)
        if path in ("/", "/index.html"):
            return self.serve_file(ROOT / "index.html", "text/html")
        # static: this folder first, then parent (js/, css/, logo)
        rel = path.lstrip("/")
        for base in (ROOT, PARENT):
            f = (base / rel).resolve()
            if f.is_file() and str(f).startswith(str(base.resolve())):
                ctype = {".html": "text/html", ".js": "text/javascript",
                         ".css": "text/css", ".png": "image/png",
                         ".svg": "image/svg+xml", ".json": "application/json"
                         }.get(f.suffix, "application/octet-stream")
                return self.serve_file(f, ctype)
        self.send_json({"error": "not found"}, 404)
    def serve_file(self, f, ctype):
        body = f.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        try:
            if self.path == "/rpc":
                req = json.loads(body)
                result = engine().call(req["method"], req.get("params"))
                return self.send_json({"result": result})
            if self.path == "/upload":
                name = self.headers.get("X-Filename", "dashboard.pbix")
                name = Path(name).name or "dashboard.pbix"
                dest = UPLOADS / f"{uuid.uuid4().hex[:8]}-{name}"
                dest.write_bytes(body)
                opened = engine().call("doc.open", {"path": str(dest)})
                pages = engine().call("report.pages",
                                      {"docId": opened["docId"]})
                return self.send_json({"opened": opened, "pages": pages,
                                       "file": name})
            self.send_json({"error": "not found"}, 404)
        except Exception as e:
            self.send_json({"error": str(e)}, 500)

if __name__ == "__main__":
    print(f"PowerBA engine on http://127.0.0.1:{PORT} bin={BIN}")
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
