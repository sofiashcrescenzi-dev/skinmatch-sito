#!/usr/bin/env python3
"""GLI ATTIVI GIA SBAGLIATI UNA VOLTA (5/12/2026, segnalazione 78 di Zeno, sì del PO).

- «filtri solari»: il biossido di titanio e l'ossido di zinco fanno anche da colorante o da strato protettivo. Su 20
  prodotti senza SPF (Cicaplast, Dermalibour+, tre contorno occhi, il Crystal Retinal 10 Night di Medik8) l'attivo
  faceva credere che proteggessero dal sole. Resta solo se il prodotto dichiara un SPF o e un solare.
- «centella»: «Cica» nel nome la faceva comparire anche dove l'INCI intero non ce l'ha (Dermalibour+ di A-Derma, Hyseac
  3 Regul+ di Uriage). Dal nome solo se l'INCI manca, come il retinolo e il pantenolo (segnalazione 51).
- GLI INTEGRATORI (13/12/2026, S10): il vocabolario della pelle non riconosceva melatonina, magnesio, zinco nei sali
  alimentari, selenio, vitamine B6, B12, D e K, EPA, DHA, ferro e calcio (51 integratori su 121 senza attivi). Ora sì, ma
  senza gli eccipienti (magnesio stearato, calcio fosfato come agente di carica, ossidi di ferro) e senza i nomi che il
  testo cita per un altro nutriente («la vitamina C accresce l'assorbimento del ferro»). I casi sono testi veri dei negozi.
- GLI ACIDI IN TRACCIA (19/12/2026, regola approvata da Federico e da Sofia): un acido esfoliante dopo il primo conservante
  non è un attivo (inci.py, acidi_in_traccia). La Ultra Facial Cream di Kiehl's sembrava una crema all'acido salicilico.
  Restano attivi se il titolo li dichiara (CeraVe SA), se hanno la percentuale o se un arricchimento approvato li elenca.
Bloccante come prova_esclusi.py: la gira aggiorna.py prima delle schede.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import inci as I
import allergeni
import traduci

# «BHA» in un elenco è il butilidrossianisolo, un antiossidante; nel titolo o vicino ad AHA e PHA è l'acido salicilico (26/12/2026)
CON_BHA = ['AQUA', 'OCTYLDODECANOL', 'GLYCERIN', 'CERAMIDE 3', 'TOCOPHEROL', 'TRIETHYL CITRATE', 'BHA', 'UNDECYLENOYL GLYCINE']
BIOSSIDO = ['AQUA', 'GLYCERIN', 'TITANIUM DIOXIDE', 'ZINC OXIDE', 'PANTHENOL']
CASI = [
    # (titolo, inci, passaggio, attivo, atteso)
    ('Ceramol 311 Olio Detergente viso 400 ml', CON_BHA, 'detergente', 'acido salicilico', False),
    ('Detergente viso. Ingredienti: Aqua, Glycerin, Triethyl Citrate, BHA, Undecylenoyl Glycine.', None, 'detergente', 'acido salicilico', False),
    ('Some By Mi AHA, BHA, PHA 30 Days Miracle Toner 150 ml', None, 'siero', 'acido salicilico', True),
    ('COSRX BHA Blackhead Power Liquid 100 ml', CON_BHA, 'siero', 'acido salicilico', True),
    ('La Roche-Posay Cicaplast Baume B5+ 40 ml', BIOSSIDO, 'crema', 'filtri solari', False),
    ('Medik8 Crystal Retinal 10 Night 30 ml', ['AQUA', 'RETINAL', 'TITANIUM DIOXIDE'], 'siero', 'filtri solari', False),
    ('La Roche-Posay Anthelios UVmune 400 fluido SPF50+ 50 ml', BIOSSIDO, 'spf', 'filtri solari', True),
    ('Avène Crema minerale alta protezione SPF 50+ 50 ml', BIOSSIDO, 'crema', 'filtri solari', True),
    ('A-Derma Dermalibour+ Cica crema riparatrice 50 ml', ['AQUA', 'GLYCERIN', 'ZINC SULFATE', 'COPPER SULFATE'], 'crema', 'centella', False),
    ('Uriage Hyseac 3 Regul+ Cica', ['AQUA', 'GLYCOLIC ACID'], 'crema', 'centella', False),
    ('COSRX Cica crema lenitiva 50 ml', None, 'crema', 'centella', True),       # senza INCI vale il nome
    ('Purito Centella Unscented Serum', ['WATER', 'CENTELLA ASIATICA EXTRACT'], 'siero', 'centella', True),
]


# IL RETINOLO CHE NON C'È (26/12/2026): (titolo, descrizione, atteso fra gli attivi). Senza INCI, le frasi che parlano del retinolo
# per dire che manca, per confronto o come avvertenza non lo mettono nella scheda; la regola è _SENZA_RETINOLO in inci.py.
RETINOLO = [
    ('Caudalie Resveratrol-Lift, siero liftante e rassodante, 30 ml', "L'alternativa al retinolo: concentrato, 3 volte più efficace del solo retinolo*. Adatto alle pelli sensibili.", False),
    ('Avène DermAbsolu Crema 40 ml', 'Con bakuchiol, alternativa vegetale al retinolo.', False),
    ('VT Cosmetics PDRN Essence Stick Balm', "Per i prodotti contenenti acidi, retinolo o spicole, si consiglia un'applicazione graduale.", False),
    ('Murad crema occhi rigenerante', 'Peptidi avanzati e retinolo riducono visibilmente le linee sottili.', True),
    ('RoC Retinol Correxion crema', 'La sua formula combina il retinolo RoC, più efficace del retinolo tradizionale.', True),   # il confronto non cancella il retinolo vero
    ('Dr.Jart+ Prejuvenation Firming Bakuchiol Serum 50 ml', "Sensitive to retinol? Meet Bakuchiol. It's gentle enough to use twice a day.", False),
    ('Siero notte rinnovatore 30 ml', 'Con retinolo puro. Se la tua pelle è sensibile al retinolo, usalo a giorni alterni.', True),
]
# LE PERCENTUALI: (testo, attivo, percentuale attesa). «Inferiore al 2%» è un tetto: l'attivo resta, senza percentuale.
PERCENTUALI = [
    ('Contiene una concentrazione inferiore al 2% di niacinamide, che ripristina la barriera.', 'niacinamide', None),
    ('Acido ialuronico con il 6% di niacinamide. La crema notte contiene una concentrazione inferiore al 2% di niacinamide.', 'niacinamide', None),
    ('Con niacinamide meno del 5%', 'niacinamide', None),
    ('Siero con niacinamide al 10%', 'niacinamide', 10.0),
    ('Siero con almeno il 5% di niacinamide', 'niacinamide', 5.0),
    ('Crema con 0,05% di retinale', 'retinale', 0.05),
]


# GLI ACIDI IN TRACCIA: (titolo, descrizione, inci, attivo, atteso fra gli attivi[, attivi dichiarati in admin]). INCI veri.
KIEHLS = ['AQUA/WATER', 'GLYCERIN', 'DIMETHICONE', 'SQUALANE', 'SUCROSE STEARATE', 'STEARYL ALCOHOL', 'PHENOXYETHANOL', 'PERSEA GRATISSIMA OIL',
          'CETYL ALCOHOL', 'CHLORPHENESIN', 'STEARIC ACID', 'CARBOMER', 'XANTHAN GUM', 'ETHYLHEXYLGLYCERIN', 'SODIUM HYDROXIDE', 'TOCOPHEROL',
          'HYDROXYPALMITOYL SPHINGANINE', 'SALICYLIC ACID', 'HELIANTHUS ANNUUS SEED OIL', 'CITRIC ACID']
CERAVE_SA = ['AQUA / WATER', 'UREA', 'CETYL ALCOHOL', 'NIACINAMIDE', 'GLYCERIN', 'CERAMIDE NP', 'CARBOMER', 'SODIUM LACTATE', 'SALICYLIC ACID',
             'SODIUM HYDROXIDE', 'CHOLESTEROL', 'PHENOXYETHANOL', 'DISODIUM EDTA', 'CAPRYLOYL SALICYLIC ACID', 'CITRIC ACID', 'LACTIC ACID', 'ETHYLHEXYLGLYCERIN']
UREADIN = ['AQUA (WATER)', 'UREA', 'PARAFFINUM LIQUIDUM (MINERAL OIL)', 'ISOPROPYL PALMITATE', 'GLYCERYL STEARATE', 'CETYL ALCOHOL', 'DIMETHICONE',
           'ARGININE', 'PHENOXYETHANOL', 'LACTIC ACID', 'ALLANTOIN', 'PARFUM (FRAGRANCE)', 'STEARIC ACID', 'DISODIUM EDTA', 'ETHYLHEXYLGLYCERIN']
TONICO = ['AQUA', 'GLYCOLIC ACID', 'SODIUM HYDROXIDE', 'GLYCERIN', 'PHENOXYETHANOL', 'ETHYLHEXYLGLYCERIN']
VITC_CODA = ['AQUA', 'GLYCERIN', 'NIACINAMIDE', 'BUTYLENE GLYCOL', 'CETEARYL ALCOHOL', 'DIMETHICONE', 'CARBOMER', 'XANTHAN GUM', 'ALLANTOIN', 'SODIUM HYDROXIDE',
             'TOCOPHEROL', 'PHENOXYETHANOL', 'CITRIC ACID']
TRACCIA = [
    ("Kiehl's Ultra Facial Cream Crema Viso Idratante Con Effetto 72h", '', KIEHLS, 'acido salicilico', False),
    ("Kiehl's Ultra Facial Cream Crema Viso Idratante Con Effetto 72h", '', KIEHLS, 'squalano', True),   # gli altri attivi restano
    ("Kiehl's Ultra Facial Cream Crema Viso Idratante Con Effetto 72h", '', KIEHLS, 'acido salicilico', True, 'acido salicilico'),  # arricchimento
    ("Kiehl's Ultra Facial Cream Crema Viso Idratante Con Effetto 72h", 'Con acido salicilico 0,5%.', KIEHLS, 'acido salicilico', True),  # percentuale
    ("CeraVe SA Crema Levigante per Pelle Secca e Ruvida, 177 ml", '', CERAVE_SA, 'acido salicilico', True),   # prima dei conservanti, e nel titolo
    ("CeraVe SA Crema Levigante per Pelle Secca e Ruvida, 177 ml", '', CERAVE_SA, 'acido lattico', False),     # in coda, dopo il fenossietanolo
    ('Isdin Ureadin Ultra30 Crema esfoliante 50 ml', '', UREADIN, 'acido lattico', False),
    ('Isdin Ureadin Ultra30 Crema esfoliante 50 ml', '', UREADIN, 'urea', True),
    ('Tonico esfoliante al 7% di acido glicolico 100 ml', '', TONICO, 'acido glicolico', True),              # prima dei conservanti
    ('Lozione tonica AHA 100 ml', '', ['AQUA', 'GLYCERIN', 'PHENOXYETHANOL', 'LACTIC ACID'], 'acido lattico', True),  # «AHA» nel titolo
    # la vitamina C in traccia (1/1/2027): dopo il primo conservante, o solo come palmitato, protegge la formula e basta
    ('Prova Detergente Viso 200 ml', '', VITC_CODA + ['ASCORBYL GLUCOSIDE'], 'vitamina C', False),
    ('Prova Detergente Viso 200 ml', '', VITC_CODA + ['ACIDO ASCORBICO'], 'vitamina C', False),               # il nome tradotto
    ('Prova Detergente Viso 200 ml', '', VITC_CODA + ['ASCORBYL GLUCOSIDE'], 'niacinamide', True),           # gli altri attivi restano
    ('Prova Siero Vitamina C 30 ml', '', VITC_CODA + ['ASCORBYL GLUCOSIDE'], 'vitamina C', True),            # il titolo la dichiara
    ('Prova Siero Vita-C Dark Spot 30 ml', '', VITC_CODA + ['SODIUM ASCORBYL PHOSPHATE'], 'vitamina C', True),
    ('Prova Siero Viso 30 ml', 'Con vitamina C al 10%.', VITC_CODA + ['ASCORBIC ACID'], 'vitamina C', True),  # la percentuale
    ('Prova Siero Viso 30 ml', '', VITC_CODA[:3] + ['3-O-ETHYL ASCORBIC ACID'] + VITC_CODA[3:], 'vitamina C', True),  # prima dei conservanti
    ('Prova Crema Viso 50 ml', '', VITC_CODA[:3] + ['ASCORBYL PALMITATE'] + VITC_CODA[3:], 'vitamina C', False),     # il palmitato, ovunque stia
    ('Prova Crema Viso 50 ml', '', [x for x in VITC_CODA if x != 'PHENOXYETHANOL'] + ['ASCORBIL PALMITATO'], 'vitamina C', False),  # anche senza conservante
    ('Prova Crema Viso 50 ml', '', VITC_CODA[:3] + ['ASCORBYL TETRAISOPALMITATE'] + VITC_CODA[3:], 'vitamina C', True),  # un derivato vero
    # il palmitato scritto solo nella descrizione, con l'elenco tronco o senza elenco
    ('Prova Fluido Solare SPF30 50 ml', 'Contiene tocoferolo e palmitato di ascorbile.', ['ACQUA', 'DIBUTIL ADIPATO', 'SILICE'], 'vitamina C', False),
    ('Prova Fluido Solare SPF30 50 ml', 'With tocopherol and ascorbyl palmitate.', [], 'vitamina C', False),
    ('Prova Fluido Solare SPF30 50 ml', 'Con vitamina C. Contiene tocoferolo e ascorbil palmitato.', [], 'vitamina C', True),
    ('Prova Fluido Solare SPF30 50 ml', 'Contiene palmitato di ascorbile e ascorbil glucoside.', [], 'vitamina C', True),
]


# (titolo, descrizione, attivo, atteso[, attivi dichiarati in admin]): la scheda intera, come la fa il catalogo
INTEGRATORI = [
    # l'acido ascorbico messo come antiossidante non è la vitamina C che si prende (1/1/2027)
    ('IBSA Vitamina D3 1000 UI 30 film orodispersibili', 'Ingredienti: maltodestrine; antiossidanti: acido ascorbico (E 300), alfatocoferolo (E 307); '
     'emulsionanti: mono e digliceridi degli acidi grassi. Vitamina D3 25 mcg (500% VNR)', 'vitamina C', False),
    ('IBSA Vitamina D3 1000 UI 30 film orodispersibili', 'Ingredienti: maltodestrine; antiossidanti: acido ascorbico (E 300), alfatocoferolo (E 307); '
     'emulsionanti: mono e digliceridi degli acidi grassi. Vitamina D3 25 mcg (500% VNR)', 'vitamina D', True),
    ('Principium Magnesio 90 compresse', 'Ingredienti Acidificante: acido citrico; magnesio carbonato; antiossidante: acido ascorbico; aroma agrumi. '
     'Magnesio 375 mg', 'vitamina C', False),
    ('Prova Collagene 20 bustine', 'Ingredienti: collagene idrolizzato 5000 mg; vitamina C (acido L-ascorbico) 80 mg; aroma.', 'vitamina C', True),
    # il minerale vero e gli eccipienti dello stesso minerale
    ('Principium Magnesio Completo 90 compresse', 'Ingredienti: magnesio pidolato; agente di carica: cellulosa; antiagglomerante: sali di magnesio degli '
     'acidi grassi; colecalciferolo. Contenuti per 4 compresse: Magnesio 400 mg 107%', 'magnesio', True),
    ('Principium Magnesio Completo 90 compresse', 'Ingredienti: magnesio pidolato; colecalciferolo.', 'vitamina D', True),
    ('Dr. Giorgini Vitamina D Vegana Integratore Ossa 60 Pastiglie', 'Ingredienti: agente di carica: calcio fosfato bibasico, cellulosa; '
     'antiagglomerante: magnesio stearato. Vitamina D3 50 mcg (1000% VNR)', 'calcio', False),
    ('Dr. Giorgini Vitamina D Vegana Integratore Ossa 60 Pastiglie', 'Antiagglomerante: magnesio stearato. Vitamina D3 50 mcg', 'magnesio', False),
    ('Dr. Giorgini Vitamina D Vegana Integratore Ossa 60 Pastiglie', 'Vitamina D3 50 mcg (1000% VNR)', 'vitamina D', True),
    ('Collagene idrolizzato di Vita 550 mg x 200 capsule', 'Altri ingredienti: s tearato di magnesio', 'magnesio', False),
    ('Ialuronic Formula Integratore antiossidante, 30 tavolette', 'Vitamina C (L-ascorbato di calcio) 100 mg 125%', 'calcio', False),
    ('Ialuronic Formula Integratore antiossidante, 30 tavolette', 'Vitamina C (L-ascorbato di calcio) 100 mg 125%', 'vitamina C', True),
    ('Forcapil Anticaduta, 30 compresse', 'Ingredienti: biotina, gluconato di zinco, vitamina B5/pantotenato di calcio, vitamina B6/cloridrato di piridossina', 'calcio', False),
    # i nomi che una frase cita per un altro nutriente
    ('Sideral Oro Integratore Vitamine E Ferro 20 Stick', "La Vitamina C accresce l'assorbimento del ferro. La Vitamina B2 contribuisce al normale metabolismo del ferro.", 'vitamina E', False),
    ('Sideral Oro Integratore Vitamine E Ferro 20 Stick', 'Ferro 14,00 mg 100%', 'ferro', True),
    ('Arkopharma Vitamina D3 Vegetale Integratore Difese 45 Capsule', 'La vitamina D contribuisce al normale assorbimento del calcio e del fosforo.', 'calcio', False),
    ('Nutriva Vegan B12 1000 Mcg Integratore Alimentare 60 Compresse', "Aiuta nella sintesi di DNA e RNA in associazione all'acido folico.", 'acido folico', False),
    ('Valeriana e melissa integratore 30 compresse', 'Favorisce il rilassamento e la produzione naturale di melatonina.', 'melatonina', False),
    ('CRLAB Integratore Capelli donna - 60 compresse', 'Il Thè verde - ricco di zinco, ferro, vitamine antiossidanti - ha funzioni antinfiammatorie.', 'zinco', False),
    ('Nutriva Algalin Dha Vegan 30 softgel Vegetali', "EPA e DHA contribuiscono al normale funzionamento del cuore. L'effetto benefico si ottiene con "
     "l'assunzione giornaliera di 250 mg di EPA e DHA. Olio algale, di cui DHA 250 mg", 'EPA', False),
    ('Nutriva Algalin Dha Vegan 30 softgel Vegetali', 'Olio algale, di cui DHA 250 mg', 'DHA', True),
    # le tabelle dei negozi, coi nomi attaccati ai numeri
    ('Norsan Omega 3 120 capsule', 'acidi grassi omega 3, di cui: · EPA · DPA; · DHA1,0 g*1,0 g*856 mg*84 mg*368 mg*', 'DHA', True),
    ("Moller's Omega 3 Cardio 60 capsule", 'Acidi grassi omega-3DHAEPA 660 mg320 mg', 'EPA', True),
    ('Vitamina b12 90 compresse Masticabili', 'NRV per 1 compressaNRV*Vitamina B12100 mcg4000%2,5 mcg', 'vitamina B12', True),
    ('Vitamina b12 90 compresse Masticabili', 'NRV per 1 compressaNRV*Vitamina B12100 mcg4000%2,5 mcg', 'vitamina A', False),  # la «a» di «vitamina»
    ('Zreen Vitamina d3 2000 15 ml', 'Contenuto per goccia %VNR* Vitamina D350 mcg', 'vitamina D', True),
    ('Zincodyn 56 compresse', 'Valori per compressa: Selenio 83 mcg (L-selenometionina 200 mcg), Zinco 15 mg (bisglicinato di zinco 50 mg)', 'selenio', True),
    ('Kos Zinco Bisglicinato Integratore Sistema Immunitario 60 Compresse', 'Valori medi 1 compressa: Zinco 15 mg', 'zinco', True),
    ('Melatonina Liquida 1mg/0,5ml Pierpaoli 30 ml', '', 'melatonina', True),
    # il retinolo di una capsula è la vitamina A, non il retinolo della pelle
    ('Zreen Vitamina D3 Plus 1000 Integratore Ossa 30 Compresse', 'Ingredienti: MCT, colecalciferolo, D-alfa-tocoferolo, retinolo, MK-7. Vitamina A 150 mcg', 'retinolo', False),
    ('Zreen Vitamina D3 Plus 1000 Integratore Ossa 30 Compresse', 'Ingredienti: MCT, colecalciferolo, D-alfa-tocoferolo, retinolo, MK-7. Vitamina A 150 mcg', 'vitamina K', True),
    # in una crema i nutrienti non sono attivi
    ('Crema viso al magnesio 50 ml', 'Con magnesio 2 mg e vitamina D3 per la pelle', 'magnesio', False),
    # gli attivi dichiarati in admin (S10): la voce vale come un titolo
    ('Metagenics Metagenetics Zincodyn 112 Compresse', '', 'selenio', True, 'zinco 15 mg; selenio 83 mcg'),
    ('Arkorelax Melatonyl 120 compresse', '', 'melatonina', True, 'melatonina 1 mg (per compressa)'),
]


# I NOMI TRADOTTI IN ITALIANO (1/1/2027). 270 schede su 441 prese da Liki24 hanno l'elenco tradotto a macchina: «PALMITATO DI
# RETINILE» non era letto come retinoide e 8 prodotti dicevano «adatto in gravidanza». (ingrediente, attivo atteso). Nomi veri.
TRADOTTI = [
    ('PALMITATO DI RETINILE', 'retinoide estere'), ('ACETATO DI RETINILE', 'retinoide estere'), ('RETINIL PALMITATO', 'retinoide estere'),
    ('RETINIL ACETATO', 'retinoide estere'), ('RETINILE A PALMITATO', 'retinoide estere'), ('IDROSSIPINACOLONE RETINOATO', 'retinoide estere'),
    ('RETINOATO DI IDROSSIPINACOLONE', 'retinoide estere'), ('SODIO RETINOIL IALURONATO', 'retinoide estere'), ('OLEYL ADAPALENATE', 'retinoide estere'),
    ('RETINSPHERE', 'retinoide estere'), ('RETINALE', 'retinale'), ('RETINA', 'retinale'), ('RETINOLO (VITAMINA A)', 'retinolo'),
    ('ACIDO ASCORBICO', 'vitamina C'), ('ACIDO 3-O-ETILASCORBICO', 'vitamina C'), ('ASCORBIL GLUCOSIDE', 'vitamina C'),
    ('TETRAESILDECIL ASCORBATO', 'vitamina C'), ('ASCORBIL FOSFATO DI SODIO', 'vitamina C'), ('IALURONATO DI SODIO', 'acido ialuronico'),
    ('SODIO IALURONATO', 'acido ialuronico'), ('ACIDO CAPRILOIL SALICILICO', 'LHA'), ('GLUCONOLATTONE', 'PHA'), ('ACIDO LATTOBIONICO', 'PHA'),
    ('POTASSIO AZELOIL DIGLICINATO', 'acido azelaico'), ('ISOBUTILAMMIDO TIAZOLIL RESORCINOLO', 'thiamidol'), ('TOCOFEROLO', 'vitamina E'),
    ('TOCOFERIL ACETATO', 'vitamina E'), ('GLUCONATO DI ZINCO', 'zinco'), ('PCA DI ZINCO', 'zinco'), ('FILTRATO DI SECREZIONE DI LUMACA', 'mucina di lumaca'),
]
# (ingrediente, lettera della famiglia in allergeni.py, atteso)
TRADOTTI_ALLERGENI = [
    ('GLICOLE PROPILENICO', 'g', True), ('PROPILENGLICOLE', 'g', True), ('PROPILENE GLICOLE', 'g', True), ('PROPILEN GLICOLE', 'g', True),
    ('DIPROPILENGLICOLE', 'g', False), ('DIPROPILENE GLICOLE', 'g', False), ('DICAPRILATO/DICAPRATO DI PROPILENE GLICOLE', 'g', False),
    ('DIBENZOATO DI GLICOLE PROPILENICO', 'g', False), ('PROPYLENE GLYCOL DICAPRYLATE', 'g', False), ('CARBONATO DI PROPILENE', 'g', False),
    ('OTTOCRYLENE', 's', True), ('OCTOCRILENE', 's', True), ('OTTOCRILENE', 's', True), ('QUATERNIO-15', 'f', True), ('METILPARABENE', 'b', True),
]


def main():
    sbagli = 0
    for tit, inci, pas, attivo, atteso in CASI:
        att = traduci.attivi_veri(I.attivi(tit, inci), pas, tit)
        avuto = any(x['nome'] == attivo for x in att)
        if avuto != atteso:
            sbagli += 1
            print(f'✗ {tit!r}: «{attivo}» atteso {atteso}, avuto {avuto}')
    for caso in INTEGRATORI:
        tit, desc, attivo, atteso = caso[:4]
        r = {'id': 'prova', 'negozio': 'prova', 'marca': 'Prova', 'titolo': tit, 'descrizione': desc, 'prezzo': 10}
        s = traduci.scheda(r, segmento='Integrazione', dichiarati=caso[4] if len(caso) > 4 else None)
        avuto = any(x['nome'] == attivo for x in s['attivi'])
        if avuto != atteso:
            sbagli += 1
            print(f'✗ {tit!r}: «{attivo}» atteso {atteso}, avuto {avuto} ({[x["nome"] for x in s["attivi"]]})')
    for tit, desc, atteso in RETINOLO:
        s = traduci.scheda({'id': 'prova', 'negozio': 'prova', 'marca': 'Prova', 'titolo': tit, 'descrizione': desc, 'prezzo': 10}, segmento='Dermocosmesi')
        avuto = any(x['nome'] in I.RETINOIDI for x in s['attivi'])
        if avuto != atteso:
            sbagli += 1
            print(f'✗ retinolo {tit!r}: atteso {atteso}, avuto {avuto} ({[x["nome"] for x in s["attivi"]]})')
    for testo, attivo, atteso in PERCENTUALI:
        avuto = next((x['perc'] for x in I.attivi(testo) if x['nome'] == attivo), 'manca')
        if avuto != atteso:
            sbagli += 1
            print(f'✗ percentuale {testo!r}: attesa {atteso}, avuta {avuto}')
    for caso in TRACCIA:
        tit, desc, inci_, attivo, atteso = caso[:5]
        r = {'id': 'prova', 'negozio': 'prova', 'marca': 'Prova', 'titolo': tit, 'descrizione': (desc + ' Ingredienti: ' + ', '.join(inci_) + '.'), 'prezzo': 10}
        s = traduci.scheda(r, segmento='Dermocosmesi', dichiarati=caso[5] if len(caso) > 5 else None)
        avuto = any(x['nome'] == attivo for x in s['attivi'])
        if avuto != atteso:
            sbagli += 1
            print(f'✗ traccia {tit!r}: «{attivo}» atteso {atteso}, avuto {avuto} ({[x["nome"] for x in s["attivi"]]}, in traccia {s.get("in_traccia")})')
    # l'acido in traccia resta per l'avviso prudente sulla gravidanza (una crema da lasciare sulla pelle)
    k = traduci.scheda({'id': 'prova', 'negozio': 'prova', 'marca': "Kiehl's", 'titolo': TRACCIA[0][0], 'descrizione': 'Ingredienti: ' + ', '.join(KIEHLS) + '.', 'prezzo': 10},
                       segmento='Premium e lusso')
    if k['gravidanza'] is True or k['forza'] != 1:
        sbagli += 1
        print(f"✗ Kiehl's: gravidanza {k['gravidanza']} (atteso da verificare), forza {k['forza']} (attesa 1)")
    # il retinolo (vitamina A) di un integratore non rende sensibili al sole
    z = traduci.scheda({'id': 'prova', 'negozio': 'prova', 'marca': 'Zreen', 'titolo': 'Zreen Vitamina D3 Plus 1000 Integratore Ossa 30 Compresse',
                        'descrizione': 'Ingredienti: MCT, colecalciferolo, retinolo.', 'prezzo': 10}, segmento='Integrazione')
    if z['fotosensibilizzante']:
        sbagli += 1
        print('✗ un integratore con vitamina A risulta fotosensibilizzante')
    BASE = ['ACQUA', 'GLICERINA', 'GLICOLE BUTILENICO', 'SQUALANO', 'ALCOL CETEARILICO', 'GLICERIL STEARATO', 'DIMETICONE', 'CARBOMER', 'GOMMA XANTANA', 'ALLANTOINA', 'ACIDO CITRICO']
    for voce, attivo in TRADOTTI:
        s = traduci.scheda({'id': 'prova', 'negozio': 'prova', 'marca': 'Prova', 'titolo': 'Prova Crema Viso 50 ml', 'descrizione': 'Ingredienti: ' + ', '.join(BASE[:3] + [voce] + BASE[3:]) + '.', 'prezzo': 10}, segmento='Dermocosmesi')
        nomi = [x['nome'] for x in s['attivi']]
        if attivo not in nomi or (attivo in I.RETINOIDI and s['gravidanza'] is not False):
            sbagli += 1
            print(f"✗ tradotto {voce!r}: atteso «{attivo}», avuti {nomi}, gravidanza {s['gravidanza']}")
    idro = traduci.scheda({'id': 'prova', 'negozio': 'prova', 'marca': 'Prova', 'titolo': 'Prova Crema Viso 50 ml', 'descrizione': 'Ingredienti: ' + ', '.join(BASE + ['IDROCHINONE', 'FENOSSIETANOLO']) + '.', 'prezzo': 10}, segmento='Dermocosmesi')
    if idro['gravidanza'] is not False:
        sbagli += 1
        print(f"✗ idrochinone: gravidanza {idro['gravidanza']}")
    for voce, lettera, atteso in TRADOTTI_ALLERGENI:
        if (lettera in allergeni.codici(['ACQUA', voce])) != atteso:
            sbagli += 1
            print(f'✗ allergene {voce!r}: famiglia «{lettera}» attesa {atteso}')
    n = len(TRADOTTI) + len(TRADOTTI_ALLERGENI) + 1 + len(CASI) + len(INTEGRATORI) + len(TRACCIA) + len(RETINOLO) + len(PERCENTUALI) + 2
    print(f'attivi: {n - sbagli}/{n} casi giusti')
    return 1 if sbagli else 0


if __name__ == '__main__':
    sys.exit(main())
