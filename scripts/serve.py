#!/usr/bin/env python3
"""本機／同 Wi-Fi 手機預覽（支援 HTTP Range，播 MP3 需要）。

用法：
    python scripts/serve.py                 # 任何裝置都可連，預設 8770
    python scripts/serve.py 8770            # 指定埠
    python scripts/serve.py 8770 --https    # 需要同資料夾有 cert.pem + key.pem

注意：http://<內網IP> 在手機屬「不安全來源」，麥克風會被封鎖。
只看畫面／聽音檔／TTS 可以用 http；要在手機錄音，請用 https（GitHub Pages、
自簽憑證或 tunnel），或改用 127.0.0.1 的電腦本身。
"""
import os
import sys
import re
import socket
import ssl
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8770
USE_HTTPS = "--https" in sys.argv
HOST = "0.0.0.0"
for a in sys.argv[1:]:
    if a.isdigit():
        PORT = int(a)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            return super().send_head()
        rng = self.headers.get("Range")
        if not rng or not os.path.isfile(path):
            return super().send_head()

        m = re.match(r"bytes=(\d*)-(\d*)", rng)
        if not m:
            return super().send_head()
        size = os.path.getsize(path)
        start = int(m.group(1)) if m.group(1) else 0
        end = int(m.group(2)) if m.group(2) else size - 1
        end = min(end, size - 1)
        if start > end:
            self.send_error(416)
            return None

        f = open(path, "rb")
        f.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        return _Slice(f, end - start + 1)


class _Slice:
    def __init__(self, fp, length):
        self.fp, self.length = fp, length

    def read(self, n=-1):
        if self.length <= 0:
            return b""
        data = self.fp.read(self.length if n is None or n < 0 else min(n, self.length))
        self.length -= len(data)
        return data

    def close(self):
        self.fp.close()


def lan_ips():
    ips = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ips.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip not in ips and not ip.startswith("127.") and not ip.startswith("169.254."):
                ips.append(ip)
    except OSError:
        pass
    return ips


if __name__ == "__main__":
    os.chdir(ROOT)
    scheme = "https" if USE_HTTPS else "http"
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    if USE_HTTPS:
        cert, key = os.path.join(ROOT, "cert.pem"), os.path.join(ROOT, "key.pem")
        if not (os.path.isfile(cert) and os.path.isfile(key)):
            print("找不到 cert.pem / key.pem，改用 http。")
        else:
            ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            ctx.load_cert_chain(cert, key)
            server.socket = ctx.wrap_socket(server.socket, server_side=True)

    print("電腦：%s://127.0.0.1:%d" % (scheme, PORT))
    for ip in lan_ips():
        print("手機：%s://%s:%d" % (scheme, ip, PORT))
    if not USE_HTTPS:
        print("（手機用上面網址可看畫面、聽音檔；麥克風錄音要用 https）")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
