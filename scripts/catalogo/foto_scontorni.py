#!/usr/bin/env python3
"""LE CARD «COZY» DI SKINMATCH: LO SCONTORNO (20/12/2026, scelte 149 e 15 del PO).

Il PO, scelta 149: «Versione B stupenda, vorrei provarla anche sugli altri»; scelta 15: card versione B su tutti i
siti. E in chat: «lo scontorno va fatto in maniera molto più specificatamente». La prima e stata Aedes: questo e il suo
adattatore per Skinmatch, che resta un progetto a se: lo scontorno e COPIATO qui (scripts/catalogo/scontorno/), i file
stanno in ~/.skinmatch-scontorni e lo Swift si compila in ~/.cache/skinmatch-scontorna. Niente altro di Agoranomos.

La card B: la foto del negozio scontornata da Apple Vision, posata su una tinta presa dal colore del prodotto (la card
la mescola con la carnagione della categoria, src/components/carta-cozy.css). Se lo scontorno non regge si toglie solo il
fondo uniforme che tocca il bordo (dall'1/1/2027: in multiply le confezioni bianche prendevano il colore della card); la
foto intera in multiply resta per le poche dove nemmeno questo regge, e solo se il fondo e bianco.

⚠️ IL PRODOTTO STA SEMPRE DA SOLO (27/12/2026, Federico: «foto con il suo sfondo non le voglio vedere»). La tessera con
la foto intera e il suo fondo (modo t) non esiste piu, e nemmeno la card A con la scena. Una foto con una scena dietro si
ritaglia sempre con la sola sagoma (S.a_occhio) e il giro la stampa fra quelle da guardare. Se non viene bene si scrive in
foto-a-occhio.json {impronta: {"come": vision|primo|intero|nero|fondo|solo-fondo|pieno|pieni|intera|segnaposto, "foto": un'altra foto dello stesso prodotto,
"n": il nome, per chi legge}}: "intera" = su fondo bianco, resta in multiply; "segnaposto" = non e una foto del prodotto
(il logo del negozio al posto dell'immagine): niente ritaglio, come le foto segnaposto riconosciute da sole. Vale piu di
ogni controllo, e la foto si rifa da sola quando la voce cambia. Anche i prodotti esauriti hanno la loro foto ritagliata.
Via anche la regola «tagliato dal bordo», nata per i vestiti indossati: qui fermava 134 flaconi interi che toccano il bordo.

Gira nel giro del mattino DOPO al_sito.py (scripts/catalogo/aggiorna.py): al_sito.py riscrive src/data/prodotti.json da
capo, questo rimette in ogni prodotto la chiave CHIAVE:
  [tinta, file scontornato o null, larghezza/altezza, modo(, 1 = scontorno credibile)]
        modo  s = scontorno (file con trasparenza)          m = foto intera in multiply (fondo bianco)
        il quinto posto vale 2 quando la foto ha uno sfondo e non si e riusciti a ritagliarla: va in foto-a-occhio.json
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
NEUTRO = (97.1, 1.0, 1.4)   # --latte #faf6f4, il fondo della pagina
LUCE = 93.0                 # la luce delle tinte prese dal colore del prodotto: chiare, il prodotto resta protagonista


def schede(doc):
    return doc['prodotti']


def foto_della_scheda(o):
    """la foto della card (quella del negozio)"""
    return o.get('image') or None


def chiave_percorso(o):
    return o.get('id')


def negozi_della_scheda(o):
    return tuple({x.get('negozio') for x in (o.get('offerte') or []) if x.get('negozio')} | ({o['merchant']} if o.get('merchant') else set()))
# ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

INDICE = QUI / 'foto-scontorni.json'
NO = QUI / 'foto-scontorni-no.json'   # {impronta: perche}: scartati a occhio, resta la foto del negozio
OCCHIO = QUI / 'foto-a-occhio.json'   # {impronta: {come, foto}}: ritagli scelti a occhio, valgono piu dei controlli
ESAURITI = QUI.parents[1] / 'src' / 'data' / 'esauriti.json'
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


def firma(voce):
    """la voce di foto-a-occhio.json in breve: se cambia, la foto si rifa"""
    return hashlib.sha1(f"{voce.get('come')} {voce.get('foto')}".encode()).hexdigest()[:6]


PROCESSI = max(1, min(4, (os.cpu_count() or 2) // 2))
FONDO_TOLTO_MIN = 0.08   # sotto questa quota di foto tolta come fondo, il fondo non c'e: e una scena o una foto tutta prodotto


def giudica(compito):
    """un processo per foto: la parte in Python e la piu lenta, Vision fa la sua in fila nello Swift"""
    k, p, maschera, v, negozi, occhio = compito
    try:
        if occhio and occhio.get('come') == 'segnaposto':   # il disegno del negozio al posto della foto, visto a occhio
            return k, {'e': 'i', 'm': 'segnaposto: a occhio', 'modo': 'm', 'o': firma(occhio), 'b': 0}
        if occhio and occhio.get('come') == 'intera':   # il fondo e bianco e la sagoma non si prende: multiply, visto a occhio
            r = S.scontorna(p, maschera, v, NEUTRO, LUCE, negozi=negozi)
            return k, {'e': 'i', 't': r.get('tinta'), 'm': 'a occhio: fondo bianco', 'modo': 'm', 'o': firma(occhio), 'b': 0}
        if occhio:
            r = S.a_occhio(p, maschera, NEUTRO, LUCE, come=occhio.get('come', 'vision'), uscita=str(FILE), nome=k)
            if r['esito'] != 'scontorno':
                return k, {'e': 'i', 'm': 'a occhio: ' + r['motivo'], 'modo': 'm', 'w': 1, 'o': firma(occhio), 'b': 0}
            return k, {'e': 's', 't': r['tinta'], 'm': '', 'ar': r['ar'], 'o': firma(occhio)}
        r = S.scontorna(p, maschera, v, NEUTRO, LUCE, negozi=negozi, uscita=str(FILE), nome=k)
        voce = {'e': 's' if r['esito'] == 'scontorno' else 'i', 't': r.get('tinta'), 'm': r.get('motivo', '')}
        if r['esito'] == 'scontorno':
            voce['ar'] = r.get('ar')
            return k, voce
        voce.update(modo='m', b=0)   # «b»: il ritaglio dal fondo e stato provato (chi non ce l'ha si riguarda una volta)
        if r.get('segnaposto'):
            return k, voce
        # ⚠️ PRIMA DEL MULTIPLY, VIA SOLO IL FONDO (1/1/2027, Federico: «le immagini di alcuni prodotti prendono il colore del
        # background, come fu su aedes»). In multiply una confezione bianca diventa del colore della card: erano 225 prodotti.
        # Se il fondo e uniforme si toglie quello che tocca il bordo e il resto resta coi suoi colori (S.a_occhio, «fondo»).
        # Non vale se il fondo tolto e poco o se la foto resta quasi tutta: allora e una scena, e si va avanti come prima.
        if r.get('uniforme', 0) >= S.FONDO_UNIFORME:
            r3 = S.a_occhio(p, maschera, NEUTRO, LUCE, come='fondo', uscita=str(FILE), nome=k)
            # la bustina che riempie la foto: ricucita copre quasi tutto, ma il fondo intorno c'era ed e stato tolto
            if r3['esito'] == 'scontorno' and r3.get('tolto', 0) >= FONDO_TOLTO_MIN and (r3.get('pieno') or r3.get('copertura', 1) <= S.COPERTURA_MAX):
                return k, {'e': 's', 't': r3['tinta'], 'm': voce['m'], 'ar': r3['ar'], 'b': 1}
        # la foto intera in multiply, solo se il fondo e bianco: se no si vedrebbe lo sfondo, e allora si ritaglia e basta
        fondo = r.get('fondo') or '#FFFFFF'
        bianco = all(int(fondo[j:j + 2], 16) >= 0xF0 for j in (1, 3, 5))
        if bianco and r.get('uniforme', 0) >= S.FONDO_UNIFORME:
            return k, voce
        r2 = S.a_occhio(p, maschera, NEUTRO, LUCE, uscita=str(FILE), nome=k)
        if r2['esito'] == 'scontorno':
            return k, {'e': 's', 't': r2['tinta'], 'm': voce['m'], 'ar': r2['ar'], 'f': 1}
        voce['w'] = 1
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
    esau = json.loads(ESAURITI.read_text()) if a.catalogo == str(CATALOGO) and ESAURITI.exists() else None
    dati = schede(doc) + (list(esau['esauriti'].values()) if esau else [])
    indice = json.loads(INDICE.read_text()) if INDICE.exists() else {}
    occhio = json.loads(OCCHIO.read_text()) if OCCHIO.exists() else {}

    def da_fare(k):
        v = indice.get(k)
        if not v or v.get('modo') == 't' or (v.get('e') == 'x' and time.time() - v.get('q', 0) > 86400):
            return True   # mai vista, vista con la vecchia tessera, o non scaricata: si riprova il giorno dopo
        if v.get('e') == 'i' and 'b' not in v:
            return True   # rimasta in multiply prima del ritaglio dal fondo (1/1/2027): si riguarda una volta
        return v.get('o') != (firma(occhio[k]) if k in occhio else None)
    scelti = None
    if a.percorsi:
        scelti = {l.strip() for l in Path(a.percorsi).read_text().splitlines() if l.strip()}

    lavori = []  # (chiave, url, negozi)
    for o in dati:
        if scelti is not None and chiave_percorso(o) not in scelti:
            continue
        u = foto_della_scheda(o)
        if u and da_fare(impronta(u)):
            lavori.append((impronta(u), (occhio.get(impronta(u)) or {}).get('foto') or u, tuple(negozi_della_scheda(o))))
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
                if not ok and (indice.get(x[0]) or {}).get('e') not in ('s', 'i'):   # una foto già ritagliata resta com'è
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
            compiti = [(k, str(tmp / f'{k}.img'), str(tmp / f'{k}.mask.png'),
                        vision.get(k, {'ok': False, 'err': 'vision non ha risposto'}), negozi, occhio.get(k))
                       for k, _, negozi in blocco if (tmp / f'{k}.img').exists()]
            with ProcessPoolExecutor(PROCESSI) as ex:
                for k, voce in ex.map(giudica, compiti):
                    indice[k] = {**voce, 'h': byte.get(k)} if byte.get(k) else voce
            for x in blocco:
                for f in (tmp / f'{x[0]}.img', tmp / f'{x[0]}.mask.png'):
                    f.unlink(missing_ok=True)
            INDICE.write_text(json.dumps(indice, ensure_ascii=False, separators=(',', ':'), sort_keys=True))
            print(f'  {min(i + 40, len(lavori))}/{len(lavori)}')

    # nel catalogo: la tinta, il ritaglio e il modo di ogni card
    copia = Path(a.copia_in) if a.copia_in else None
    if copia:
        copia.mkdir(parents=True, exist_ok=True)
    conta = {'s': 0, 'm': 0, 'senza': 0, 'segnaposto': 0}
    # ⚠️ LE FOTO SEGNAPOSTO (20/12/2026, visto a occhio sul foglio di Apotek: il logo grigio di una farmacia, uguale
    # byte per byte sotto tre indirizzi diversi, scontornato come se fosse il prodotto). Gli stessi byte sotto 3 o piu
    # indirizzi, o un indirizzo che lo dice (noimage.gif, no_image.png, no_selection, «generica»), non sono la foto del
    # prodotto: niente scontorno ne tinta, la foto intera come prima della card nuova (la toglie il catalogo).
    # ⚠️ NON si contano le schede che usano lo stesso indirizzo: le taglie di una scarpa sono schede diverse con la
    # stessa foto (PadelMate, fino a 12), e quella foto e buona.
    vuote = re.compile(r'no[-_]?image|no[-_]?selection|no[-_]?photo|placeholder|segnaposto|generic', re.I)
    finte = {impronta(u) for o in dati for u in [foto_della_scheda(o)] if u and vuote.search(u)}
    stessi = {}
    for k, v in indice.items():
        if v.get('h'):
            stessi[v['h']] = stessi.get(v['h'], 0) + 1
    # anche quello che scontorna() riconosce dalle scritte («No image available», Biokap, 1/1/2027)
    segnaposto = lambda k: k in finte or stessi.get((indice.get(k) or {}).get('h'), 0) >= 3 or str((indice.get(k) or {}).get('m') or '').startswith('segnaposto')
    no = json.loads(NO.read_text()) if NO.exists() else {}
    usati, guarda = set(), []
    for o in dati:
        o.pop(CHIAVE, None)
        o.pop('amb', None)
        u = foto_della_scheda(o)
        voce = indice.get(impronta(u)) if u else None
        if u and segnaposto(impronta(u)):
            o[CHIAVE] = [None, None, None, 'm']
            conta['segnaposto'] += 1
        elif voce and voce.get('e') in ('s', 'i'):
            file_ = None
            modo = 'm'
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
            sfondo = voce.get('w') or voce.get('modo') == 't' or (voce.get('f') and modo == 'm')
            if sfondo:
                guarda.append(o.get('id'))
            o[CHIAVE] = [voce.get('t'), file_, voce.get('ar'), modo] + ([2] if sfondo else [1] if voce['e'] == 's' and impronta(u) not in no else [])
            conta[modo] += 1
        else:
            conta['senza'] += 1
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
    if esau:
        ESAURITI.write_text(json.dumps(esau, ensure_ascii=False, separators=(',', ':')))
    print('nel catalogo:', conta)
    nuove = {x[0] for x in lavori}
    forzate = [o.get('id') for o in dati if foto_della_scheda(o) and impronta(foto_della_scheda(o)) in nuove and (indice.get(impronta(foto_della_scheda(o))) or {}).get('f')]
    if forzate:
        print('ATTENZIONE: foto con uno sfondo, ritagliate senza controlli, da guardare:', ', '.join(forzate[:30]))
    if guarda:
        print('ATTENZIONE: foto con uno sfondo che non si ritaglia, da mettere in foto-a-occhio.json:', ', '.join(guarda[:30]))


if __name__ == '__main__':
    main()
