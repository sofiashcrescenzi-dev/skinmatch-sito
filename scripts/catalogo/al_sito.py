#!/usr/bin/env python3
"""DALLE SCHEDE AL SITO: la selezione curata che va nel catalogo e nel test (src/data/prodotti.json).

Le schede (feeds-out/schede-<negozio>.json) sono tutte quelle delle marche scelte; nel sito ne va una
selezione: per ogni marca e passaggio i prodotti di più valore (attivi riconosciuti, percentuali
dichiarate, INCI, completezza), un solo formato per prodotto (il più conveniente ogni 10 ml).
Quanti per marca e passaggio dipende dalla decisione: «sì» 5, «selezione» 4, solo alternativa 3.

Per ogni prodotto scrive anche quello che serve alla sua pagina (src/data/schede.json, letto solo
al momento della build, così il test e il catalogo restano leggeri): l'indirizzo corto e stabile,
le misure disponibili, la scheda per esteso con l'INCI e le fonti, il confronto con un prodotto
più ricco e uno meno ricco ma più economico, quando ci sono.

Uso: python3 scripts/catalogo/al_sito.py liki24
"""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from schede import decisioni, k, ENTRANO
import traduci
import titoli
import fonti
import delicati
import ingredienti_ue

R = Path(__file__).resolve().parents[2]
QUANTI = {'si': 5, 'selezione': 4, 'alternativa': 3}
# i passaggi delle schede che il sito usa, con la categoria del catalogo (src/data/catalogo.json)
CATEGORIA = {'detergente': 'detergenti', 'siero': 'sieri', 'esfoliante': 'attivi', 'crema': 'creme', 'spf': 'creme',
             'shampoo': 'shampoo', 'trattamento cute': 'capelli', 'balsamo e maschera capelli': 'capelli', 'barba': 'barba', 'integratore': 'integratori', 'cerotti': 'cerotti',
             # 14/11/2026: le maschere e il contorno occhi (con le patch) entrano nel catalogo, non nella routine del test
             'maschera': 'maschere', 'contorno occhi': 'occhi'}


def posto(s):
    """La categoria della scheda. I tonici non fanno parte della routine del test e non hanno una categoria: entrano fra i sieri,
    con le essenze, solo quelli scelti uno per uno (1/1/2027, i prodotti nuovi di Amazon). Il passaggio resta «tonico», quindi il
    test non li propone al posto di un siero."""
    return CATEGORIA.get(s['passaggio']) or ('sieri' if s['passaggio'] == 'tonico' and entra(s) else None)


BISOGNO = {'idratazione': 'idratazione', 'imperfezioni': 'acne-sebo', 'macchie': 'macchie-luminosita', 'tempo': 'anti-age',
           'calmare': 'rossori-sensibilita', 'barriera': 'barriera-cutanea', 'pori': 'pori-dilatati'}
# i nomi delle marche come le scrive la marca, non come arrivano dal feed
NOME_MARCA = {'Avene': 'Avène', 'Beauty Of Joseon': 'Beauty of Joseon', 'Dr. Jart': 'Dr.Jart+', 'Geek&Gorgeous': 'Geek & Gorgeous', 'Isdin': 'ISDIN',
              'Kerastase': 'Kérastase', 'La Roche Posay': 'La Roche-Posay', 'Neostrata': 'NeoStrata', 'Rene Furterer': 'René Furterer', 'Roc': 'RoC',
              'Skinceuticals': 'SkinCeuticals', 'Iunik': 'iUNIK', 'Estee Lauder': 'Estée Lauder'}
MARCHE_DECISE = {}


def marca_bella(m):
    """Il nome della marca come la scrive la marca: dalla tabella, o com'è nelle decisioni (BIONIKE → BioNike)."""
    if m in NOME_MARCA:
        return NOME_MARCA[m]
    if not MARCHE_DECISE:
        MARCHE_DECISE.update({k(x['marca']): x['marca'] for x in json.loads((Path(__file__).parent / 'decisioni_marche.json').read_text())['marche']})
    d = MARCHE_DECISE.get(k(m), m)
    return NOME_MARCA.get(d, d)


CHIAVE = {'retinale', 'retinolo', 'retinoide estere', 'bakuchiol', 'niacinamide', 'vitamina C', 'acido salicilico', 'acido glicolico', 'acido lattico', 'acido mandelico',
          'PHA', 'LHA', 'acido azelaico', 'acido tranexamico', 'thiamidol', 'arbutina', 'ceramidi', 'peptidi', 'acido ialuronico', 'centella', 'pantenolo', 'urea', 'zinco', 'acido ferulico'}


def valore(s):
    att = [a for a in s['attivi'] if a['nome'] in CHIAVE]
    return s['completezza'] + 12 * len(att) + 6 * sum(1 for a in att if a['perc']) + (15 if s['inci'] else 0) + (5 if s['bisogni'] else 0)


def prodotto(s):
    # titolo (la linea o il modello) e sottotitolo (che cos'è e cosa fa), uguali per ogni feed: titoli.py
    tit = titoli.titolo_e_sottotitolo(s.get('nome_vero') or s['nome'], s | {'nome': s.get('nome_vero') or s['nome'], 'lavoro': sorted(lavoro(s))})
    if s.get('sottotitolo'):  # corretto a mano dalla scheda del produttore (arricchimenti approvati, 28/11/2026)
        tit = (tit[0], s['sottotitolo'])
    p = s.get('pelle') or {}
    tipi = set()
    for v in p.get('sebo', []):
        tipi |= {'alto': {'grassa', 'mista'}, 'medio': {'normale', 'mista'}, 'basso': {'secca'}}[v]
    if p.get('reattiva') == 2:
        tipi.add('sensibile')
    concerns = [BISOGNO[b] for b in s['bisogni'] if b in BISOGNO]
    if s['passaggio'] == 'spf':
        concerns = ['protezione-solare'] + concerns
    cap = s.get('capelli') or {}
    integ = s.get('integrazione') or []
    if s['passaggio'] == 'integratore':
        concerns = [c for c, ok in {'anti-age': 'tono' in integ, 'idratazione': 'pelle-secca' in integ, 'protezione-solare': 'sole' in integ, 'acne-sebo': 'imperfezioni' in integ}.items() if ok]
        # i bisogni del giro integrativo restano col loro nome: li cercano i passaggi del test (con_bisogno, 23/10/2026)
        concerns += [c for c in traduci.BENESSERE if c in integ]
    uomo = bool(re.search(r'\b(uomo|men|homme|man)\b', s['titolo'], re.I))
    out = {
        'id': s['id'], 'name': tit[0], 'subtitle': tit[1], 'brand': marca_bella(s['marca']), 'gender': 'uomo' if uomo else 'unisex', 'category': posto(s),
        'tier': s['fascia'], 'korean': s['segmento'] == 'K-beauty', 'price': s['prezzo'],
        'description': descrizione(s), 'affiliateUrl': s['link'], 'image': s['immagine'], 'merchant': s['negozio'], 'feedId': f"{(per_nome(s['negozio']) or {}).get('rete', '').lower()}:{s['negozio'].lower()}:{s['id_negozio']}",
        'scheda': {k_: s.get(k_) for k_ in ('passaggio', 'momento', 'forza', 'fotosensibilizzante', 'texture', 'profumo', 'spf', 'al_10', 'misura', 'ruolo', 'zona', 'forma', 'pezzi')}
                  | {'per': per_chi(s), 'lavoro': sorted(lavoro(s)), 'principale': dict(zip(('id', 'perc'), principale(s))) if principale(s)[0] else None}
                  | {'attivi': s['attivi'], 'inci': bool(s['inci']), 'completezza': s['completezza'], 'valore': valore(s)}
                  # «Senza…» solo dove si sa: INCI intero o dichiarazione del produttore (Federico, 16/10); gli integratori no
                  | ({'senza': [k_ for k_ in ('profumo', 'alcol', 'oli_essenziali') if s.get(k_) is False],
                      'con': [k_ for k_ in ('profumo', 'alcol', 'oli_essenziali') if s.get(k_) is True]} if s['passaggio'] != 'integratore' else {}),
        'segment': s['segmento'],
    }
    # ⚠️ LE OFFERTE (4/12/2026, Federico): tutte, dalla più conveniente; la scheda prende prezzo, link e negozio della
    # prima. Il codice a barre resta nella scheda: i guardiani controllano che due pagine non abbiano lo stesso.
    oo = offerte_di(s)
    if oo:
        out.update({'price': oo[0]['prezzo'], 'affiliateUrl': oo[0]['link'], 'merchant': oo[0]['negozio']})
        out['offerte'] = [{k_: v for k_, v in o.items() if k_ != 'id' and v is not None} for o in oo]
        # ⚠️ IL PREZZO OGNI 10 ML E QUELLO DELL'OFFERTA PIU BASSA (14/12/2026, Mattia → Aurora, edith-14, il PO: «sì, correggi»). `al_10`
        # nasceva dal prezzo del negozio della riga principale (traduci.py) e restava quello anche dopo l'unione delle offerte: su 491
        # schede con piu negozi solo 61 lo avevano dall'offerta piu bassa, e 298 dalla piu alta («soluzione-bha»: 1,84 invece di 1,51).
        # Si prendono solo le offerte fra meta e il doppio del prezzo della riga: un prezzo lontano di piu e quasi sempre un'altra
        # misura sotto lo stesso codice (18 schede), e non si usa per questo conto.
        m_ = s.get('misura')
        if m_ and m_.get('valore') and s.get('al_10') and s.get('prezzo'):
            vicini_ = [o['prezzo'] for o in oo if 0.5 * s['prezzo'] <= o['prezzo'] <= 2.0 * s['prezzo']] + [s['prezzo']]
            out['scheda']['al_10'] = round(min(vicini_) / m_['valore'] * 10, 2)
    elif s['negozio'] == 'Amazon':
        out['soloAmazon'] = True  # `price` è il listino della marca: ordina e dà la fascia, non si mostra mai
        out['fuoriTest'] = True  # il test non consiglia ciò che domani Amazon può non avere: nessun altro negozio lo vende
    g = re.sub(r'\D', '', str(s.get('gtin') or '')).lstrip('0')
    if len(g) >= 7:
        out['gtin'] = g
    # ⚠️ IN CATALOGO MA FUORI DAI TEST (4/12/2026, Federico su CRLAB e Laevia: «mettili in catalogo ma per il momento non
    # proporli con i test»): «fuori_test» nella decisione della marca; il motore (src/lib/motore.ts) li salta
    if (DEC_MARCHE_TUTTE.get(k(s['marca'])) or {}).get('fuori_test'):
        out['fuoriTest'] = True
    # ⚠️ UN INGREDIENTE CHE LO SCCS GIUDICA NON SICURO (5/12/2026, segnalazione 58, sì del PO): la scheda resta con la
    # riga dell'avviso, ma il prodotto esce dai test, dai confronti, dalle liste e dalla ricerca finche non arriva il
    # parere definitivo (ingredienti-sotto-esame.json, ingredienti_ue.py)
    esame = ingredienti_ue.sotto_esame(s.get('inci'))
    if esame:
        out['fuoriTest'] = True
        out['sottoEsame'] = {k_: esame[k_] for k_ in ('nome', 'testo', 'fonte')}
    if s['passaggio'] in ('shampoo', 'trattamento cute', 'balsamo e maschera capelli'):
        out['hairConcerns'] = cap.get('bisogni') or ['mantenimento']
        out['scalpTypes'] = cap.get('cute') or ['normale']
    elif s['passaggio'] == 'integratore':
        out['concerns'] = concerns
        out['scheda']['vegano'] = bool(s.get('vegano'))
        hc = [c for c in ('caduta',) if 'capelli' in integ or 'unghie' in integ]
        if hc:
            out['hairConcerns'] = hc
    else:
        out['skinTypes'] = sorted(tipi) or ['normale', 'mista', 'secca', 'grassa']
        out['concerns'] = concerns
        if s['passaggio'] == 'barba':
            out['beardConcerns'] = ['irritazione' if re.search(r'irritaz|lenitiv|sensibil', s['titolo'], re.I) else 'mantenimento']
    # i profili delicati per cui il prodotto è dentro, col punteggio che ordina il loro elenco (delicati.py, 7/11/2026)
    dl = delicati.punteggi(s)
    if dl:
        out['delicati'] = dl
    if s['gravidanza'] is not None:
        out['pregnancySafe'] = s['gravidanza']
    if p.get('reattiva') == 2:
        out['sensitiveSafe'] = True
    elif p.get('reattiva') == 0:
        out['sensitiveSafe'] = False
    # ⚠️ LE MARCHE VEGANE (16/11/2026): quando la marca dichiara vegana tutta la linea («vegana» in decisioni_marche.json,
    # con la fonte e le eccezioni), ogni suo prodotto è vegano, anche i cosmetici. Le eccezioni si scrivono per nome.
    vg = MARCHE_VEGANE.get(k(s['marca']))
    if vg and not any(t.lower() in f"{s['titolo']} {tit[0]}".lower() for t in vg.get('tranne', [])):
        out['scheda']['vegano'] = True
    return out


DEC_MARCHE_TUTTE = {k(x['marca']): x for x in json.loads((Path(__file__).parent / 'decisioni_marche.json').read_text())['marche']}
MARCHE_VEGANE = {k(x['marca']): x['vegana'] for x in json.loads((Path(__file__).parent / 'decisioni_marche.json').read_text())['marche'] if x.get('vegana')}


def descrizione(s):
    pezzi = []
    if s.get('texture'):
        pezzi.append(s['texture'].capitalize())
    att = [a['nome'] + (f" {str(a['perc']).replace('.', ',')}%" if a['perc'] else '') for a in s['attivi'] if a['nome'] in CHIAVE][:3]
    if att:
        pezzi.append('con ' + ', '.join(att))
    if s.get('spf'):
        pezzi.append(f"SPF {s['spf']}")
    if s.get('misura'):
        m = s['misura']; pezzi.append(f"{m['valore']:g} {m['unita']}")
    return ' · '.join(pezzi) or s['nome']


# ── l'indirizzo: /catalogo/<categoria>/<oggetto>, l'oggetto è tipo + modello, mai la marca ──
# (regola di tutti i siti: corto, niente misure né colori; se due coincidono si aggiunge la parola più rara)
TIPI = [('contorno-occhi', r'contorno (?:occhi|degli occhi)|eye (?:cream|serum|gel)'), ('acqua-micellare', r'acqua micellare|micellar water'),
        ('detergente', r'detergent|cleanser|cleansing|struccante'), ('shampoo', r'shampoo'), ('balsamo', r'balsamo|conditioner'),
        ('maschera', r'maschera|\bmask'), ('tonico', r'tonico|toner'), ('esfoliante', r'esfoliant|exfoliat|peeling|\bpeel\b'),
        ('siero', r'siero|serum|sérum|ampoule|\bfiale?\b'), ('essenza', r'essenza|essence'), ('crema', r'crema|cream|\bcreme|crème'),
        ('olio', r'\bolio\b|\boil\b'), ('lozione', r'lozione|lotion'), ('latte', r'\blatte\b|\bmilk\b'), ('fluido', r'fluid[oa]?\b'),
        ('soluzione', r'soluzione|solution'), ('booster', r'booster'), ('cerotti', r'cerott|patch'), ('spray', r'\bspray\b'), ('stick', r'\bstick\b'),
        ('gel', r'\bgel\b'), ('schiuma', r'schiuma|\bfoam\b|mousse')]
DEBOLI = {'gel', 'schiuma', 'spray', 'stick'}  # perdono contro un tipo vero («gel detergente» → detergente)
RIPIEGO = {'detergente': 'detergente', 'siero': 'siero', 'crema': 'crema', 'spf': 'protezione-solare', 'esfoliante': 'esfoliante',
           'shampoo': 'shampoo', 'trattamento cute': 'trattamento', 'balsamo e maschera capelli': 'balsamo', 'barba': 'barba',
           'integratore': 'integratore', 'cerotti': 'cerotti', 'maschera': 'maschera', 'contorno occhi': 'contorno-occhi'}
VUOTE = set('con il lo la le i gli di da del dello della delle dei degli per e ed o a ad al allo alla ai agli alle in nel nella su sul sulla '
            'the of and for with to un una uno che non x n no all dell nell sull dall l d c'.split())
GENERICHE = set('viso pelle pelli corpo tutti tutte tipi tipo formula trattamento uso quotidiano quotidiana giorno notte occhi capelli spf pa '
                'idratante idratanti nuovo nuova protezione solare sun integratore integratori alimentare alimentari'.split())


def _ascii(x):
    return unicodedata.normalize('NFD', x).encode('ascii', 'ignore').decode()


def _slug(x):
    if re.fullmatch(r'(?:[A-Za-z]\.)+[A-Za-z]?\.?', x):  # «R.E.G.E.N.», «A.H»: una sigla, una parola
        x = x.replace('.', '')
    return re.sub(r'[^a-z0-9]+', '-', _ascii(x).lower().replace("'", '').replace('’', '')).strip('-')


def _parole(nome):
    # «AHA-BHA-PHA», «T-Pur», «No.4», «S.O.S.» restano una parola
    return [w for w in re.split(r"[\s,;:+/&()|'’]+|\s-\s", nome) if w.strip('.-')]


def tipo_di(s):
    nome = s['nome']
    mano = (ENTRANO['schede'].get(s.get('id')) or {}).get('tipo_indirizzo')  # «Oil Control Fluid» è un fluido, non un olio
    if mano:
        return mano
    if s['passaggio'] in ('integratore', 'cerotti'):
        return RIPIEGO[s['passaggio']]
    trovati = sorted(((m.start(), t) for t, rx in TIPI for m in [re.search(rx, nome, re.I)] if m), key=lambda x: x[0])
    forti = [t for _, t in trovati if t not in DEBOLI]
    tipo = (forti or [t for _, t in trovati] or [RIPIEGO[s['passaggio']]])[0]
    if s['passaggio'] == 'spf' and tipo != 'protezione-solare':
        tipo += '-solare'
    return tipo


def oggetto(s):
    """Le parole dell'indirizzo: [tipo, modello…] e, a parte, le parole di riserva per distinguere i doppioni."""
    mano = (ENTRANO['schede'].get(s.get('id')) or {}).get('indirizzo')  # 1/1/2027: «Milk Skin Toner» diventava latte-skin-light
    if mano:
        return [mano], [], frozenset()
    tipo = tipo_di(s)
    rx_tipi = re.compile('|'.join(rx for _, rx in TIPI), re.I)
    modello, descrittive, riserva, generiche = [], [], [], []
    prima_spf = False
    parole_nome = _parole(re.sub(r',\s*\d+\s*$', '', s['nome']))  # «…, 12»: il numero di pezzi in coda
    for n_, w in enumerate(parole_nome):
        sl = _slug(w)
        # le misure non vanno nell'indirizzo: «180 compresse», «60 gommose», «22 cerotti», «1300mg», «3x30»
        if re.fullmatch(r'(compress[ae]|capsul[ae]|cps|cpr|caps|tbl|tavolett[ae]|bustin[ae]|fial[ae]|flaconcin[io]|pz|pezzi|perle|softgel|gomm[ae]|gommos[ae]|gommin[ae]|gelatin[ae]|cerott[io]|stick|mg|g|ml|gr|grammi)', sl):
            for lista in (modello, descrittive):
                if lista and lista[-1].isdigit() and n_ > 1:  # «360 Capsule» di Heliocare: il 360 è il modello
                    lista.pop()
            if not sl.startswith('cerott'):
                continue
        if re.fullmatch(r'\d+(?:mg|g|ml|gr|capsule|compresse|cps)', sl) or re.fullmatch(r'\d+[x×]\d+\w*', w):
            continue
        if not sl or sl in VUOTE:
            prima_spf = False
            continue
        if sl.startswith('spf') or re.fullmatch(r'\++|pa', sl):
            prima_spf = True
            continue
        if prima_spf and re.fullmatch(r'\d+\+?', w.strip('+')):
            riserva.insert(0, 'spf' + w.strip('+'))
            continue
        if sl.startswith('spf') and sl[3:].isdigit():
            riserva.insert(0, sl)
        prima_spf = False
        if rx_tipi.search(w) or sl in GENERICHE or re.fullmatch(r'\d+(?:[.,]\d+)?%', w):
            (generiche if sl in GENERICHE else riserva).append(sl)
            continue
        maiuscola = w[:1].isupper() or w[:1].isdigit() or any(c.isupper() for c in w[1:])
        if len(sl) == 1 and sl.isalpha() and not modello:  # «C» di «vitamina C» conta solo attaccata al modello
            continue
        (modello if maiuscola else descrittive).append(sl)
    parole = list(dict.fromkeys(modello))[:4] or list(dict.fromkeys(descrittive))[:2] or [w for w in riserva + generiche if w not in tipo][:1]
    while len(parole) > 1 and len('-'.join([tipo] + parole)) > 44:
        parole.pop()
    riserva += [x for x in dict.fromkeys(modello + descrittive) if x not in parole]
    riserva += [_slug(a['nome']) for a in s['attivi']] + generiche
    return [tipo] + parole, list(dict.fromkeys(riserva)), frozenset(modello)


ALIAS_F = R / 'src' / 'data' / 'indirizzi-vecchi.json'
ALIAS = json.loads(ALIAS_F.read_text())['vecchi'] if ALIAS_F.exists() else {}
# le ricariche tolte il 24/11/2026 che hanno lo stesso prodotto completo nel catalogo: vecchio oggetto → id del completo
RICARICA_VERSO = {'crema-vinoperfect-ricarica': 'lk-748915', 'crema-vinoperfect-ricarica-macchie-scure': 'lk-747140',
                  'crema-excellage-ricarica': 'lk-879483',
                  'siero-ricarica-resveratrol-lift': 'lk-512749', 'shampoo-curel-intensive-moisture-care-foaming': 'sv-6826',
                  'shampoo-ma-cherie-ex-refill': 'sv-7482'}


def indirizzi(scelti, vecchi, riservati=frozenset()):
    """id → oggetto: stabile (chi aveva già un indirizzo lo tiene), unico, mai la marca. Gli indirizzi delle pagine
    esaurite (riservati) restano loro: nessun prodotto nuovo li prende (4/12/2026)."""
    # stabile, salvo quando il tipo nell'indirizzo è sbagliato (un integratore a «balsamo-…», Friday 16/10): allora si
    # rifà, e il vecchio indirizzo resta come rinvio alla pagina nuova (src/data/indirizzi-vecchi.json, /indirizzi.json)
    # e quando contiene un refuso del feed corretto dopo («olpalex», 16/10: fonti.REFUSI)
    giusto = lambda s, sl: (sl == tipo_di(s) or sl.startswith(tipo_di(s) + '-')) and not any(re.search(rx, sl.replace('-', ' '), re.I) for rx, _ in fonti.REFUSI)
    out = {s['id']: vecchi[s['id']] for s in scelti if s['id'] in vecchi and giusto(s, vecchi[s['id']])}
    for s in scelti:
        if s['id'] in vecchi and s['id'] not in out:
            ALIAS[vecchi[s['id']]] = s['id']
    usati = set(out.values()) | set(riservati)
    nuovi = {s['id']: oggetto(s)[:2] for s in scelti if s['id'] not in out}
    freq = defaultdict(int)
    for base, ris in nuovi.values():
        for w in set(base + ris):
            freq[w] += 1
    gruppi = defaultdict(list)
    for i, (base, _) in nuovi.items():
        gruppi['-'.join(base)].append(i)
    for sl, ids in sorted(gruppi.items()):
        for i in ids:
            base, ris = nuovi[i]
            cand = sl
            if len(ids) > 1 or cand in usati:
                # prima la parola che distingue dagli altri doppioni, poi qualsiasi parola sua, poi due
                altri = set(w for j in ids if j != i for w in nuovi[j][0] + nuovi[j][1])
                ris = [w for w in ris if w not in base and w not in sl.split('-')]
                prove = [w for w in sorted(ris, key=lambda w: freq[w]) if w not in altri] + ris + [f'{x}-{y}' for n_, x in enumerate(ris) for y in ris[n_ + 1:]]
                for w in prove:
                    if f'{sl}-{w}' not in usati:
                        cand = f'{sl}-{w}'
                        break
            n = 2
            while cand in usati:
                cand, n = f'{sl}-{n}', n + 1
            usati.add(cand)
            out[i] = cand
    return out


def misura_testo(m):
    return f"{m['valore']:g} {m['unita']}".replace('.', ',') if m else None


def lavoro(s):
    """Il lavoro che fa un prodotto: due prodotti si confrontano solo se ne hanno uno in comune.
    Prima quello che dice il titolo («crema antirughe», «shampoo antiforfora»): i bisogni letti anche nella descrizione
    sono larghi (quasi ogni crema «idrata»), e una crema antirughe e una per i pori si trovavano un lavoro in comune
    (Friday, 15/10). Se il titolo non ne dice nessuno, valgono tutti quelli della scheda."""
    if s.get('lavoro_mano'):  # scritto a mano con la sua fonte (entrano_sempre.json, 26/12/2026)
        return set(s['lavoro_mano'])
    t = s['titolo'].lower()
    if s['passaggio'] in ('shampoo', 'trattamento cute', 'balsamo e maschera capelli'):
        b = set((s.get('capelli') or {}).get('bisogni') or [])
        nel_titolo = {c for c, rx in traduci.BISOGNI_CAPELLI.items() if c in b and re.search(rx, t)}
        # «mantenimento» (delicato, per tutti) non è un lavoro in comune con un antiforfora o un anticaduta
        b = nel_titolo or b
        return (b - {'mantenimento'}) or b or {'mantenimento'}
    if s['passaggio'] == 'integratore':
        # un integratore fa un lavoro solo se fa le stesse cose: «capelli e unghie» non è «sole» né «capelli» e basta
        b = set(s.get('integrazione') or [])
        b = {c for c, rx in (traduci.INTEGRAZIONE | traduci.BENESSERE).items() if c in b and re.search(rx, t)} or b
        return {'+'.join(sorted(b))} if b else set()
    if s['passaggio'] in ('cerotti', 'barba'):
        return {s['passaggio']}
    b = set(s['bisogni'])
    t = re.sub(r'\banti[\s-]+', 'anti', t)  # «anti età», «anti-età», «antietà»
    nel_titolo = {c for c, (rx, _) in traduci.BISOGNI.items() if c in b and re.search(rx, t)}
    # se il titolo non lo dice, il lavoro del suo attivo principale (vitamina C → macchie, retinolo → tempo)
    pr = next((g for g in ATTIVI if g['id'] == principale(s)[0]), None)
    dell_attivo = {c for c, (_, att) in traduci.BISOGNI.items() if c in b and pr and att & set(pr['nomi'])}
    return nel_titolo or dell_attivo or b or {'base'}


ATTIVI = json.loads((R / 'src' / 'data' / 'attivi.json').read_text())['attivi']
# i negozi (admin › Negozi): un negozio entra nel sito solo se «attivo» e con la commissione inserita
NEGOZI = json.loads((R / 'src' / 'data' / 'negozi.json').read_text())['negozi']
# Liki24 è il negozio del catalogo; gli altri (oggi Farmaself) lo completano e basta: niente confronti tra
# negozi, niente link cambiati (Federico, 16/10: «non ci interessa la comparazione tra prodotti»).
VUOTE_NOME = set('con il lo la le i gli di da del della per e a al alla in su x ml g pz'.split())


def per_nome(negozio):
    return next((n for n in NEGOZI if n['nome'].lower() == (negozio or '').lower()), None)


def _parole_nome(s):
    return {w for w in re.split(r'[^a-z0-9]+', _ascii(s['nome']).lower()) if w and w not in VUOTE_NOME and not re.fullmatch(r'\d+(?:ml|g)?', w)} | \
           {w for w in re.findall(r'\b\d+[a-z]*\b', _ascii(s['nome']).lower()) if not re.fullmatch(r'\d+(?:ml|g)', w)}


DEC_NEGOZI = json.loads((Path(__file__).parent / 'decisioni_negozi.json').read_text())


# LO STESSO PRODOTTO IN PIÙ NEGOZI (Federico, 16/10 sera): resta dov'è, a meno che il negozio nuovo lo venda
# almeno il 10% in meno. ⚠️ CON LA SPEDIZIONE, PER TUTTI I NEGOZI (Federico, 30/10, pagina del punto: «sì»): il costo
# è quello di un pezzo solo spedito (Beautycos 11,95 €, Liki24 5,99 €, gratis sopra la soglia del negozio), da tutte
# e due le parti. Il 16/10, con Beautycos, contava solo il prezzo del prodotto; il 30/10 Clubfarma ha aperto la regola.
PIU_CONVENIENTE = 0.9


def stesso_formato(a, b):
    """Il prezzo si confronta solo a parità di confezione: stesso EAN, o stessa misura e stessi pezzi."""
    ga, gb = (a.get('gtin') or '').lstrip('0'), (b.get('gtin') or '').lstrip('0')
    if ga and ga == gb:
        return True
    ma, mb = a.get('misura') or {}, b.get('misura') or {}
    return bool(ma and mb and ma.get('valore') == mb.get('valore') and ma.get('unita') == mb.get('unita') and a.get('pezzi') == b.get('pezzi'))


def costo(s):
    c = s['prezzo'] or 0
    sp = (per_nome(s['negozio']) or {}).get('spedizione') or {}
    if sp.get('costo') and not (sp.get('gratis_da') and c >= sp['gratis_da']):
        c += sp['costo']
    return c


def offerta(s):
    """L'offerta di un negozio, come la legge la pagina del prodotto (src/lib/offerte.ts)."""
    if not s.get('prezzo') or not s.get('link') or not s.get('negozio'):
        return None
    return {'negozio': s['negozio'], 'prezzo': s['prezzo'], 'prezzo_pieno': s.get('prezzo_pieno') or None, 'link': s['link'], 'id': s['id']}


def aggiungi_offerta(r, s):
    o = offerta(s)
    if o and o['negozio'] != r.get('negozio'):
        r.setdefault('offerte_altre', []).append(o)
    for o2 in s.get('offerte_altre') or []:  # le offerte che la scheda tolta portava con sé
        if o2['negozio'] != r.get('negozio'):
            r.setdefault('offerte_altre', []).append(o2)


def offerte_di(s):
    """Tutte le offerte della scheda, una per negozio attivo (la più economica), dalla più conveniente: prezzo più la
    spedizione di un pezzo solo quando il negozio la dichiara, poi il prezzo. Un negozio spento o sotto il 3,2% di
    commissione (regola del PO del 27/11) non entra."""
    per = {}
    for o in [offerta(s)] + list(s.get('offerte_altre') or []):
        # Amazon non sta nei file del sito: il suo prezzo vale 24 ore e lo mette la pagina (src/lib/amazon.ts, 1/1/2027)
        if not o or o['negozio'] == 'Amazon':
            continue
        n = per_nome(o['negozio'])
        if not n or not n.get('attivo') or (n.get('commissione') is not None and n['commissione'] < 3.2):
            continue
        if o['negozio'] not in per or o['prezzo'] < per[o['negozio']]['prezzo']:
            per[o['negozio']] = o
    return sorted(per.values(), key=lambda o: (costo(o), o['prezzo']))


# ⚠️ LE PAROLE CHE FANNO UN ALTRO PRODOTTO (24/10/2026): «Norsan Omega 3 capsule» (olio di pesce) risultava lo stesso di
# «Norsan Omega-3 Vegan capsule» (olio d'alga) e spariva. Se una di queste c'è in un nome solo, non è lo stesso.
DISTINGUE = {'vegan', 'vegano', 'vegana', 'vegetariano', 'arktis', 'junior', 'kids', 'bambini', 'baby', 'uomo', 'donna',
             'men', 'women', 'forte', 'strong', 'plus', 'total', 'notte', 'night', 'giorno', 'day', 'spray', 'gocce'}


def altro_solare(a, b):
    """Due solari con lo stesso nome ma la protezione o il colore diversi sono due prodotti: un SPF 30 non è un'offerta
    dell'SPF 50, il fluido colorato non lo è di quello trasparente, una crema senza filtro non lo è di una col filtro
    (26/12/2026, scelta 167: con i solari di Avène, La Roche-Posay e Bioderma riconosciuti i casi sono diventati tanti)."""
    sa, sb = a.get('passaggio') == 'spf', b.get('passaggio') == 'spf'
    if not (sa or sb):
        return False
    if sa and sb and not (a.get('spf') and b.get('spf')):  # tutti e due solari, uno non dice quanto: non si sa, valgono i nomi
        return (a.get('forma') == 'colorata') != (b.get('forma') == 'colorata')
    return (a.get('spf') or 0) != (b.get('spf') or 0) or (a.get('forma') == 'colorata') != (b.get('forma') == 'colorata')


# la vaschetta da infilare nel vasetto che hai già: non è una pagina (qui sotto) e non è l'offerta del vasetto intero
RICARICA = re.compile(r'\b(?:ricaric[ah]e?|refill)\b', re.I)


def ricarica_di_altro(s, r):
    """La ricarica con un codice suo non fa il prezzo del prodotto intero (26/12/2026: diciotto prezzi sul sito erano così)."""
    if not RICARICA.search(s.get('titolo') or '') or RICARICA.search(r.get('titolo') or ''):
        return False
    return not s.get('gtin') or s['gtin'].lstrip('0') != (r.get('gtin') or '').lstrip('0')


# ⚠️ DUE CODICI DIVERSI: L'OFFERTA ENTRA SOLO SE MISURA E TIPO SONO GLI STESSI (26/12/2026). Il nome che si somiglia non basta:
# lo shampoo faceva il prezzo del balsamo, la lozione quello dello scrub, la Légère quello della Riche. Due codici sono normali
# (europeo e coreano, confezione nuova e vecchia): l'offerta resta se dalla confezione risulta la stessa cosa. Quello che non si
# legge non vale come «uguale». Senza uno dei due codici valgono le regole di prima.
# La forma si legge dal titolo del negozio, non da «passaggio» (Liki24 segna «shampoo» anche i balsami); vale la prima che c'è.
FORME = [('shampoo', r'shampoo'), ('maschera', r'maschera|\bmask\b|masque'),
         ('detergente', r'detergent|cleans|nettoy|moussant|micell|lavante|struccant|schiumogen'), ('cerotti', r'cerott|patch'), ('scrub', r'scrub|gommage'),
         ('balsamo', r'balsamo|baume|\bbalm|conditioner'), ('olio', r'\bolio\b|\boil\b|huile'), ('gel-crema', r'gel[ -]*cr[ea]|crema?[ -]*gel\b'),
         ('siero', r'siero|serum|ampoule|ampolla|fiala|concentrat'), ('essenza', r'essence|essenza'), ('lozione', r'lozione|lotion|tonico|toner'),
         ('crema', r'crema|cream|\bcreme\b'), ('gel', r'\bgel\b'), ('da ingerire', r'capsul|compress|softgel|gomm[ey]|bustin'),
         ('scrub', r'esfoliant|peel')]
# le versioni della stessa linea: se la parola c'è da una parte sola, sono due prodotti
VERSIONI = {'ricca': r'\b(?:riche|ricca|rich)\b', 'leggera': r'\b(?:legere|leggera|light|fine)\b', 'notte': r'\b(?:notte|night|overnight)\b',
            'uomo': r'\b(?:uomo|men|homme)\b', 'bambini': r'\b(?:kids|baby|junior|bambin[io])\b', 'elasticity': r'elasticit[ya]\b', 'rose': r'\brose\b',
            'retinoide': r'retin[oa]l', 'epigenetico': r'epigenetic|epicellin', 'sebo': r'oil[ -]control|sebo[ -]?regolat'}
OCCHI = re.compile(r'\bocchi\b|\beyes?\b|\byeux\b')


def confezione(s):
    """Quello che si legge di un prodotto: misure, pezzi, forma, protezione, versioni. None dove non si legge."""
    t = _ascii(s.get('titolo') or '').lower()
    q = [(float(n.replace(',', '.')), 'ml' if u == 'ml' else 'g') for n, u in re.findall(r'(\d+(?:[.,]\d+)?) ?(ml|gr|g)\b', t)]
    if not q and (s.get('misura') or {}).get('valore'):
        q = [(float(s['misura']['valore']), s['misura']['unita'])]
    if '+' not in t:  # il formato scritto due volte nel titolo è uno solo; «30 ml + 400 ml» sono due pezzi
        q = set(q)
    n = re.search(r'\b(\d+) ?(?:pz\b|pezzi|pcs\b|cerott|patch|capsul|compress|cpr\b|cps\b|bustin|perle|softgel|gomm|flaconcin|fiale)', t)
    pezzi = s.get('pezzi') or (int(n.group(1)) if n else None)
    senza = re.sub(r'oil[ -]?(?:control|free|shield)|dopo[ -]shampoo', ' ', t)
    forma = next((nome for nome, rx in FORME if re.search(rx, senza)), None)
    spf = s.get('spf') or next((int(x) for x in re.findall(r'spf ?(\d+)', t)), None)
    versioni = {v for v, rx in VERSIONI.items() if re.search(rx, t)}
    capelli = forma in ('shampoo', 'balsamo') or (s.get('passaggio') or '') in ('shampoo', 'trattamento cute', 'balsamo e maschera capelli')
    if not capelli and (s.get('forma') == 'colorata' or re.search(r'\b(?:colorat[oa]|tinted|teinte[e]?|bronz[eo])\b', t)):  # «capelli colorati» non è un colore
        versioni.add('colore')
    return {'misure': sorted(q), 'pezzi': pezzi or 1, 'letta': bool(q or pezzi), 'forma': forma, 'spf': spf, 'solare': bool(spf) or s.get('passaggio') == 'spf',
            'occhi': bool(OCCHI.search(t)), 'ricarica': bool(RICARICA.search(t)), 'versioni': versioni}


def altro_prodotto(o, s):
    """Perché la scheda `o` di un negozio non è un'offerta del prodotto `s` (None: lo è). Solo con due codici diversi."""
    go, gs = (re.sub(r'\D', '', str(x.get('gtin') or '')).lstrip('0') for x in (o, s))
    if not go or not gs or go == gs:
        return None
    a, b = confezione(o), confezione(s)
    if not a['letta'] or not b['letta']:
        return 'misura che non si legge'
    if (a['misure'], a['pezzi']) != (b['misure'], b['pezzi']):
        return 'misura diversa'
    if a['ricarica'] != b['ricarica']:
        return 'ricarica'
    if a['occhi'] != b['occhi']:
        return 'contorno occhi'
    if (a['solare'] or b['solare']) and (not a['spf'] or a['spf'] != b['spf']):
        return 'protezione diversa o che non si legge'
    if a['forma'] != b['forma']:
        # «contorno occhi» e «SPF 50» dicono già che cos'è: basta che l'altro titolo non dica il contrario
        if a['forma'] and b['forma']:
            return 'tipo diverso'
        if not (a['occhi'] or a['solare']):
            return 'tipo che non si legge'
    elif not a['forma'] and not (a['occhi'] or a['solare']):
        return 'tipo che non si legge'
    if a['versioni'] != b['versioni']:
        return 'versione diversa'
    return None


# i negozi che spediscono da fuori dall'Unione europea (negozi.json, campo spedizione)
NEGOZI_FUORI_UE = {'YesStyle', 'Stylevana'}
VERSIONE_UE = {'sv-52007': 'bc-8809598455634'}  # COSRX Aloe 54.2 Tone-Up: la vende Beautycos, danese


def con_omosalato(s):
    inci = s.get('inci') or []
    return 'homosalate' in (' '.join(inci) if isinstance(inci, list) else str(inci)).lower()


def togli_altri_prodotti(s, tutte):
    """Leva dalle offerte di `s` quelle che sono un altro prodotto. Restano gli abbinamenti fatti a mano (il gemello approvato
    in admin, «offerta_di» di entrano_sempre.json). Rende le tolte, col perché."""
    resta, tolte = [], []
    for o in s.get('offerte_altre') or []:
        x = tutte.get(o['id'])
        a_mano = x and (x.get('gemello') == s['id'] or s.get('gemello') == x['id'] or ENTRANO['offerta_di'].get(x['id']) == s['id'])
        # deciso a mano: l'offerta è di un'altra scheda, o di nessuna (vuoto)
        altrui = x and ENTRANO['offerta_di'].get(x['id'], s['id']) != s['id']
        if con_omosalato(s) and o['negozio'] in NEGOZI_FUORI_UE:  # anche se la scheda del negozio l'INCI non ce l'ha
            tolte.append({'prodotto': s['id'], 'offerta': o['id'], 'negozio': o['negozio'], 'prezzo': o['prezzo'], 'perche': 'omosalato, spedito da fuori UE'})
            continue
        perche = None if not x or a_mano else 'deciso a mano' if altrui else altro_prodotto(x, s)
        if perche:
            tolte.append({'prodotto': s['id'], 'offerta': o['id'], 'negozio': o['negozio'], 'prezzo': o['prezzo'], 'perche': perche})
        else:
            resta.append(o)
    s['offerte_altre'] = resta
    return tolte


def trova(s, gia):
    """Lo stesso prodotto nel catalogo: stesso EAN, oppure stessa marca e nome quasi uguale, in qualsiasi formato
    (un'altra misura dello stesso prodotto non serve). Nel dubbio è lo stesso: meglio un prodotto in meno che un doppione.
    Ma non nel dubbio: una forma diversa (olio e capsule) o una parola di DISTINGUE in un nome solo fanno due prodotti."""
    g = (s.get('gtin') or '').lstrip('0')
    if g and g in gia['gtin']:
        return gia['gtin'][g]
    a = _parole_nome(s)
    for b, rec in gia['marca'].get(k(s['marca']), []):
        comuni = a & b
        if len(comuni) >= 2 and len(comuni) / max(1, min(len(a), len(b))) >= 0.75:
            if (a ^ b) & DISTINGUE or (s.get('forma') and rec.get('forma') and s['forma'] != rec['forma']) or altro_solare(s, rec):
                continue
            return rec
    return None


def stessi_formato(s, gia):
    """Tutte le copie dello stesso prodotto nella stessa confezione: Liki24 a volte ha lo stesso shampoo due volte con
    due EAN (Nioxin System 4, 16/10). L'offerta nuova vale per tutte, così vale anche per quella che è sul sito."""
    out, g = [], (s.get('gtin') or '').lstrip('0')
    if g and g in gia['gtin'] and stesso_formato(s, gia['gtin'][g]):
        out.append(gia['gtin'][g])
    a = _parole_nome(s)
    for b, rec in gia['marca'].get(k(s['marca']), []):
        comuni = a & b
        if len(comuni) >= 2 and len(comuni) / max(1, min(len(a), len(b))) >= 0.75 and stesso_formato(s, rec) and rec not in out and not altro_solare(s, rec):
            out.append(rec)
    return out


def unisci(schede, altri, tutti_si=None, online=frozenset()):
    """Gli altri negozi completano il catalogo, non lo sporcano (Federico, 16/10):
    - un loro prodotto entra solo se il PO l'ha scelto (decisioni_negozi.json; tutti_si: un negozio da simulare tutto «sì»);
    - se il prodotto c'è già, passa al negozio nuovo solo se lì costa almeno il 10% in meno (Federico, 16/10 sera,
      con Beautycos: prende il posto della regola della commissione più alta): l'offerta si sposta, la pagina e
      l'indirizzo restano; altrimenti non entra;
    - se non c'è, entra nella selezione dopo i prodotti del catalogo principale;
    - ⚠️ se il prodotto è scelto e il gemello di Liki24 sul sito non c'è, resta una scheda sua (26/12/2026, scelta 168):
      prima diventava un'offerta di una scheda che nessuno vede, e 56 prodotti con il «si» sparivano senza dirlo. Vale per
      chi è già sul sito e per chi sta in entrano_sempre.json; gli altri li scrive scelti-persi.json, da decidere."""
    for s in schede:
        s['base'] = True
    # se più schede hanno lo stesso codice, l'offerta va a quella che può stare sul sito e non al solare ancora da scegliere
    gia = {'gtin': {s['gtin'].lstrip('0'): s for s in sorted(schede, key=lambda s: not s.get('da_scegliere')) if s.get('gtin')}, 'marca': defaultdict(list)}
    for s in schede:
        gia['marca'][k(s['marca'])].append((_parole_nome(s), s))
    def da_trovare(s):
        if s.get('gtin'):
            gia['gtin'][s['gtin'].lstrip('0')] = s
        gia['marca'][k(s['marca'])].insert(0, (_parole_nome(s), s))
    nuovi, conti = [], Counter()
    # prima chi è scelto in entrano_sempre.json, poi gli altri: così trova anche le offerte dei negozi letti prima del suo
    for ss in [[s for ss in altri for s in ss if entra(s)], [s for ss in altri for s in ss if not entra(s)]]:
        for s in ss:
            nid = (per_nome(s['negozio']) or {}).get('id', '')
            scelto = tutti_si == nid or DEC_NEGOZI.get(nid, {}).get('prodotti', {}).get(s['id']) == 'si'
            if not s.get('prezzo'):
                # senza un prezzo affidabile (Clubfarma: non controllato sulla pagina da più di 40 giorni) non entra
                conti['senza prezzo controllato'] += 1
                continue
            rec = trova(s, gia)
            # un prodotto di Amazon è scelto uno per uno: con un altro codice a barre è un altro prodotto, anche se il nome somiglia
            # (la Cool Gel Cream di La Mer finiva fra i formati della Soft Cream, 1/1/2027)
            if rec is not None and s['negozio'] == 'Amazon' and entra(rec) and (rec.get('gtin') or '').lstrip('0') != (s.get('gtin') or '').lstrip('0'):
                rec = None
            if rec is not None and scelto and (s['id'] in online or entra(s)) and rec['id'] not in online and not entra(rec):
                # da qui in poi le offerte degli altri negozi vanno a lei; quelle con lo stesso codice a barre, Liki24
                # compreso, gliele passa il passo «una pagina per prodotto» (per_ean), dove vince chi è scelto
                s['base'] = False
                da_trovare(s)
                nuovi.append(s)
                conti['scelti che restano una scheda loro'] += 1
            elif rec is not None:
                # ⚠️ UN PRODOTTO, TUTTE LE SUE OFFERTE (4/12/2026, Federico: «nel catalogo mostra tutti come alternative dal
                # meno costoso al più costoso nella loro scheda prodotto»). Prima l'offerta passava al negozio nuovo solo
                # se costava almeno il 10% in meno, e le altre sparivano. Ora ogni negozio attivo che vende la stessa
                # confezione (stesso EAN, o stessa misura e nome) diventa un'offerta della scheda che c'è già; la più
                # conveniente, spedizione compresa, fa da prezzo della scheda (prodotto()).
                stessi = stessi_formato(s, gia)
                # due prodotti quasi con lo stesso nome (la crema e la gel-crema dopobarba di Rilastil Man): l'offerta è di uno solo
                if s['id'] in ENTRANO['offerta_di']:  # vuoto: il prodotto giusto sul sito non c'è
                    stessi = [r for r in stessi if r['id'] == ENTRANO['offerta_di'][s['id']]]
                stessi = [r for r in stessi if not ricarica_di_altro(s, r)]
                for r in stessi:
                    aggiungi_offerta(r, s)
                conti['offerte aggiunte a schede che ci sono' if stessi else 'già nel catalogo, in un altro formato'] += 1
            elif not scelto:
                conti['da scegliere' if s['id'] not in DEC_NEGOZI.get(nid, {}).get('prodotti', {}) else 'scartati'] += 1
            else:
                s['base'] = False
                if entra(s):
                    da_trovare(s)
                nuovi.append(s)
                conti['candidati'] += 1
    return schede + nuovi, conti




# come il titolo nomina gli attivi (src/data/attivi.json, per id): l'attivo che il prodotto mette nel nome è il suo
NEL_TITOLO = {'retinoidi': r'retin|\bvit(?:amina|amin|a)? a\b', 'vitamina-c': r'vitamin[ae]? ?c\b|\bvit\.? ?c\b|ascorb|flavo-c|\bc e ferulic|vita c',
              'niacinamide': r'niacinamid|niacina|\bb3\b', 'aha-pha': r'\baha\b|\bpha\b|glicolic|glycolic|lattic|lactic|mandelic|glico',
              'salicilico': r'salicil|salicyl|\bbha\b|\blha\b', 'azelaico': r'azela', 'ialuronico': r'ialuron|hyalur|\bhyalu?\d*\b|\bha\b',
              'ceramidi': r'ceramid', 'centella': r'centella|\bcica|cicaplast|cicapair', 'peptidi': r'peptid|matrixyl',
              'antimacchia': r'tranexam|\btxa\b|thiamidol|arbutin', 'pantenolo': r'pantenol|panthenol|\bb5\b', 'urea': r'\burea\b',
              'bakuchiol': r'bakuchiol', 'zinco': r'\bzinc'}


def principale(s):
    """L'attivo principale, con la percentuale più alta dichiarata (None se non c'è): tra gli attivi della scheda, quello
    che il titolo nomina; se il titolo ne nomina più d'uno o nessuno, il più pesante (src/data/attivi.json, «peso»).
    ⚠️ Prima vinceva sempre il più pesante: un siero all'acido ialuronico con una traccia di retinale nell'INCI
    (Hidraderm Hyal) finiva confrontato con i sieri al retinolo (Friday, 15/10).
    ⚠️ Gli acidi in traccia (dopo il primo conservante, 19/12/2026) qui non arrivano: traduci.py li toglie dagli attivi
    prima (inci.py, acidi_in_traccia), salvo titolo, percentuale o arricchimento approvato che li dichiarano."""
    gruppi = {g['id']: g for a in s['attivi'] for g in ATTIVI if a['nome'] in g['nomi']}
    t = s['titolo'].lower()
    nominati = [g for i, g in gruppi.items() if re.search(NEL_TITOLO.get(i, r'$^'), t)]
    meglio = max(nominati or gruppi.values(), key=lambda g: g['peso'], default=None)
    if not meglio:
        return None, None
    pc = [a['perc'] for a in s['attivi'] if a['nome'] in meglio['nomi'] and a.get('perc')]
    return meglio['id'], max(pc) if pc else None


def vicini(x, y):
    return bool(x and y) and max(x, y) / min(x, y) <= 1.33  # una misura a zero («Booster Omega 0 ml») non si confronta


def formato_vicino(a, b):
    """Il formato al massimo un terzo più grande (Federico, 15/10), in ml o g; e se ci sono, anche i pezzi (capsule,
    fiale, cerotti). Senza una misura da confrontare non si confronta: meglio nessun confronto che uno a caso."""
    ma, mb, na, nb = a.get('misura'), b.get('misura'), a.get('pezzi'), b.get('pezzi')
    if bool(ma) != bool(mb) or bool(na) != bool(nb) or not (ma or na):
        return False
    u = lambda m: 'ml' if m['unita'] == 'g' else m['unita']
    if ma and (u(ma) != u(mb) or not vicini(ma['valore'], mb['valore'])):
        return False
    return not na or vicini(na, nb)


def per_chi(s):
    """Per chi è, se il titolo lo dice: un anticaduta per donna non è l'alternativa di uno per uomo."""
    t = s['titolo']
    return 'uomo' if re.search(r'\b(uomo|uomini|men|homme|man)\b', t, re.I) else 'donna' if re.search(r'\b(donna|donne|woman|women|femme)\b', t, re.I) else None


def fascia_spf(s):
    """La protezione solare in tre fasce: bassa (sotto 30), media (30-49), alta (50 e 50+). None se non c'è."""
    v = s.get('spf')
    return None if not v else 'alta' if v >= 50 else 'media' if v >= 30 else 'bassa'


def stesso_prodotto(a, b):
    """Lo stesso prodotto con due titoli nel catalogo («Balsamo nutriente al mango» e «balsamo al mango», Klorane):
    stessa marca, metà delle parole del nome in comune, gli stessi numeri. Non è un'alternativa a sé stesso."""
    if k(a['marca']) != k(b['marca']):
        return False
    def parole(n):
        n = unicodedata.normalize('NFD', n.lower()).encode('ascii', 'ignore').decode()
        return set(re.findall(r'[a-z]{3,}', n)), set(re.findall(r'\d+', n))
    (wa, da), (wb, db) = parole(a['nome']), parole(b['nome'])
    return da == db and len(wa & wb) >= 0.5 * max(1, len(wa | wb))


def simili(a, b):
    """QUANDO DUE PRODOTTI SI CONFRONTANO: la stessa regola di src/lib/simili.ts (alternativa del test).
    Stesso passaggio, stessa zona (viso, occhi, cute, capelli...), stessa forma (acqua micellare con acqua micellare,
    fiale con fiale), stessa forza, stessa fascia di protezione solare, stesso genere se il titolo lo dice, non lo
    stesso prodotto con un altro titolo,
    stesso attivo principale con la percentuale al massimo doppia se le due la dichiarano, un lavoro in comune,
    formato vicino."""
    za, zb = a.get('zona') or traduci.zona(a['titolo'], a['passaggio']), b.get('zona') or traduci.zona(b['titolo'], b['passaggio'])
    fa, fb = a.get('forma') or traduci.forma(a['titolo'], a['passaggio']), b.get('forma') or traduci.forma(b['titolo'], b['passaggio'])
    if a['passaggio'] != b['passaggio'] or za != zb or fa != fb or a.get('forza') != b.get('forza') or fascia_spf(a) != fascia_spf(b) \
            or per_chi(a) != per_chi(b):
        return False
    if stesso_prodotto(a, b):
        return False
    (pa, xa), (pb, xb) = principale(a), principale(b)
    if pa != pb or (xa and xb and max(xa, xb) / min(xa, xb) > 2):
        return False
    return bool(lavoro(a) & lavoro(b)) and formato_vicino(a, b)


def meno_caro(q, s):
    """Costa meno davvero: almeno un quinto in meno e, se si sa, non di più ogni 10 ml (Friday, 15/10)."""
    return q['prezzo'] <= s['prezzo'] * 0.8 and not (q.get('al_10') and s.get('al_10') and q['al_10'] >= s['al_10'])


def confronti(scelti):
    """Per ogni prodotto, se ci sono: il più ricco (attivi, percentuali, INCI: almeno 12 punti di valore in più)
    e il meno ricco ma più economico (almeno un quinto in meno sul prezzo). Solo tra prodotti simili, la stessa
    regola dell'alternativa del test (src/lib/simili.ts): simili() qui sopra."""
    out = {}
    for s in scelti:
        v, l = valore(s), lavoro(s)
        # chi ha un ingrediente sotto esame (segnalazione 58) non e mai il prodotto da confrontare
        pari = [q for q in scelti if q['id'] != s['id'] and q['nome'] != s['nome'] and q.get('prezzo') and simili(s, q)
                and not ingredienti_ue.sotto_esame(q.get('inci'))]
        ricchi = [q for q in pari if valore(q) >= v + 12]
        # chi è venduto solo da Amazon ha qui il listino, non il prezzo di oggi: non si dice chi costa meno (1/1/2027)
        economici = [] if s['negozio'] == 'Amazon' else [q for q in pari if q['negozio'] != 'Amazon' and valore(q) <= v and meno_caro(q, s)]
        c = {}
        if ricchi:
            c['ricco'] = max(ricchi, key=lambda q: (valore(q), len(lavoro(q) & l), -q['prezzo']))['id']
        if economici:
            c['economico'] = max(economici, key=lambda q: (valore(q), len(lavoro(q) & l), -q['prezzo']))['id']
        if c:
            out[s['id']] = c
    return out


ESAURITI_F = R / 'src' / 'data' / 'esauriti.json'
REGISTRO_F = R / 'src' / 'data' / 'indirizzi-registro.json'
# quello che la pagina di un esaurito mostra: tutto tranne prezzo, negozio e link (in pagina non c'è un prezzo)
CAMPI_ESAURITO = ('id', 'name', 'subtitle', 'brand', 'gender', 'category', 'tier', 'korean', 'description', 'image', 'scheda', 'segment', 'slug',
                  'skinTypes', 'concerns', 'hairConcerns', 'scalpTypes', 'beardConcerns', 'pregnancySafe', 'sensitiveSafe', 'gtin')


def pagine_esaurite(prodotti, prima, esau_prima, tutte, esclusi_ids):
    """Le pagine dei prodotti usciti dal catalogo (4/12/2026, come sugli altri siti: Agoranomos, esauriti.py).
    - stesso codice a barre di un prodotto in vendita (un gemello): niente pagina esaurita, 301 al gemello (ALIAS);
    - escluso apposta (esclusi.json, ricariche, marca tolta): resta il rinvio di prima alla categoria (il Worker);
    - gli altri: pagina «Esaurito» senza prezzo, con le alternative; chi esce porta la sua scheda di ieri. Chi era
      uscito prima del 4/12 resta col rinvio alla categoria. Si scrive src/data/esauriti.json."""
    oggi = __import__('datetime').date.today().isoformat()
    dentro = {p['id'] for p in prodotti}
    vivi_slug = {p['slug'] for p in prodotti}
    vivi_gtin = {p['gtin']: p['id'] for p in prodotti if p.get('gtin')}
    cand = {}
    for p in prima:
        if p['id'] not in dentro:
            cand[p['id']] = dict(p, uscito=oggi)
    for i, x in esau_prima.items():
        if i not in dentro:
            cand.setdefault(i, x)
    # ⚠️ CHI ERA USCITO PRIMA DEL 4/12 RESTA COL SUO 301 ALLA CATEGORIA (come sugli altri siti, scelta S2 del PO del 4/12:
    # «i già rediretti restano 301»): le pagine esaurite nascono solo per chi esce da oggi in poi.
    out, gemelli, fuori = {}, 0, 0
    for i, c in sorted(cand.items()):
        sl = c.get('slug')
        if not sl or sl in vivi_slug or i in esclusi_ids:
            fuori += 1
            continue
        g = c.get('gtin') or re.sub(r'\D', '', str((tutte.get(i) or {}).get('gtin') or '')).lstrip('0')
        if g and g in vivi_gtin:
            ALIAS[sl] = vivi_gtin[g]  # il gemello vivo: 301 (regola del PO del 4/12: un doppione non diventa mai esaurito)
            gemelli += 1
            continue
        if ALIAS.get(sl) in dentro:
            gemelli += 1
            continue
        if (DEC_MARCHE_TUTTE.get(k(c.get('brand') or '')) or {}).get('decisione') == 'no':
            fuori += 1
            continue
        out[i] = {f: c[f] for f in CAMPI_ESAURITO if c.get(f) is not None} | {'uscito': c.get('uscito') or oggi}
    ESAURITI_F.write_text(json.dumps({'_nota': "Le pagine dei prodotti esauriti (scripts/catalogo/al_sito.py, pagine_esaurite): niente prezzo, le alternative. Si rigenera a ogni giro.",
                                      'esauriti': out}, ensure_ascii=False, separators=(',', ':')))
    print('esauriti:', len(out), 'pagine · gemelli in 301:', gemelli, '· senza pagina (esclusi o rifatti altrove):', fuori)
    return out


def registra_indirizzi(prodotti, esauriti):
    """Il registro degli indirizzi (4/12/2026): ogni oggetto pubblicato, col prodotto e il giorno in cui è comparso. Si
    aggiunge e basta: i guardiani controllano che un indirizzo non passi mai a un altro prodotto."""
    oggi = __import__('datetime').date.today().isoformat()
    reg = json.loads(REGISTRO_F.read_text()) if REGISTRO_F.exists() else {'_nota': "Gli indirizzi dei prodotti pubblicati: oggetto → prodotto e primo giorno (al_sito.py, registra_indirizzi). Si aggiunge e basta.", 'indirizzi': {}}
    for x in list(prodotti) + list(esauriti.values()):
        if x.get('slug') and x['slug'] not in reg['indirizzi']:
            reg['indirizzi'][x['slug']] = {'id': x['id'], 'primo': oggi}
    reg['indirizzi'] = dict(sorted(reg['indirizzi'].items()))
    REGISTRO_F.write_text(json.dumps(reg, ensure_ascii=False, indent=0) + '\n')


def scelti_persi(scelti, formati, tutte, fuori, uniti):
    """⚠️ CHI HA IL «SÌ» E NON ARRIVA SI SCRIVE (26/12/2026, scelta 168): i prodotti scelti in decisioni_negozi.json che non
    sono sul sito né come pagina, né come offerta o formato di una pagina, né tolti apposta. feeds-out/scelti-persi.json."""
    dentro = {s['id'] for s in scelti} | set(uniti)
    for s in scelti:
        dentro |= {o['id'] for o in s.get('offerte_altre') or []} | {q['id'] for q in formati[s['id']]}
    codici = {(s.get('gtin') or '').lstrip('0') for s in scelti} - {''}
    si = {i for n in NEGOZI if n.get('attivo') for i, v in (DEC_NEGOZI.get(n['id'], {}).get('prodotti') or {}).items() if v == 'si'}
    persi = [{'id': i, 'marca': s['marca'], 'titolo': s['titolo'], 'negozio': s['negozio'], 'prezzo': s.get('prezzo')} for i in sorted(si)
             if i not in dentro and i not in fuori and (s := tutte.get(i)) and (s.get('gtin') or '').lstrip('0') not in codici]
    (R / 'feeds-out' / 'scelti-persi.json').write_text(json.dumps(persi, ensure_ascii=False, indent=0))
    if persi:
        print('scelti che sul sito non arrivano:', len(persi), '(feeds-out/scelti-persi.json)')


def entra(s):
    """Riempie un vuoto misurato (entrano_sempre.json): passa oltre i posti per marca e passaggio."""
    return s['id'] in ENTRANO['entrano']


def main(candidati=None):
    neg = sys.argv[1] if len(sys.argv) > 1 else 'liki24'
    schede = json.loads((R / 'feeds-out' / f'schede-{neg}.json').read_text())
    # gli altri negozi attivi in admin (Farmaself): solo i prodotti che su Liki24 non ci sono
    # (con --candidati il negozio in prova conta anche se è ancora spento: la proposta serve proprio prima di accenderlo)
    attivi = {n['id']: n for n in NEGOZI if n['id'] != neg and (n['attivo'] or n['id'] == candidati)}
    altri = [json.loads(f.read_text()) for f in (R / 'feeds-out' / f'schede-{i}.json' for i in attivi) if f.exists()]
    TUTTE = {s['id']: s for ss in [schede] + altri for s in ss}
    _pj = R / 'src' / 'data' / 'prodotti.json'
    gia_online = {p['id'] for p in json.loads(_pj.read_text())['prodotti']} if _pj.exists() else set()
    # ⚠️ I SOLARI CON OMOSALATO SPEDITI DA FUORI UE (26/12/2026, scelta 191 del PO). In Europa l'omosalato si può usare solo
    # nei prodotti viso non spray, fino al 7,34%; altrove le formule arrivano al 10-15%, e l'etichetta non dice la
    # percentuale. Un negozio europeo può vendere solo la versione europea; YesStyle e Stylevana spediscono da Hong Kong:
    # i loro restano fuori. Fragrance.com è olandese e resta.
    fuori_ue = {s['id'] for ss in altri for s in ss if s.get('negozio') in NEGOZI_FUORI_UE and con_omosalato(s)}
    if fuori_ue:
        print('solari con omosalato spediti da fuori UE, tolti:', len(fuori_ue), '·', ', '.join(sorted(fuori_ue & gia_online)) or 'nessuno online')
    altri = [[s for s in ss if s['id'] not in fuori_ue] for ss in altri]
    schede, conti = unisci(schede, altri, candidati, gia_online)
    # LE MARCHE APERTE DOPO IL 15/10 (Federico, 16/10: «studiamo bene tutti i prodotti»): non entrano per marca ma
    # prodotto per prodotto, in qualsiasi negozio, anche Liki24; le scelte stanno in decisioni_negozi.json
    dec_m = decisioni()
    def scelto_uno(s):
        x = dec_m.get(k(s['marca'])) or {}
        if candidati or not (x.get('prodotti_uno_per_uno') or s.get('da_scegliere')):
            return True
        nid = {n['nome'].lower(): n['id'] for n in NEGOZI}.get((s['negozio'] or '').lower(), '')  # (in main «per_nome» è un dizionario)
        return DEC_NEGOZI.get(nid, {}).get('prodotti', {}).get(s['id']) == 'si'
    fuori = [s for s in schede if not scelto_uno(s)]
    if fuori:
        print('marche nuove, prodotti ancora da scegliere:', len(fuori))
    schede = [s for s in schede if scelto_uno(s)]
    # ⚠️ GLI ESCLUSI COL LORO MOTIVO (23/10/2026, segnalazioni 11-14): fuori produzione, codici Babor vecchi, solari
    # con la sola etichetta USA, Comodynes segnato come Korff. Vedi esclusi.json.
    esclusi = json.loads((Path(__file__).parent / 'esclusi.json').read_text())['esclusi']
    # ⚠️ GLI INGREDIENTI VIETATI NELL'UE (5/12/2026, segnalazione 61, sì del PO): un INCI con una voce dell'allegato II
    # senza condizioni ferma il prodotto (la copia di CosIng del controllo del lunedi, ingredienti_ue.py). Si guarda
    # l'INCI di questo giro: corretto in admin, il prodotto rientra da solo; se no va messo in esclusi.json.
    vietati = {s['id']: v for s in schede if (v := ingredienti_ue.vietati(s.get('inci')))}
    if vietati:
        print('fermi per un ingrediente vietato:', len(vietati), '·', '; '.join(f'{i}: {", ".join(v)}' for i, v in list(vietati.items())[:5]))
    esclusi = {**esclusi, **{i: 'ingrediente vietato: ' + ', '.join(v) for i, v in vietati.items()}}
    esclusi = {**esclusi, **{i: 'solare con omosalato spedito da fuori UE' for i in fuori_ue}}
    schede = [s for s in schede if s['id'] not in esclusi]
    # ⚠️ LE RICARICHE FUORI (24/11/2026, il PO: «se sono ricariche toglile e basta, a me serve il prodotto»). Una ricarica
    # è la vaschetta da infilare nel vasetto che hai già: senza marca nella foto (le Vinoperfect di Liki24 sembravano
    # secchi) e inutile a chi il prodotto non ce l'ha. Restano i prodotti completi con la custodia («Case & Refill» di
    # Bakel) e i flaconi «ricaricabili» (la parola è un'altra). Gli indirizzi delle ricariche tolte rinviano al prodotto
    # completo quando è lo stesso (RICARICA_VERSO, in indirizzi-vecchi.json), se no alla categoria (il Worker): mai un 404.
    COMPLETO = re.compile(r'\bcase\b|custodia|vasetto|\bkit\b', re.I)
    ricariche = {s['id'] for s in schede if RICARICA.search(s.get('titolo') or '') and not COMPLETO.search(s.get('titolo') or '')}
    if ricariche:
        print('ricariche tolte:', len(ricariche))
    schede = [s for s in schede if s['id'] not in ricariche]
    ALIAS.update(RICARICA_VERSO)
    # ⚠️ LO STESSO INCI DELLA STESSA MARCA IN DUE NEGOZI E LO STESSO PRODOTTO (segnalazione 10: 21 Korff fra Liki24 e
    # Farmaself con titoli diversi, che trova() non riconosceva). Resta il negozio che costa meno al ml; le altre
    # confezioni dello stesso negozio restano, sono i formati.
    per_inci = defaultdict(list)
    for s in schede:
        inci = s.get('inci')
        inci = re.sub(r'[^a-z0-9]', '', (','.join(inci) if isinstance(inci, list) else (inci or '')).lower())
        if len(inci) >= 120:
            per_inci[(k(s['marca']), inci)].append(s)
    doppi, doppi_verso = set(), {}
    for g in per_inci.values():
        if len({s.get('negozio') for s in g}) > 1:
            meglio = min(g, key=lambda s: (not entra(s), costo(s) or 1e9))  # chi è scelto resta, gli altri sono offerte
            for s in g:
                if s.get('negozio') != meglio.get('negozio'):
                    doppi.add(id(s))
                    if stesso_formato(s, meglio):  # la stessa confezione resta come offerta (4/12/2026)
                        aggiungi_offerta(meglio, s)
                        doppi_verso[s['id']] = meglio['id']
    if doppi:
        print('stesso INCI in due negozi, tolti i più cari:', len(doppi))
    schede = [s for s in schede if id(s) not in doppi]
    # ⚠️ UNA PAGINA PER PRODOTTO, NON PER OFFERTA (7/11/2026, d-ean, sì del PO): lo stesso codice a barre arrivava due,
    # tre, quattro volte dal feed con titoli diversi (il siero Effaclar in 4 pagine, metà «esfoliante» e metà «siero»;
    # 57 EAN su 119 pagine, edith-dati di novembre). Resta una scheda per EAN: prima Liki24, poi la più ricca di dati,
    # poi la meno cara. Le pagine tolte rinviano a quella che resta (indirizzi-vecchi.json): mai un 404.
    per_ean = defaultdict(list)
    for s in schede:
        g = re.sub(r'\D', '', str(s.get('gtin') or ''))
        if len(g) >= 8 and posto(s) and s.get('prezzo') and s.get('link'):
            per_ean[g.lstrip('0')].append(s)
    tolti_ean = {}
    for g, ss in per_ean.items():
        if len(ss) < 2:
            continue
        # prima quella che ha già una pagina sul sito (gli indirizzi restano), poi Liki24, i dati, il prezzo
        resta = max(ss, key=lambda s: (s['id'] in gia_online, entra(s), s.get('base', True), valore(s), -(s.get('prezzo') or 1e9)))
        for s in ss:
            if s is not resta:
                tolti_ean[s['id']] = resta['id']
                aggiungi_offerta(resta, s)  # lo stesso codice in un altro negozio è un'offerta, non una pagina (4/12/2026)
    # i gemelli approvati in admin: lo stesso prodotto con un codice diverso (CeraVe SA 340 g, segnalazione 49)
    ci_sono = {s['id']: s for s in schede}
    # i doppioni visti a occhio, con un nome che nessuna regola riconosce («CHIN CRES200ML»): entrano_sempre.json, «gemelli»
    for s in schede:
        if ENTRANO.get('gemelli', {}).get(s['id']) in ci_sono:
            s['gemello'] = ENTRANO['gemelli'][s['id']]
    for s in schede:
        if s.get('gemello') and s['gemello'] in ci_sono and s['gemello'] not in tolti_ean:
            tolti_ean[s['id']] = s['gemello']
            if stesso_formato(s, ci_sono[s['gemello']]):  # stessa confezione in un altro negozio: la sua offerta resta (scelta 171)
                aggiungi_offerta(ci_sono[s['gemello']], s)
    for tolto, resta in VERSIONE_UE.items():  # la pagina della versione di fuori rinvia a quella europea
        if tolto in fuori_ue and resta in ci_sono:
            tolti_ean[tolto] = resta
    if tolti_ean:
        print('stesso codice a barre, una pagina sola:', len(tolti_ean), 'schede tolte')
        (R / 'feeds-out' / 'doppi-ean.json').write_text(json.dumps(tolti_ean, ensure_ascii=False, indent=0))
    schede = [s for s in schede if s['id'] not in tolti_ean]
    if altri:
        print('altri negozi:', dict(conti))
    for s in schede:  # le schede degli altri negozi, se sono state fatte prima di zona, forma e pezzi (traduci.py)
        if 'zona' not in s:
            s['zona'], s['forma'], s['pezzi'] = traduci.zona(s['titolo'], s['passaggio']), traduci.forma(s['titolo'], s['passaggio']), traduci.pezzi(s['titolo'])
    dec = decisioni()
    gruppi, formati = defaultdict(list), {}
    for s in schede:
        # chi è venduto solo da Amazon non ha una foto nostra: la pagina mostra quella di Amazon, dal suo indirizzo di oggi
        if not posto(s) or not (s.get('immagine') or s['negozio'] == 'Amazon') or not s.get('prezzo') or not s.get('link'):
            continue
        gruppi[(k(s['marca']), s['passaggio'])].append(s)
    scelti = []
    for (marca, pas), ss in gruppi.items():
        # un solo formato per prodotto: il più conveniente ogni 10 ml
        per_nome, tutti = {}, defaultdict(list)
        for s in ss:
            n = re.sub(r'\s+', ' ', unicodedata.normalize('NFD', s['nome'].lower()).encode('ascii', 'ignore').decode())
            n = re.sub(r'\b(ricarica|refill|maxi|formato|confezione|promo|offerta)\b.*', '', n).strip(' ,')
            n = f"{n}|{s.get('forma') or ''}"  # stesso nome ma forma diversa: due prodotti (segnalazione 28)
            tutti[n].append(s)
            if n not in per_nome or (s['al_10'] or 999) < (per_nome[n]['al_10'] or 999):
                per_nome[n] = s
        # lo stesso prodotto con due titoli («Siero Zitcalm», «Zitcalm, siero lenitivo»): stesso modello, una scheda
        per_modello = {}
        for n in sorted(per_nome, key=len):
            mod = oggetto(per_nome[n])[2]
            if not mod:
                continue
            # ⚠️ STESSO MODELLO E STESSA FORMA (24/10/2026, segnalazione 28): l'olio e le capsule Omega-3 di Norsan, o
            # una crema e un siero della stessa linea, sono due prodotti, non due formati
            mod = (mod, per_nome[n].get('forma'))
            if mod in per_modello:
                n0 = per_modello[mod]
                tutti[n0] += tutti.pop(n)
                s = per_nome.pop(n)
                if (s['al_10'] or 999) < (per_nome[n0]['al_10'] or 999):
                    per_nome[n0] = s
            else:
                per_modello[mod] = n
        # ⚠️ LA MISURA GIÀ SUL SITO RESTA LA PAGINA (1/1/2027), come per i doppioni per codice a barre: se la più
        # conveniente ogni 10 ml diventa un'altra, la pagina non cambia prodotto e indirizzo (il gel Sebium di Bioderma
        # da 400 ml usciva come «Esaurito» perché il 500 ml costava meno al millilitro). Le altre misure restano in pagina.
        for n, s in list(per_nome.items()):
            if s['id'] not in gia_online and (gia := [q for q in tutti[n] if q['id'] in gia_online]):
                per_nome[n] = min(gia, key=lambda q: q['al_10'] or 999)
        for n, s in per_nome.items():
            formati[s['id']] = tutti[n]
        x = dec[marca]
        quota = QUANTI['alternativa'] if 'alternativa' in (x.get('nota') or '').lower() else QUANTI[x['decisione']]
        # Liki24 prima, sempre: un altro negozio prende solo i posti che Liki24 lascia liberi (Federico, 16/10)
        ordinati = sorted(per_nome.values(), key=lambda s: (s.get('base', True), valore(s)), reverse=True)
        # i posti per marca e passaggio valgono per il catalogo principale; un prodotto di un altro negozio scelto
        # dal PO entra comunque (in prova, --candidati, conta solo dove c'è posto: è la proposta)
        # ⚠️ chi sta in entrano_sempre.json non manda via un prodotto che è già sul sito (26/12/2026: i solari di Bioderma
        # della scelta 167 prendevano il posto di Photoderm Spot-Age e di Hydrabio Perfecteur)
        # ⚠️ CHI È GIÀ SUL SITO E SI VENDE ANCORA NON PERDE IL POSTO PER UN PUNTEGGIO (1/1/2027). Leggendo anche i nomi
        # italiani degli ingredienti i punteggi si sono mossi, e quindici prodotti in vendita (Cicaplast di La Roche-Posay, la
        # crema detergente schiumogena di CeraVe, il gel di Pyunkang Yul a cui avevamo appena corretto gli ingredienti)
        # cedevano il posto e diventavano pagine «Esaurito». I posti sono prima di chi c'è; un prodotto nuovo entra in quelli
        # liberi, e ne libera uno solo chi non si vende più o viene escluso.
        chi_ce_prima = sorted(ordinati, key=lambda s: s['id'] not in gia_online)
        entro = {s['id'] for s in chi_ce_prima[:quota]} | {s['id'] for s in [s for s in ordinati if not entra(s)][:quota] if s['id'] in gia_online}
        scelti += ordinati[:quota] if candidati else [s for s in ordinati if s['id'] in entro or not s.get('base', True) or entra(s)]
        # ⚠️ CHI È SCELTO NON SI PERDE FRA I FORMATI (26/12/2026, scelta 168): la Dokdo Cream di Round Lab finiva sotto la
        # Dokdo Lotion, stesso modello e stessa forma, e spariva. Resta una scheda sua, e non è più un formato dell'altra.
        for s in per_nome.values():
            for f in [f for f in formati[s['id']] if entra(f) and f is not s]:
                formati[s['id']] = [x_ for x_ in formati[s['id']] if x_ is not f]
                formati[f['id']] = [f]
                if not candidati:
                    scelti.append(f)
    if candidati:
        dentro = {s['id'] for s in scelti}
        lista = [{'id': s['id'], 'marca': marca_bella(s['marca']), 'titolo': (tt := titoli.titolo_e_sottotitolo(s['nome'], s | {'lavoro': sorted(lavoro(s))}))[0],
                  'sottotitolo': tt[1], 'nome_negozio': s['titolo'], 'passaggio': s['passaggio'], 'categoria': CATEGORIA.get(s['passaggio']), 'prezzo': s['prezzo'],
                  'attivi': [a['nome'] + (f" {a['perc']:g}%" if a['perc'] else '') for a in s['attivi']][:4], 'immagine': s.get('immagine'), 'url': s.get('url_negozio'),
                  'proposta': 'si' if s['id'] in dentro else 'no'}
                 for s in schede if not s.get('base', True) and s['passaggio'] in CATEGORIA]
        (R / 'feeds-out' / f'candidati-{candidati}.json').write_text(json.dumps(lista, ensure_ascii=False, indent=0))
        print(len(lista), 'candidati;', sum(1 for x in lista if x['proposta'] == 'si'), 'entrerebbero nei posti liberi')
        return
    scelti_persi(scelti, formati, TUTTE, set(esclusi) | ricariche, set(tolti_ean))
    vecchio = R / 'src' / 'data' / 'prodotti.json'
    prima = json.loads(vecchio.read_text())['prodotti'] if vecchio.exists() else []
    vecchi = {p['id']: p['slug'] for p in prima if p.get('slug')}
    # ⚠️ LE PAGINE ESAURITE (4/12/2026, Federico: «un prodotto che esce dal catalogo resta una pagina "Esaurito" con le
    # alternative, senza prezzo, e torna normale se un negozio lo rivende»). Chi torna in vendita riprende il suo
    # indirizzo; quello di chi resta esaurito non lo prende nessuno.
    esau_prima = json.loads(ESAURITI_F.read_text())['esauriti'] if ESAURITI_F.exists() else {}
    for i, x in esau_prima.items():
        if i not in vecchi and x.get('slug'):
            vecchi[i] = x['slug']
    dentro_ids = {s['id'] for s in scelti}
    riservati = {x['slug'] for i, x in esau_prima.items() if i not in dentro_ids and x.get('slug')}
    # ⚠️ INDIRIZZI CONGELATI (4/12/2026): un oggetto già pubblicato resta del suo prodotto, anche se è uscito senza pagina
    reg = (json.loads(REGISTRO_F.read_text()) if REGISTRO_F.exists() else {}).get('indirizzi', {})
    riservati |= {sl for sl, v in reg.items() if v.get('id') not in dentro_ids}
    slug = indirizzi(scelti, vecchi, riservati)
    # le pagine dei doppioni per codice a barre rinviano al prodotto che resta (se è nel sito; se no alla categoria)
    dentro, vivi = {s['id'] for s in scelti}, set(slug.values())
    # ⚠️ ANCHE I DOPPIONI PER INCI (1/1/2027): il gel esfoliante di Pyunkang Yul aveva due pagine, quella di Liki24 e
    # quella di Stylevana; corretti gli ingredienti sono risultati lo stesso prodotto, e la pagina tolta diventava
    # «Esaurito» con il prodotto in vendita nell'altra. Un doppione non diventa mai esaurito: 301 alla pagina che resta.
    for tolto, resta in list(tolti_ean.items()) + list(doppi_verso.items()):
        if tolto in vecchi and resta in dentro and vecchi[tolto] not in vivi:
            ALIAS[vecchi[tolto]] = resta
    tolte = [t_ for s in scelti for t_ in togli_altri_prodotti(s, TUTTE)]
    (R / 'feeds-out' / 'offerte-tolte.json').write_text(json.dumps(tolte, ensure_ascii=False, indent=0))
    print('offerte di un altro prodotto, tolte:', len(tolte), dict(Counter(t_['perche'] for t_ in tolte)))
    prodotti = [prodotto(s) | {'slug': slug[s['id']]} for s in scelti]
    # lo stesso titolo per più prodotti della stessa marca (5 «Vinoperfect»): si aggiungeva il tipo (Friday, 16/10). Dal
    # 19/12/2026 (scelta 92 del PO: «sistemare i titoli doppi e troppo lunghi») ci pensa titoli.rifinisci, sul catalogo
    # intero: accorcia i titoli di più di 6 parole e distingue i doppi con le parole del nome del negozio (la forma, la
    # variante, la confezione…); senza niente di meglio resta il tipo di prima. Gli indirizzi sono già fatti qui sopra
    # dal nome, e il titolo non li tocca.
    rifiniti = titoli.rifinisci([{'marca': p['brand'], 'titolo': p['name'], 'sottotitolo': p['subtitle'], 'a_mano': bool(s.get('sottotitolo')) or s['id'].startswith('sb-'),
                                  'passaggio': s['passaggio'], 'nome': s.get('nome_vero') or s['nome']} for p, s in zip(prodotti, scelti)])
    for p, (tit, sotto) in zip(prodotti, rifiniti):
        p['name'], p['subtitle'] = tit, sotto
    a_mano = titoli.titoli_a_mano()  # i titoli scritti dalla confezione (titoli_a_mano.json, 24/12/2026)
    for p in prodotti:
        if p['id'] in a_mano:
            tit, sotto = a_mano[p['id']]
            p['name'], p['subtitle'] = tit, sotto or p['subtitle']
    esauriti = pagine_esaurite(prodotti, prima, esau_prima, TUTTE, set(esclusi) | ricariche)
    registra_indirizzi(prodotti, esauriti)
    if ALIAS:
        ALIAS_F.write_text(json.dumps({'_nota': "Vecchi oggetti degli indirizzi → id del prodotto: il Worker li rinvia alla pagina di oggi (src/app/indirizzi.json). Si aggiunge e basta.", 'vecchi': dict(sorted(ALIAS.items()))}, ensure_ascii=False, indent=1) + '\n')
    conf = confronti(scelti)
    pagine = {}
    for s in scelti:
        misure = {}
        for q in sorted(formati[s['id']], key=lambda q: ((q.get('misura') or {}).get('valore') or 0, q['prezzo'])):
            m = misura_testo(q.get('misura'))
            if m and m not in misure:
                misure[m] = {'misura': m, 'prezzo': q['prezzo'], 'al_10': q.get('al_10'), 'link': q['link']}
        pagine[s['id']] = {
            'titolo': s['titolo'], 'pelle': s.get('pelle'), 'bisogni': s['bisogni'], 'capelli': s.get('capelli'), 'integrazione': s.get('integrazione'),
            'gravidanza': s['gravidanza'], 'alcol': s.get('alcol'), 'oli_essenziali': s.get('oli_essenziali'), 'inci': s['inci'] or None,
            'fonti': {c: v for c, v in s['fonti'].items() if v}, 'mancano': s['mancano'], 'prezzo_pieno': s.get('prezzo_pieno'),
            'formati': list(misure.values()) if len(misure) > 1 else [], 'confronto': conf.get(s['id'], {}),
        }
    prodotti.sort(key=lambda p: (p['category'], p['brand'], p['name']))
    # i prodotti che escono dal catalogo restano nell'archivio con nome e indirizzo (30/11/2026: l'admin mostrava i
    # codici «lk-…» per i clic su prodotti usciti); si aggiunge e basta
    if vecchio.exists():
        usciti_f = R / 'src' / 'data' / 'prodotti-usciti.json'
        archivio = json.loads(usciti_f.read_text()) if usciti_f.exists() else {'_nota': "Prodotti usciti dal catalogo: id → marca, nome, indirizzo. Li scrive scripts/catalogo/al_sito.py quando un prodotto esce; servono all'admin per dare un nome ai clic vecchi. Si aggiunge e basta.", 'usciti': {}}
        restano = {p['id'] for p in prodotti}
        oggi = __import__('datetime').date.today().isoformat()
        for p in json.loads(vecchio.read_text())['prodotti']:
            if p['id'] not in restano and p['id'] not in archivio['usciti']:
                archivio['usciti'][p['id']] = {'brand': p.get('brand'), 'name': p.get('name'), 'slug': p.get('slug'), 'uscito': oggi}
        archivio['usciti'] = dict(sorted(archivio['usciti'].items()))
        usciti_f.write_text(json.dumps(archivio, ensure_ascii=False, indent=1) + '\n')
    (R / 'src' / 'data' / 'prodotti.json').write_text(json.dumps({'_nota': f'La selezione dalle schede di {neg} (scripts/catalogo/al_sito.py). Non si modifica a mano: si rigenera.', '_aggiornato': __import__('datetime').date.today().isoformat(), 'prodotti': prodotti}, ensure_ascii=False, separators=(',', ':')))
    (R / 'src' / 'data' / 'schede.json').write_text(json.dumps({'_nota': 'Le schede per esteso delle pagine prodotto (scripts/catalogo/al_sito.py), lette solo nella build. Non si modifica a mano.', 'schede': pagine}, ensure_ascii=False, separators=(',', ':')))
    print('confronti: più ricco', sum(1 for c in conf.values() if 'ricco' in c), '· più economico', sum(1 for c in conf.values() if 'economico' in c), '· misure unite', sum(1 for p in pagine.values() if p['formati']))
    print(len(prodotti), 'prodotti nel sito;', dict(Counter(p['category'] for p in prodotti)))
    print('con INCI:', sum(1 for p in prodotti if p['scheda']['inci']), '· gravidanza sì/no:', sum(1 for p in prodotti if p.get('pregnancySafe') is True), sum(1 for p in prodotti if p.get('pregnancySafe') is False))


if __name__ == '__main__' and '--lista' not in sys.argv:
    main(next((x.split('=', 1)[1] for x in sys.argv if x.startswith('--candidati=')), None))


def da_arricchire(neg='liki24', quanti=400):
    """La lista di lavoro per Zeno: i prodotti del sito senza INCI, prima i più importanti (premium e
    K-beauty, poi sieri e trattamenti, poi il resto). Zeno trova l'INCI ufficiale e lo registra con
    `python3 scripts/admin/registro.py arricchimento --prodotto <id> --campo inci --valore "<INCI>" --fonte <url>`."""
    prodotti = json.loads((R / 'src' / 'data' / 'prodotti.json').read_text())['prodotti']
    # le schede di tutti i negozi del sito (Liki24, Farmaself, Beautycos…): un prodotto di un altro negozio scelto dal PO
    # va arricchito come gli altri (16/10)
    schede = {s['id']: s for f in [R / 'feeds-out' / f'schede-{neg}.json'] + [R / 'feeds-out' / f"schede-{n['id']}.json" for n in NEGOZI if n['id'] != neg and n['attivo']]
              if f.exists() for s in json.loads(f.read_text())}
    ordine_cat = {'sieri': 0, 'attivi': 0, 'creme': 1, 'detergenti': 2, 'shampoo': 3, 'capelli': 3, 'barba': 4, 'integratori': 5, 'maschere': 5, 'occhi': 5}
    lista = []
    for p in prodotti:
        s = schede.get(p['id'])
        # senza INCI, o con un elenco troncato (che non basta per dire «senza profumo»): questi dopo
        if not s or (s['inci'] and 'inci intero' not in s['mancano']):
            continue
        pr = (1 if s['inci'] else 0, 0 if s['segmento'] in ('Medicale premium', 'K-beauty') else 1, ordine_cat.get(p['category'], 6))
        lista.append((pr, {'id': p['id'], 'marca': p['brand'], 'nome': p['name'], 'titolo': s['titolo'], 'gtin': s.get('gtin'), 'mancano': s['mancano']}))
    lista.sort(key=lambda x: x[0])
    out = [x for _, x in lista[:quanti]]
    (R / 'feeds-out' / f'da-arricchire-{neg}.json').write_text(json.dumps(out, ensure_ascii=False, indent=0))
    return len(lista), len(out)


if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[2] == '--lista':
    print(da_arricchire(sys.argv[1]))
