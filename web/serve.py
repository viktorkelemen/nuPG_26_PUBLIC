# /// script
# dependencies = ["soundfile"]
# ///
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from array import array
import mimetypes
import soundfile as sf
import sys

WEB = Path(__file__).resolve().parent
LIBRARY = WEB.parent / "nuPG_2026_release" / "TABLES"
TABLES = {p.name: p for p in sorted(LIBRARY.iterdir()) if p.suffix.lower() in {".wav", ".aif", ".aiff"}}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/api/tables":
            data, mime = json.dumps(list(TABLES)).encode(), "application/json"
        elif path.startswith("/api/table/") and path[11:] in TABLES:
            # The upstream table menu reads 4,096 values and resamples to 2,048.
            with sf.SoundFile(TABLES[path[11:]]) as f:
                chunk = f.buffer_read(4096, dtype="float32")
            raw = array("f")
            raw.frombytes(bytes(chunk))
            raw.extend([0] * max(0, 4096 - len(raw)))
            table = array("f")
            for i in range(2048):
                pos = i * 4095 / 2047
                j = int(pos)
                table.append(raw[j] + (raw[min(j + 1, 4095)] - raw[j]) * (pos - j))
            if sys.byteorder != "little":
                table.byteswap()
            data, mime = table.tobytes(), "application/octet-stream"
        else:
            file = WEB / ("index.html" if path == "/" else path[1:])
            if file.parent != WEB or file.suffix not in {".js", ".css", ".html"} or not file.is_file():
                return self.send_error(404)
            data, mime = file.read_bytes(), mimetypes.guess_type(file)[0]
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8794), Handler).serve_forever()
