#!/usr/bin/env python3
"""LE TIPOLOGIE DEI PRODOTTI: che cos'è davvero ogni prodotto, in due livelli (tipo → sottotipo), con gli attivi chiave.

Il PO, 18/12/2026: «dobbiamo acquisire più info possibili sui prodotti di skinmatch, serve riuscire a creare maggior
filtro e dettaglio tra le tipologie di prodotti». La categoria del catalogo (`category` in prodotti.json) ha 11 valori
larghi e nasce dal passaggio della routine (traduci.py): dice dove va nella routine, non che cosa è. Qui si legge di
nuovo il prodotto e gli si dà:

  tipo         detergenti, tonici, esfolianti, sieri, creme, solari, occhi, maschere, cerotti, shampoo, capelli,
               barba, integratori; «fuori» per quello che non è viso, capelli o integrazione (corpo, trucco, presidi)
  sottotipo    la forma o la funzione che la gente cerca dentro il tipo (TIPI, qui sotto); None se i dati non bastano
  attivi       gli attivi chiave (gli id di src/data/attivi.json): nominati nel titolo, con la percentuale dichiarata,
               o nell'INCI sopra la riga dell'1% (prima di fenossietanolo, profumo e simili)
  perche       da dove viene la classe, in breve, per chi rivede

⚠️ DA DOVE SI LEGGE. Il titolo del negozio (schede.json, `titolo`) è la fonte principale. Il nome e il sottotitolo del
sito no: nascono dal passaggio (titoli.py) e ripeterebbero l'errore che si vuole trovare. La descrizione e la categoria
del negozio (dai feed sul Mac, feeds-out) servono solo per i casi che il titolo non decide (un «balsamo» per i capelli,
una crema per le mani). L'INCI (schede.json) decide gli attivi.
⚠️ SKINMATCH PARTE DA ZERO: niente regole riprese da Cremino, Apotek o Proteo.
⚠️ NIENTE PROMESSE SANITARIE nei nomi dei sottotipi: dicono cos'è il prodotto, non cosa cura.
⚠️ Non tocca prodotti.json: scrive un file derivato, src/data/tipologie.json.

Uso:
  python3 scripts/catalogo/tipologie.py                         # legge feeds-out/tipologie-feed.json se c'è
  python3 scripts/catalogo/tipologie.py --dai-feed ~/Skinmatch/feeds-out --cache feeds-out/tipologie-feed.json
  python3 scripts/catalogo/tipologie.py --campione 60           # stampa un campione a caso (seme fisso) da rivedere
"""
import argparse, json, random, re, sys, unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

R = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
import titoli  # noqa: E402  i sottotitoli dei prodotti per capelli
from inci import _SENZA_RETINOLO  # noqa: E402  la stessa regola delle schede
DATI = R / 'src' / 'data'

# ── LA TASSONOMIA ─────────────────────────────────────────────────────────────────────────────────────────────────────
# tipo: (nome, categoria del catalogo a cui corrisponde oggi, sottotipi {id: nome}). L'ordine dei sottotipi è quello
# della fila di scelte in pagina. I nomi seguono le parole che la gente scrive (Search Console, 90 giorni al 18/12/2026).
TIPI = {
    'detergenti': ('Detergenti e struccanti', 'detergenti', {
        'gel': 'Gel', 'schiuma': 'Schiuma e mousse', 'olio': 'Olio struccante', 'balsamo': 'Balsamo struccante',
        'latte-crema': 'Latte e crema', 'micellare': 'Acqua micellare e lozioni', 'esfoliante': 'Scrub ed enzimi', 'solido': 'Solido'}),
    'tonici': ('Tonici, essenze e mist', 'tonici', {'tonico': 'Tonico', 'essenza': 'Essenza', 'mist': 'Mist e spray'}),
    'esfolianti': ('Esfolianti e trattamenti mirati', 'attivi', {
        'lozione': 'Tonici e lozioni con acidi', 'siero': 'Sieri esfolianti', 'crema-gel': 'Creme e gel esfolianti',
        'risciacquo': 'Peeling da risciacquare', 'scrub': 'Scrub ed enzimi', 'dischetti': 'Dischetti', 'localizzato': 'Da mettere sul brufolo'}),
    'sieri': ('Sieri', 'sieri', {
        'vitamina-c': 'Vitamina C', 'niacinamide': 'Niacinamide', 'retinoidi': 'Retinolo e retinoidi', 'alternative-retinolo': 'Alternative al retinolo', 'peptidi': 'Peptidi',
        'ialuronico': 'Acido ialuronico', 'acidi': 'Con acidi esfolianti', 'antimacchia': 'Antimacchia e illuminanti', 'azelaico': 'Acido azelaico',
        'lenitivi': 'Centella e pantenolo', 'ceramidi': 'Ceramidi', 'olio': 'Olio viso', 'altri': 'Altri attivi'}),
    'creme': ('Creme viso', 'creme', {
        'leggere': 'Gel-crema e fluide', 'classiche': 'Crema', 'ricche': 'Ricche e nutrienti', 'barriera': 'Barriera e cica',
        'notte': 'Notte', 'spf': 'Giorno con SPF', 'emollienti': 'Emollienti viso e corpo'}),
    'solari': ('Solari viso', 'solari', {
        'fluidi': 'Fluidi, gel e latte', 'creme': 'Crema', 'colorate': 'Colorate', 'stick': 'Stick', 'spray': 'Spray e mist'}),
    'occhi': ('Contorno occhi', 'occhi', {'crema': 'Crema', 'gel-fluido': 'Gel e fluidi', 'siero': 'Siero', 'patch': 'Patch e maschere'}),
    'maschere': ('Maschere viso', 'maschere', {
        'tessuto': 'In tessuto e idrogel', 'crema-gel': 'In crema o gel', 'argilla': 'Argilla e carbone', 'notte': 'Notte',
        'peel-off': 'Peel-off', 'esfoliante': 'Esfolianti'}),
    'cerotti': ('Cerotti per brufoli', 'cerotti', {'idrocolloidali': 'Idrocolloidali', 'con-attivi': 'Con attivi o microaghi'}),
    'shampoo': ('Shampoo', 'shampoo', {
        'forfora': 'Forfora e squame', 'caduta': 'Caduta', 'grassi': 'Capelli grassi', 'secchi': 'Capelli secchi', 'sensibile': 'Cute sensibile',
        'frequente': 'Uso frequente', 'colore': 'Colorati e biondi', 'secco': 'Shampoo secco'}),
    'capelli': ('Trattamenti per capelli e cute', 'capelli', {
        'lozione-fiale': 'Lozioni e fiale per la cute', 'balsamo': 'Balsamo', 'maschera': 'Maschera', 'siero-olio': 'Sieri e oli',
        'senza-risciacquo': 'Senza risciacquo', 'scrub': 'Scrub per la cute', 'sole': 'Protezione dal sole', 'styling': 'Styling'}),
    'barba': ('Barba', 'barba', {'olio': 'Olio', 'balsamo-crema': 'Balsamo e crema', 'detergente': 'Detergente', 'rasatura': 'Rasatura e dopobarba'}),
    'integratori': ('Integratori', 'integratori', {
        'collagene': 'Collagene', 'capelli-unghie': 'Capelli e unghie', 'pelle-sole': 'Pelle e sole', 'vitamina-d': 'Vitamina D',
        'vitamine-b': 'Vitamine B', 'omega-3': 'Omega 3', 'zinco': 'Zinco e selenio', 'magnesio': 'Magnesio', 'sonno': 'Sonno', 'multivitaminici': 'Multivitaminici',
        'probiotici': 'Fermenti lattici', 'altri': 'Altri'}),
    'fuori': ('Fuori dal catalogo viso, capelli e integrazione', None, {
        'corpo': 'Corpo, mani e piedi', 'trucco': 'Trucco e colore', 'presidio': 'Presidi e farmaci', 'cofanetto': 'Cofanetti e coppie'}),
}
# per ogni passaggio delle schede, il tipo di ripiego quando il titolo non dice abbastanza
DA_PASSAGGIO = {'detergente': 'detergenti', 'siero': 'sieri', 'esfoliante': 'esfolianti', 'crema': 'creme', 'spf': 'solari',
                'contorno occhi': 'occhi', 'maschera': 'maschere', 'cerotti': 'cerotti', 'shampoo': 'shampoo', 'trattamento cute': 'capelli',
                'balsamo e maschera capelli': 'capelli', 'barba': 'barba', 'integratore': 'integratori'}


def norma(t):
    """Minuscolo, senza accenti, spazi semplici: le regole si scrivono una volta sola."""
    t = unicodedata.normalize('NFD', t or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', t).strip()


def cerca(rx, *testi):
    return next((m for t in testi if t for m in [re.search(rx, t)] if m), None)


# ── I TESTI DI UN PRODOTTO ────────────────────────────────────────────────────────────────────────────────────────────
# Le parole che alcuni negozi mettono nei titoli e che sono la loro categoria, non il prodotto (Sabina: «Trattamenti Viso»,
# «trattamento antirughe per le donne» anche su un balsamo per capelli; 50 ml: «…, Siero Viso Idratante Per Tutti I Tipi Di Pelle»).
RUMORE = r'trattamenti viso( uomo)?|trattamento antirughe per le donne|trattamento dei capelli|maschere professionali|famiglia sisleya|\bprodotti\b|\bfacciale\b|skin caviar|cosmetic sets?'


def testi(p, scheda, feed):
    """(titolo, descrittore del negozio, descrizione, categoria del negozio), già normalizzati."""
    tit = norma(scheda.get('titolo') or p['name'])
    desc_negozio = ''
    # 50 ml scrive «Nome originale 30 ml, Descrittore in italiano»: il descrittore lo scrive il negozio, e a volte sbaglia
    # («Cleansing Water …, Tonico Viso Detergente»). Vale meno del nome originale.
    if p['id'].startswith('fm-') and ', ' in tit:
        tit, desc_negozio = tit.split(', ', 1)
    tit = re.sub(RUMORE, ' ', tit)
    f = feed.get(p['id']) or {}
    return tit, desc_negozio, norma(f.get('d', ''))[:900], norma(f.get('c', ''))


# ── FUORI DAL CATALOGO ────────────────────────────────────────────────────────────────────────────────────────────────
FUORI = [
    ('presidio', r'siringa|intra-?articolar|piaghe|ulcer[ae]|ustion|emorroid|perineal|zona perianale|ragadi|medicazion|\bferit[ae]\b'),
    ('trucco', r'matit\w* (per )?occhi|\bkh?ol\b|eyeliner|mascara|fondotinta|foundat|\bbb cream\b|\bcc cream\b|schiarente capelli|\bnutric(olor)?\b|\btinta\b|colorazione'),
    ('corpo', r'\b(mani|hand|piedi|feet|foot|gambe|braccia|gomiti|ginocchia|talloni|calze|calzini|socks)\b|anti-?(sfregamento|attrito)|smagliatur|cellulit|\bbody\b(?! ?(and|e) face)|\bcorpo\b(?! e viso)(?!.*\bviso\b)'),
    # due prodotti in una confezione: «50 ml + Maschera», «(1ea) + Cleansing Foam»; mai la «&» dei nomi (Geek & Gorgeous)
    ('cofanetto', r'\bpromo\b.*&|&\s*promo\b|\bset\b|\bkit\b|cofanett|pacchetto|\d+ ?(ml|g)\b[^+&]{0,8}\s\+\s?[a-z]'),
]

# ── CAPELLI: le parole e le marche ─────────────────────────────────────────────────────────────────────────────────
CAPELLI_PAROLE = r'capell|\bhair\b|cuoio capellut|\bscalp\b|lunghezz|\bpunte\b|districant|tonalizzant|\bricci\b|\bcurl|anti-?caduta|\bcaduta\b|forfora|diradament|bond\b|ricrescita|follicol|\bkpf ?\d+'


def marche_capelli(prodotti):
    """Le marche per capelli (dal catalogo stesso): (quasi solo capelli, con almeno uno shampoo o trattamento). Un «balsamo»
    o una «fiala» delle prime è per i capelli; delle seconde, se il titolo non dice viso, pelle o occhi."""
    per = defaultdict(Counter)
    for p in prodotti:
        per[p['brand']][p['category'] in ('shampoo', 'capelli')] += 1
    quasi_solo = {m for m, c in per.items() if sum(c.values()) >= 3 and c[True] / sum(c.values()) >= 0.6}
    anche = {m for m, c in per.items() if c[True]}
    return quasi_solo, anche


# ── IL TIPO ────────────────────────────────────────────────────────────────────────────────────────────────────────────
# Ogni regola: (tipo, espressione sul titolo). La prima che vale decide; l'ordine conta (un «contorno occhi in gel» è
# contorno occhi, non crema; una «lozione detergente viso e occhi» è un detergente; un «siero solare SPF 50» è un solare).
REGOLE_TIPO = [
    ('cerotti', r'(cerott|patch\w*).{0,50}(brufol|acne|imperfez|blemish|pimple|granitos|\bspot|zit|\bac\b)|(brufol|acne|imperfez|blemish|pimple|granitos|antibrufol).{0,50}(cerott|patch)|mighty patch|master patch|clear ?spot ?(patch|dot|sticker)|zitproof|\bspot patch'),
    ('detergenti', r'detergent|deterge\b|cleans|struccant|demaquill|micellar|nettoyant|\blavant|\bwash\b(?! ?-?off)|face wash|syndet|pane dermatologic|saponett|\bsapone\b|whip\b|gel to water|\bfoam\b|\bh2o\b'),
    ('occhi', r'contorno (degli )?occhi|\beyes?\b|eye ?lift|eye ?contour|\byeux\b|occhiaie|\bborse\b|palpebr|\bocchi\b|trattamenti occhi'),
    ('solari', r'\bspf ?\d+|\bkpf\b|protezione solare|protezioni solari|\bsolar[ei]\b|\bsun ?(cream|screen|stick|serum|essence|milk|fluid|gel|block|lotion|spray|cushion|protect)|\bsun\b|\buv\b ?(defen|mune|serum|essence|shield|protect|expert|aqua|daily)|fotoprotett|anthelios|photoderm|heliocare|photo reverse|capital soleil|soleil'),
    ('maschere', r'maschera|maschere|\bmasks?\b|\bmasque\b|sheet\b|\bpack\b|sleeping|overnight (mask|pack)'),
    ('esfolianti', r'peeling|\bpeel\b|esfolia|exfoli(?!ac\b)|\bscrub\b|gommage|gommant|\baha\b|\bbha\b|\bpha\b|glycolic|glicolic|salicyl|salicilic|mandelic|whitehead|blackhead|\bpads?\b|dischett|micro-?peel|enzym|\bspot block\b'),
    ('tonici', r'\btonico\b|\btoner\b|\btonic\b|lozione tonica|\bessence\b|\bessenza\b|first care|\bmist\b|\bbrume\b|nebbia|acqua termale|thermal water|skin softener|\bemulsion water'),
    ('sieri', r'\bsier[oi]\b|\bserum\b(?!-?infused)|\bampoule\b|\bampolla\b|\bfial[ae]\b|booster|concentrat|\bdrops?\b|\bgocce\b|olio viso|(face|facial) oil\b(?!-? ?free)|\boil serum\b|\bcapsule\b(?! cream)'),
    # «gel schiumogeno», «gel moussant» (1/1/2027, sì del PO; la stessa regola sta in traduci.PASSAGGI): dopo i sieri, così una confezione
    # doppia con una fiala («Ampoule Flash + Gel Moussant») resta un siero
    ('detergenti', r'\bschiumogen[oa]\b|\bmoussante?\b'),
    ('creme', r'\bcrem[ae]\b|\bcream\b|\bcreme\b|gel-?crema|emulsione|emulsion\b|\bfluid[oa]?\b|\bbalsamo\b|\bbalm\b|\bbaume\b|\blozione\b|\blotion\b|\blatte\b|\bgel\b|moisturi[sz]er|hydrator|\bjelly\b'),
]
# un integratore finito altrove («Gel Forcapil 60 pezzi», «Anacaps … 30 Capsule Gel»): capsule e compresse da bere
# (solo fra i capelli: le capsule viso, «Ceramide Capsules», restano cosmetici). «60 pezzi» per i capelli sono capsule.
INTEGRATORE = r'\bintegrator|\b\d+ ?(capsule|compresse|cps|cpr|softgel|perle|bustine|tavolette|opercoli)\b|capsule gel|\b\d{2,3} ?pezzi\b'
VISO = r'\bsier|\bserum|\bcrem|\bcream|\bviso\b|\bface\b|\bmask|maschera|\bpelle\b|\bocchi\b|\beyes?\b|\blabbra\b|\bstick\b|visage|rugh|anti-?eta|lift|cerott|patch|\bfial'


def tipo_di(p, scheda, tit, dneg, desc, cat, capelli_marche):
    """(tipo, sottotipo forzato o None, perché)."""
    pas = p['scheda'].get('passaggio')
    quasi_solo, anche = capelli_marche
    # 1. gli integratori: la regola del passaggio è già fatta bene (prova_passaggi.py), si tiene; salvo le capsule da
    # mettere sul viso («Retinol capsule antietà» di Darphin), e si aggiungono quelli finiti fra i capelli
    if pas == 'integratore' and not (re.search(r'\bretinol|\bsier|\bserum|wrinkle', tit) and not re.search(r'integrator|compress|bustin|tavolett|softgel|\borale?\b', tit)):
        return 'integratori', None, 'passaggio: integratore'
    if pas in ('trattamento cute', 'shampoo', 'balsamo e maschera capelli') and re.search(INTEGRATORE, tit) and not re.search(VISO.replace('|\\bfial', ''), tit) and not re.search(r'shampo|lozione|spray|elisir|elixir', tit):
        return 'integratori', None, f'titolo: «{re.search(INTEGRATORE, tit).group(0)}»'
    # 2. fuori dal catalogo: corpo, trucco e colore, presidi (sul titolo; il corpo anche sulla categoria del negozio)
    for sotto, rx in FUORI:
        m = cerca(rx, tit)
        if m and not (sotto == 'corpo' and re.search(r'\bviso\b|\bface\b|visage', tit) and not re.search(r'\bmani\b|\bhand\b|\bpiedi\b', tit)):
            return 'fuori', sotto, f'titolo: «{m.group(0)}»'
    # (la categoria del negozio non basta se la descrizione dice «viso e corpo»: l'olio Triderm di BioNike)
    if re.search(r'body butter|bagno e corpo|igiene corpo', cat) and not re.search(r'\bviso\b|\bface\b|atopic|\bato\b', tit) and not re.search(r'\bviso\b|\bface\b', desc):
        return 'fuori', 'corpo', f'categoria del negozio: «{cat[-40:]}»'
    # 3. capelli: le parole, o una marca per capelli con un prodotto che può essere per capelli, o la descrizione
    m = cerca(CAPELLI_PAROLE, tit)
    deterge = re.search(REGOLE_TIPO[1][1], tit)
    marca_cap = (p['brand'] in quasi_solo and re.search(r'balsamo|maschera|\bmask|\bmsq\b|fial|lozione|siero|serum|olio|\boil\b|spray|crema|gel|trattamento', tit)) \
        or (p['brand'] in anche and re.search(r'(\b|\d)fial', tit) and not re.search(VISO.replace('|\\bfial', ''), tit) and not deterge)
    desc_cap = re.search(r'balsamo|maschera|\bmask\b', tit) and re.search(r'\bcapelli\b|\bhair\b|chiome?\b', desc[:400]) \
        and not re.search(r'\bviso\b|\bface\b|\blabbra\b', tit) and not deterge
    if m or marca_cap or desc_cap or pas in ('shampoo', 'trattamento cute', 'balsamo e maschera capelli'):
        # uno shampoo, anche 2 in 1 («Shampoo Balsamo»); non il balsamo «dopo shampoo» né il pre-shampoo
        if re.search(r'shampo', tit) and not re.search(r'dopo-?shampo|pre-?shampo|^(balsamo|maschera|conditioner)\b', tit):
            return 'shampoo', None, 'titolo: «shampoo»'
        if pas == 'shampoo' and not re.search(r'balsamo|conditioner|maschera|\bmask|pre-?shampo', tit):
            return 'shampoo', None, 'passaggio: shampoo'
        if pas == 'barba' or re.search(r'\bbarba\b|beard|dopobarba|after ?shave|rasatura', tit):
            return 'barba', None, 'titolo: barba'
        # una crema o un detergente per il viso di una marca per capelli (Klorane) non è per la testa
        if not m and (deterge or re.search(r'\bviso\b|\bface\b|\bpelle\b|\bocchi\b', tit)) and pas not in ('shampoo', 'trattamento cute', 'balsamo e maschera capelli'):
            pass
        else:
            perche = f'titolo: «{m.group(0)}»' if m else ('marca per capelli' if marca_cap else ('descrizione: capelli' if desc_cap else f'passaggio: {pas}'))
            return 'capelli', None, perche
    if pas == 'barba' or re.search(r'\bbarba\b|beard|dopobarba|after ?shave|rasatura', tit):
        return 'barba', None, 'titolo: barba'
    # 4. le regole sul titolo, poi il descrittore del negozio (50 ml), poi il passaggio. Le parole generiche di una crema
    # («gel», «lozione», «fluido») valgono dopo il descrittore: «High Purity Gel, Gel Viso Detergente» è un detergente.
    # Il descrittore «Tonico Viso …» di 50 ml è un tonico, anche quando aggiunge «detergente».
    if dneg.startswith('tonico') and not deterge and not re.search(r'\bsier|\bserum|\bcrem|\bcream|\bmask|essence', tit):
        return 'tonici', None, 'descrittore del negozio: «tonico»'
    for testo, fonte, regole in ((tit, 'titolo', REGOLE_TIPO[:-1]), (dneg, 'descrittore del negozio', REGOLE_TIPO), (tit, 'titolo', REGOLE_TIPO[-1:])):
        for tipo, rx in regole:
            m = re.search(rx, testo or '')
            if not m:
                continue
            # i cerotti per gli occhi non sono per i brufoli
            if tipo == 'cerotti' and re.search(r'occhi|occhiaie|\beyes?\b', testo):
                continue
            # i solari: un SPF basso in una crema da giorno è una crema con SPF, non un solare (sotto 30, non «solare»)
            if tipo == 'solari':
                spf = spf_di(p, testo)
                # (fino a 30 compreso se il nome dice proprio «crema giorno» o «day cream»)
                giorno = re.search(r'\bgiorno\b|\bday\b', testo)
                if spf and (spf < 30 or (spf <= 30 and giorno)) \
                        and not re.search(r'protezione solare|\bsolar|sun ?(cream|screen|stick|block)|anthelios|photoderm|heliocare', testo) \
                        and re.search(r'\bcrem|\bcream|\bgiorno\b|\bday\b|fluid|emuls', testo):
                    return 'creme', 'spf', f'{fonte}: SPF {spf:g} in una crema da giorno'
                if re.search(r'\bsun\b', m.group(0)) and re.search(r'after ?sun|dopo ?sole', testo):
                    continue
            # un esfoliante con «maschera» nel nome è una maschera esfoliante
            if tipo == 'esfolianti' and re.search(r'maschera|\bmask|masque', testo):
                return 'maschere', 'esfoliante', f'{fonte}: «{m.group(0)}» in una maschera'
            # una crema da notte «con esfoliazione delicata» resta una crema da notte
            if tipo == 'esfolianti' and re.search(r'crema (da )?notte|night cream', testo):
                continue
            # un acido nominato in un siero o una crema non fa un esfoliante: decide la forma, se c'è
            if tipo == 'esfolianti' and re.match(r'aha|bha|pha|glycolic|glicolic|salicyl|salicilic|mandelic', m.group(0)) \
                    and re.search(r'\bsier|\bserum|\bcrem|\bcream|\bgel\b|\bfluid|\bfial|ampoule|\bmask|maschera', testo) \
                    and not re.search(r'peel|esfolia|exfoli(?!ac\b)|tonic|toner|lozione|liquid|solution|soluzione', testo):
                continue
            # «essence» nei nomi coreani dei sieri («Sun Essence», «Essence Mask») resta tonico solo se non dice anche
            # siero, crema o fiala
            if tipo == 'tonici' and re.search(r'\bsier|\bserum|\bcrem|\bcream|ampoule|\bfial|\bmask', testo):
                continue
            # «Concentrate Cream», «Capsule Cream», «Booster … Cream»: è una crema
            if tipo == 'sieri' and re.match(r'concentrat|capsule|booster|drop', m.group(0)) and re.search(r'\bcrem|\bcream\b', testo):
                return 'creme', None, f'{fonte}: «{m.group(0)}» in una crema'
            return tipo, None, f'{fonte}: «{m.group(0)}»'
    t = DA_PASSAGGIO.get(pas)
    return (t or 'creme'), None, f'nessuna parola del tipo nel titolo: dal passaggio «{pas}»'


def spf_di(p, testo=''):
    m = re.search(r'\b[sk]pf ?(\d+)', testo or '')
    if m:
        return float(m.group(1))
    return p['scheda'].get('spf')


# ── IL SOTTOTIPO ─────────────────────────────────────────────────────────────────────────────────────────────────────
# Per ogni tipo una lista ordinata (sottotipo, espressione): vale la prima che trova qualcosa nel titolo, poi nel
# descrittore del negozio; alcune guardano anche la descrizione (solo le parole che lì non sono ambigue).
SOTTO = {
    'detergenti': [
        ('esfoliante', r'scrub|gommag|gommant|esfolia|exfoli|polvere|powder|enzim|enzym|microgran'),
        ('olio', r'\bolio\b|\boil\b(?!-? ?free)|huile'),
        ('balsamo', r'\bbalsamo\b|\bbalm\b|\bbaume\b|\bburro\b|sorbet'),
        ('micellare', r'micellar|\blozione\b|\blotion\b|\btonico\b|cleansing water|acqua detergente|eau (micellaire|nettoyante)|bifasic'),
        ('latte-crema', r'\blatte\b|\bmilk\b|\blait\b|\bcrema\b|\bcream\b|\bcreme\b|emulsione'),
        ('solido', r'\bpane\b|saponett|\bsapone\b|solido|\bbar\b|syndet'),
        ('gel', r'\bgel\b|jelly'),
        ('schiuma', r'schiuma|mousse|\bfoam|whip|schiumogen|espuma'),
    ],
    'tonici': [
        ('mist', r'\bmist\b|\bspray\b|\bbrume\b|nebbia|acqua termale|thermal'),
        ('essenza', r'essence|essenza|first care|treatment essence'),
        ('tonico', r'tonico|toner|\btonic\b|softener|lozione|lotion|water'),
    ],
    'esfolianti': [
        ('localizzato', r'localizzat|\bspot\b|\bsos\b|s\.o\.s|asciugare i brufoli|drying|\bstick\b|roll-?on|singol\w* brufol'),
        ('dischetti', r'dischett|\bpads?\b|salviett|\bpeel pad'),
        ('scrub', r'scrub|gommag|gommant|granul|polvere|powder|enzim|enzym'),
        ('siero', r'\bsier|\bserum|\bampoule|\bfial'),
        ('lozione', r'lozione|lotion|liquid|toner|tonico|\btonic|solution|soluzione|essence|essenza|fluido|fluid|\bacido \w+ \d+ ?%|\bacid \d+ ?%'),
        ('crema-gel', r'\bcrem|\bcream|\bgel\b|balsamo|balm|overnight treatment'),
        ('risciacquo', r'peel|risciacqu|rinse|mousse|schiuma|\bfoam|dermabrasion'),
    ],
    'creme': [
        ('notte', r'\bnotte\b|\bnight\b|\bnuit\b|overnight|sleeping|notturn'),
        ('spf', r'\b[sk]pf ?\d+'),
        ('emollienti', r'emollient|relipidant|lipid-?replenish|\bato\b|atopic|xerosi|pelli molto secche|\bxemose\b|topialyse|exomega|dexeryl|lipikar'),
        ('barriera', r'\bcica\b|cicaplast|cicalfate|cicabio|cica-|barrier|barriera|ripar|repair|\brelief\b|baume b5|\bb5\b|pantenol|panthenol'),
        ('leggere', r'gel-?crema|crema-?gel|gel cream|cream gel|\bgel\b|water ?cream|aqua cream|\bfluid|emulsion|\blotion\b|\blozione\b|oil-?free|opacizzant|\bmatt|sorbet|jelly|leggera|\blight\b|\bfresh\b|frais|hydrator\b'),
        ('ricche', r'\bricca\b|\brich\b|enriched|\briche\b|nutrient|nourish|nutrition|\bbalsamo\b|\bbalm\b|\bbaume\b|\bburro\b|butter|intens\w* ?(moist|cream)|extra dry|\bdense\b|\bconfort\b|comfort'),
        ('classiche', r'\bcrem[ae]\b|\bcream\b|\bcreme\b|moisturi[sz]er|\bemulsione\b'),
    ],
    'solari': [
        ('colorate', r'colorat|tinted|ivory|beige|\bshade\b|\bteint|\btinta\b|\bcolor\b|tone ?up|\bbb\b|\bcc\b|cushion|compatt|cipria|powder|polvere'),
        ('stick', r'stick\b|smoothing bar'),
        ('spray', r'\bspray\b|\bmist\b|\bbrume\b|nebbia|aerosol'),
        ('fluidi', r'fluid|\blatte\b|\bmilk\b|lotion|lozione|\bgel\b|water|aqua|acqua|watery|essence|essenza|\bserum\b|\bsiero\b|invisible|\blight\b|legger|emulsion|\bdrops?\b|liquid'),
        ('creme', r'\bcrem[ae]\b|\bcream\b|\bcreme\b|balsamo|balm'),
    ],
    'occhi': [
        ('patch', r'patch|cerott|maschera|\bmask|masque|\bpads?\b|hydrogel'),
        ('siero', r'\bsier|\bserum|concentrat|ampoule|\bfial|\bdrops?\b|essence'),
        ('gel-fluido', r'\bgel\b|fluid|roll-?on|lozione|lotion|jelly'),
        ('crema', r'\bcrem|\bcream|\bcreme|balsamo|\bbalm|\bbaume|stick'),
    ],
    'maschere': [
        ('tessuto', r'sheet|tessuto|bio-?cellulos|hydrogel|idrogel|\d+ ?(ea|pcs?|pz|pezz[oi]|cad|fogli|sheets?)\b|\bea\b|\b1 ?x\b|jelly mask|gel mask|\bdr\. mask'),
        ('peel-off', r'peel[- ]?off|modeling|modelling|alginat|rubber'),
        ('notte', r'\bnotte\b|\bnight\b|overnight|sleeping|notturn'),
        ('argilla', r'argill|\bclay\b|\bfango\b|\bmud\b|carbon|charcoal|kaolin|caolino|purificant|purifying|sebo-?regolatr|purifiant'),
        ('esfoliante', r'peel|esfolia|exfoli|enzim|enzym|\baha\b|\bbha\b|\bpha\b|glicolic|glycolic|salicil|salicyl|scrub|gommag|gommant'),
        ('crema-gel', r'\bcrem|\bcream|\bgel\b|\bpack\b|wash ?off|balm|balsamo|\bstick\b|mousse|maschera|\bmask|masque'),
    ],
    'cerotti': [
        ('con-attivi', r'microag|micro-?dart|micro-?point|microneedl|acido salicilico|salicyl|tea tree|niacinamide|\bcica\b|centella|\bbha\b'),
        ('idrocolloidali', r'idrocolloid|hydrocolloid|cerott|patch'),
    ],
    'shampoo': [
        ('secco', r'\bsecco\b.*shampo|shampo\w* secco|dry shampoo'),
        ('colore', r'\bviola\b|silver|argent|biond|antigiallo|no yellow|purple|colorat|color\b|colour'),
        ('forfora', r'forfora|antiforfora|dandruff|pellicul|squam|\bds\b|seborroic|kelual|squanorm|psoria|psoris|psomed|cheratoattiv|catrame|zincation|\burea\b'),
        ('caduta', r'caduta|anticaduta|anti-?chute|hair ?loss|rinforz|fortific|energizzant|stimolant|crescita|follicol|diradament|densit|tricoage|\bforza\b|nioxin|prevention|keratine forte|menopausa'),
        ('grassi', r'\bgrass|sebo|purificant|riequilibrant|seboregol|astringent|oily|\bpurif|clarif|igienizz|rinfrescant'),
        ('sensibile', r'sensibil|lenitiv|calmant|\bcalm\b|dermatolog|delicat\w* dermat|irritat|prurit|atopic|\bato\b|tolleranz|low ph|soothing'),
        ('secchi', r'secch|nutrient|nutri|idratant|hydrat|moisture|riparat|repair|ristruttur|damage|sfibrat|crespi|\bdry\b|disciplin|morbid|\brich\b|bond|rigener|regener'),
        ('frequente', r'frequen|delicat|quotidian|\bdaily\b|tutti i giorni|neutro|\bmild\b|gentle|fluide'),
    ],
    'capelli': [
        ('sole', r'\bsolar|\bsole\b|\bkpf|\buv\b|\bspf'),
        ('scrub', r'scrub|esfolia|peeling|gommage'),
        ('styling', r'styling|\bgel per\b|definizion\w* (dei )?ricci|lacca|\bcera\b|\bpasta\b|mousse|attivatore ricci|bond shaper'),
        ('maschera', r'maschera|\bmask\b|masque|\bmsq\b|impacco'),
        ('balsamo', r'\bbalsamo\b|conditioner|apres-?shampo|dopo-?shampo'),
        ('lozione-fiale', r'fial|ampoll|lozione|lotion|tonico|liquid|\bcuoio capellut|\bcute\b|scalp|caduta|ricrescita|follicol|transdermic|forfora|cherato|pre-?shampo|\bshots?\b'),
        ('siero-olio', r'\bsier|\bserum|\bolio\b|\boil\b|elisir|elixir'),
        ('senza-risciacquo', r'senza risciacquo|leave-?in|\bspray\b|crema|cream|latte|\bmilk\b|fluid|trattamento|bond|nutrient|thermique|termoprotett|\bheat\b'),
    ],
    'barba': [
        ('rasatura', r'dopobarba|after ?shave|rasatura|da barba|shaving'),
        ('detergente', r'shampo|deterg|sapone|wash'),
        ('olio', r'\bolio\b|\boil\b'),
        ('balsamo-crema', r'balsamo|crema|cream|balm|gel'),
    ],
}

# gli integratori: il sottotipo è l'ingrediente che li definisce (si cercano per «collagene», «biotina», «vitamina D»)
INTEGRATORI = [
    ('collagene', r'collagen'),
    ('sonno', r'melatonin|\bsonno\b|sleep|valerian|passiflor|escolzia'),
    ('omega-3', r'omega ?-?3|\bdha\b|\bepa\b|olio di pesce|\bpesce\b|krill|fish oil|algalin'),
    ('vitamina-d', r'vitamin[ae]? d\b|vit\.? ?d3?\b|\bd3\b|colecalciferol'),
    ('magnesio', r'magnesi'),
    ('vitamine-b', r'\bb12\b|vitamin[ae]? b\d*\b|gruppo b|\bb-?dyn|\bb complex|acido folico|folat|cobalamin'),
    ('probiotici', r'probiotic|fermenti|lactobac|bifido|\bpsyllium\b'),
    ('capelli-unghie', r'capell|\bhair\b|unghi|\bnails?\b|biotin|cheratin|keratin|cistin|cystin|miglio|bioscalin|crescina|tricoage|forza'),
    ('pelle-sole', r'\bpelle\b|\bskin\b|polypodium|fernblock|carotene|astaxant|licopen|lycopen|abbronzatur|\bsole\b|\bsun|solare|heliocare|bronze|ialuronic|hyaluron|antiossidant|\bbeauty\b|bellezza|glutation|ceramid|imedeen|dermae|xerolact|sebiaclear'),
    ('zinco', r'\bzinc|selenio|selenium'),
    ('multivitaminici', r'multivitamin|multi-?vit|vitamine e minerali|polivitamin|\bmulti\b|metaviva'),
]


def sottotipo_di(tipo, p, tit, dneg, desc, att):
    if tipo == 'integratori':
        for sotto, rx in INTEGRATORI:
            m = cerca(rx, tit, dneg)
            if m:
                return sotto, f'«{m.group(0)}»'
        att_n = {a['nome'] for a in p['scheda'].get('attivi') or []}
        if att_n & {'biotina'}:
            return 'capelli-unghie', 'biotina fra gli attivi'
        return 'altri', None
    if tipo == 'sieri':
        if cerca(r'\bolio\b|\boil\b|huile', tit) and not cerca(r'oil-?free|oil control|in olio\b', tit):
            return 'olio', '«olio» nel titolo'
        if att:
            gruppo = SIERI_DA_ATTIVO.get(att[0]['id'])
            # un siero col retinoide non è un'alternativa al retinolo, anche se il bakuchiol viene prima
            if gruppo == 'alternative-retinolo' and any(a['id'] == 'retinoidi' for a in att):
                gruppo = 'retinoidi'
            if gruppo:
                return gruppo, f"attivo principale: {att[0]['id']} ({att[0]['fonte']})"
        # senza un attivo riconosciuto, i sieri per le macchie e la luminosità si riconoscono dal nome
        m = cerca(r'anti-?macchi|antimacchi|anti-?pigment|depigment|illuminant|uniformant|brighten|dark spot|white|melano|tone control|discromi', tit, dneg)
        if m:
            return 'antimacchia', f'«{m.group(0)}» nel titolo, senza un attivo riconosciuto'
        return 'altri', 'nessun attivo riconosciuto'
    for sotto, rx in SOTTO.get(tipo, []):
        m = cerca(rx, tit, dneg)
        if m:
            return sotto, f'«{m.group(0)}»'
    # la descrizione, solo per le parole che lì non sono ambigue
    if tipo == 'maschere':
        m = re.search(r'sheet mask|maschera in tessuto|in tessuto|bio-?cellulosa|hydrogel', desc)
        if m:
            return 'tessuto', f'descrizione: «{m.group(0)}»'
    if tipo == 'creme':
        m = re.search(r'\bcrema (da )?notte\b|\bnight cream\b', desc[:300])
        if m:
            return 'notte', f'descrizione: «{m.group(0)}»'
    if tipo == 'cerotti':
        return 'idrocolloidali', 'cerotto senza attivi nominati'
    # la forma scritta all'inizio della descrizione del negozio, dove il titolo non la dice («Contorno occhi Densitium»)
    forme = {'detergenti': [('micellare', r'acqua micellare|micellar'), ('olio', r'olio detergente|olio struccante|cleansing oil'), ('balsamo', r'balsamo (detergente|struccante)|cleansing balm'),
                            ('latte-crema', r'latte detergente|crema detergente'), ('gel', r'gel detergente|\bgel\b'), ('schiuma', r'schiuma|mousse|\bfoam')],
             'solari': [('stick', r'\bstick\b'), ('spray', r'\bspray\b'), ('colorate', r'colorat|tinted'), ('fluidi', r'fluido|fluid|\bgel\b|latte|lozione|texture leggera|ultra-?leggera'), ('creme', r'\bcrema\b|\bcream\b')],
             'occhi': [('patch', r'\bpatch|cerott'), ('siero', r'\bsiero\b|\bserum\b'), ('gel-fluido', r'\bgel\b|fluido|roll-?on'), ('crema', r'\bcrema\b|\bcream\b|balsamo')],
             'esfolianti': [('lozione', r'lozione|tonico|liquido'), ('siero', r'\bsiero\b'), ('crema-gel', r'\bcrema\b|\bgel\b'), ('risciacquo', r'risciacqu|schiuma|mousse')]}.get(tipo, [])
    for sotto, rx in forme:
        m = re.search(rx, desc[:300])
        if m:
            return sotto, f'descrizione: «{m.group(0)}»'
    # la texture delle schede (traduci.py), dove il titolo non la dice
    tx = p['scheda'].get('texture')
    da_tx = {'detergenti': {'gel': 'gel', 'mousse': 'schiuma', 'olio': 'olio', 'balsamo': 'balsamo', 'latte': 'latte-crema', 'acqua micellare': 'micellare'},
             'creme': {'gel': 'leggere', 'gel-crema': 'leggere', 'fluido': 'leggere', 'lozione': 'leggere', 'crema ricca': 'ricche', 'balsamo': 'ricche', 'crema': 'classiche'},
             'solari': {'fluido': 'fluidi', 'gel': 'fluidi', 'latte': 'fluidi', 'crema': 'creme', 'stick': 'stick'},
             'occhi': {'gel': 'gel-fluido', 'fluido': 'gel-fluido', 'crema': 'crema', 'crema ricca': 'crema', 'balsamo': 'crema', 'siero': 'siero'}}.get(tipo, {})
    if tx in da_tx:
        return da_tx[tx], f'texture della scheda: {tx}'
    return None, None


# ── GLI ATTIVI CHIAVE ────────────────────────────────────────────────────────────────────────────────────────────────
# ⚠️ L'INCI è in ordine di quantità. Sotto l'1% gli ingredienti possono stare in qualsiasi ordine: la riga dell'1% è il
# primo dei conservanti e degli additivi che non superano mai l'1% (fenossietanolo, profumo…). Chi sta sopra la riga è
# davvero nella formula; sotto, può essere una traccia. Per gli attivi che lavorano a dosi basse (retinoidi, peptidi,
# ceramidi, acido ialuronico, bakuchiol) la riga non basta a dire «traccia»: per loro conta anche il nome nel titolo.
RIGA_1 = re.compile(r'^(PHENOXYETHANOL|PARFUM|FRAGRANCE|PERFUME|AROMA|ETHYLHEXYLGLYCERIN|SODIUM BENZOATE|POTASSIUM SORBATE|CHLORPHENESIN|BENZYL ALCOHOL|'
                    r'DISODIUM EDTA|TETRASODIUM EDTA|TRISODIUM EDTA|SODIUM DEHYDROACETATE|DEHYDROACETIC ACID|METHYLPARABEN|PROPYLPARABEN|SORBIC ACID|BENZOIC ACID|'
                    r'1,2-HEXANEDIOL|HEXANEDIOL)\b')
# l'attivo nell'INCI, per gruppo (gli id di src/data/attivi.json)
INCI_GRUPPO = {
    'retinoidi': r'\bRETINOL\b|\bRETINAL\b|RETINALDEHYDE|RETINYL|HYDROXYPINACOLONE RETINOATE',
    'bakuchiol': r'BAKUCHIOL', 'niacinamide': r'NIACINAMIDE', 'vitamina-c': r'ASCORBIC ACID|ASCORBYL|ASCORBATE|ETHYL ASCORBIC',
    'ialuronico': r'HYALURON', 'salicilico': r'SALICYLIC ACID|BETAINE SALICYLATE', 'aha-pha': r'(?<!POLY)GLYCOLIC ACID|LACTIC ACID|MANDELIC ACID|GLUCONOLACTONE|LACTOBIONIC ACID',
    'azelaico': r'AZELAIC ACID|AZELOYL', 'antimacchia': r'TRANEXAMIC|ISOBUTYLAMIDO THIAZOLYL RESORCINOL|ARBUTIN', 'ceramidi': r'CERAMIDE',
    'peptidi': r'PEPTIDE|PALMITOYL (TRI|TETRA|PENTA|HEXA|OLIGO)|ACETYL HEXAPEPTIDE', 'pantenolo': r'PANTHENOL', 'centella': r'CENTELLA|MADECASSOSIDE|ASIATICOSIDE',
    'urea': r'^UREA$', 'zinco': r'ZINC PCA|ZINC GLUCONATE|ZINC SULFATE',
}
DOSE_BASSA = {'retinoidi', 'peptidi', 'ceramidi', 'ialuronico', 'bakuchiol', 'centella', 'antimacchia'}
# l'attivo nominato nel titolo del negozio
NEL_TITOLO = {
    'retinoidi': r'retin(ol|al|oid|olo|ale)|\bhpr\b|granactive', 'bakuchiol': r'bakuchiol', 'niacinamide': r'niacinamid|\bb3\b|vitamina b3',
    'vitamina-c': r'vitamin[ae]? ?c\b|vita-?c\b|\bvit\.? ?c\b|ascorb|\bthio-?c\b|c-tetra|\bcf\b|\bce ferulic|\bcg\b|vitamin activ c',
    'ialuronico': r'ialuron|hyaluron|\bhyal|\bhyalu\b|jaluron|hydra ?filler',
    'salicilico': r'salicil|salicyl|\bbha\b|\blha\b', 'aha-pha': r'glicolic|glycolic|lattico|lactic|mandelic|\baha\b|\bpha\b|gluconolact',
    'azelaico': r'azelai|azelac|\baz\b', 'antimacchia': r'tranexam|\btxa\b|thiamidol|tiamidol|arbutin', 'ceramidi': r'ceramid',
    'peptidi': r'peptid|matrixyl|argirelin|collagen booster|pdrn', 'pantenolo': r'pantenol|panthenol|\bb5\b|pantothenic', 'centella': r'centella|\bcica\b|madeca|cicaplast|cicalfate',
    'urea': r'\burea\b|ureadin', 'zinco': r'\bzinc', }
SIERI_DA_ATTIVO = {'vitamina-c': 'vitamina-c', 'niacinamide': 'niacinamide', 'retinoidi': 'retinoidi', 'bakuchiol': 'alternative-retinolo', 'peptidi': 'peptidi',
                   'ialuronico': 'ialuronico', 'salicilico': 'acidi', 'aha-pha': 'acidi', 'antimacchia': 'antimacchia', 'azelaico': 'azelaico',
                   'centella': 'lenitivi', 'pantenolo': 'lenitivi', 'ceramidi': 'ceramidi', 'urea': 'altri', 'zinco': 'altri'}


def attivi_chiave(p, scheda, tit, attivi_sito, desc=''):
    """Gli attivi chiave in ordine d'importanza: [{id, fonte, perc?}]. Il primo è il principale."""
    # il bakuchiol non è un retinoide (S1, 18/12/2026): «retinol alternative» nel titolo e «alternativa al retinolo» nella
    # descrizione non fanno un retinoide (la regola è una sola, in inci.py)
    tit_r = _SENZA_RETINOLO.sub(' ', tit)
    peso = {a['id']: a.get('peso', 1) for a in attivi_sito}
    gruppo_di = {n: a['id'] for a in attivi_sito for n in a['nomi']}
    perc = {}
    for a in p['scheda'].get('attivi') or []:
        g = gruppo_di.get(a['nome'])
        if g and a.get('perc'):
            perc[g] = max(perc.get(g, 0), a['perc'])
    dati = {gruppo_di[a['nome']] for a in p['scheda'].get('attivi') or [] if a['nome'] in gruppo_di}
    inci = [x.strip().upper() for x in scheda.get('inci') or [] if x]
    riga = next((i for i, x in enumerate(inci) if RIGA_1.search(x)), len(inci))
    pos = {}
    for g, rx in INCI_GRUPPO.items():
        i = next((i for i, x in enumerate(inci) if re.search(rx, x)), None)
        if i is not None:
            pos[g] = i
    out = []
    for g in set(dati) | set(pos) | {g for g, rx in NEL_TITOLO.items() if re.search(rx, tit_r if g == 'retinoidi' else tit)}:
        if g not in peso:
            continue
        nominato = bool(re.search(NEL_TITOLO.get(g, r'$^'), tit_r if g == 'retinoidi' else tit))
        if nominato:
            fonte, rango = 'nel titolo', 0
        elif g in perc:
            fonte, rango = f'{perc[g]:g}% dichiarato', 1
        elif g in pos and pos[g] < riga:
            fonte, rango = f'{pos[g] + 1}° nell\'INCI', 2
        elif g in pos and g in DOSE_BASSA and pos[g] < riga + 6:
            fonte, rango = f'{pos[g] + 1}° nell\'INCI, sotto l\'1%', 3
        elif not inci and g in dati:
            if g == 'retinoidi' and desc and not re.search(r'retin', _SENZA_RETINOLO.sub(' ', desc), re.I):
                continue  # la scheda l'ha letto in «alternativa al retinolo»: si rifà giusta al prossimo giro delle schede
            fonte, rango = 'nella descrizione', 4
        else:
            continue  # una traccia in fondo all'INCI non è un attivo chiave
        m = re.search(NEL_TITOLO.get(g, r'$^'), tit)
        x = {'id': g, 'fonte': fonte, '_r': rango, '_p': pos.get(g, 99), '_t': m.start() if m else 999}
        if g in perc:
            x['perc'] = perc[g]
        out.append(x)
    # prima i nominati (il più pesante, se più d'uno; a pari peso chi è nominato prima), poi le percentuali,
    # poi chi viene prima nell'INCI; l'id chiude i pari, così il risultato non cambia da un giro all'altro
    out.sort(key=lambda x: (x['_r'], -peso.get(x['id'], 1) if x['_r'] <= 1 else x['_p'], -peso.get(x['id'], 1), x['_t'], x['_p'], x['id']))
    return [{k: v for k, v in x.items() if not k.startswith('_')} for x in out]


# ── IL FORMATO E IL MOMENTO ─────────────────────────────────────────────────────────────────────────────────────────
def formato_di(tipo, p):
    m = p['scheda'].get('misura') or {}
    v = m.get('valore')
    if not v or m.get('unita') not in ('ml', 'g'):
        return None
    if v <= 15 and tipo not in ('cerotti', 'integratori', 'occhi'):
        return 'mini'
    soglia = {'detergenti': 400, 'shampoo': 400, 'creme': 200, 'solari': 200, 'tonici': 300, 'capelli': 400}.get(tipo)
    return 'grande' if soglia and v >= soglia else None


def momento_di(tipo, sotto, tit):
    if sotto == 'notte' or re.search(r'\bnotte\b|\bnight\b|\bnuit\b|overnight|sleeping|notturn', tit):
        return 'sera'
    if tipo == 'solari' or sotto == 'spf' or re.search(r'\bgiorno\b|\bday\b|\bjour\b|\bdaily\b', tit):
        return 'giorno'
    return None


# gli INCI dei solari letti sui siti ufficiali dei marchi (18/12/2026), per chi non ha l'INCI nella scheda
_SM = Path(__file__).resolve().parent / 'inci-solari-marche.json'
SOLARI_MARCHE = json.loads(_SM.read_text())['solari'] if _SM.exists() else {}


def filtri_solari(scheda):
    """Solo minerali, solo chimici o misti: dall'INCI intero, quando c'è."""
    inci = [x.upper() for x in scheda.get('inci') or []]
    if len(inci) < 8:
        return None
    minerali = any(re.search(r'ZINC OXIDE|TITANIUM DIOXIDE', x) for x in inci)
    chimici = any(re.search(r'OCTOCRYLENE|AVOBENZONE|BUTYL METHOXYDIBENZOYLMETHANE|ETHYLHEXYL (METHOXYCINNAMATE|SALICYLATE|TRIAZONE)|HOMOSALATE|'
                            r'BIS-ETHYLHEXYLOXYPHENOL|METHYLENE BIS-BENZOTRIAZOLYL|DIETHYLAMINO HYDROXYBENZOYL|DROMETRIZOLE|TEREPHTHALYLIDENE|'
                            r'ETHYLHEXYL DIMETHYL PABA|PHENYLBENZIMIDAZOLE|TRIS-BIPHENYL TRIAZINE|DIETHYLHEXYL BUTAMIDO|POLYSILICONE-15|ISOAMYL P-METHOXYCINNAMATE|BENZOPHENONE', x) for x in inci)
    return 'minerali' if minerali and not chimici else 'chimici' if chimici and not minerali else 'misti' if minerali and chimici else None


# ── TUTTO INSIEME ────────────────────────────────────────────────────────────────────────────────────────────────────
def classifica(prodotti, schede, feed, attivi_sito):
    cap_marche = marche_capelli(prodotti)
    out = {}
    for p in prodotti:
        s = schede.get(p['id'], {})
        tit, dneg, desc, cat = testi(p, s, feed)
        tipo, sotto, perche_t = tipo_di(p, s, tit, dneg, desc, cat, cap_marche)
        att = attivi_chiave(p, s, tit, attivi_sito, desc) if tipo not in ('integratori', 'fuori') else []
        perche_s = None
        if sotto is None and tipo != 'fuori':
            sotto, perche_s = sottotipo_di(tipo, p, tit, dneg, desc, att)
        r = {'tipo': tipo, 'sottotipo': sotto}
        if att:
            r['attivi'] = [a['id'] for a in att]
        if tipo == 'solari':
            spf = spf_di(p, tit)
            if spf:
                r['spf'] = '50+' if spf >= 50 else '30' if spf >= 30 else 'sotto 30'
            fs = filtri_solari(s) or filtri_solari(SOLARI_MARCHE.get(p['id']) or {})
            if fs:
                r['filtri'] = fs
        mo = momento_di(tipo, sotto, tit)
        if mo:
            r['momento'] = mo
        fo = formato_di(tipo, p)
        if fo:
            r['formato'] = fo
        cat_tipo = TIPI[tipo][1]
        if cat_tipo and cat_tipo != categoria_sito(p):
            r['diverso'] = True  # la categoria del sito dice un'altra cosa: da rivedere
        parti = [perche_t]
        if perche_s:
            parti.append(f'sottotipo: {perche_s}')
        if att and tipo != 'sieri':
            parti.append('attivi: ' + ', '.join(f"{a['id']} ({a['fonte']})" for a in att[:3]))
        r['perche'] = ' · '.join(parti)
        out[p['id']] = r
    return out


# le correzioni dell'admin (src/data/catalogo.json, scritto dalla pubblicazione): la categoria scelta a mano vince sulla
# regola; «tipologie_no» sono gli spostamenti che il presidente ha detto di no in admin › Revisioni (id → «da>a»)
try:
    _CATALOGO = json.loads((DATI / 'catalogo.json').read_text())
except (OSError, ValueError):
    _CATALOGO = {}
MANO = {i: m['categoria'] for i, m in (_CATALOGO.get('modifiche') or {}).items() if m.get('categoria')}
NO = _CATALOGO.get('tipologie_no') or {}


def categoria_sito(p):
    """La categoria del catalogo in cui il prodotto sta oggi: quella scelta a mano in admin o, se no, quella della regola
    (i solari sono le creme con la protezione solare)."""
    if p['id'] in MANO:
        return MANO[p['id']]
    return 'solari' if p['category'] == 'creme' and 'protezione-solare' in (p.get('concerns') or []) else p['category']


def dai_feed(cartella, ids):
    """La descrizione e la categoria di ogni prodotto dai feed sul Mac (feeds-out): niente rete, solo i file già scaricati."""
    sys.path.insert(0, str(Path(__file__).parent))
    import fonti
    out = {}
    for n in [x['id'] for x in json.loads((DATI / 'negozi.json').read_text())['negozi'] if x['attivo']]:
        f = Path(cartella) / ('liki24.csv' if n == 'liki24' else f'{n}.raw')
        if not f.exists() or not hasattr(fonti, n):
            continue
        try:
            for r in getattr(fonti, n)(file=str(f)):
                pid = f"{r.get('prefisso')}-{r.get('id')}"
                if pid in ids:
                    out[pid] = {'d': (r.get('descrizione') or '')[:1500], 'c': r.get('categoria_negozio') or ''}
        except Exception as e:  # noqa: BLE001 un feed rotto non ferma gli altri
            print(f'{n}: {type(e).__name__}', file=sys.stderr)
    return out


def conta(cl):
    righe = []
    per_tipo = Counter(r['tipo'] for r in cl.values())
    for tipo, (nome, _, sotto) in TIPI.items():
        n = per_tipo.get(tipo, 0)
        if not n:
            continue
        ss = Counter(r['sottotipo'] for r in cl.values() if r['tipo'] == tipo)
        senza = ss.pop(None, 0)
        righe.append(f"{nome} ({tipo}): {n} · senza sottotipo {senza} · " + ', '.join(f'{sotto.get(k, k)} {v}' for k, v in ss.most_common()))
    return righe


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dai-feed', help='cartella dei feed (feeds-out) da cui leggere descrizioni e categorie dei negozi')
    ap.add_argument('--cache', default=str(R / 'feeds-out' / 'tipologie-feed.json'), help='dove tenere descrizioni e categorie lette dai feed')
    ap.add_argument('--sottotitoli', action='store_true', help='rimette a posto i sottotitoli dei capelli in prodotti.json (con --dai-feed lo fa sempre)')
    ap.add_argument('--campione', type=int, default=0, help='stampa N prodotti a caso (seme fisso) da rivedere a mano')
    ap.add_argument('--seme', type=int, default=1812)
    ap.add_argument('--uscita', default=str(DATI / 'tipologie.json'))
    a = ap.parse_args()
    prodotti = json.loads((DATI / 'prodotti.json').read_text())['prodotti']
    schede = json.loads((DATI / 'schede.json').read_text())['schede']
    attivi_sito = json.loads((DATI / 'attivi.json').read_text())['attivi']
    cache = Path(a.cache)
    if a.dai_feed:
        feed = dai_feed(a.dai_feed, {p['id'] for p in prodotti})
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(feed, ensure_ascii=False))
    else:
        feed = json.loads(cache.read_text()) if cache.exists() else {}
    cl = classifica(prodotti, schede, feed, attivi_sito)
    # ⚠️ DUE FILE (18/12/2026, T1-T4): il sito legge src/data/tipologie.json (leggero: niente «perché», che finirebbe nel
    # codice del catalogo al telefono); il «perché» resta solo per le proposte da rivedere in admin › Revisioni e, per
    # tutti, in feeds-out/tipologie-perche.json sul Mac. Il file del sito si riscrive solo se cambia qualcosa, così un
    # giro del mattino senza novità non mette in coda una pubblicazione.
    per_id = {p['id']: p for p in prodotti}
    proposte, fuori = {}, {}
    for i, r in cl.items():
        if r['tipo'] == 'fuori':
            fuori[i] = {'sottotipo': r['sottotipo'], 'perche': r['perche']}
        elif r.get('diverso'):
            da, verso = categoria_sito(per_id[i]), TIPI[r['tipo']][1]
            if NO.get(i) != f'{da}>{verso}':  # detto di no una volta, la stessa proposta non torna
                proposte[i] = {'da': da, 'a': verso, 'perche': r['perche']}
    sito = {i: {k: v for k, v in r.items() if k not in ('perche', 'diverso')} for i, r in cl.items()}
    doc = {
        '_nota': ("Le tipologie dei prodotti (scripts/catalogo/tipologie.py, ogni mattina dopo al_sito.py): tipo → sottotipo, attivi chiave, "
                  "SPF e filtri dei solari, momento, formato. «proposte»: i prodotti che stanno in una categoria del sito diversa dal loro "
                  "tipo, da rivedere in admin › Revisioni; «fuori»: quelli che non sono viso, capelli o integratori. Non si modifica a mano."),
        'tipi': {k: {'nome': v[0], 'categoria': v[1], 'sottotipi': v[2]} for k, v in TIPI.items()},
        'prodotti': dict(sorted(sito.items())),
        'proposte': dict(sorted(proposte.items())),
        'fuori': dict(sorted(fuori.items())),
    }
    testo = json.dumps(doc, ensure_ascii=False, indent=0, separators=(',', ':')) + '\n'
    uscita = Path(a.uscita)
    if not uscita.exists() or uscita.read_text() != testo:
        uscita.write_text(testo)
    # i sottotitoli dei prodotti per capelli nati come se fossero per la pelle (27/12/2026, titoli.sottotitolo_capelli)
    if a.dai_feed or a.sottotitoli:
        intero = json.loads((DATI / 'prodotti.json').read_text())
        mano, cambiati = titoli.titoli_a_mano(), []
        for p in intero['prodotti']:
            r = cl.get(p['id']) or {}
            if r.get('tipo') in ('capelli', 'shampoo') and not (mano.get(p['id']) or [None, None])[1]:
                nuovo = titoli.sottotitolo_capelli(p.get('subtitle') or '', 'shampoo' if r['tipo'] == 'shampoo' else r.get('sottotipo'), p['name'])
                if nuovo != (p.get('subtitle') or ''):
                    p['subtitle'] = nuovo
                    cambiati.append(p['id'])
        if cambiati:
            (DATI / 'prodotti.json').write_text(json.dumps(intero, ensure_ascii=False, separators=(',', ':')))
        print('sottotitoli dei capelli rimessi a posto:', len(cambiati))
    perche = R / 'feeds-out' / 'tipologie-perche.json'
    if perche.parent.exists():
        perche.write_text(json.dumps({'_aggiornato': str(date.today()), 'prodotti': dict(sorted(cl.items()))}, ensure_ascii=False, indent=0))
    print(f"{len(cl)} prodotti · descrizioni dei negozi per {len(feed)}")
    for r in conta(cl):
        print(' ', r)
    print('  tipo diverso dalla categoria del sito:', sum(1 for r in cl.values() if r.get('diverso')))
    if a.campione:
        rnd = random.Random(a.seme)
        ids = rnd.sample(sorted(cl), a.campione)
        P = {p['id']: p for p in prodotti}
        for i, pid in enumerate(ids, 1):
            p, r = P[pid], cl[pid]
            print(f"\n{i:02d} {pid} [{p['category']}] {schede.get(pid, {}).get('titolo', p['name'])}")
            print(f"   → {r['tipo']} / {r['sottotipo']} · attivi {r.get('attivi')} · {r['perche']}")
            print(f"   descr: {(feed.get(pid) or {}).get('d', '')[:220]}")


if __name__ == '__main__':
    main()
