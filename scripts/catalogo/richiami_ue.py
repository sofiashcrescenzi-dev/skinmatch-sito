#!/usr/bin/env python3
"""I RICHIAMI EUROPEI DEI COSMETICI CONTRO IL CATALOGO (26/12/2026, scelta 192 del PO). Gira il lunedì nel turno del
mattino, a zero token: lo chiama ingredienti_ue.py quando ha finito.

⚠️ PERCHE ESISTE. Il 26/12/2026, scrivendo l'articolo sul solare richiamato in Francia, il confronto fra Safety Gate e il
catalogo si è fatto a mano. Gli avvisi escono ogni settimana e il catalogo cambia ogni mattina.

Cosa fa:
1. legge gli avvisi «Cosmetics» di Safety Gate dalla copia pubblica di Opendatasoft (senza chiave, aggiornata ogni
   giorno): gli ultimi 400 giorni, perché un prodotto può entrare nel catalogo dopo il suo richiamo;
2. li confronta coi prodotti in vendita e con tutte le loro offerte:
   - STESSO CODICE A BARRE: il prodotto è quello dell'avviso; si guarda il lotto;
   - STESSA MARCA E NOME QUASI UGUALE: da guardare a mano;
   - stessa marca e basta: si conta nel file, non si segnala;
3. scrive feeds-out/richiami-ue.json e, se c'è qualcosa di nuovo rispetto alla settimana prima, una segnalazione in
   admin › Squadra. Non toglie niente da solo: un richiamo spesso riguarda un lotto, e la scelta è di Sofia e Federico.
Se la fonte non risponde non ferma niente e lo scrive nel registro.

Uso: python3 scripts/catalogo/richiami_ue.py [--senza-segnalazione] [--giorni 400]
"""
import json
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

R = Path(__file__).resolve().parents[2]
OUT = R / 'feeds-out' / 'richiami-ue.json'
URL = 'https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/healthref-europe-rapex-en/records'
CAMPI = 'alert_number,alert_date,alert_level,alert_type,product_brand,product_name,product_description,product_barcode,product_batch_number,alert_description,measures_country,rapex_url'
# parole che in un nome non distinguono niente
VUOTE = set('the and for with per con del della delle dei crema cream creme gel lotion lozione serum siero shampoo soap sapone oil olio '
            'face viso body corpo skin pelle hair capelli spf sun sole solare sunscreen protection protezione ml new nuovo unknown cosmetic '
            'cosmetics cosmetici paris professional beauty care uomo donna women men set kit'.split())


def piana(t):
    t = unicodedata.normalize('NFD', str(t or '').lower())
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in t if unicodedata.category(c) != 'Mn')).strip()


def parole(t, marca):
    return {w for w in piana(t).split() if len(w) > 2 and w not in VUOTE and w not in marca.split() and not w.isdigit()}


def codici(t):
    return {c.lstrip('0') for c in re.findall(r'\d{8,14}', re.sub(r'(?<=\d)[ .-](?=\d)', '', str(t or '')))}


def avvisi(giorni):
    dal = (date.today() - timedelta(days=giorni)).isoformat()
    out = []
    while True:  # cento per volta: l'esportazione in un colpo solo non risponde entro 90 secondi
        q = urllib.parse.urlencode({'select': CAMPI, 'where': f"product_category='Cosmetics' and alert_date>=date'{dal}'",
                                    'order_by': 'alert_date desc, alert_number desc', 'limit': 100, 'offset': len(out)})
        with urllib.request.urlopen(f'{URL}?{q}', timeout=40) as r:
            j = json.load(r)
        out += j['results']
        if not j['results'] or len(out) >= j['total_count']:
            return out


def catalogo():
    """I prodotti in vendita, coi codici a barre di tutte le loro offerte."""
    ean = {}
    for f in sorted((R / 'feeds-out').glob('schede-*.json')):
        d = json.loads(f.read_text())
        for s in d if isinstance(d, list) else []:
            if s.get('gtin') and s.get('id'):
                ean.setdefault(s['id'], set()).update(codici(s['gtin']))
                if s.get('link'):
                    ean.setdefault(s['link'], set()).update(codici(s['gtin']))
    out = []
    for p in json.loads((R / 'src/data/prodotti.json').read_text())['prodotti']:
        cod = set(ean.get(p['id'], ()))
        for o in p.get('offerte') or []:
            cod |= ean.get(o.get('link'), set())
        m = piana(p['brand'])
        out.append({'id': p['id'], 'nome': f"{p['brand']} {p['name']}", 'marca': m, 'parole': parole(f"{p['name']} {p.get('subtitle', '')}", m),
                    'nome_solo': parole(p['name'], m), 'ean': cod, 'negozi': [o['negozio'] for o in p.get('offerte') or []]})
    return out


def confronta(A, P):
    uguali, da_guardare, stessa_marca = {}, {}, {}
    for a in A:
        cod, mb = codici(a.get('product_barcode')), piana(a.get('product_brand'))
        testo = piana(f"{a.get('product_brand') or ''} {a.get('product_name') or ''}")
        for p in P:
            k = f"{a['alert_number']}·{p['id']}"
            riga = {'prodotto': p['nome'], 'id': p['id'], 'negozi': p['negozi'], 'avviso': a['alert_number'], 'data': a['alert_date'],
                    'nome_avviso': f"{a.get('product_brand') or ''} {a.get('product_name') or ''}".strip(), 'lotto': a.get('product_batch_number'),
                    'rischio': (a.get('alert_description') or '')[:240], 'link': a.get('rapex_url')}
            if cod & p['ean']:
                uguali[k] = riga
                continue
            if not p['marca'] or not (mb == p['marca'] or f" {p['marca']} " in f' {testo} '):
                continue
            stessa_marca[k] = p['nome']
            w = parole(a.get('product_name'), p['marca'])
            comuni = w & p['parole']
            if w and p['nome_solo'] and (len(comuni) >= 2 or comuni == w or comuni == p['nome_solo']):
                da_guardare[k] = riga
    return uguali, da_guardare, stessa_marca


def main():
    giorni = int(sys.argv[sys.argv.index('--giorni') + 1]) if '--giorni' in sys.argv else 400
    prima = json.loads(OUT.read_text()) if OUT.exists() else {}
    try:
        A = avvisi(giorni)
    except Exception as e:                                   # noqa: BLE001
        print(f'richiami UE: la fonte non risponde ({type(e).__name__}), tengo il controllo della settimana prima')
        return 0
    P = catalogo()
    u, g, m = confronta(A, P)
    OUT.write_text(json.dumps({'data': date.today().isoformat(), 'avvisi': len(A), 'prodotti': len(P), 'con_ean': sum(1 for p in P if p['ean']),
                               'stesso_codice': u, 'da_guardare': g, 'stessa_marca': len(m)}, ensure_ascii=False, indent=1))
    nu, ng = [k for k in u if k not in prima.get('stesso_codice', {})], [k for k in g if k not in prima.get('da_guardare', {})]
    print(f"richiami UE: {len(A)} avvisi in {giorni} giorni contro {len(P)} prodotti ({sum(1 for p in P if p['ean'])} col codice a barre); "
          f'stesso codice {len(u)} (nuovi {len(nu)}), da guardare {len(g)} (nuovi {len(ng)}), stessa marca {len(m)}')
    if (nu or ng) and '--senza-segnalazione' not in sys.argv:
        riga = lambda x, che: f"{che} {x['id']}: {x['prodotto']} ({', '.join(x['negozi'])}) · avviso {x['avviso']} del {x['data']}, «{x['nome_avviso']}», lotto {x['lotto'] or 'non scritto'} · {x['link']}"
        righe = [riga(u[k], 'STESSO CODICE') for k in nu] + [riga(g[k], 'DA GUARDARE') for k in ng]
        try:
            sys.path.insert(0, str(R / 'scripts' / 'admin'))
            from d1 import sql, L
            sql("INSERT INTO segnalazioni (agente, gravita, titolo, dettaglio, proposta) VALUES ('richiami-ue', "
                f"{L('alta' if nu else 'media')}, {L(f'Richiami europei: {len(nu)} prodotti con lo stesso codice a barre e {len(ng)} da guardare')}, "
                f"{L(chr(10).join(righe)[:3500])}, "
                f"{L('Per ognuno: aprire l avviso, confrontare nome, foto e lotto. Se è lo stesso prodotto, togliere l offerta o il prodotto (esclusi.json) finché il lotto è in vendita.')})")
        except Exception as e:                               # noqa: BLE001
            print('segnalazione non scritta:', e)
    return 0


if __name__ == '__main__':
    sys.exit(main())
