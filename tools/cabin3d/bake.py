#!/usr/bin/env python3
"""Gera as pinturas da cabine a partir de model.js, usando o Firefox sem janela (precisa do Pillow).

Uso: python3 tools/cabin3d/bake.py [pasta de saida]    (padrao: assets/cabin, a do jogo)
Grava uma pasta por acabamento (THEMES em model.js).
"""
import base64
import functools
import http.server
import io
import os
import subprocess
import sys
import tempfile
import threading

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'cabin')
PREFS = {
    'webgl.force-enabled': 'true', 'webgl.forbid-software': 'false', 'gfx.webrender.software': 'true',
    'browser.cache.disk.enable': 'false', 'toolkit.startup.max_resumed_crashes': '-1',
}

SUPERSAMPLE = 3    # o mesmo de bake.html
COLORS = 128

done = threading.Event()
failed = []


def pixel_art(data):
    """Reduz a foto ampliada, com recorte duro (sem meio transparente) e paleta limitada."""
    big = Image.open(io.BytesIO(data)).convert('RGBA')
    size = (big.width // SUPERSAMPLE, big.height // SUPERSAMPLE)
    small = big.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
    alpha = small.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    flat = small.convert('RGB').quantize(COLORS, dither=Image.Dither.NONE).convert('RGBA')
    flat.putalpha(alpha)
    return flat


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *args):
        pass

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode()
        if self.path.startswith('/save/'):
            folder, file = self.path.split('/')[-2:]
            name = os.path.join(os.path.basename(folder), os.path.basename(file) + '.png')
            os.makedirs(os.path.join(OUT, os.path.dirname(name)), exist_ok=True)
            pixel_art(base64.b64decode(body.split(',')[1])).save(os.path.join(OUT, name), optimize=True)
            print(name)
        elif self.path == '/error':
            failed.append(body)
        self.send_response(200)
        self.end_headers()
        if self.path in ('/done', '/error'):
            done.set()


def main():
    os.makedirs(OUT, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory() as profile:
        with open(os.path.join(profile, 'user.js'), 'w') as file:
            file.writelines(f'user_pref("{key}", {value});\n' for key, value in PREFS.items())
        url = f'http://127.0.0.1:{server.server_port}/tools/cabin3d/bake.html'
        browser = subprocess.Popen(
            ['firefox', '--headless', '--new-instance', '--profile', profile, url],
            env={**os.environ, 'LIBGL_ALWAYS_SOFTWARE': '1', 'MOZ_WEBRENDER': '0'},
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        finished = done.wait(400)
        browser.terminate()
        browser.wait(20)
    if failed or not finished:
        sys.exit(failed[0] if failed else 'o Firefox nao respondeu')


main()
