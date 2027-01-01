"""Local preview of the standalone page and its social preview image."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path)
        if url.path in ("/yuchu", "/yuhuai"):
            self.send_response(308)
            self.send_header("Location", url.path + "/" + ("?" + url.query if url.query else ""))
            self.end_headers()
            return
        if url.path in ("/yuchu/", "/yuchu/index.html", "/yuhuai/", "/yuhuai/index.html"):
            name, mime = "index.html", "text/html; charset=utf-8"
        elif url.path == "/yuchu/yuchu-social-preview.jpg":
            name, mime = "yuchu-social-preview.jpg", "image/jpeg"
        else:
            self.send_error(404)
            return
        body = (Path(__file__).resolve().parents[1] / "dist" / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    do_HEAD = do_GET


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Site) as server:
        print(f"http://127.0.0.1:{server.server_port}/yuchu/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
