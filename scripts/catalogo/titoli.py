"""TITOLO E SOTTOTITOLO di ogni prodotto, per tutti i feed (Federico, 16/10: «serve una normalizzazione dei
titoli e un sottotitolo, in modo che ogni feed che aggiungiamo vada a completare e non a sporcare»).

    Medicube                                   ← marca (a parte)
    Zero Pore One Day                          ← titolo: la linea o il modello
    Siero per la riduzione dei pori e …        ← sottotitolo: che cos'è e cosa fa

Come si riconosce la linea: una parola che nei titoli dei negozi compare spesso in minuscolo («antirughe»,
«idratante», «capelli») è una parola comune; una che compare quasi sempre con la maiuscola («Hydrotenseur»,
«Galactomyces», «Psomed») è un nome. Il vocabolario si impara dai titoli del feed di Liki24 (130 mila) e si tiene
in feeds-out/vocabolario.json. Senza una linea, il titolo resta il nome e il sottotitolo nasce dalla scheda
(tipo, attivo principale, a cosa serve), sempre in italiano.
"""
import csv, io, json, re
from collections import Counter
from pathlib import Path

R = Path(__file__).resolve().parents[2]
VOC = R / 'feeds-out' / 'vocabolario.json'

# le parole del tipo di prodotto: non sono mai il nome della linea
TIPO = set('''siero sieri serum sérum crema creme cream creams crème gel detergente detergenti cleanser cleansing schiuma foam mousse
lozione lotion tonico toner essenza essence fluido fluid emulsione latte milk olio oil balsamo balm baume maschera mask masque fiale fiala
ampoule ampolla shampoo shampooing capsule compresse cps cpr bustine stick spray booster peeling scrub esfoliante patch patches cerotti
cerotto contorno occhi eye eyes acqua water micellare micellar trattamento treatment integratore concentrato concentrate pads dischetti'''.split())
# parole inglesi generiche dei titoli K-beauty: possono stare dentro una linea («Sun Project»), non alla fine
INGLESI = set('''face daily sun cream gentle soothing hydrating moisturizing moisturizer moisturising cleansing deep light care skin
relief clear calming repair barrier brightening glow pure fresh mild intense intensive spf pa uv age pro men homme scalp hair the'''.split())
VUOTE = set('di da del dello della delle dei degli con per e ed o a al allo alla ai agli alle in nel nella su sul sulla il lo la le i gli un una uno the bio'.split())
ATTIVO = re.compile(r'^(acido|acid|retinol\w*|retinal\w*|niacinamid\w*|vitamina|vitamin|urea|ceramid\w*|peptid\w*|collagen\w*|centella|pantenolo|'
                    r'panthenol|zinco|zinc|bakuchiol|ialuronic\w*|hyaluronic|salicilic\w*|salicylic|glicolic\w*|glycolic|azelaic\w*|tranexamic\w*|'
                    r'arbutin\w*|squalan\w*|caffein\w*|biotin\w*|pha|aha|bha|lha|nad\+?|pdrn|txa)$', re.I)
TRADUCI = {'serum': 'siero', 'cream': 'crema', 'cleanser': 'detergente', 'foam': 'schiuma', 'toner': 'tonico', 'essence': 'essenza', 'mask': 'maschera',
           'lotion': 'lozione', 'oil': 'olio', 'balm': 'balsamo', 'fluid': 'fluido', 'milk': 'latte', 'water': 'acqua', 'eye': 'occhi', 'treatment': 'trattamento'}

_voc = None


def vocabolario():
    """Parola → quota di volte in cui compare in minuscolo nei titoli dei negozi."""
    global _voc
    if _voc is not None:
        return _voc
    if VOC.exists():
        _voc = json.loads(VOC.read_text())
        return _voc
    tot, minu = Counter(), Counter()
    f = R / 'feeds-out' / 'liki24.csv'
    csv.field_size_limit(10 ** 8)
    for x in csv.DictReader(io.StringIO(f.read_text('utf-8', 'replace')), delimiter='\t'):
        for i, w in enumerate(re.findall(r"[A-Za-zÀ-ÿ][\wÀ-ÿ'’-]*", x.get('title') or '')):
            if i == 0 or w.isupper():  # la prima parola ha sempre la maiuscola; le sigle non dicono niente
                continue
            lw = w.lower()
            tot[lw] += 1
            if w[0].islower():
                minu[lw] += 1
    _voc = {w: round(minu[w] / n, 2) for w, n in tot.items() if n >= 3}
    VOC.write_text(json.dumps(_voc, ensure_ascii=False))
    return _voc


# parole comuni che nei titoli hanno spesso la maiuscola ma non sono mai il nome di una linea (Friday, 16/10: tre carte
# «Complesso» nello stesso risultato)
COMUNI = set('complesso formula linea gamma collezione edizione nuovo nuova new classic original originale extra maxi mini'.split())


def _comune(w):
    lw = w.lower().strip('.,;:()[]')
    if lw in VUOTE or lw in TIPO or lw in COMUNI:
        return True
    q = vocabolario().get(lw)
    return q is not None and q >= 0.5


def _nome(w):
    """Una parola che fa parte del nome della linea."""
    pulita = w.strip('.,;:()')
    if not pulita:
        return False
    lw = pulita.lower()
    if lw in TIPO:
        return False
    if ATTIVO.match(pulita):
        return None  # un attivo sta nella linea solo in mezzo a lei («Galactomyces Pure Vitamin C»)
    if re.fullmatch(r'[\d.,]+[%+]?', pulita) or (len(pulita) == 1 and pulita.isalpha()) or pulita[0].isdigit():
        return None  # i numeri stanno con la linea solo se sono in mezzo a lei («Mineral 89», «Ultra30»)
    if lw.startswith('spf'):
        return False
    if pulita[0].isupper() or pulita[0].isdigit() or re.search(r'[A-Z]', pulita[1:]) or re.search(r'[\[\]+]', pulita):
        return not _comune(pulita) or lw in INGLESI or pulita.isupper()
    return False


def _frasi(nome):
    return [w for w in re.split(r'\s+', nome) if w]


# ⚠️ CONFEZIONI E PARENTESI FUORI DAL TITOLO (19/12/2026, scelta 92 del PO: «sistemare i titoli doppi e troppo lunghi»).
# I negozi coreani scrivono la confezione nel nome («Mask, 1pc», «(10ea)», «4ea», «6 Pairs», «/60pezzi», «*4EA», «1 x») e
# finiva nel titolo così com'era («Dr. Cica Pack, 5pcs»). Le parentesi commentano («New Verison of No.3 Porcelain…»),
# portano codici («Otc», «F», «Season7») o la variante («Pink», «Cover Beige 21»): il titolo si calcola sul nome senza
# confezione e senza parentesi. La confezione, in italiano («5 pezzi», «6 paia»), e la variante tornano nel titolo solo
# per distinguere due prodotti della stessa marca (rifinisci, più sotto); una variante che non serve a distinguere resta
# nel sottotitolo come prima.
_UNITA_IT = {'pezzo': ('pezzo', 'pezzi'), 'paio': ('paio', 'paia'), 'cerotto': ('cerotto', 'cerotti'), 'compressa': ('compressa', 'compresse'),
             'capsula': ('capsula', 'capsule'), 'bustina': ('bustina', 'bustine'), 'fiala': ('fiala', 'fiale'), 'perla': ('perla', 'perle'),
             'softgel': ('softgel', 'softgel'), 'tavoletta': ('tavoletta', 'tavolette'), 'gommosa': ('gommosa', 'gommose'), 'flaconcino': ('flaconcino', 'flaconcini')}
_UNITA_RX = [('pezzo', r'pcs?|ea|pz|pezz[oi]|cad|sheets?'), ('paio', r'pairs?|paia|paio|coppie'), ('cerotto', r'patch(?:es)?|cerott[oi]'),
             ('compressa', r'compress[ae]|cpr|tabs?|tablets?'), ('capsula', r'capsul[ae]|capsules|caps|cps'), ('bustina', r'bustin[ae]'),
             ('fiala', r'fial[ae]'), ('perla', r'perl[ae]'), ('softgel', r'softgels?'), ('tavoletta', r'tavolett[ae]'), ('gommosa', r'gommos[ae]'),
             ('flaconcino', r'flaconcin[oi]')]
_PEZZI = ('pezzo', 'paio', 'cerotto')  # i pezzi di una confezione; le altre sono dosi (compresse, fiale…)


def _rx_confezione(chiavi):
    unita = '|'.join(rx for k_, rx in _UNITA_RX if k_ in chiavi)
    x = r'|\s+[x×](?:\s*(\d+))?(?![\w%])' if 'pezzo' in chiavi else r'()'
    return re.compile(r'(?:\s*[,/*×]\s*|\s+[x×]\s+|\s+|^)(?:\d+\s*mm\s*[x×]\s*|\d+\s*\+\s*)?(\d+)(?:\s*(' + unita
                      + r')\b\.?\*?(?:\s+(?:di|da)\s+(?:\d+\s+)?[A-Za-zÀ-ÿ]+)?' + x + ')', re.I)


_CONFEZIONE = _rx_confezione({k_ for k_, _ in _UNITA_RX})
_CONFEZIONE_PEZZI = _rx_confezione(_PEZZI)
_COMMENTO = re.compile(r'\b(?:new|nuov[oa]|version|verison|versione|renewal|old|formerly|replaces?)\b', re.I)
_CODICE = re.compile(r'(?:otc|[a-z]|season\s*\d+|\d+\s*[a-z]{1,3})', re.I)


def _confezione_it(m):
    n, unita, per = m.group(1), m.group(2), m.group(3)
    if not unita:
        return f'{n} x {per}' if per else f"{n} {_UNITA_IT['pezzo'][int(n) != 1]}"
    chiave = next(k_ for k_, rx in _UNITA_RX if re.fullmatch(rx, unita, re.I))
    return f'{n} {_UNITA_IT[chiave][int(n) != 1]}'


def _senza_confezione(nome, solo_in_coda=True, rx=_CONFEZIONE, tolti=None):
    """(nome senza la confezione, confezione in italiano o None). «Mask, 5pc» → («Mask», «5 pezzi»). Per il titolo si toglie
    solo la confezione in coda o prima di una virgola: in mezzo al nome («Energy 90 compresse Promo») separa due parole
    che non vanno unite, e ci pensa la regola della linea (UNITA)."""
    for m in reversed(list(rx.finditer(nome))):
        if solo_in_coda and not re.match(r'\s*(?:$|[,;)])', nome[m.end():]):
            continue
        if tolti is not None:
            tolti.append(m.group(0))
        return _ripulisci(nome[:m.start()] + ' ' + nome[m.end():]), _confezione_it(m)
    return nome, None


def parti_del_nome(nome, tolti=None):
    """Il nome come lo legge il titolo, e a parte quello che serve solo a distinguere: (nome, confezione, variante fra
    parentesi). Le parentesi di soli segni restano: fanno parte della linea («Progression (+)» di Rilastil). In tolti, se
    c'è, finiscono le confezioni e i codici tolti, così come li scriveva il negozio."""
    confezione, varianti = None, []
    tolti = [] if tolti is None else tolti

    def parentesi(m):
        nonlocal confezione
        dentro = m.group(1).strip()
        if not re.search(r'[A-Za-zÀ-ÿ0-9]', dentro):
            return m.group(0)
        resto_, c = _senza_confezione(dentro)
        if c and not resto_.strip():
            confezione = confezione or c
            tolti.append(dentro)
        elif _CODICE.fullmatch(dentro):
            tolti.append(dentro)
        elif not _COMMENTO.search(dentro):
            varianti.append(dentro)
        return ' '
    nome = re.sub(r'\(([^()]*)\)', parentesi, nome)
    # l'anno della versione, anche fuori dalle parentesi, non è la linea («Heartleaf Oil-Wash 2025 Version»): esce dal
    # titolo come una variante, resta nel sottotitolo e distingue la versione nuova da quella vecchia
    def versione(m):
        varianti.append(m.group(0))
        return ' '
    nome = re.sub(r'\b(?:19|20)\d\d\s+(?:version|verison|edition)\b', versione, nome, flags=re.I)
    if '(' in nome or ')' in nome:  # una parentesi lasciata aperta o chiusa senza aprirla: via il segno
        nome = re.sub(r'\((?![^()]*\))|(?<![(+])\)', ' ', nome)
    # i pezzi («5pc», «6 Pairs») escono dal nome; le dosi («60 compresse») le toglie dalla coda del titolo _titolo_e_sottotitolo:
    # «Zinc Complex 60 Capsule» senza dose diventerebbe un nome corto e cambierebbe titolo
    pezzi = []
    senza, c = _senza_confezione(nome, rx=_CONFEZIONE_PEZZI, tolti=pezzi)
    if re.search(r'[A-Za-zÀ-ÿ]{3,}', senza):
        nome = senza
        tolti += pezzi
    else:
        c = None
    return _ripulisci(nome), c or confezione or _senza_confezione(nome, solo_in_coda=False)[1], ', '.join(varianti) or None


def _ripulisci(t):
    t = re.sub(r'\s*[,;]\s*(?=[,;]|$)', '', t)
    t = re.sub(r'^[\s,;:\-–·]+|[\s,;:\-–·]+$', '', t)
    t = re.sub(r'\s+', ' ', t)
    t = re.sub(r'\s+([,;])', r'\1', t)
    return t


def _senza_doppioni(parole):
    # «Sun Project Sun Project» → «Sun Project»
    n = len(parole)
    for k in range(n // 2, 0, -1):
        if parole[:k] == parole[k:2 * k]:
            return parole[k:]
    return parole


TIPO_IT = {'detergente': 'Detergente', 'tonico': 'Tonico', 'siero': 'Siero', 'crema': 'Crema', 'spf': 'Protezione solare', 'esfoliante': 'Trattamento esfoliante',
           'maschera': 'Maschera', 'contorno occhi': 'Contorno occhi', 'shampoo': 'Shampoo', 'trattamento cute': 'Trattamento per la cute',
           'balsamo e maschera capelli': 'Balsamo per capelli', 'barba': 'Trattamento per la barba', 'integratore': 'Integratore', 'cerotti': 'Cerotti per brufoli'}
LAVORO_IT = {'idratazione': "l'idratazione", 'imperfezioni': 'le imperfezioni', 'macchie': 'le macchie', 'tempo': 'i segni del tempo', 'calmare': 'i rossori',
             'barriera': 'la barriera della pelle', 'pori': 'i pori dilatati', 'caduta': 'la caduta dei capelli', 'forfora': 'la forfora',
             'secchi-crespi': 'i capelli secchi', 'capelli': 'capelli e unghie', 'tono': 'il tono della pelle', 'sole': 'la preparazione al sole'}


# ⚠️ I PRODOTTI PER CAPELLI DESCRITTI COME PER LA PELLE (27/12/2026, visto dal vivo: il balsamo Klorane alla chinina diceva
# «Crema con acido lattico e pantenolo per i rossori», una maschera Olaplex «per i segni del tempo»). Il sottotitolo nasce
# dagli attivi e dal passaggio, prima che tipologie.py dica che il prodotto è per capelli: qui perde i bisogni della pelle
# e dice che cos'è. Lo chiama tipologie.py, ogni mattina, dopo la classificazione.
_PELLE = r"(?:l'idratazione|le imperfezioni|le macchie|i segni del tempo|i rossori|la barriera della pelle|i pori dilatati|il tono della pelle)"
_RX_PELLE = re.compile(rf",?\s*\b(?:per|e)\s+{_PELLE}(?:\s+e\s+(?:{_PELLE}))*", re.I)
CAPELLI_IT = {'balsamo': 'Balsamo per capelli', 'maschera': 'Maschera per capelli', 'lozione-fiale': 'Trattamento per la cute e i capelli',
              'siero-olio': 'Siero per capelli', 'senza-risciacquo': 'Crema per capelli senza risciacquo', 'styling': 'Per lo styling dei capelli',
              'scrub': 'Scrub per la cute', 'sole': 'Protezione solare per capelli', 'shampoo': 'Shampoo'}


def sottotitolo_capelli(sotto, sottotipo, titolo=''):
    """Il sottotitolo di un prodotto per capelli, senza i bisogni della pelle. Quello che il negozio dice di suo resta."""
    base = CAPELLI_IT.get(sottotipo)
    if not base or (not sotto and re.search(r'capell|shampoo|hair|cute|scalp', titolo, re.I)):
        return sotto   # senza sottotitolo perché il titolo dice già tutto («Balsamo Pure per capelli»)
    pulito = _RX_PELLE.sub('', sotto or '').strip(' ,·')
    m = re.fullmatch(r'(?:crema|siero|maschera|lozione|balsamo(?: per capelli)?|trattamento(?: per la cute)?|shampoo|prodotto|detergente)?(?:\s+(con .+))?', pulito, re.I)
    if m and re.search(r'capell|cute', pulito, re.I) and pulito == (sotto or '').strip():
        return sotto   # «Trattamento per la cute con caffeina»: dice già tutto
    if m:
        return base + (f' {m.group(1)}' if m.group(1) else '')
    return pulito


def _bisogni(s):
    return [*(s.get('lavoro') or []), *(s.get('bisogni') or []), *((s.get('capelli') or {}).get('bisogni') or []), *(s.get('integrazione') or [])]


def _lavoro(s):
    lav = list(dict.fromkeys(LAVORO_IT[b] for b in _bisogni(s) if b in LAVORO_IT))[:2]
    return ('per ' + ' e '.join(lav)) if lav else ''


def sottotitolo_dalla_scheda(s):
    tipo = TIPO_IT.get(s.get('passaggio'), 'Prodotto')
    if s.get('passaggio') == 'spf' and s.get('spf'):
        tipo += f" SPF {s['spf']}"
    att = [a for a in s.get('attivi') or [] if a['nome'] not in ('acqua termale', 'filtri solari', 'filtri minerali')][:2]
    pezzi = [tipo]
    if att:
        pezzi.append('con ' + ' e '.join(a['nome'] + (f" {str(a['perc']).replace('.', ',')}%" if a.get('perc') else '') for a in att))
    testo = ' '.join(pezzi)
    lav = _lavoro(s)
    if lav:
        testo += (', ' if ' per ' in testo else ' ') + lav
    return testo


# ⚠️ GLI INTEGRATORI: SOLO CHE COS'È E COSA CONTIENE (7/11/2026, b-integratori, sì del PO). Il sottotitolo nasceva dal
# titolo del negozio o dai bisogni, e 15 promettevano cose che il Reg. (UE) 432/2012 non autorizza («Contro la caduta
# dei capelli», «Collagene anti-età», «Acido ialuronico rughe d'età»), altri 28 le nostre frasi («per il tono della
# pelle»). Ora: «Integratore con zinco, selenio e biotina». Le indicazioni ammesse, parola per parola, le scrivono le
# pagine dei bisogni e il risultato (src/lib/integratori.ts), non il sottotitolo.
NUTRIENTI = [('melatonina', r'melaton'), ('magnesio', r'magnes'), ('vitamina D3', r'vitamin\w*\s*d3?\b|\bd3\b|colecalcifer'),
             ('vitamina B12', r'\bb12\b|cobalamin'), ('vitamine del gruppo B', r'b-?dyn|vitamine b\b|gruppo b\b|complesso b\b'),
             ('vitamina C', r'vitamin\w*\s*c\b|ester-?c|ascorb'), ('omega-3', r'omega\s*-?\s*3|\bepa\b|\bdha\b'), ('zinco', r'\bzinc'),
             ('selenio', r'selen'), ('biotina', r'biotin'), ('ferro', r'\bferro\b|\biron\b'), ('collagene', r'collag'),
             ('acido ialuronico', r'ialuron|hyaluron'), ('cheratina', r'cheratin|keratin'), ('lattoferrina', r'lattoferr'),
             ('carotenoidi', r'carot|licopen|lycopen|luteina'), ('vitamina E', r'vitamin\w*\s*e\b|tocofer'), ('probiotici', r'probiot|fermenti lattici')]
ATTIVO_INTEGRATORE = {'niacinamide': 'vitamina B3', 'pantenolo': 'vitamina B5', 'biotina': 'biotina', 'zinco': 'zinco', 'vitamina C': 'vitamina C',
                      'collagene': 'collagene', 'acido ialuronico': 'acido ialuronico', 'vitamina E': 'vitamina E'}


def sottotitolo_integratore(s):
    t = (s.get('titolo') or '') + ' ' + (s.get('nome') or '')
    dentro = [n for n, rx in NUTRIENTI if re.search(rx, t, re.I)]
    for a in s.get('attivi') or []:
        n = ATTIVO_INTEGRATORE.get(a['nome'])
        if n and n not in dentro:
            dentro.append(n)
    if 'vitamine del gruppo B' in dentro:
        dentro = [n for n in dentro if n not in ('vitamina B3', 'vitamina B5', 'vitamina B12', 'biotina')]
    dentro = dentro[:3]
    if not dentro:
        return 'Integratore alimentare'
    return 'Integratore con ' + (', '.join(dentro[:-1]) + ' e ' + dentro[-1] if len(dentro) > 1 else dentro[0])


_DOSE_IN_CODA = re.compile(r'[\s,;:–-]*\b(?:\d+\s*\+\s*)?\d+\s*(?:' + '|'.join(rx for k_, rx in _UNITA_RX if k_ not in _PEZZI) + r')\b\.?\s*$', re.I)


# il reparto del negozio davanti al nome («Trattamenti Viso Skin Caviar Absolute Filler…», «Trattamenti Viso Uomo …»: Sephora,
# 24/12/2026) non è il prodotto: finiva nel titolo o nel sottotitolo di una settantina di schede
_REPARTO = re.compile(r'^\s*Trattamenti\s+(?:Viso|Occhi|Corpo|Labbra|Capelli|Mani)(?:\s+(?:Uomo|Donna))?\s+(?=\S)', re.I)


def senza_reparto(nome):
    return _REPARTO.sub('', nome)


# i pochi titoli che nessuna regola indovina («C E Ferulic», «Low pH…»), scritti dalla confezione: {id: [titolo, sottotitolo o null]}
A_MANO_F = Path(__file__).with_name('titoli_a_mano.json')


def titoli_a_mano():
    return json.loads(A_MANO_F.read_text())['titoli'] if A_MANO_F.exists() else {}


# ⚠️ SABINA (24/12/2026): il nome ha sempre la stessa forma, reparto + nome originale + descrizione in italiano («Trattamenti
# Viso Skin Caviar Luxe Sleep Mask Maschera notte rassodante e liftante»). La regola generale, fatta per i nomi liberi degli
# altri negozi, ne faceva titoli monchi proprio sulle marche migliori («Rasage», «Contour», «+ Hpr»). Qui il titolo è il nome
# originale intero, e la descrizione comincia dall'ultima parola con la maiuscola, se è un tipo di prodotto in italiano.
_REPARTO_SABINA = re.compile(r'^\s*(?:(?:Trattamenti (?:Viso|Occhi|Corpo|Labbra|Capelli)|Creme Solari (?:Viso|Corpo)|(?:Maschere|Shampoo) Professionali'
                             r'|Trattamento (?:anti-caduta )?dei capelli|Trattamento antirughe per le donne|Facciale(?: Crema notte)?|Siero ristoratori'
                             r'|Prodotti(?= Masque)|Famiglia|Uomo|um|a)\s+)+(?=\S)')
_TIPO_DESCRIZIONE = set("""crema siero gel balsamo olio maschera detergente schiuma mousse tonico lozione essenza trattamento contorno struccante acqua
latte fluido emulsione esfoliante scrub dischi patch cerotti capsule fiale ampolle spray stick concentrato protezione shampoo spuma polvere""".split())
_SIGLA = re.compile(r'(?:SPF\s?\d*\+?|PA\++|UV\w*|[ABP]HA|Q10|[A-E]\d{0,2}|H2O|NAG)', re.I)
_MAIUSCOLE = {'hpr': 'HPR', 'tlc': 'T.L.C.', 'ph': 'pH', 'nag': 'NAG', 'longuerur': 'Longueur'}


def nome_sabina(nome):
    """(nome originale, descrizione in italiano o '') dal nome di Sabina."""
    parole = _REPARTO_SABINA.sub('', nome).split()
    parole = [_MAIUSCOLE.get(w.lower(), re.sub(r'^Spf', 'SPF', w)) for w in parole]
    taglio = len(parole)
    for k_ in range(len(parole) - 1, 0, -1):
        w = parole[k_].strip('.,()')
        if w[:1].isupper() and not _SIGLA.fullmatch(w):
            if w.lower() in _TIPO_DESCRIZIONE:
                taglio = k_
            break
    tit, desc = ' '.join(parole[:taglio]), ' '.join(parole[taglio:])
    return re.sub(r'^(\w+ \w+)\s+(?:\w+\s+)?(?=\1\b)', '', tit), desc  # «Skin Caviar Crema Skin Caviar Luxe Sheer»


def titolo_e_sottotitolo(nome, s):
    if s and str(s.get('id', '')).startswith('sb-'):
        tit, desc = nome_sabina(nome)
        if s.get('passaggio') == 'integratore':
            desc = sottotitolo_integratore(s)
        return tit, desc or sottotitolo_dalla_scheda(s)
    nome = senza_reparto(nome)
    tit, sotto = _titolo_e_sottotitolo(nome, s)
    # la dose in coda al titolo non è la linea («Biotin 900 mcg 100 compresse», «Sun capsule 30 capsule»: 19/12/2026, scelta 92)
    senza = _DOSE_IN_CODA.sub('', tit)
    if re.search(r'[A-Za-zÀ-ÿ]{3,}', senza) and senza.lower() not in TIPO:
        tit = senza
    if s and s.get('passaggio') == 'integratore':
        sotto = sottotitolo_integratore(s)
    return tit, sotto


def _titolo_e_sottotitolo(nome, s):
    """(titolo, sottotitolo) dal nome pulito (senza marca) e dalla scheda."""
    tolti = []
    nome, _, variante = parti_del_nome(nome, tolti)  # senza confezione e senza parentesi (19/12/2026, scelta 92)
    nome = re.sub(r'\b(?:No|N|Nº|N°)\.?\s*(\d+)\b', r'N.\1', nome, flags=re.I)  # «No. 4», «n. 3»: un pezzo solo della linea
    parole = _frasi(nome)
    flag = [_nome(w) for w in parole]
    # i tratti di parole-nome; numeri e attivi stanno dentro una linea, non in coda (tranne i numeri del modello)
    UNITA = re.compile(r'^(compresse|capsule|cps|cpr|caps|perle|opercoli|bustine|fiale|ml|g|gr|mg|pz|pezzi|softgel|tavolette|gommose|stick)\b', re.I)
    tratti, i, n = [], 0, len(parole)
    while i < n:
        if not flag[i]:
            i += 1
            continue
        j = i
        # dentro una linea passano anche «e», «&», «+» tra due nomi («Forza e Vitalità», «Hydrate + Plump»)
        while j + 1 < n and (flag[j + 1] is not False or (parole[j + 1].lower() in ('e', '&', '+', 'x') and j + 2 < n and flag[j + 2])):
            j += 1
        while j > i + 1 or (j > i and parole[j].lower().strip('.,()') not in INGLESI):  # «Age Repair» resta intero
            w = parole[j].lower().strip('.,()')
            dopo = parole[j + 1] if j + 1 < n else ''
            # una lettera maiuscola subito dopo un nome è parte della linea («Vita C», «Anagenix K», «Node K»: 19/12/2026,
            # scelta 92), una minuscola o dopo un attivo no
            lettera = len(w) == 1 and w.isalpha() and not (parole[j].isupper() and flag[j - 1] is True)
            if w in INGLESI or (flag[j] is None and (ATTIVO.match(parole[j].strip('.,()')) or lettera or UNITA.match(dopo) or w.endswith('%'))):
                j -= 1
            else:
                break
        tratti.append(list(range(i, j + 1)))
        i = j + 1
    # due tratti divisi solo da un tipo di prodotto sono la stessa linea («Mito [Shampoo] Isole Follicolari 1700»)
    uniti = []
    for tr in tratti:
        if uniti and tr[0] - uniti[-1][-1] == 2 and parole[tr[0] - 1].lower().strip('.,') in TIPO:
            uniti[-1] = uniti[-1] + tr
        else:
            uniti.append(tr)
    # la prima linea, salvo che una dopo sia molto più lunga («Exfoliac … Strucante» → Exfoliac)
    lung = lambda tr: sum(len(parole[k]) for k in tr)
    scelto = uniti[0] if uniti else []
    for tr in uniti[1:]:
        if lung(tr) >= 1.5 * lung(scelto):
            scelto = tr
    a, b = (scelto[0], scelto[-1] + 1) if scelto else (0, 0)
    # dopo «SPF» il numero è la protezione, non la linea; un nome di più parole che viene dopo resta intero (19/12/2026,
    # scelta 92: «SPF50 Mineral 89» di Vichy perdeva «Mineral» e il titolo diventava tutto il nome, «Hyaluron Filler» di
    # Eucerin diventava «Filler», «Silk Touch Repaskin» di Sesderma «Touch Repaskin»)
    if scelto and a > 0 and parole[a - 1].lower().startswith('spf'):
        while scelto and re.fullmatch(r'PA\+*', parole[scelto[0]]):
            scelto = scelto[1:]
        if len(scelto) == 1:  # una parola sola dopo «SPF» è la tinta o il numero («SPF50 Bronzo»)
            scelto = []
        a = scelto[0] if scelto else 0
    # il numero del modello va col titolo anche se nel nome sta più avanti («Siero Bond nutriente n. 9» → Bond N.9)
    num = next((k_ for k_, w in enumerate(parole) if re.fullmatch(r'N\.\d+', w.strip('.,;:()'))), None)
    if scelto and num is not None and num not in scelto:
        scelto = scelto + [num]
    titolo = ' '.join(_senza_doppioni([parole[k] for k in scelto])).strip(' ,;:-–')
    solo_inglesi = all(parole[k].lower().strip('.,') in INGLESI for k in scelto)
    # «Collagen Shot», «360 Capsule»: un nome di due o tre parole tutte con la maiuscola resta intero
    corto = [w for w in parole if w.lower() not in TIPO and not re.fullmatch(r'\d+', w)]
    if len(parole) <= 3 and all(w[:1].isupper() or w[:1].isdigit() for w in parole) and len(corto) >= 1 and len(scelto) <= 1:
        return _ripulisci(nome), sottotitolo_dalla_scheda(s) if s else ''
    if not scelto or solo_inglesi or not re.search(r'[A-Za-zÀ-ÿ]{3,}', titolo):
        lav = _lavoro(s) if s else ''
        return _ripulisci(nome), (lav[:1].upper() + lav[1:]) if lav else ''
    resto = _ripulisci(' '.join(w for k_, w in enumerate(parole) if k_ not in set(scelto)))
    resto = re.sub(r'^(?:[-–,]\s*)+', '', resto)
    if variante:  # la variante fra parentesi resta dove stava, nel sottotitolo
        resto = f'{resto} ({variante})'
    # niente confezioni nel sottotitolo («90 capsule», «2 Fiale», «, 7»)
    senza_dosi = lambda t: _ripulisci(re.sub(r'(?:,\s*)?\b\d+\s*(?:[x×+]\s*\d+\s*)?(?:capsule|compresse|cps|cpr|fiale|bustine|pezzi|pz|softgel|tavolette|mg)\b|,\s*\d+\s*$', '', t, flags=re.I))
    resto = senza_dosi(resto)
    # quanto è inglese, prima di tradurlo; le confezioni e i codici tolti dal nome contano ancora, come prima della
    # pulizia, perché il sottotitolo non cambi strada solo per loro («Stick SPF50+ (F)» resta «Stick SPF50+»: 19/12/2026)
    parole_resto = [w for w in re.findall(r'[A-Za-zÀ-ÿ]+', resto + ' ' + senza_dosi(' '.join(tolti))) if w.lower() not in VUOTE]
    inglesi = sum(1 for w in parole_resto if w.lower() in INGLESI or w.lower() in TRADUCI)
    # tutto in minuscolo tranne sigle e nomi con maiuscole in mezzo o numeri; l'inglese del tipo in italiano
    def _parola(w):
        nuda, coda = w.rstrip('.,;:'), w[len(w.rstrip('.,;:')):]
        if nuda.lower() in TRADUCI:  # «Treatment,» → «trattamento,»
            return TRADUCI[nuda.lower()] + coda
        return w if (w.isupper() and w not in ('E', 'A', 'O', 'I')) or re.search(r'\d|[a-z][A-Z]', w) else w.lower()
    resto = ' '.join(_parola(w) for w in resto.split())
    # un resto troppo corto o tutto inglese non spiega niente: il sottotitolo nasce dalla scheda
    ha_tipo = any(w.lower() in TIPO for w in re.findall(r'[A-Za-zÀ-ÿ]+', resto))
    if len(parole_resto) < 2 or inglesi >= len(parole_resto) / 2 or (not ha_tipo and len(parole_resto) < 3):
        resto = sottotitolo_dalla_scheda(s) if s else resto
    # la stessa parola due volte di fila, anche separata da una virgola o da un trattino («Gel gel detergente»,
    # «Shampoo, shampoo per…», «Maschera - maschera capelli secchi», «uomo uomo»: Federico, 30/10/2026)
    resto = re.sub(r'\b([A-Za-zÀ-ÿ]{2,})(?:\s*[,:–-]\s*|\s+)\1\b', r'\1', resto, flags=re.I)
    resto = resto[:1].upper() + resto[1:] if resto else resto
    return titolo, resto


# ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# ⚠️ TITOLI LUNGHI E DOPPI, SUL CATALOGO INTERO (19/12/2026, scelta 92 del PO: «sistemare i titoli doppi e troppo
# lunghi», con la stessa regola dei nomi del catalogo). Un titolo si giudica solo accanto agli altri della sua marca:
# 155 titoli passavano le 6 parole (quasi tutti un nome del negozio senza linea, «Siero illuminante con centella asiatica
# e vitamina C»), 97 erano doppi anche dopo il tipo aggiunto (due «Ultra Facial Crema» di Kiehl's, la crema e il gel).
# Le parole che si aggiungono vengono sempre dal nome del negozio, mai inventate. La chiama al_sito.py dopo i titoli.
# ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# il tipo che si aggiunge ai doppi (Friday, 16/10/2026: «5 Vinoperfect»); era in al_sito.py
TIPO_BREVE = {'detergente': 'Detergente', 'tonico': 'Tonico', 'siero': 'Siero', 'crema': 'Crema', 'spf': 'Solare', 'esfoliante': 'Esfoliante',
              'shampoo': 'Shampoo', 'trattamento cute': 'Lozione', 'balsamo e maschera capelli': 'Balsamo', 'barba': 'Barba', 'integratore': 'Integratore',
              'cerotti': 'Cerotti', 'maschera': 'Maschera', 'contorno occhi': 'Contorno occhi'}
MAX_PAROLE = 6
# la forma del prodotto come la scrive il negozio, in italiano: «Cleansing Balm» → Balsamo detergente
FORMA = {**dict.fromkeys(('crema', 'creme', 'crème', 'cream', 'creams'), 'Crema'), **dict.fromkeys(('siero', 'serum', 'sérum'), 'Siero'),
         'gel': 'Gel', **dict.fromkeys(('olio', 'oil', 'huile'), 'Olio'), **dict.fromkeys(('balsamo', 'balm', 'baume'), 'Balsamo'),
         **dict.fromkeys(('latte', 'milk', 'lait'), 'Latte'), **dict.fromkeys(('acqua', 'water', 'eau'), 'Acqua'), **dict.fromkeys(('schiuma', 'foam'), 'Schiuma'),
         'mousse': 'Mousse', **dict.fromkeys(('lozione', 'lotion'), 'Lozione'), **dict.fromkeys(('tonico', 'toner', 'tonique'), 'Tonico'),
         **dict.fromkeys(('fluido', 'fluid', 'fluide'), 'Fluido'), **dict.fromkeys(('essenza', 'essence'), 'Essenza'),
         **dict.fromkeys(('maschera', 'mask', 'masque'), 'Maschera'), **dict.fromkeys(('patch', 'patches'), 'Patch'), **dict.fromkeys(('cerotti', 'cerotto'), 'Cerotti'),
         'stick': 'Stick', **dict.fromkeys(('spray', 'mist'), 'Spray'), 'booster': 'Booster', **dict.fromkeys(('peeling', 'peel'), 'Peeling'),
         **dict.fromkeys(('concentrato', 'concentrate', 'concentre', 'concentré'), 'Concentrato'), **dict.fromkeys(('fiale', 'fiala', 'ampoule', 'ampolla'), 'Fiale'),
         **dict.fromkeys(('shampoo', 'shampoing'), 'Shampoo'), **dict.fromkeys(('scrub', 'gommage'), 'Scrub'), **dict.fromkeys(('polvere', 'powder'), 'Polvere'),
         **dict.fromkeys(('cera', 'wax'), 'Cera'), **dict.fromkeys(('trattamento', 'treatment', 'soin'), 'Trattamento')}
FORMA_MOD = {**dict.fromkeys(('detergente', 'cleansing', 'cleanser', 'nettoyant', 'detergent'), 'detergente'),
             **dict.fromkeys(('struccante', 'demaquillant', 'démaquillant', 'démaquillante'), 'struccante'), **dict.fromkeys(('micellare', 'micellar'), 'micellare')}
ZONA = set('viso face facial occhi occhiaie eye eyes yeux contorno corpo body labbra lip'.split())
# in inglese la forma sta in fondo («Gel Cream» è una crema gel), in italiano e in francese all'inizio
FORMA_EN = set('cream creams serum oil balm milk water foam lotion toner fluid essence mask patch patches peel concentrate ampoule cleansing cleanser powder wax treatment mist eye eyes face facial'.split())
ITALIANO = set('con per di da del della dei delle il la le gli e ed in al alla allo ai alle contro a'.split())
# le forme che solo l'italiano scrive così: un nome che ne ha una si legge all'italiana anche senza preposizioni
# («Siero Refresh AHA BHA Vitamin C Booster Siero» è un siero, non un booster)
ITALIANO_FORMA = set('crema siero olio balsamo latte acqua schiuma lozione tonico fluido essenza maschera cerotti cerotto concentrato fiale fiala '
                     'ampolla polvere cera trattamento detergente struccante micellare'.split())
OCCHI = set('eye eyes occhi occhiaie yeux contorno'.split())
# parole che dopo la forma non la qualificano: dicono a chi serve, e lo dice già il sottotitolo («Maschera pelle»)
GENERICHE = set('pelle pelli skin capelli hair cute cuoio tutti tipi uso quotidiano daily'.split())
# i prefissi staccati dal negozio vanno con la parola dopo («Ultra Delicato» → ultra delicato, non «ultra»)
PREFISSI = set('anti extra super ultra multi'.split())
# dove finisce il titolo in un nome del negozio fatto come una descrizione: la virgola prima della descrizione («Centella
# Ampoule, Siero Viso Lenitivo…» del negozio 50 ml) o la prima preposizione che apre un complemento
TAGLIO = set('con per contro al alla allo ai agli alle che'.split())
FORMA_DESCRIZIONE = re.compile(r'(?:siero|crema|gel|olio|mousse|maschera|tonico|fluido|cerott[oi]|stick|polvere|concentrato|lozione|latte|balsamo|detergente|'
                               r'trattamento|acqua|spray|schiuma|contorno|esfoliante|shampoo)\b', re.I)


def _parole_nome(nome):
    """Le parole del nome del negozio come le legge il titolo (senza confezione né parentesi), divise anche ai trattini fra due parole."""
    n, _, _ = parti_del_nome(nome)
    n = re.sub(r'\b(?:No|N|Nº|N°)\.?\s*(\d+)\b', r'N.\1', n, flags=re.I)
    return [w for w in re.split(r'[\s,;:]+|\s-\s|–', n) if w.strip('.-*/')]


def _chiave(w):
    return w.lower().strip('.,;:()*/+-')


def _forma_e_qualifica(nome, titolo, passaggio=None):
    """(forma, qualifica, seconda qualifica) dal nome: «Dermexa Crema Emolliente Quotidiana» → (Crema, emolliente,
    quotidiana). La forma è il primo tratto di parole del tipo (l'ultimo, in un nome tutto inglese); le parole del titolo
    non contano."""
    parole = _parole_nome(nome)
    nel_titolo = {_chiave(w) for w in titolo.split()}
    tratti, cur = [], []
    for k_, w in enumerate(parole):
        pezzi = [_chiave(x) for x in w.split('-')] if '-' in w else [_chiave(w)]
        if _chiave(w) not in nel_titolo and pezzi and all(x in FORMA or x in FORMA_MOD or x in ZONA for x in pezzi):
            cur += [(k_, x) for x in pezzi]
        elif cur and _chiave(w) == 'in' and k_ + 1 < len(parole) and _chiave(parole[k_ + 1]) in FORMA:  # «Crema in gel»
            continue
        else:
            if cur:
                tratti.append(cur)
            cur = []
    if cur:
        tratti.append(cur)
    tratti = [tr for tr in tratti if any(x in FORMA or x in FORMA_MOD for _, x in tr) or any(x == 'contorno' for _, x in tr)]
    if not tratti:
        return None, None, None
    italiano = any(_chiave(w) in ITALIANO or _chiave(w) in ITALIANO_FORMA for w in parole)
    tr = tratti[0] if italiano else tratti[-1]
    inglese = any(x in FORMA_EN for _, x in tr)
    teste = [x for _, x in tr if x in FORMA]
    # gli occhi: «Eye Cream», «Crema Occhi» e le creme del contorno occhi sono un contorno occhi, gli altri dicono la
    # forma per gli occhi («Siero occhi», «Patch occhi»), come la scheda
    occhi = any(x in OCCHI for _, x in tr) or passaggio == 'contorno occhi'
    if teste:
        # in inglese la forma è l'ultima parola inglese del tratto («Treatment Essence Lozione» è un'essenza)
        teste_en = [x for x in teste if x in FORMA_EN]
        testa = (teste_en or teste)[-1] if inglese else teste[0]
        if occhi:
            forma = 'Contorno occhi' if FORMA[testa] in ('Crema', 'Gel', 'Fluido', 'Balsamo', 'Lozione') else f'{FORMA[testa]} occhi'
        else:
            # accanto alla forma solo il modo d'uso («Balsamo detergente», «Crema gel»): «Essenza trattamento» non dice niente
            altre = [FORMA[x].lower() if x in FORMA else FORMA_MOD[x] for _, x in tr
                     if x != testa and (x in FORMA_MOD or FORMA.get(x) in ('Gel', 'Crema', 'Scrub', 'Peeling'))]
            altre = [x for x in dict.fromkeys(altre) if x != FORMA[testa].lower()]
            forma = ' '.join([FORMA[testa]] + altre[:1])
    elif any(x in FORMA_MOD for _, x in tr):
        forma = FORMA_MOD[next(x for _, x in tr if x in FORMA_MOD)].capitalize()
    else:
        forma = 'Contorno occhi'

    def qualifica(k_):
        """La parola in posizione k_ se qualifica la forma («emolliente», «da giorno»), e dove finisce."""
        if k_ >= len(parole):
            return None, k_
        w = parole[k_]
        if _chiave(w) in ('da', 'di') and k_ + 1 < len(parole) and re.fullmatch(r'[A-Za-zÀ-ÿ]{3,}', parole[k_ + 1].strip('.,')) \
                and _chiave(parole[k_ + 1]) not in GENERICHE and _chiave(parole[k_ + 1]) not in ZONA:
            return f'{_chiave(w)} {parole[k_ + 1].strip(".,").lower()}', k_ + 2
        buona = lambda w: (re.fullmatch(r'[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\'’-]{2,}', w.strip('.,')) and _chiave(w) not in VUOTE and _chiave(w) not in FORMA
                           and _chiave(w) not in FORMA_MOD and _chiave(w) not in nel_titolo and not _chiave(w).startswith('spf')
                           and _chiave(w) not in ZONA and _chiave(w) not in GENERICHE
                           and not any(x in GENERICHE or x in ZONA for x in _chiave(w).split('-')))  # «anti-capelli»
        if _chiave(w) in PREFISSI:
            if k_ + 1 < len(parole) and buona(parole[k_ + 1]) and _chiave(parole[k_ + 1]) not in PREFISSI:
                return f'{_chiave(w)} {parole[k_ + 1].strip(".,").lower()}', k_ + 2
            return None, k_
        if buona(w):
            return (w.strip('.,') if (w.isupper() and len(w) > 1) else w.strip('.,').lower()), k_ + 1
        return None, k_
    # la qualifica: la parola subito dopo la forma; la seconda, quella dopo ancora, serve solo se la prima non basta
    # (Terme di Comano: «Crema Idratante Sollievo Intenso» e «Crema Idratante Cheratoattiva»)
    qual, dopo = qualifica(tr[-1][0] + 1)
    qual2 = qualifica(dopo)[0] if qual else None
    return forma, qual, qual2


def _spf(nome):
    m = re.search(r'\bSPF\s*(\d+)\s*(\+?)', nome, re.I)
    return f'SPF {m.group(1)}{m.group(2)}' if m else None


def _con(nome):
    """L'attivo che il nome dice dopo «con»: «Siero viso antietà con vitamina E» → «con vitamina E»."""
    m = re.search(r'\bcon\s+(?:(?:il|lo|la|i|gli|le)\s+|l[\'’])?((?:(?!e\b|ed\b|per\b)[\wÀ-ÿ%.+-]+)(?:\s+(?!e\b|ed\b|per\b)[\wÀ-ÿ%.+-]+)?)', parti_del_nome(nome)[0])
    if not m:
        return None
    # sigle e lettere restano maiuscole («vitamina E», «PHA»), le parole con l'iniziale maiuscola no
    parole = [w if (w.isupper() and len(w) <= 4) or re.search(r'\d', w) else w.lower() for w in m.group(1).split()]
    if parole and parole[-1] in ('di', 'del', 'della', 'al', 'alla', 'a'):
        parole = parole[:-1]
    return ('con ' + ' '.join(parole)) if parole else None


def _sesso(nome):
    if re.search(r'\b(?:uomo|men|homme|man|uomini)\b', nome, re.I):
        return 'Uomo'
    if re.search(r'\b(?:donna|donne|women|woman|femme)\b', nome, re.I):
        return 'Donna'
    return None


def _variante(nome, marca=''):
    """La variante che il negozio scrive in coda o fra parentesi: «…, Blue», «(Cover Beige 21)», «- Medium Dark», «03 Matte Jungle».
    Non è variante la marca ripetuta in coda («Forcapil spray anticaduta, Arko Pharma») né la confezione («, 30 Capsule»)."""
    n, _, var = parti_del_nome(nome)
    if var:
        return var
    n = _senza_confezione(n)[0]
    stessa_marca = lambda t: re.sub(r'[^a-z0-9]', '', t.lower()) == re.sub(r'[^a-z0-9]', '', (marca or '').lower())
    m = re.search(r'(?:,|\s[-–])\s*([^,–]+?)\s*$', n)
    if m:
        coda = m.group(1).strip(' -')
        parole = coda.split()
        if (1 <= len(parole) <= 3 and not any(_chiave(w) in ITALIANO or _chiave(w) in ZONA or _chiave(w) in FORMA or _chiave(w).startswith('spf')
                                              for w in parole) and re.search(r'[A-Za-zÀ-ÿ]', coda) and coda[:1].isupper() or (coda[:1].isdigit() and len(parole) > 1)) \
                and not stessa_marca(coda):
            return coda
    # il codice della tinta in coda, col suo zero davanti («03 Matte Jungle»)
    m = re.search(r'\b(0\d\s+[A-Z][\w-]+(?:\s+[A-Z][\w-]+)?)\s*$', n)
    return m.group(1) if m else None


def _parola_vicina(nome, titolo):
    """Le parole-nome del negozio rimaste fuori dal titolo, le prime accanto a lui: «BHA» di «BHA Solution»."""
    parole = _parole_nome(nome)
    nel_titolo = [k_ for k_, w in enumerate(parole) if _chiave(w) in {_chiave(x) for x in titolo.split()}]
    if not nel_titolo:
        return None
    da, a = min(nel_titolo), max(nel_titolo)
    # le sigle degli attivi valgono come nome («BHA Solution» e «AHA Solution» di Bakel), gli altri attivi no
    sigla = lambda w: w.strip('.,;:()').isupper() and bool(ATTIVO.match(w.strip('.,;:()')))
    nomi = [k_ for k_, w in enumerate(parole) if k_ not in nel_titolo and (_nome(w) or sigla(w)) and _chiave(w) not in FORMA
            and _chiave(w) not in FORMA_MOD and (not ATTIVO.match(w.strip('.,;:()')) or sigla(w)) and re.search(r'[A-Za-zÀ-ÿ]{2,}', w)]
    dopo = [k_ for k_ in nomi if k_ > a]
    prima = [k_ for k_ in nomi if k_ < da]
    if dopo and dopo[0] == a + 1:
        k_ = dopo[0]
        tratto = [k_] + ([k_ + 1] if k_ + 1 in nomi else [])
        return ('dopo', ' '.join(parole[x].strip('.,') for x in tratto))
    if prima and prima[-1] == da - 1:
        k_ = prima[-1]
        tratto = ([k_ - 1] if k_ - 1 in nomi else []) + [k_]
        return ('prima', ' '.join(parole[x].strip('.,') for x in tratto))
    return None


def _confezione_di(nome):
    n, c, _ = parti_del_nome(nome)
    return c or _senza_confezione(n, solo_in_coda=False)[1]


def _stessa_confezione(a, b):
    """«90 pezzi» e «90 capsule» sono la stessa confezione scritta in due modi; «30 compresse» e «30 bustine» no."""
    if a == b:
        return True
    if not a or not b:
        return False
    na, ua = a.split(' ', 1)
    nb, ub = b.split(' ', 1)
    return na == nb and ('pezz' in ua or 'pezz' in ub)


def _minuscole(testo):
    """Come il sottotitolo: tutto in minuscolo tranne sigle e nomi con maiuscole in mezzo o numeri, l'inglese del tipo in italiano."""
    def parola(w):
        nuda, coda = w.rstrip('.,;:'), w[len(w.rstrip('.,;:')):]
        if nuda.lower() in TRADUCI:
            return TRADUCI[nuda.lower()] + coda
        return w if (w.isupper() and w not in ('E', 'A', 'O', 'I')) or re.search(r'\d|[a-z][A-Z]', w) else w.lower()
    return ' '.join(parola(w) for w in testo.split())


def _accorcia(v):
    """(titolo, sottotitolo) più corti per un titolo di più di 6 parole, o None. Il titolo è la parte prima del taglio, il
    resto passa nel sottotitolo davanti a quello di prima: niente si perde."""
    tit = v['titolo']
    parole = tit.split()
    if v['passaggio'] == 'integratore':
        # dopo «Integratore» vengono la promessa e la confezione («Zinc 25 Mg Integratore Difese Immunitarie»): il sottotitolo
        # degli integratori dice già che cos'è e cosa contiene, la promessa no (come il sottotitolo dal 7/11/2026)
        k_ = next((k_ for k_, w in enumerate(parole) if k_ >= 2 and re.fullmatch(r'integrator[ei]', w.lower())), None)
        return (' '.join(parole[:k_]), v['sottotitolo']) if k_ else None
    if v.get('a_mano'):  # il sottotitolo scritto a mano non si tocca
        return None
    taglio = None
    m = re.match(r'^(.+?),\s+(?=\S)', tit)
    if m and FORMA_DESCRIZIONE.match(tit[m.end():]) and 1 <= len(m.group(1).split()) <= MAX_PAROLE:
        taglio = (m.group(1), tit[m.end():])
    else:
        for k_, w in enumerate(parole):
            lw = w.lower()
            virgola = k_ >= 2 and parole[k_ - 1].endswith(',')  # «Crema Contorno Occhi Riparatrice, Tutti i tipi di pelle»
            if virgola or (k_ >= 2 and (lw in TAGLIO or lw.startswith(("all'", 'all’')) or (lw == 'a' and k_ + 1 < len(parole) and parole[k_ + 1].lower() == 'base') or w in ('-', '–'))):
                # la testa ha almeno due parole, anche solo del tipo («Olio detergente», «Acqua micellare»): il nome della
                # linea non c'è, ma il titolo corto dice che cos'è e il resto passa nel sottotitolo
                taglio = (' '.join(parole[:k_]), ' '.join(parole[k_:]))
                break
    if not taglio:
        return None
    testa, resto = taglio[0].strip(' ,;:-–'), taglio[1].strip(' ,;:-–')
    # lo stesso tipo due volte nella testa: il secondo apre già la descrizione («Siero Anticaduta Siero rinforzante…»)
    pt = testa.split()
    q = next((q for q in range(1, len(pt) - 1) if pt[q].lower() in TIPO and pt[q].lower() in [x.lower() for x in pt[:q]]
              and pt[q + 1][:1].islower()), None)  # «Oil Non Oil» è il nome
    if q:
        testa, resto = ' '.join(pt[:q]), ' '.join(pt[q:] + [resto])
    # il numero del modello e la sigla in coda restano col titolo («Crema illuminante … N.5», «Crema viso … HC»)
    for rx in (r'\bN\.\d+\b', r'(?<=\s)[A-Z]{2,3}\s*$'):
        mm = re.search(rx, resto)
        if mm and not re.fullmatch(r'(?:AHA|BHA|PHA|LHA|SPF|PA|UV|PDRN|TXA|NAD)', mm.group(0).strip()):
            testa, resto = f'{testa} {mm.group(0).strip()}', _ripulisci(resto[:mm.start()] + resto[mm.end():])
    # la linea scritta in fondo a una descrizione in minuscolo resta col titolo («Gel micro-esfoliante contro le macchie
    # pigmentarie Mela B3» → «Gel micro-esfoliante Mela B3»); un attivo in testa a quelle maiuscole è l'attivo, non la
    # linea («…con il 23% di Vitamina C La Vitamina C» → «La Vitamina C»)
    pr = resto.split()
    j = len(pr)
    while j > 0 and pr[j - 1][:1].isupper():
        j -= 1
    linea = pr[j:]
    while linea and (ATTIVO.match(linea[0].strip('.,')) or len(linea[0].strip('.,')) == 1):
        linea = linea[1:]
    davanti = pr[:len(pr) - len(linea)]
    parole_davanti = [w for w in davanti if re.search(r'[A-Za-zÀ-ÿ]', w)]
    if (linea and 1 <= len(linea) <= 3 and (len(linea) >= 2 or len(linea[0]) >= 4)
            and not any(_chiave(w) in TIPO or _chiave(w) in ZONA or _chiave(w) in FORMA or _chiave(w) in FORMA_MOD for w in linea)
            and any(re.fullmatch(r'[A-Za-zÀ-ÿ]{2,}', w) and not ATTIVO.match(w) for w in linea)
            and any(w[:1].islower() for w in parole_davanti) and not re.search(r'[-–,]$', davanti[-1])  # «… - Tubo» è il formato
            and all(not w[:1].isupper() or ATTIVO.match(w.strip('.,')) or len(w.strip('.,')) == 1 or w.isupper() for w in parole_davanti)):
        testa, resto = f"{testa} {' '.join(linea)}", ' '.join(davanti)
    if not (1 <= len(testa.split()) <= MAX_PAROLE) or not re.search(r'[A-Za-zÀ-ÿ]{3,}', testa):
        return None
    resto = re.sub(r'\s+[-–]\s+', ', ', resto)
    resto = _minuscole(resto)
    resto = resto[:1].upper() + resto[1:]
    prima = v['sottotitolo'] or ''
    if prima and prima.lower() not in resto.lower():
        resto += ', ' + (prima[:1].lower() + prima[1:] if prima[1:2].islower() or len(prima) < 2 else prima)
    return testa, resto


def _distingui(gruppo):
    """Un gruppo di prodotti della stessa marca con lo stesso titolo: per ognuno il titolo che lo distingue dagli altri, con
    le parole del suo nome. Si prova un tratto alla volta, nell'ordine: la forma, la qualifica, l'SPF, l'attivo dopo
    «con», uomo o donna, la variante, la parola-nome accanto al titolo, la seconda qualifica, la confezione; si tiene il
    primo che separa qualcuno. Senza nessun tratto il titolo è quello di prima, col tipo aggiunto."""
    base = gruppo[0]['titolo']
    tratti = {id(v): {} for v in gruppo}
    for v in gruppo:
        f, q, q2 = _forma_e_qualifica(v['nome'], base, v['passaggio'])
        v['_tratti'] = {'forma': f, 'qualifica': (f, q) if f and q else None, 'qualifica2': (f, q, q2) if f and q and q2 else None,
                        'spf': _spf(v['nome']) if v['passaggio'] == 'spf' else None, 'con': _con(v['nome']), 'sesso': _sesso(v['nome']),
                        'variante': _variante(v['nome'], v.get('marca')), 'parola': _parola_vicina(v['nome'], base),
                        'confezione': _confezione_di(v['nome'])}

    def titolo(v, senza_tipo=False):
        t = tratti[id(v)]
        tb = TIPO_BREVE.get(v['passaggio'])
        if 'qualifica2' in t:
            pezzi = [base, *t['qualifica2']]
        elif 'qualifica' in t:
            pezzi = [base, *t['qualifica']]
        elif 'forma' in t:
            # oltre le 6 parole il modo d'uso resta al sottotitolo («Green Tangerine Vita C Toning Balsamo»)
            forma = t['forma']
            if len(base.split()) + len(forma.split()) > MAX_PAROLE and forma != 'Contorno occhi':
                forma = forma.split()[0]
            pezzi = [base, forma]
        else:
            pezzi = [base] + ([tb] if tb and tb.lower() not in base.lower() and not senza_tipo else [])
        if 'parola' in t:
            lato, p = t['parola']
            pezzi = [p] + pezzi if lato == 'prima' else [pezzi[0], p] + pezzi[1:]
        for k_ in ('spf', 'con', 'sesso'):
            if k_ in t:
                pezzi.append(t[k_])
        coda = [t[k_] for k_ in ('variante', 'confezione') if k_ in t]
        return ' '.join(pezzi) + (', ' + ', '.join(coda) if coda else '')

    def doppi(membri):
        c = Counter(titolo(v).lower() for v in membri)
        return [v for v in membri if c[titolo(v).lower()] > 1]

    def uguale(x):  # «Crema giorno» e «Crema da giorno» sono la stessa qualifica
        return re.sub(r'\b(?:da|di) ', '', ' '.join(x).lower()) if isinstance(x, tuple) else str(x).lower()

    for k_ in ('forma', 'qualifica', 'spf', 'con', 'sesso', 'variante', 'parola', 'qualifica2', 'confezione'):
        restano = doppi(gruppo)
        if len(restano) < 2:
            break
        # i sottogruppi ancora doppi, uno per uno
        per_titolo = {}
        for v in restano:
            per_titolo.setdefault(titolo(v).lower(), []).append(v)
        for membri in per_titolo.values():
            valori = [v['_tratti'][k_] for v in membri]
            # la forma, la qualifica o l'attivo servono solo se tutti li dicono: lo stesso prodotto in due negozi
            # («Gel detergente» e «Gel detergente purificante») non deve sembrare due prodotti
            if k_ in ('forma', 'qualifica', 'qualifica2', 'spf', 'con') and any(x is None for x in valori):
                continue
            if k_ == 'confezione':
                classi = []
                for x in valori:
                    if x and not any(_stessa_confezione(x, y) for y in classi):
                        classi.append(x)
                if len(classi) + (None in valori) < 2:
                    continue
                for v in membri:
                    x = v['_tratti'][k_]
                    if x:
                        # dentro una classe si scrive la confezione più precisa («90 capsule», non «90 pezzi»)
                        uguali = [y['_tratti'][k_] for y in membri if y['_tratti'][k_] and _stessa_confezione(x, y['_tratti'][k_])]
                        tratti[id(v)][k_] = next((y for y in uguali if 'pezz' not in y), x)
                continue
            if len({uguale(x) for x in valori}) < 2:
                continue
            for v in membri:
                if v['_tratti'][k_] is not None:
                    tratti[id(v)][k_] = v['_tratti'][k_]
    # il tipo aggiunto cede il posto all'SPF, alla variante o alla confezione quando il titolo passerebbe le 6 parole: lo
    # dice già il sottotitolo (19/12/2026)
    senza_tipo = any(len(titolo(v).split()) > MAX_PAROLE for v in gruppo) and \
        any(any(k_ in tratti[id(v)] for k_ in ('spf', 'variante', 'confezione')) for v in gruppo)
    return [titolo(v, senza_tipo=senza_tipo) for v in gruppo]


def rifinisci(voci):
    """I titoli del catalogo intero, marca per marca: prima si accorciano i titoli di più di 6 parole (se il titolo corto non
    è già di un altro prodotto della stessa marca), poi si distinguono i doppi. voci: [{'marca', 'titolo', 'sottotitolo',
    'a_mano', 'passaggio', 'nome'}], nome = il nome del negozio senza marca. Restituisce [(titolo, sottotitolo)]."""
    voci = [v | {'nome': senza_reparto(v['nome'])} for v in voci]
    out = [[v['titolo'], v['sottotitolo']] for v in voci]
    usati = Counter((v['marca'], v['titolo'].lower()) for v in voci)
    corti = {k_: _accorcia(v) for k_, v in enumerate(voci) if len(v['titolo'].split()) > MAX_PAROLE}
    # se due prodotti della stessa marca vorrebbero lo stesso titolo corto, nessuno dei due si accorcia: meglio lunghi
    # e diversi che uno corto e l'altro no (tre «Crema idratante» di ISDIN)
    voluti = Counter((voci[k_]['marca'], c[0].lower()) for k_, c in corti.items() if c)
    for k_, v in sorted(enumerate(voci), key=lambda x: (x[1]['marca'], x[1]['titolo'], x[1]['nome'])):
        corto = corti.get(k_)
        if corto and usati[(v['marca'], corto[0].lower())] == 0 and voluti[(v['marca'], corto[0].lower())] == 1:
            usati[(v['marca'], v['titolo'].lower())] -= 1
            usati[(v['marca'], corto[0].lower())] += 1
            out[k_] = list(corto)
    gruppi = {}
    for k_, v in enumerate(voci):
        gruppi.setdefault((v['marca'], out[k_][0].lower()), []).append(k_)
    for idx in gruppi.values():
        if len(idx) < 2:
            continue
        idx = sorted(idx, key=lambda k_: voci[k_]['nome'])  # lo stesso risultato in qualsiasi ordine arrivino
        membri = [{**voci[k_], 'titolo': out[k_][0]} for k_ in idx]
        for k_, t in zip(idx, _distingui(membri)):
            out[k_][0] = t
    return [tuple(x) for x in out]
