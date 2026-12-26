"""GLI ARRICCHIMENTI APPROVATI NON SI PERDONO (27/12/2026): se D1 non risponde si riprova, poi vale l'ultima copia buona, e senza
copia ci si ferma. Prima un errore di rete toglieva in silenzio gli INCI approvati a centinaia di prodotti. Niente rete qui."""
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import fonti

RIGHE = [{'prodotto': 'lk-1', 'campo': 'inci', 'valore': 'AQUA, GLYCERIN', 'fonte': 'https://esempio.example'}]
male = []


def rotto():
    raise RuntimeError('wrangler: finto')


with tempfile.TemporaryDirectory() as d:
    copia = Path(d) / 'copia.json'
    # 1. senza copia e senza D1 ci si ferma
    try:
        fonti.arricchimenti_approvati(rotto, copia, 0)
        male.append('senza D1 e senza copia non si è fermato')
    except RuntimeError:
        pass
    # 2. al secondo tentativo risponde
    volte = []

    def alla_seconda():
        volte.append(1)
        if len(volte) < 2:
            raise RuntimeError('finto')
        return RIGHE
    if 'lk-1' not in fonti.arricchimenti_approvati(alla_seconda, copia, 0) or not copia.exists():
        male.append('non ha riprovato o non ha salvato la copia')
    # 3. e 4. D1 rotto, o vuoto: vale la copia
    for nome, f in (('rotto', rotto), ('vuoto', lambda: [])):
        if fonti.arricchimenti_approvati(f, copia, 0).get('lk-1', {}).get('inci', {}).get('valore') != 'AQUA, GLYCERIN':
            male.append(f'con D1 {nome} non ha usato la copia')
if male:
    sys.exit('\n'.join(male))
print('arricchimenti: 4 casi giusti')
