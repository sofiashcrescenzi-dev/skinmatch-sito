#!/usr/bin/env python3
"""LE VENDITE DI SKINMATCH: dalle reti di affiliazione al database dell'admin (scheda Traffico).

Gira ogni mattina con il controllo di Jarvis. Adtraction (canale «SKINMATCH - Content IT») e, dal 6/11/2026, Awin
(il conto publisher «SKINMATCH»: Stylevana, Clubfarma); CJ quando Skinmatch ha i suoi accessi. Le chiavi stanno in
~/.skinmatch-segreti.env e non si stampano mai; il token di Awin e uno solo per i due conti, Agoranomos e
Skinmatch, e sta in ~/.agoranomos-segreti.env (AWIN_API_TOKEN).
"""
import datetime as dt
import json
import os
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from d1 import L, sql  # noqa: E402

ADT_STATO = {1: 'approvata', 3: 'approvata', 2: 'in attesa', 0: 'in attesa', 4: 'rifiutata', 5: 'rifiutata'}


def segreti():
    s = {}
    f = Path.home() / '.skinmatch-segreti.env'
    for riga in f.read_text().splitlines() if f.exists() else []:
        if '=' in riga and not riga.lstrip().startswith('#'):
            k, v = riga.split('=', 1)
            s[k.strip().removeprefix('export ').strip()] = v.strip().strip('"').strip("'")
    # il token di Awin vede tutti e due i conti: vale quello del file di Agoranomos, che si rigenera una volta sola
    # (quello vecchio in ~/.skinmatch-segreti.env e scaduto il 3/11/2026)
    g = Path.home() / '.agoranomos-segreti.env'
    for riga in g.read_text().splitlines() if g.exists() else []:
        k, _, v = riga.partition('=')
        if k.strip().removeprefix('export ').strip() == 'AWIN_API_TOKEN':
            s['AWIN_API_TOKEN'] = v.strip().strip('"').strip("'")
    return s


def adtraction(token, giorni=90):
    corpo = json.dumps({'fromDate': (dt.date.today() - dt.timedelta(days=giorni)).isoformat() + 'T00:00:00',
                        'toDate': dt.date.today().isoformat() + 'T23:59:59', 'transactionStatus': 0}).encode()
    req = urllib.request.Request(f'https://api.adtraction.com/v2/partner/transactions/?token={token}', data=corpo,
                                 headers={'Content-Type': 'application/json', 'Accept': 'application/json'})
    dati = json.loads(urllib.request.urlopen(req, timeout=60).read().decode())
    if not isinstance(dati, list):
        return []
    out = []
    for t in dati:
        c = t.get('click') or {}
        out.append(dict(id=f"adtraction-{t.get('uniqueId')}", rete='Adtraction', negozio=c.get('programName') or t.get('transactionName'),
                        data=(t.get('transactionDate') or '')[:10], importo=t.get('orderValue'), commissione=t.get('commission'),
                        stato=ADT_STATO.get(t.get('transactionStatus'), 'in attesa'), subid=c.get('epi')))
    return out


AWIN_STATO = {'approved': 'approvata', 'pending': 'in attesa', 'declined': 'rifiutata', 'deleted': 'rifiutata'}


def _awin(percorso, token):
    import time
    time.sleep(3.2)  # Awin: 20 chiamate al minuto
    req = urllib.request.Request(f'https://api.awin.com{percorso}', headers={'Authorization': f'Bearer {token}'})
    return json.loads(urllib.request.urlopen(req, timeout=60).read().decode())


def awin(token, giorni=90):
    """Le vendite del conto publisher «SKINMATCH» (Agoranomos legge solo il suo: vedi vendite_reti.py)."""
    conti = [str(a['accountId']) for a in _awin('/accounts?type=publisher', token).get('accounts', [])
             if 'skinmatch' in (a.get('accountName') or '').lower()]
    out = []
    for pub in conti:
        nomi = {str(p.get('id')): p.get('name') or '' for p in _awin(f'/publishers/{pub}/programmes?relationship=joined', token) or []}
        fine, restano, fmt = dt.datetime.utcnow(), giorni, '%Y-%m-%dT%H:%M:%S'
        while restano > 0:
            pezzo = min(restano, 31)
            inizio = fine - dt.timedelta(days=pezzo)
            for t in _awin(f'/publishers/{pub}/transactions/?startDate={inizio.strftime(fmt)}&endDate={fine.strftime(fmt)}'
                           f'&timezone=Europe/Berlin&dateType=transaction', token) or []:
                sa, ca = t.get('saleAmount') or {}, t.get('commissionAmount') or {}
                out.append(dict(id=f"awin-{t.get('id')}", rete='Awin', negozio=nomi.get(str(t.get('advertiserId'))) or str(t.get('advertiserId') or ''),
                                data=(t.get('transactionDate') or '')[:10], importo=sa.get('amount'), commissione=ca.get('amount'),
                                stato=AWIN_STATO.get((t.get('commissionStatus') or '').lower(), 'in attesa'),
                                subid=(t.get('clickRefs') or {}).get('clickRef')))
            fine, restano = inizio, restano - pezzo
    return out


# ⚠️ I CLIC DELLE RETI (4/12/2026, il PO: «sì, adesso», coi suoi strumenti). Le vendite c'erano, i clic no: senza, non si
# sa se un negozio non vende perché nessuno clicca o perché chi clicca non compra. Ogni mattina gli ultimi 7 giorni,
# per giorno, rete e negozio, nella tabella clic_reti di skinmatch-dati. Awin (conto SKINMATCH: report per negozio),
# TradeTracker (sito 519005: getReportCampaign), Adtraction (canale di Skinmatch: un clic per riga da /v2/partner/clicks/).
GIORNI_CLIC = 7


def clic_reti(s):
    oggi = dt.date.today()
    giorni = [(oggi - dt.timedelta(days=k)).isoformat() for k in range(1, GIORNI_CLIC + 1)]
    righe = {}

    def somma(g, rete, negozio, clic, vendite=None, comm=None):
        k = (g, rete, negozio or '')
        x = righe.setdefault(k, [0, 0, 0.0])
        x[0] += int(clic or 0); x[1] += int(vendite or 0); x[2] += float(comm or 0)

    if s.get('AWIN_API_TOKEN'):
        try:
            conti = [str(a['accountId']) for a in _awin('/accounts?type=publisher', s['AWIN_API_TOKEN']).get('accounts', [])
                     if 'skinmatch' in (a.get('accountName') or '').lower()]
            for pub in conti:
                for g in giorni:
                    for r in _awin(f'/publishers/{pub}/reports/advertiser?startDate={g}&endDate={g}&region=IT&timezone=Europe/Berlin',
                                   s['AWIN_API_TOKEN']) or []:
                        somma(g, 'Awin', r.get('advertiserName'), r.get('clicks'), r.get('totalNo'), r.get('totalComm'))
        except Exception as e:                                  # noqa: BLE001
            print(f'clic Awin: {type(e).__name__} {getattr(e, "code", "")}')
    if s.get('TRADETRACKER_CUSTOMER_ID') and s.get('TRADETRACKER_PASSPHRASE'):
        try:
            import tradetracker
            t = tradetracker.Sessione(s['TRADETRACKER_CUSTOMER_ID'], s['TRADETRACKER_PASSPHRASE'])
            for sito in tradetracker.siti(t):
                for g in giorni:
                    for r in t.lista('getReportCampaign', [('affiliateSiteID', sito.get('ID')), ('options', {'dateFrom': g, 'dateTo': g})]):
                        d = r.get('reportData') or {}
                        somma(g, 'TradeTracker', (r.get('campaign') or {}).get('name'), tradetracker._num(d.get('uniqueClickCount')),
                              tradetracker._num(d.get('saleCount')), tradetracker._num(d.get('totalCommission')))
        except Exception as e:                                  # noqa: BLE001
            print(f'clic TradeTracker: {type(e).__name__} {str(e)[:100]}')
    if s.get('ADTRACTION_TOKEN'):
        try:
            corpo = json.dumps({'fromDate': giorni[-1] + 'T00:00:00+0100', 'toDate': oggi.isoformat() + 'T23:59:59+0100', 'currency': 'EUR'}).encode()
            req = urllib.request.Request(f"https://api.adtraction.com/v2/partner/clicks/?token={s['ADTRACTION_TOKEN']}", data=corpo,
                                         headers={'Content-Type': 'application/json', 'Accept': 'application/json'})
            risposta = json.loads(urllib.request.urlopen(req, timeout=60).read().decode())
            for c in risposta if isinstance(risposta, list) else []:     # senza clic Adtraction risponde con un messaggio
                g = str(c.get('clickDate') or '')[:10]
                if g and g < oggi.isoformat():
                    somma(g, 'Adtraction', c.get('programName'), 1)
        except Exception as e:                                  # noqa: BLE001
            print(f'clic Adtraction: {type(e).__name__} {getattr(e, "code", "")}')
    sql('CREATE TABLE IF NOT EXISTS clic_reti (giorno TEXT NOT NULL, rete TEXT NOT NULL, negozio TEXT NOT NULL, clic INTEGER, '
        'vendite INTEGER, commissione REAL, aggiornato TEXT, PRIMARY KEY (giorno, rete, negozio))')
    for (g, rete, negozio), (c, v, comm) in righe.items():
        sql(f"INSERT INTO clic_reti (giorno, rete, negozio, clic, vendite, commissione, aggiornato) VALUES ({L(g)}, {L(rete)}, {L(negozio)}, "
            f"{c}, {v}, {round(comm, 2)}, datetime('now')) ON CONFLICT (giorno, rete, negozio) DO UPDATE SET clic = excluded.clic, "
            "vendite = excluded.vendite, commissione = excluded.commissione, aggiornato = excluded.aggiornato")
    tot = {}
    for (g, rete, _), (c, _v, _x) in righe.items():
        tot[rete] = tot.get(rete, 0) + c
    print(f'clic delle reti in {GIORNI_CLIC} giorni: {tot or "nessuno"}')


def main():
    s = segreti()
    vendite = []
    if s.get('ADTRACTION_TOKEN'):
        try:
            vendite += adtraction(s['ADTRACTION_TOKEN'])
        except Exception as e:
            print(f'Adtraction: {type(e).__name__}')
    if s.get('AWIN_API_TOKEN'):
        try:
            vendite += awin(s['AWIN_API_TOKEN'])
        except Exception as e:
            # ⚠️ un token scaduto si dice forte (3/11/2026: da tre giorni le vendite Awin non arrivavano e nessuno lo sapeva)
            print(f'Awin: {type(e).__name__} {getattr(e, "code", "")}')
            sys.exit(f'::error::Awin non risponde ({getattr(e, "code", type(e).__name__)}): rigenerare AWIN_API_TOKEN')
    # ⚠️ TRADETRACKER (24/11/2026, Federico: «mi colleghi l'api sia per il tracciamento che per far tutto il resto»): il
    # conto di Skinmatch (ID cliente 308198, sito 519005), credenziali in ~/.skinmatch-segreti.env; vedi tradetracker.py
    if s.get('TRADETRACKER_CUSTOMER_ID') and s.get('TRADETRACKER_PASSPHRASE'):
        try:
            import tradetracker
            vt = tradetracker.vendite(tradetracker.Sessione(s['TRADETRACKER_CUSTOMER_ID'], s['TRADETRACKER_PASSPHRASE']))
            print(f'TradeTracker: {len(vt)} vendite')
            vendite += vt
        except Exception as e:
            print(f'TradeTracker: {type(e).__name__} {str(e)[:120]}')
    clic_reti(s)
    for v in vendite:
        sql(f"INSERT INTO vendite (id, rete, negozio, data, importo, commissione, stato, subid) VALUES ({', '.join(L(v[k]) for k in ('id', 'rete', 'negozio', 'data', 'importo', 'commissione', 'stato', 'subid'))}) "
            f"ON CONFLICT (id) DO UPDATE SET stato = excluded.stato, commissione = excluded.commissione, importo = excluded.importo, aggiornato_il = datetime('now')")
    print(f'{len(vendite)} vendite')


if __name__ == '__main__':
    main()
