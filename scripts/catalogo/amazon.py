#!/usr/bin/env python3
"""AMAZON FRA I NEGOZI DI SKINMATCH (1/1/2027, il PO: «Integra amazon e i prodotti nuovi»).

Tre lavori, nell'ordine:
1. RINFRESCO: i prodotti già trovati si rileggono (getItems, dieci per chiamata) se il prezzo ha più di 8 ore;
2. SCOPERTA: i prodotti del catalogo mai cercati, o non trovati da 30 giorni, si cercano per codice a barre (searchItems,
   uno per chiamata), prima i più cliccati. Vale solo se fra i codici dell'articolo c'è proprio il nostro;
3. il registro id → ASIN in src/data/amazon.json, che la costruzione delle pagine legge per scrivere il link.

⚠️ LE REGOLE DEL PROGRAMMA. Prezzo, venditore e foto si tengono al massimo 24 ore: stanno SOLO nella tabella amazon_prezzi
di D1, che si sovrascrive, e la pagina li chiede a /api/amazon. Mai in un file del repository, che è pubblico e ricorda
tutto. L'ASIN si può tenere. Niente testi di Amazon, niente storico, niente avvisi di prezzo, la foto mai copiata.
⚠️ IL PRODOTTO PRECISO (il PO, 27/12): codice a barre identico, niente confezioni doppie, e un prezzo che sta in piedi
accanto al nostro. ⚠️ CHI VENDE: Amazon, oppure il negozio ufficiale della marca (il nome della marca nel venditore). Un
venditore qualunque su una crema è un rischio di falso: si tiene solo nei prodotti scelti uno per uno (amazon-scelti.json).
⚠️ L'API resta aperta con almeno 10 vendite in 30 giorni: se si chiude, il giro si ferma, i prezzi scadono da soli e il sito
torna ai soli negozi. Le chiavi stanno in ~/.amazon-creators.env e non si stampano mai.

Uso: python3 scripts/catalogo/amazon.py [--chiamate 900] [--solo-rinfresco] [--stato] [--feed cartella]
"""
import argparse, fcntl, glob, http.client, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path

R = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(R / 'scripts' / 'admin'))
from d1 import sql, L  # noqa: E402

CODICE = 'skinmatchit-21'
REGISTRO = R / 'src' / 'data' / 'amazon.json'
SCELTI = Path(__file__).parent / 'amazon-scelti.json'
OFFERTE = ['offersV2.listings.price', 'offersV2.listings.availability', 'offersV2.listings.merchantInfo', 'offersV2.listings.condition']
COLONNE = ['id', 'asin', 'prezzo', 'usato', 'venditore', 'foto', 'preso']
TABELLA = ('CREATE TABLE IF NOT EXISTS amazon_prezzi (id TEXT PRIMARY KEY, asin TEXT NOT NULL, prezzo REAL, usato REAL, venditore TEXT, '
           'foto TEXT, preso INTEGER NOT NULL)')
GIORNO, RILEGGI, RIPROVA = 86400, 8 * 3600, 30 * 86400
DOPPIA = re.compile(r'\b(?:[2-6]\s*x\s*\d+\s*(?:ml|g)|[2-9]\s*(?:confezioni|pack|flaconi|tubi)|(?:set|pack|confezione) (?:di|of) \d|duo|bundle|kit|cofanetto|campion[ei]|minitaglia|travel size)\b', re.I)
_t = {}


class Chiusa(Exception):
    pass


def chiavi():
    e = {}
    for r in (Path.home() / '.amazon-creators.env').read_text().splitlines():
        if '=' in r and not r.lstrip().startswith('#'):
            k, v = r.split('=', 1)
            e[k.replace('export ', '').strip()] = v.strip().strip('"\'')
    return e


def token():
    if _t.get('v') and time.time() < _t['fine']:
        return _t['v']
    e = chiavi()
    ver = (e.get('AMAZON_CREDENTIAL_VERSION') or '3.2').lstrip('v')
    host = {'3.1': 'api.amazon.com', '3.2': 'api.amazon.co.uk', '3.3': 'api.amazon.co.jp'}.get(ver, 'api.amazon.co.uk')
    corpo = urllib.parse.urlencode({'grant_type': 'client_credentials', 'client_id': e['AMAZON_CLIENT_ID'],
                                    'client_secret': e['AMAZON_CLIENT_SECRET'], 'scope': 'creatorsapi::default'}).encode()
    j = json.load(urllib.request.urlopen(urllib.request.Request(f'https://{host}/auth/o2/token', corpo, {'Content-Type': 'application/x-www-form-urlencoded'}), timeout=30))
    _t.update(v=j['access_token'], fine=time.time() + int(j.get('expires_in', 3600)) - 120, ver=ver)
    return _t['v']


class Api:
    """Una chiamata al secondo. 429 = si aspetta; 401 e 403 = l'API è chiusa e il giro finisce."""

    def __init__(self, tetto):
        self.tetto, self.fatte, self.ultima, self.c = tetto, 0, 0.0, None

    def chiama(self, op, corpo):
        for giro in range(4):
            time.sleep(max(0, 1.05 - (time.time() - self.ultima)))
            self.ultima = time.time()
            self.fatte += 1
            testa = {'Content-Type': 'application/json', 'x-marketplace': 'www.amazon.it', 'Authorization': f"Bearer {token()}, Version {_t['ver']}"}
            try:  # una connessione sola per tutto il giro: riaprirla ogni volta costava più della risposta
                self.c = self.c or http.client.HTTPSConnection('creatorsapi.amazon', timeout=30)
                self.c.request('POST', f'/catalog/v1/{op}', json.dumps({'marketplace': 'www.amazon.it', 'partnerTag': CODICE, **corpo}).encode(), testa)
                r = self.c.getresponse()
                testo = r.read()
            except (http.client.HTTPException, OSError):
                self.c = None
            else:
                if r.status == 200:
                    return json.loads(testo)
                if r.status in (401, 403):
                    raise Chiusa(str(r.status))
                if r.status != 429 and r.status < 500:
                    return {}
            time.sleep(5 * (giro + 1))
        raise Chiusa('troppe richieste')


def d1(comando):
    """La base dati con tre tentativi: «fetch failed» è la rete che manca un attimo, non un errore del comando."""
    for giro in range(4):
        try:
            return sql(comando)
        except RuntimeError as x:
            if giro == 3 or not re.search(r'fetch failed|timed? ?out|ECONN|ENOTFOUND|EAI_AGAIN|socket', str(x), re.I):
                raise
            time.sleep(10 * (giro + 1))


def nudo(ean):
    e = re.sub(r'\D', '', str(ean or '')).lstrip('0')
    return e if 8 <= len(e) <= 14 else None


def piano(t):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', (t or '').lower()).encode('ascii', 'ignore').decode())


def fidato(venditore, marca):
    """Amazon, oppure il negozio ufficiale della marca. «Amazon UK» e «Amazon US» spediscono dall'estero: no."""
    return venditore == 'Amazon' or (len(piano(marca)) > 2 and piano(marca) in piano(venditore))


def offerta(item, marca, scelto=False):
    """(prezzo nuovo più basso, usato più basso, venditore) fra i venditori ammessi."""
    nuovi, usati = [], []
    for l in (item.get('offersV2') or {}).get('listings') or []:
        p, chi = ((l.get('price') or {}).get('money') or {}).get('amount'), (l.get('merchantInfo') or {}).get('name') or ''
        if not p or (l.get('availability') or {}).get('type') in ('OUT_OF_STOCK', 'UNAVAILABLE') or not (scelto or fidato(chi, marca)):
            continue
        (nuovi if (l.get('condition') or {}).get('value', 'New') == 'New' else usati).append((float(p), chi))
    n = min(nuovi) if nuovi else (None, None)
    return n[0], (min(usati)[0] if usati and nuovi else None), n[1]


def codici_a_barre(feed):
    """id del prodotto → codice a barre, dalle schede del giro di oggi."""
    g = {}
    for f in glob.glob(str(feed / 'schede-*.json')):
        if 'rapporto' not in f:
            for s in json.loads(Path(f).read_text()):
                if nudo(s.get('gtin')):
                    g[s['id']] = nudo(s['gtin'])
    return g


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--chiamate', type=int, default=900)
    a.add_argument('--solo-rinfresco', action='store_true')
    a.add_argument('--stato', action='store_true')
    a.add_argument('--feed', default=str(R / 'feeds-out'))
    o = a.parse_args()
    ora, feed = int(time.time()), Path(o.feed)
    if o.stato:
        print(d1(f'SELECT count(*) trovati, count(prezzo) con_prezzo, sum(prezzo IS NOT NULL AND preso > {ora - GIORNO}) freschi FROM amazon_prezzi'))
        return 0
    # un giro alla volta: l'API conta insieme le chiamate di tutti i nostri siti
    blocco = open(Path.home() / '.cache' / 'amazon-prezzi.lock', 'w')
    for _ in range(40):
        try:
            fcntl.flock(blocco, fcntl.LOCK_EX | fcntl.LOCK_NB)
            break
        except OSError:
            time.sleep(15)
    else:
        print("amazon: un altro giro usa l'API da dieci minuti, salto")
        return 0
    d1(TABELLA)
    d1(f'UPDATE amazon_prezzi SET prezzo = NULL, usato = NULL, venditore = NULL, foto = NULL WHERE preso < {ora - GIORNO}')
    prodotti = {p['id']: p for p in json.loads((R / 'src/data/prodotti.json').read_text())['prodotti']}
    reg = json.loads(REGISTRO.read_text()) if REGISTRO.exists() else {'asin': {}}
    asin = {i: x for i, x in reg['asin'].items()}
    scelti = {f"az-{x['asin'].lower()}": x['asin'] for x in json.loads(SCELTI.read_text())['prodotti']} if SCELTI.exists() else {}
    for i, x in scelti.items():  # scelti dal PO: l'ASIN è già deciso
        if i in prodotti:
            asin[i] = x
    tent_f = feed / 'amazon-tentativi.json'
    tentativi = json.loads(tent_f.read_text()) if tent_f.exists() else {}
    preso = {r['id']: r['preso'] for r in d1('SELECT id, preso FROM amazon_prezzi')}
    api, righe, esito = Api(o.chiamate), [], 'ok'
    esterni = {}  # i venditori che non sono né Amazon né la marca: si contano, non si mostrano
    conti = {'riletti': 0, 'cercati': 0, 'trovati': 0, 'con prezzo': 0, 'scartati': 0}

    def registra():
        tent_f.write_text(json.dumps(tentativi))
        REGISTRO.write_text(json.dumps({'_nota': 'id del prodotto → ASIN su Amazon (scripts/catalogo/amazon.py). Solo il codice: prezzo, venditore e foto stanno in D1 per al massimo 24 ore.',
                                        'asin': dict(sorted(asin.items()))}, ensure_ascii=False, indent=0) + '\n')

    def salva(forza=False):
        if forza or len(righe) >= 120:
            registra()
        if righe and (forza or len(righe) >= 120):
            d1(f"INSERT INTO amazon_prezzi ({', '.join(COLONNE)}) VALUES " + ', '.join('(' + ', '.join(L(v) for v in r) + ')' for r in righe)
                + ' ON CONFLICT (id) DO UPDATE SET ' + ', '.join(f'{c} = excluded.{c}' for c in COLONNE[1:]))
            righe.clear()

    def riga(i, x, item):
        for l in ((item or {}).get('offersV2') or {}).get('listings') or []:
            chi = (l.get('merchantInfo') or {}).get('name') or ''
            if chi and not fidato(chi, prodotti[i]['brand']):
                esterni[chi] = esterni.get(chi, 0) + 1
        p, u, chi = offerta(item, prodotti[i]['brand'], i in scelti) if item else (None, None, None)
        # la foto serve solo dove non ce n'è un'altra: i prodotti che vende soltanto Amazon
        foto = ((((item or {}).get('images') or {}).get('primary') or {}).get('large') or {}).get('url') if prodotti[i].get('soloAmazon') else None
        righe.append((i, x, p, u, chi, foto, int(time.time())))
        conti['con prezzo'] += bool(p)

    try:
        da_rileggere = {}
        for i, x in asin.items():
            if i in prodotti and preso.get(i, 0) < ora - RILEGGI:
                da_rileggere.setdefault(x, []).append(i)
        lista = list(da_rileggere)
        for n in range(0, len(lista), 10):
            if api.fatte >= o.chiamate:
                break
            j = api.chiama('getItems', {'itemIds': lista[n:n + 10], 'itemIdType': 'ASIN', 'resources': [*OFFERTE, 'images.primary.large']})
            visti = {x['asin']: x for x in (j.get('itemsResult') or {}).get('items') or []}
            for x in lista[n:n + 10]:
                for i in da_rileggere[x]:
                    riga(i, x, visti.get(x))
                    conti['riletti'] += 1
            salva()
        if not o.solo_rinfresco:
            ean = codici_a_barre(feed)
            clic = json.loads((R / 'src/data/clic.json').read_text()) if (R / 'src/data/clic.json').exists() else {}
            clic = clic.get('clic', clic)
            fila = sorted((i for i in prodotti if i in ean and i not in asin and tentativi.get(i, 0) < ora - RIPROVA),
                          key=lambda i: (-(clic.get(i) if isinstance(clic.get(i), (int, float)) else 0), i))
            print(f'amazon: {len(asin)} già trovati, {len(fila)} da cercare', flush=True)
            for i in fila:
                if api.fatte >= o.chiamate:
                    break
                e, p = ean[i], prodotti[i]
                j = api.chiama('searchItems', {'keywords': e.zfill(13), 'itemCount': 3, 'resources': [*OFFERTE, 'itemInfo.externalIds', 'itemInfo.title']})
                tentativi[i] = int(time.time())
                conti['cercati'] += 1
                for x in (j.get('searchResult') or {}).get('items') or []:
                    info = x.get('itemInfo') or {}
                    if e not in {nudo(y) for g in (info.get('externalIds') or {}).values() if isinstance(g, dict) for y in g.get('displayValues') or []}:
                        continue
                    titolo, pr = (info.get('title') or {}).get('displayValue') or '', offerta(x, p['brand'])[0]
                    if (DOPPIA.search(titolo) and not DOPPIA.search(f"{p['name']} {p.get('description') or ''}")) or (pr and not .35 <= pr / p['price'] <= 2.5):
                        conti['scartati'] += 1
                        print(f"  scartato {i} {p['brand']} {p['name']} ({p['price']} €): «{titolo[:90]}» {pr} €", flush=True)
                        continue
                    asin[i] = x['asin']
                    riga(i, x['asin'], x)
                    conti['trovati'] += 1
                    break
                salva()
    except Chiusa as x:
        esito = f'ferma ({x})'
    finally:
        salva(True)
    if esterni:
        print('  venditori lasciati fuori:', ', '.join(f'{k} {v}' for k, v in sorted(esterni.items(), key=lambda x: -x[1])[:25]))
    print(f'amazon: {esito}, chiamate {api.fatte}, ' + ', '.join(f'{k} {v}' for k, v in conti.items()))
    return 0 if esito == 'ok' else 1


if __name__ == '__main__':
    sys.exit(main())
