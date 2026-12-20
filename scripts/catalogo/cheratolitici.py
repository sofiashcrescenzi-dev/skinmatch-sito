#!/usr/bin/env python3
"""I PRODOTTI CHERATOLITICI PER LA PSORIASI (20/12/2026, scelta 30 del PO, su richiesta di Sofia).

  python3 scripts/catalogo/cheratolitici.py            # scrive src/data/cheratolitici.json
  python3 scripts/catalogo/cheratolitici.py --mostra   # solo l'elenco, senza scrivere

Sofia ha chiesto di «integrare con prodotti cheratolitici» i consigli della psoriasi. Questo script sceglie dal catalogo
del sito (src/data/prodotti.json) i candidati, letti dall'INCI e dalla scheda:
- urea dal 10% in su (sotto il 10% l'urea idrata e basta);
- acido lattico in una crema;
- acido salicilico fino al 2%, senza acido glicolico e senza alcol, in una crema o in un trattamento.
Tutti per il viso (le zone del test della pelle), senza profumo dichiarato e non segnati come non adatti alle pelli
sensibili.

L'elenco NON cambia da solo col catalogo: si riscrive solo lanciando questo script. Il motore lo usa solo dopo
l'approvazione di Sofia in admin › Revisioni (chiave «prodotti:cheratolitici-psoriasi»): se l'elenco cambia, la sua
approvazione decade e il test torna come prima.
"""
import json, re, sys
from pathlib import Path

R = Path(__file__).resolve().parents[2]
ZONE = {'viso', 'viso e corpo'}
QUANTI = 10


def perche(at):
    u = at.get('urea')
    if u is not None and u >= 10:
        return f'urea al {u:g}%', 3
    if 'acido lattico' in at:
        return 'acido lattico', 2
    s = at.get('acido salicilico', -1)
    if s != -1:
        return 'acido salicilico' + (f' al {s:g}%' if s else ''), 1
    return None, 0


def candidati():
    prodotti = json.loads((R / 'src/data/prodotti.json').read_text())['prodotti']
    scelti = []
    for p in prodotti:
        sc = p.get('scheda') or {}
        if p['category'] not in ('creme', 'attivi') or sc.get('zona') not in ZONE:
            continue
        if sc.get('profumo') is True or p.get('sensitiveSafe') is False or 'alcol' in (sc.get('con') or []):
            continue
        at = {a['nome']: a.get('perc') for a in sc.get('attivi') or []}
        # l'acido lattico e il salicilico spesso stanno in fondo all'INCI per regolare il pH: contano solo se sono
        # l'attivo principale della scheda o se la percentuale è dichiarata (lattico dal 5%)
        principale = ((sc.get('principale') or {}).get('id') or '')
        if 'acido lattico' in at and not ((at['acido lattico'] or 0) >= 5 or 'lattic' in principale):
            del at['acido lattico']
        if 'acido salicilico' in at and not (at['acido salicilico'] or 'salicil' in principale):
            del at['acido salicilico']
        motivo, forza = perche(at)
        if not motivo:
            continue
        # il lattico e il salicilico solo in una crema, e non nei prodotti per brufoli, cicatrici o zone intime:
        # lì l'acido lavora sull'acne, non sulla pelle ispessita
        if not motivo.startswith('urea') and (p['category'] != 'creme' or (p.get('concerns') or [''])[0] == 'acne-sebo'
                                              or sc.get('passaggio') == 'spf' or re.search(r'acne|imperfezion|brufol|cicatric|perinea|intim|cerott|punti neri|hys[eé]ac|sebiaclear|\bzit|effaclar|cleanance|normaderm|sebium|keracnyl|solare|\bspf', p['name'].lower())):
            continue
        if motivo.startswith('acido salicilico'):
            if 'acido glicolico' in at or (at.get('acido salicilico') or 0) > 2 or (sc.get('forza') or 0) > 2:
                continue
        scelti.append({'id': p['id'], 'marca': p['brand'], 'nome': p['name'], 'perche': motivo, '_f': forza, '_p': p['price']})
    scelti.sort(key=lambda x: (-x['_f'], x['_p']))
    visti, out = set(), []
    for x in scelti:
        if (x['marca'], x['nome']) in visti:
            continue
        visti.add((x['marca'], x['nome']))
        out.append({k: v for k, v in x.items() if not k.startswith('_')})
    return out[:QUANTI]


if __name__ == '__main__':
    lista = candidati()
    for x in lista:
        print(f"{x['marca']} · {x['nome']} · {x['perche']}")
    if '--mostra' not in sys.argv:
        doc = {'_nota': "I prodotti cheratolitici per la psoriasi (scelta 30 del PO, 20/12/2026), scelti da scripts/catalogo/cheratolitici.py. "
                        "Il test li usa solo se Sofia li ha approvati in admin › Revisioni (prodotti:cheratolitici-psoriasi).",
               'psoriasica': lista}
        (R / 'src/data/cheratolitici.json').write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n')
        print('scritto src/data/cheratolitici.json:', len(lista))
