#!/usr/bin/env python3
"""I TEMPI DELLA VOCE PER IL KIT (Nanni, 20/12/2026). Da voce-tempi.json scrive assets/tempi.js
(window.TEMPI = [[inizio, fine], ...] per frase, senza lo 0,15 di partenza, che aggiunge kit.js) e stampa la durata
utile per data-duration (voce + 1,6 s di coda).
  python3 scripts/social/tempi.py scripts/social/video/<cartella>
"""
import json
import sys
from pathlib import Path

d = Path(sys.argv[1])
T = json.load(open(d / 'voce-tempi.json'))
F = [[round(f['s'], 2), round(f['e'], 2)] for f in T['frasi']]
(d / 'assets').mkdir(exist_ok=True)
(d / 'assets' / 'tempi.js').write_text('window.TEMPI = ' + json.dumps(F) + ';\n')
for i, (f, x) in enumerate(zip(F, T['frasi'])):
    print(f"{i:2d} {f[0] + 0.15:6.2f} {f[1] + 0.15:6.2f}  {x['testo'][:70]}")
print(f"durata voce {T['durata']:.2f} s -> data-duration {T['durata'] + 0.15 + 1.6:.1f}")
