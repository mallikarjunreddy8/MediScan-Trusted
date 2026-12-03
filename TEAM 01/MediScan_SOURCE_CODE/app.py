"""Launch the MediScan scan interface with a local Python screening service."""
import json
import webbrowser
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from screening import perception, decision_agent, record_agent, code_fields

WEB = Path(__file__).resolve().parent / "web"
ALERTS = json.loads((WEB / "data/alerts.json").read_text(encoding="utf-8"))["alerts"]

class Page(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def do_POST(self):
        if self.path != "/api/screen":
            self.send_error(404)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 1000000:
                raise ValueError()
            evidence = json.loads(self.rfile.read(size))
            typed = evidence.get("typed") or {}
            fields = perception(evidence.get("text", ""))
            fields["batch"] = typed.get("batch") or fields["batch"]
            code = next((c for c in evidence.get("codes", []) if isinstance(c, str)), "")
            batch = fields["batch"] or code_fields(code)[0]
            result = decision_agent(fields, record_agent(batch, ALERTS), code=code,
                                    expiry_override=typed.get("exp", ""))
        except (ValueError, TypeError, AttributeError):
            self.send_error(400)
            return
        body = json.dumps(result).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Page) as server:
        url = f"http://localhost:{server.server_port}/"
        print(url, flush=True)
        webbrowser.open(url)
        server.serve_forever()
