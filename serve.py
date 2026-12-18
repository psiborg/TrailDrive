#!/usr/bin/env python3
"""Local web server for Trail Drive. Used by start.bat and start.sh.

usage: serve.py [port] [--lan] [--no-browser]
"""
import argparse
import functools
import os
import socket
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(SimpleHTTPRequestHandler):
    # Fixed types: on Windows the registry can label .js as text/plain, which blocks modules.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
        ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"  # on Windows this would let two servers share a port


def lan_address():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))  # sends nothing, only picks the outgoing interface
            return s.getsockname()[0]
        except OSError:
            return None


def main():
    ap = argparse.ArgumentParser(description="Run Trail Drive on this computer.")
    ap.add_argument("port", nargs="?", type=int, default=8000)
    ap.add_argument("--lan", action="store_true", help="also allow phones and PCs on your network")
    ap.add_argument("--no-browser", action="store_true", help="do not open a browser")
    a = ap.parse_args()

    handler = functools.partial(Handler, directory=ROOT)
    for port in range(a.port, a.port + 10):
        try:
            server = Server(("0.0.0.0" if a.lan else "127.0.0.1", port), handler)
            break
        except OSError:
            continue
    else:
        sys.exit(f"Ports {a.port} to {a.port + 9} are all in use. Try another, for example: 9000")

    url = f"http://localhost:{port}/"
    print(f"Trail Drive is running at {url}")
    if a.lan:
        ip = lan_address()
        print(f"On your phone, open http://{ip}:{port}/" if ip else "Could not work out this computer's network address.")
    print("Press Ctrl+C to stop.", flush=True)
    if not a.no_browser:
        threading.Timer(0.4, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
