#!/usr/bin/env python3
"""Recorta uma folha de materiais (3 colunas x 2 linhas) nas texturas que model.js usa.

Uso: python3 tools/cabin3d/materials.py folha.jpeg tools/cabin3d/textures-NOME [quadrado=modo[:x0,y0,x1,y1] ...]
Ordem dos quadrados: paint, liner, plate / steel, vinyl, (vazio).

Cada quadrado é emendado de um jeito. Para padrão repetido (losangos, estampa) use `quadrado=repeat` (ou `even`, que antes iguala a luz); para material
sem desenho, `blend`; `keep` deixa como veio. O recorte opcional (em pixels do quadrado) serve para fugir de um
defeito da imagem gerada.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

SIZE = 256
INSET = 3    # a folha gerada costuma misturar um pouco os vizinhos na borda


def flatten(a):
    """Tira o degradê de luz, mantendo o detalhe: cada ponto volta para a cor média."""
    low = np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(40)), float)
    return np.clip(a - low + a.mean((0, 1)), 0, 255)


def blend_edges(a, margin=40):
    """Disfarça a emenda: perto das bordas, mistura com a própria textura deslocada meia volta."""
    h, w = a.shape[:2]
    ramp = lambda n: np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / margin, 0, 1)
    keep = np.minimum.outer(ramp(h), ramp(w))[..., None]
    return a * keep + np.roll(a, (h // 2, w // 2), (0, 1)) * (1 - keep)


def whole_periods(a):
    """Padrão repetido (trama, estampa): corta num número inteiro de repetições."""
    def length(axis):
        line = np.moveaxis(a.mean(2), axis, 0)
        n = len(line)
        # Quanto a imagem difere dela mesma deslocada: o menor valor é o período que cabe.
        error = {s: np.abs(line[s:] - line[:n - s]).mean() for s in range(int(n * 0.45), n - 12)}
        best = min(error, key=error.get)
        return best if error[best] < np.abs(line - line.mean()).mean() * 0.8 else n    # sem período claro: inteiro
    return a[:length(0), :length(1)]


MODES = {
    'blend': lambda a: blend_edges(flatten(a)),
    'soft': lambda a: blend_edges(flatten(a), 80),
    'repeat': whole_periods,
    'even': lambda a: whole_periods(flatten(a)),    # padrão repetido que veio com a luz desigual
    'keep': lambda a: a,
}
# Nome de cada quadrado e o modo padrão.
CELLS = [('paint', 'blend'), ('liner', 'soft'), ('plate', 'repeat'), ('steel', 'blend'), ('vinyl', 'keep')]


def main():
    sheet_path, out = sys.argv[1], sys.argv[2]
    sheet = Image.open(sheet_path).convert('RGB')
    w, h = sheet.width / 3, sheet.height / 2
    options = dict(arg.split('=') for arg in sys.argv[3:])
    os.makedirs(out, exist_ok=True)
    for i, (name, default) in enumerate(CELLS):
        mode, _, region = options.get(name, default).partition(':')
        x, y = i % 3 * w, i // 3 * h
        inset = 0 if mode in ('keep', 'repeat', 'even') else INSET
        cell = sheet.crop((round(x) + inset, round(y) + inset, round(x + w) - inset, round(y + h) - inset))
        if region:
            cell = cell.crop(tuple(int(v) for v in region.split(',')))
        pixels = MODES[mode](np.asarray(cell, float))
        # Recorte estreito: repete lado a lado até ficar quase quadrado, para o desenho não esticar.
        height, width = pixels.shape[:2]
        pixels = np.tile(pixels, (max(1, round(width / height)), max(1, round(height / width)), 1))
        tile = Image.fromarray(pixels.astype(np.uint8))
        tile.resize((SIZE, SIZE), Image.LANCZOS).save(os.path.join(out, name + '.png'))


main()
