#!/usr/bin/env python3
"""IL RITMO DELLA VOCE DI SKINMATCH (Nanni, 12/12/2026). Solo strumenti di Skinmatch.
Il PO: «la voce è troppo sensuale, però è buona, andrebbe leggermente velocizzata. per fare 40-60 sec di video non
devi rallentare ciò che racconti, ma aggiungere contenuto». Quindi, sulla voce già fatta e senza spendere caratteri:
  1. le pause fra una frase e l'altra si accorciano a --pausa secondi al massimo (0,28 di base);
  2. tutto si accelera con atempo (--tempo, 1,07 come la voce di Apotek e degli altri marchi: stessa intonazione).
  3. (dal 20/12, il PO: «parli di una mucca, fai il verso della mucca») --spazio 0:1.1 lascia 1,1 s di silenzio dopo la
     frase 0, per un suono che si deve sentire da solo; più spazi separati da virgola (0:1.1,3:0.6).
Parte sempre da voce.orig.mp3 (lo crea alla prima volta) e riscrive voce.mp3, voce-tempi.json e assets/voce.mp3.

  python3 scripts/social/ritmo.py scripts/social/video/<cartella> [--tempo 1.07] [--pausa 0.28] [--spazio 0:1.1]
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

d = Path(sys.argv[1]).resolve()
arg = lambda k, v: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else v
TEMPO, PAUSA = arg('--tempo', 1.07), arg('--pausa', 0.28)
SPAZI = {int(k): float(v) for k, v in (x.split(':') for x in sys.argv[sys.argv.index('--spazio') + 1].split(','))} if '--spazio' in sys.argv else {}
orig, tempi_orig = d / 'voce.orig.mp3', d / 'voce-tempi.orig.json'
if not orig.exists():
    shutil.copy(d / 'voce.mp3', orig)
    shutil.copy(d / 'voce-tempi.json', tempi_orig)
T = json.load(open(tempi_orig))
fr = T['frasi']
# i pezzi da tenere: ogni frase con un margine piccolo, la pausa dopo tagliata a PAUSA
pezzi, nuove, t = [], [], 0.0
for i, f in enumerate(fr):
    a = max(0.0, f['s'] - 0.04) if i else 0.0
    fine_pausa = fr[i + 1]['s'] - 0.04 if i + 1 < len(fr) else T['durata'] + 0.25
    b = min(fine_pausa, f['e'] + PAUSA)
    pezzi.append((a, b))
    nuove.append({'testo': f['testo'], 's': t + (f['s'] - a), 'e': t + (f['e'] - a)})
    t += b - a
    t += SPAZI.get(i, 0) * TEMPO  # il silenzio si scrive prima di atempo, che lo accorcia
FMT = 'aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono'
filtro = ''.join(f'[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,{FMT}[p{i}];' for i, (a, b) in enumerate(pezzi))
filtro += ''.join(f'anullsrc=r=44100:cl=mono,atrim=end={v * TEMPO:.3f},{FMT}[z{i}];' for i, v in SPAZI.items())
filtro += ''.join(f'[p{i}]' + (f'[z{i}]' if i in SPAZI else '') for i in range(len(pezzi)))
filtro += f'concat=n={len(pezzi) + len(SPAZI)}:v=0:a=1,atempo={TEMPO}[o]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(orig), '-filter_complex', filtro, '-map', '[o]', '-b:a', '160k', str(d / 'voce.mp3')], check=True)
durata = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(d / 'voce.mp3')],
                              capture_output=True, text=True).stdout)
for f in nuove:
    f['s'], f['e'] = round(f['s'] / TEMPO, 3), round(f['e'] / TEMPO, 3)
json.dump({'durata': round(durata, 3), 'tempo': TEMPO, 'pausa': PAUSA, **({'spazi': SPAZI} if SPAZI else {}), 'frasi': nuove}, open(d / 'voce-tempi.json', 'w'), ensure_ascii=False, indent=1)
(d / 'assets').mkdir(exist_ok=True)
shutil.copy(d / 'voce.mp3', d / 'assets' / 'voce.mp3')
print(f'voce {T["durata"]:.2f} s -> {durata:.2f} s (tempo {TEMPO}, pause al massimo {PAUSA} s)')
for f in nuove:
    print(f"{f['s']:6.2f} {f['e']:6.2f} {f['testo']}")
