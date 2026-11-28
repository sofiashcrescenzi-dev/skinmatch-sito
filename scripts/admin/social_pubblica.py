#!/usr/bin/env python3
"""PUBBLICARE I POST DI SKINMATCH DALL'API (28/11/2026, il PO: «per ora facciamo il lavoro per noi, quindi tiktok youtube
e meta [...] Partiamo con Skinmatch»). Il primo pezzo dello studio dei social (admin › Studio su Agoranomos, guida
«Studio social, accensione»), qui nel repository di Skinmatch perché Skinmatch resta separato: app e token suoi.

⚠️ NIENTE ESCE SENZA IL TOCCO DEL PO. Ogni comando che manda qualcosa a una rete vuole --si; senza, è una prova che
controlla e racconta cosa farebbe. La coda (comando «coda») pubblica solo i post che il PO ha messo in coda lui.

Le reti:
- Instagram: app Meta «Skinmatch dati» con token di sistema (~/.skinmatch-instagram.json, già con
  instagram_content_publish). Reel e caroselli in due passi (contenitore, poi pubblica) dagli indirizzi pubblici di
  skinmatch.it/social/…; limite 100 post ogni 24 ore, controllato prima di ogni invio. Instagram non ha la programmazione
  via API: all'ora giusta pubblica la coda.
- TikTok: app «Skinmatch dati» (~/.skinmatch-tiktok.json, permesso video.upload): il video va come BOZZA nella inbox
  dell'app di TikTok (FILE_UPLOAD dal Mac). Il PO apre TikTok, sceglie l'audio di tendenza e pubblica.
- YouTube: da collegare (progetto Google e consenso del PO, vedi la guida). Poi: caricamento privato con publishAt.

Uso:
  python3 scripts/admin/social_pubblica.py prova <cartella>            # controlla tutto, non manda niente
  python3 scripts/admin/social_pubblica.py instagram <cartella> --si   # pubblica adesso su Instagram
  python3 scripts/admin/social_pubblica.py tiktok <cartella> --si      # manda la bozza nella inbox di TikTok
  python3 scripts/admin/social_pubblica.py metti <cartella> instagram  # mette in coda per il giorno e l'ora del post
  python3 scripts/admin/social_pubblica.py coda [--si]                 # pubblica i post in coda arrivati all'ora
<cartella> è quella in public/social (per esempio 2026-12-07-capelli-al-giorno).
"""
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.abspath(os.path.join(QUI, '..', '..'))
sys.path.insert(0, QUI)
from d1 import sql as _sql  # noqa: E402


def q(v):
    """Un valore dentro il comando di D1 (che non prende parametri): tra apici, con gli apici raddoppiati."""
    return 'NULL' if v is None else "'" + str(v).replace("'", "''") + "'"


def sql(comando, *valori):
    # si divide prima sui «?» del comando, così un «?» dentro un valore (un link) non viene sostituito
    pezzi = comando.split('?')
    if len(pezzi) - 1 != len(valori):
        raise ValueError('numero di valori sbagliato per il comando')
    return _sql(''.join(a + (q(v) if i < len(valori) else '') for i, (a, v) in enumerate(zip(pezzi, list(valori) + [None]))))

SITO = 'https://skinmatch.it'
FB = 'https://graph.facebook.com/v22.0'
TT = 'https://open.tiktokapis.com/v2'
ROMA = ZoneInfo('Europe/Rome')
LIMITE_DIDASCALIA = {'instagram': 2200, 'tiktok': 4000}


def post_di(cartella):
    f = os.path.join(RADICE, 'public', 'social', cartella, 'post.json')
    if not os.path.exists(f):
        raise SystemExit(f'Non trovo {f}')
    p = json.load(open(f))
    p['_cartella'] = cartella
    return p


def didascalia(p, rete):
    d = p.get('didascalie') or {}
    testo = d.get(rete) or d.get('instagram') or p.get('didascalia') or ''
    tags = ' '.join(p.get('hashtag') or [])
    return testo if not tags or tags.split()[0] in testo else f'{testo}\n\n{tags}'.strip()


def url_di(p, nome):
    return f"{SITO}/social/{p['_cartella']}/{nome}"


def risponde(url):
    try:
        # il nome di urllib lo blocca Cloudflare (403); Meta scarica come facebookexternalhit, che passa
        with urllib.request.urlopen(urllib.request.Request(url, method='HEAD', headers={'User-Agent': 'Mozilla/5.0 (Skinmatch social)'}), timeout=30) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


def _http(metodo, url, dati=None, intest=None, forma=False):
    intest = dict(intest or {})
    corpo = None
    if dati is not None:
        if forma:
            corpo = urllib.parse.urlencode(dati).encode()
            intest['Content-Type'] = 'application/x-www-form-urlencoded'
        elif isinstance(dati, (bytes, bytearray)):
            corpo = dati
        else:
            corpo = json.dumps(dati).encode()
            intest.setdefault('Content-Type', 'application/json; charset=UTF-8')
    req = urllib.request.Request(url, data=corpo, headers=intest, method=metodo)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            t = r.read()
            return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        try:
            return {'_errore': e.code, **json.loads(e.read() or b'{}')}
        except ValueError:
            return {'_errore': e.code}


# ——— Instagram ———
def _ig():
    d = json.load(open(os.path.expanduser('~/.skinmatch-instagram.json')))['skinmatch.it']
    return d['token'], d['id']


def ig_limite():
    tok, uid = _ig()
    r = _http('GET', f"{FB}/{uid}/content_publishing_limit?" + urllib.parse.urlencode({'fields': 'config,quota_usage', 'access_token': tok}))
    x = (r.get('data') or [{}])[0]
    return x.get('quota_usage', 0), (x.get('config') or {}).get('quota_total', 100)


def _ig_aspetta(cid, tok, minuti=10):
    for _ in range(minuti * 6):
        r = _http('GET', f"{FB}/{cid}?" + urllib.parse.urlencode({'fields': 'status_code,status', 'access_token': tok}))
        s = r.get('status_code')
        if s == 'FINISHED':
            return True
        if s in ('ERROR', 'EXPIRED'):
            raise RuntimeError(f'Instagram ha rifiutato il contenuto: {r.get("status") or s}')
        time.sleep(10)
    raise RuntimeError('Instagram non ha finito di elaborare il video in 10 minuti')


def instagram(p, si=False):
    tok, uid = _ig()
    testo = didascalia(p, 'instagram')
    usati, tot = ig_limite()
    if usati >= tot:
        raise RuntimeError(f'Limite di Instagram raggiunto: {usati}/{tot} nelle ultime 24 ore')
    if p.get('tipo') == 'carosello':
        immagini = [f for f in p.get('file', []) if f.lower().endswith(('.png', '.jpg', '.jpeg'))][:10]
        if len(immagini) < 2:
            raise RuntimeError('Un carosello vuole da 2 a 10 immagini')
        piano = {'tipo': 'carosello', 'immagini': [url_di(p, f) for f in immagini], 'didascalia': testo}
    else:
        piano = {'tipo': 'reel', 'video': url_di(p, 'video.mp4'), 'copertina': url_di(p, p.get('copertina') or 'copertina.jpg'), 'didascalia': testo}
    if not si:
        return {'prova': True, 'quota': f'{usati}/{tot}', **{k: v for k, v in piano.items() if k != 'didascalia'}, 'caratteri': len(testo)}
    if piano['tipo'] == 'reel':
        c = _http('POST', f"{FB}/{uid}/media", {'media_type': 'REELS', 'video_url': piano['video'], 'cover_url': piano['copertina'],
                                                 'caption': testo, 'share_to_feed': 'true', 'access_token': tok}, forma=True)
        if 'id' not in c:
            raise RuntimeError(f"Contenitore rifiutato: {(c.get('error') or {}).get('message', c)}")
        _ig_aspetta(c['id'], tok)
        cid = c['id']
    else:
        figli = []
        for u in piano['immagini']:
            c = _http('POST', f"{FB}/{uid}/media", {'image_url': u, 'is_carousel_item': 'true', 'access_token': tok}, forma=True)
            if 'id' not in c:
                raise RuntimeError(f"Immagine rifiutata ({u}): {(c.get('error') or {}).get('message', c)}")
            figli.append(c['id'])
        c = _http('POST', f"{FB}/{uid}/media", {'media_type': 'CAROUSEL', 'children': ','.join(figli), 'caption': testo, 'access_token': tok}, forma=True)
        if 'id' not in c:
            raise RuntimeError(f"Carosello rifiutato: {(c.get('error') or {}).get('message', c)}")
        _ig_aspetta(c['id'], tok)
        cid = c['id']
    pub = _http('POST', f"{FB}/{uid}/media_publish", {'creation_id': cid, 'access_token': tok}, forma=True)
    if 'id' not in pub:
        raise RuntimeError(f"Pubblicazione rifiutata: {(pub.get('error') or {}).get('message', pub)}")
    info = _http('GET', f"{FB}/{pub['id']}?" + urllib.parse.urlencode({'fields': 'permalink', 'access_token': tok}))
    return {'pubblicato': pub['id'], 'link': info.get('permalink')}


# ——— TikTok: la bozza nella inbox ———
def _tt():
    sys.path.insert(0, QUI)
    import social_tiktok as T  # il rinnovo del token sta lì (stessa app, stesso file)
    tutto = T._leggi_token()   # i token stanno su D1 (tabella chiavi), il file è solo la riserva
    env = {}
    for riga in open(os.path.expanduser('~/.skinmatch-segreti.env')):
        if '=' in riga and not riga.startswith('#'):
            k, v = riga.strip().split('=', 1)
            env[k] = v.strip().strip('"').strip("'")
    tok = T.token('skinmatch.it', tutto, env.get('TIKTOK_CLIENT_KEY'), env.get('TIKTOK_CLIENT_SECRET'))
    if not tok:
        raise RuntimeError('Il collegamento con TikTok va rifatto (vedi scripts/admin/social_tiktok.py)')
    return tok


def tiktok(p, si=False):
    f = os.path.join(RADICE, 'public', 'social', p['_cartella'], 'video.mp4')
    if p.get('tipo') == 'carosello' or not os.path.exists(f):
        raise RuntimeError('Su TikTok per ora mandiamo solo i video (i caroselli con le foto vengono dopo)')
    peso = os.path.getsize(f)
    pezzo = peso if peso <= 64 * 1024 * 1024 else 10 * 1024 * 1024
    n = max(1, math.floor(peso / pezzo))
    if not si:
        return {'prova': True, 'file': os.path.basename(f), 'mb': round(peso / 1e6, 1), 'pezzi': n, 'come': 'bozza nella inbox di TikTok'}
    tok = _tt()
    r = _http('POST', f'{TT}/post/publish/inbox/video/init/', {'source_info': {'source': 'FILE_UPLOAD', 'video_size': peso, 'chunk_size': pezzo, 'total_chunk_count': n}},
              {'Authorization': f'Bearer {tok}'})
    dati = r.get('data') or {}
    if not dati.get('upload_url'):
        raise RuntimeError(f"TikTok ha rifiutato l'invio: {(r.get('error') or {}).get('message') or r}")
    with open(f, 'rb') as fh:
        for i in range(n):
            inizio = i * pezzo
            fine = peso - 1 if i == n - 1 else inizio + pezzo - 1
            fh.seek(inizio)
            blocco = fh.read(fine - inizio + 1)
            esito = _http('PUT', dati['upload_url'], blocco, {'Content-Type': 'video/mp4', 'Content-Length': str(len(blocco)), 'Content-Range': f'bytes {inizio}-{fine}/{peso}'})
            if esito.get('_errore'):
                raise RuntimeError(f"Caricamento interrotto al pezzo {i + 1}/{n} (HTTP {esito['_errore']})")
    for _ in range(30):
        s = _http('POST', f'{TT}/post/publish/status/fetch/', {'publish_id': dati['publish_id']}, {'Authorization': f'Bearer {tok}'})
        st = (s.get('data') or {}).get('status')
        if st in ('SEND_TO_USER_INBOX', 'PUBLISH_COMPLETE'):
            return {'bozza': dati['publish_id'], 'stato': st, 'cosa_fare': 'Apri TikTok: nella inbox c\'è la bozza da completare e pubblicare'}
        if st == 'FAILED':
            raise RuntimeError(f"TikTok: invio fallito ({(s.get('data') or {}).get('fail_reason')})")
        time.sleep(5)
    return {'bozza': dati['publish_id'], 'stato': 'in elaborazione'}


# ——— la prova di un post ———
def prova(p):
    righe = []
    for nome in ([p.get('copertina') or 'copertina.jpg'] + list(p.get('file') or [])):
        s = risponde(url_di(p, nome))
        righe.append(f"  {'✓' if s == 200 else '✗'} {nome}: HTTP {s}")
    for rete in ('instagram', 'tiktok'):
        t = didascalia(p, rete)
        righe.append(f"  {'✓' if len(t) <= LIMITE_DIDASCALIA[rete] else '✗'} didascalia {rete}: {len(t)} caratteri")
    tags = p.get('hashtag') or []
    righe.append(f"  {'✓' if len(tags) == 5 else '!'} {len(tags)} hashtag")
    if 'prezzo del' in json.dumps(p.get('didascalie') or {}, ensure_ascii=False).lower():
        righe.append('  ✗ c’è una data dei prezzi («prezzo del…»)')
    return righe


# ——— la coda: i post messi in coda dal PO, pubblicati all'ora ———
def _tabella():
    sql("""CREATE TABLE IF NOT EXISTS social_coda (id INTEGER PRIMARY KEY AUTOINCREMENT, cartella TEXT NOT NULL, rete TEXT NOT NULL,
           quando TEXT NOT NULL, stato TEXT NOT NULL DEFAULT 'in_coda', esito TEXT, chi TEXT, creato_il TEXT NOT NULL DEFAULT (datetime('now')),
           fatto_il TEXT, UNIQUE (cartella, rete))""")


def metti(cartella, rete):
    p = post_di(cartella)
    quando = f"{p.get('data')}T{p.get('ora') or '18:30'}"
    _tabella()
    sql("INSERT INTO social_coda (cartella, rete, quando, chi) VALUES (?, ?, ?, 'PO') ON CONFLICT (cartella, rete) DO UPDATE SET quando = excluded.quando, stato = 'in_coda', esito = NULL",
        cartella, rete, quando)
    return f'In coda: {cartella} su {rete} il {quando.replace("T", " alle ")}'


def coda(si=False):
    _tabella()
    ora = datetime.now(ROMA).strftime('%Y-%m-%dT%H:%M')
    righe = sql("SELECT id, cartella, rete, quando FROM social_coda WHERE stato = 'in_coda' AND quando <= ? ORDER BY quando", ora)
    out = []
    for r in righe:
        p = post_di(r['cartella'])
        try:
            esito = (instagram if r['rete'] == 'instagram' else tiktok)(p, si=si)
            if si:
                sql("UPDATE social_coda SET stato = 'fatto', esito = ?, fatto_il = datetime('now') WHERE id = ?", json.dumps(esito, ensure_ascii=False), r['id'])
            out.append(f"✓ {r['cartella']} · {r['rete']}: {esito}")
        except Exception as e:  # noqa: BLE001
            if si:
                sql("UPDATE social_coda SET stato = 'errore', esito = ? WHERE id = ?", str(e)[:500], r['id'])
            out.append(f"✗ {r['cartella']} · {r['rete']}: {e}")
    return out or ['Niente in coda per adesso.']


def main():
    a = sys.argv[1:]
    si = '--si' in a
    a = [x for x in a if x != '--si']
    if not a:
        print(__doc__)
        return 1
    cmd = a[0]
    if cmd == 'prova' and len(a) > 1:
        p = post_di(a[1])
        print(f"{p.get('titolo')} · {p.get('tipo')} · {p.get('data')} {p.get('ora')}")
        print('\n'.join(prova(p)))
        print('Instagram:', instagram(p, si=False))
        if p.get('tipo') != 'carosello':
            print('TikTok:', tiktok(p, si=False))
        return 0
    if cmd in ('instagram', 'tiktok') and len(a) > 1:
        p = post_di(a[1])
        print((instagram if cmd == 'instagram' else tiktok)(p, si=si))
        return 0
    if cmd == 'metti' and len(a) > 2:
        print(metti(a[1], a[2]))
        return 0
    if cmd == 'coda':
        print('\n'.join(coda(si=si)))
        return 0
    print(__doc__)
    return 1


if __name__ == '__main__':
    sys.exit(main())
