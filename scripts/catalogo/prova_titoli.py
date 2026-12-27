#!/usr/bin/env python3
"""I TITOLI DOPPI E TROPPO LUNGHI (19/12/2026, scelta 92 del PO: «sistemare i titoli doppi e troppo lunghi»).

97 titoli erano doppi dentro la stessa marca anche dopo il tipo aggiunto (due «Ultra Facial Crema» di Kiehl's, la crema
e il gel; «Numbuzin N.5+ … Maschera» da 1 e da 5 pezzi), 155 passavano le 6 parole («Siero illuminante con centella
asiatica e vitamina C»), e le parentesi portavano commenti («New Verison of No.3 Porcelain…») e confezioni («(10ea)»).
Le regole stanno in titoli.py: parti_del_nome (confezioni, parentesi, anno della versione), la linea dopo «SPF», la
lettera dopo un nome, la dose in coda, e rifinisci (accorciare i lunghi, distinguere i doppi con le parole del nome).

Tre gruppi di casi: le parti del nome, i titoli di un prodotto, i titoli accanto a quelli della stessa marca.
I titoli di un prodotto leggono il vocabolario (feeds-out/vocabolario.json), come il catalogo del mattino.

Uso: python3 scripts/catalogo/prova_titoli.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import titoli

# nome del negozio senza marca → (nome per il titolo, confezione in italiano, variante)
PARTI = [
    ('Dr. Mask Cica Pack, 5pcs', ('Dr. Mask Cica Pack', '5 pezzi', None)),
    ('360º Shot PDRN Glowing Eye Patch 6 Pairs', ('360º Shot PDRN Glowing Eye Patch', '6 paia', None)),
    ('Curel Intensive Moisture Care Moisture Repair Sheet Mask (10ea)', ('Curel Intensive Moisture Care Moisture Repair Sheet Mask', '10 pezzi', None)),
    ('Waterfull Tone-Up Sun Cream (Pink) SPF50+ PA++++', ('Waterfull Tone-Up Sun Cream SPF50+ PA++++', None, 'Pink')),
    ('No.3 Bifida Bakuchiol Zero Pore Serum (New Verison of No.3 Skin Softening Serum)', ('No.3 Bifida Bakuchiol Zero Pore Serum', None, None)),
    ('Madeca Cream Time Reverse (Season7)', ('Madeca Cream Time Reverse', None, None)),
    ('Pore Cleansing Oil Heartleaf Oil-Wash 2025 Version', ('Pore Cleansing Oil Heartleaf Oil-Wash', None, '2025 Version')),
    # la dose resta nel nome (la toglie la coda del titolo), ma è la confezione
    ('Energy 90 compresse Promo', ('Energy 90 compresse Promo', '90 compresse', None)),
    # le parentesi di soli segni sono la linea
    ('Progression (+)', ('Progression (+)', None, None)),
]

# (nome, passaggio, titolo atteso)
TITOLI = [
    ('Fluido idratante 72h con acido ialuronico e SPF50 Mineral 89', 'spf', 'Mineral 89'),
    ('Crema giorno SPF30 Hyaluron Filler', 'spf', 'Hyaluron Filler'),
    ('Biotin 900 mcg 100 compresse', 'integratore', 'Biotin 900 mcg'),
    ('Trattamenti Viso Fluido idratante 72h con acido ialuronico e SPF50 Mineral 89', 'spf', 'Mineral 89'),  # il reparto davanti al nome non conta (24/12/2026)
    ('Defence Anagenix K Shampoo Anticaduta', 'shampoo', 'Defence Anagenix K'),
    ('No.5+ Glutathione Vitamin Concentrated Mask, 5pc', 'maschera', 'N.5+ Glutathione Vitamin Concentrated'),
]


def voce(marca, nome, passaggio, titolo, sottotitolo='', a_mano=False):
    return {'marca': marca, 'nome': nome, 'passaggio': passaggio, 'titolo': titolo, 'sottotitolo': sottotitolo, 'a_mano': a_mano}


# un gruppo di voci della stessa marca → i titoli attesi, nello stesso ordine (e, se c'è, il sottotitolo atteso)
CATALOGO = [
    # la confezione distingue la stessa maschera da 1 e da 5 pezzi
    ([voce('Numbuzin', 'No.5+ Glutathione Vitamin Concentrated Mask, 1pc', 'maschera', 'N.5+ Glutathione Vitamin Concentrated'),
      voce('Numbuzin', 'No.5+ Glutathione Vitamin Concentrated Mask, 5pc', 'maschera', 'N.5+ Glutathione Vitamin Concentrated')],
     ['N.5+ Glutathione Vitamin Concentrated, 1 pezzo', 'N.5+ Glutathione Vitamin Concentrated, 5 pezzi']),
    # la forma: la crema, la crema gel e il detergente di Kiehl's
    ([voce("Kiehl's", 'Ultra Facial Cream Crema Viso Idratante Con Effetto 72h* Per Tutti I Tipi Di Pelle', 'crema', 'Ultra Facial'),
      voce("Kiehl's", 'Ultra Facial Oil-Free Gel Cream Crema Idratante E Rinfrescante In Gel', 'crema', 'Ultra Facial'),
      voce("Kiehl's", 'Ultra Facial Cleanser Gel Detergente Viso Con Ph Delicato', 'detergente', 'Ultra Facial')],
     ['Ultra Facial Crema', 'Ultra Facial Crema gel', 'Ultra Facial Detergente']),
    # gli occhi: la crema contorno occhi non è la crema viso
    ([voce('Rilastil', 'Hydrotenseur - Crema Antirughe Ristrutturante', 'crema', 'Hydrotenseur'),
      voce('Rilastil', 'Hydrotenseur - Crema Contorno Occhi Antirughe Ristrutturante', 'contorno occhi', 'Hydrotenseur')],
     ['Hydrotenseur Crema', 'Hydrotenseur Contorno occhi']),
    # la sigla dell'attivo accanto al titolo
    ([voce('Bakel', 'AHA Solution, Fluido Viso Esfoliante Per Tutti I Tipi Di Pelle', 'esfoliante', 'Solution'),
      voce('Bakel', 'BHA Solution, Fluido Viso Esfoliante Per Tutti I Tipi Di Pelle', 'esfoliante', 'Solution')],
     ['AHA Solution Esfoliante', 'BHA Solution Esfoliante']),
    # uomo e donna
    ([voce('Crescina', 'Isofol Neo-Mito Donna 30 Compresse', 'integratore', 'Isofol Neo-Mito'),
      voce('Crescina', 'Isofol Neo-Mito Uomo 30 Compresse', 'integratore', 'Isofol Neo-Mito')],
     ['Isofol Neo-Mito Integratore Donna', 'Isofol Neo-Mito Integratore Uomo']),
    # la variante fra parentesi
    ([voce("d'Alba", 'Waterfull Tone-Up Sun Cream (Cover Beige 21) SPF50+ PA++++', 'spf', 'Waterfull Tone-Up'),
      voce("d'Alba", 'Waterfull Tone-Up Sun Cream (Pink) SPF50+ PA++++', 'spf', 'Waterfull Tone-Up')],
     ['Waterfull Tone-Up Solare, Cover Beige 21', 'Waterfull Tone-Up Solare, Pink']),
    # l'SPF, senza il tipo quando il titolo passerebbe le 6 parole
    ([voce('Sisley', 'Creme Solari Viso Super Soin Solaire Visage SPF 30', 'spf', 'Super Soin Solaire Visage'),
      voce('Sisley', 'Super Soin Solaire Visage Spf 50+', 'spf', 'Super Soin Solaire Visage')],
     ['Super Soin Solaire Visage SPF 30', 'Super Soin Solaire Visage SPF 50+']),
    # lo stesso prodotto in due negozi resta doppio: una qualifica che solo uno dice non lo fa diventare due prodotti
    ([voce('Rilastil', 'Acnestil - Gel Detergente Purificante per Pelle Acneica', 'detergente', 'Acnestil'),
      voce('Rilastil', 'Acnestil gel detergente', 'detergente', 'Acnestil')],
     ['Acnestil Detergente', 'Acnestil Detergente']),
    # i lunghi: il titolo prima del complemento, il resto davanti al sottotitolo
    ([voce('Beauty of Joseon', 'Siero illuminante con centella asiatica e vitamina C', 'siero', 'Siero illuminante con centella asiatica e vitamina C',
           'Per le macchie e i segni del tempo')],
     ['Siero illuminante'], ['Con centella asiatica e vitamina C, per le macchie e i segni del tempo']),
    # «Nome, Descrizione» del negozio 50 ml
    ([voce('Skin1004', 'Centella Ampoule, Siero Viso Lenitivo Per Pelli Sensibili', 'siero', 'Centella Ampoule, Siero Viso Lenitivo Per Pelli Sensibili',
           'Per i rossori')],
     ['Centella Ampoule'], ['Siero viso lenitivo per pelli sensibili, per i rossori']),
    # la linea in fondo alla descrizione resta col titolo
    ([voce('La Roche-Posay', 'Gel micro-esfoliante contro le macchie pigmentarie Mela B3', 'esfoliante',
           'Gel micro-esfoliante contro le macchie pigmentarie Mela B3', 'Per le macchie e la barriera della pelle')],
     ['Gel micro-esfoliante Mela B3'], ['Contro le macchie pigmentarie, per le macchie e la barriera della pelle']),
    # due lunghi che vorrebbero lo stesso titolo corto restano lunghi tutti e due
    ([voce('ISDIN', "Crema idratante all'acido ialuronico per pelli grasse ceutics", 'crema', "Crema idratante all'acido ialuronico per pelli grasse ceutics"),
      voce('ISDIN', 'Crema idratante con acido ialuronico per pelli normali ceutics', 'crema', 'Crema idratante con acido ialuronico per pelli normali ceutics')],
     ["Crema idratante all'acido ialuronico per pelli grasse ceutics", 'Crema idratante con acido ialuronico per pelli normali ceutics']),
    # il sottotitolo scritto a mano non si tocca, e il titolo resta
    ([voce('Beauty of Joseon', 'Siero illuminante con centella asiatica e vitamina C', 'siero', 'Siero illuminante con centella asiatica e vitamina C',
           'Scritto a mano', a_mano=True)],
     ['Siero illuminante con centella asiatica e vitamina C'], ['Scritto a mano']),
]

# Sabina: reparto + nome originale + descrizione in italiano (24/12/2026)
SABINA = [
    ('Trattamenti Viso Skin Caviar Luxe Sleep Mask Maschera notte rassodante e liftante', ('Skin Caviar Luxe Sleep Mask', 'Maschera notte rassodante e liftante')),
    ('Trattamenti Viso Uomo um Soin de Rasage Trattamento di rasatura', ('Soin de Rasage', 'Trattamento di rasatura')),
    ('Trattamenti Occhi Masque Contour Des Yeux', ('Masque Contour Des Yeux', '')),
    ('Trattamenti Viso Retinol + Hpr Ceramide Capsules Siero levigante antirughe', ('Retinol + HPR Ceramide Capsules', 'Siero levigante antirughe')),
    ('Trattamenti Viso Niacinamide Peptides Siero con niacinamide al 10% con peptidi e Nag', ('Niacinamide Peptides', 'Siero con niacinamide al 10% con peptidi e NAG')),
    ('Skin Caviar Crema Skin Caviar Luxe Sheer Crema rassodante per il viso', ('Skin Caviar Luxe Sheer', 'Crema rassodante per il viso')),
    ('Trattamenti Viso Double Serum', ('Double Serum', '')),
    ('Trattamento dei capelli L\'Huile Originale Olio sublimatico versatile, senza risciacquo', ("L'Huile Originale", 'Olio sublimatico versatile, senza risciacquo')),
]

sbagli, n = 0, 0
for nome, atteso in SABINA:
    n += 1
    if titoli.nome_sabina(nome) != atteso:
        sbagli += 1
        print(f'✗ Sabina: «{nome}» → {titoli.nome_sabina(nome)}, atteso {atteso}')
for nome, atteso in PARTI:
    n += 1
    if titoli.parti_del_nome(nome) != atteso:
        sbagli += 1
        print(f'✗ parti: «{nome}» → {titoli.parti_del_nome(nome)}, atteso {atteso}')
for nome, pas, atteso in TITOLI:
    n += 1
    t = titoli.titolo_e_sottotitolo(nome, {'passaggio': pas, 'attivi': [], 'lavoro': []})[0]
    if t != atteso:
        sbagli += 1
        print(f'✗ titolo: «{nome}» → «{t}», atteso «{atteso}»')
for caso in CATALOGO:
    voci, attesi = caso[0], caso[1]
    sotto = caso[2] if len(caso) > 2 else None
    n += 1
    fuori = titoli.rifinisci(voci)
    if [t for t, _ in fuori] != attesi or (sotto is not None and [s for _, s in fuori] != sotto):
        sbagli += 1
        print(f'✗ catalogo: {[v["nome"] for v in voci]}\n    → {fuori}\n    atteso {attesi} {sotto or ""}')
# i prodotti per capelli non sono per la pelle (27/12/2026): (sottotitolo, sottotipo, titolo) → atteso
CAPELLI = [
    (('Crema con acido lattico e pantenolo per i rossori', 'balsamo', 'Chin Cres'), 'Balsamo per capelli con acido lattico e pantenolo'),
    (('Per i segni del tempo', 'maschera', 'Maschera rinforzante'), 'Maschera per capelli'),
    (("Maschera con acido ialuronico e vitamina E per la barriera della pelle e l'idratazione", 'maschera', 'N.8 Moisture'), 'Maschera per capelli con acido ialuronico e vitamina E'),
    (('Balsamo fortificante', 'balsamo', 'Bond Maintenance N.5'), 'Balsamo fortificante'),
    (('Lozione di mantenimento stimolazione follicolare donna', 'lozione-fiale', 'Ri-crescita 1300'), 'Lozione di mantenimento stimolazione follicolare donna'),
    (('Trattamento per la cute con caffeina, per la caduta dei capelli', 'lozione-fiale', 'Serum'), 'Trattamento per la cute con caffeina, per la caduta dei capelli'),
    (('', 'balsamo', 'Balsamo Pure per capelli'), ''),
    (('', 'maschera', 'Maschera nutriente leggera'), 'Maschera per capelli'),
]
for arg, atteso in CAPELLI:
    n += 1
    if titoli.sottotitolo_capelli(*arg) != atteso:
        sbagli += 1
        print(f'✗ capelli: {arg} → «{titoli.sottotitolo_capelli(*arg)}», atteso «{atteso}»')
print(f'titoli: {n - sbagli}/{n} casi giusti')
sys.exit(1 if sbagli else 0)
