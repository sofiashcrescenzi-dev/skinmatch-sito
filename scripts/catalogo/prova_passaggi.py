#!/usr/bin/env python3
"""I PASSAGGI GIÀ SBAGLIATI UNA VOLTA: COSMETICI FINITI FRA GLI INTEGRATORI (13/12/2026, S10 della strategia sull'integrazione).

La parola «capsule» bastava a fare un integratore. Erano integratori tre d'Alba (una crema, un olio struccante, una maschera
idrogel), il solare Madeca Derma Shield SPF50+, le Capsule Cream di Round Lab e Klairs, la Capsule Bubble Mask di numbuzin e
le capsule Darphin ed Elizabeth Arden, che si aprono e si stendono sul viso. La regola: le forme dei cosmetici, anche in
inglese, escludono l'integratore (traduci.PASSAGGI); le capsule di una marca che non è d'integrazione, con una descrizione
da cosmetico e senza mai «integratore» o «assumere», sono un siero (traduci.capsule_da_applicare). Gli integratori veri
restano integratori, anche New Nordic Pigment Clear e il «Pesce Light» di Solgar (perle di olio di pesce).

Anche i bisogni che un prodotto serve da solo (S7): un ferro è solo per il ferro, un calcio con la vitamina D solo per le
ossa, un olio di pesce solo per gli omega-3.

Un caso = (titolo, descrizione, segmento della marca, passaggio atteso, integrazione attesa o None se non conta).
Bloccante come prova_esclusi.py: la gira aggiorna.py prima delle schede.

Uso: python3 scripts/catalogo/prova_passaggi.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import traduci

CASI = [
    # i cosmetici coreani con «Capsule» nel nome
    ("d'Alba Vita Toning Capsule Cream (TUBE), 55g", 'Crema tonificante con vitamine.', 'K-beauty', 'crema', None),
    ("d'Alba Vita Toning Capsule Cleansing Oil, 150ml", 'Olio detergente.', 'K-beauty', 'detergente', None),
    ("d'Alba Signature Vita Capsule Anti-Aging Collagen Hydrogel Mask 8 Shape, 44g 2ea", '', 'K-beauty', 'maschera', None),
    ('CENTELLIAN 24 Madeca Derma Shield Vital Capsule Sun Essence (OTC) SPF50+ PA++++, 40ml', '', 'K-beauty', 'spf', None),
    ('numbuzin No.5 Radiance Boosting Capsule Bubble Mask, 85ml', '', 'K-beauty', 'maschera', None),
    ('ROUND LAB Vita Niacinamide Glow Capsule Cream 50ml', '', 'K-beauty', 'crema', None),
    ('Dear, Klairs Rich Moist Barrier Capsule Cream 80g', '', 'K-beauty', 'crema', None),
    # le capsule da stendere sul viso
    ('Darphin Éclat Sublime Vitality Booster Capsules, 60 capsule', 'Ogni capsula contiene provitamine C ed E. Arricchita con olio di rosa canina. '
     'Non comedogenico.', 'Premium e lusso', 'siero', None),
    ('Darphin Eclat Sublime Wrinkle Corrective Retinol capsule antietà', 'Un prezioso trattamento in capsule per viso e collo. Olio setoso al retinolo.',
     'Premium e lusso', 'siero', None),
    ('Elizabeth arden Advanced Ceramide Light Capsule 30 cps', 'Questo siero ultraleggero rafforza la barriera cutanea.', 'Premium e lusso', 'siero', None),
    # gli integratori veri restano integratori
    ('Heliocare 360 Capsule, 30 Capsule', 'Fornisce fotoprotezione interna (IN), coadiuvante della protezione topica (OUT).', 'Medicale premium',
     'integratore', None),
    ('Sunisdin capsule 30 capsule', 'Acquista Sunisdin capsule 30 capsule su Clubfarma.', 'Medicale premium', 'integratore', None),
    ('SVR SEBIACLEAR PURE 30 CAPSULE', 'Combina zinco, selenio, ortica e ceppi probiotici. Questo integratore alimentare è facile da usare.',
     'Dermocosmesi da farmacia', 'integratore', None),
    ('SKIN-CARE Pigment Clear Compresse 60 pz', 'Gli integratori alimentari non sostituiscono una dieta varia.', 'Integrazione', 'integratore', None),
    ('Pesce Light Super Concentrated Solgar 30 Perle', 'Omega 3 doppio concentrato. Una capsula contiene 700 mg, di cui 360 mg di EPA e 240 mg di DHA. '
     'Mantengono l\'aspetto giovane ed elastico della pelle.', 'Integrazione', 'integratore', ['omega-3']),
    ('Melatonina Liquida 1mg/0,5ml Pierpaoli 30 ml', '', 'Integrazione', 'integratore', ['sonno']),
    ('Zreen Vitamina d3 2000 15 ml', '', 'Integrazione', 'integratore', ['vitamina-d']),
    ('Bios Line D3 2000 Vegetale Principium 50ml', '', 'Integrazione', 'integratore', ['vitamina-d']),
    # chi dice «integratore» nel titolo resta integratore anche con «cream» nel gusto; un siero alla B12 non è un integratore
    ('Named Sport Star Whey cookies&cream Integratore Alimentare 750g', '', 'Integrazione', 'integratore', None),
    ('Nacomi Next Level Vitamina B12 0,1%, 30 ml', '', 'K-beauty', None, None),
    # S7: il ferro e il calcio con la vitamina D, ciascuno solo per il suo bisogno
    ('Floradix Ferro E Vitamine Integratore Ferro 250ml', 'Contribuisce alla riduzione della stanchezza e dell\'affaticamento.', 'Integrazione',
     'integratore', ['ferro']),
    ('Sideral Oro Integratore Vitamine E Ferro 20 Stick', '', 'Integrazione', 'integratore', ['ferro']),
    ('Vita Act Calcio+vitamina D 60 Compresse', '', 'Integrazione', 'integratore', ['ossa']),
    ('Metagenics Caldyn Integratore Alimentare Con Calcio Magnesio Vitamine K2 E D Ed Edulcorante 21 Bustine', '', 'Integrazione', 'integratore', ['ossa']),
    ('Nutriva Vegan D3 2000 Ui Integratore Ossa 60 Compresse Masticabili', '', 'Integrazione', 'integratore', ['vitamina-d']),
    # i gel e le creme schiumogeni sono detergenti anche senza la parola «detergente» (1/1/2027: stavano fra le creme)
    ('Gel schiumogeno attivo per pelle mista, grassa e acneica Sebium, 400 ml, Bioderma', '', 'Dermocosmesi da farmacia', 'detergente', None),
    ('Bioderma Sebium Gel moussant 200ml', '', 'Dermocosmesi da farmacia', 'detergente', None),
    ('La Roche Posay Effaclar Gel Schiumogeno Purificante 200ml', '', 'Dermocosmesi da farmacia', 'detergente', None),
    ('Sesderma Salises, crema schiumogena per la pulizia del viso, senza sapone, 250 ml', '', 'Medicale premium', 'detergente', None),
    # le confezioni doppie col siero restano sieri, le maschere maschere, lo shampoo shampoo, la barba barba
    ('SVR Sebiaclear Ampoule Flash 30 ml + Gel Moussant 400 ml con sconto 80%, 30 ml + 400 ml, SVR', '', 'Dermocosmesi da farmacia', 'siero', None),
    ('Gel schiumogeno anti-imperfezioni CeraVe 236 ml + Siero anti-segni al retinolo 30 ml', '', 'Dermocosmesi da farmacia', 'siero', None),
    ('Maschera schiumogena purificante viso 75 ml', '', 'Dermocosmesi da farmacia', 'maschera', None),
    ('Shampoo schiumogeno delicato 200 ml', '', 'Dermocosmesi da farmacia', 'shampoo', None),
    ('Crema da barba schiumogena 150 ml', '', 'Dermocosmesi da farmacia', 'barba', None),
    # un gel e una crema qualunque restano creme, anche se la descrizione nomina gli schiumogeni
    ('Effaclar Gel idratante opacizzante 40 ml', '', 'Dermocosmesi da farmacia', 'crema', None),
    ('Cicaplast 40 ml', 'Crema lenitiva per pelli sensibili, senza tensioattivi schiumogeni.', 'Dermocosmesi da farmacia', 'crema', None),
]


def main():
    sbagli = 0
    for tit, desc, seg, pas, integ in CASI:
        s = traduci.scheda({'id': 'prova', 'negozio': 'prova', 'marca': 'Prova', 'titolo': tit, 'descrizione': desc, 'prezzo': 10}, segmento=seg)
        if s['passaggio'] != pas:
            sbagli += 1
            print(f'✗ {tit!r}: passaggio atteso {pas}, avuto {s["passaggio"]}')
        elif integ is not None and s.get('integrazione') != integ:
            sbagli += 1
            print(f'✗ {tit!r}: integrazione attesa {integ}, avuta {s.get("integrazione")}')
    print(f'passaggi: {len(CASI) - sbagli}/{len(CASI)} casi giusti')
    return 1 if sbagli else 0


if __name__ == '__main__':
    sys.exit(main())
