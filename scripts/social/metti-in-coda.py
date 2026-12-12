#!/usr/bin/env python3
"""METTE UN POST NELLA CODA DI SKINMATCH (Nanni, 12/12/2026). Solo dati e strumenti di Skinmatch.
I post nuovi vanno nella coda dell'admin (admin › Social) e nella sua lista delle cose da fare (admin › Squadra), mai in
Wavly finché il PO non li approva.

  python3 scripts/social/metti-in-coda.py <spec.json> [--prova]

spec.json:
  {"post": {id, data, ora, tipo, titolo, slug, pagina, didascalie, hashtag, alt, note, sofia?},
   "cartella": "2026-12-17-punti-neri",            # in public/social/
   "video": "scripts/social/video/punti-neri/video.mp4"  oppure  "slide": "cartella con 01.png…",
   "copertina_s": 0.5,
   "salta": [{"id": "...", "motivo": "..."}],       # post vecchi che questo sostituisce: «saltato» (non si cancellano)
   "sposta": [{"id": "...", "data": "AAAA-MM-GG", "ora": "HH:MM", "nota": "..."}]}
Scrive public/social/<cartella>/ (video o slide, copertina.jpg, mini.webp, post.json), aggiorna src/data/social-post.json
e, per i saltati, social_stato in D1 (skinmatch-dati). Non pubblica niente.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

R = Path(__file__).resolve().parents[2]
PROVA = '--prova' in sys.argv
S = json.loads(Path(sys.argv[1]).read_text())
P = S.get('post')  # senza «post»: solo salta e sposta
dest = R / 'public' / 'social' / S.get('cartella', '_')
indice_p = R / 'src' / 'data' / 'social-post.json'
indice = json.loads(indice_p.read_text())


def esegui(cmd):
    if PROVA:
        print('farei:', ' '.join(map(str, cmd))[:200])
    else:
        subprocess.run(cmd, check=True)


if P and not PROVA:
    dest.mkdir(parents=True, exist_ok=True)
if not P:
    pass
elif S.get('video'):
    v = R / S['video']
    esegui(['cp', str(v), str(dest / 'video.mp4')])
    esegui(['ffmpeg', '-v', 'error', '-y', '-ss', str(S.get('copertina_s', 0.5)), '-i', str(v), '-frames:v', '1', '-q:v', '3', str(dest / 'copertina.jpg')])
    P['file'] = ['video.mp4']
else:
    slide = sorted((R / S['slide']).glob('[0-9][0-9].png'))
    for f in slide:
        esegui(['cp', str(f), str(dest / f.name)])
        # TikTok in modalità foto: jpg 1080x1920 con la slide al centro, come i caroselli di prima
        esegui(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-vf', 'scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x2E1C15',
                '-q:v', '3', str(dest / f'tiktok-{f.stem}.jpg')])
    esegui(['ffmpeg', '-v', 'error', '-y', '-i', str(slide[0]), '-q:v', '3', str(dest / 'copertina.jpg')])
    P['file'] = [f.name for f in slide]
if P and not PROVA:  # la miniatura in webp con Pillow (l'ffmpeg del Mac non ha il codificatore webp)
    from PIL import Image
    im = Image.open(dest / 'copertina.jpg'); im.thumbnail((360, 9999)); im.save(dest / 'mini.webp', quality=80)
if P:
    P['base'] = f"/social/{S['cartella']}"
    P['copertina'] = 'copertina.jpg'
if P and not PROVA:
    (dest / 'post.json').write_text(json.dumps(P, ensure_ascii=False, indent=1) + '\n')

post = [x for x in indice['post'] if not P or x['id'] != P['id']] + ([P] if P else [])
sql = []
for s in S.get('salta', []):
    for x in post:
        if x['id'] == s['id']:
            x['saltato'] = True
            x['note'] = f"⚠️ SALTATO (Nanni, {s.get('quando', '12/12/2026')}): {s['motivo']}\n\n" + (x.get('note') or '')
            pj = R / 'public' / x['base'].lstrip('/') / 'post.json'
            if pj.exists() and not PROVA:
                d = json.loads(pj.read_text()); d['saltato'] = True; d['note'] = x['note']
                pj.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
            sql.append(f"INSERT INTO social_stato (id, stato, chi, aggiornato_il) VALUES ('{x['id']}', 'saltato', 'nanni', datetime('now')) "
                       "ON CONFLICT (id) DO UPDATE SET stato = 'saltato', chi = 'nanni', aggiornato_il = datetime('now');")
for s in S.get('sposta', []):
    for x in post:
        if x['id'] == s['id']:
            prima = f"{x['data']} {x.get('ora')}"
            x['data'], x['ora'] = s['data'], s.get('ora', x.get('ora'))
            x['note'] = f"📅 Spostato da {prima} (Nanni, 12/12/2026): {s.get('nota', '')}\n\n" + (x.get('note') or '')
            pj = R / 'public' / x['base'].lstrip('/') / 'post.json'
            if pj.exists() and not PROVA:
                d = json.loads(pj.read_text()); d['data'], d['ora'], d['note'] = x['data'], x['ora'], x['note']
                pj.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
post.sort(key=lambda x: (x['data'], x.get('ora') or '', x['id']))
indice['post'] = post
if PROVA:
    print(json.dumps(P, ensure_ascii=False, indent=1)[:1500]); print(sql)
else:
    indice_p.write_text(json.dumps(indice, ensure_ascii=False, indent=1) + '\n')
    if sql:
        subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'skinmatch-dati', '--remote', '--command', ' '.join(sql)], cwd=R, check=True,
                       capture_output=True)
    print(f"in coda: {P['id'] if P else '-'} ({P['data'] + ' ' + P['ora'] if P else ''}), saltati {len(S.get('salta', []))}, spostati {len(S.get('sposta', []))}")
