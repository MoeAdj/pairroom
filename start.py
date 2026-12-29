"""Start Pairroom on this computer using only the Python standard library."""

import argparse
import errno
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

WEB = Path(__file__).resolve().parent / "docs"
HOST = "127.0.0.1"
DEFAULT_PORT = 8765


class PairroomHandler(SimpleHTTPRequestHandler):
    # Some systems lack a MIME type for WebAssembly.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".js": "text/javascript",
        ".py": "text/plain",
        ".woff2": "font/woff2",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404, "File not found")

    def log_request(self, code="-", size="-"):
        if str(code).startswith(("4", "5")):
            super().log_request(code, size)


def server_for(port):
    # Serve only the app. Python typed into the editor runs in the browser.
    handler = partial(PairroomHandler, directory=str(WEB))
    return ThreadingHTTPServer((HOST, port), handler)


def main():
    parser = argparse.ArgumentParser(description="Open Pairroom on your computer.")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--no-browser", action="store_true", help="Print the URL without opening it.")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("Choose a port between 1 and 65535.")
    for name in ("index.html", "runner.py", "vendor/py/pyodide.asm.wasm"):
        if not (WEB / name).is_file():
            parser.error(f"Missing docs/{name}. Extract the entire Pairroom folder first.")
    try:
        server = server_for(args.port)
    except OSError as error:
        if error.errno == errno.EADDRINUSE:
            other = DEFAULT_PORT + 1 if args.port == DEFAULT_PORT else DEFAULT_PORT
            parser.error(f"Port {args.port} is in use. Stop the other server or run python3 start.py --port {other}")
        parser.error(str(error))

    url = f"http://{HOST}:{server.server_port}/"
    with server:
        print(f"Pairroom is running at {url}", flush=True)
        print("Keep this terminal open. Press Control+C to stop.", flush=True)
        if not args.no_browser:
            try:
                webbrowser.open(url)
            except (OSError, webbrowser.Error):
                print("Open the address above in a browser.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nPairroom stopped.")


if __name__ == "__main__":
    main()
