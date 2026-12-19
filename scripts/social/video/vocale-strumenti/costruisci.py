# costruisci.py <cartella> : scrive <cartella>/index.html dal modello della serie «vocale» di Skinmatch e da <cartella>/regia.json
# Legge vocale-1/2.tempi.json (parole), assets/vocale-N-tel.wav (onde), assets/set.json (lo schermo), assets/clip/sito.json (tocchi).
import json, sys, subprocess, os
import numpy as np
D = sys.argv[1]
MODELLO = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'modello.html')
R = json.load(open(f'{D}/regia.json'))
V1 = json.load(open(f'{D}/vocale-1.tempi.json')); V2 = json.load(open(f'{D}/vocale-2.tempi.json'))


def onde(wav, n):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'])
    a = np.frombuffer(raw, np.int16).astype(float) / 32768
    k = len(a) // n
    r = np.array([np.sqrt((a[i * k:(i + 1) * k] ** 2).mean()) for i in range(n)])
    r = r / (r.max() + 1e-9)
    return [round(float(max(0.16, x ** 0.7)), 2) for x in r]


SET = json.load(open(f'{D}/assets/set.json'))
SITO = json.load(open(f'{D}/assets/clip/sito.json'))
cfg = {
    'R': R,
    'V1': {'durata': V1['durata'], 'taglio': V1['taglio'], 'parole': V1['parole']},
    'V2': {'durata': V2['durata'], 'taglio': V2['taglio'], 'parole': V2['parole']},
    'O1': onde(f'{D}/assets/vocale-1-tel.wav', 30), 'OG': onde(f'{D}/assets/vocale-1-tel.wav', 40), 'O2': onde(f'{D}/assets/vocale-2-tel.wav', 30),
    'SET': SET, 'TOCCHI': SITO['tocchi'],
}
html = open(MODELLO).read()
html = html.replace('/*CFG*/null', json.dumps(cfg, ensure_ascii=False, separators=(',', ':')))
html = html.replace('<!--TITOLO-->', R['commento'])
# i suoni: un tocco per ogni tocco registrato, notifica e soffio nei passaggi
OFF = R['off']
su = []
trk = 3
for i, k in enumerate(SITO['tocchi']):
    if k['t'] < R['ang'] + 0.3 or k['t'] > R['fine']['t']:
        continue
    su.append(f'<audio id="tocco{i}" class="clip" src="assets/suoni/tocco.wav" data-start="{k["t"]:.2f}" data-track-index="{3 + i % 3}" data-volume="0.22"></audio>')
for j, (t, s, v) in enumerate(R.get('suoni', [])):
    su.append(f'<audio id="suono{j}" class="clip" src="assets/suoni/{s}.wav" data-start="{t:.2f}" data-track-index="{6 if s == "notifica" else 7}" data-volume="{v}"></audio>')
html = html.replace('<!--SUONI-->', '\n      '.join(su))
html = html.replace('__DURATA__', f'{R["durata"]:.2f}').replace('__V2DA__', f'{R["v2da"]:.3f}').replace('__OFF__', f'{OFF:.3f}')
open(f'{D}/index.html', 'w').write(html)
print('scritto', f'{D}/index.html', 'durata', R['durata'])
