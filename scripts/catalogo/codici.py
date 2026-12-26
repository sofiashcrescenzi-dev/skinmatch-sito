#!/usr/bin/env python3
"""I CODICI SCONTO DEI NEGOZI DI SKINMATCH, letti ogni giorno dalle reti (26/12/2026, Federico: «abbiamo tutte le promo attive
aggiornate su tutti i siti?»).

Legge Adtraction (canale di Skinmatch), Awin e TradeTracker (sito 519005) con le chiavi di ~/.skinmatch-segreti.env, e confronta i
codici con l'ultima versione di admin › Negozi (D1, tabella documenti, tipo «negozi»).

LE REGOLE:
- i codici messi a mano dall'admin non si toccano. Unica eccezione: se la rete dà lo stesso codice con una scadenza più lontana,
  la scadenza si aggiorna;
- quelli delle rete hanno `da: "rete"`: al massimo tre per negozio, prima quelli senza spesa minima, poi lo sconto più alto. Quando
  scadono o spariscono dalla rete si tolgono;
- entra solo un codice di cui si capisce tutto: quanto sconta e, se c'è, la spesa minima. La frase la scrive questo script in
  italiano, mai il testo del negozio. Il resto finisce in «DA GUARDARE» e non va sul sito;
- niente codici per una sola categoria, una sola marca, i soli iscritti, l'app o gli studenti: chi legge la scheda di un prodotto deve
  poterlo usare lì;
- solo codici della stessa rete con cui mandiamo le persone a quel negozio: con un codice di un'altra rete la vendita può non esserci
  riconosciuta. Due codici con lo stesso sconto contano per uno.

USO:  python3 scripts/catalogo/codici.py            mostra che cosa cambierebbe
      python3 scripts/catalogo/codici.py --scrivi   salva la versione nuova in admin › Negozi (va sul sito con la pubblicazione dopo)
"""
import datetime as dt
import json
import re
import sys
import time
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'admin'))
import tradetracker  # noqa: E402
from d1 import L, sql  # noqa: E402

SITO_TT = '519005'
MASSIMO = 3
OGGI = dt.datetime.now(ZoneInfo('Europe/Rome')).date().isoformat()
# il programma della rete → il negozio in admin › Negozi: il numero quando la rete lo dà, se no il nome
AWIN = {'31533': 'stylevana', '113792': 'clubfarma', '22230': 'kiehls', '25699': 'yesstyle', '62723': 'cinquantaml', '19342': 'topfarmacia'}
TT = {'23875': 'saninforma', '22210': 'ideabellezza', '33938': 'sabina', '38588': 'crlab', '38172': 'laevia', '40327': 'fragrance', '113792': 'clubfarma'}
NOMI = {'liki24': 'liki24', 'farmaself': 'farmaself', 'beautycos': 'beautycos', 'astonfarma': 'astonfarma', 'nahrin': 'nahrin', 'cocunat': 'cocunat', 'clubfarma': 'clubfarma',
        'saninforma': 'saninforma', 'ideabellezza': 'ideabellezza', 'sabina': 'sabina', 'laevia': 'laevia', 'fragrance': 'fragrance'}
# un codice per una parte del catalogo soltanto, o per chi non è chi legge
STRETTO = re.compile(r'\b(when purchasing|if you buy|acquistando|comprando|member|membr|soci\b|iscritt|app\b|student|studenti|compleanno|birthday|newsletter|selezionat|selected|solo su|only on|valid on|valido su|valido per i prodotti|linea|categori|categor|collection|collezione|brand[s]?|marc[ah]e?|abbonament|subscri|bundle|kit|parrucch|gravidanza|primavera|black friday|cyber)\w*', re.I)


def _json(url, corpo=None, intestazioni=None):
    r = urllib.request.Request(url, data=json.dumps(corpo).encode() if corpo is not None else None,
                               headers={'content-type': 'application/json', 'accept': 'application/json', **(intestazioni or {})})
    with urllib.request.urlopen(r, timeout=60) as x:
        return json.loads(x.read())


def _giorno(v):
    m = re.match(r'(\d{4}-\d\d-\d\d)', str(v or ''))
    return m.group(1) if m else ''


def _negozio(nome):
    n = re.sub(r'[^a-z0-9]', '', (nome or '').lower())
    return next((v for k, v in NOMI.items() if k in n), None)


def adtraction(s):
    k = s.get('ADTRACTION_TOKEN')
    out = []
    for c in _json(f'https://api.adtraction.com/v2/partner/channels/?token={k}'):
        if 'skinmatch' not in str(c.get('channelName') or '').lower():
            continue
        time.sleep(1)
        for x in _json(f'https://api.adtraction.com/v2/partner/offers/?token={k}', {'market': 'IT', 'channelId': c['channelId']}) or []:
            if isinstance(x, dict):
                out.append(dict(rete='Adtraction', negozio=_negozio(x.get('programName')), programma=x.get('programName'), codice=x.get('offerCoupon'),
                                testo=x.get('offerDescription'), condizioni=x.get('offerTerms'), da=_giorno(x.get('validFrom')), a=_giorno(x.get('validTo'))))
    return out


def awin(s):
    h = {'authorization': 'Bearer ' + (s.get('AWIN_API_TOKEN') or s.get('AWIN_API') or '')}
    out, pagina = [], 1
    while True:
        d = _json(f"https://api.awin.com/publisher/{s['AWIN_PUBLISHER_ID']}/promotions",
                  {'filters': {'membership': 'joined', 'regionCodes': ['IT'], 'status': 'active'}, 'pagination': {'page': pagina, 'pageSize': 200}}, h)
        for x in d.get('data') or []:
            a, v = x.get('advertiser') or {}, x.get('voucher') or {}
            out.append(dict(rete='Awin', negozio=AWIN.get(str(a.get('id'))) or _negozio(a.get('name')), programma=a.get('name'), codice=v.get('code'),
                            testo=f"{x.get('title') or ''}. {x.get('description') or ''}", condizioni=x.get('terms'), da=_giorno(x.get('startDate')), a=_giorno(x.get('endDate'))))
        if pagina * 200 >= ((d.get('pagination') or {}).get('total') or 0):
            return out
        pagina += 1
        time.sleep(4)


def tt(_s):
    out = []
    for x in tradetracker.sessione().lista('getMaterialIncentiveVoucherItems', [('affiliateSiteID', SITO_TT), ('materialOutputType', 'html'), ('options', {})]):
        c = x.get('campaign') or {}
        q, f = x.get('discountVariable'), x.get('discountFixed')
        sconto = f'{float(q):g}%' if q and float(q) else (f'{float(f):g} €' if f and float(f) else '')
        out.append(dict(rete='TradeTracker', negozio=TT.get(str(c.get('ID') or c.get('id'))) or _negozio(c.get('name')), programma=c.get('name'), codice=x.get('voucherCode'),
                        testo=f"{sconto} {x.get('name') or ''}. {x.get('description') or ''}", condizioni=x.get('conditions'), da=_giorno(x.get('validFromDate')), a=_giorno(x.get('validToDate'))))
    return out


def _numero(t):
    n = float(t.replace('.', '').replace(',', '.')) if re.search(r',\d', t) else float(t.replace(',', ''))
    return f'{n:g}'.replace('.', ',') if n == int(n) else f'{n:.2f}'.replace('.', ',')


def capisci(x):
    """Da un testo della rete a (sconto, minimo, frase), oppure il motivo per cui non entra."""
    testo = re.sub(r'<[^>]+>', ' ', f"{x['testo'] or ''} {x['condizioni'] or ''}")
    testo = re.sub(r'\s+', ' ', testo).strip()
    if STRETTO.search(testo):
        return None, 'vale solo per una parte: ' + STRETTO.search(testo).group(0)
    quanti = set(re.findall(r'(\d{1,2}(?:[.,]\d+)?)\s?%', testo))
    if len(quanti) != 1:
        euro = set(re.findall(r'(\d{1,3})\s?(?:€|euro|eur)\s+(?:di sconto|off|discount)', testo, re.I)) if not quanti else set()
        if len(euro) != 1:
            return None, 'sconto non chiaro'
        sconto, che = float(next(iter(euro))) / 5, f'{next(iter(euro))} € di sconto'
    else:
        q = next(iter(quanti))
        sconto, che = float(q.replace(',', '.')), f'{_numero(q)}% di sconto'
    if sconto > 40:
        return None, 'sconto troppo alto per essere vero su tutto'
    m = re.search(r'(?:minim\w*|almeno|min\.?|da|over|above|sopra i|superior\w* a|oltre|from|spend\w*)\D{0,24}?(?:€\s?(\d{1,3}(?:[.,]\d{1,2})?)|(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:€|euro|eur))', testo, re.I)
    minimo = _numero(m.group(1) or m.group(2)) if m else None
    if not minimo and re.search(r'€|euro|\beur\b', testo, re.I) and 'euro' not in che and '€' not in che:
        return None, 'c’è una cifra in euro che non capisco'
    nuovi = bool(re.search(r'nuov\w+ client|new customer|primo (?:ordine|acquisto)|first (?:order|purchase)', testo, re.I))
    frase = che + (' per i nuovi clienti' if nuovi else '') + (f', da {minimo} € di spesa' if minimo and nuovi else f' da {minimo} € di spesa' if minimo else '')
    return dict(sconto=sconto, minimo=float(minimo.replace(',', '.')) if minimo else 0, frase=frase), ''


def main():
    s = tradetracker._leggi_segreti()
    letti, guasti = [], []
    for nome, f in (('Adtraction', adtraction), ('Awin', awin), ('TradeTracker', tt)):
        try:
            r = f(s)
            letti += r
            print(f'· {nome}: {len(r)} promozioni')
        except Exception as e:  # noqa: BLE001
            guasti.append(nome)
            print(f'⚠️ {nome} non risponde ({type(e).__name__}): i suoi codici restano come sono')
    doc = json.loads(sql("SELECT dati FROM documenti WHERE tipo = 'negozi' ORDER BY id DESC LIMIT 1")[0]['dati'])
    cambi, guarda = [], []
    for n in doc['negozi']:
        dalla_rete = {}
        for x in letti:
            c = (x['codice'] or '').strip()
            if x['negozio'] != n['id'] or x['rete'] != n['rete'] or not c or (x['da'] and x['da'] > OGGI) or (x['a'] and x['a'] < OGGI):
                continue
            info, perche = capisci(x)
            dalla_rete[c.upper()] = dict(codice=c, scade=x['a'], info=info, perche=perche, testo=re.sub(r'\s+', ' ', x['testo'] or '')[:150])
        prima = n.get('codici') or []
        a_mano = [dict(c) for c in prima if c.get('da') != 'rete']
        for c in a_mano:
            r = dalla_rete.pop((c.get('codice') or '').upper(), None)
            if r and r['scade'] and c.get('scade') and r['scade'] > c['scade']:
                cambi.append(f"{n['nome']}: {c['codice']} scade il {r['scade']} (era il {c['scade']})")
                c['scade'] = r['scade']
        if n['rete'] in guasti:
            continue
        uguali = {c.get('descrizione') for c in a_mano if not c.get('scade') or c['scade'] >= OGGI}
        buoni = []
        for x in sorted((x for x in dalla_rete.values() if x['info']), key=lambda x: (x['info']['minimo'] > 0, -x['info']['sconto'], x['info']['minimo'], x['codice'])):
            if x['info']['frase'] not in uguali and len(buoni) < MASSIMO:
                uguali.add(x['info']['frase'])
                buoni.append(x)
        guarda += [f"{n['nome']}: {r['codice']} · {r['perche']} · {r['testo']}" for r in dalla_rete.values() if not r['info']]
        nuovi = [dict(codice=r['codice'], descrizione=r['info']['frase'], scade=r['scade'], da='rete') for r in buoni]
        vecchi = {c['codice'].upper(): c for c in prima if c.get('da') == 'rete'}
        for c in nuovi:
            if c != vecchi.pop(c['codice'].upper(), None):
                cambi.append(f"{n['nome']}: {c['codice']}, {c['descrizione']}, fino al {c['scade'] or 'senza data'}")
        cambi += [f"{n['nome']}: esce {c['codice']}" for c in vecchi.values()]
        n['codici'] = a_mano + nuovi
    print(f'\nCAMBIA ({len(cambi)})', *(cambi or ['niente']), sep='\n  ')
    print(f'\nDA GUARDARE ({len(guarda)})', *(guarda or ['niente']), sep='\n  ')
    vivi = {n['nome']: [c['codice'] for c in n['codici'] if not c.get('scade') or c['scade'] >= OGGI] for n in doc['negozi'] if n.get('attivo')}
    print('\nCODICI VIVI DOPO', *(f'{k}: {", ".join(v)}' for k, v in vivi.items() if v), sep='\n  ')
    if '--scrivi' in sys.argv and cambi:
        sql(f"INSERT INTO documenti (tipo, dati, chi) VALUES ('negozi', {L(doc)}, 'codici dalle reti')")
        print('\nSalvato in admin › Negozi: va sul sito con la prossima pubblicazione.')


if __name__ == '__main__':
    main()
