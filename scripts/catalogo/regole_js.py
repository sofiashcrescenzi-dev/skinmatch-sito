#!/usr/bin/env python3
"""LE REGOLE DELL'INCI PER IL WORKER (19/12/2026, abbonamento in prova: scan e armadietto).

⚠️ PERCHÉ. Lo scan deve dare informazioni valide anche sui prodotti fuori catalogo, con le stesse regole del catalogo
(«l'IA legge, le nostre regole decidono»). Le regole stanno in Python (inci.py e traduci.py): qui si copiano le loro
espressioni, così come sono, in src/data/regole-inci.json, che legge worker/regole-inci.js. Una regola, un posto solo:
chi cambia inci.py o traduci.py rilancia questo script, e la prova prove/regole-inci.test.mjs confronta il Worker con
Python su tutti gli INCI del catalogo.

Uso: python3 scripts/catalogo/regole_js.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inci as I
import traduci as T

R = Path(__file__).resolve().parents[2]

regole = {
    '_nota': "Copiate da scripts/catalogo/inci.py e traduci.py con scripts/catalogo/regole_js.py: non si cambiano a mano. "
             "Le usa worker/regole-inci.js (scan e armadietto dell'abbonamento in prova).",
    'attivi': [[n, r] for n, r in I.ATTIVI],
    'solo_da_inci': sorted(I.SOLO_DA_INCI),
    'solo_da_inci_se_c_e': sorted(I.SOLO_DA_INCI_SE_C_E),
    'conservanti': I.CONSERVANTI.pattern,
    'voce_acido': {n: rx.pattern for n, rx in I.VOCE_ACIDO.items()},
    'dichiarato_nel_titolo': I.DICHIARATO_NEL_TITOLO,
    'fine': I._FINE.pattern, 'funzione': I._FUNZIONE.pattern, 'frase': I._FRASE.pattern,
    'profumo': I._PROFUMO.pattern, 'alcol': I._ALCOL.pattern, 'allergeni_oli': I._ALLERGENI_OLI.pattern, 'olio': I._OLIO.pattern,
    'parte': I._PARTE.pattern, 'piante': I._PIANTE.pattern, 'oli_di_frutto': I._OLI_DI_FRUTTO.pattern,
    'passaggi': [[n, r] for n, r in T.PASSAGGI],
    'texture': [[n, r] for n, r in T.TEXTURE],
    'bisogni': {k: [rx, sorted(att)] for k, (rx, att) in T.BISOGNI.items()},
    'pelle': T.PELLE,
    'retinoidi': sorted(T.RETINOIDI),
    'acidi': sorted(T.ACIDI),
    # le percentuali dette nel nome sulla confezione («Niacinamide 10% + Zinc 1%»): inci.py, _concentrazioni
    'perc': I._PERC.pattern,
    'massimi': I.MASSIMI,
    # da inci.py a al_sito.py: i bisogni come li chiama il sito (concerns)
    'bisogno_sito': __import__('al_sito').BISOGNO,
}

if __name__ == '__main__':
    f = R / 'src' / 'data' / 'regole-inci.json'
    f.write_text(json.dumps(regole, ensure_ascii=False, indent=1) + '\n')
    print('scritto', f.relative_to(R))
