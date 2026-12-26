"""Le offerte che non vanno messe sulla scheda di un altro prodotto (26/12/2026, scelta 167): prima un solare con la protezione
diversa e una ricarica facevano il prezzo del prodotto intero (Vichy Collagen Specialist SPF 50 a 27,15 €, il prezzo di un'altra
crema senza filtro; Caudalie Resveratrol-Lift siero a 35,90 €, il prezzo della ricarica). E chi sta in entrano_sempre.json non
diventa un'offerta di una scheda di Liki24 che sul sito non c'è (scelta 168). Se un caso torna sbagliato il giro si ferma."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import al_sito


def s(titolo, passaggio='crema', spf=None, forma='crema o fluido', gtin=None, negozio='Top Farmacia', i='x-1', marca='Vichy', misura=50.0):
    return {'id': i, 'marca': marca, 'titolo': titolo, 'nome': titolo, 'passaggio': passaggio, 'spf': spf, 'forma': forma, 'gtin': gtin, 'negozio': negozio,
            'prezzo': 20.0, 'link': 'https://esempio.it/' + i, 'misura': {'valore': misura, 'unita': 'ml'}, 'pezzi': None}


SOLARE = [
    (s('Anthelios SPF 50', 'spf', 50), s('Anthelios SPF 30', 'spf', 30), True),
    (s('Mineral 89 crema SPF 50', 'spf', 50), s('Mineral 89 crema leggera'), True),
    (s('Anthelios fluido colorato', 'spf', 50, 'colorata'), s('Anthelios fluido', 'spf', 50), True),
    (s('Anthelios fluido SPF 50+', 'spf', 50), s('Anthelios fluido SPF 50', 'spf', 50), False),
    (s('Heliocare Sensation SPF 50', 'spf', 50), s('Heliocare Sensation', 'spf'), False),  # non dice quanto: non si sa
    (s('Mineral 89 crema'), s('Mineral 89 crema leggera'), False),
]
RICARICHE = [
    (s('Resveratrol siero ricarica 30 ml', gtin='2'), s('Resveratrol siero 30 ml', gtin='1'), True),
    (s('Effaclar gel refill 400 ml'), s('Effaclar gel 400 ml', gtin='1'), True),
    (s('Resveratrol siero ricarica', gtin='1'), s('Resveratrol siero', gtin='1'), False),  # lo stesso codice: e lo stesso prodotto
    (s('Resveratrol siero', gtin='2'), s('Resveratrol siero', gtin='1'), False),
    (s('Siero in flacone ricaricabile', gtin='2'), s('Siero', gtin='1'), False),
]


def main():
    casi = [('solare', a, b, x, al_sito.altro_solare(a, b)) for a, b, x in SOLARE] + [('ricarica', a, b, x, al_sito.ricarica_di_altro(a, b)) for a, b, x in RICARICHE]
    # la scheda scelta resta sua quando il gemello di Liki24 non è online; quando è online ci va come offerta
    prima = dict(al_sito.ENTRANO), al_sito.DEC_NEGOZI
    al_sito.ENTRANO.update(entrano={'tf-1': {}}, offerta_di={})
    al_sito.DEC_NEGOZI = {'topfarmacia': {'prodotti': {'tf-1': 'si'}}}
    for online, atteso in ((frozenset(), True), (frozenset({'lk-1'}), False)):
        lk, tf = s('Siero prova intensivo', gtin='9', negozio='Liki24', i='lk-1'), s('Siero prova intensivo', gtin='9', i='tf-1')
        tutte, _ = al_sito.unisci([lk], [[tf]], None, online)
        casi.append(('scelto', tf, lk, atteso, any(x['id'] == 'tf-1' for x in tutte)))
    al_sito.ENTRANO.clear()
    al_sito.ENTRANO.update(prima[0])
    al_sito.DEC_NEGOZI = prima[1]
    sbagli = [c for c in casi if bool(c[3]) != bool(c[4])]
    for che, a, b, atteso, avuto in sbagli:
        print(f"✗ {che}: {a['titolo']!r} su {b['titolo']!r}: atteso {atteso}, avuto {avuto}")
    print(f'offerte: {len(casi) - len(sbagli)}/{len(casi)} casi giusti')
    return 1 if sbagli else 0


if __name__ == '__main__':
    sys.exit(main())
