#!/usr/bin/env python3
"""LE SOSTANZE DELLE ALLERGIE ACCERTATE, prodotto per prodotto (25/12/2026, domanda «Ho un'allergia accertata con i test»).

Legge l'elenco intero degli ingredienti (schede.json, `inci`) e scrive src/data/allergeni.json: per ogni prodotto le famiglie
che contiene, una lettera l'una. Chi ha indicato una sostanza non vede i prodotti che la contengono.

⚠️ UN PRODOTTO SENZA ELENCO NON COMPARE NEL FILE, e per chi ha un'allergia vale come «non si sa»: il motore non lo propone
(motore.ts, senzaAllergeni). Meglio un prodotto in meno che un «va bene» che non possiamo dimostrare.
⚠️ Le famiglie sono quelle della serie europea dei patch test che si trovano nei cosmetici, e vanno confermate da Sofia. Il
nichel non si scrive nell'INCI (è un'impurezza): per quello c'è solo l'avviso di leggere l'etichetta.
⚠️ Da rifare ogni mattina dopo le schede (aggiorna.py). Non tocca prodotti.json.

Uso:  python3 scripts/catalogo/allergeni.py [--mostra]
"""
import json, re, sys
from datetime import date
from pathlib import Path

DATI = Path(__file__).resolve().parents[2] / 'src' / 'data'

# le 26 fragranze da dichiarare e le altre più comuni, il profumo e gli oli essenziali; ogni voce si confronta con UN ingrediente; il Mexoryl SX («terephthalylidene dicamphor…») è un filtro, non canfora
PROFUMI = r"""parfum|fragran(ce|za)|aroma|flavor|flavour|profumo|perfume|limonene|linalo+l|linalyl acetate|acetato di linalile|citronellol|geraniol|geranyl acetate|citral|eugenol|isoeugenol
|coumarin|cumarin|cinnam(al|yl alcohol|aldehyde|ico)|amyl cinnam|(hexyl|esil) ?cinnam|citronellal|hydroxyisohexyl|benzyl (salicylate|benzoate|cinnamate|alcohol)|alcoo?l benzilico|(salicilato|benzoato) di benzile|benzil(e)? (salicilato|benzoato)|farnesol|anise alcohol
|butylphenyl methylpropional|alpha-isomethyl ionone|methyl 2-octynoate|evernia|ment(h)?ol(o)?\b|vanill?in|pinene|terpineol|carvone|\bcamphor|\bcanfora
|(lavandula|citrus|rosmarinus|eucalyptus|mentha|cananga|pelargonium|melaleuca|cinnamomum|eugenia|jasminum|rosa|santalum|cedrus|pogostemon|cymbopogon|juniperus|salvia|thymus|zingiber)[a-z ()/,.'-]*\b(oil|peel oil|leaf oil|flower oil|essential|olio)
|\boli[oi] (essenzial[ei] )?di [a-z ]*(melaleuca|tea tree|salvia|pogostemon|santalum|citrus|thymus|litsea|artemisia|tanacetum|anthemis|mentha|lavandula|rosmarinus|eucalyptus|pelargonium|cananga|juniperus|cymbopogon)
|\bolio (essenziale )?di (scorza di )?(lavanda|agrum[a-z]*|arancia|limone|bergamotto|rosmarino|eucalipto|menta|rosa damascena|geranio|tea tree|cannella|ylang|salvia|timo|cedro|sandalo)"""
FAMIGLIE = {
    'profumi': ('p', re.compile(PROFUMI.replace('\n', ''), re.I)),
    'isotiazolinoni': ('i', re.compile(r'is(o|ot)t?h?iazolin', re.I)),
    # i conservanti che liberano formaldeide
    'formaldeide': ('f', re.compile(r'formald(e|)h?(y|e|)[di]|formalin|dmdm (h|)[iy]dantoin|(imidazolidin|diazolidin)[iy]l urea|quaterni(um|o)-15|bronopol|2-bromo-2-nitropropane|(hydroxymethyl ?glycinate|idrossimetil ?glicinato)|methenamine', re.I)),
    'parabeni': ('b', re.compile(r'paraben', re.I)),
    'lanolina': ('l', re.compile(r'\blanolin|laneth|cera lanae|adeps lanae|wool (wax|fat)', re.I)),
    'propoli': ('o', re.compile(r'propolis|propoli\b', re.I)),
    # il dipropylene glycol è un'altra sostanza
    'glicole': ('g', re.compile(r'(?<![a-z])(?<!ato di )(propylene glycol|glicole propilenico|propilene? ?glicole)(?! (di|laur|stear|isostear|capryl))', re.I)),
    # con lei le parenti che portano la stessa impurezza (hydroxysultaine, amine oxide): nel dubbio fuori
    'betaina': ('c', re.compile(r'cocamidoprop[yi]l', re.I)),
    'filtri': ('s', re.compile(r'o[ct]tocr[yi]lene|benzo(ph|f)enone-?[1-5]\b|oxybenzone|sulisobenzone', re.I)),
}
NON = re.compile(r'\b(zero|senza|free|no|privo di|without)\b', re.I)


def voci(inci):
    v = inci if isinstance(inci, list) else re.split(r'[,;•·]\s+|\s\.\s', inci or '')
    return [x.strip() for x in v if isinstance(x, str) and x.strip()]


def codici(inci):
    vv = [x for x in voci(inci) if not NON.search(x)]
    return ''.join(c for _, (c, rx) in FAMIGLIE.items() if any(rx.search(x) for x in vv))


def main():
    schede = json.loads((DATI / 'schede.json').read_text())['schede']
    vivi = {p['id'] for p in json.loads((DATI / 'prodotti.json').read_text())['prodotti']}
    # sotto sei voci l'elenco non è intero: è una riga di attivi
    fatti = {i: codici(s.get('inci')) for i, s in sorted(schede.items()) if i in vivi and len(voci(s.get('inci'))) >= 6}
    nuovo = {'_nota': 'Scritto da scripts/catalogo/allergeni.py: non si modifica a mano. Per ogni prodotto con l\'elenco intero degli ingredienti, le famiglie che contiene. Un prodotto che manca non ha l\'elenco: per chi ha un\'allergia non si propone.',
             'famiglie': {k: c for k, (c, _) in FAMIGLIE.items()}, 'prodotti': fatti}
    f = DATI / 'allergeni.json'
    vecchio = json.loads(f.read_text()) if f.exists() else {}
    conto = {k: sum(c in v for v in fatti.values()) for k, (c, _) in FAMIGLIE.items()}
    if {k: v for k, v in vecchio.items() if k != '_aggiornato'} != nuovo:
        nuovo = {'_nota': nuovo['_nota'], '_aggiornato': date.today().isoformat(), 'famiglie': nuovo['famiglie'], 'prodotti': fatti}
        testo = json.dumps({k: v for k, v in nuovo.items() if k != 'prodotti'}, ensure_ascii=False, indent=1)[:-2]
        righe = ',\n'.join(f'  {json.dumps(i)}: {json.dumps(v)}' for i, v in fatti.items())
        f.write_text(f'{testo},\n "prodotti": {{\n{righe}\n }}\n}}\n')
        print(f'allergeni: {len(fatti)} prodotti con l\'elenco intero su {len(vivi)}; {conto}')
    else:
        print(f'allergeni: niente di nuovo, {len(fatti)} prodotti con l\'elenco intero su {len(vivi)}')
    if '--mostra' in sys.argv:
        for k, (c, rx) in FAMIGLIE.items():
            visti = {}
            for i in fatti:
                for x in voci(schede[i].get('inci')):
                    m = rx.search(x)
                    if m and not NON.search(x): visti[x[:60].lower()] = visti.get(x[:60].lower(), 0) + 1
            print(k, sorted(visti.items(), key=lambda t: -t[1])[:14])


if __name__ == '__main__':
    main()
