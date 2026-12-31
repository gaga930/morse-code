"""Serve the Morse torch page over HTTPS so phones can use the camera torch."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import ssl
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CERT = ROOT / "certs" / "cert.pem"
KEY = ROOT / "certs" / "key.pem"
HOST = "0.0.0.0"
PORT = 8443


def main() -> None:
    if not CERT.exists() or not KEY.exists():
        raise SystemExit("找不到 certs/cert.pem 或 certs/key.pem，請先產生本機憑證。")

    handler = lambda *args, **kwargs: SimpleHTTPRequestHandler(
        *args, directory=str(ROOT), **kwargs
    )
    server = ThreadingHTTPServer((HOST, PORT), handler)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(certfile=str(CERT), keyfile=str(KEY))
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print(f"HTTPS server: https://127.0.0.1:{PORT}/")
    print(f"Phone URL:    https://192.168.1.111:{PORT}/")
    server.serve_forever()


if __name__ == "__main__":
    main()
