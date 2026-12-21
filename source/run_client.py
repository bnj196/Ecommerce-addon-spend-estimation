"""
Standalone Frontend Client Server (port 3000).
Connects to Backend API Service at http://127.0.0.1:8000.
Run:
    .venv\\Scripts\\python.exe run_client.py
"""

import http.server
import os
import socketserver

CLIENT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend", "dist")
PORT = 3000


class ClientHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=CLIENT_DIR, **kwargs)

if __name__ == "__main__":
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), ClientHandler) as httpd:
        print(f"NoelCraft Client running at http://127.0.0.1:{PORT} (API -> http://127.0.0.1:8000)")
        httpd.serve_forever()
