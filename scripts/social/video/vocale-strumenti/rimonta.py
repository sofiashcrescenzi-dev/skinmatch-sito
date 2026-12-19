# rimonta.py <cartella-giro> <mappa.json> <uscita.mp4> [fps] [larghezza]
# La mappa: {"punti": [[t_registrazione, t_video], ...], "durata": secondi del video}. Fra due punti il tempo scorre
# lineare; prima del primo e dopo l'ultimo, alla velocità vera. Ogni fotogramma del video prende l'ultimo frame registrato.
import json, sys, subprocess, os, bisect
d, mp, out = sys.argv[1:4]
fps = float(sys.argv[4]) if len(sys.argv) > 4 else 30
lw = sys.argv[5] if len(sys.argv) > 5 else None
g = json.load(open(os.path.join(d, 'giro.json'))); m = json.load(open(mp))
P = sorted(m['punti'], key=lambda x: x[1])
def rec(T):
    if T <= P[0][1]: return P[0][0] - (P[0][1] - T)
    for (a0, b0), (a1, b1) in zip(P, P[1:]):
        if T <= b1: return a0 + (a1 - a0) * (T - b0) / (b1 - b0)
    return P[-1][0] + (T - P[-1][1])
fr = g['frames']; ts = [f['t'] for f in fr]
n = int(round(m['durata'] * fps))
righe = []
for i in range(n):
    t = rec(i / fps); k = max(0, bisect.bisect_right(ts, t) - 1)
    righe.append(os.path.abspath(os.path.join(d, fr[k]['nome'])))
lst = out + '.txt'
with open(lst, 'w') as f:
    for r in righe: f.write(f"file '{r}'\nduration {1/fps:.6f}\n")
    f.write(f"file '{righe[-1]}'\n")
vf = ['fps=%g' % fps]
if lw: vf.append(f'scale={lw}:-2:flags=lanczos')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-vf', ','.join(vf), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
os.remove(lst)
# i tempi del cursore e dei tocchi nel tempo del video
def video(t):
    if t <= P[0][0]: return P[0][1] - (P[0][0] - t)
    for (a0, b0), (a1, b1) in zip(P, P[1:]):
        if t <= a1: return b0 + (b1 - b0) * (t - a0) / (a1 - a0)
    return P[-1][1] + (t - P[-1][0])
json.dump({'cursore': [{**c, 't': round(video(c['t']), 3)} for c in g.get('cursore', [])],
           'tocchi': [{**c, 't': round(video(c['t']), 3)} for c in g.get('tocchi', [])],
           'ancore': [{**c, 't': round(video(c['t']), 3)} for c in g.get('ancore', g.get('eventi', []))]},
          open(out.replace('.mp4', '.json'), 'w'), ensure_ascii=False, indent=1)
print(out, n, 'fotogrammi')
