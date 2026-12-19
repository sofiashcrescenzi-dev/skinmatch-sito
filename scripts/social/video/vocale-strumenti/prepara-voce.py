# prepara-voce.py <cartella>: vocale-1/2 .mp3+.json -> assets/vocale-N-tel.wav (filtro telefono), json senza la coda «Ciao.»
import json, sys, subprocess, os
d = sys.argv[1]
os.makedirs(f'{d}/assets', exist_ok=True)
FILTRO = 'highpass=f=130,lowpass=f=7600,equalizer=f=2500:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=3:attack=5:release=90:makeup=2'
for n in (1, 2):
    j = json.load(open(f'{d}/vocale-{n}.json'))
    P = j['parole']
    if P[-1]['w'].lower().strip('.!') == 'ciao' and len(P) > 1:
        ultima, coda = P[-2], P[-1]
        taglio = min(ultima['e'] + 0.32, coda['s'] - 0.12)
        P = P[:-1]
    else:
        taglio = j['durata'] + 0.05
    fade = 0.22
    af = f'atrim=0:{taglio:.3f},afade=t=out:st={taglio - fade:.3f}:d={fade},apad=pad_dur=0.4,{FILTRO}'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/vocale-{n}.mp3', '-af', af, '-ar', '48000', '-ac', '1', f'{d}/assets/vocale-{n}-tel.wav'], check=True)
    out = {'testo': j['testo'], 'durata': round(P[-1]['e'], 3), 'taglio': round(taglio, 3), 'parole': P}
    json.dump(out, open(f'{d}/vocale-{n}.tempi.json', 'w'), ensure_ascii=False, indent=1)
    print(d, n, 'taglio', round(taglio, 2), 'ultima', P[-1]['w'])
