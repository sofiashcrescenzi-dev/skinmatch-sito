#!/usr/bin/env python3
"""LE RISPOSTE DI PYTHON PER LA PROVA DEL WORKER (prove/regole-inci.test.mjs, 19/12/2026).

Per ogni prodotto del catalogo con l'INCI (src/data/schede.json): quello che le regole di inci.py e traduci.py dicono
partendo solo dal titolo e dall'INCI, come fa lo scan dell'abbonamento: la scheda vera di traduci.py con la descrizione
vuota (le percentuali solo dal nome), senza arricchimenti. Gli integratori restano fuori (lo scan non li legge). Scrive un JSON su stdout,
{id: {titolo, inci, passaggio, attivi, in_traccia, forza, momento, fotosensibilizzante, bisogni, concerns, pelle, skinTypes,
sensitiveSafe, texture, profumo, alcol, oli_essenziali, intero}}; la prova confronta worker/regole-inci.js con queste risposte.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inci as I  # noqa: E402
import traduci as T  # noqa: E402
import al_sito as A  # noqa: E402

R = Path(__file__).resolve().parents[2]


def analizza(tit, inci):
    """La scheda vera (traduci.scheda) di un prodotto che ha solo il nome e l'INCI, più i tipi di pelle e i bisogni come li
    scrive al_sito.py (le stesse righe di al_sito.prodotto)."""
    r = {'id': 'scan', 'negozio': 'scan', 'marca': '', 'titolo': tit, 'descrizione': ''}
    s = T.scheda(r, extra_inci={'inci': ', '.join(inci), 'fonte': 'scan'})
    p = s.get('pelle') or {}
    tipi = set()
    for v in p.get('sebo', []):
        tipi |= {'alto': {'grassa', 'mista'}, 'medio': {'normale', 'mista'}, 'basso': {'secca'}}[v]
    if p.get('reattiva') == 2:
        tipi.add('sensibile')
    concerns = [A.BISOGNO[b] for b in s['bisogni'] if b in A.BISOGNO]
    if s['passaggio'] == 'spf':
        concerns = ['protezione-solare'] + concerns
    capelli = s['passaggio'] in T.CAPELLI
    return {
        'passaggio': s['passaggio'], 'attivi': [[a['nome'], a['perc']] for a in s['attivi']], 'in_traccia': s.get('in_traccia', []),
        'forza': s['forza'], 'momento': s['momento'], 'fotosensibilizzante': s['fotosensibilizzante'], 'bisogni': s['bisogni'],
        'concerns': concerns, 'pelle': s.get('pelle'), 'skinTypes': None if capelli else (sorted(tipi) or ['normale', 'mista', 'secca', 'grassa']),
        'sensitiveSafe': None if capelli else (True if p.get('reattiva') == 2 else False if p.get('reattiva') == 0 else None),
        'texture': s['texture'], 'profumo': s['profumo'], 'alcol': s['alcol'], 'oli_essenziali': s['oli_essenziali'], 'intero': s['inci_completo'],
    }


if __name__ == '__main__':
    schede = json.loads((R / 'src' / 'data' / 'schede.json').read_text())['schede']
    out = {}
    for i, s in schede.items():
        inci, tit = s.get('inci'), s.get('titolo') or ''
        if not inci or T.passaggio(tit) == 'integratore':
            continue
        out[i] = {'titolo': tit, 'inci': inci, **analizza(tit, inci)}
    print(json.dumps(out, ensure_ascii=False))
