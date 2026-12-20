#!/usr/bin/env python3
"""LA SCHEDA VIVA DI UN PRODOTTO DI SKINMATCH (Nanni, 20/12/2026). Solo strumenti di Skinmatch.
Legge la pagina pubblica del catalogo (dati strutturati della scheda): nome, marca, prezzo più basso e più alto, negozi,
formato. Con --foto <cartella-video> scarica la foto, toglie il fondo bianco dai bordi e la salva in assets/foto/<slug>.png.
I prezzi si rileggono così il giorno della resa: mai barrati, mai con la data.

  python3 scripts/social/scheda-viva.py <url o /catalogo/...> [...] [--foto scripts/social/video/<cartella>]
"""
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

args = [a for a in sys.argv[1:] if not a.startswith('--')]
foto = Path(sys.argv[sys.argv.index('--foto') + 1]) if '--foto' in sys.argv else None
if foto:
    args = [a for a in args if Path(a) != foto and a != str(foto)]


def leggi(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (Macintosh) skinmatch-video'}), timeout=20).read()


def scontorna(dati, dest):
    from PIL import Image, ImageDraw
    im = Image.open(io.BytesIO(dati)).convert('RGBA')
    im.thumbnail((1000, 1000))
    w, h = im.size
    # riempie dal bordo il fondo chiaro (quasi bianco) e lo rende trasparente
    seme = (255, 0, 255, 0)
    for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        r, g, b, a = im.getpixel(p)
        if r > 228 and g > 228 and b > 228:
            ImageDraw.floodfill(im, p, seme, thresh=26)
    px = im.load()
    for y in range(h):
        for x in range(w):
            if px[x, y] == seme:
                px[x, y] = (255, 255, 255, 0)
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    im.save(dest)


out = []
for a in args:
    u = a if a.startswith('http') else 'https://skinmatch.it' + a
    try:
        h = leggi(u).decode('utf8', 'replace')
    except Exception as e:  # noqa: BLE001
        out.append({'url': u, 'errore': str(e)[:120]}); continue
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', h, re.S)
    g = json.loads(m.group(1))['@graph'][0]
    o = g.get('offers', {})
    lo, hi = float(o.get('lowPrice') or o.get('price') or 0), float(o.get('highPrice') or o.get('price') or 0)
    fmt = re.search(r'(\d+(?:[.,]\d+)?)\s*(ml|g)\b', g.get('description', ''))
    q = float(fmt.group(1).replace(',', '.')) if fmt else None
    r = {'url': u, 'slug': u.rstrip('/').split('/')[-1], 'marca': g.get('brand', {}).get('name'), 'nome': g['name'],
         'descrizione': g.get('description'), 'basso': lo, 'alto': hi, 'negozi': o.get('offerCount'),
         'formato': f"{fmt.group(1)} {fmt.group(2)}" if fmt else None,
         'al_ml_basso': round(lo / q, 3) if q else None, 'immagine': g.get('image')}
    if foto and g.get('image'):
        d = foto / 'assets' / 'foto'
        d.mkdir(parents=True, exist_ok=True)
        try:
            scontorna(leggi(g['image']), d / f"{r['slug']}.png")
            r['foto'] = f"assets/foto/{r['slug']}.png"
        except Exception as e:  # noqa: BLE001
            r['foto_errore'] = str(e)[:120]
    out.append(r)
print(json.dumps(out, ensure_ascii=False, indent=1))
