#!/usr/bin/env python3
"""IL GIRO DEGLI INCI CHE MANCANO (18/12/2026).

⚠️ PERCHÉ (il PO, 18/12/2026): «continuare il processo di decoding dell'inci e estrapolazione attivi sui prodotti in cui
ancora manca, e questo deve essere un lavoro continuo» e «dobbiamo arrivare al 100% o vicino lì dove possiamo».
Il 18/12 avevano l'INCI 593 prodotti su 1.891.

Cosa fa, ogni notte:
1. prende i prodotti senza INCI che non hanno già una proposta (tabella arricchimenti) e che non sono stati cercati negli
   ultimi 30 giorni (feeds-out/inci-tentativi.json), prima i più cliccati (src/data/clic.json), al massimo --quanti;
2. per ognuno apre le pagine dei negozi che lo vendono (dalle offerte, senza i link di tracciamento), solo i negozi che
   mostrano l'INCI nella pagina e non bloccano i programmi, una pagina ogni 2 secondi, col nome SkinmatchBot;
3. cerca l'elenco con inci.trova e lo legge con inci.leggi; lo tiene solo se ha almeno 5 ingredienti e se almeno metà
   dei nomi è già noto (il vocabolario degli INCI che abbiamo già);
4. scrive la proposta in arricchimenti (campo inci, fonte = la pagina, chi = giro-inci): dopo l'approvazione
   schede.py --arricchisci la usa e gli attivi si estraggono da soli.
   ⚠️ DAL 18/12/2026 GLI INCI SICURI SI APPROVANO DA SOLI (il PO: «vai automatico in approvazione l'inci [...] approva
   quelli sicuri ma fallo direttamente»): almeno 10 ingredienti, almeno il 90% già noto, da una pagina (sicuro(), qui
   sotto; la usa anche registro.py per le proposte di Mattia). Gli altri restano «proposto» e li approva il PO in admin.

Stylevana, Top Farmacia e Liki24 bloccano i programmi: non si aggirano. Quei prodotti si cercano negli altri negozi che li
vendono; il resto (siti dei marchi) è il secondo passo.

Uso: python3 scripts/catalogo/cerca_inci.py [--quanti 150] [--prova]
"""
import argparse
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

QUI = Path(__file__).resolve().parent
R = QUI.parents[1]
sys.path.insert(0, str(QUI))
sys.path.insert(0, str(QUI.parent / 'admin'))
import inci as I  # noqa: E402
from fonti import UA  # noqa: E402

TENTATIVI = R / 'feeds-out' / 'inci-tentativi.json'
PAUSA = 2.0
GIORNI_RIPROVA = 30
# i negozi che mostrano l'INCI nella pagina (campioni del 18/12): gli altri si saltano
CON_INCI = {'yesstyle.com', '50-ml.it', 'saninforma.it', 'clubfarma.it', 'crlab.com', 'ideabellezza.it', 'farmaself.it',
            'beautycos.it', 'astonfarma.it', 'cocunat.com', 'nahrin.it', 'laevia.it'}
# bloccano i programmi (403): non si aggirano
BLOCCATI = {'stylevana.com', 'topfarmacia.it', 'liki24.it'}
TRACCIAMENTO = re.compile(r'^(utm_|gclid|fbclid|nlr$|pvf$|setcountry$|setcurrency$|id_product_attribute$)')


def destinazione(link):
    """Dal link di affiliazione alla pagina del negozio, senza i parametri di tracciamento."""
    u = link or ''
    for _ in range(2):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        dentro = next((q[k][0] for k in ('u', 'url', 'r', 'ued', 'murl', 'p') if k in q and q[k][0].startswith('http')), None)
        if not dentro:
            break
        u = dentro
    p = urllib.parse.urlparse(u)
    resta = [(k, v) for k, v in urllib.parse.parse_qsl(p.query) if not TRACCIAMENTO.match(k)]
    return urllib.parse.urlunparse(p._replace(query=urllib.parse.urlencode(resta), fragment=''))


def dominio(u):
    return urllib.parse.urlparse(u).netloc.lower().removeprefix('www.')


def norma(nome):
    return re.sub(r'\s+', ' ', re.sub(r'\([^)]*\)|\d+(?:[.,]\d+)?\s*%|[*.]', ' ', nome.upper())).strip()


def vocabolario():
    """I nomi INCI che abbiamo già (src/data/schede.json, gli elenchi interi delle schede): servono a capire se un elenco
    trovato in una pagina è davvero un INCI e non una frase del negozio."""
    schede = json.loads((R / 'src' / 'data' / 'schede.json').read_text()).get('schede') or {}
    v = set()
    for s in (schede.values() if isinstance(schede, dict) else schede):
        for nome in (s.get('inci') or []) if isinstance(s, dict) and isinstance(s.get('inci'), list) else []:
            v.add(norma(str(nome)))
    v.discard('')
    return v


def testo_pagina(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'it-IT,it;q=0.9,en;q=0.6'})
    with urllib.request.urlopen(req, timeout=25) as r:
        grezzo = r.read(3_000_000).decode('utf-8', 'replace')
    grezzo = re.sub(r'(?is)<(script|style|noscript)\b[^>]*>.*?</\1>', ' ', grezzo)
    t = html.unescape(re.sub(r'<br\s*/?>|</(p|li|div|td|h\d)>', '\n', grezzo))
    t = re.sub(r'<[^>]+>', ' ', t)
    return re.sub(r'[ \t\r\f\v]+', ' ', t)


SICURO_MIN_VOCI, SICURO_MIN_NOTI = 10, 0.9
CHI_AUTOMATICO = 'automatico: INCI sicuro (almeno 10 ingredienti, almeno 90% noti, dalla pagina del prodotto), sì del PO 18/12/2026'


def sicuro(valore, fonte, voc=None):
    """Vero se l'INCI si può approvare da solo: almeno 10 ingredienti, almeno il 90% già noto, preso da una pagina."""
    if not str(fonte or '').startswith('http'):
        return False
    voci = I.leggi(valore) or []
    if len(voci) < SICURO_MIN_VOCI:
        return False
    voc = vocabolario() if voc is None else voc
    return sum(1 for x in voci if norma(x) in voc) / len(voci) >= SICURO_MIN_NOTI


def valuta(s, voc):
    voci = I.leggi(s)
    if len(voci) < 5:
        return None, 0.0
    noti = sum(1 for x in voci if norma(x) in voc)
    return voci, noti / len(voci)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--quanti', type=int, default=150)
    ap.add_argument('--prova', action='store_true', help='cerca e stampa, senza scrivere in D1 né nel registro')
    a = ap.parse_args()

    dati = json.loads((R / 'src' / 'data' / 'prodotti.json').read_text())
    prodotti = dati if isinstance(dati, list) else dati.get('prodotti', dati)
    voc = vocabolario()
    clic = (json.loads((R / 'src' / 'data' / 'clic.json').read_text()).get('clic') or {}) if (R / 'src' / 'data' / 'clic.json').exists() else {}
    tentativi = json.loads(TENTATIVI.read_text()) if TENTATIVI.exists() else {}
    from d1 import L, sql
    gia = {r['prodotto'] for r in sql("SELECT DISTINCT prodotto FROM arricchimenti WHERE campo = 'inci'")}
    limite = (date.today() - timedelta(days=GIORNI_RIPROVA)).isoformat()

    da_fare = []
    for p in prodotti:
        if (p.get('scheda') or {}).get('inci') or p['id'] in gia:
            continue
        if (tentativi.get(p['id']) or {}).get('quando', '') > limite:
            continue
        pagine = []
        for o in p.get('offerte') or []:
            u = destinazione(o.get('link'))
            if dominio(u) in CON_INCI and u not in pagine:
                pagine.append(u)
        if pagine:
            da_fare.append((clic.get(p['id'], 0), p, pagine))
    da_fare.sort(key=lambda x: -x[0])
    senza_pagina = sum(1 for p in prodotti if not (p.get('scheda') or {}).get('inci') and p['id'] not in gia) - len(da_fare)
    print(f"vocabolario {len(voc)} ingredienti; da cercare con una pagina utile: {len(da_fare)}; "
          f"senza una pagina utile (Stylevana, Top Farmacia, Liki24, Sabina…): {senza_pagina}")

    ultimo = {}
    trovati, niente, errori = [], 0, 0
    for _, p, pagine in da_fare[:a.quanti]:
        esito = {'quando': date.today().isoformat(), 'esito': 'niente'}
        for u in pagine:
            d = dominio(u)
            aspetta = PAUSA - (time.time() - ultimo.get(d, 0))
            if aspetta > 0:
                time.sleep(aspetta)
            ultimo[d] = time.time()
            try:
                t = testo_pagina(u)
            except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
                esito = {'quando': date.today().isoformat(), 'esito': f'errore {type(e).__name__}', 'url': u}
                errori += 1
                continue
            s = I.trova(t)
            voci, quota = valuta(s, voc) if s else (None, 0.0)
            if voci and quota >= 0.5:
                trovati.append({'prodotto': p['id'], 'marca': p.get('brand'), 'nome': p.get('name'), 'url': u,
                                'n': len(voci), 'noti': round(quota, 2), 'inci': ', '.join(voci)})
                esito = {'quando': date.today().isoformat(), 'esito': 'trovato', 'url': u}
                break
        if esito['esito'] == 'niente':
            niente += 1
        tentativi[p['id']] = esito

    print(f"cercati {min(len(da_fare), a.quanti)}: trovati {len(trovati)}, niente {niente}, errori di pagina {errori}")
    for x in trovati[:8]:
        print(f"  {x['marca']} · {x['nome'][:40]} · {x['n']} ingredienti, {int(x['noti'] * 100)}% noti · {dominio(x['url'])}")
    if a.prova:
        print('Prova: niente scritto.')
        return 0
    for x in trovati:
        x['auto'] = x['n'] >= SICURO_MIN_VOCI and x['noti'] >= SICURO_MIN_NOTI
    for i in range(0, len(trovati), 25):
        blocco = trovati[i:i + 25]
        sql(';\n'.join(
            "INSERT INTO arricchimenti (prodotto, campo, valore, fonte, stato, chi) VALUES "
            f"({L(x['prodotto'])}, 'inci', {L(x['inci'])}, {L(x['url'])}, "
            f"{L('approvato' if x['auto'] else 'proposto')}, {L('giro-inci · ' + CHI_AUTOMATICO if x['auto'] else 'giro-inci')})"
            for x in blocco))
    TENTATIVI.write_text(json.dumps(tentativi, ensure_ascii=False, indent=0, sort_keys=True) + '\n')
    auto = sum(1 for x in trovati if x['auto'])
    print(f"{len(trovati)} INCI scritti in arricchimenti: {auto} sicuri, approvati da soli; {len(trovati) - auto} da approvare in admin.")
    return 0


if __name__ == '__main__':
    sys.exit(main())
