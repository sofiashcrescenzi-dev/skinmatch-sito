#!/usr/bin/env python3
"""I SUONI DEI VIDEO DI SKINMATCH (Mario, 20/12/2026). Solo strumenti di Skinmatch.
Il PO (20/12): «Mi piacerebbe che aggiungessi suoni: parli di una mucca, fai il verso della mucca. Questo vale per tutti
i brand». Quindi ogni cosa detta o mostrata ha il suo suono: la carta che si posa, la goccia, il vetro, il timbro, lo
zoom, il bip della sala operatoria, il verso dell'animale nominato. Sempre sotto la voce, mai sopra.

  python3 scripts/social/suoni.py --fai              crea la libreria in scripts/social/suoni/ (suoni sintetizzati da noi)
  python3 scripts/social/suoni.py <cartella-video>   legge <cartella>/suoni.json e scrive <cartella>/assets/suoni.mp3

suoni.json: {"durata": 48.5, "suoni": [["carta", 0, "mucca", -0.1, -16], ["muggito", null, 3.97, 0, -4], ...]}
Ogni riga: nome del suono, frase, parola (l'istante della parola dentro la frase, come W() nel video), scarto in secondi,
volume in dB. Con frase null la terza voce è un istante assoluto; parola null = inizio della frase, "$fine" = la sua fine. Gli istanti si calcolano da voce.json e
voce-tempi.json come in kit.js (la voce parte a 0,15 s), quindi restano allineati anche se la voce cambia.
Il video usa un solo <audio id="suoni" src="assets/suoni.mp3" data-start="0">.

Suoni registrati (licenza in suoni/fonti.json): muggito (Pixabay, «Cow Moo» di DRAGON-STUDIO) e coccode (Pixabay, «chicken cluking type 3» di RibhavAgrawal), licenza Pixabay.
"""
import json
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

QUI = Path(__file__).resolve().parent
LIB = QUI / 'suoni'
SR = 44100


def salva(nome, x):
    x = np.asarray(x, dtype=np.float64)
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.89  # tutti a -1 dBFS di picco: il volume si decide nel mix
    with wave.open(str(LIB / f'{nome}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def t(sec):
    return np.arange(int(sec * SR)) / SR


def filtro(x, basso=None, alto=None):
    """passa-banda nel dominio delle frequenze, senza scipy"""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if basso: X[f < basso] *= (f[f < basso] / basso) ** 4
    if alto: X[f > alto] *= (alto / f[f > alto]) ** 4
    return np.fft.irfft(X, len(x))


def fai():
    LIB.mkdir(exist_ok=True)
    rng = np.random.default_rng(20)
    # la carta che si posa: un soffio corto e un colpo sordo
    x = t(0.18); n = filtro(rng.standard_normal(len(x)), 900, 5000) * np.exp(-x / 0.025)
    salva('carta', n + 0.9 * np.sin(2 * np.pi * 110 * x) * np.exp(-x / 0.05))
    # il fruscio: carta che scivola
    x = t(0.42); env = np.sin(np.pi * x / x[-1]) ** 1.5
    salva('fruscio', filtro(rng.standard_normal(len(x)), 1800, 7000) * env)
    # la goccia: un «plop» che sale
    x = t(0.22); f = 380 + 1500 * (1 - np.exp(-x / 0.03))
    salva('goccia', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / 0.045) * np.minimum(1, x / 0.003))
    # lo zoom: un soffio che sale e si chiude di colpo
    x = t(0.7); n = rng.standard_normal(len(x)); env = (x / x[-1]) ** 2.2 * np.minimum(1, (x[-1] - x) / 0.04)
    pezzi = [filtro(n[i:i + 2205], 300 + 3500 * (i / len(n)) ** 1.5, 900 + 6000 * (i / len(n)) ** 1.5) for i in range(0, len(n), 2205)]
    salva('zoom', np.concatenate(pezzi)[:len(x)] * env)
    # il vetro: un tintinnio con parziali inarmoniche
    x = t(1.1)
    salva('vetro', sum(a * np.sin(2 * np.pi * f * x) * np.exp(-x / d) for f, a, d in
                       ((2210, 1, 0.45), (3590, 0.6, 0.3), (5130, 0.4, 0.2), (6870, 0.25, 0.12))) * np.minimum(1, x / 0.001))
    # il timbro: colpo basso, legno e uno schiocco
    x = t(0.3)
    salva('timbro', 1.2 * np.sin(2 * np.pi * 75 * x) * np.exp(-x / 0.07) + 0.5 * np.sin(2 * np.pi * 420 * x) * np.exp(-x / 0.03)
          + 0.6 * filtro(rng.standard_normal(len(x)), 1500, 8000) * np.exp(-x / 0.01))
    # il tic: un clic leggero (lettere, palpebra, toni)
    x = t(0.05)
    salva('tic', filtro(rng.standard_normal(len(x)), 2500, 9000) * np.exp(-x / 0.006))
    # il bip del monitor in sala operatoria
    x = t(0.16); env = np.minimum(1, np.minimum(x, x[-1] - x) / 0.008)
    salva('bip', (np.sin(2 * np.pi * 1000 * x) + 0.2 * np.sin(2 * np.pi * 2000 * x)) * env)
    # il pop: una bollicina
    x = t(0.12); f = 520 + 700 * x / x[-1]
    salva('pop', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / 0.03) * np.minimum(1, x / 0.002))
    # la campanella del logo
    x = t(1.6)
    salva('campanella', sum(a * np.sin(2 * np.pi * f * x) * np.exp(-x / d) for f, a, d in
                            ((1046.5, 1, 0.7), (2093, 0.35, 0.45), (3140, 0.18, 0.3), (1318.5, 0.4, 0.6))) * np.minimum(1, x / 0.002))
    print('libreria in', LIB, sorted(p.stem for p in LIB.glob('*.wav')))


def istanti(d):
    """F e W come in kit.js e nel video: F[i] = tempi della frase + 0,15; W = istante della parola in proporzione ai caratteri"""
    T = json.load(open(d / 'voce-tempi.json'))['frasi']
    FR = [re.sub(r'^(\[[a-z ]+\]\s*)+', '', f['testo']) for f in T]
    F = [(round(f['s'], 2) + 0.15, round(f['e'], 2) + 0.15) for f in T]

    def W(i, p):
        k = FR[i].find(p)
        if k < 0:
            raise SystemExit(f'parola «{p}» non trovata nella frase {i}: {FR[i]}')
        return F[i][0] + (F[i][1] - F[i][0]) * k / len(FR[i])
    return F, W


def mixa(d):
    spec = json.load(open(d / 'suoni.json'))
    F, W = istanti(d)
    durata = spec['durata']
    mix = np.zeros(int(durata * SR) + SR)
    for nome, fr, par, scarto, db in spec['suoni']:
        base = par if fr is None else F[fr][0] if par is None else F[fr][1] if par == '$fine' else W(fr, par)
        x = istante = base + scarto
        f = next((LIB / (nome + e) for e in ('.wav', '.mp3') if (LIB / (nome + e)).exists()), None)
        if f is None:
            raise SystemExit(f'manca il suono {nome} in {LIB}')
        pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        s = np.frombuffer(pcm, dtype=np.int16).astype(np.float64) / 32767 * 10 ** (db / 20)
        a = int(max(0, x) * SR)
        b = min(len(mix), a + len(s))
        mix[a:b] += s[:b - a]
        print(f'{istante:6.2f}  {nome:<11} {db:+.0f} dB')
    picco = np.max(np.abs(mix))
    if picco > 0.95:
        mix *= 0.95 / picco
    mix = mix[:int(durata * SR)]
    (d / 'assets').mkdir(exist_ok=True)
    tmp = d / 'assets' / 'suoni.wav'
    with wave.open(str(tmp), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-b:a', '160k', str(d / 'assets' / 'suoni.mp3')], check=True)
    tmp.unlink()
    print(f'{len(spec["suoni"])} suoni -> {d / "assets" / "suoni.mp3"} ({durata} s)')


if __name__ == '__main__':
    if sys.argv[1] == '--fai':
        fai()
    else:
        mixa(Path(sys.argv[1]).resolve())
