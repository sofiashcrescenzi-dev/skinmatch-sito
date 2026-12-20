#!/usr/bin/env python3
"""LA CARTA DI SKINMATCH (Nanni, 20/12/2026). Solo strumenti di Skinmatch: pezzi di carta tagliata per i video HyperFrames.

  python3 scripts/social/carta.py <cartella-video>

Legge <cartella>/carta.json e scrive <cartella>/assets/carta/<nome>.webp più assets/carta.js (window.CARTA = {nome: [w, h, m]}).
Ogni pezzo è fatto di strati (rett, tondo, ellisse, poli) disegnati uno sopra l'altro. Ogni strato ha il bordo strappato
(una maschera sfumata tagliata con un rumore), il bianco della carta dove si è strappata, la grana e un'ombra corta sotto.
Si disegna a scala 2 (il palco è 1080 × 1920 portato a 1440 × 2560): la carta resta nitida anche quando la camera entra.

carta.json: {"seme": 7, "pezzi": [{"nome": "vaso", "w": 120, "h": 160, "strati": [
    {"forma": "rett", "box": [0, 30, 120, 130], "r": 24, "colore": "#F6DDCC", "bordo": 3},
    {"forma": "rett", "box": [10, 0, 100, 36], "r": 10, "colore": "#4A2C1F"}]}]}
box = [x, y, larghezza, altezza] dentro il pezzo; poli = "punti": [[x, y], ...]; strappo 0-1 (0,5 di base); bordo in px
(0 = senza bianco); "ombra": false per toglierla; "grana" 0-1.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 2       # scala di disegno
M = 22      # margine intorno al pezzo (bordo, strappo, ombra), in px del palco


def colore(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def rumore(rng, w, h, passo):
    """rumore morbido: una griglia casuale ingrandita"""
    gw, gh = max(2, w // passo + 2), max(2, h // passo + 2)
    g = Image.fromarray((rng.random((gh, gw)) * 255).astype(np.uint8))
    return np.asarray(g.resize((w, h), Image.BICUBIC), dtype=np.float32) / 255.0


def maschera(st, W, H):
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)
    f = st['forma']
    if f in ('rett', 'tondo', 'ellisse'):
        x, y, w, h = [(v + M) * S for v in st['box'][:2]] + [v * S for v in st['box'][2:]]
        if f == 'rett':
            d.rounded_rectangle([x, y, x + w, y + h], radius=st.get('r', 0) * S, fill=255)
        else:
            d.ellipse([x, y, x + w, y + h], fill=255)
    elif f == 'poli':
        d.polygon([((px + M) * S, (py + M) * S) for px, py in st['punti']], fill=255)
    return np.asarray(im, dtype=np.float32) / 255.0


def taglia(m, rng, strappo, spessore):
    """il bordo strappato: la maschera sfumata, tagliata a una soglia che varia col rumore"""
    H, W = m.shape
    sf = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2 * S)), dtype=np.float32) / 255.0
    n = 0.65 * rumore(rng, W, H, 9 * S) + 0.35 * rumore(rng, W, H, 3 * S) - 0.5
    corpo = sf > (0.5 + n * 0.55 * strappo)
    if spessore <= 0:
        return corpo, None
    sb = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur((2.2 + spessore * 0.9) * S)), dtype=np.float32) / 255.0
    n2 = 0.6 * rumore(rng, W, H, 7 * S) + 0.4 * rumore(rng, W, H, 2 * S) - 0.5
    bianco = sb > (0.28 + n2 * 0.5 * strappo)
    return corpo, bianco


def grana(rng, H, W, forza):
    fine = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), dtype=np.float32) / 255.0 - 0.5
    larga = rumore(rng, W, H, 40 * S) - 0.5
    fibre = np.zeros((H, W), dtype=np.float32)
    for _ in range(int(W * H / (S * S * 900))):
        x, y = rng.integers(0, W), rng.integers(0, H)
        a, l = rng.random() * np.pi, rng.integers(6, 22) * S
        xs = np.clip((x + np.cos(a) * np.arange(l)).astype(int), 0, W - 1)
        ys = np.clip((y + np.sin(a) * np.arange(l)).astype(int), 0, H - 1)
        fibre[ys, xs] += 0.5
    return 1 + forza * (0.07 * fine + 0.022 * larga - 0.035 * np.clip(fibre, 0, 1))


def pezzo(p, rng):
    W, H = int(round((p['w'] + 2 * M) * S)), int(round((p['h'] + 2 * M) * S))
    out = np.zeros((H, W, 4), dtype=np.float32)

    def sopra(rgb, a):
        a = a[..., None]
        out[..., :3] = rgb * a + out[..., :3] * (1 - a)
        out[..., 3:] = a + out[..., 3:] * (1 - a)

    for st in p['strati']:
        m = maschera(st, W, H)
        corpo, bianco = taglia(m, rng, st.get('strappo', p.get('strappo', 0.5)), st.get('bordo', p.get('bordo', 0)))
        sagoma = bianco if bianco is not None else corpo
        if st.get('ombra', p.get('ombra', True)):
            o = Image.fromarray((sagoma * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4 * S))
            o = np.roll(np.roll(np.asarray(o, dtype=np.float32) / 255.0, int(2 * S), 1), int(5 * S), 0)
            sopra(np.zeros(3, dtype=np.float32), o * 0.30)
        if bianco is not None:
            sopra(colore('#F7F2EA')[None, None, :] * grana(rng, H, W, 0.6)[..., None], bianco.astype(np.float32))
        c = colore(st['colore'])[None, None, :] * grana(rng, H, W, st.get('grana', 1.0))[..., None]
        # una luce leggera dall'alto: la carta non è mai piatta
        luce = np.linspace(1.03, 0.97, H, dtype=np.float32)[:, None, None]
        sopra(np.clip(c * luce, 0, 255), corpo.astype(np.float32))
    rgba = np.dstack([np.clip(out[..., :3], 0, 255), np.clip(out[..., 3] * 255, 0, 255)]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    return img


def foto(p, d, rng):
    """(Mario, 20/12) un prodotto vero col contorno di carta: la foto scontornata (PNG trasparente, per esempio da
    scheda-viva.py --foto) alta p['h'], dentro un foglio bianco strappato largo p['bordo'] px, con l'ombra corta.
    {"nome": "f-siero", "foto": "assets/foto/<slug>.png", "h": 480, "bordo": 14}"""
    src = Image.open(d / p['foto']).convert('RGBA')
    h = int(p['h'])
    w = int(round(h * src.width / src.height))
    p['w'] = w
    b = int(p.get('bordo', 14))
    W, H = (w + 2 * M) * S, (h + 2 * M) * S
    # la foto alla scala di disegno, con un buon filtro e un filo di nitidezza
    ph = src.resize((w * S, h * S), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=55, threshold=2))
    tela = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    tela.paste(ph, (M * S, M * S))
    # la sagoma allargata di b px (a scala 1, poi portata a scala di disegno), poi strappata come gli altri pezzi
    a1 = Image.new('L', (w + 2 * M, h + 2 * M), 0)
    a1.paste(src.resize((w, h), Image.LANCZOS).split()[3].point(lambda v: 255 if v > 100 else 0), (M, M))
    a1 = a1.filter(ImageFilter.MaxFilter(2 * b + 1)).filter(ImageFilter.GaussianBlur(2))
    m = np.asarray(a1.resize((W, H), Image.BICUBIC), dtype=np.float32) / 255.0
    sagoma, _ = taglia(m, rng, p.get('strappo', 0.45), 0)
    out = np.zeros((H, W, 4), dtype=np.float32)

    def sopra(rgb, al):
        al = al[..., None]
        out[..., :3] = rgb * al + out[..., :3] * (1 - al)
        out[..., 3:] = al + out[..., 3:] * (1 - al)

    o = Image.fromarray((sagoma * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4 * S))
    o = np.roll(np.roll(np.asarray(o, dtype=np.float32) / 255.0, int(2 * S), 1), int(5 * S), 0)
    sopra(np.zeros(3, dtype=np.float32), o * 0.30)
    sopra(colore('#F7F2EA')[None, None, :] * grana(rng, H, W, 0.6)[..., None], sagoma.astype(np.float32))
    fa = np.asarray(tela, dtype=np.float32)
    sopra(fa[..., :3], fa[..., 3] / 255.0)
    rgba = np.dstack([np.clip(out[..., :3], 0, 255), np.clip(out[..., 3] * 255, 0, 255)]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


def main():
    d = Path(sys.argv[1]).resolve()
    spec = json.loads((d / 'carta.json').read_text())
    rng = np.random.default_rng(spec.get('seme', 7))
    dest = d / 'assets' / 'carta'
    dest.mkdir(parents=True, exist_ok=True)
    man = {}
    for p in spec['pezzi']:
        img = foto(p, d, rng) if p.get('foto') else pezzo(p, rng)
        img.save(dest / f"{p['nome']}.webp", 'WEBP', quality=88, method=4)
        man[p['nome']] = [p['w'], p['h'], M]
        print(p['nome'], img.size)
    if spec.get('grana'):
        g = np.asarray(Image.fromarray((rng.random((512, 512)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32)
        g = (g - g.mean()) * 2.2 + 128
        Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), 'L').save(dest / 'grana.png')
    (d / 'assets' / 'carta.js').write_text('window.CARTA = ' + json.dumps(man) + ';\n')


if __name__ == '__main__':
    main()
