#!/usr/bin/env python3
"""REGISTRO DELLE USCITE SOCIAL DI SKINMATCH (Mario, 12/12/2026). Solo dati di ~/Skinmatch, nessun codice di Agoranomos.
Il PO: «tenessi sempre a mente tutti i video già postati per far sì che i temi non vengano rifatti».
Legge src/data/social-post.json (l'indice dei post, dalle cartelle public/social/<data>-<slug>/post.json) e src/data/prodotti.json
(le categorie del catalogo). Scrive scripts/social/registro-uscite.json: uscite (data <= oggi), programmati (data > oggi) e la
copertura delle categorie del catalogo. Regola: lo stesso oggetto o tema non torna prima di 60 giorni.
Uso:  python3 scripts/social/registro-uscite.py
       node scripts/social/temi-usciti.mjs   (stesso formato dello strumento di Agoranomos; vedi sotto)
"""
import collections, datetime, json, os, re, subprocess
R = os.path.dirname(os.path.abspath(__file__)) + '/../..'
OGGI = datetime.date.today().isoformat()
def norm(s): return re.sub(r'\s+', ' ', re.sub(r'[^\w€ ]+', ' ', (s or '').lower())).strip()
GRUPPI = [('Detergenti', r'detergent|micell|pulizia'), ('Sieri e attivi', r'siero|niacinamid|vitamina c|azelaic|retinol|acid|attiv'), ('Solari', r'solar|spf|sole'),
          ('Capelli', r'capell|shampoo|cute|forfora|zinco piritione'), ('Idratanti e creme', r'idratant|crema|ialuronic|urea|disidrat'),
          ('Integratori', r'integrator|collagene'), ('Routine e metodo', r'routine|mensola|ordine|fototip|ph |test|pelle')]
def gruppo(t):
    t = norm(t)
    for g, rx in GRUPPI:
        if re.search(rx, t): return g
    return 'Altro'
# ⚠️ CONTA SOLO QUELLO CHE È ANDATO ONLINE (il PO, 12/12/2026: «conta i video non scartati, che sono andati online»):
# i post «caricato» in Wavly (D1 wavly, sola lettura). Bozze, «da approvare», scartati e programmati NON sono «già usciti»:
# restano in «programmati», solo per non scrivere due volte lo stesso tema.
def caricati():
    out = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'wavly', '--remote', '--json', '--command',
                          "select id,titolo,tipo,quando from post where stato='caricato' and marchio='skinmatch'"],
                         capture_output=True, text=True, cwd=os.path.expanduser('~/Wavly')).stdout
    return {r['id']: r for r in json.loads(out)[0]['results']}
ONLINE = caricati()
post = json.load(open(f'{R}/src/data/social-post.json'))['post']
us, pr = [], []
for p in post:
    tema = p.get('slug') or ''
    voce = {'id': p['id'], 'marchio': 'skinmatch', 'data': p['data'], 'ora': p.get('ora'), 'formato': p.get('tipo'), 'titolo': p.get('titolo'), 'tema': tema,
            'oggetto_o_categoria': gruppo((p.get('titolo') or '') + ' ' + tema.replace('-', ' ')), 'pagina': p.get('pagina'), 'fonte': 'social-post.json'}
    (us if p['id'] in ONLINE else pr).append(voce)
for i, w in ONLINE.items():
    if not any(u['id'] == i for u in us):
        us.append({'id': i, 'marchio': 'skinmatch', 'data': (w['quando'] or '')[:10], 'formato': w['tipo'], 'titolo': w['titolo'], 'tema': re.sub(r'^[a-z]+-(\d{4}-\d{2}-\d{2}-)?', '', i), 'oggetto_o_categoria': gruppo(w['titolo']), 'pagina': None, 'fonte': 'wavly-caricato'})
prod = json.load(open(f'{R}/src/data/prodotti.json'))['prodotti']
cat = collections.Counter(x.get('category') for x in prod)
cop = []
for c, n in cat.most_common():
    rx = {'attivi': r'attiv|niacinamid|azelaic|vitamina c|retinol', 'detergenti': r'detergent|micell', 'creme': r'crema|idratant|ialuron|urea|disidrat|spf', 'sieri': r'siero|niacinamid|vitamina c|azelaic', 'occhi': r'contorno|occhi', 'maschere': r'maschera', 'integratori': r'integrator|collagene', 'shampoo': r'shampoo|forfora|zinco piritione|cute', 'capelli': r'capell|shampoo|cute'}.get(c)
    ut = [u for u in us if rx and re.search(rx, norm(u['titolo'] + ' ' + u['tema']))]
    cop.append({'categoria': c, 'oggetti': n, 'uscite': len(ut), 'ultima': max([u['data'] for u in ut], default='')})
out = {'_nota': 'Registro Skinmatch (sola lettura). Lo stesso oggetto o tema non torna prima di 60 giorni.', 'aggiornato': datetime.datetime.now().isoformat(timespec='minutes'),
       'regola_giorni': 60, 'uscite': sorted(us, key=lambda x: x['data']), 'programmati': sorted(pr, key=lambda x: x['data']), 'copertura_catalogo': cop}
json.dump(out, open(f'{R}/scripts/social/registro-uscite.json', 'w'), ensure_ascii=False, indent=1)
print(len(us), 'uscite', len(pr), 'programmati'); print(cop[:15])
