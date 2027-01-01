"""LE FONTI DEL CATALOGO: da ogni negozio a un formato unico, e i dati in più per arricchire.

Ogni fonte di prodotti restituisce record con gli stessi campi (negozio, id, titolo, marca,
descrizione, prezzo, prezzo_pieno, gtin, immagine, link, disponibile). Per aggiungere un negozio
si scrive una funzione qui, e il resto della pipeline non cambia.

⚠️ I feed: l'indirizzo di ogni feed sta in ~/.skinmatch-segreti.env come FEED_<NEGOZIO> (mai nel
repository, mai stampato). Finché manca, si può passare un file scaricato con --file.
⚠️ I link: devono portare il canale di Skinmatch su Adtraction (2119692688). Se un feed arriva con un
altro canale, il parametro `as` si riscrive qui.
"""
import csv, gzip, html, io, json, os, re, time, urllib.parse, urllib.request
from pathlib import Path

csv.field_size_limit(10 ** 8)
CANALE_ADTRACTION = '2119692688'
# il prefisso degli id dei prodotti per negozio (lk-188565, cf-…): gli id non si toccano più, sono le pagine
PREFISSO = {'Liki24': 'lk', 'Farmaself': 'fs', 'Beautycos': 'bc', 'Stylevana': 'sv', 'Clubfarma': 'cf', 'Amazon': 'az'}
CACHE = Path(__file__).resolve().parents[2] / 'feeds-out' / 'cache'
UA = 'Mozilla/5.0 (SkinmatchBot; +https://skinmatch.it)'


def segreto(nome):
    f = Path.home() / '.skinmatch-segreti.env'
    for r in (f.read_text().splitlines() if f.exists() else []):
        if r.startswith(nome + '='):
            return r.split('=', 1)[1].strip().strip('"\'')
    return None


def _testo(f_o_url):
    if f_o_url.startswith('http'):
        b = urllib.request.urlopen(urllib.request.Request(f_o_url, headers={'User-Agent': UA}), timeout=600).read()
    else:
        b = Path(f_o_url).read_bytes()
    if b[:2] == b'\x1f\x8b':
        b = gzip.decompress(b)
    return b.decode('utf-8', 'replace')


def pulito(t):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t or ''))).strip()


def _prezzo(p):
    m = re.match(r'([\d.]+)', p or '')
    return float(m.group(1)) if m else None


# I REFUSI DEI FEED (16/10/2026): «Olpalex», «Bond Mainenance» arrivavano così da Liki24 e finivano nel titolo
# del sito. Si correggono qui, per tutti i negozi; un refuso nuovo si aggiunge alla lista.
REFUSI = [(r'\bOlpalex\b', 'Olaplex'), (r'\bMainenance\b', 'Maintenance')]


def corretto(t):
    for rx, giusto in REFUSI:
        t = re.sub(rx, giusto, t or '', flags=re.I)
    return t


def canale_skinmatch(link):
    """Il link tracciato Adtraction con il canale di Skinmatch."""
    if not link:
        return link
    return re.sub(r'([?&]as=)\d+', r'\g<1>' + CANALE_ADTRACTION, link)


def liki24(file=None):
    """Il catalogo di Liki24 (Adtraction, formato Google Shopping a tabulazioni)."""
    sorgente = file or segreto('FEED_LIKI24')
    if not sorgente:
        raise SystemExit('Manca il feed di Liki24: FEED_LIKI24 in ~/.skinmatch-segreti.env, oppure --file')
    for x in csv.DictReader(io.StringIO(_testo(sorgente)), delimiter='\t'):
        if (x.get('availability') or '') not in ('in_stock', 'in stock'):
            continue
        titolo = pulito(x.get('title'))
        marca = (x.get('brand') or '').strip() or (titolo.rsplit(',', 1)[-1].strip() if ',' in titolo else '')
        yield {
            'negozio': 'Liki24', 'id': x['id'], 'titolo': corretto(titolo), 'marca': marca, 'descrizione': pulito(x.get('description')),
            'prezzo': _prezzo(x.get('sale_price')) or _prezzo(x.get('price')),
            'prezzo_pieno': _prezzo(x.get('price')) if x.get('sale_price') else None,
            'gtin': (x.get('gtin') or '').strip() or None, 'immagine': x.get('image_link'), 'link': canale_skinmatch(x.get('link')),
            'misura_feed': x.get('unit_pricing_measure') or None, 'prefisso': 'lk',
        }


# ── Farmaself (Adtraction, XML): completa Liki24 con i prodotti che lì non ci sono (Federico, 16/10) ──
# Nel feed la «marca» è l'azienda («LA ROCHE POSAY-PHAS (L'Oreal)», «IST.GANASSINI SpA»): la marca vera
# si ricava dal nome, poi dalle linee, poi dall'azienda. Niente EAN. I nomi in sigla da gestionale
# («SEBIACLEAR EAU MIC 400ML») restano fuori: non possono fare da titolo sul sito.
LINEE_MARCA = [
    (r'effaclar|toleriane|lipikar|cicaplast|anthelios|hyalu b5|rosaliac|kerium|mela b3|retinol b3', 'La Roche-Posay'),
    (r'mineral 89|liftactiv|normaderm|dercos|capital soleil|neovadiol', 'Vichy'),
    (r'sensibio|sebium|atoderm|hydrabio|cicabio|pigmentbio|photoderm|\bnode\b', 'Bioderma'),
    (r'sebiaclear|topialyse|sensifine|xerial|densitium|hydraliane', 'SVR'),
    (r'xemose|bariederm|hyseac|roseliane|depiderm|age lift', 'Uriage'),
    (r'kelual|anaphase|squanorm|keracnyl|melascreen|sensinol|elution|neoptide', 'Ducray'),
    (r'dermalibour|exomega|epitheliale|cytelium|\bbiology\b', 'A-Derma'),
    (r'cleanance|tolerance|cicalfate|xeracalm|hydrance|antirougeurs|hyaluron activ', 'Avene'),
    (r'xerolact|acnestil|progression|d-clar|rilastil', 'Rilastil'),
    (r'\bdefence\b|triderm|proxera|bionike', 'BioNike'),
    (r'vinoperfect|vinopure|resveratrol|vinergetic', 'Caudalie'),
    (r'heliocare', 'Heliocare'), (r'endocare|biretix|neoretin', 'Cantabria Labs'),
    (r'crescina', 'Crescina'), (r'bioscalin', 'Bioscalin'), (r'eucerin', 'Eucerin'), (r'cetaphil', 'Cetaphil'),
]
AZIENDA_MARCA = [
    (r'la roche posay', 'La Roche-Posay'), (r'^vichy', 'Vichy'), (r'skinceuticals', 'SkinCeuticals'), (r'^cerave', 'CeraVe'),
    (r'^avene', 'Avene'), (r'^ducray', 'Ducray'), (r'^aderma', 'A-Derma'), (r'^klorane', 'Klorane'), (r'^bioderma', 'Bioderma'),
    (r'^korff', 'Korff'),  # Farmaself, scelta del PO del 15/10
    (r'laboratoires svr', 'SVR'), (r'^uriage', 'Uriage'), (r'bionike', 'BioNike'), (r'^caudalie', 'Caudalie'), (r'^isdin', 'Isdin'),
    (r'^neostrata', 'Neostrata'), (r'^lierac', 'Lierac'), (r'^filorga', 'Filorga'), (r'^sesderma', 'Sesderma'), (r'^martiderm', 'MartiDerm'),
]


def _marca_farmaself(nome, azienda, marche):
    n = ' ' + re.sub(r'[^a-z0-9]+', ' ', nome.lower()) + ' '
    for m in marche:  # il nome comincia o contiene la marca («Skinceuticals C E Ferulic…», «La Roche Posay Lipikar…»)
        mk = ' ' + re.sub(r'[^a-z0-9]+', ' ', m.lower()).strip() + ' '
        if len(mk) > 4 and mk in n:
            return m
    for rx, m in LINEE_MARCA:
        if re.search(rx, nome, re.I):
            return m
    for rx, m in AZIENDA_MARCA:
        if re.search(rx, azienda, re.I):
            return m
    return azienda


def farmaself(file=None):
    """Il catalogo di Farmaself (Adtraction, XML)."""
    import xml.etree.ElementTree as ET
    sorgente = file or segreto('FEED_FARMASELF')
    if not sorgente:
        raise SystemExit('Manca il feed di Farmaself: FEED_FARMASELF in ~/.skinmatch-segreti.env, oppure --file')
    root = ET.fromstring(_testo(sorgente))
    dec = json.loads((Path(__file__).parent / 'decisioni_marche.json').read_text())['marche']
    marche = sorted({x['marca'] for x in dec} | {'La Roche Posay', 'Avène'}, key=len, reverse=True)
    alias = {'La Roche Posay': 'La Roche-Posay', 'Avène': 'Avene'}
    controllati = prezzi_controllati('farmaself', FARMASELF_VALIDI)
    for p in root.findall('product'):
        nome = pulito(p.findtext('Name'))
        if (p.findtext('Instock') or '').lower() not in ('yes', 'true', '1', 'in stock'):
            continue
        c = controllati.get(p.findtext('ProductUrl'))
        if c and not c['disponibile']:
            continue
        if '*' in nome or not re.search(r'[a-zà-ù]', nome):  # sigle da gestionale e farmaci
            continue
        prezzo, pieno = _prezzo(p.findtext('Price')), _prezzo(p.findtext('OriginalPrice'))
        if c and c['prezzo']:
            prezzo = c['prezzo']
        marca = _marca_farmaself(nome, p.findtext('Brand') or '', marche)
        yield {
            'negozio': 'Farmaself', 'id': p.findtext('SKU'), 'titolo': corretto(nome), 'marca': alias.get(marca, marca),
            'descrizione': pulito(p.findtext('Description')), 'prezzo': prezzo, 'prezzo_pieno': pieno if pieno and prezzo and pieno > prezzo else None,
            'gtin': (p.findtext('Ean') or '').strip() or None, 'immagine': p.findtext('ImageUrl'), 'link': canale_skinmatch(p.findtext('TrackingUrl')),
            'misura_feed': None, 'prefisso': 'fs', 'categoria_negozio': (p.findtext('Category') or '').strip(),
            'url_negozio': p.findtext('ProductUrl'),  # la pagina del negozio, per la revisione del PO (mai il link tracciato)
        }


# Beautycos (16/10/2026): catalogo danese, titoli in inglese con il genere tra parentesi («(U) 50 ml»), descrizioni
# in italiano. Profumi, trucco, tinture, styling, elettrici e lifestyle non servono al test: si saltano dalla categoria.
_BC_FUORI = re.compile(r'^(?:Perfume|Makeup|Lifestyle|Hair Care - (?:Hair Dye|Hair Styling|Electrical|Accessories)|Personal Care - Hair Removal|Health & Beauty - Personal Care - Cosmetics - Perfume)')


def beautycos(file=None):
    """Il catalogo di Beautycos (Adtraction, XML). La marca è quella del feed, scritta come nelle nostre decisioni."""
    import xml.etree.ElementTree as ET
    sorgente = file or segreto('FEED_BEAUTYCOS')
    if not sorgente:
        raise SystemExit('Manca il feed di Beautycos: FEED_BEAUTYCOS in ~/.skinmatch-segreti.env, oppure --file')
    root = ET.fromstring(_testo(sorgente))
    chiave = lambda t: re.sub(r'[^a-z0-9]+', ' ', t.lower().replace('é', 'e').replace('è', 'e')).strip()
    nostre = {chiave(x['marca']): x['marca'] for x in json.loads((Path(__file__).parent / 'decisioni_marche.json').read_text())['marche']}
    for p in root.findall('product'):
        if (p.findtext('Instock') or '').lower() not in ('yes', 'true', '1', 'in stock') or _BC_FUORI.match(p.findtext('Category') or ''):
            continue
        # il genere tra parentesi e i pezzi in danese («4 stk.»: la confezione si legge già da «4x6ml»)
        nome = re.sub(r'\s*\((?:U|W|M|Unisex|Women|Men)\)|\s*\b\d+\s*stk\.?', '', pulito(p.findtext('Name'))).strip()
        prezzo, pieno = _prezzo(p.findtext('Price')), _prezzo(p.findtext('OriginalPrice'))
        marca = pulito(p.findtext('Brand'))
        yield {
            'negozio': 'Beautycos', 'id': p.findtext('SKU'), 'titolo': corretto(nome), 'marca': nostre.get(chiave(marca), marca),
            'descrizione': pulito(p.findtext('Description')), 'prezzo': prezzo, 'prezzo_pieno': pieno if pieno and prezzo and pieno > prezzo else None,
            'gtin': (p.findtext('Ean') or '').strip() or None, 'immagine': p.findtext('ImageUrl'), 'link': canale_skinmatch(p.findtext('TrackingUrl')),
            'misura_feed': None, 'prefisso': 'bc', 'categoria_negozio': (p.findtext('Category') or '').strip(),
            'url_negozio': p.findtext('ProductUrl'),  # la pagina del negozio, per la revisione del PO (mai il link tracciato)
        }


# NAHRIN E COCUNAT (14/11/2026, Federico: «analizziamo i nuovi affiliati partendo da skinmatch. Prendiamo tutto quello
# che ci può interessare»). Due negozi monomarca su Adtraction, approvati per il canale di Skinmatch: Nahrin (Swisscare,
# erboristeria svizzera, 11%) e Cocunat (clean beauty spagnola, 10%). Come le altre marche aperte dopo il 15/10 entrano
# solo i prodotti scelti uno per uno (decisioni_negozi.json): le scelte le ha fatte Claude su mandato del PO.
_NH_PELLE = {'UPPERSKIN': 'Upperskin', 'URBAN AGE': 'Urban Age', 'URBAN HYDRA': 'Urban Hydra', 'RINOVA DERM': 'Rinova Derm',
             'TRATTAMENTI': None, 'SOLARI E BENESSERE ESTIVO': None, 'BENESSERE PELLE UNGHIE CAPELLI': None, 'CAPELLI': None}
_SIGLE = {'AHA', 'BHA', 'PHA', 'SPF', 'UV', 'UVA', 'UVB', 'C'}


# i nomi dei prodotti scelti, scritti perché dicano cosa sono («The Glow», «Savior» non lo dicono): il test e il
# catalogo riconoscono il passaggio dal nome (traduci.PASSAGGI)
_TITOLI_NUOVI = {
 "nh-580": "Crema detergente viso",
 "nh-899": "Struccante 3 in 1",
 "nh-581": "Upperskin tonico viso",
 "nh-592": "Upperskin siero viso",
 "nh-591": "Upperskin siero illuminante",
 "nh-584": "Upperskin crema viso",
 "nh-583": "Upperskin maschera viso in stick",
 "nh-589": "Maschera viso anti-age",
 "nh-586": "Peeling viso",
 "nh-700": "Rinova Derm crema viso",
 "nh-701": "Rinova Derm contorno occhi",
 "nh-703": "Rinova Derm Hilift siero viso",
 "nh-721": "Urban Age Helix crema viso",
 "nh-596": "Urban Age Baume crema viso",
 "nh-588": "Urban Age siero viso booster rigenerante",
 "nh-656": "Urban Age siero SPF 50+",
 "nh-590": "Urban Hydra siero all'acido ialuronico",
 "nh-582": "Urban Hydra 24h crema viso",
 "nh-657": "Crema solare SPF 30",
 "nh-655": "Crema solare SPF 50+",
 "nh-531": "Shampoo Soft",
 "nh-533": "Shampoo Balance",
 "nh-534": "Balsamo per capelli",
 "nh-538": "Hair Activator lozione per capelli",
 "nh-539": "Micro-Kap fiale per capelli",
 "nh-186": "Hair & Nails integratore",
 "nh-187": "Nahroderm integratore",
 "nh-170": "Integratore Collagen Complex",
 "cn-41955065397413": "Schiuma detergente Detox",
 "cn-41955158589605": "Pamper Gel detergente viso",
 "cn-41955149185189": "Latte detergente totale",
 "cn-52847487779162": "Acqua micellare 3 in 1",
 "cn-41955159605413": "Crema idratante anti-età",
 "cn-41955190964389": "Crema idratante per pelli miste e grasse",
 "cn-41955070509221": "The Absolute crema anti-età",
 "cn-41955113762981": "The Cure olio viso con bakuchiol",
 "cn-42146594324645": "The Real C Clinical siero alla vitamina C, 30 perle",
 "cn-42112827424933": "The Real C Clinical siero alla vitamina C, 60 perle",
 "cn-47904968409434": "Clinical Retinal 0.1 siero notte",
 "cn-48332437094746": "Esfoliante notte Clinical AHA Complex 10%",
 "cn-52088939217242": "Clinical Exosomes siero",
 "cn-49980836381018": "Clinical Molecular Therapy crema rassodante viso",
 "cn-41955100524709": "Contorno occhi alla caffeina",
 "cn-47301188845914": "The Architect contorno occhi",
 "cn-48269393330522": "The Lift siero contorno occhi",
 "cn-41955059859621": "Wondermask maschera viso",
 "cn-41955092463781": "Shampoo Pure",
 "cn-41955103703205": "Shampoo Rich",
 "cn-41955066020005": "Balsamo Pure per capelli",
 "cn-41955058876581": "Balsamo Rich per capelli"
}


def _adtraction_xml(negozio, prefisso, nome_feed, file=None):
    import xml.etree.ElementTree as ET
    sorgente = file or segreto(nome_feed)
    if not sorgente:
        raise SystemExit(f'Manca il feed di {negozio}: {nome_feed} in ~/.skinmatch-segreti.env, oppure --file')
    for p in ET.fromstring(_testo(sorgente)).findall('product'):
        if (p.findtext('Instock') or '').lower() not in ('yes', 'true', '1', 'in stock'):
            continue
        prezzo, pieno = _prezzo(p.findtext('Price')), _prezzo(p.findtext('OriginalPrice'))
        yield p, {
            'negozio': negozio, 'id': p.findtext('SKU'), 'descrizione': pulito(p.findtext('Description')), 'prezzo': prezzo,
            'prezzo_pieno': pieno if pieno and prezzo and pieno > prezzo else None, 'gtin': (p.findtext('Ean') or '').strip() or None,
            'immagine': p.findtext('ImageUrl'), 'link': canale_skinmatch(p.findtext('TrackingUrl')), 'misura_feed': None, 'prefisso': prefisso,
            'categoria_negozio': (p.findtext('Category') or '').strip(), 'url_negozio': p.findtext('ProductUrl'),
        }


def nahrin(file=None):
    """Nahrin (Adtraction, XML): solo le linee viso, i solari, i trattamenti, i capelli e gli integratori per pelle e
    capelli; condimenti, casa, tisane e il resto non sono per Skinmatch. I nomi sono generici («Crema viso»): davanti
    va la linea («Rinova Derm Crema viso»), se il nome non la dice già."""
    for p, r in _adtraction_xml('Nahrin', 'nh', 'FEED_NAHRIN', file):
        cat = r['categoria_negozio'].upper()
        if cat not in _NH_PELLE:
            continue
        nome = pulito(p.findtext('Name')).replace('®', '')
        linea = _NH_PELLE[cat]
        if linea and linea.lower() not in nome.lower():
            nome = f'{linea} {nome[:1].lower() + nome[1:]}'
        yield {**r, 'titolo': _TITOLI_NUOVI.get(f"nh-{r['id']}") or corretto(nome), 'marca': 'Swisscare'}


def cocunat(file=None):
    """Cocunat (Adtraction, XML, senza categorie): i titoli in maiuscolo si scrivono normali, le sigle restano."""
    for p, r in _adtraction_xml('Cocunat', 'cn', 'FEED_COCUNAT', file):
        nome = pulito(p.findtext('Name'))
        if nome.isupper():
            nome = ' '.join(w if w in _SIGLE or not w.isalpha() else w.capitalize() for w in nome.split())
        if re.search(r'gift ?card', nome, re.I):
            continue
        yield {**r, 'titolo': _TITOLI_NUOVI.get(f"cn-{r['id']}") or corretto(nome), 'marca': 'Cocunat'}


# Astonfarma (23/10/2026, Federico: «aggiungili pure ma manteniamo un alto livello di dettaglio»): farmacia
# generalista su Awin, unita a Skinmatch (programma 29949). Il feed lo scarica la chiave di Agoranomos; il link si
# rifà con l'ID publisher di Skinmatch (AWIN_PUBLISHER_ID), così la vendita è di Skinmatch. Entrano solo le marche
# scelte e, per quelle nuove, solo i prodotti scelti uno per uno (decisioni_negozi.json).
# ⚠️ La «Biogena» di Astonfarma è l'italiana (Valetudo, dermocosmesi), non l'austriaca degli integratori.
_MARCA_AF = [(r'metagenics', 'Metagenics'), (r'^norsan|san omega', 'Norsan'), (r'^solgar', 'Solgar'), (r'^arkofarm|arkopharma', 'Arkopharma'), (r'^ibsa', 'IBSA'),
             # le società che arrivano al posto della marca (13/12/2026, S2): il nome che sta sulla confezione
             (r'^erbamea', 'Erbamea'), (r'^pierpaoli', 'Pierpaoli'), (r'^boiron', 'Boiron'), (r'longlife', 'LongLife')]
# ⚠️ LA STESSA SOCIETÀ, PIÙ MARCHE (13/12/2026, S2): Astonfarma scrive la società, e la marca si legge nel titolo. «norsan
# srl» vende anche Zreen (tre Zreen erano sul sito come «Norsan»), «BIOS LINE SpA» vende Principium, Vitacalm e Bios Line,
# Paladin Pharma vende Sanavita, Giuriati Nutriva, Difar Möller's. Prima la marca del titolo, poi quella della società.
_MARCA_AF_TITOLO = [(r'^norsan', r'^zreen\b', 'Zreen'), (r'^bios line', r'\bprincipium\b', 'Principium'), (r'^bios line', r'\bvitacalm\b', 'Vitacalm'),
                    (r'^bios line', None, 'Bios Line'), (r'^paladin', r'\bsanavita\b', 'Sanavita'), (r'^giuriati', r'\bnutriva\b', 'Nutriva'),
                    (r'^difar', r"\bm[oö]ller'?s\b", "Möller's")]


def marca_astonfarma(societa, titolo):
    """La marca di un prodotto di Astonfarma: dal titolo quando la società ne ha più d'una, poi dalla società."""
    societa, titolo = societa or '', titolo or ''
    for rx, rx_t, m in _MARCA_AF_TITOLO:
        if re.search(rx, societa, re.I) and (rx_t is None or re.search(rx_t, titolo, re.I)):
            return m
    return next((m for rx, m in _MARCA_AF if re.search(rx, societa, re.I)), societa)


_MINUSCOLE_AF = set('e di da del della con per al alla in a il la lo gli le senza ml g mg mcg cps cpr x compresse capsule bustine perle softgel tavolette'.split())


def _maiuscole_af(t):
    """I titoli di Astonfarma sono in minuscolo («Zreen collagene complex»): la linea si riconosce dalle maiuscole
    (titoli.py), quindi si scrivono come quelli di Liki24 («Zreen Collagene Complex»)."""
    return ' '.join(w if (not w.isalpha() or not w.islower() or w in _MINUSCOLE_AF) else w[:1].upper() + w[1:] for w in t.split())


def astonfarma(file=None):
    """Il catalogo di Astonfarma (Awin, CSV a virgole, gzip)."""
    import csv, gzip, io
    from urllib.parse import quote, urlsplit, urlunsplit
    sorgente = file or segreto('FEED_ASTONFARMA')
    if not sorgente:
        raise SystemExit('Manca il feed di Astonfarma: FEED_ASTONFARMA in ~/.skinmatch-segreti.env, oppure --file')
    grezzo = Path(sorgente).read_bytes() if Path(str(sorgente)).exists() else urllib.request.urlopen(sorgente, timeout=300).read()
    try:
        grezzo = gzip.decompress(grezzo)
    except OSError:
        pass
    pub = segreto('AWIN_PUBLISHER_ID')
    for r in csv.DictReader(io.StringIO(grezzo.decode('utf-8', 'replace'))):
        if r.get('in_stock', '1') == '0':
            continue
        marca = marca_astonfarma(r.get('brand_name'), r.get('product_name'))
        u = urlsplit(r.get('merchant_deep_link') or '')
        pagina = urlunsplit((u.scheme, u.netloc, u.path, '', '')) if u.netloc else None
        link = f"https://www.awin1.com/cread.php?awinmid={r.get('merchant_id') or 29949}&awinaffid={pub}&clickref=skinmatch&ued={quote(pagina, safe='')}" if pagina and pub else None
        prezzo = _prezzo(r.get('search_price'))
        yield {
            'negozio': 'Astonfarma', 'id': r.get('merchant_product_id'), 'titolo': corretto(_maiuscole_af(pulito(r.get('product_name')))), 'marca': marca,
            'descrizione': pulito(r.get('description')), 'prezzo': prezzo, 'prezzo_pieno': None,
            'gtin': (r.get('ean') or r.get('product_GTIN') or '').strip() or None,
            'immagine': r.get('merchant_image_url') or r.get('alternate_image') or r.get('aw_image_url'), 'link': link,
            'misura_feed': None, 'prefisso': 'af', 'categoria_negozio': (r.get('merchant_category') or '').strip(),
            'url_negozio': pagina,  # la pagina del negozio, per la revisione del PO (mai il link tracciato)
        }


# STYLEVANA E CLUBFARMA (30/10/2026, Federico: «abbiamo stylevana e clubfarma da awin da integrare»). Skinmatch è
# iscritto a tutti e due (Stylevana IT 31533, Clubfarma IT 113792): il feed lo scarica la chiave di Agoranomos, il link
# si rifà con l'ID publisher di Skinmatch, come Astonfarma. Completano Liki24 e basta: entrano solo le marche decise e i
# prodotti scelti uno per uno dal PO (decisioni_negozi.json), come per gli altri negozi.
# ⚠️ Stylevana scrive i titoli in inglese, «Marca - Prodotto - 100ml»; Clubfarma lascia la marca vuota («false») su un
# quinto del feed, e quei prodotti restano fuori perché nessuna marca decisa li riconosce.
# le società scritte al posto della marca nei feed Awin (Top Farmacia, 13/12/2026, S2): sulla confezione c'è la marca
# («Giorgini» è la marca «Dr. Giorgini»: senza il «Dr.» il nome del prodotto restava «Dr. Vitamina D Vegana»)
_MARCA_SOCIETA = {'dietmed italia srl': 'Dietmed', 'kos - laboratorio di erboristeria': 'Kos', 'giorgini': 'Dr. Giorgini'}


def _awin(negozio, prefisso, mid, nome_feed, file=None, titolo=lambda t: t):
    import csv, gzip, io
    from urllib.parse import quote, urlsplit, urlunsplit
    sorgente = file or segreto(nome_feed)
    if not sorgente:
        raise SystemExit(f'Manca il feed di {negozio}: {nome_feed} in ~/.skinmatch-segreti.env, oppure --file')
    grezzo = Path(sorgente).read_bytes() if Path(str(sorgente)).exists() else urllib.request.urlopen(sorgente, timeout=300).read()
    try:
        grezzo = gzip.decompress(grezzo)
    except OSError:
        pass
    pub = segreto('AWIN_PUBLISHER_ID')
    for r in csv.DictReader(io.StringIO(grezzo.decode('utf-8', 'replace'))):
        if r.get('in_stock', '1') == '0':
            continue
        marca = (r.get('brand_name') or '').strip()
        if marca.lower() in ('', 'false', 'none', 'null'):
            continue
        marca = _MARCA_SOCIETA.get(marca.lower(), marca)
        u = urlsplit(r.get('merchant_deep_link') or '')
        pagina = urlunsplit((u.scheme, u.netloc, u.path, '', '')) if u.netloc else None
        link = f"https://www.awin1.com/cread.php?awinmid={mid}&awinaffid={pub}&clickref=skinmatch&ued={quote(pagina, safe='')}" if pagina and pub else None
        yield {
            'negozio': negozio, 'id': r.get('merchant_product_id') or r.get('aw_product_id'), 'titolo': corretto(titolo(pulito(r.get('product_name')))),
            'marca': marca, 'descrizione': pulito(r.get('description')), 'prezzo': _prezzo(r.get('search_price')), 'prezzo_pieno': _prezzo(r.get('rrp_price')) or None,
            'gtin': (r.get('ean') or r.get('product_GTIN') or '').strip() or None,
            'immagine': r.get('merchant_image_url') or r.get('large_image') or r.get('aw_image_url'), 'link': link,
            'misura_feed': None, 'prefisso': prefisso, 'categoria_negozio': (r.get('merchant_category') or '').strip(),
            'url_negozio': pagina,  # la pagina del negozio, per la revisione del PO (mai il link tracciato)
        }


def _trattini(t):
    """«COSRX - Advanced Snail 96 Mucin Power Essence - 100ml» → «COSRX Advanced Snail 96 Mucin Power Essence, 100ml»."""
    pezzi = [x.strip() for x in t.split(' - ') if x.strip()]
    return (' '.join(pezzi[:-1]) + ', ' + pezzi[-1]) if len(pezzi) > 2 else ' '.join(pezzi)


def stylevana(file=None):
    """Il catalogo di Stylevana (Awin): K-beauty e J-beauty, titoli in inglese. Le offerte a tempo («[Saldi]», «[Deal]»)
    restano fuori: quasi sempre doppioni del prodotto normale, e vanno e vengono."""
    return (x for x in _awin('Stylevana', 'sv', 31533, 'FEED_STYLEVANA', file, _trattini) if not x['titolo'].startswith('['))


# ⚠️ IL FEED FERMO (30/10/2026): il feed Awin di Clubfarma è fermo al 5 giugno. Il prezzo vero si legge sulla pagina
# del negozio una volta al mese (prezzi_pagine.py) e vale PREZZI_VALIDI giorni; un prodotto senza prezzo controllato,
# o esaurito, resta nelle schede (così il controllo del mese dopo lo rilegge) ma senza prezzo, e non va sul sito.
PREZZI_VALIDI = 40


def prezzi_controllati(negozio, giorni=PREZZI_VALIDI):
    from datetime import date
    f = CACHE.parent / f'prezzi-{negozio}.json'
    tutti = json.loads(f.read_text()) if f.exists() else {}
    return {u: x for u, x in tutti.items() if (date.today() - date.fromisoformat(x['il'])).days <= giorni}


# ⚠️ FARMASELF, LA PAGINA VINCE SUL FEED (2/11/2026, edith-dati-20261102-0935-1): il feed resta indietro, e a campione
# il sito costava il 13-15% meno e aveva esaurito prodotti che il feed dava disponibili. Il prezzo letto sulla pagina
# da meno di 8 giorni (prezzi_pagine.py, ogni lunedi) sostituisce quello del feed; esaurito sulla pagina, fuori.
# Senza controllo recente resta il feed: a differenza di Clubfarma, e aggiornato ogni giorno.
FARMASELF_VALIDI = 8


def clubfarma(file=None):
    """Il catalogo di Clubfarma (Awin): farmacia generalista, titoli spesso in minuscolo. Prezzi dalle pagine."""
    controllati = prezzi_controllati('clubfarma')
    for x in _awin('Clubfarma', 'cf', 113792, 'FEED_CLUBFARMA', file, _maiuscole_af):
        c = controllati.get(x['url_negozio'])
        x['prezzo'] = c['prezzo'] if c and c['disponibile'] else None
        x['prezzo_pieno'] = None  # anche il prezzo pieno del feed è vecchio
        yield x


# KIEHL'S, YESSTYLE E 50 ML (14/11/2026, Federico: «ho fatto l'api di awin, analizza quello che ha senso inserire…
# vedi 50 ml e kiehl's»). Da qui i feed Awin si scaricano con la chiave di Skinmatch (AWIN_FEED_KEY, Create-a-Feed),
# non più con quella di Agoranomos: FEED_<NEGOZIO> in ~/.skinmatch-segreti.env. Come Stylevana: entrano solo le marche
# decise e i prodotti scelti uno per uno (decisioni_negozi.json).
def kiehls(file=None):
    """Il negozio ufficiale di Kiehl's (Awin 22230): titoli in italiano senza la marca, «Ultra Facial Cream Crema Viso…»."""
    for x in _awin("Kiehl's", 'kh', 22230, 'FEED_KIEHLS', file, lambda t: t if t.lower().startswith('kiehl') else "Kiehl's " + t):
        x['marca'] = "Kiehl's"
        yield x


# ⚠️ YesStyle scrive metà dei titoli in spagnolo anche nel feed italiano («Tónico con propóleo Full Fit Propolis Synergy
# Toner»): le parole del tipo di prodotto si riportano in italiano, il nome della linea (in inglese) resta com'è.
_SPAGNOLO = [(r'\bkit de pruebas\b', 'Kit prova'), (r'\bespuma limpiadora\b', 'Schiuma detergente'), (r'\baceite limpiador\b', 'Olio detergente'),
             (r'\bb[aá]lsamo limpiador\b', 'Balsamo detergente'), (r'\bgel limpiador\b', 'Gel detergente'), (r'\blimpiador(a)?\b', 'Detergente'),
             (r'\bcrema (para|de) (los )?ojos\b', 'Crema contorno occhi'), (r'\bcontorno de ojos\b', 'Contorno occhi'), (r'\bprotector solar\b', 'Protezione solare'),
             (r'\bmascarilla(s)?\b', 'Maschera'), (r'\bparches\b', 'Patch'), (r'\bt[oó]nico\b', 'Tonico'), (r'\bs[eé]rum\b', 'Siero'), (r'\besencia\b', 'Essenza'),
             (r'\bampolla\b', 'Fiala'), (r'\bexfoliante\b', 'Esfoliante'), (r'\bloci[oó]n\b', 'Lozione'), (r'\bbruma\b', 'Spray'), (r'\bpara hombres\b', 'uomo'),
             (r'\bhidratante\b', 'idratante'), (r'\bcalmante\b', 'lenitivo'),
             # ⚠️ 19/11/2026: online restavano «Ojeras», «Acné», «Siero aclarante», «Crema per el Contorno occhi con colágeno».
             # Prima le frasi, poi le parole; «en»/«el»/«y» solo da sole, perché sono anche pezzi di nomi.
             (r'\b(?:para |de )?(?:las )?ojeras\b', 'occhiaie'), (r'\bcuero cabelludo\b', 'cuoio capelluto'), (r'\bt[eé] verde\b', 'tè verde'),
             (r'\bt[eé] negro\b', 'tè nero'), (r'\bjalea real\b', 'pappa reale'), (r'\bjugo de abedul\b', 'succo di betulla'),
             (r'\b[aá]cido hialur[oó]nico\b', 'acido ialuronico'), (r'\bcentella asi[aá]tica\b', 'centella asiatica'), (r'\bb[aá]lsamo labial\b', 'balsamo labbra'),
             (r'\ben barra\b', 'in stick'), (r'\ben tubo\b', 'in tubo'), (r'\ben gel\b', 'in gel'), (r'\bcrema facial\b', 'crema viso'), (r'\bfacial\b', 'viso'),
             (r'\bacn[eé]\b', 'acne'), (r'\baclarante\b', 'schiarente'), (r'\biluminador(a)?\b', 'illuminante'), (r'\bantimanchas\b', 'antimacchie'),
             (r'\bantiarrugas\b', 'antirughe'), (r'\bcapilar\b', 'per capelli'), (r'\bcol[aá]geno\b', 'collagene'), (r'\bceramidas\b', 'ceramidi'),
             (r'\bniacinamida\b', 'niacinamide'), (r'\bprop[oó]leo\b', 'propoli'), (r'\bcaracol\b', 'lumaca'), (r'\barroz\b', 'riso'), (r'\baceite\b', 'olio'),
             (r'\bagua\b', 'acqua'), (r'\bespuma\b', 'schiuma'), (r'\bmanchas\b', 'macchie'), (r'\bmanos\b', 'mani'), (r'\bojos\b', 'occhi'),
             (r'\bparche(s)?\b', 'patch'), (r'\bhoja(s)?\b', 'foglio'), (r'\bmiel\b', 'miele'), (r'\barcilla\b', 'argilla'), (r'\bch?amp[uú]\b', 'shampoo'),
             (r'\bcorporal\b', 'corpo'), (r'\btama[nñ]o\b', 'formato'), (r'\bjugo\b', 'succo'), (r'\babedul\b', 'betulla'), (r'\bsin\b', 'senza'),
             (r'\bt[eé]\b', 'tè'), (r'\bb[aá]lsamo\b', 'balsamo'), (r'\bdoble\b', 'doppio'),
             (r'\bcon\b', 'con'), (r'\bdel\b', 'del'), (r'\bde\b', 'di'), (r'\bpara\b', 'per'), (r'(?<=\s)el(?=\s)', 'il'), (r'(?<=\s)y(?=\s)', 'e'),
             (r'(?<=\s)en(?=\s)', 'in'), (r'\bper il\b', 'per'), (r'\bdi il\b', 'del')]


def _yesstyle(t):
    t = _trattini(t)
    for rx, it in _SPAGNOLO:
        t = re.sub(rx, it, t, flags=re.I)
    return t[:1].upper() + t[1:]          # «patch Contorno occhi…»: la parola tradotta in testa resta maiuscola


def yesstyle(file=None):
    """Il catalogo bellezza di YesStyle (Awin 25699, feed 101597): K-beauty e J-beauty; secondo prezzo accanto a Stylevana."""
    return _awin('YesStyle', 'ys', 25699, 'FEED_YESSTYLE', file, _yesstyle)


# 50 ml scrive «Marca - Nome 30 ml - Descrizione in italiano»; Esthederm è la marca che abbiamo deciso come «Institut
# Esthederm». Approva il 42% delle vendite (API Awin, 14/11/2026): per questo resta dietro agli altri negozi a parità
# di prezzo (al_sito, regola del 10%).
_MARCHE_50ML = {'esthederm': 'Institut Esthederm'}


def cinquantaml(file=None):
    """Il catalogo di 50 ml (Awin 62723): profumeria di nicchia e cosmesi; da qui Esthederm, Bakel, Dermalogica, K-beauty."""
    for x in _awin('50 ml', 'fm', 62723, 'FEED_CINQUANTAML', file, _trattini):
        x['marca'] = _MARCHE_50ML.get(x['marca'].lower(), x['marca'])
        yield x


# ── I NEGOZI NUOVI DEL 4/12/2026 (Federico, sulle scelte dell'analisi strategia/feed-nuovi-2026-12.md) ─────────────────
# Top Farmacia (Awin) «solo i brand che ci sono già o i famosi K-beauty e J-beauty»; Saninforma, Ideabellezza (solo il
# lusso deciso), Sabina Store («allargamento della linea, alternative e dove costa meno»), CRLAB e Laevia («in catalogo
# ma per il momento non proporli con i test») su TradeTracker. Le regole d'ingresso stanno in schede.py (scegli).
def topfarmacia(file=None):
    """Il catalogo di Top Farmacia (Awin 19342, feed 98734): farmacia generalista, 4,62% su tutti i gruppi."""
    return _awin('Top Farmacia', 'tf', 19342, 'FEED_TOPFARMACIA', file)


# ⚠️ I LINK DI TRADETRACKER (24/11/2026, memoria «TradeTracker di Skinmatch»): Saninforma usa il link sul dominio del
# negozio (?tt=campagna_feed_sito_&r=pagina) e Laevia deals.laevia.it/c?…: lì «r» non è sempre il riferimento. Ogni link si
# riscrive su tc.tradetracker.net con campagna, feed, sito 519005 e la pagina in «u»: così conSubid (src/lib/subid.ts)
# mette il SubID in «r» e la vendita torna con la fonte.
SITO_TT = '519005'


def _pagina_tt(link):
    from urllib.parse import urlsplit, parse_qs
    q = parse_qs(urlsplit(link or '').query)
    for c in ('u', 'r'):
        v = (q.get(c) or [''])[0]
        if v.startswith('http'):
            return v
    return None


def _ean(e):
    """Un EAN vero (8, 12, 13 o 14 cifre col controllo giusto), o None: gli ID di Shopify di Laevia sono lunghi 13 cifre."""
    e = re.sub(r'\D', '', e or '')
    if len(e) not in (8, 12, 13, 14):
        return None
    d = [int(c) for c in e.zfill(14)]
    s = sum(x * (3 if i % 2 == 0 else 1) for i, x in enumerate(d[:-1]))
    return e if (10 - s % 10) % 10 == d[-1] else None


def _tradetracker(negozio, prefisso, nome_feed, file=None, titolo=lambda t: t):
    """Il feed xml-v2 di TradeTracker, nella forma unica delle fonti. EAN dal campo EAN o dall'ID quando è un EAN-13
    (Farmamia, Laevia); MINSAN dove c'è (Saninforma). Fuori le righe dichiarate esaurite e quelle senza prezzo."""
    import xml.etree.ElementTree as ET
    from urllib.parse import quote
    sorgente = file or segreto(nome_feed)
    if not sorgente:
        raise SystemExit(f'Manca il feed di {negozio}: {nome_feed} in ~/.skinmatch-segreti.env, oppure --file')
    fid = (re.search(r'fid=(\d+)', sorgente) or [None, ''])[1] if not Path(str(sorgente)).exists() else ''
    grezzo = _testo(sorgente) if not Path(str(sorgente)).exists() else Path(sorgente).read_text('utf-8', 'replace')
    for el in ET.fromstring(grezzo.encode('utf-8')).iter('product'):
        pr = {}
        for p in el.iter('property'):
            vv = [v.text for v in p.findall('value') if v.text]
            pr[p.get('name')] = (vv[0] if vv else '').strip()
        disp = (pr.get('availability') or '').lower()
        if re.search(r'out|esaurit|non disp|agotado', disp) or (pr.get('stock') not in (None, '') and re.fullmatch(r'0+', pr.get('stock') or '')):
            continue
        prezzo = _prezzo(el.findtext('price'))
        pieno = _prezzo(pr.get('fromPrice'))
        if not prezzo and pieno:
            prezzo, pieno = pieno, None  # Rush e altri: prezzo 0 quando non c'è sconto
        if not prezzo:
            continue
        pid = el.get('ID') or ''
        gtin = _ean(pr.get('EAN') or pr.get('ean') or pr.get('GTIN') or pr.get('gtin') or pr.get('ean13') or '') or _ean(pid)
        link = el.findtext('URL') or ''
        pagina = _pagina_tt(link)
        camp = el.findtext('campaignID') or ''
        m = fid or (re.search(r'[?&]m=(\d+)', link) or re.search(r'tt=\d+_(\d+)_', link) or [None, ''])[1]
        if pagina and camp and m:
            link = f'https://tc.tradetracker.net/?c={camp}&m={m}&a={SITO_TT}&r=&u={quote(pagina, safe="")}'
        imm = next((i.text for i in el.iter('image') if i.text), None)
        cat = ' > '.join(c.text or '' for c in el.iter('category') if c.text) or pr.get('categoryPath') or ''
        yield {
            'negozio': negozio, 'id': pid, 'titolo': corretto(titolo(pulito(el.findtext('name')))), 'marca': (pr.get('brand') or '').strip(),
            'descrizione': pulito((el.findtext('description') or '') + ' ' + (pr.get('descriptionLong') or '')),
            'prezzo': prezzo, 'prezzo_pieno': pieno if pieno and pieno > prezzo else None,
            'gtin': gtin or None, 'minsan': re.sub(r'\D', '', pr.get('MINSAN') or '') or None, 'immagine': imm, 'link': link,
            'misura_feed': pr.get('size') or None, 'prefisso': prefisso, 'categoria_negozio': cat.strip(), 'url_negozio': pagina,
        }


# le linee che il feed scrive sotto l'azienda (4/12/2026, marche nuove di Saninforma approvate dal PO): Lichtena sotto
# Giuliani, Cosmetici Magistrali sotto Difa Cooper
_LINEE_SANINFORMA = [('giuliani', r'lichtena', 'Lichtena'), ('difa cooper', r'magistral', 'Cosmetici Magistrali')]


def saninforma(file=None):
    """Saninforma (TradeTracker 23875, 5%, cookie 60 giorni): farmacia con marche scritte bene, EAN e MINSAN."""
    for x in _tradetracker('Saninforma', 'sn', 'FEED_SANINFORMA', file):
        for azienda, rx, linea in _LINEE_SANINFORMA:
            if k_marca(x['marca']) == azienda and re.search(rx, x['titolo'], re.I):
                x['marca'] = linea
        yield x


def ideabellezza(file=None):
    """Ideabellezza (TradeTracker 22210, 7%): profumeria; entrano solo le marche di lusso decise (schede.py)."""
    # i titoli dicono «Linea - Prodotto 50 ml» senza la marca: la marca va davanti, come la scrivono gli altri negozi
    for x in _tradetracker('Ideabellezza', 'ib', 'FEED_IDEABELLEZZA', file):
        if x['marca'] and k_marca(x['marca']) not in k_marca(x['titolo']):
            x['titolo'] = f"{x['marca']} {x['titolo']}"
        yield x


def sabina(file=None):
    """Sabina Store (TradeTracker 33938, 3,5%): profumeria con gioielli e occhiali; entrano solo le marche decise."""
    # «Clinique Idratazione Superdefense SPF40 … - Correttore»: la categoria del negozio sta dopo il trattino finale
    for x in _tradetracker('Sabina Store', 'sb', 'FEED_SABINA', file):
        x['titolo'] = re.sub(r'\s+-\s+[^-]{0,60}$', '', x['titolo']) or x['titolo']
        yield x


def crlab(file=None):
    """CRLAB (TradeTracker 38588, 10,5%): tricologia; in catalogo ma fuori dai test (decisione del PO del 4/12)."""
    for x in _tradetracker('CRLAB', 'cr', 'FEED_CRLAB', file):
        if not x['titolo'].lower().startswith('crlab'):
            x['titolo'] = 'CRLAB ' + x['titolo']
        x['marca'] = 'CRLAB'
        # tutto CRLAB è per capelli e cute, ma il titolo non lo dice («Crema Balsamo Nutriente», «Fiala Seboregolatrice»):
        # senza la parola il prodotto finiva fra le creme e i sieri del viso
        tl = x['titolo'].lower()
        if not re.search(r'shampoo|integrator|cerott|capell|cute', tl):
            dove = ' per capelli' if re.search(r'balsamo|latte|fluido|velvet|nutritiv|ristruttur|olio|districant|mousse|mist', tl) else ' per il cuoio capelluto'
            testa, _, coda = x['titolo'].partition(' - ')
            x['titolo'] = testa + dove + (' - ' + coda if coda else '')
        yield x


def laevia(file=None):
    """Laevia (TradeTracker 38172, 5,6%): dermatite atopica e seborroica; in catalogo ma fuori dai test (4/12)."""
    for x in _tradetracker('Laevia', 'lv', 'FEED_LAEVIA', file):
        if x['marca'] != 'Laevia':  # «Il mio negozio»: coprimaterassi e voci di servizio
            continue
        if not x['titolo'].lower().startswith('laevia'):
            x['titolo'] = 'Laevia ' + x['titolo']
        yield x


# Le parole del negozio che chiudono il titolo («… 150 ml Struccanti e detergenti»): sono la categoria, non il nome.
_CODA_FRAGRANCE = (r'Struccanti e detergenti|Siero|Crema idratante|Cura del contorno occhi|Maschera|Crema notte|Crema giorno e notte|Crema giorno|'
                   r'Tonico e Lozione|Esfoliazione e peeling|Cura anti-età|Trattamento Mirato|Protezione Solare|Sapone liquido|Sapone|'
                   r'Cura occhi e labbra|Crema Idratante Colorata')


def _titolo_fragrance(t):
    t = re.sub(r'\s+(?:' + _CODA_FRAGRANCE + r')\s*$', '', t or '', flags=re.I)
    # «Nuxe - Nuxuriance …», «Estee Lauder - Estée Lauder Perfectly Clean …»: il nome vero sta dopo il trattino
    m = re.match(r'^([^-]{2,30}) - (.+)$', t)
    if m:
        marca, resto = m.group(1).strip(), m.group(2).strip()
        t = resto if k_marca(marca) in k_marca(resto) else f'{marca} {resto}'
    return re.sub(r'(\d)(ml|g)\b', r'\1 \2', t).strip()


def fragrance(file=None):
    """Fragrance.com (TradeTracker campagna 40327, feed 2507815, 7%): profumeria generalista olandese. Entra SOLO la cura
    della pelle (12/12/2026, Federico: «solo la cura della pelle, scelta a mano»): profumi, trucco, capelli, cofanetti e
    «Home & Lifestyle» restano fuori. Le righe con stock 0 le salta già _tradetracker: il feed ne elenca più di metà."""
    for x in _tradetracker('Fragrance.com', 'fr', 'FEED_FRAGRANCE', file, titolo=_titolo_fragrance):
        if x['categoria_negozio'].strip().lower() != 'skincare':
            continue
        yield x


def k_marca(t):
    import unicodedata
    return re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', t or '').encode('ascii', 'ignore').decode().lower()).strip()


# ── arricchimento ──────────────────────────────────────────────────────────────
_OBF = None


def open_beauty_facts(gtin):
    """Gli ingredienti da Open Beauty Facts per codice a barre. Si usa l'archivio pubblico scaricato una volta
    (feeds-out/obf/indice.json, da https://static.openbeautyfacts.org/data/): chiederli uno per uno è troppo lento."""
    global _OBF
    if not gtin:
        return None
    if _OBF is None:
        f = CACHE.parent / 'obf' / 'indice.json'
        _OBF = json.loads(f.read_text()) if f.exists() else {}
    x = _OBF.get(gtin.lstrip('0'))
    return {'inci': x['inci'], 'fonte': f'https://world.openbeautyfacts.org/product/{gtin}'} if x else None


def arricchimenti_approvati(leggi=None, copia=None, attesa=4):
    """Le informazioni trovate da Zeno e approvate in admin (tabella arricchimenti di D1), per id prodotto.

    ⚠️ MAI UN DIZIONARIO VUOTO IN SILENZIO (27/12/2026): qui un errore di D1 restituiva {} e il giro andava avanti senza gli
    INCI approvati. In una prova è successo per due negozi su diciotto: 242 prodotti senza ingredienti, attivi spariti e la
    risposta sulla gravidanza passata da sì o no a «non si sa». Ora si riprova tre volte, poi vale l'ultima copia buona
    (feeds-out/arricchimenti-approvati.json), e senza nemmeno quella ci si ferma: aggiorna.py lascia il catalogo di ieri.
    Prova: scripts/catalogo/prova_arricchimenti.py."""
    import sys
    import time
    copia = copia or CACHE.parent / 'arricchimenti-approvati.json'
    if leggi is None:
        def leggi():
            sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'admin'))
            from d1 import sql
            return sql("SELECT prodotto, campo, valore, fonte FROM arricchimenti WHERE stato = 'approvato' ORDER BY id")
    righe, errore = None, ''
    for giro in range(3):
        try:
            righe = leggi()
            if righe:
                break
            errore = 'nessuna riga'
        except Exception as e:  # noqa: BLE001 — la rete o wrangler: si riprova
            errore = f'{type(e).__name__}: {str(e)[:160]}'
        righe = None
        if giro < 2:
            time.sleep(attesa * (giro + 1))
    if righe:
        copia.parent.mkdir(parents=True, exist_ok=True)
        copia.write_text(json.dumps(righe, ensure_ascii=False))
    elif copia.exists():
        righe = json.loads(copia.read_text())
        print(f"arricchimenti: D1 non risponde ({errore}), uso l'ultima copia buona: {len(righe)} righe", file=sys.stderr)
    else:
        raise RuntimeError(f'arricchimenti approvati non letti e nessuna copia: {errore}')
    out = {}
    for r in righe:
        out.setdefault(r['prodotto'], {})[r['campo']] = {'valore': r['valore'], 'fonte': r['fonte']}
    return out


def amazon(file=None):
    """I prodotti presi da Amazon, scelti uno per uno dal PO (amazon-scelti.json, 1/1/2027). Nome, misura, ingredienti e prezzo
    di listino vengono dal sito della marca, con la fonte scritta accanto: da Amazon si tiene solo il codice (l'ASIN). Il prezzo
    di oggi lo mette la pagina (scripts/catalogo/amazon.py e src/lib/amazon.ts); qui il listino serve a dire la fascia."""
    dati = json.loads(Path(file or Path(__file__).parent / 'amazon-scelti.json').read_text())
    for x in dati['prodotti']:
        if x.get('aspetta'):  # manca qualcosa (ingredienti non trovati, non in vendita): non entra, e si legge perché
            continue
        yield {
            'negozio': 'Amazon', 'id': x['asin'].lower(), 'titolo': x['titolo'], 'marca': x['marca'], 'descrizione': x.get('descrizione') or '',
            'prezzo': x['listino'], 'prezzo_pieno': None, 'gtin': x['ean'], 'immagine': x.get('immagine') or '',
            'link': f"https://www.amazon.it/dp/{x['asin']}?tag=skinmatchit-21", 'misura_feed': None, 'prefisso': 'az',
        }
