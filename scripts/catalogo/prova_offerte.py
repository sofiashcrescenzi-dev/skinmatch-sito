"""Le offerte che non vanno messe sulla scheda di un altro prodotto (26/12/2026, scelta 167): prima un solare con la protezione
diversa e una ricarica facevano il prezzo del prodotto intero (Vichy Collagen Specialist SPF 50 a 27,15 €, il prezzo di un'altra
crema senza filtro; Caudalie Resveratrol-Lift siero a 35,90 €, il prezzo della ricarica). E chi sta in entrano_sempre.json non
diventa un'offerta di una scheda di Liki24 che sul sito non c'è (scelta 168). Se un caso torna sbagliato il giro si ferma.
Due codici a barre diversi: l'offerta entra solo con la stessa misura e lo stesso tipo (al_sito.altro_prodotto)."""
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


def c(titolo, gtin, passaggio='crema', spf=None, misura=None, pezzi=None):
    """Un prodotto vero come sta nelle schede dei negozi: titolo, codice, e la misura se il negozio la dà a parte."""
    return {'titolo': titolo, 'gtin': gtin, 'passaggio': passaggio, 'spf': spf, 'forma': None, 'pezzi': pezzi,
            'misura': {'valore': misura, 'unita': 'ml'} if misura else None}


# DUE CODICI DIVERSI (26/12/2026): coppie vere (offerta, scheda). True: è un altro prodotto e l'offerta resta fuori
CODICI = [
    (c('Clinique For Men Lozione Viso Idratante Uomo 100ml', '20714649562'), c('CLINIQUE FOR MEN ESFOLIANTE VISO 100 ML', '0020714125608', 'esfoliante'), True),
    (c('Klorane Shampoo Alla Camomilla Illumina I Capelli Biondi 200ml', '3282770149272', 'shampoo'), c('Klorane Camomilla Balsamo per capelli biondi 200ml', '3282770149319', 'balsamo e maschera capelli'), True),
    (c('Bioderma Hydrabio Légère Crema Leggera Idratante Per Pelle Normale 40ml', '3701129814307'), c('Bioderma Hydrabio Riche, crema idratante ricca, 40 ml', '3701129814338'), True),
    (c('Uriage Xemose Olio Detergente Lenitivo 500ml', '1', 'detergente'), c('Uriage Xemose Olio Balsamo Lenitivo 500ml', '2'), True),
    (c('Vichy Minéral 89 Crema Leggera 50ml', '1'), c('Crema idratante intensiva 72H Mineral 89, 40 ml, Vichy', '2'), True),
    (c('Svr Sebiaclear Ampoule Flash 30ml', '1', 'siero'), c('SVR Sebiaclear Ampoule Flash 30 ml + Gel Moussant 400 ml con sconto 80%, 30 ml + 400 ml, SVR', '2', 'siero', misura=30), True),
    (c('Cosrx Master Patch Basic 36 pcs 36 X, Cerotto Aree Sensibili', '8809598454736', 'cerotti'), c('Cosrx Master Patch Basic, cerotti per eczema, 90 pezzi', '8809598454743', 'cerotti', pezzi=90), True),
    (c('Eucerin Hyaluron-Filler Siero Epigenetico', '1', 'siero'), c('Eucerin Hyaluron-Filler + Longevity Siero Epigenetico, 30 ml', '2', 'siero'), True),  # la misura non si legge
    (c('Heliocare 360 Gel Oil Free Spf50 50ml', '1', 'spf', 50), c('Heliocare 360 Gel Oil-Free SPF50 Bronzo, 50 ml, Cantabria Labs', '2', 'spf', 50), True),
    (c('Eucerin Hyaluron Filler Crema Contorno Occhi 15ml', '1', 'contorno occhi'), c('EUCERIN Anti-Age Hyaluron-Filler+Elasticity Eye 15 ml', '2', 'spf', 20), True),
    (c('Vichy Liftactiv Collagen Specialist 16 Bonding Serum siero anti-età 15ml', '1', 'siero'), c('Vichy Liftactiv Collagen Specialist 16, siero per gli occhi, 15 ml', '2', 'contorno occhi'), True),
    (c('Eucerin Hyaluron Filler Crema Notte 50ml', '1'), c('Eucerin Hyaluron Filler + Elasticity, crema notte rassodante antirughe con tiamidolo, 50 ml', '2'), True),
    (c('OLAPLEX Shampoo NO.4 Fine 250 ml', '1', 'shampoo'), c('Olaplex No. 4, Shampoo intensivo ristrutturante per capelli, 250 ml', '2', 'shampoo'), True),
    (c('Vichy Specifico Neovadiol Redensifying Revitalizing Night Cream 50ml', '1'), c('Vichy Neovadiol - Crema Giorno Anti Età Ridensificante Liftante PS, 50ml', '2'), True),
    (c('Filorga Time Filler 5 Xp Creme Crema-gel 50ml', '1'), c('Filorga Time Filler 5XP Crema 50 ml', '2'), True),
    (c('Vichy Liftactiv Collagen Specialist 16 Siero Occhi 15ml', '1', 'contorno occhi'), c('Vichy Liftactiv Collagen Specialist 16 Crema Occhi Idratante 15ml', '2', 'contorno occhi'), True),
    # lo stesso prodotto con due codici: restano uniti
    (c('COSRX Advanced Snail 96 Mucin Power Essence, 100ml', '8809598453272', 'siero'), c('COSRX Advanced Snail 96 Mucin Power Essence, 100 ml', '8809416470009', 'siero'), False),
    (c('ROUND LAB 1025 Dokdo Cream, 80ml', '1'), c('Round Lab 1025 Dokdo Cream, 80 ml', '2'), False),
    (c('La Roche-Posay Cicaplast Baume B5+ 40 ml', '1'), c('Cicaplast - Baume B5 Crema Lenitiva, 40 ml, La Roche-Posay', '2'), False),
    (c('Bariederm Cica Gel nettoy200ml', '1'), c('Uriage Bariéderm - Cica-Gel Detergente, 200ml', '2', 'detergente'), False),
    (c('Skinceuticals Ultra Facial Uv Defense Spf 50+ Crema Solare Idratante 30ml', '1', 'spf', 50), c('SkinCeuticals Ultra Facial Defence SPF 50 30ml', '2', 'spf', 50), False),
    (c('La Roche-posay Hyalu B5 Contorno Occhi Anti-rughe Rimpolpante 15ml', '1', 'contorno occhi'), c('La Roche-Posay Hyalu B5, siero occhi antirughe, 15 ml', '2', 'contorno occhi'), False),
    (c('Nioxin System 4 Shampoo 300 ml', '1', 'shampoo'), c('Nioxin System 4 Scalp + Hair Shampoo, shampoo per rinforzare i capelli colorati, 300 ml', '2', 'shampoo'), False),
    (c('Olaplex No.7 Bonding Oil Olio Riparatore Capelli 30ml', '1'), c('Olio per capelli Olaplex No 7 Bonding Oil, 30 ml, Olaplex', '2'), False),
    (c('Clinique For Men Scrub viso 100ml', '020714125608', 'esfoliante'), c('CLINIQUE FOR MEN ESFOLIANTE VISO 100 ML', '0020714125608', 'esfoliante'), False),  # è lo stesso codice
    (c('Siero senza codice 30 ml', None), c('Crema 50 ml', '1'), False),  # senza uno dei due codici valgono le regole di prima
]


def main():
    casi = [('solare', a, b, x, al_sito.altro_solare(a, b)) for a, b, x in SOLARE] + [('ricarica', a, b, x, al_sito.ricarica_di_altro(a, b)) for a, b, x in RICARICHE]
    casi += [('codice diverso', a, b, x, al_sito.altro_prodotto(a, b) is not None) for a, b, x in CODICI]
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
