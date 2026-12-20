#!/usr/bin/env python3
"""METTE UN VIDEO DI SKINMATCH NELLO SPAZIO SKINMATCH DI WAVLY, «DA APPROVARE» (Nanni, 19/12/2026). Solo strumenti di Skinmatch.

  python3 scripts/social/carica-wavly.py scripts/social/video/<cartella>/coda.json [--prova] [--solo-file]

Il presidente, 13/12: i video di Skinmatch stanno anche nello spazio skinmatch di Wavly come «da approvare», non solo
nella To do list dell'admin. Legge lo stesso coda.json di metti-in-coda.py (post.id, titolo, didascalie, hashtag, alt,
note, data/ora: vuote = senza data), carica video, copertina e miniatura su R2 (wavly-media/skinmatch/<cartella>/) e
scrive il post in D1 wavly (marchio skinmatch, stato da_approvare, aggiornato_da nanni). Non pubblica niente.
"""
import hashlib
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

WAVLY = Path.home() / 'Wavly'
spec_p = Path(sys.argv[1]).resolve()
PROVA = '--prova' in sys.argv
S = json.loads(spec_p.read_text())
P = S['post']
cart = spec_p.parent
nome = cart.name
video = cart / 'video.mp4'
assert video.exists(), f'manca {video}'


def wr(*a):
    return subprocess.run(['npx', 'wrangler', *a], cwd=WAVLY, capture_output=True, text=True, check=True).stdout


def sq(v):
    return 'NULL' if v is None or v == '' else "'" + str(v).replace("'", "''") + "'"


cop, mini = cart / 'wavly-copertina.jpg', cart / 'wavly-mini.jpg'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(S.get('copertina_s', 0.5)), '-i', str(video), '-frames:v', '1', '-q:v', '3', str(cop)], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(cop), '-vf', 'scale=360:-2', '-q:v', '4', str(mini)], check=True)
url = {}
for f, tipo in ((video, 'video/mp4'), (cop, 'image/jpeg'), (mini, 'image/jpeg')):
    chiave = f'wavly-media/skinmatch/{nome}/{f.name}'
    url[f.name] = f"/file/skinmatch/{nome}/{f.name}?v={hashlib.md5(f.read_bytes()).hexdigest()[:10]}"
    if PROVA:
        print('caricherei', chiave)
    else:
        wr('r2', 'object', 'put', chiave, '--file', str(f), '--content-type', tipo, '--remote')

quando = f"{P['data']} {P.get('ora') or '18:30'}" if P.get('data') else None
ora = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
D = P['didascalie']
reti = ['instagram', 'tiktok', 'youtube']
note = (P.get('note') or '') + ('\n\nDa far rileggere a Sofia prima dell\'uscita.' if P.get('sofia') else '')
sql = [
    'INSERT INTO post (id, marchio, tipo, titolo, quando, reti, stato, didascalia, didascalie, hashtag, alt, note, file, copertina, miniatura, fonte, modificato_qui, creato, aggiornato, aggiornato_da) VALUES ('
    + ', '.join([sq(P['id']), "'skinmatch'", "'video'", sq(P['titolo']), sq(quando), sq(json.dumps(reti)), "'da_approvare'", sq(D.get('instagram')),
                 sq(json.dumps(D, ensure_ascii=False)), sq(P.get('hashtag')), sq(P.get('alt')), sq(note), sq(json.dumps([url['video.mp4']])),
                 sq(url['wavly-copertina.jpg']), sq(url['wavly-mini.jpg']), "'wavly'", '1', sq(ora), sq(ora), "'nanni'"])
    + ") ON CONFLICT(id) DO UPDATE SET titolo=excluded.titolo, quando=excluded.quando, stato='da_approvare', didascalia=excluded.didascalia, "
    'didascalie=excluded.didascalie, hashtag=excluded.hashtag, alt=excluded.alt, note=excluded.note, file=excluded.file, copertina=excluded.copertina, '
    "miniatura=excluded.miniatura, aggiornato=excluded.aggiornato, aggiornato_da='nanni';",
    f"INSERT INTO storico (post_id, azione, prima, dopo, chi, il) VALUES ({sq(P['id'])}, 'creato', NULL, 'da_approvare', 'nanni', {sq(ora)});",
]
# --solo-file (20/12): il video rifatto (per esempio la voce più veloce) sostituisce solo file, copertina e miniatura;
# stato, data, testi e storico restano come sono
if '--solo-file' in sys.argv:
    sql = [f"UPDATE post SET file={sq(json.dumps([url['video.mp4']]))}, copertina={sq(url['wavly-copertina.jpg'])}, miniatura={sq(url['wavly-mini.jpg'])}, "
           f"aggiornato={sq(ora)}, aggiornato_da='nanni' WHERE id={sq(P['id'])};"]
if PROVA:
    print('\n'.join(s[:300] for s in sql))
else:
    wr('d1', 'execute', 'wavly', '--remote', '--command', ' '.join(sql))
    print('in Wavly (skinmatch):', P['id'], quando or 'senza data')
