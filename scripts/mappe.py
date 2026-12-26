#!/usr/bin/env python3
"""LE DUE SITEMAP DI SCELTA DI SKINMATCH (26/12/2026): scrive src/data/mappe.json, che src/lib/mappe.ts legge alla build.

Senza agenti, ogni mattina dal giro del catalogo (scripts/catalogo/aggiorna.py). Tre fonti, tutte in sola lettura:
la Search Console di Skinmatch (~/.skinmatch-gsc.json, 90 giorni: pagine fra la 4ª e la 30ª posizione e pagine coi clic),
i clic verso i negozi sul D1 di Skinmatch (eventi_giorno), e la storia di src/data/prodotti.json in git, da cui escono
le date VERE delle schede (l'ultimo cambio di prezzo, negozi, nome o descrizione) e quelle nate negli ultimi 30 giorni.
Se una fonte non risponde resta quello di ieri. Nessun dato di persone: solo indirizzi, id dei prodotti e conteggi.

Uso: ~/.venv-gsc/bin/python scripts/mappe.py
"""
import datetime as dt
import json
import os
import subprocess
import sys
import urllib.parse
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
USCITA = REPO / 'src' / 'data' / 'mappe.json'
PRODOTTI = 'src/data/prodotti.json'
OGGI = dt.date.today()
DA = (OGGI - dt.timedelta(days=90)).isoformat()


def storia():
    """{id: data dell'ultimo cambio} e {id: data di nascita}: una versione al giorno del catalogo, dalla più vecchia."""
    git = lambda *a: subprocess.run(['git', *a], cwd=REPO, capture_output=True, text=True, check=True).stdout
    giorni = {}
    for riga in git('log', f'--since={DA}', '--date=short', '--format=%cd %H', '--', PRODOTTI).split('\n'):
        if riga:
            g, h = riga.split()
            giorni.setdefault(g, h)      # la più recente del giorno
    firma = lambda p: json.dumps([p.get('name'), p.get('price'), p.get('description'),
                                  sorted((o.get('negozio') or '', o.get('prezzo') or 0) for o in p.get('offerte') or [])])
    prima, cambi, nate = None, {}, {}
    # per ultimo il file di adesso: il giro del mattino lo ha appena riscritto e non è ancora in git
    versioni = [(g, lambda h=giorni[g]: git('show', f'{h}:{PRODOTTI}')) for g in sorted(giorni)]
    versioni.append((OGGI.isoformat(), lambda: (REPO / PRODOTTI).read_text(encoding='utf-8')))
    for g, testo in versioni:
        j = json.loads(testo())
        ora = {p['id']: firma(p) for p in (j if isinstance(j, list) else j['prodotti'])}
        if prima is not None:
            for i, f in ora.items():
                if i not in prima:
                    nate[i] = g
                    cambi[i] = g
                elif prima[i] != f:
                    cambi[i] = g
        prima = ora
    da = (OGGI - dt.timedelta(days=30)).isoformat()
    return cambi, sorted(i for i, g in nate.items() if g >= da and i in (prima or {}))


def ricerca():
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    cr = service_account.Credentials.from_service_account_file(
        str(Path.home() / '.skinmatch-gsc.json'), scopes=['https://www.googleapis.com/auth/webmasters.readonly'])
    sc = build('searchconsole', 'v1', credentials=cr, cache_discovery=False)
    sito = next(s['siteUrl'] for s in sc.sites().list().execute().get('siteEntry', []) if 'skinmatch.it' in s['siteUrl'])
    righe = sc.searchanalytics().query(siteUrl=sito, body={'startDate': DA, 'endDate': OGGI.isoformat(),
                                                          'dimensions': ['page'], 'rowLimit': 25000}).execute().get('rows', [])
    percorso = lambda u: urllib.parse.unquote(urllib.parse.urlsplit(u).path).rstrip('/') or '/'
    portata = [percorso(r['keys'][0]) for r in sorted(righe, key=lambda r: -r['impressions']) if 4 <= r['position'] <= 30]
    clic = Counter()
    for r in righe:
        if r['clicks']:
            clic[percorso(r['keys'][0])] += int(r['clicks'])
    return list(dict.fromkeys(portata)), [u for u, _ in clic.most_common(300)]


def negozi():
    sys.path.insert(0, str(REPO / 'scripts' / 'admin'))
    import d1
    return [r['chiave'] for r in d1.sql("SELECT chiave, SUM(n) v FROM eventi_giorno WHERE tipo='clic' AND giorno>=" + d1.L(DA)
                                        + " GROUP BY chiave ORDER BY v DESC LIMIT 300")]


def main():
    try:
        d = json.loads(USCITA.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        d = {}
    guasti = 0
    for nome, leggi in (('storia', storia), ('ricerca', ricerca), ('negozi', negozi)):
        try:
            r = leggi()
            if nome == 'storia':
                d['cambiati'], d['nate'] = r
            elif nome == 'ricerca':
                d['portata'], d['google'] = r
            else:
                d['negozi'] = r
        except Exception as e:  # noqa: BLE001
            guasti += 1
            print(f'mappe, {nome}: non letta ({type(e).__name__}: {str(e)[:160]}), resta quella di prima')
    d['creato_il'] = OGGI.isoformat()
    tmp = USCITA.with_suffix('.tmp')
    tmp.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    os.replace(tmp, USCITA)
    print('mappe: ' + ', '.join(f'{k} {len(v)}' for k, v in d.items() if k != 'creato_il'))
    return 1 if guasti else 0


if __name__ == '__main__':
    sys.exit(main())
