#!/usr/bin/env python3
"""LA MUSICA SOTTO LA VOCE NEI VIDEO DI SKINMATCH (Nanni, 21/12/2026, scelta 116 del PO). Solo strumenti di Skinmatch.

Il PO, 21/12: «avevamo detto di mettere le musiche a tutto»; per Skinmatch «usa gli stessi» brani della libreria
approvata (i 20 fissi e i MiroMaxMusic 22-27). I file dei brani sono copiati in scripts/social/musica/ (fuori dal
repository, .gitignore). Il video non si rende di nuovo: si rimescola solo l'audio, il video si copia com'è.

  python3 scripts/social/musica-sotto.py mixa <cartella> <n>        mette il brano n nel video di scripts/social/video/<cartella>/
  python3 scripts/social/musica-sotto.py tutti [--carica] [--prova] [--solo <pezzo dell'id>]  i video di PIANO; --carica li rimanda a Wavly
                                                                   (stessa chiave R2, file del post con la ?v= nuova, storico)

Regola musica-sotto-voce: la musica da sola sta circa 13 LU sotto la voce (fra −30 e −24 LUFS) e il sidechain la
abbassa ancora quando la voce parla. Il primo mix salva l'originale in video-voce.mp4 accanto al video (ignorato da git):
si rimescola sempre da lì, mai due volte la musica. Il registro dei mix è musica-uscite.json, accanto a questo file.
Wavly: si toccano solo il file del post e lo storico; stato e orario restano come sono. La D1 di Skinmatch non si tocca.
"""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

R = Path(__file__).resolve().parents[2]
QUI = Path(__file__).resolve().parent
MUSICA = QUI / 'musica'
VIDEO = QUI / 'video'
REGISTRO = QUI / 'musica-uscite.json'
WAVLY = Path.home() / 'Wavly'
SOTTO = 13            # LU fra la voce e la musica da sola
FRA = (-30.0, -24.0)  # la musica da sola non scende sotto né sale sopra

# post di Wavly -> cartella locale, brano (scelto video per video: tono del tema, mai lo stesso brano a meno di 7 giorni)
PIANO = [
    ('skinmatch-2026-12-21-retinolo-sere', '2026-12-21-retinolo-sere', 'retinolo-sere', 23),        # sere calme: chill ambient
    ('skinmatch-2027-giro-pallini-crema', 'pallini-crema', 'pallini-crema', 16),                     # tre gesti, leggero
    ('skinmatch-2026-12-23-cerotto-brufolo', '2026-12-23-cerotto-brufolo', 'cerotto-brufolo', 18),   # chitarra acustica
    ('skinmatch-2027-giro-pantenolo-naso', 'pantenolo-naso', 'pantenolo-naso', 4),                   # raffreddore, coperta: cozy
    ('skinmatch-2026-12-25-rasatura-verso', '2026-12-25-rasatura-verso', 'rasatura-verso', 22),      # warm ambient
    ('skinmatch-2027-giro-vocale-crema', 'vocale-crema', 'vocale-crema', 17),                        # vocale: funk morbido
    ('skinmatch-2026-12-27-occhi-vitamina-k', '2026-12-27-occhi-vitamina-k', 'occhi-vitamina-k', 5), # beautiful nature
    ('skinmatch-2027-giro-forfora-due', 'forfora-due', 'forfora-due', 19),                           # chitarra espresso
    ('skinmatch-2027-giro-ialuronico-umida', 'ialuronico-umida', 'ialuronico-umida', 23),
    ('skinmatch-2027-giro-carta-salone', 'carta-salone', 'carta-salone', 24),                        # carta: cinematic
    ('skinmatch-2027-giro-mento-mappa', 'mento-mappa', 'mento-mappa', 16),
    ('skinmatch-2027-giro-vocale-stessa-crema', 'vocale-stessa-crema', 'vocale-stessa-crema', 27),   # vocale: fun dance
    ('skinmatch-2027-giro-barba-squame', 'barba-squame', 'barba-squame', 18),
    ('skinmatch-2027-giro-tonico-pori', 'tonico-pori', 'tonico-pori', 22),
    ('skinmatch-2027-giro-vocale-marito', 'vocale-marito', 'vocale-marito', 17),
    ('skinmatch-2027-01-07-zinco-mestieri', '2027-01-07-zinco-mestieri', 'zinco-mestieri', 5),
    ('skinmatch-2027-giro-urea-percentuali', 'urea-percentuali', 'urea-percentuali', 19),
    ('skinmatch-2027-giro-cinquanta-anni', 'cinquanta-anni', 'cinquanta-anni', 24),                  # cinquant'anni: emozione
    ('skinmatch-2027-giro-vocale-due-creme', 'vocale-due-creme', 'vocale-due-creme', 27),
    # dopo il 10/01 (il PO, 21/12: «la musica in tutto»)
    ('skinmatch-2027-01-11-maschera-batterio', '2027-01-11-maschera-batterio', 'maschera-batterio', 23),
    ('skinmatch-2027-giro-peptidi-messaggio', 'peptidi-messaggio', 'peptidi-messaggio', 16),
    ('skinmatch-2027-giro-ipoallergenico', 'ipoallergenico', 'ipoallergenico', 4),
    ('skinmatch-2027-giro-vocale-niacinamide', 'vocale-niacinamide', 'vocale-niacinamide', 17),   # vocale
    ('skinmatch-2027-giro-neve-sole', 'neve-sole', 'neve-sole', 5),                              # neve e sole: beautiful nature
]


def run(*a, **k):
    return subprocess.run(list(a), capture_output=True, text=True, **k)


def brano_file(n):
    f = sorted(MUSICA.glob(f'{n:02d}-*.mp3'))
    if not f:
        sys.exit(f'manca il brano {n} in {MUSICA}')
    return f[0]


def durata(f):
    return float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)).stdout.strip())


def lufs(f):
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', run('ffmpeg', '-hide_banner', '-i', str(f), '-af', 'ebur128=framelog=quiet', '-f', 'null', '-').stderr)
    return float(m[-1]) if m else None


def md5(f):
    return hashlib.md5(Path(f).read_bytes()).hexdigest()


def mixa(cartella, n):
    video = VIDEO / cartella / 'video.mp4'
    voce = video.with_name('video-voce.mp4')
    if not voce.exists():
        shutil.copy2(video, voce)
    b = brano_file(n)
    d = durata(voce)
    lv = lufs(voce) or -16.0
    livello = max(FRA[0], min(FRA[1], lv - SOTTO))
    fuori = max(0.0, d - 1.8)
    filtro = (f'[1:a]aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I={livello:.1f}:TP=-8:LRA=11,'
              f'afade=t=in:d=0.6,afade=t=out:st={fuori:.2f}:d=1.8[m];'
              f'[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit[v][k];'
              f'[m][k]sidechaincompress=threshold=0.02:ratio=5:attack=15:release=350[md];'
              f'[v][md]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.94[a]')
    tmp = video.with_name('video-mix.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(voce), '-i', str(b), '-filter_complex', filtro, '-map', '0:v', '-c:v', 'copy',
                    '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', '-t', f'{d:.3f}', '-movflags', '+faststart', str(tmp)], check=True)
    tmp.replace(video)
    return {'brano': n, 'file': b.name, 'voce_lufs': lv, 'musica_lufs': livello, 'durata': round(d, 2), 'md5': md5(video)}


def wr(*a):
    return subprocess.run(['npx', 'wrangler', *a], cwd=WAVLY, capture_output=True, text=True, check=True).stdout


def sq(v):
    return 'NULL' if v is None else "'" + str(v).replace("'", "''") + "'"


def carica(post_id, chiave_cart, cartella, info, prova=False):
    """Stessa chiave R2 di carica-wavly.py; nel post cambia solo la ?v= del file; una riga di storico."""
    video = VIDEO / cartella / 'video.mp4'
    chiave = f'wavly-media/skinmatch/{chiave_cart}/video.mp4'
    url = f'/file/skinmatch/{chiave_cart}/video.mp4?v={info["md5"][:10]}'
    r = json.loads(wr('d1', 'execute', 'wavly', '--remote', '--json', '--command', f'SELECT file, stato, quando FROM post WHERE id={sq(post_id)}'))[0]['results']
    if not r:
        sys.exit(f'post {post_id} non trovato in Wavly')
    prima = r[0]['file']
    if prova:
        print('caricherei', chiave, url, '(prima', prima, ')')
        return
    wr('r2', 'object', 'put', chiave, '--file', str(video), '--content-type', 'video/mp4', '--remote')
    ora = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    sql = (f'UPDATE post SET file={sq(json.dumps([url]))}, aggiornato={sq(ora)}, aggiornato_da=\'nanni\' WHERE id={sq(post_id)}; '
           f'INSERT INTO storico (post_id, azione, prima, dopo, chi, il) VALUES ({sq(post_id)}, \'file\', {sq(prima)}, '
           f'{sq(url + " (brano " + str(info["brano"]) + " sotto la voce)")}, \'nanni (scelta 116 del PO, 21/12)\', {sq(ora)});')
    wr('d1', 'execute', 'wavly', '--remote', '--command', sql)
    # controllo: R2 serve il file nuovo
    tmp = R / '.wrangler' / 'controllo-musica.mp4'
    tmp.parent.mkdir(exist_ok=True)
    wr('r2', 'object', 'get', chiave, '--file', str(tmp), '--remote')
    ok = md5(tmp) == info['md5']
    tmp.unlink()
    if not ok:
        sys.exit(f'R2 non serve il file nuovo per {post_id}')
    info.update({'caricato': ora, 'url': url})


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    reg = json.loads(REGISTRO.read_text()) if REGISTRO.exists() else {}
    if a[0] == 'mixa':
        print(mixa(a[1], int(a[2])))
        return
    if a[0] == 'tutti':
        solo = a[a.index('--solo') + 1] if '--solo' in a else None
        for post_id, chiave_cart, cartella, n in PIANO:
            if solo and solo not in post_id:
                continue
            if reg.get(post_id, {}).get('brano') == n and reg[post_id].get('caricato'):
                print('salto', post_id)
                continue
            if '--prova' in a:
                carica(post_id, chiave_cart, cartella, {'brano': n, 'md5': md5(VIDEO / cartella / 'video.mp4')}, prova=True)
                continue
            info = mixa(cartella, n)
            if '--carica' in a:
                carica(post_id, chiave_cart, cartella, info)
            reg[post_id] = {'cartella': cartella, **info}
            REGISTRO.write_text(json.dumps(reg, ensure_ascii=False, indent=1) + '\n')
            print(post_id, info['file'], f"voce {info['voce_lufs']} musica {info['musica_lufs']:.1f}", info.get('url', ''), flush=True)


if __name__ == '__main__':
    main()
