import http.server
import socketserver
import urllib.request
import urllib.error
import webbrowser
import re
import os

PORT = 8765
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

class GenshinCRMHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def do_GET(self):
        # Local CORS-free relay directly from your PC to public Enka.Network API
        match = re.match(r"^/api/enka/(\d{9,10})$", self.path)
        if match:
            uid = match.group(1)
            url = f"https://enka.network/api/uid/{uid}/"
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "GenshinCRM-Web/1.0 (Local Companion)"},
            )
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    body = resp.read()
                    self.send_response(resp.status)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Access-Control-Allow-Origin", "*")
                    self.end_headers()
                    self.wfile.write(body)
            except urllib.error.HTTPError as e:
                self.send_response(e.code)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(f'{{"error":"Enka HTTP {e.code}"}}'.encode("utf-8"))
            except Exception as e:
                self.send_response(502)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(f'{{"error":"{str(e)}"}}'.encode("utf-8"))
            return

        return super().do_GET()

if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), GenshinCRMHandler) as httpd:
        url = f"http://localhost:{PORT}/"
        print(f"===================================================")
        print(f"  Genshin CRM Web запущен локально: {url}")
        print(f"  Пуш-уведомления Windows и локальный Enka-мост АКТИВНЫ")
        print(f"  Не закрывайте это окно, пока открыта вкладка.")
        print(f"===================================================")
        webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nСервер остановлен.")
