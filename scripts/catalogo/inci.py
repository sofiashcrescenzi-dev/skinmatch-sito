"""L'INCI DI UN PRODOTTO: trovarlo in un testo, leggerlo, riconoscere attivi e ingredienti da segnalare.

L'INCI è l'elenco degli ingredienti con i nomi internazionali, dal più al meno presente: è la fonte
più affidabile per sapere cosa c'è in una formula (tappa 2 delle «Tappe di Skinmatch»). Dai soli
titoli e dalle descrizioni si capisce molto meno: per questo ogni scheda dice da dove viene ogni dato.
"""
import re

# un elenco INCI dentro una descrizione: dopo «Ingredienti:», «INCI:», «Composizione:», oppure una
# sequenza che comincia con AQUA / WATER e ha molte virgole
_DOPO_ETICHETTA = re.compile(r'(?:ingredienti|ingredients|inci|composizione|composition)\s*(?:\(inci\))?\s*[:\-]\s*(.{40,4000}?)(?:\.\s|\n|$|\[)', re.I | re.S)
_DA_AQUA = re.compile(r'\b((?:aqua|water)\b[^.]{60,4000}?)(?:\.\s|\n|$|\[)', re.I | re.S)


def trova(testo):
    """L'elenco INCI dentro un testo, o None."""
    if not testo:
        return None
    for rx in (_DOPO_ETICHETTA, _DA_AQUA):
        for m in rx.finditer(testo):
            s = m.group(1)
            if s.count(',') >= 4:
                return s
    return None


# dove finisce l'elenco nelle descrizioni dei negozi: dopo vengono modo d'uso, avvertenze, formato, codici
_FINE = re.compile(r"\b(?:modo d['’]uso|modalit[àa] d['’]uso|precauzioni|presentazione|avvertenz[ae]|conservazione|come si usa|istruzioni|indicazioni|non contiene|paese di origine|uk eu rp|acl\s*:|code f\.?\s?i\.?\s?l)\b", re.I)
# «AGENTE DI CARICA: CELLULOSA» negli integratori: la funzione si toglie, resta l'ingrediente
_FUNZIONE = re.compile(r'^(?:INGREDIENT[SI]|INCI|(?:AGENT[EI]|CAPSULA|INVOLUCRO|REGOLATOR[EI]|ADDENSANT[EI]|EMULSIONANT[EI]|CONSERVANT[EI]|ANTIAGGLOMERANT[EI]|EDULCORANT[EI]|COLORANT[EI]|STABILIZZANT[EI]|UMIDIFICANT[EI]|GELIFICANT[EI]|ANTIOSSIDANT[EI])\b[^:]{0,40}):\s*')
# frasi del negozio finite tra gli ingredienti
_FRASE = re.compile(r"\b(?:TESTAT[OA]|SENZA|IDEALE|FORMULAT[OA]|UTILIZZANDO|MASSAGG|APPLICA|PELLE|CON L[\"'’]AIUTO|ML|ESTERE EMOLLIENTE)\b")


def leggi(s):
    """Da una stringa INCI alla lista degli ingredienti, in maiuscolo e puliti."""
    if not s:
        return []
    s = re.sub(r'\[[^\]]*\]', ' ', s)
    m = _FINE.search(s)
    if m:
        s = s[:m.start()]
    parti = re.split(r',|;|•|\s·\s', s)
    out = []
    for p in parti:
        p = _FUNZIONE.sub('', re.sub(r'\s+', ' ', p).strip(' .*-–:').upper()).strip(' .*-–:')
        # «757-AO - INGREDIENTI: AQUA», «2 COMPRESSE CONTENGONO: MSM»: conta quello che viene dopo i due punti (non «5:1»)
        p = re.split(r'(?<!\d):(?!\d)', p)[-1].strip(' .*-–(')
        p = 'RETINAL' if p == 'RETINA' else p  # «Retinal» tradotto a macchina (Sesderma Factor G, Some By Mi, 1/1/2027)
        if 2 <= len(p) <= 90 and not re.search(r'\b(PUÒ CONTENERE|MAY CONTAIN|\+/-)\b', p) and not _FRASE.search(p):
            out.append(p)
    return out


# Gli attivi che contano per il test, riconosciuti dai nomi INCI (e dai nomi italiani dei testi).
ATTIVI = [
    ('retinale', r'\bRETINAL\b|RETINALDEHYDE|RETINALDEIDE|\bretinal[ea]?\b'),
    # «Hydrogenated Retinol» (Ceramol Spot Block, 26/12/2026) è un derivato, non retinolo
    ('retinolo', r'(?<!HYDROGENATED )\bRETINOL\b|\bretinolo\b(?! idrogenato)'),
    ('retinoide estere', r'RETINYL (PALMITATE|PROPIONATE|RETINOATE|ACETATE)|HYDROGENATED RETINOL|HYDROXYPINACOLONE RETINOATE|GRANACTIVE RETINOID'
     # i nomi tradotti in italiano (1/1/2027), i retinoili, e l'adapalenato, che è un retinoide anche lui
     r'|RETIN[IY]LE?(?: A)? (?:PALMITATO|PROPIONATO|RETINOATO|ACETATO)|(?:PALMITATO|PROPIONATO|RETINOATO|ACETATO) DI RETIN[IY]LE|RETINOLO IDROGENATO'
     r'|IDROSSIPINACOL\w* RETINOATO|RETINOATO DI IDROSSIPINACOL\w*|\bRETINO[IY]L\b|RETINSPHERE|ADAPALENAT'),
    ('bakuchiol', r'BAKUCHIOL'),
    ('niacinamide', r'NIACINAMIDE|niacinamide|vitamina b3'),
    ('vitamina C', r'ASCORBIC ACID|ASCORBYL|ASCORBATE|ASCORBICO|ASCORBATO|ASCORBIL|vitamina c\b|vitamin c\b'),
    ('acido ialuronico', r'HYALURON|ialuronic|ialuronat'),
    ('acido salicilico', r'SALICYLIC ACID|salicilic|\bBHA\b'),
    ('LHA', r'CAPRYLOYL SALICYLIC ACID|CAPRILOIL SALICILICO|\bLHA\b'),
    ('acido glicolico', r'(?<!POLY)GLYCOLIC ACID|(?<!poli)glicolic'),  # non l'acido poliglicolico (Mineral 89)
    ('acido lattico', r'LACTIC ACID|acido lattico'),
    ('acido mandelico', r'MANDELIC ACID|mandelic'),
    ('PHA', r'GLUCONOLACTONE|LACTOBIONIC ACID|GLUCONOLATTONE|LATTOBIONICO|\bPHA\b'),
    ('acido azelaico', r'AZELAIC ACID|AZELOYL|AZELOIL|azelaic'),
    ('acido tranexamico', r'TRANEXAMIC|tranexamic|\bTXA\b'),
    ('thiamidol', r'ISOBUTYLAMIDO THIAZOLYL RESORCINOL|ISOBUTIL\w* TIAZOLIL RESORCINOL|thiamidol|tiamidolo'),
    ('arbutina', r'ARBUTIN|arbutin'),
    ('acido ferulico', r'FERULIC ACID|ferulic'),
    ('vitamina E', r'TOCOPHEROL|TOCOFER|vitamina e\b'),
    ('ceramidi', r'CERAMIDE|ceramid'),
    ('peptidi', r'PEPTIDE|PALMITOYL (TRI|TETRA|PENTA|HEXA|OLIGO)|peptid'),
    ('pantenolo', r'PANTHENOL|pantenolo|vitamina b5|\bB5\b'),
    ('centella', r'CENTELLA|MADECASSOSIDE|ASIATICOSIDE|\bcica\b'),
    ('urea', r'\bUREA\b'),
    ('zinco', r'ZINC (PCA|GLUCONATE|SULFATE)|zinco (pca|gluconato|solfato)|(pca|gluconato|solfato) di zinco'),
    ('acido azelaico', r'acido azelaico'),
    ('caffeina', r'CAFFEINE|caffeina'),
    ('squalano', r'SQUALANE|squalano'),
    ('mucina di lumaca', r'SNAIL SECRETION|mucin|SECREZIONE DI LUMACA|SECRETO DI LUMACA|BAVA DI LUMACA'),
    ('allantoina', r'ALLANTOIN'),
    ('bisabololo', r'BISABOLOL'),
    ('propoli', r'PROPOLIS|propoli'),
    ('acqua termale', r'THERMAL SPRING WATER|AVENE THERMAL|acqua termale'),
    ('biotina', r'\bBIOTIN|biotina'),
    ('collagene', r'COLLAGEN|collagene'),
    ('filtri solari', r'ETHYLHEXYL TRIAZONE|BIS-ETHYLHEXYLOXYPHENOL|DROMETRIZOLE|BUTYL METHOXYDIBENZOYLMETHANE|TINOSORB|MEXORYL|DIETHYLAMINO HYDROXYBENZOYL|O[CT]TOCR[IY]LENE|TITANIUM DIOXIDE|ZINC OXIDE|[BD]IOSSIDO DI TITANIO|OSSIDO DI ZINCO'),
]
_RX = [(n, re.compile(r, re.I)) for n, r in ATTIVI]
# questi si contano solo se sono nell'INCI: nei testi sono quasi sempre promesse («stimola il collagene»)
SOLO_DA_INCI = {'collagene', 'filtri solari', 'vitamina E', 'allantoina', 'bisabololo', 'squalano'}
# ⚠️ questi il testo del negozio li nomina spesso senza averli (segnalazioni 51 e 52 di Zeno, 29/11/2026): «da usare con il
# retinolo», «alternativa al retinolo» davano «da evitare in gravidanza» a sei prodotti senza retinoidi (Skincyclopedia,
# NeoStrata PHA, Geek & Gorgeous); «pantenolo» nel testo metteva lo shampoo Klorane alla peonia, che nell'INCI non ce l'ha,
# nella pagina del pantenolo. Quando l'INCI c'è si leggono solo da lì; dal testo solo se l'INCI manca.
# ⚠️ la centella anche (5/12/2026, segnalazione 78): «Cica» nel nome la metteva su Dermalibour+ e Hyseac 3 Regul+, che
# nell'INCI intero non ce l'hanno.
SOLO_DA_INCI_SE_C_E = {'retinolo', 'retinale', 'retinoide estere', 'pantenolo', 'centella'}
# ⚠️ IL BAKUCHIOL NON È UN RETINOIDE (18/12/2026, S1, il PO: «no alternativa al retinolo»). Senza INCI il retinolo si
# leggeva anche in «alternativa vegetale al retinolo», «retinolo naturale», «per chi non può usare il retinolo»: sei
# prodotti al bakuchiol (Medik8 Bakuchiol Peptides, Avène DermAbsolu, Vitamin Activ Cg, The Cure) finivano fra i
# retinoidi. Queste frasi parlano del retinolo per dire che non c'è: dal testo non contano.
_SENZA_RETINOLO = re.compile(
    r"alternativ\w*\s+(?:\w+\s+){0,2}(?:al|a|to|for)\s+(?:del\s+|the\s+)?retin\w*"
    r"|retin\w*\s+(?:naturale|vegetale|natural|plant-?based|alternative|vegetal)\b|retin\w*-like|simile al retin\w*|come il retin\w*"
    r"|(?:senza|without|free from)\s+(?:il\s+)?retin\w*|retin\w*[- ]free"
    r"|non\s+(?:pu[oò]|possono|puoi|potete|tollera\w*)\s+(?:usare\s+|utilizzare\s+)?(?:il\s+)?retin\w*"
    # «3 volte più efficace del solo retinolo» (Caudalie Resveratrol-Lift, 26/12/2026): è un confronto
    r"|(?:pi[uù]|more)\s+\w+\s+(?:del|di|than|rispetto\s+al)\s+(?:solo\s+|puro\s+|pure\s+)?retin\w*"
    # «Sensitive to retinol? Meet Bakuchiol» (Dr.Jart+ Prejuvenation, 27/12/2026): è per chi il retinolo non lo tollera
    r"|(?:sensitive|intolerant|sensibil\w+|intollerant\w+)\s+(?:to|al|ai)\s+(?:the\s+)?retin\w*", re.I)
RETINOIDI = {'retinolo', 'retinale', 'retinoide estere'}

# concentrazioni scritte nei testi: «niacinamide 10%», «10% di niacinamide», «retinolo 0,3%». Ogni
# percentuale va all'attivo più vicino, prima dopo e poi prima, entro poche parole.
# «0,005%» è 0,005, non 5 (A-Game 5, Zeno 15/10): i decimali si leggono tutti, e il numero non è la coda di un altro
_PERC = re.compile(r'(?<![\d.,])(\d{1,2}(?:[.,]\d{1,4})?)\s*%')
# «una concentrazione inferiore al 2% di niacinamide» (Avène Hyaluron Activ B3 notte, 27/12/2026): è un tetto, non quanto ce
# n'è. L'attivo resta, senza percentuale, anche se altrove il testo ne scrive un'altra (il 6% era della crema da giorno).
# ⚠️ «almeno il 22% di caffeina» invece è una quantità vera: il \b davanti a «meno» serve a questo.
_TETTO = re.compile(r"(?:(?:inferior[ei]|minor[ei]|less|lower)\s+(?:a|al|all['’]|allo|di|del|dell['’]|than)|\b(?:meno|sotto)\s+(?:di|del|dell['’]|il|l['’])|\bbelow|\bunder)\s*$", re.I)


def _concentrazioni(testo):
    """La percentuale va all'attivo che le sta attaccato: «retinolo 1%», «1% di retinolo», «niacinamide al 10%»,
    «retinale (0,05%)». Mai a un attivo lontano: «Crema 20% complesso rassodante, con retinolo» non è retinolo
    al 20% (Zeno, 15/10)."""
    out, tetti = {}, set()
    for m in _PERC.finditer(testo or ''):
        v = float(m.group(1).replace(',', '.'))
        if v > 40:
            continue
        # ⚠️ «con acido salicilico e il 10% in meno di tensioattivi» (Acnemy Zitclean, 23/10/2026): una percentuale
        # seguita da «in meno», «in più», «di sconto» è un confronto, non una concentrazione.
        if re.match(r'\s*(?:in\s+)?(?:meno|più|piu|less|more|di sconto|sconto|off)\b', testo[m.end():m.end() + 20], re.I):
            continue
        dopo = re.sub(r"^\s*(?:\)\s*)?(?:di |d['’]|of |de )?", '', testo[m.end():m.end() + 40])
        prima = re.sub(r"(?:\s+|\(|:|-|\b(?:al|all['’]|at|a|con|il|lo)\b)*$", '', testo[max(0, m.start() - 40):m.start()])
        migliore = None
        for nome, rx in _RX:
            if nome in SOLO_DA_INCI:
                continue
            # subito dopo, al massimo una parola in mezzo («2% di acido salicilico», «6 % Acido Mandelico»)
            d = rx.search(dopo[:40])
            if d and d.start() <= 8 and not re.search(r'[,.;:+\d%()]', dopo[:d.start()]) and not re.search(r'\b(?:e|ed|and)\b', dopo[:d.start()], re.I):
                migliore = nome
                break
        if migliore is None:
            for nome, rx in _RX:
                if nome in SOLO_DA_INCI:
                    continue
                # tra l'attivo e la percentuale al massimo qualche parola senza numeri né punteggiatura:
                # «mucina di lumaca 3%», «vitamina C pura al 15%»
                # ⚠️ «… acido salicilico e il 10%»: una «e» in mezzo apre un'altra frase, la percentuale non è dell'attivo
                ultimi = [u for u in rx.finditer(prima) if len(prima) - u.end() <= 22 and not re.search(r'[,.;:+\d%()]', prima[u.end():])
                          and not re.search(r'\b(?:e|ed|and|ma|oltre)\b', prima[u.end():], re.I)]
                if ultimi:
                    migliore = nome
                    break
        if migliore and _TETTO.search(testo[max(0, m.start() - 30):m.start()]):
            tetti.add(migliore)
        elif migliore:
            out.setdefault(migliore, v)
    return {**out, **{nome: None for nome in tetti}}


# I massimi del Regolamento (CE) 1223/2009 (allegato III) per gli attivi che hanno un limite: oltre, la percentuale è
# un errore di lettura e si toglie (23/10/2026). Acido salicilico: 2% sul viso, 3% nei prodotti da risciacquo per i
# capelli. Il retinolo no: i prodotti all'1% messi in vendita prima del limite del 2025 restano vendibili fino al 2027.
MASSIMI = {'acido salicilico': 3.0}


# ── GLI ATTIVI DEGLI INTEGRATORI (13/12/2026, S10 della strategia sull'integrazione) ──────────────────────────────────
# ⚠️ PERCHÉ: il vocabolario sopra è quello della pelle. Melatonina, magnesio, zinco nei suoi sali alimentari, selenio,
# vitamine B6, B12, D e K, EPA, DHA, ferro e calcio non li riconosceva: 51 integratori su 121 restavano senza attivi e il
# punteggio degli attivi voluti (ATTIVI_INTEGRAZIONE in src/lib/motore.ts) non si accendeva mai. Valgono SOLO per gli
# integratori: in una crema «magnesio» o «ferro» non sono attivi.
# ⚠️ GLI ECCIPIENTI NON SONO ATTIVI: il magnesio stearato e i «sali di magnesio degli acidi grassi» (antiagglomeranti), il
# fosfato e il carbonato di calcio messi come agenti di carica, gli ossidi di ferro (colorante E172), i tocoferoli
# (antiossidante) stanno in quasi ogni compressa. Si tolgono dal testo prima di cercare.
# ⚠️ I NOMI CHE I TESTI CITANO SENZA AVERLI: «la vitamina C accresce l'assorbimento del ferro», «la vitamina D contribuisce
# al normale assorbimento del calcio», «favorisce la produzione naturale di melatonina», «la vitamina C contribuisce alla
# formazione del collagene». Questi (DOSE) contano solo nel titolo, con una dose accanto («Magnesio 400 mg», «1 mg di
# melatonina») o nell'elenco degli ingredienti; gli altri anche quando il testo li nomina.
ATTIVI_INTEGRATORI = [
    ('melatonina', r'melatonin'),
    ('magnesio', r'\bmagnesi(?:o|um)\b'),
    ('zinco', r'\bzinc(?:o|um)?\b'),
    ('selenio', r'\bselen(?:io|ium)\b|selenometionin|selenit[oe]\b|seleniat[oe]\b'),
    ('ferro', r'\bferr(?:o|os[oa]|ic[oa])\b|\biron\b'),
    ('calcio', r'\bcalci(?:o|um)\b'),
    ('vitamina D', r'vitamin[ae]?\s*d\s*[23]?(?![a-z])|\bvit\.?\s*d\s*[23]?(?![a-z])|\bd3\b|colecalcifer|cholecalcifer|ergocalcifer'),
    ('vitamina K', r'vitamin[ae]?\s*k\s*[12]?(?![a-z])|\bk2\b|menachinon|menaquinon|fillochinon|phylloquinon|\bmk-?7\b'),
    ('vitamina B6', r'vitamin[ae]?\s*b\s*6(?!\d)|\bb6\b|piridossin|pyridoxin|piridossal'),
    ('vitamina B12', r'vitamin[ae]?\s*b\s*12|\bb\s?12\b|cobalamin'),
    ('acido folico', r'acido folico|\bfolat[oie]\b|folic acid|metilfolat|\bb9\b'),
    # nelle tabelle dei negozi i nomi arrivano attaccati: «EPADHA 1640 mg», «omega-3DHAEPA 660 mg»
    ('EPA', r'(?:\b|(?<=dha))epa(?![a-z])|eicosapentaeno'),
    ('DHA', r'(?:\b|(?<=epa))dha(?![a-z])|docosaesaeno|docosahexaeno'),
    ('rame', r'\brame\b|\bcopper\b'),
    # al singolare: «vitamine e minerali» non è la vitamina E
    ('vitamina A', r'\bvitamina?\s+a(?![a-z])|\bretinol[oe]?\b|retinil'),
    ('vitamina E', r'\bvitamina?\s+e(?![a-z])|alfa-?tocoferil|alpha-?tocopheryl'),
    ('beta-carotene', r'beta-?caroten'),
    ('collagene', r'collagen'),
    ('lattoferrina', r'lattoferrin|lactoferrin'),
    ('Polypodium leucotomos', r'polypodium|leucotomos|fernblock'),
]
_RX_INT = [(n, re.compile(r, re.I)) for n, r in ATTIVI_INTEGRATORI]
# questi il testo li cita anche quando non ci sono (le frasi delle indicazioni di un altro nutriente, gli eccipienti)
DOSE = {'melatonina', 'magnesio', 'ferro', 'calcio', 'rame', 'vitamina A', 'vitamina E', 'beta-carotene', 'collagene', 'lattoferrina',
        'acido folico'}  # «aiuta la sintesi del DNA in associazione all'acido folico» (Nutriva B12)
# «il tè verde, ricco di zinco, ferro…»: la pianta, non il prodotto (CRLAB)
_DI_UN_ALTRO = re.compile(r"(?:ricc[oa]|ricchi|ricche|fonte|fonti)\s+(?:naturale\s+)?di\s+(?:[\w'’-]+,?\s+(?:e\s+)?){0,3}$", re.I)
# un sale di calcio, magnesio o zinco senza una dose subito dopo è un eccipiente (agente di carica, antiagglomerante):
# «calcio fosfato bibasico», «carbonato di magnesio», «stearato di magnesio»; con la dose è la fonte del minerale
# («carbonato di calcio 2000 mg»)
_SALE = r'(?:fosfat[oi]|carbonat[oi]|silicat[oi]|s\s?tearat[oi]|ossid[oi])'
_SENZA_DOSE = r'(?![^,;]{0,25}?\d[\d.,]*\s*(?:mg|g)\b)'
_ECCIPIENTI = re.compile(
    r'(?:' + _SALE + r'\s+(?:(?:bi|di|tri)basico\s+)?di\s+(?:calcio|magnesio|zinco)'
    r'|(?:calcio|magnesio|zinco|calcium|magnesium|zinc)\s+' + _SALE + r'(?:\s+(?:bi|di|tri)basico)?'
    r'|(?:calcium|magnesium|zinc)\s+(?:phosphates?|carbonates?|silicates?|stearates?|oxides?)'
    r'|fosfat[oi]\s+(?:bi|di|tri)calcic[oi]|(?:di|tri)calcium\s+phosphate)' + _SENZA_DOSE +
    r'|sali\s+di\s+magnesio\s+(?:degli|di)\s+acidi\s+grassi|magnesium\s+salts\s+of\s+fatty\s+acids'
    r'|ossid[oi]\s+(?:e\s+idrossidi\s+)?di\s+ferro|iron\s+oxides?|\be\s?172\b'
    # il calcio che porta una vitamina: «L-ascorbato di calcio» è vitamina C, «pantotenato di calcio» è vitamina B5
    r'|(?:l-)?(?:ascorbato|d-?pantotenato|pantotenato|folinato|(?:l-)?metilfolato)\s+di\s+calcio'
    r'|calci(?:o|um)\s+(?:l-)?(?:ascorbato|d-?pantotenato|pantotenato|folinato|metilfolato|ascorbate|d-?pantothenate|pantothenate)'
    r'|tocoferol[oi]\b(?!\s*(?:acetato|succinato))|tocopherols?\b(?!\s*(?:acetate|succinate))'
    # la condizione d'uso dell'indicazione degli omega-3 («si ottiene con 250 mg di EPA e DHA al giorno»), che i negozi
    # copiano anche su un olio di alga con il solo DHA (Nutriva Algalin)
    r'|\d+\s*mg\s+di\s+epa\s+e\s+dha|\bepa\s+e\s+dha\s+(?=contribuisc)', re.I)
# una dose subito dopo il nome («Magnesio 400 mg», «Vitamina D3 25 mcg», «Selenio 83 mcg», «Ferro: 14 mg») o subito prima
# («1 mg di melatonina», «21 mg di zinco»): fra il nome e il numero niente virgole, punti e virgola o fine frase
_UNITA = r'(?:mg|mcg|µg|μg|ug|ui|iu|u\.i\.|ie)\b'
_DOSE_DOPO = re.compile(r'^[^,;\n]{0,40}?(?<![a-z])\d[\d.,]*\s*' + _UNITA, re.I)
_DOSE_PRIMA = re.compile(r'\d[\d.,]*\s*' + _UNITA + r"\s*(?:di\s+|d['’]\s*|of\s+)?$", re.I)


def _con_dose(testo, m):
    dopo = testo[m.end():m.end() + 60]
    taglio = re.search(r'\.\s+[A-ZÀ-Ý]', dopo)
    dopo = dopo[:taglio.start()] if taglio else dopo
    return bool(_DOSE_DOPO.search(dopo) or _DOSE_PRIMA.search(testo[max(0, m.start() - 25):m.start()]))


def attivi_integratore(testo, titolo=None, inci=None):
    """Gli attivi di un integratore (vitamine, minerali, omega-3, melatonina), senza gli eccipienti. Il titolo vale da
    solo; il testo con le regole sopra (DOSE); l'elenco degli ingredienti, tolti gli eccipienti, vale per tutti."""
    pulito = _ECCIPIENTI.sub(' ', testo or '')
    elenco = _ECCIPIENTI.sub(' ', ' , '.join(inci or []))
    out = []
    for nome, rx in _RX_INT:
        nel_titolo = bool(titolo and rx.search(_ECCIPIENTI.sub(' ', titolo)))
        nell_elenco = bool(elenco and rx.search(elenco))
        nel_testo = any(((nome not in DOSE) or _con_dose(pulito, m)) and not _DI_UN_ALTRO.search(pulito[max(0, m.start() - 45):m.start()])
                        for m in rx.finditer(pulito))
        if nel_titolo or nell_elenco or nel_testo:
            out.append(nome)
    return out


# ── GLI ACIDI IN TRACCIA (19/12/2026, regola approvata da Federico e da Sofia) ─────────────────────────────────────────────
# ⚠️ PERCHÉ. L'INCI va dal più al meno presente, e i conservanti stanno quasi sempre sotto l'1%: quello che viene dopo il
# primo conservante è in quantità ancora più piccola. Un acido lì corregge il pH o protegge la formula, non esfolia. La
# Ultra Facial Cream di Kiehl's ha «… Chlorphenesin … Salicylic Acid» in coda: diventava una crema all'acido salicilico,
# con attivo principale, forza media e bisogni delle imperfezioni. Lo stesso ragionamento c'era già nei profili delicati
# (delicati.py: «in coda all'elenco correggono il pH e non contano»).
# LA REGOLA. Un acido esfoliante (salicilico, AHA come glicolico, lattico e mandelico, PHA) che nell'INCI compare DOPO il
# primo conservante è in traccia e non conta come attivo: niente attivo principale, forza, momento della giornata,
# bisogni né descrizione da lui. Resta nell'INCI della pagina, e conta ancora per gli avvisi prudenti (sole e gravidanza,
# in traduci.py). Resta attivo vero se:
#   - il titolo lo dichiara («CeraVe SA», «salicylic», «AHA», «glycolic»…: DICHIARATO_NEL_TITOLO);
#   - c'è la sua percentuale dichiarata (nel testo del negozio o negli arricchimenti approvati);
#   - un arricchimento approvato in admin lo elenca fra gli attivi (gli arricchimenti aggiungono attivi o fissano
#     percentuali, mai li tolgono).
# Senza un conservante nell'elenco non si può dire niente: l'acido resta com'è. L'LHA (capryloyl salicylic acid) non è
# nella regola approvata e resta com'era.
# I CONSERVANTI che fanno da confine, voce per voce (INCI in inglese e le traduzioni italiane dei negozi):
#   phenoxyethanol, ethylhexylglycerin (non conserva da sola: aiuta il conservante, e sta alla stessa altezza), sodium
#   benzoate e benzoic acid, potassium sorbate e sorbic acid, dehydroacetic acid e sodium dehydroacetate, i parabeni
#   (methyl-, ethyl-, propyl-, butyl-, isobutylparaben e i loro sali), benzyl alcohol, chlorphenesin, methylisothiazolinone
#   e methylchloroisothiazolinone, i cessori di formaldeide (DMDM hydantoin, imidazolidinyl e diazolidinyl urea, sodium
#   hydroxymethylglycinate) e benzethonium chloride. La piroctone olamine no: in uno shampoo è l'attivo antiforfora.
# Fuori di proposito: caprylyl glycol, 1,2-hexanediol, pentylene glycol, glyceryl caprylate e simili, che rinforzano il
# conservante ma fanno anche da umettanti e da emollienti, e possono stare molto in alto nell'elenco.
CONSERVANTI = re.compile(
    r'^(?:PHENOXYETHANOL|FENOSSIETANOLO|ETHYLHEXYLGLYCERIN|ETILESILGLICERINA'
    r'|SODIUM BENZOATE|SODIO BENZOATO|BENZOATO DI SODIO|BENZOIC ACID|ACIDO BENZOICO'
    r'|POTASSIUM SORBATE|POTASSIO SORBATO|SORBATO DI POTASSIO|SORBIC ACID|ACIDO SORBICO'
    r'|DEHYDROACETIC ACID|ACIDO DEIDROACETICO|SODIUM DEHYDROACETATE|SODIO DEIDROACETATO'
    r'|(?:SODIUM |POTASSIUM )?(?:METHYL|ETHYL|PROPYL|BUTYL|ISOBUTYL|ISOPROPYL)PARABEN|(?:METIL|ETIL|PROPIL|BUTIL)PARABENE?'
    r'|BENZYL ALCOHOL|ALCOO?L BENZILICO|CHLORPHENESIN|CLORFENESINA'
    r'|METHYLCHLOROISOTHIAZOLINONE|METHYLISOTHIAZOLINONE|METILCLOROISOTIAZOLINONE|METILISOTIAZOLINONE'
    r'|DMDM HYDANTOIN|IMIDAZOLIDINYL UREA|DIAZOLIDINYL UREA|SODIUM HYDROXYMETHYLGLYCINATE|BENZETHONIUM CHLORIDE)\b')
# l'acido, voce per voce (non l'LHA: «CAPRYLOYL SALICYLIC ACID» è un'altra cosa; non l'acido poliglicolico)
VOCE_ACIDO = {
    'acido salicilico': re.compile(r'^(?:SALICYLIC ACID|ACIDO SALICILICO)\b'),
    'acido glicolico': re.compile(r'^(?:GLYCOLIC ACID|ACIDO GLICOLICO)\b'),
    'acido lattico': re.compile(r'^(?:LACTIC ACID|ACIDO LATTICO)\b'),
    'acido mandelico': re.compile(r'^(?:MANDELIC ACID|ACIDO MANDELICO)\b'),
    'PHA': re.compile(r'^(?:GLUCONOLACTONE|GLUCONOLATTONE|LACTOBIONIC ACID|ACIDO LATTOBIONICO)\b'),
}
# ⚠️ LA VITAMINA C IN TRACCIA (1/1/2027; da far leggere a Sofia). Leggendo anche i nomi tradotti degli elenchi («ACIDO ASCORBICO»,
# «ASCORBIL PALMITATO») la vitamina C diventava l'attivo principale di prodotti dove protegge solo la formula dall'ossidazione: Uriage
# Hyseac 3 Regul+, Rilastil Acnestil, le creme di Dermovitamina. Lo sbaglio c'era già con i nomi inglesi (Kiehl's Ultra Facial
# Detergente, la fiala anticaduta di CRLAB). È la stessa regola degli acidi: se nell'elenco ogni sua voce viene DOPO il primo
# conservante, è in traccia. In più il palmitato (ascorbyl palmitate e dipalmitate) è l'antiossidante degli oli: quando la
# vitamina C c'è solo così, è in traccia ovunque stia. Resta attivo vero con il titolo, la percentuale o l'arricchimento approvato.
VOCE_ACIDO['vitamina C'] = re.compile(r'ASCORB')
_SOLO_ANTIOSSIDANTE = re.compile(r'ASCORB[IY]L (?:DI)?PALMITAT|(?:DI)?PALMITATO DI ASCORBILE')
# il titolo che dichiara l'acido: allora è un attivo voluto anche se l'INCI lo mette in fondo
DICHIARATO_NEL_TITOLO = {
    'vitamina C': r'vitamin[ae]?[ -]?c\b|\bvit\.?[ -]?c\b|\bvita[ -]?c\b|ascorb|flavo-?c|\bc e ferulic',
    'acido salicilico': r'salicil|salicyl|\bbha\b|\bsa\b',
    'acido glicolico': r'glicolic|glycolic|\baha\b',
    'acido lattico': r'lattic|lactic|\baha\b',
    'acido mandelico': r'mandelic|\baha\b',
    'PHA': r'\bpha\b|gluconolact|lactobion|lattobion',
}


def primo_conservante(inci):
    """La posizione del primo conservante nell'elenco INCI (CONSERVANTI), o None se non ce n'è."""
    for i, v in enumerate(inci or []):
        if CONSERVANTI.search(re.sub(r'\s+', ' ', v.upper()).strip(' .*')):
            return i
    return None


def acidi_in_traccia(att, inci, titolo='', dichiarati=()):
    """Gli acidi della scheda che sono in traccia (vedi sopra), e la vitamina C: nell'INCI dopo il primo conservante, senza
    percentuale, senza il titolo che li dichiara e senza un arricchimento approvato che li elenca. Restituisce i loro nomi."""
    c = primo_conservante(inci)
    voci = [re.sub(r'\s+', ' ', v.upper()).strip(' .*') for v in inci or []]
    out = []
    for a in att:
        rx = VOCE_ACIDO.get(a['nome'])
        if not rx or a.get('perc') or a['nome'] in dichiarati or re.search(DICHIARATO_NEL_TITOLO[a['nome']], titolo or '', re.I):
            continue
        dove = [i for i, v in enumerate(voci) if rx.search(v)]
        if not dove:
            continue
        # la vitamina C che c'è solo come palmitato è l'antiossidante della formula, anche senza un conservante nell'elenco
        if (c is not None and dove[0] > c) or (a['nome'] == 'vitamina C' and all(_SOLO_ANTIOSSIDANTE.search(voci[i]) for i in dove)):
            out.append(a['nome'])
    return out


# ⚠️ «BHA» IN UN ELENCO DI INGREDIENTI NON È L'ACIDO SALICILICO (26/12/2026, col Ceramol Olio Detergente): è il nome INCI del
# butilidrossianisolo, un antiossidante che protegge gli oli. L'acido, nell'elenco, si chiama «SALICYLIC ACID». Nei titoli e nelle
# frasi del negozio invece BHA è l'acido («AHA BHA PHA», «BHA 2%»): lì resta. Prova: prova_attivi.py.
_BHA_ANTIOSSIDANTE = re.compile(r'^\s*BHA\s*\.?\s*$', re.I)
_BHA_IN_ELENCO = re.compile(r'(?<=[,;•])\s*BHA\s*(?=[,;•.])')


# ⚠️ L'ACIDO ASCORBICO MESSO COME ADDITIVO (1/1/2027). «Antiossidanti: acido ascorbico (E 300), alfatocoferolo (E 307)» negli
# ingredienti di un integratore protegge il prodotto, non è la vitamina C che si prende: i film di vitamina D3 di IBSA, il D3 di
# Nutriva e il magnesio di Principium diventavano prodotti alla vitamina C. Dal testo si toglie l'elenco che segue
# «antiossidante:» fino al punto e virgola, e l'ascorbato con la sua sigla di additivo (da E 300 a E 304).
_ADDITIVO_C = re.compile(r"antiossidant[ei]\s*:\s*[^;.]*|[\w' -]{0,24}ascorb\w*(?:\s+di\s+\w+)?\s*\(\s*E\s?30[0-4]\s*\)", re.I)
# ⚠️ IL PALMITATO ANCHE NEL TESTO (1/1/2027). Quando il negozio scrive gli ingredienti nella descrizione e l'elenco che ne leggiamo
# è tronco, il «palmitato di ascorbile» in fondo restava l'unica prova della vitamina C (il fluido Sun System di Rilastil, Hyseac 3
# Regul+ di Uriage): è la stessa voce che acidi_in_traccia toglie dall'elenco, e si toglie anche dal testo. La vitamina C resta se
# il testo la nomina («vitamina C») o cita un altro ascorbato.
_PALMITATO_C = re.compile(r"ascorb[iy]le?\s+(?:di)?palmitat\w*|(?:di)?palmitato\s+di\s+ascorbile", re.I)


def _senza_bha(testo):
    """Il testo del negozio senza la voce «BHA» di un elenco di ingredienti; vicino ad AHA, PHA o LHA è l'acido e resta."""
    def via(m):
        t = m.string[max(0, m.start() - 30):m.end() + 30]
        return m.group(0) if re.search(r'\b(?:AHA|PHA|LHA)\b', t) else ' '
    return _BHA_IN_ELENCO.sub(via, testo) if testo else testo


def attivi(testo, inci=None, integratore=False, titolo=None):
    """Gli attivi riconosciuti, con la concentrazione quando il testo la dice. Per un integratore anche vitamine,
    minerali, omega-3 e melatonina (attivi_integratore), e i retinoidi sono la vitamina A: per bocca non c'è il retinolo
    della pelle, che rende sensibili al sole."""
    trovati = {}
    inci = [x for x in inci or [] if not _BHA_ANTIOSSIDANTE.match(x)]
    testo = _senza_bha(testo)
    sorgente_inci = ' , '.join(inci)
    # ⚠️ la regola del 18/12 era scritta qui sopra ma la usava solo tipologie.py: le schede leggevano ancora il retinolo in
    # «alternativa al retinolo» (Caudalie Resveratrol-Lift, Avène DermAbsolu, The Cure; 26/12/2026)
    testo_retinoidi = _SENZA_RETINOLO.sub(' ', testo) if testo else testo
    testo_c = _PALMITATO_C.sub(' ', _ADDITIVO_C.sub(' ', testo)) if testo else testo
    for nome, rx in _RX:
        t = testo_retinoidi if nome in RETINOIDI else testo_c if nome == 'vitamina C' else testo
        if (sorgente_inci and rx.search(sorgente_inci)) or (t and nome not in SOLO_DA_INCI
                                                          and not (sorgente_inci and nome in SOLO_DA_INCI_SE_C_E) and rx.search(t)):
            trovati.setdefault(nome, None)
    for nome, v in _concentrazioni(testo).items():
        if nome not in trovati and (nome in RETINOIDI or (sorgente_inci and nome in SOLO_DA_INCI_SE_C_E)):
            continue
        trovati[nome] = None if (v and nome in MASSIMI and v > MASSIMI[nome]) else v
    if integratore:
        # il retinolo di una capsula è la vitamina A; lo zinco e il collagene si cercano con le regole degli integratori
        for r in ('retinolo', 'retinale', 'retinoide estere', 'zinco', 'collagene', 'vitamina E'):
            trovati.pop(r, None)
        for nome in attivi_integratore(testo, titolo, inci):
            trovati.setdefault(nome, None)
    return [{'nome': n, 'perc': p} for n, p in trovati.items()]


# Profumo, alcol e oli essenziali, voce per voce: gli INCI dei negozi sono in inglese o tradotti in italiano
# («ALCOL DENATURATO», «LINALOLO», «OLIO DI MENTA PIPERITA»). L'alcol è quello che secca (etanolo, denaturato,
# isopropilico), non gli alcoli grassi (cetilico, cetearilico…) né il benzilico dei conservanti (16/10/2026).
_PROFUMO = re.compile(r'PARFUM|FRAGRAN|PROFUM|PERFUME|^AROMA\b')
_ALCOL = re.compile(r'ALCOHOL DENAT|DENAT\w*\.? ALCOHOL|ALCOO?L(?:E)? DENAT|^(?:SD )?ALCOHOL(?: [\w-]*\d[\w-]*)?(?: \(.*)?$|^ALCOO?L(?: \(.*)?$'
                    r'|^ETHANOL|^ETANOLO|ISOPROPYL ALCOHOL|ALCOO?L ISOPROPILICO|^ISOPROPANOL|ALCOO?L T-BUTILICO|T-BUTYL ALCOHOL')
_ALLERGENI_OLI = re.compile(r'LIMONENE|LINALOO?L|LINALOLO|CITRALE?\b|GERANIOL|EUGENOL|CITRONELL?OL|FARNESOL')
_OLIO = re.compile(r'\bOIL\b|\bOLI[OI]\b|\bHUILE\b')
# le parti della pianta da cui si distillano gli oli essenziali (i semi, i noccioli e la frutta danno oli grassi)
_PARTE = re.compile(r'\b(?:LEAF|LEAVES|FOGLI[AE]|PEEL|SCORZA|BUCCIA|FLOWER|FIOR[EI]|BARK|CORTECCIA|RESIN|RESINA|ROOT|RADICE|RHIZOME|TWIG|RAMOSCELL\w*|HERB|ERBA|WOOD|LEGNO|NEEDLE|AGHI|BUD|GEMM\w*)\b')
_PIANTE = re.compile(r'\b(?:MENTHA|MENTA|PEPPERMINT|SPEARMINT|MELALEUCA|TEA TREE|LAVANDULA|LAVANDA|LAVENDER|CITRUS|LIMONE|LEMON|ARANCI[AO]|ORANGE|BERGAM\w*|MANDARIN\w*'
                    r'|EUCALYPTUS|ROSMARIN\w*|ROSEMARY|SALVIA|PELARGONIUM|GERANIUM|CYMBOPOGON|CANANGA|YLANG|JASMINUM|GELSOMINO|CEDRUS|JUNIPERUS|ORIGANUM'
                    r'|THYMUS|TIMO|CINNAMOMUM|CANNELLA|EUGENIA|SYZYGIUM|BOSWELLIA|POGOSTEMON|PATCHOULI|VETIVER\w*|SANTALUM|SANDAL\w*|CUPRESSUS|PINUS|ABIES'
                    r'|OCIMUM|BASILIC\w*|MYRTUS|LAURUS|ANIBA|CISTUS|ANTHEMIS|CHAMOMILLA|CAMOMILLA|MATRICARIA|ZINGIBER|ZENZERO|FOENICULUM|FINOCCHIO|CORIANDRUM'
                    r'|ILLICIUM|CARUM|PIMPINELLA|LITSEA|LEPTOSPERMUM|AMYRIS|ANGELICA|FERULA|GALBAN\w*|ROSA DAMASCENA|ROSA CENTIFOLIA|TAGETES|COMMIPHORA'
                    r'|STYRAX|ELETTARIA|LIPPIA|VERBENA|MELISSA|NEROLI|PETITGRAIN|HELICHRYSUM|ELICRISO|RAVENSARA|COPAIFERA)\b')

# gli agrumi danno l'olio essenziale anche dal frutto intero; coriandolo, cumino, finocchio, anice, cardamomo dai semi
_OLI_DI_FRUTTO = re.compile(r'\b(?:CITRUS|BERGAM\w*|LIMON\w*|LEMON|ARANCI\w*|ORANGE|MANDARIN\w*|LIME|CORIANDRUM|CARUM|FOENICULUM|PIMPINELLA|ELETTARIA|ILLICIUM)\b')


def segnali(inci):
    """Quello che va segnalato leggendo l'INCI: profumo, alcol, oli essenziali (True o False)."""
    voci = [re.sub(r'\s+', ' ', v.upper()).strip(' .') for v in (inci or [])]
    if not voci:
        return {}
    oli = lambda v: bool(_ALLERGENI_OLI.search(v) or re.search(r'ESSENTIAL OIL|ESSENZIAL', v)
                         or (_OLIO.search(v) and (_PIANTE.search(v) or _PARTE.search(v)) and not (re.search(r'\bSEED\b|\bSEMI\b|KERNEL|NOCCIOLO|FRUIT|FRUTT', v) and not _OLI_DI_FRUTTO.search(v))))
    return {
        'profumo': any(_PROFUMO.search(v) for v in voci),
        'alcol': any(_ALCOL.search(v) for v in voci),
        'oli_essenziali': any(oli(v) for v in voci),
    }


def completo(inci, passaggio=None):
    """Se l'elenco sembra intero: solo allora la mancanza di un ingrediente si può dire («senza profumo»).
    Un elenco troncato o sporco (indirizzi, frasi) non basta: si dice solo quello che c'è."""
    voci = inci or []
    minimo = 5 if passaggio == 'cerotti' else 12
    if len(voci) < minimo:
        return False
    sporche = sum(1 for v in voci if re.search(r'\.COM\b|WWW\.|\b\d{5}\b|\bRUE\b|\bSTREET\b|ELENCO|POTREBBE|INGREDIENTI\b|\bL[\'’]', v.upper()))
    return sporche == 0 and len(voci[-1].strip()) >= 4
