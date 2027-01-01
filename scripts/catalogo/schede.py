#!/usr/bin/env python3
"""LE SCHEDE DEL CATALOGO DI SKINMATCH, da un negozio (oggi Liki24; poi gli altri con la stessa strada).

  python3 scripts/catalogo/schede.py liki24 [--file feed.csv] [--arricchisci]

1. legge il negozio (fonti.py) e tiene solo i prodotti delle marche decise da Federico e Sofia
   (decisioni_marche.json): «sì» tutti, «selezione» solo le linee indicate, «solo alternativa
   economica e con attivi» solo i prodotti con attivi riconosciuti, segnati come alternativa;
2. toglie quello che non serve al test (corpo, prima infanzia, trucco, tinte e decolorazioni) e lo
   scrive nel registro di quello che togliamo (esclusi-<negozio>.json), con il motivo;
3. traduce ogni prodotto nella scheda (traduci.py), con le fonti di ogni campo;
4. con --arricchisci cerca l'INCI che manca (Open Beauty Facts per codice a barre, e le informazioni
   approvate in admin) e ritraduce;
5. scrive schede-<negozio>.json e un rapporto con la completezza e la lista di lavoro per Zeno.
"""
import argparse, json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import fonti, traduci, inci as I

R = Path(__file__).resolve().parents[2]
OUT = R / 'feeds-out'

ESCLUSI = [
    ('trucco', r'fondotinta|foundation|\bmake-?up\b(?!\s*remover)|mascara|rossetto|matita|\bmatite\b|\beye ?liner\b|ombrett|correttore|cipria|blush|bronzer|primer|cushion|\bbb cream\b|\bcc cream\b|\bbb\b|skintint|tinted|fissatore|setting spray|fixing spray'),  # «Fissatore» TIRTIR, «BB Premium Beauty» Dr.Jart+ (20/12/2026)  # «Cream Makeup SPF 15 510N» (Beautycos, 16/10)
    ('tinta e decolorazione', r'\btint[ae]\b|colorazione|colorante|decolorant|nutricolor|nutri color|color touch|\bhenné|henna|ritocco radici'),
    ('corpo', r'\bcorpo\b|\bbody\b|mani\b|piedi|gambe|seno|smagliature|cellulite|intim|vaginal|bagnoschiuma|doccia|deodorant|crema mani|labbra|lip\b|stick labbra|doposole|after ?sun'),
    ('prima infanzia', r'bambin|neonat|baby|b[eéè]b[eéè]|pediatric|lattant|\bkids?\b|pannolin'),
    ('accessori e cofanetti', r'cofanett|cofre|coffret|confezione|set regalo|\bset\b|\bkit\b|pochette|trousse|spugn|pennell|dischetti|pad\b|applicator|campione|sample|omaggio|in regalo|bi-?pack|\b2\s?x\s?\d|\b2x\b(?!\s*effect)|\b\d+\s?\+\s?\d+\s?(?:compresse|capsule|cpr|cps|bustine)'),
    # ⚠️ «DUO» TOGLIE SOLO SE SONO DUE PRODOTTI (5/12/2026, segnalazione 59): da sola la parola toglieva Effaclar Duo+M
    # (49 offerte in 9 feed), Axis-Y My Type Duo Cream, Hero Mighty Patch Duo. Ora serve anche un «+» fra due prodotti
    # o una «&» (con gli spazi, e non subito dopo «duo»: «Effaclar Duo + SPF30» e un nome), due formati o «2 pezzi»;
    # «duo» in fondo al nome o in un'edizione limitata e la confezione; kit, set, cofanetto e 2x sono gia regole a parte.
    # Prova: prova_esclusi.py.
    ('accessori e cofanetti', r'\bduo\b.*(?<!duo)\s[+&]\s|(?<!duo)\s[+&]\s.*\bduo\b|\bduo\b.*\d+\s?(?:ml|g)\s?\+\s?\d|\bduo\s?pack\b'
                              r'|\bduo\b.*\b2\s?(?:pezzi|pz|confezioni|flaconi|tubi)\b|\bduo\s*$|\bduo\b.*limited edition'),
    # «senza profumo» non è un profumo (28/11/2026, segnalazione 50: la crema viso Sebamed all'urea 5% restava fuori)
    ('profumo', r'eau de|(?<!senza )profumo\b|(?<!senza )fragranza\b|acqua profumata'),
    ('altro', r'autoabbronzant|depilat|rasoio|smalto|dentifric|collutor|tisana|lenti a contatto|collirio|styling|fissante|\blacca\b|cera per capelli|vetri|pavimenti|superfici|stoviglie|bucato|lavatrice'),
]


def k(t):
    return re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', t or '').encode('ascii', 'ignore').decode().lower()).strip()


def _base(nome):
    """Il nome senza formato e confezione, per riconoscere lo stesso prodotto."""
    n = k(nome)
    n = re.sub(r'\b(ricarica|refill|maxi|mini|travel|formato|confezione|promo|offerta|duo|trio|set|x ?\d+)\b', ' ', n)
    return re.sub(r'\s+', ' ', re.sub(r'\b\d+\b', ' ', n)).strip()


def decisioni():
    d = json.loads((Path(__file__).parent / 'decisioni_marche.json').read_text())
    return {k(x['marca']): x for x in d['marche']}


# ⚠️ LA STESSA MARCA SCRITTA IN MODI DIVERSI (20/12/2026, scelte 31-39 del PO): i negozi scrivono «KSECRET», «Realbarrier»,
# «Tir Tir», «VT» o «Purito SEOUL» (dal 2024 il nome di Purito). Il nome torna quello delle decisioni: prima gli «alias»
# scritti nella marca in decisioni_marche.json, poi lo stesso nome senza spazi.
_ALIAS = {}


def marca_canonica(marca, dec):
    c = k(marca)
    if c in dec:
        return marca
    if not _ALIAS:
        for x in dec.values():
            for a in x.get('alias') or []:
                _ALIAS[k(a)] = x['marca']
            _ALIAS.setdefault(k(x['marca']).replace(' ', ''), x['marca'])
    return _ALIAS.get(c) or _ALIAS.get(c.replace(' ', '')) or marca


DEC_NEGOZI = json.loads((Path(__file__).parent / 'decisioni_negozi.json').read_text())
# ⚠️ I PRODOTTI CHE RIEMPIONO UN VUOTO MISURATO (26/12/2026, scelta 150 del PO): entrano_sempre.json. «entrano»: con quale
# vuoto e con quale prova, e in al_sito.py passano oltre i posti per marca. «schede»: il titolo, l'INCI e il vegano letti
# dalla fonte scritta accanto quando il feed non li dice; qui diventano la scheda, così il giro del mattino non li perde.
ENTRANO = json.loads((Path(__file__).parent / 'entrano_sempre.json').read_text())
PELLE_INT = r'capelli|unghie|pelle|cute|collagen|ialuronic|biotin|cheratin|cistin|astaxant|carotene|polypodium|fernblock|abbronzatura|sole|solare|hair|skin|nails|beauty|bellezza'
NON_PELLE_INT = r'multivitamin|energia|immunitar|neuro|memoria|sonno|stanchezza|articolaz|digest|intestin|cardio|colesterol'


def dose_fuori(r):
    """⚠️ I DUE LIMITI DEL GIRO INTEGRATIVO (23/10/2026), anche per un prodotto scelto a mano: in Italia la melatonina
    negli integratori arriva a 1 mg, e la vitamina D oltre 50 µg (2000 UI) al giorno la decide il medico."""
    tit = r['titolo'].lower()
    testo = (tit + ' ' + (r['descrizione'] or '')[:2000].lower()).replace(',', '.')
    if 'melaton' in tit:
        # la dose nel titolo vale più della descrizione, dove ci sono anche le dosi «per 100 g» e quelle per il jet lag
        mg = [float(x) for x in re.findall(r'(\d+(?:\.\d+)?)\s*mg\b', tit.replace(',', '.'))] \
            or [float(x) for x in re.findall(r'melatonin\w*.{0,30}?(\d+(?:\.\d+)?)\s*mg\b', testo)]
        if not mg:
            return 'melatonina senza la dose dichiarata'
        if max(mg) > 1:
            return 'melatonina oltre 1 mg'
    ui = [float(x.replace('.', '')) for x in re.findall(r'(\d[\d.]*)\s*(?:ui|iu|u\.i\.)\b', tit)]
    ug = [float(x) for x in re.findall(r'(\d+(?:[.,]\d+)?)\s*(?:mcg|µg|ug)\b', tit)] if re.search(r'\bd3?\b|vitamin[ae]? d', tit) else []
    if (ui and max(ui) > 2000) or (ug and max(ug) > 50):
        return 'vitamina D oltre 2000 UI'
    return None


_NEL_SITO = None


def marche_nel_sito():
    """Le marche che hanno almeno un prodotto nel sito di oggi (src/data/prodotti.json), per Top Farmacia."""
    global _NEL_SITO
    if _NEL_SITO is None:
        f = R / 'src' / 'data' / 'prodotti.json'
        _NEL_SITO = {k(p['brand']) for p in json.loads(f.read_text())['prodotti']} if f.exists() else set()
        # i nomi come li scrive la marca nel sito (Avène, La Roche-Posay) e come arrivano dai feed (Avene, La Roche Posay)
        _NEL_SITO |= {x.replace(' ', '') for x in _NEL_SITO}
    return _NEL_SITO


def scegli(r, dec, negozio=None):
    """(tenere?, motivo, ruolo)"""
    # scelto a mano in decisioni_negozi.json: vale anche fuori dalle linee della marca (Arkorelax Melatonyl, 23/10)
    scelto = DEC_NEGOZI.get(negozio or '', {}).get('prodotti', {}).get(f"{r.get('prefisso', 'lk')}-{r['id']}") == 'si'
    x = dec.get(k(r['marca']))
    if not x:
        return False, 'marca non scelta', None
    if x['decisione'] == 'no':
        return False, 'marca esclusa', None
    # Astonfarma entra solo prodotto per prodotto (23/10/2026): con le marche col loro nome entravano anche Fertiduo e
    # Yabro di IBSA o i Solgar per le articolazioni
    if negozio == 'astonfarma' and not scelto:
        return False, 'Astonfarma: solo i prodotti scelti uno per uno', None
    # ⚠️ I NEGOZI NUOVI DEL 4/12/2026 (Federico, scelte sull'analisi dei feed): Ideabellezza solo per le marche di lusso
    # decise («trovare un sostituto più economico o allargare l'offerta del brand»); Top Farmacia «solo i brand che ci
    # sono già o i famosi K-beauty e J-beauty»: le marche con prodotti nel sito di oggi, o del segmento K-beauty o J-beauty.
    if negozio == 'ideabellezza' and x['segmento'] != 'Premium e lusso' and not scelto:
        return False, 'Ideabellezza: solo le marche di lusso decise', None
    if negozio == 'topfarmacia' and x['segmento'] not in ('K-beauty', 'J-beauty') and k(r['marca']) not in marche_nel_sito() and k(r['marca']).replace(' ', '') not in marche_nel_sito() and k(x['marca']) not in marche_nel_sito() and not scelto:
        return False, 'Top Farmacia: solo le marche già nel sito o K-beauty e J-beauty', None
    t = r['titolo'].lower()
    for motivo, rx in ESCLUSI:
        if re.search(rx, t):
            return False, motivo, None
    pas = traduci.passaggio(r['titolo'])
    if not pas:
        return False, 'non è un passaggio della routine', None
    # ⚠️ GLI INTEGRATORI CHE NON CONSIGLIAMO MAI (23/10/2026): 5-HTP, iperico e ashwagandha interagiscono con
    # antidepressivi e altri farmaci e non hanno indicazioni autorizzate; i dimagranti non sono per Skinmatch
    if pas == 'integratore' and re.search(r'5[- ]?htp|idrossitriptofano|griffonia|iperico|ashwagandha|withania|yohimb|dimagr|brucia ?grassi|drenant', k(r['titolo'] + ' ' + (r['descrizione'] or '')[:300])):
        return False, 'integratore che non consigliamo (interazioni, nessuna indicazione autorizzata, dimagrante)', None
    if pas == 'integratore':
        # per la pelle: le parole della pelle, e non un multivitaminico o un prodotto per altro anche se la descrizione la cita
        pelle = re.search(PELLE_INT, (r['titolo'] + ' ' + (r['descrizione'] or '')[:400]).lower()) and not re.search(NON_PELLE_INT, r['titolo'].lower())
        # lo zinco nel NOME è per la pelle (indicazione UE «mantenimento di una pelle normale», decisione 17 del 25/10);
        # nella descrizione no: c'è in mezzo integratore per la menopausa o per i capelli
        pelle = pelle or bool(re.search(r'\bzinc', r['titolo'].lower()))
        # ⚠️ IL GIRO INTEGRATIVO (sonno, stanchezza, difese, vitamina D, omega-3, stress, B12) PRENDE SOLO I PRODOTTI SCELTI
        # UNO PER UNO, con la dose verificata sulla descrizione: le confezioni estere di Liki24 restano fuori (23/10/2026)
        if not pelle:
            if not (scelto and any(re.search(rx, traduci._c(r['titolo'])) for rx in traduci.BENESSERE.values())):
                return False, 'integratore non per pelle, capelli o unghie', None
        # ⚠️ I LIMITI DI DOSE VALGONO PER OGNI INTEGRATORE (13/12/2026): le gocce di vitamina D e di melatonina ora sono
        # integratori anche senza la parola nel titolo, e una vitamina D da 4000 UI «per la pelle» non deve entrare
        if dose_fuori(r):
            return False, dose_fuori(r), None
    nota = (x.get('nota') or '').lower()
    ruolo = 'alternativa' if 'alternativa' in nota else ('premium' if x['segmento'] in ('Medicale premium', 'Premium e lusso') else None)
    # ⚠️ I PRODOTTI TOLTI UNO PER UNO (25/10/2026, decisione 22 di Federico): «escludi» nella decisione della marca,
    # [testo che sta nel nome, perché]. L'olio struccante Clinique ultimo su 20 nel test Öko-Test, gli elisir di oli
    # essenziali Darphin, il Treatment Moroccanoil che è styling.
    for testo, perche in x.get('escludi') or []:
        if k(testo) in k(r['titolo']):
            return False, perche, None
    if x['decisione'] == 'selezione' and x['linee'] and 'solo alternativa' not in nota and not scelto:
        if not any(k(l) in k(r['titolo']) for l in x['linee']):
            return False, 'fuori dalle linee scelte', None
    # il filtro solare non è fra gli attivi riconosciuti, e la nota «con attivi» fermava ogni solare di Avène, La Roche-Posay,
    # Bioderma e CeraVe: un prodotto scelto uno per uno passa (26/12/2026, scelta 150)
    # ⚠️ IL FILTRO SOLARE È L'ATTIVO DI UN SOLARE (26/12/2026, scelta 167 del PO). Un solare con la protezione scritta nel
    # titolo passa e diventa una scheda: così le offerte dei negozi si uniscono anche ai solari che sono già sul sito. Per
    # entrare nel catalogo serve ancora il «si» in decisioni_negozi.json: lo guarda al_sito.py (da_scegliere, qui sotto).
    if 'con attivi' in nota and not scelto and not solare_senza_attivi(r, pas) and not [a for a in I.attivi(r['titolo'] + ' ' + (r['descrizione'] or '')[:800]) if a['nome'] != 'acqua termale']:
        return False, 'senza attivi (la marca entra solo come alternativa con attivi)', None
    return True, None, ruolo


def solare_senza_attivi(r, pas):
    """Un solare (la protezione è nel titolo) che non ha altri attivi riconosciuti."""
    return pas == 'spf' and bool(re.search(r'\b(?:spf|fp|ip)\s?\+?\s?\d{2}', k(r['titolo']))) \
        and not [a for a in I.attivi(r['titolo'] + ' ' + (r['descrizione'] or '')[:800]) if a['nome'] != 'acqua termale']


def a_mano(s):
    """Quello che entrano_sempre.json dice della scheda (bisogni, vegano, misura, forma): lo dice la fonte scritta lì, il feed no."""
    m = ENTRANO['schede'].get(s['id']) or {}
    for c in ('vegano', 'integrazione', 'bisogni', 'forma', 'sottotitolo', 'gemello', 'gtin'):
        if c in m:
            s[c] = m[c]
    if m.get('lavoro'):
        s['lavoro_mano'] = m['lavoro']
    if 'reattiva' in m and s.get('pelle'):  # 0: mai a chi si arrossa (l'alcol, sette acidi), anche se la regola non lo vede
        s['pelle']['reattiva'] = m['reattiva']
    if m.get('misura') and not s.get('misura'):  # il titolo del negozio non la dice, la descrizione sì
        s['misura'] = m['misura']
        s['al_10'] = round(s['prezzo'] / m['misura']['valore'] * 10, 2)


def correggi(s, corr):
    """Le correzioni approvate in admin (arricchimenti) che non sono INCI o attivi: zona, sottotitolo, gemello."""
    if corr.get('zona'):
        s['zona'] = corr['zona']['valore']
        if s['zona'] in ('corpo', 'unghie'):
            s['bisogni'] = [b for b in s['bisogni'] if b in ('idratazione', 'barriera')]
    if corr.get('sottotitolo'):
        s['sottotitolo'] = corr['sottotitolo']['valore']
    if corr.get('gemello'):
        s['gemello'] = corr['gemello']['valore']  # lo stesso prodotto con un altro codice: una pagina sola (al_sito.py)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('negozio', choices=['liki24', 'farmaself', 'beautycos', 'astonfarma', 'stylevana', 'clubfarma', 'nahrin', 'cocunat', 'kiehls', 'yesstyle', 'cinquantaml',
                                        'saninforma', 'topfarmacia', 'ideabellezza', 'sabina', 'crlab', 'laevia', 'fragrance', 'amazon'])
    ap.add_argument('--file')
    ap.add_argument('--arricchisci', action='store_true')
    a = ap.parse_args()
    dec = decisioni()
    approvati = fonti.arricchimenti_approvati() if a.arricchisci else {}
    schede, esclusi, grezzi = [], [], {}
    for r in getattr(fonti, a.negozio)(a.file):
        r['marca'] = marca_canonica(r['marca'], dec)
        mio = ENTRANO['schede'].get(f"{r.get('prefisso', 'lk')}-{r['id']}") or {}
        r['titolo'] = mio.get('titolo') or r['titolo']
        r['marca'] = mio.get('marca') or r['marca']  # il negozio ha scritto un'altra marca (Exomega come SkinCeuticals)
        tieni, motivo, ruolo = scegli(r, dec, a.negozio)
        if not tieni:
            if motivo != 'marca non scelta':
                esclusi.append({'marca': r['marca'], 'titolo': r['titolo'], 'motivo': motivo})
            continue
        seg = dec[k(r['marca'])]['segmento']
        grezzi[f"{r.get('prefisso', 'lk')}-{r['id']}"] = r
        # gli attivi dichiarati dal produttore, approvati in admin (Zeno, 16/10)
        dich = (approvati.get(f"{r.get('prefisso', 'lk')}-{r['id']}", {}).get('attivi') or {}).get('valore') if a.arricchisci else None
        s = traduci.scheda(r, segmento=seg, dichiarati=dich)
        if mio.get('inci'):
            s = traduci.scheda(r, {'inci': mio['inci'], 'fonte': mio['fonte']}, segmento=seg, dichiarati=dich)
        # l'INCI approvato vale anche quando quello del negozio è troncato (serve intero per dire «senza profumo»)
        if a.arricchisci and ('inci' in s['mancano'] or 'inci intero' in s['mancano']):
            extra = None
            ap_ = approvati.get(s['id'], {}).get('inci')
            if ap_:
                extra = {'inci': ap_['valore'], 'fonte': ap_['fonte'] or 'admin'}
            elif 'inci' in s['mancano']:
                extra = fonti.open_beauty_facts(r.get('gtin'))
            if extra:
                s = traduci.scheda(r, extra, segmento=seg, dichiarati=dich)
        s['ruolo'] = ruolo
        s['segmento'] = dec[k(r['marca'])]['segmento']
        # un solare di una marca «solo con attivi»: la scheda c'è, ma sul sito va solo scelto uno per uno (scelta 167)
        if 'con attivi' in (dec[k(r['marca'])].get('nota') or '').lower() and solare_senza_attivi(r, traduci.passaggio(r['titolo'])):
            s['da_scegliere'] = True
        # ⚠️ I BISOGNI CHE UNA MARCA NON PUÒ PROMETTERE (25/10/2026, decisione 22): Nioxin non ha prove pubblicate sulla
        # caduta, quindi i suoi shampoo non rispondono mai a «perdo capelli»
        via = set(dec[k(r['marca'])].get('senza_bisogni') or [])
        if via:
            s['bisogni'] = [b for b in s['bisogni'] if b not in via]
            if s.get('capelli'):
                s['capelli']['bisogni'] = [b for b in s['capelli']['bisogni'] if b not in via] or ['mantenimento']
        # ⚠️ LE CORREZIONI APPROVATE DI ZONA, SOTTOTITOLO E GEMELLO (28/11/2026, segnalazione 49, sì del PO): nove
        # prodotti all'urea per corpo e unghie entravano come viso perché il titolo del negozio non dice «corpo»
        # (Ureadin Ultra 20 «antirughe», cioè anti-rugosità, per talloni e gomiti). La zona viene dalla scheda del
        # produttore (arricchimenti approvati): con «corpo» o «unghie» esce dalla routine del viso (ZONE in motore.ts),
        # la pagina resta, e i bisogni del viso (segni del tempo, imperfezioni, pori) cadono.
        a_mano(s)
        correggi(s, approvati.get(s['id'], {}) if a.arricchisci else {})
        s['completezza'] = traduci.completezza(s)
        schede.append(s)
    # lo stesso prodotto in un altro formato: se una confezione ha l'INCI, vale anche per le altre
    con = {}
    for s in schede:
        if s['inci']:
            con.setdefault((k(s['marca']), _base(s['nome'])), s)
    for i, s in enumerate(schede):
        if not s['inci']:
            gemello = con.get((k(s['marca']), _base(s['nome'])))
            if gemello:
                r = grezzi[s['id']]
                n = traduci.scheda(r, {'inci': ', '.join(gemello['inci']), 'fonte': f"stesso prodotto, altro formato ({gemello['id']})"}, segmento=s['segmento'])
                n['ruolo'], n['segmento'] = s['ruolo'], s['segmento']
                if s.get('da_scegliere'):
                    n['da_scegliere'] = True
                a_mano(n)
                correggi(n, approvati.get(n['id'], {}) if a.arricchisci else {})  # le correzioni restano (CeraVe SA, 28/11)
                n['completezza'] = traduci.completezza(n)
                schede[i] = n
    # ⚠️ LA STESSA CONFEZIONE, PIÙ OFFERTE (1/11/2026, resoconto di ogni risultato: 612 EAN di Liki24 con più schede a
    # prezzi diversi; il Cicaplast Lavant 200 ml a 78 € e a 14,40 €, e il prezzo alto lo faceva passare per premium).
    # Per ogni EAN, a parità di misura, vale l'offerta più economica: le altre schede tengono il loro id (sono pagine
    # del sito) ma prendono prezzo e link di quella, prima che si calcoli la fascia.
    per_ean = defaultdict(list)
    for s in schede:
        g = (s.get('gtin') or '').lstrip('0')
        if g and s.get('prezzo'):
            per_ean[g].append(s)
    allineate = 0
    for xs in per_ean.values():
        m = min(xs, key=lambda x: x['prezzo'])
        for s in xs:
            if s is m or s['prezzo'] <= m['prezzo'] or (s.get('misura') and m.get('misura') and s['misura'] != m['misura']):
                continue
            if s.get('al_10'):
                s['al_10'] = round(s['al_10'] * m['prezzo'] / s['prezzo'], 2)
            for c in ('prezzo', 'prezzo_pieno', 'link', 'url_negozio'):
                s[c] = m.get(c)
            allineate += 1
    print('stessa confezione con il prezzo della più economica:', allineate, file=sys.stderr)
    # la fascia: dal prezzo ogni 10 ml, per passaggio (un terzo più economico «base», il 20% più caro «premium»)
    per = defaultdict(list)
    for s in schede:
        if s['al_10']:
            per[s['passaggio']].append(s['al_10'])
    for s in schede:
        v = sorted(per[s['passaggio']])
        if s['ruolo'] == 'premium':
            s['fascia'] = 'premium'
        elif s['al_10'] and v:
            pos = v.index(s['al_10']) / max(1, len(v) - 1)
            s['fascia'] = 'base' if pos < 0.34 else 'premium' if pos > 0.8 else 'top'
        else:
            s['fascia'] = 'top'
    OUT.mkdir(exist_ok=True)
    (OUT / f'schede-{a.negozio}.json').write_text(json.dumps(schede, ensure_ascii=False))
    (OUT / f'esclusi-{a.negozio}.json').write_text(json.dumps(esclusi, ensure_ascii=False, indent=0))
    # il rapporto
    n = len(schede)
    manca = Counter(m for s in schede for m in s['mancano'])
    rapporto = {
        'negozio': a.negozio, 'schede': n, 'esclusi': len(esclusi),
        'esclusi_per_motivo': dict(Counter(e['motivo'] for e in esclusi).most_common()),
        'per_passaggio': dict(Counter(s['passaggio'] for s in schede).most_common()),
        'con_inci': sum(1 for s in schede if s['inci']), 'inci_da': dict(Counter(s['fonti'].get('inci', '-') if s['inci'] else 'manca' for s in schede).most_common(6)),
        'mancano': dict(manca.most_common()), 'completezza_media': round(sum(s['completezza'] for s in schede) / max(1, n)),
        'gravidanza': dict(Counter(str(s['gravidanza']) for s in schede)), 'forza': dict(Counter(s['forza'] for s in schede)),
        'per_marca': {m: {'schede': c, 'con_inci': sum(1 for s in schede if s['marca'] == m and s['inci'])} for m, c in Counter(s['marca'] for s in schede).most_common()},
    }
    (OUT / f'schede-{a.negozio}-rapporto.json').write_text(json.dumps(rapporto, ensure_ascii=False, indent=1))
    print(json.dumps({x: rapporto[x] for x in ('schede', 'esclusi', 'esclusi_per_motivo', 'per_passaggio', 'con_inci', 'inci_da', 'mancano', 'completezza_media', 'gravidanza', 'forza')}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
