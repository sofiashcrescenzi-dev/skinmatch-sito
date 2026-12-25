#!/usr/bin/env python3
"""I MARGINI DELLE FOTO (25/12/2026): dove sta il prodotto dentro la foto del negozio.

Le foto scontornate (foto_scontorni.py) non hanno margini e nelle card hanno tutte la stessa scala. Le altre, quelle intere
su fondo bianco, portano il bianco del negozio: un barattolo poteva essere grande un terzo di quello accanto. Qui si misura
il riquadro del prodotto dentro la foto e lo si scrive in src/data/foto-margini.json; la card (src/lib/margini.ts) lo usa
per posare il prodotto nello stesso posto e alla stessa scala degli scontornati. La foto non si tocca e non si ritaglia.

Solo foto col fondo bianco ai quattro bordi. Voce: id: [coda dell'indirizzo, larghezza/altezza, x, y, larghezza, altezza],
le ultime quattro in millesimi della foto. La coda serve a scartare la voce quando il negozio cambia foto.
Un prodotto senza voce resta com'era. Uso: python3 scripts/catalogo/foto_margini.py [--tutte]   (senza --tutte, solo le nuove)
"""
import argparse
import json
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
from foto_scontorni import scarica  # noqa: E402

DATI = QUI.parents[1] / 'src' / 'data'
ESCE = DATI / 'foto-margini.json'
CODA = 18
BIANCO = 246   # sotto, un punto è prodotto; l'ombra leggera del negozio resta fuori
LATO = 500


def misura(percorso):
    im = Image.open(percorso)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        fondo = Image.new('RGBA', im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(fondo, im)
    im = im.convert('RGB')
    larg, alt = im.size
    im.thumbnail((LATO, LATO), Image.LANCZOS)
    a = np.asarray(im).min(axis=2)
    h, w = a.shape
    bordo = np.concatenate([a[:3].ravel(), a[-3:].ravel(), a[:, :3].ravel(), a[:, -3:].ravel()])
    if (bordo >= 244).mean() < 0.985:
        return None   # il fondo non è bianco, o il prodotto tocca il bordo: la foto resta com'è
    pieno = a < BIANCO
    righe = np.where(pieno.sum(axis=1) >= max(2, w * 0.006))[0]
    colonne = np.where(pieno.sum(axis=0) >= max(2, h * 0.006))[0]
    if not len(righe) or not len(colonne):
        return None
    x0, x1, y0, y1 = colonne[0], colonne[-1] + 1, righe[0], righe[-1] + 1
    if (x1 - x0) < w * 0.08 or (y1 - y0) < h * 0.08:
        return None
    return [round(larg / alt, 3), *(int(round(v * 1000)) for v in (x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h))]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tutte', action='store_true')
    arg = ap.parse_args()
    prodotti = json.loads((DATI / 'prodotti.json').read_text())['prodotti']
    prima = json.loads(ESCE.read_text()) if ESCE.exists() and not arg.tutte else {}
    # gli scontornati non servono: il loro file non ha margini
    servono = [p for p in prodotti if p.get('image') and (p.get('cz') or [None] * 4)[3] != 's']
    esce, da_fare = {}, []
    for p in servono:
        v = prima.get(p['id'])
        if v and v[0] == p['image'][-CODA:]:
            esce[p['id']] = v
        else:
            da_fare.append(p)
    with tempfile.TemporaryDirectory() as t:
        def una(p):
            f = Path(t) / f"{p['id']}.img"
            try:
                scarica(p['image'], f)
                m = misura(f)
                return p, m, None
            except Exception as e:  # noqa: BLE001
                return p, None, repr(e)[:80]
            finally:
                f.unlink(missing_ok=True)
        with ThreadPoolExecutor(4) as pool:
            for p, m, err in pool.map(una, da_fare):
                if err:
                    print('no', p['id'], err)
                if m:
                    esce[p['id']] = [p['image'][-CODA:], *m]
    ESCE.write_text('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(esce.items())) + '\n}\n')
    print(f'foto intere {len(servono)}, guardate {len(da_fare)}, con i margini {len(esce)}')


if __name__ == '__main__':
    main()
