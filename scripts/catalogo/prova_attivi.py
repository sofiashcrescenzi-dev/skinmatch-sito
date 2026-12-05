#!/usr/bin/env python3
"""GLI ATTIVI GIA SBAGLIATI UNA VOLTA (5/12/2026, segnalazione 78 di Zeno, sì del PO).

- «filtri solari»: il biossido di titanio e l'ossido di zinco fanno anche da colorante o da strato protettivo. Su 20
  prodotti senza SPF (Cicaplast, Dermalibour+, tre contorno occhi, il Crystal Retinal 10 Night di Medik8) l'attivo
  faceva credere che proteggessero dal sole. Resta solo se il prodotto dichiara un SPF o e un solare.
- «centella»: «Cica» nel nome la faceva comparire anche dove l'INCI intero non ce l'ha (Dermalibour+ di A-Derma, Hyseac
  3 Regul+ di Uriage). Dal nome solo se l'INCI manca, come il retinolo e il pantenolo (segnalazione 51).
Bloccante come prova_esclusi.py: la gira aggiorna.py prima delle schede.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inci as I
import traduci

BIOSSIDO = ['AQUA', 'GLYCERIN', 'TITANIUM DIOXIDE', 'ZINC OXIDE', 'PANTHENOL']
CASI = [
    # (titolo, inci, passaggio, attivo, atteso)
    ('La Roche-Posay Cicaplast Baume B5+ 40 ml', BIOSSIDO, 'crema', 'filtri solari', False),
    ('Medik8 Crystal Retinal 10 Night 30 ml', ['AQUA', 'RETINAL', 'TITANIUM DIOXIDE'], 'siero', 'filtri solari', False),
    ('La Roche-Posay Anthelios UVmune 400 fluido SPF50+ 50 ml', BIOSSIDO, 'spf', 'filtri solari', True),
    ('Avène Crema minerale alta protezione SPF 50+ 50 ml', BIOSSIDO, 'crema', 'filtri solari', True),
    ('A-Derma Dermalibour+ Cica crema riparatrice 50 ml', ['AQUA', 'GLYCERIN', 'ZINC SULFATE', 'COPPER SULFATE'], 'crema', 'centella', False),
    ('Uriage Hyseac 3 Regul+ Cica', ['AQUA', 'GLYCOLIC ACID'], 'crema', 'centella', False),
    ('COSRX Cica crema lenitiva 50 ml', None, 'crema', 'centella', True),       # senza INCI vale il nome
    ('Purito Centella Unscented Serum', ['WATER', 'CENTELLA ASIATICA EXTRACT'], 'siero', 'centella', True),
]


def main():
    sbagli = 0
    for tit, inci, pas, attivo, atteso in CASI:
        att = traduci.attivi_veri(I.attivi(tit, inci), pas, tit)
        avuto = any(x['nome'] == attivo for x in att)
        if avuto != atteso:
            sbagli += 1
            print(f'✗ {tit!r}: «{attivo}» atteso {atteso}, avuto {avuto}')
    print(f'attivi: {len(CASI) - sbagli}/{len(CASI)} casi giusti')
    return 1 if sbagli else 0


if __name__ == '__main__':
    sys.exit(main())
