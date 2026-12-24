#!/usr/bin/env python3
"""LE CARD «COZY» DI SKINMATCH: LO SCONTORNO (20/12/2026, scelte 149 e 15 del PO).

Il PO, scelta 149: «Versione B stupenda, vorrei provarla anche sugli altri»; scelta 15: card versione B su tutti i
siti. E in chat: «lo scontorno va fatto in maniera molto più specificatamente». La prima e stata Aedes: questo e il suo
adattatore per Skinmatch, che resta un progetto a se: lo scontorno e COPIATO qui (scripts/catalogo/scontorno/), i file
stanno in ~/.skinmatch-scontorni e lo Swift si compila in ~/.cache/skinmatch-scontorna. Niente altro di Agoranomos.

La card B: la foto del negozio scontornata da Apple Vision, posata su una tinta presa dal colore del prodotto (la card
la mescola con la carnagione della categoria, src/components/carta-cozy.css). Se lo scontorno non regge, la foto intera:
in multiply sul fondo bianco, o come tessera quando il fondo non e bianco o il prodotto e tagliato dal bordo.

Gira nel giro del mattino DOPO al_sito.py (scripts/catalogo/aggiorna.py): al_sito.py riscrive src/data/prodotti.json da
capo, questo rimette in ogni prodotto la chiave CHIAVE:
  [tinta, file scontornato o null, larghezza/altezza, modo(, 1 = scontorno credibile)]
        modo  s = scontorno (file con trasparenza)          m = foto intera in multiply (fondo bianco)
              t = foto intera come tessera (fondo non bianco, scena)
e AMB = 'p' quando la foto e gia una bella scena pulita (la card A, a tutta card).
⚠️ I FILE SONO ONLINE DAL SÌ DEL PO (24/12/2026): stanno in public/immagini/sc, dentro il repository, e il giro del
mattino li copia li con --base /immagini/sc/ --copia-in public/immagini/sc (aggiorna.py). I file dei prodotti usciti si
tolgono da soli. Senza --base prodotti.json porta solo la tinta e il modo, e la card usa la foto del negozio.
Gli scontorni che i controlli hanno passato ma a occhio non reggono stanno in foto-scontorni-no.json: foto del negozio.

L'indice scripts/catalogo/foto-scontorni.json (committato) ricorda ogni foto gia guardata: ogni giro fa solo le nuove,
entro --minuti. Se Vision non c'e (Mac vecchio, swiftc assente) il passo esce senza toccare niente.
Uso: python3 scripts/catalogo/foto_scontorni.py [--minuti 30] [--percorsi ids.txt] [--base URL] [--copia-in cartella] [--prova]
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI / 'scontorno'))
import scontorno as S  # noqa: E402

# ── IL SITO ─────────────────────────────────────────────────────────────────────────────────────────────────────────
SITO = 'skinmatch'
CATALOGO = QUI.parents[1] / 'src' / 'data' / 'prodotti.json'
CHIAVE = 'cz'        # la chiave della card in prodotti.json
AMB = 'amb'
NEUTRO = (97.1, 1.0, 1.4)   # --latte #faf6f4, il fondo della pagina
LUCE = 93.0                 # la luce delle tinte prese dal colore del prodotto: chiare, il prodotto resta protagonista


def schede(doc):
    return doc['prodotti']


def foto_della_scheda(o):
    """la foto della card (quella del negozio); niente foto in ambiente separate"""
    return o.get('image') or None, None


def chiave_percorso(o):
    return o.get('id')


def negozi_della_scheda(o):
    return tuple({x.get('negozio') for x in (o.get('offerte') or []) if x.get('negozio')} | ({o['merchant']} if o.get('merchant') else set()))
# ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

INDICE = QUI / 'foto-scontorni.json'
NO = QUI / 'foto-scontorni-no.json'   # {impronta: perche}: scartati a occhio, resta la foto del negozio
RIQUADRI = QUI / 'foto-riquadri.json'   # Skinmatch non ce l'ha: resta vuoto
FILE = Path(os.environ.get('SCONTORNI_DIR', Path.home() / '.skinmatch-scontorni'))
SORGENTE = QUI / 'scontorno' / 'scontorna.swift'
AGENTE = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
_NOSTRA = re.compile(r'/(?:f|fc)/([0-9a-f]{16})-(?:400|800)\.webp')


def impronta(url):
    m = _NOSTRA.search(url or '')
    return m.group(1) if m else hashlib.sha1((url or '').encode('utf-8')).hexdigest()[:16]


def grande(url):
    """per lo scontorno serve la foto piu grande che abbiamo: la 800 del nostro dominio, se no l'originale"""
    return re.sub(r'-400\.webp$', '-800.webp', url)


def scarica(url, dest):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENTE, 'Accept': 'image/*'}), timeout=20)
        dest.write_bytes(r.read(15_000_000))
        return True
    except Exception:  # noqa: BLE001
        return False


def eseguibile():
    """compila scontorna.swift una volta (e a ogni sua modifica) in una cartella di cache"""
    if not shutil.which('swiftc'):
        return None
    firma = hashlib.sha1(SORGENTE.read_bytes()).hexdigest()[:10]
    bin_ = Path.home() / '.cache' / 'skinmatch-scontorna' / f'scontorna-{firma}'
    if not bin_.exists():
        bin_.parent.mkdir(parents=True, exist_ok=True)
        r = subprocess.run(['swiftc', '-O', str(SORGENTE), '-o', str(bin_)], capture_output=True, text=True)
        if r.returncode:
            print('scontorna.swift non compila:', r.stderr[-400:])
            return None
    return bin_


def ambiente_buono(percorso, vision):
    """la foto regge la card A? (controlli nel README di scontorno, «La foto in ambiente»)"""
    if not vision or vision.get('testo'):
        # qualunque scritta letta: filigrana, logo del negozio, prezzo stampato. La A si fa solo con foto pulite.
        return False, 'testo nella foto'
    from PIL import Image
    im = Image.open(percorso)
    w, h = im.size
    # la card ritaglia un 4:5 e lo mostra largo al massimo ~340 px: basta che il ritaglio sia largo 560 px
    if min(w, h * 0.8) < 560:
        return False, f'piccola per la card ({w}x{h})'
    if not 0.62 <= w / h <= 1.7:
        return False, 'proporzioni lontane dalla card'
    I = S.carica_rgb(percorso, S.LATO_LAVORO)
    if max(S.cornice(I)) >= 0.015:
        return False, 'bande bianche aggiunte dal negozio'
    _, uniforme = S.fondo_della_foto(I)
    if uniforme >= S.FONDO_UNIFORME:
        return False, 'fondo uniforme: e una foto di prodotto, non un ambiente'
    L = S.lab(I[::4, ::4])[..., 0]
    if not 15 <= float(L.mean()) <= 88 or float(L.std()) < 12:
        return False, 'troppo scura, troppo chiara o piatta'
    return True, ''


def tagliato(maschera, soglia=0.008):
    """il pezzo e tagliato dal bordo della foto? (20/12/2026, visto a occhio sul primo foglio di Pacemate: la maglia
    indossata dal modello senza testa, i pantaloni col busto mozzato.) Sulla tinta il taglio diventa una riga dritta a
    mezz'aria; nella tessera coincide col bordo della foto e si legge per quello che e. Lato per lato, la quota della
    prima riga di pixel coperta dalla maschera: le scarpe e i flaconi staccati dal bordo stanno a zero, il collo del
    modello tagliato in alto a 0,015, il busto a 0,4."""
    import numpy as np
    from PIL import Image
    try:
        m = np.asarray(Image.open(maschera).convert('L')) > 127
    except Exception:  # noqa: BLE001
        return False
    return max(m[0].mean(), m[-1].mean(), m[:, 0].mean(), m[:, -1].mean()) >= soglia


PROCESSI = max(1, min(4, (os.cpu_count() or 2) // 2))


def giudica(compito):
    """un processo per foto: la parte in Python e la piu lenta, Vision fa la sua in fila nello Swift"""
    k, tipo, p, maschera, v, negozi = compito
    try:
        if tipo == 'a':
            ok, motivo = ambiente_buono(p, v)
            return k, {'e': 'a' if ok else 'n', 'm': motivo}
        r = S.scontorna(p, maschera, v, NEUTRO, LUCE, negozi=negozi, uscita=str(FILE), nome=k)
        voce = {'e': 's' if r['esito'] == 'scontorno' else 'i', 't': r.get('tinta'), 'm': r.get('motivo', '')}
        if tagliato(maschera):
            # il modello o il pezzo tagliato dal bordo: la foto intera come tessera, mai scontornata ne in multiply
            for lato in (400, 800):
                (FILE / f'{k}-{lato}.webp').unlink(missing_ok=True)
            voce.update({'e': 'i', 'm': 'il pezzo e tagliato dal bordo della foto', 'modo': 't'})
        elif r['esito'] == 'scontorno':
            voce['ar'] = r.get('ar')
        else:
            # la foto intera: in multiply se il fondo e bianco e il pezzo non e chiaro, se no come tessera
            fondo = r.get('fondo') or '#FFFFFF'
            bianco = all(int(fondo[j:j + 2], 16) >= 0xF0 for j in (1, 3, 5))
            voce['modo'] = 'm' if (r.get('uniforme', 0) >= S.FONDO_UNIFORME and bianco
                                   and (r.get('luce_pezzo') or 0) < 85) else 't'
            if voce['modo'] == 't' and max(S.cornice(S.carica_rgb(p, S.LATO_LAVORO))) >= 0.02:
                # la scena e incorniciata di bianco dal negozio: in multiply le bande prendono la tinta e spariscono
                voce['modo'] = 'm'
            elif voce['modo'] == 't' and r.get('motivo', '').startswith('scena'):
                # la foto principale e gia una scena: se e pulita, regge la card A da sola
                ok, _ = ambiente_buono(p, v)
                if ok:
                    voce['amb'] = 1
        return k, voce
    except Exception as e:  # noqa: BLE001
        return k, {'e': 'x', 'm': repr(e)[:100], 'q': int(time.time())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--minuti', type=float, default=30)
    ap.add_argument('--percorsi', help='solo i prodotti con questi id (uno per riga), per le prove')
    ap.add_argument('--base', default='', help='indirizzo dei file scontornati; vuoto = non ancora online')
    ap.add_argument('--copia-in', help='copia qui i file scontornati usati (anteprima in locale)')
    ap.add_argument('--catalogo', default=str(CATALOGO))
    ap.add_argument('--prova', action='store_true')
    a = ap.parse_args()

    cat = Path(a.catalogo)
    doc = json.loads(cat.read_text())
    dati = schede(doc)
    indice = json.loads(INDICE.read_text()) if INDICE.exists() else {}
    scelti = None
    if a.percorsi:
        scelti = {l.strip() for l in Path(a.percorsi).read_text().splitlines() if l.strip()}

    lavori = []  # (chiave, url, tipo, negozi) tipo p = prodotto, a = ambiente
    for o in dati:
        if scelti is not None and chiave_percorso(o) not in scelti:
            continue
        u, fa = foto_della_scheda(o)
        if u and impronta(u) not in indice:
            lavori.append((impronta(u), u, 'p', tuple(negozi_della_scheda(o))))
        if fa and ('a' + impronta(fa)) not in indice:
            lavori.append(('a' + impronta(fa), fa, 'a', ()))
    lavori = list({x[0]: x for x in lavori}.values())
    print(f'foto da guardare: {len(lavori)} (indice: {len(indice)})')
    if a.prova:
        return

    bin_ = eseguibile() if lavori else None
    if lavori and not bin_:
        print('Vision non disponibile: il catalogo resta com\'e')
        lavori = []
    fine = time.time() + a.minuti * 60
    FILE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for i in range(0, len(lavori), 40):
            if time.time() > fine:
                print('tempo finito: le altre al prossimo giro')
                break
            blocco = lavori[i:i + 40]
            with ThreadPoolExecutor(8) as ex:
                presi = list(ex.map(lambda x: scarica(grande(x[1]), tmp / f'{x[0]}.img') or scarica(x[1], tmp / f'{x[0]}.img'), blocco))
            righe = [f'{x[0]}\t{tmp / (x[0] + ".img")}' for x, ok in zip(blocco, presi) if ok]
            # l'impronta dei byte: la stessa immagine sotto indirizzi diversi (le foto segnaposto, piu sotto)
            byte = {x[0]: hashlib.sha1((tmp / f'{x[0]}.img').read_bytes()).hexdigest()[:12] for x, ok in zip(blocco, presi) if ok}
            for x, ok in zip(blocco, presi):
                if not ok:
                    indice[x[0]] = {'e': 'x', 'q': int(time.time())}
            if not righe:
                continue
            out = subprocess.run([str(bin_), str(tmp)], input='\n'.join(righe) + '\n', capture_output=True, text=True, timeout=1800)
            vision = {}
            for l in out.stdout.splitlines():
                try:
                    d = json.loads(l)
                    vision[d['id']] = d
                except Exception:  # noqa: BLE001
                    pass
            compiti = [(k, tipo, str(tmp / f'{k}.img'), str(tmp / f'{k}.mask.png'),
                        vision.get(k, {'ok': False, 'err': 'vision non ha risposto'}), negozi)
                       for k, _, tipo, negozi in blocco if (tmp / f'{k}.img').exists()]
            with ProcessPoolExecutor(PROCESSI) as ex:
                for k, voce in ex.map(giudica, compiti):
                    indice[k] = {**voce, 'h': byte.get(k)} if byte.get(k) else voce
            for x in blocco:
                for f in (tmp / f'{x[0]}.img', tmp / f'{x[0]}.mask.png'):
                    f.unlink(missing_ok=True)
            INDICE.write_text(json.dumps(indice, ensure_ascii=False, separators=(',', ':'), sort_keys=True))
            print(f'  {min(i + 40, len(lavori))}/{len(lavori)}')

    # nel catalogo: la card e la foto in ambiente buona
    copia = Path(a.copia_in) if a.copia_in else None
    if copia:
        copia.mkdir(parents=True, exist_ok=True)
    conta = {'s': 0, 'm': 0, 't': 0, 'amb': 0, 'amb_p': 0, 'senza': 0, 'segnaposto': 0}
    # ⚠️ LE FOTO SEGNAPOSTO (20/12/2026, visto a occhio sul foglio di Apotek: il logo grigio di una farmacia, uguale
    # byte per byte sotto tre indirizzi diversi, scontornato come se fosse il prodotto). Gli stessi byte sotto 3 o piu
    # indirizzi, o un indirizzo che lo dice (noimage.gif, no_image.png, no_selection, «generica»), non sono la foto del
    # prodotto: niente scontorno ne tinta, la foto intera come prima della card nuova (la toglie il catalogo).
    # ⚠️ NON si contano le schede che usano lo stesso indirizzo: le taglie di una scarpa sono schede diverse con la
    # stessa foto (PadelMate, fino a 12), e quella foto e buona.
    vuote = re.compile(r'no[-_]?image|no[-_]?selection|no[-_]?photo|placeholder|segnaposto|generic', re.I)
    finte = {impronta(u) for o in dati for u in [foto_della_scheda(o)[0]] if u and vuote.search(u)}
    stessi = {}
    for k, v in indice.items():
        if v.get('h'):
            stessi[v['h']] = stessi.get(v['h'], 0) + 1
    segnaposto = lambda k: k in finte or stessi.get((indice.get(k) or {}).get('h'), 0) >= 3
    riquadri = json.loads(RIQUADRI.read_text()) if RIQUADRI.exists() else {}
    no = json.loads(NO.read_text()) if NO.exists() else {}
    usati = set()
    for o in dati:
        o.pop(CHIAVE, None)
        o.pop(AMB, None)
        u, fa = foto_della_scheda(o)
        voce = indice.get(impronta(u)) if u else None
        if u and segnaposto(impronta(u)):
            o[CHIAVE] = [None, None, None, 'm']
            conta['segnaposto'] += 1
        elif not (voce and voce.get('e') in ('s', 'i')) and u and (riquadri.get(impronta(u)) or [''])[0] == 's':
            # non ancora guardata da Vision, ma foto_riquadri.py l'ha gia vista: e una scena. Tessera, non multiply
            o[CHIAVE] = [None, None, None, 't']
            conta['t'] += 1
        elif voce and voce.get('e') in ('s', 'i'):
            file_ = None
            modo = voce.get('modo', 'm')
            if voce['e'] == 's':
                modo = 's'
                if impronta(u) in no:
                    modo = 'm'
                elif a.base and (FILE / f'{impronta(u)}-400.webp').exists():
                    file_ = f'{a.base}{impronta(u)}-400.webp'
                    if copia:
                        for lato in (400, 800):
                            nome = f'{impronta(u)}-{lato}.webp'
                            usati.add(nome)
                            if not (copia / nome).exists() or (copia / nome).stat().st_size != (FILE / nome).stat().st_size:
                                shutil.copy2(FILE / nome, copia / nome)
                else:
                    modo = 'm'  # il file non e online: la foto intera sulla tinta
            # il quinto posto dice che lo scontorno di Vision e credibile anche quando il file non e online (modo m)
            o[CHIAVE] = [voce.get('t'), file_, voce.get('ar'), modo] + ([1] if voce['e'] == 's' and impronta(u) not in no else [])
            conta[modo] += 1
        else:
            conta['senza'] += 1
        if fa and indice.get('a' + impronta(fa), {}).get('e') == 'a':
            o[AMB] = 1
            conta['amb'] += 1
        elif voce and voce.get('amb'):
            o[AMB] = 'p'
            conta['amb_p'] += 1
    # i file dei prodotti usciti dal catalogo: via dalla cartella del sito (restano in ~/.skinmatch-scontorni). Mai con
    # --percorsi, che guarda solo una parte dei prodotti, e mai se quasi tutto sparisce: sarebbe un guasto
    if copia and scelti is None:
        vecchi = [f for f in copia.glob('*.webp') if f.name not in usati]
        if len(vecchi) <= max(40, len(usati) // 3):
            for f in vecchi:
                f.unlink()
        else:
            print(f'ATTENZIONE: {len(vecchi)} file da togliere su {len(usati)} usati, non tocco niente')
    cat.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
    print('nel catalogo:', conta)


if __name__ == '__main__':
    main()
