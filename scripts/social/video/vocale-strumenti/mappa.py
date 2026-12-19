# mappa.py <giro> <cartella-video> '{"ancora": t_video, ...}' <durata>
# scrive la mappa e rimonta il sito sul tempo della voce: <cartella>/assets/clip/sito.mp4 (+ sito.json coi tocchi)
import json, sys, subprocess, os
giro, D, M, dur = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]), float(sys.argv[4])
g = json.load(open(f'{giro}/giro.json'))
A = {}
for a in g['ancore']:
    A.setdefault(a['cosa'], a['t'])
punti = sorted([[A[k], v] for k, v in M.items()], key=lambda x: x[1])
for (a0, b0), (a1, b1) in zip(punti, punti[1:]):
    print(f'{b0:6.2f}→{b1:6.2f}  velocità ×{(a1 - a0) / (b1 - b0):.2f}')
os.makedirs(f'{D}/assets/clip', exist_ok=True)
json.dump({'punti': punti, 'durata': dur}, open(f'{giro}/mappa.json', 'w'))
subprocess.run(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rimonta.py'), giro, f'{giro}/mappa.json', f'{D}/assets/clip/sito.mp4', '30', '1170'], check=True)
