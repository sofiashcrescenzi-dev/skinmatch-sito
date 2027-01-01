#!/usr/bin/env python3
"""LO SCONTORNO DELLE FOTO PRODOTTO PER LA CARD B (20/12/2026, scelte 149 e 15 del PO).

Il PO: «lo scontorno va fatto in maniera molto più specificatamente». Fino alla prova del 20/12 la card B posava la
foto intera sulla tinta con `mix-blend-mode: multiply`: il bianco del fondo spariva, ma con lui sparivano anche i pezzi
bianchi, e le filigrane e i bordi del negozio restavano. Qui il pezzo si stacca davvero dal fondo.

COME. La maschera la fa Apple Vision sul Mac (scontorna.swift, VNGenerateForegroundInstanceMaskRequest), gratis e
senza rete. Questo file la raffina e decide se fidarsene, coi controlli scritti nel README accanto:
  1. il fondo della foto deve essere uniforme (anello di bordo): le scene non si scontornano;
  2. la maschera di Vision si tiene solo se copre fra l'1,5% e l'88% della foto;
  3. i bordi: il colore dei pixel di bordo si «pulisce» dal bianco del fondo (niente aloni chiari sulla tinta),
     poi il bordo si stringe di poco e si sfuma di mezzo pixel;
  4. le parti che Vision perde (cavi, gambe, steli) e le ombre: i pixel che non sono fondo e TOCCANO il pezzo
     restano. Se sono colorati entrano nel pezzo; se sono neutri diventano un velo nero trasparente lungo quanto
     erano scuri, cioe un'ombra che sta bene su qualunque tinta (fa quello che faceva il multiply, ma solo li);
  5. le filigrane: il testo che Vision legge fuori dal pezzo si cancella; se e sopra il pezzo ed e una filigrana
     (©, indirizzi, nome del negozio) la foto torna intera e si segnala;
  6. i pezzi bianchi su fondo bianco: se il bordo della maschera e quasi tutto «incerto» (dentro e fuori hanno lo
     stesso colore) la foto torna intera;
  7. la tinta: il colore che domina il pezzo, portato a una luce alta e poco saturo, perche il pezzo stacchi. Un
     pezzo chiaro (bianco, crema) prende una tinta piu scura, se no sparirebbe.
Esiti: «scontorno» (file con trasparenza), «intera» (si usa la foto del negozio sulla tinta, col motivo).
"""
import colorsys
import json
import math
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

# ── le soglie (spiegate nel README) ─────────────────────────────────────────────────────────────────────────────────
BORDO_PX = 3            # spessore dell'anello di bordo da cui si legge il fondo
FONDO_DIST = 18         # un pixel del bordo e fondo se nessun canale dista piu di cosi dal colore mediano
FONDO_UNIFORME = 0.86   # quota di pixel di bordo che deve essere fondo
COPERTURA_MIN = 0.004    # le lampade da terra sottili stanno anche sotto l'1% della foto
COPERTURA_MAX = 0.88
NETTO = 28              # un pixel che dista piu di cosi dal fondo (canale peggiore) non e fondo, di sicuro
OMBRA_MIN = 7           # sotto questa distanza dal fondo e rumore della compressione, non ombra
CROMA_PEZZO = 14        # croma Lab oltre cui un pixel «perso» e colorato: entra nel pezzo, non nell'ombra
INCERTO = 10            # differenza dentro/fuori sotto cui un tratto di bordo e incerto
INCERTO_MAX = 0.62      # quota di bordo incerto oltre cui una maschera chiara non e credibile
PERSI_NEUTRI_MAX = 0.35  # parti scure neutre perse (meta tappeto grigio): oltre, foto intera
PERSI_MAX = 0.15        # quota di pezzo aggiunta dai pixel persi oltre cui la maschera di Vision non e credibile
STACCATI = 0.012        # un pezzo «netto» staccato e non preso, grande almeno cosi rispetto al pezzo: foto intera
SCRITTE_FUORI = 0.04    # scritte lette fuori dal pezzo (non filigrane), quota del pezzo oltre cui e una faccia persa
OMBRA_MAX = 0.6         # velo d'ombra piu grande di cosi rispetto al pezzo: la maschera non e il pezzo
RIQUADRO = 0.975        # maschera che riempie il suo rettangolo: e una foto nella foto (collage), non un pezzo
BUCO_MORBIDO = 18       # un buco della maschera col bordo cosi poco staccato dal fondo e un pezzo chiaro: si riempie
BUCO_NETTO = 60         # una zona di fondo puro dentro la maschera, chiusa da un bordo cosi netto, e un vuoto: si apre
STAMPE = 0.01           # quota di una zona di fondo puro occupata da isole chiuse dentro (le scritte): oltre, e un'etichetta
APRI_NETTI = False      # le confezioni hanno facce bianche dal bordo netto (il tappo, l'etichetta, lo stick): qui non sono vuoti
LATO_LAVORO = 1000      # la misura massima a cui si lavora: la maschera di Vision si riduce con la foto
LATO = 800              # la misura grande del file scontornato (la card al massimo ne mostra ~550 px reali)
SEGNAPOSTO = re.compile(r'no image|image not available|immagine non disponibile|nessuna immagine|foto non disponibile|coming soon', re.I)
FILIGRANA = re.compile(r'©|\bwww\b|https?|\.(com|it|net|de|fr|es|eu|shop|store)\b|\bcopyright\b|\bfoto\b|\bphoto', re.I)


# ── colore ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def _lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _srgb(l):
    l = np.clip(l, 0, 1)
    return np.where(l <= 0.0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - 0.055) * 255


_M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
_W = np.array([0.95047, 1.0, 1.08883])


def lab(rgb):
    xyz = _lin(np.asarray(rgb, dtype=np.float64)) @ _M.T / _W
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def rgb_da_lab(L, a, b):
    fy = (L + 16) / 116
    fx, fz = fy + a / 500, fy - b / 200
    f = np.array([fx, fy, fz])
    xyz = np.where(f > 0.206893, f ** 3, (f - 16 / 116) / 7.787) * _W
    rgb = _srgb(np.linalg.solve(_M, xyz))
    return tuple(int(round(x)) for x in np.clip(rgb, 0, 255))


def esadecimale(rgb):
    return '#%02X%02X%02X' % tuple(rgb)


# ── componenti connesse (niente scipy sul Mac del runner: BFS su una griglia ridotta) ────────────────────────────────
def _riduci(b, k):
    h, w = b.shape
    h2, w2 = h // k * k, w // k * k
    return b[:h2, :w2].reshape(h2 // k, k, w2 // k, k).any(axis=(1, 3))


def _allarga(b, k, forma):
    g = np.repeat(np.repeat(b, k, 0), k, 1)
    out = np.zeros(forma, bool)
    out[:g.shape[0], :g.shape[1]] = g[:forma[0], :forma[1]]
    return out


def etichette(b):
    """componenti 8-connesse di una griglia booleana: (matrice di etichette, aree). Si lavora sui tratti di riga
    (union-find sui segmenti), non pixel per pixel: su 400 x 400 sta sotto i 50 ms."""
    h, w = b.shape
    pad = np.zeros((h, w + 2), np.int8)
    pad[:, 1:-1] = b
    d = np.diff(pad, axis=1)
    rs, cs = np.nonzero(d == 1)
    _, ce = np.nonzero(d == -1)
    n = len(rs)
    lab_ = np.zeros((h, w), np.int32)
    if not n:
        return lab_, [0]
    padre = list(range(n))

    def radice(i):
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i
    inizio_riga = np.searchsorted(rs, np.arange(h + 1))
    for r in range(1, h):
        a0, a1 = inizio_riga[r - 1], inizio_riga[r]
        b0, b1 = a1, inizio_riga[r + 1]
        i, j = a0, b0
        while i < a1 and j < b1:
            # 8-connessi: i tratti si toccano anche in diagonale
            if cs[i] <= ce[j] and cs[j] <= ce[i]:
                ri, rj = radice(i), radice(j)
                if ri != rj:
                    padre[max(ri, rj)] = min(ri, rj)
            if ce[i] < ce[j]:
                i += 1
            else:
                j += 1
    radici = [radice(i) for i in range(n)]
    nuove = {}
    aree = [0]
    for i in range(n):
        rt = radici[i]
        if rt not in nuove:
            nuove[rt] = len(aree)
            aree.append(0)
        e = nuove[rt]
        lab_[rs[i], cs[i]:ce[i]] = e
        aree[e] += int(ce[i] - cs[i])
    return lab_, aree


def collegati(candidati, seme, k=3):
    """i pixel candidati che, attraverso altri candidati, toccano il seme (calcolato su una griglia ridotta di k)"""
    c = _riduci(candidati, k)
    s = _riduci(seme, k)
    lab_, _ = etichette(c | s)
    buone = set(np.unique(lab_[s]).tolist()) - {0}
    tiene = np.isin(lab_, list(buone)) if buone else np.zeros_like(c)
    return candidati & _allarga(tiene, k, candidati.shape)


def _sfoca(a, r):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255


def _massimo(b, n=1):
    """dilatazione 3x3 ripetuta n volte (separabile: righe poi colonne), in numpy: 50 volte piu veloce di MaxFilter"""
    b = np.asarray(b, bool)
    for _ in range(n):
        r = b.copy()
        r[:, 1:] |= b[:, :-1]
        r[:, :-1] |= b[:, 1:]
        c = r.copy()
        c[1:] |= r[:-1]
        c[:-1] |= r[1:]
        b = c
    return b


def _minimo(b, n=1):
    """erosione 3x3 ripetuta n volte; fuori dall'immagine conta come pieno, come MinFilter"""
    return ~_massimo(~np.asarray(b, bool), n)


def stampe_dentro(zona):
    """UN VUOTO NON HA NIENTE STAMPATO DENTRO (1/1/2027). Una zona di fondo puro dentro il pezzo puo essere un vuoto vero (il
    manico, il triangolo fra il cordino e la cornice) o la faccia bianca di un'etichetta: il bianco e lo stesso del fondo e il
    bordo e netto in tutti e due i casi. La differenza sono le scritte: isole che non sono fondo, chiuse tutt'intorno dalla
    zona. Torna vero se le isole chiuse occupano almeno STAMPE della zona. Visto sui vasetti Lierac e Beplain: l'etichetta
    bianca veniva aperta e sulla card restavano le lettere sospese sul colore."""
    ys, xs = np.nonzero(zona)
    if not len(ys):
        return False
    z = zona[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]
    fuori = np.pad(~z, 2, constant_values=True)   # una cornice di «fuori»: quello che la tocca non e chiuso dentro
    lab_, aree = etichette(fuori)
    aperte = set(np.unique(np.concatenate([lab_[0], lab_[-1], lab_[:, 0], lab_[:, -1]])).tolist())
    chiuse = sum(a for i, a in enumerate(aree) if i and i not in aperte)
    return chiuse >= max(12, STAMPE * int(z.sum()))


# ── la tinta ────────────────────────────────────────────────────────────────────────────────────────────────────────
STACCO = 9  # punti di luce (L*) fra il pezzo e la tinta, almeno


def luce_tinta(luce_pezzo, luce=90.0):
    """la luce della tinta: quella del sito se il pezzo e abbastanza scuro da staccare; per un pezzo medio-chiaro una
    tinta un poco piu chiara; per i pezzi bianchi e crema una tinta PIU SCURA del pezzo di STACCO punti, perche una
    tinta chiara sotto un pezzo bianco lo fa sparire (controllato a occhio sui cuscini e sui piatti bianchi)."""
    if luce_pezzo <= luce - STACCO:
        return luce
    if luce_pezzo <= luce - STACCO + 3:
        return luce_pezzo + STACCO
    return max(77.0, min(luce, luce_pezzo) - STACCO)


def tinta(pixel_lab, neutro_lab, luce=90.0):
    """il colore che domina il pezzo, alto di luce e poco saturo. pixel_lab: N x 3 (solo pixel del pezzo)."""
    if len(pixel_lab) < 50:
        return rgb_da_lab(*neutro_lab), 'neutra'
    L, A, B = pixel_lab[:, 0], pixel_lab[:, 1], pixel_lab[:, 2]
    lt = luce_tinta(float(np.median(L)), luce)
    croma = np.hypot(A, B)
    utili = (L > 6) & (L < 97)
    colorati = utili & (croma > 10)
    if colorati.sum() < 0.18 * max(1, utili.sum()):
        # pezzo neutro (nero, bianco, grigio, cromo): la tinta neutra del sito, appena verso il pezzo
        nL, na, nb = neutro_lab
        sp = 0.25 if utili.any() else 0
        a_ = na + sp * float(np.median(A[utili])) if utili.any() else na
        b_ = nb + sp * float(np.median(B[utili])) if utili.any() else nb
        return rgb_da_lab(lt if lt != luce else nL, a_, b_), 'neutra'
    h = np.degrees(np.arctan2(B[colorati], A[colorati])) % 360
    peso = croma[colorati]
    ist, _ = np.histogram(h, bins=24, range=(0, 360), weights=peso)
    picco = int(np.argmax(ist + np.roll(ist, 1) + np.roll(ist, -1)))
    centro = (picco + 0.5) * 15
    vicini = (np.abs(((h - centro) + 180) % 360 - 180) <= 22.5)
    a_d = float(np.average(A[colorati][vicini], weights=peso[vicini]))
    b_d = float(np.average(B[colorati][vicini], weights=peso[vicini]))
    c_d = math.hypot(a_d, b_d)
    c_t = max(5.0, min(14.0 if lt >= 86 else 9.0, c_d * 0.3))
    return rgb_da_lab(lt, a_d / c_d * c_t, b_d / c_d * c_t), 'colore'


# ── lo scontorno ────────────────────────────────────────────────────────────────────────────────────────────────────
def cornice(I, soglia=243):
    """Le bande bianche che il negozio aggiunge per fare quadrata una foto in ambiente (pillarbox, letterbox).
    Frazione di ogni lato [sopra, destra, sotto, sinistra]: righe o colonne intere quasi tutte bianche (>= 99,5%).
    In una card a tutta foto o in una tessera le bande si vedrebbero come strisce bianche."""
    bianco = I.min(axis=2) >= soglia
    h, w = bianco.shape
    righe = bianco.mean(axis=1) >= 0.995
    colonne = bianco.mean(axis=0) >= 0.995

    def corsa(v):
        fuori = np.flatnonzero(~v)
        return int(fuori[0]) if fuori.size else len(v)
    return [corsa(righe) / h, corsa(colonne[::-1]) / w, corsa(righe[::-1]) / h, corsa(colonne) / w]


def fondo_della_foto(I):
    """il colore del fondo e quanto e uniforme, dall'anello di bordo. Se un lato solo non e uniforme (il modello
    tagliato in basso, la scarpa che tocca il bordo) contano gli altri tre, purche abbiano lo stesso colore."""
    b = BORDO_PX
    lati = [I[:b].reshape(-1, 3), I[-b:].reshape(-1, 3), I[:, :b].reshape(-1, 3), I[:, -b:].reshape(-1, 3)]
    anello = np.concatenate(lati)
    bg = np.median(anello, axis=0)
    uniforme = float((np.abs(anello - bg).max(axis=1) <= FONDO_DIST).mean())
    if uniforme < FONDO_UNIFORME:
        quote = [float((np.abs(l - np.median(l, axis=0)).max(axis=1) <= FONDO_DIST).mean()) for l in lati]
        peggiore = int(np.argmin(quote))
        altri = [l for i, l in enumerate(lati) if i != peggiore]
        mediane = np.array([np.median(l, axis=0) for l in altri])
        if min(q for i, q in enumerate(quote) if i != peggiore) >= 0.92 and np.abs(mediane - mediane.mean(0)).max() <= FONDO_DIST / 2:
            tre = np.concatenate(altri)
            bg = np.median(tre, axis=0)
            uniforme = float((np.abs(tre - bg).max(axis=1) <= FONDO_DIST).mean())
    return bg, uniforme


def carica_rgb(percorso, lato_max=None):
    im = Image.open(percorso)
    im.load()
    im = ImageOps.exif_transpose(im)
    if lato_max and max(im.size) > lato_max:
        # le foto originali dei negozi arrivano anche a 3000 px: oltre LATO_LAVORO i controlli costano e non vedono di piu
        im.thumbnail((lato_max, lato_max), Image.LANCZOS)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        s = Image.new('RGBA', im.size, (255, 255, 255, 255))
        s.alpha_composite(im)
        im = s
    return np.asarray(im.convert('RGB'), dtype=np.float32)


def scontorna(foto, maschera, vision, neutro_lab, luce=90.0, negozi=(), uscita=None, nome=None):
    """foto, maschera: percorsi; vision: la riga JSON di scontorna.swift. Torna il dizionario dell'esito.
    Se uscita e nome ci sono e l'esito e «scontorno», scrive <uscita>/<nome>-800.webp e -400.webp."""
    I = carica_rgb(foto, LATO_LAVORO)
    h, w, _ = I.shape
    bg, uniforme = fondo_della_foto(I)
    r = {'esito': 'intera', 'uniforme': round(uniforme, 3), 'fondo': esadecimale(bg.round().astype(int))}
    L_all = lab(I)

    def chiudi(motivo, alpha=None):
        r['motivo'] = motivo
        # la tinta si prende comunque: dal pezzo se c'e una maschera, se no dal centro della foto
        if alpha is not None and (alpha > 0.9).sum() > 50:
            px = L_all[alpha > 0.9]
        else:
            diff = np.abs(I - bg).max(axis=2)
            px = L_all[diff > NETTO] if uniforme >= FONDO_UNIFORME else L_all[h // 4: 3 * h // 4, w // 4: 3 * w // 4].reshape(-1, 3)
        t, tipo = tinta(px, neutro_lab, luce)
        r['tinta'], r['tinta_tipo'] = esadecimale(t), tipo
        r['luce_pezzo'] = round(float(np.median(px[:, 0])), 1) if len(px) else None
        return r

    if any(SEGNAPOSTO.search(t.get('t', '')) for t in vision.get('testo') or []):
        r['segnaposto'] = True
        return chiudi('segnaposto del negozio: non e una foto del prodotto')
    if uniforme < FONDO_UNIFORME:
        return chiudi('scena: il fondo non e uniforme')
    if not vision.get('ok') or not maschera or not Path(maschera).exists():
        return chiudi('vision: ' + str(vision.get('err') or 'nessun soggetto'))
    m = Image.open(maschera).convert('L')
    if m.size != (w, h):
        m = m.resize((w, h), Image.BILINEAR)
    a0 = np.asarray(m, dtype=np.float32) / 255
    duro = a0 > 0.5
    cop = float(duro.mean())
    r['copertura'] = round(cop, 4)
    r['soggetti'] = vision.get('n')
    if cop < COPERTURA_MIN:
        return chiudi('maschera quasi vuota')
    if cop > COPERTURA_MAX:
        return chiudi('il pezzo riempie la foto')

    # i pezzetti staccati della maschera (meno del 2% del pezzo piu grande) non sono il pezzo
    k = 3
    lab_, aree = etichette(_riduci(duro, k))
    if len(aree) > 2:
        grande = max(aree[1:])
        tieni = [i for i, a in enumerate(aree) if i and a >= 0.02 * grande]
        duro = duro & _allarga(np.isin(lab_, tieni), k, duro.shape)
        a0 = a0 * duro + a0 * (~duro) * _massimo(duro, 2)

    diff = np.abs(I - bg).max(axis=2)
    lum_bg = float(bg.mean())
    lum = I.mean(axis=2)
    croma = np.hypot(L_all[..., 1] - 0, L_all[..., 2] - 0)
    croma_bg = math.hypot(*lab(bg[None, :])[0, 1:])

    # le scritte lette da Vision: fuori dal pezzo si cancellano; sopra il pezzo, se sono filigrane, si torna alla foto intera
    vietato = np.zeros((h, w), bool)
    filigrane = []
    for t in vision.get('testo') or []:
        x, y, bw, bh = t['b']
        x0, y0 = max(0, int((x - 0.01) * w)), max(0, int((y - 0.01) * h))
        x1, y1 = min(w, int((x + bw + 0.01) * w) + 1), min(h, int((y + bh + 0.01) * h) + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        sopra = float(duro[y0:y1, x0:x1].mean())
        testo = t.get('t', '')
        e_filigrana = bool(FILIGRANA.search(testo)) or any(n and n.lower() in testo.lower() for n in negozi)
        if sopra < 0.3:
            vietato[y0:y1, x0:x1] = True
            if e_filigrana:
                filigrane.append({'testo': testo, 'dove': 'fondo'})
        elif e_filigrana and t.get('c', 0) >= 0.3:
            filigrane.append({'testo': testo, 'dove': 'pezzo'})
    r['filigrane'] = filigrane
    if any(f['dove'] == 'pezzo' for f in filigrane):
        return chiudi('filigrana sopra il pezzo', a0)
    # ⚠️ LE SCRITTE DEL PRODOTTO FUORI DALLA MASCHERA (20/12/2026, controllo a occhio su Proteo). Una scatola con la faccia
    # bianca su fondo bianco: Vision prende solo la faccia colorata, e le scritte della faccia persa («MAGNESIO e
    # POTASSIO», il bollino dell'offerta) finivano fra le «scritte fuori dal pezzo» da cancellare. Il controllo dei pezzi
    # persi non le vedeva piu. Una filigrana del negozio e una scritta sola e piccola; due o piu scritte che insieme
    # pesano almeno il 4% del pezzo sono il prodotto: si torna alla foto intera.
    fuori = [t for t in vision.get('testo') or [] if t.get('t') and not (bool(FILIGRANA.search(t.get('t', '')))
             or any(n and n.lower() in t.get('t', '').lower() for n in negozi))]
    area_testi, n_testi = 0.0, 0
    for t in fuori:
        x, y, bw, bh = t['b']
        x0, y0, x1, y1 = max(0, int(x * w)), max(0, int(y * h)), min(w, int((x + bw) * w) + 1), min(h, int((y + bh) * h) + 1)
        if x1 > x0 and y1 > y0 and float(duro[y0:y1, x0:x1].mean()) < 0.3:
            area_testi += (x1 - x0) * (y1 - y0)
            n_testi += 1
    r['scritte_fuori'] = round(area_testi / max(1, int(duro.sum())), 4)
    if n_testi >= 2 and r['scritte_fuori'] >= SCRITTE_FUORI:
        return chiudi('scritte del prodotto fuori dalla maschera: una faccia e rimasta fuori', a0)

    # i buchi della maschera chiusi dal pezzo. Se dentro c'e fondo puro (il triangolo fra il cordino e la cornice, il
    # manico di una tazza) e un vuoto vero e resta aperto; se no e un pezzo chiaro che Vision ha bucato (il centro
    # ombreggiato di un piattino bianco) e si riempie. Misurato: 98% di fondo puro nel triangolo, 0% nel piattino.
    k2 = 2
    area_pezzo = max(1, int(duro.sum()))
    lab_b, aree_b = etichette(~_riduci(duro, k2))
    bordo_l = set(np.unique(np.concatenate([lab_b[0], lab_b[-1], lab_b[:, 0], lab_b[:, -1]])).tolist())
    vuoti = np.zeros_like(duro)
    riempiti = aperti = 0
    for i, ar_ in enumerate(aree_b):
        if not i or i in bordo_l or ar_ * k2 * k2 > 0.3 * area_pezzo:
            continue
        buco = _allarga(lab_b == i, k2, duro.shape) & ~duro
        if buco.sum() < 12:
            continue
        if float((diff[buco] <= 4).mean()) >= 0.6 and not stampe_dentro(buco & (diff <= 4)):
            vuoti |= buco
        else:
            duro = duro | buco
            a0 = np.where(buco, 1.0, a0)
            riempiti += 1
    # le zone di fondo puro DENTRO la maschera che confinano con un vuoto (Vision ha riempito solo meta del triangolo)
    # o chiuse da un bordo netto: sono vuoti anche loro e si aprono. I riflessi del cromo e il bianco di un pezzo
    # bianco hanno un bordo sfumato e non toccano vuoti: restano.
    # ⚠️ SU SKINMATCH IL BORDO NETTO DA SOLO NON BASTA (1/1/2027, APRI_NETTI): la regola nasce per i mobili, dove una zona di
    # fondo chiusa da un bordo netto e il vuoto fra le gambe di una sedia. In una confezione e il tappo bianco, lo stick
    # bianco, il riflesso sul coperchio dorato: aprendola la card si vedeva attraverso (Clinique, RoC, Goodal).
    puro = (diff <= 4) & duro
    lab_p, aree_p = etichette(_riduci(puro, k2))
    for i, ar_ in enumerate(aree_p):
        if not i or ar_ * k2 * k2 < 0.001 * area_pezzo:
            continue
        zona = _allarga(lab_p == i, k2, duro.shape) & puro
        anello = _massimo(zona, 2) & ~zona
        if not anello.any():
            continue
        sul_vuoto = float(vuoti[anello].mean())
        netto = APRI_NETTI and ar_ * k2 * k2 >= 0.004 * area_pezzo and float(np.median(diff[anello])) >= BUCO_NETTO
        if (sul_vuoto >= 0.25 or netto) and not stampe_dentro(zona):   # con le scritte dentro e un'etichetta, non un vuoto
            duro = duro & ~zona
            a0 = np.where(zona, 0.0, a0)
            aperti += 1
    r['buchi'] = [riempiti, aperti]

    # una foto nella foto (collage di dettagli): la maschera riempie il suo rettangolo
    ys_, xs_ = np.nonzero(duro)
    bbox = (ys_.min(), ys_.max() + 1, xs_.min(), xs_.max() + 1)
    pieno_bbox = duro.sum() / max(1, (bbox[1] - bbox[0]) * (bbox[3] - bbox[2]))
    r['riquadro'] = round(float(pieno_bbox), 3)
    if pieno_bbox > RIQUADRO:
        return chiudi('la maschera e un rettangolo: foto nella foto', a0)

    # le parti nette lontane dal pezzo che Vision non ha preso (il tappo accanto al cilindro, la lampada accanto al
    # dettaglio): la maschera non e tutto il prodotto, si torna alla foto intera
    attorno = _massimo(duro, 4)
    netti_fuori = (diff > NETTO) & ~vietato
    lab_s, aree_s = etichette(_riduci(netti_fuori | attorno, 3))
    del_pezzo = set(np.unique(lab_s[_riduci(duro, 3)]).tolist())
    staccati = sum(a_ * 9 for i, a_ in enumerate(aree_s) if i and i not in del_pezzo and a_ * 9 >= STACCATI * area_pezzo)
    r['staccati'] = round(staccati / area_pezzo, 3)
    if staccati:
        return chiudi('una parte del prodotto e rimasta fuori dalla maschera', a0)

    # i pixel che non sono fondo e toccano il pezzo: colorati -> pezzo, neutri -> ombra
    vicino = _massimo(duro, 2)
    non_fondo = (diff > OMBRA_MIN) & ~vietato
    attaccati = collegati(non_fondo & ~duro, vicino, k=2)
    colorati = attaccati & (diff > NETTO) & (np.abs(croma - croma_bg) > CROMA_PEZZO)
    r['persi'] = round(float(colorati.sum()) / area_pezzo, 4)
    neutri = attaccati & ~colorati & (diff > 2 * NETTO)
    r['persi_neutri'] = round(float(neutri.sum()) / area_pezzo, 4)
    if r['persi'] > PERSI_MAX or r['persi_neutri'] > PERSI_NEUTRI_MAX:
        return chiudi('Vision ha perso troppo del pezzo', a0)

    # il bordo incerto: sul contorno il pezzo ha quasi il colore del fondo (pezzo chiaro su fondo chiaro)
    contorno = duro & ~_minimo(duro, 1)
    incerto = float((diff[contorno] < INCERTO).mean()) if contorno.sum() > 20 else 1.0
    r['incerto'] = round(incerto, 3)

    alpha = np.maximum(a0 * _massimo(duro, 1), colorati.astype(np.float32))
    # stringere e sfumare il bordo: via la frangia chiara, niente scalini
    alpha = np.clip((alpha - 0.18) / 0.64, 0, 1)
    alpha = np.minimum(alpha, _sfoca(alpha, 0.6) * 1.15)
    alpha = np.where(_minimo(alpha > 0.98, 1), 1.0, alpha).astype(np.float32)
    # DENTRO IL PEZZO LA MASCHERA E PIENA (1/1/2027): dove Vision era incerta (le facce bianche, le etichette chiare) restava
    # un velo mezzo trasparente, e li la confezione prendeva il colore della card. La trasparenza serve solo al bordo.
    alpha = np.where(_minimo(duro, 3), 1.0, alpha).astype(np.float32)

    luce_pezzo = float(np.median(L_all[alpha > 0.9][:, 0])) if (alpha > 0.9).sum() else 100.0
    if incerto > INCERTO_MAX and luce_pezzo > 80:
        return chiudi('pezzo chiaro su fondo chiaro: il bordo non si vede', alpha)

    # l'ombra: velo nero trasparente quanto il pixel era scuro rispetto al fondo, solo dove tocca il pezzo
    scuro = np.clip(1 - lum / max(1.0, lum_bg), 0, 1)
    ombra = np.where(attaccati & ~colorati, scuro, 0).astype(np.float32)
    # fuori dal rettangolo del pezzo l'ombra si spegne in fretta (le ombre lunghe sul pavimento diventano righe)
    yy, xx = np.mgrid[0:h, 0:w]
    gx = np.maximum(0, np.maximum(bbox[2] - xx, xx - bbox[3]))
    gy = np.maximum(0, np.maximum(bbox[0] - yy, yy - bbox[1]))
    ombra = ombra * np.exp(-((np.hypot(gx, gy) / (0.035 * max(h, w))) ** 2))
    ombra = _sfoca(ombra.astype(np.float32), 0.8)
    ombra[ombra < 0.035] = 0
    ombra = np.minimum(ombra, 0.92)
    r['ombra'] = round(float((ombra > 0.05).sum()) / area_pezzo, 4)
    if r['ombra'] > OMBRA_MAX:
        return chiudi("troppo velo d'ombra: la maschera non e il pezzo", alpha)

    # pulire il colore del bordo dal fondo: C = (I - (1 - a) * fondo) / a
    a3 = np.maximum(alpha, 0.3)[..., None]
    C = np.clip((I - (1 - alpha[..., None]) * bg) / a3, 0, 255)
    C = np.where(alpha[..., None] > 0.97, I, C)

    out_a = alpha + ombra * (1 - alpha)
    out_rgb = np.where(out_a[..., None] > 0, C * (alpha / np.maximum(out_a, 1e-6))[..., None], 0)

    t, tipo = tinta(L_all[alpha > 0.9], neutro_lab, luce)
    r.update(esito='scontorno', motivo='', tinta=esadecimale(t), tinta_tipo=tipo, luce_pezzo=round(luce_pezzo, 1))

    if uscita and nome:
        ys, xs = np.nonzero(out_a > 0.02)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        mg = int(0.015 * max(h, w))
        y0, x0, y1, x1 = max(0, y0 - mg), max(0, x0 - mg), min(h, y1 + mg), min(w, x1 + mg)
        rgba = np.dstack([out_rgb, out_a * 255]).round().clip(0, 255).astype(np.uint8)[y0:y1, x0:x1]
        im = Image.fromarray(rgba, 'RGBA')
        r['ar'] = round(im.width / im.height, 4)
        # dove sta il pezzo nella foto (per i controlli): x, y, w, h in proporzioni
        r['box'] = [round(x0 / w, 4), round(y0 / h, 4), round((x1 - x0) / w, 4), round((y1 - y0) / h, 4)]
        Path(uscita).mkdir(parents=True, exist_ok=True)
        for lato in (LATO, LATO // 2):
            j = im.copy()
            j.thumbnail((lato, lato), Image.LANCZOS)
            j.save(Path(uscita) / f'{nome}-{lato}.webp', 'WEBP', quality=86, alpha_quality=90, method=6)
    return r


VUOTO = 0.5   # quota del contorno teso (inviluppo convesso) sotto cui una confezione e «svuotata»: la faccia bianca e andata col fondo


def _riempi(duro, sempre=False, margine=0.03):
    """Il contorno teso intorno a quello che resta, pieno, se quello che resta e meno di VUOTO del contorno; se no None."""
    h, w = duro.shape
    lab_, aree = etichette(duro)
    if len(aree) > 1:   # via i granelli: un punto lontano allargherebbe il contorno
        duro = np.isin(lab_, [i for i, x in enumerate(aree) if i and x >= max(12, 0.0002 * h * w)])
    righe = np.flatnonzero(duro.any(axis=1))
    if len(righe) < 8:
        return None
    sx = duro.argmax(axis=1)[righe]
    dx = w - 1 - duro[:, ::-1].argmax(axis=1)[righe]
    punti = sorted(set([(int(x), int(y)) for x, y in zip(sx, righe)] + [(int(x), int(y)) for x, y in zip(dx, righe)]))

    def giro(o, p, q):
        return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])
    sotto, sopra = [], []
    for q in punti:
        while len(sotto) >= 2 and giro(sotto[-2], sotto[-1], q) <= 0:
            sotto.pop()
        sotto.append(q)
    for q in reversed(punti):
        while len(sopra) >= 2 and giro(sopra[-2], sopra[-1], q) <= 0:
            sopra.pop()
        sopra.append(q)
    contorno = sotto[:-1] + sopra[:-1]
    if len(contorno) < 3:
        return None
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(contorno, fill=255)
    dentro = np.asarray(m) > 0
    if not sempre and duro.sum() >= VUOTO * max(1, dentro.sum()):
        return None
    ys, xs = np.nonzero(dentro)
    return _massimo(dentro, max(2, int(margine * max(ys.max() - ys.min(), xs.max() - xs.min())))).astype(np.float32)


FRASTAGLIATO = 1.25   # bordo del pezzo / bordo del suo contorno teso, misurati a 400 px: oltre, il fondo e entrato nel pezzo


def _ricuci(duro):
    """IL BORDO FRASTAGLIATO (1/1/2027). Togliendo il fondo che tocca il bordo, una scatola bianca su fondo bianco perde i
    pezzi di faccia che hanno lo stesso bianco: il fondo entra fino alle scritte e lascia un bordo a morsi, e da li sulla
    card si vede il colore attraverso la confezione. Un pezzo ritagliato bene ha il bordo liscio, lungo quanto il suo
    contorno teso o poco piu (misurato: da 0,99 a 1,12 sui ritagli buoni, da 1,25 a 3,2 su quelli a morsi). Ogni pezzo col
    bordo piu lungo di FRASTAGLIATO volte il contorno teso torna il suo contorno teso, pieno. Torna None se non cambia niente."""
    h, w = duro.shape
    passi = max(3, int(0.04 * max(h, w)))
    lab_, aree = etichette(_minimo(_massimo(duro, passi), passi) | duro)
    grande = max(aree[1:]) if len(aree) > 1 else 0
    k = max(1, round(max(h, w) / 400))   # la misura si fa sempre alla stessa grana: a 1000 px le scritte allungano il bordo
    out, fatto = duro.astype(np.float32), 0
    for i, x in enumerate(aree):
        if not i or x < 0.02 * grande:
            continue
        pezzo = duro & (lab_ == i)
        teso = _riempi(pezzo, sempre=True, margine=0.0)
        if teso is None:
            continue
        p, q = _riduci(pezzo, k), _riduci(teso > 0.5, k)
        if int((p & ~_minimo(p, 1)).sum()) >= FRASTAGLIATO * max(1, int((q & ~_minimo(q, 1)).sum())):
            out = np.maximum(out, teso)
            fatto += 1
    return out if fatto else None


def a_occhio(foto, maschera, neutro_lab, luce=90.0, come='vision', uscita=None, nome=None):
    """IL RITAGLIO DECISO (27/12/2026, Federico: «foto con il suo sfondo non le voglio vedere»). Solo la sagoma, senza i dubbi
    di scontorna() e senza ombra: serve alle foto con una scena dietro, dove il fondo non e uniforme e quei controlli dicono
    sempre di no, e alle foto guardate una per una (foto-a-occhio.json). `come`:
      vision  la maschera di Apple Vision              primo  solo il pezzo piu grande (via la vetreria, l'altro prodotto del set)
      intero  la foto e gia tutta prodotto (una scatola che la riempie): si toglie il margine uniforme
      nero    il prodotto su bande nere: via il nero che tocca il bordo
      fondo   via solo il fondo uniforme che tocca il bordo: tutto il resto e prodotto, coi suoi colori (1/1/2027). Serve
              alle confezioni bianche su fondo bianco, dove la sagoma di Vision perde le scritte e le facce chiare; quello
              che Vision vede come prodotto resta comunque, cosi il fondo non entra da un bordo che non si distingue
              Un pezzo che resta col bordo a morsi torna il suo contorno teso (_ricuci); «solo-fondo» e lo stesso senza
              questa ricucitura, per il pezzo che e frastagliato davvero (la pennellata di crema accanto al vasetto)
      pieno   come «fondo», ma il contorno teso intorno a quello che resta si riempie sempre: per la scatola bianca su fondo
              bianco che «fondo» da solo non riconosce come svuotata (guardata a occhio)
      pieni   come «pieno», ma un pezzo alla volta: la scatola e la bustina accanto, il flacone e il bollino staccato
    Torna lo stesso dizionario di scontorna()."""
    I = carica_rgb(foto, LATO_LAVORO)
    h, w, _ = I.shape
    r = {'esito': 'intera', 'uniforme': 0, 'fondo': '#FFFFFF', 'motivo': 'nessun soggetto'}
    if come == 'intero':
        bg, _u = fondo_della_foto(I)
        pieno = np.abs(I - bg).max(axis=2) > NETTO
        ys, xs = np.nonzero(pieno)
        a = np.zeros((h, w), np.float32)
        if len(ys):
            a[ys.min():ys.max() + 1, xs.min():xs.max() + 1] = 1
    elif come == 'nero':
        scuro = I.max(axis=2) < 26
        bordo = np.zeros((h, w), bool)
        bordo[0], bordo[-1], bordo[:, 0], bordo[:, -1] = True, True, True, True
        a = 1 - (collegati(scuro, bordo & scuro, k=2) | (bordo & scuro)).astype(np.float32)
        a = _sfoca(a * _minimo(a > 0.5, 1), 0.8).astype(np.float32)
    elif come in ('fondo', 'solo-fondo', 'pieno', 'pieni'):
        bg, u = fondo_della_foto(I)
        r.update(uniforme=round(float(u), 3), fondo=esadecimale(bg.round().astype(int)))
        vicino = np.abs(I - bg).max(axis=2) < OMBRA_MIN
        if maschera and Path(maschera).exists():
            m = Image.open(maschera).convert('L')
            if m.size != (w, h):
                m = m.resize((w, h), Image.BILINEAR)
            vicino &= ~_minimo(np.asarray(m) > 127, 2)   # dentro la sagoma di Vision il fondo non entra
        bordo = np.zeros((h, w), bool)
        bordo[:2], bordo[-2:], bordo[:, :2], bordo[:, -2:] = True, True, True, True
        via = collegati(vicino, bordo & vicino, k=2) | (bordo & vicino)
        r['tolto'] = round(float(via.mean()), 4)
        a = 1 - via.astype(np.float32)
        # ⚠️ LA SCATOLA BIANCA SU FONDO BIANCO: nella foto la sua faccia ha lo stesso bianco del fondo e nessun bordo, quindi
        # restano solo le stampe (il nome, il logo) sospese sulla card. Se di quello che sta dentro il contorno teso intorno
        # alle stampe resta meno di VUOTO, la faccia e andata via col fondo: si rimette tutto il contorno, con un poco di margine.
        if come == 'pieni':
            # ogni pezzo per conto suo: i pezzi vicini (le stampe di una faccia) si uniscono, quelli lontani restano divisi
            duro = a > 0.5
            passi = max(3, int(0.04 * max(h, w)))
            lab_, aree = etichette(_minimo(_massimo(duro, passi), passi) | duro)
            grande = max(aree[1:]) if len(aree) > 1 else 0
            pieno = np.zeros((h, w), np.float32)
            for i, x in enumerate(aree):
                if i and x >= 0.02 * grande:
                    pezzo = duro & (lab_ == i)
                    p = _riempi(pezzo, sempre=True, margine=0.015)
                    pieno = np.maximum(pieno, p if p is not None else pezzo.astype(np.float32))
            pieno = pieno if pieno.any() else None
        else:
            pieno = _riempi(a > 0.5, sempre=come == 'pieno')
            if pieno is None and come == 'fondo':
                pieno = _ricuci(a > 0.5)
        if pieno is not None:
            a = pieno
            r['pieno'] = 1
        a = _sfoca(a * _minimo(a > 0.5, 1), 0.8).astype(np.float32)
    else:
        if not maschera or not Path(maschera).exists():
            return r
        m = Image.open(maschera).convert('L')
        if m.size != (w, h):
            m = m.resize((w, h), Image.BILINEAR)
        a = np.asarray(m, dtype=np.float32) / 255
    duro = a > 0.5
    if float(duro.mean()) < COPERTURA_MIN:
        r['motivo'] = 'maschera quasi vuota'
        return r
    lab_, aree = etichette(_riduci(duro, 3))
    if len(aree) > 2:
        grande = max(aree[1:])
        tieni = [i for i, x in enumerate(aree) if i and (x == grande if come == 'primo' else x >= 0.02 * grande)]
        duro = duro & _allarga(np.isin(lab_, tieni), 3, duro.shape)
        a = a * _massimo(duro, 2)
    if come in ('vision', 'primo'):
        a = np.clip((a - 0.3) / 0.5, 0, 1).astype(np.float32)
        a = np.clip(np.minimum(a, _sfoca(a, 0.6) * 1.1), 0, 1).astype(np.float32)
        a = np.where(_minimo(duro, 3), 1.0, a).astype(np.float32)   # dentro il pezzo la maschera e piena, come in scontorna()
    px = lab(I)[a > 0.9]
    t, tipo = tinta(px, neutro_lab, luce)
    ys, xs = np.nonzero(a > 0.02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    mg = int(0.015 * max(h, w))
    y0, x0, y1, x1 = max(0, y0 - mg), max(0, x0 - mg), min(h, y1 + mg), min(w, x1 + mg)
    im = Image.fromarray(np.dstack([np.where(a[..., None] > 0, I, 0), a * 255]).round().clip(0, 255).astype(np.uint8)[y0:y1, x0:x1], 'RGBA')
    r.update(esito='scontorno', motivo='', tinta=esadecimale(t), tinta_tipo=tipo, ar=round(im.width / im.height, 4),
             copertura=round(float(duro.mean()), 4), luce_pezzo=round(float(np.median(px[:, 0])), 1) if len(px) else None)
    if uscita and nome:
        Path(uscita).mkdir(parents=True, exist_ok=True)
        for lato in (LATO, LATO // 2):
            j = im.copy()
            j.thumbnail((lato, lato), Image.LANCZOS)
            j.save(Path(uscita) / f'{nome}-{lato}.webp', 'WEBP', quality=86, alpha_quality=90, method=6)
    return r
