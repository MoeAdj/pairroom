"""Verify the launcher and the files needed to use Pairroom offline."""

from html.parser import HTMLParser
import io
import unittest
from unittest.mock import patch

import start


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files = set()

    def handle_starttag(self, tag, attrs):
        for attr, value in attrs:
            if attr in ("src", "href") and value and not value.startswith("#"):
                self.files.add(value)


class AppTests(unittest.TestCase):
    def test_page_and_worker_files_exist(self):
        page = PageLinks()
        page.feed((start.WEB / "index.html").read_text(encoding="utf-8"))
        files = page.files | {
            "worker.js", "runner.py", "vendor/py/pyodide.js",
            "vendor/py/pyodide.asm.js", "vendor/py/pyodide.asm.wasm",
            "vendor/py/python_stdlib.zip", "vendor/py/pyodide-lock.json",
            "vendor/fonts/geist.woff2", "vendor/fonts/jetbrains-mono.woff2"
        }
        for path in files:
            with self.subTest(file=path):
                self.assertGreater((start.WEB / path).stat().st_size, 0)

    def test_launcher_only_serves_docs_folder_on_loopback(self):
        with patch.object(start, "ThreadingHTTPServer") as make:
            start.server_for(8765)
            address, handler = make.call_args.args
            self.assertEqual(address, ("127.0.0.1", 8765))
            self.assertEqual(handler.keywords["directory"], str(start.WEB))

    def test_http_responses_for_index_runtime_and_project_files(self):
        # Exercise the actual HTTP handler in memory without using a network port.
        class Request:
            def __init__(self, path):
                self.input = io.BytesIO(f"HEAD {path} HTTP/1.0\r\n\r\n".encode())
                self.output = io.BytesIO()

            def makefile(self, *args, **kwargs):
                return self.input

            def sendall(self, data):
                self.output.write(data)

        for path, status in [("/", "200 OK"), ("/vendor/py/pyodide.asm.wasm", "200 OK"),
                             ("/../start.py", "404"), ("/vendor/", "404")]:
            with self.subTest(path=path), patch.object(start.PairroomHandler, "log_message"):
                request = Request(path)
                start.PairroomHandler(request, ("127.0.0.1", 8000), None, directory=str(start.WEB))
                header = request.output.getvalue().decode("latin1")
                self.assertIn(status, header.splitlines()[0])
                if path.endswith(".wasm"):
                    self.assertIn("Content-type: application/wasm", header)

    def test_launch_opens_the_correct_tab_and_stops_cleanly(self):
        with patch.object(start, "server_for") as make, patch.object(start.webbrowser, "open") as open_tab, \
                patch("sys.argv", ["start.py", "--port", "9876"]), patch("builtins.print"):
            make.return_value.server_port = 9876
            make.return_value.serve_forever.side_effect = KeyboardInterrupt
            start.main()
            make.assert_called_once_with(9876)
            open_tab.assert_called_once_with("http://127.0.0.1:9876/")
            make.return_value.__exit__.assert_called_once()


if __name__ == "__main__":
    unittest.main()
