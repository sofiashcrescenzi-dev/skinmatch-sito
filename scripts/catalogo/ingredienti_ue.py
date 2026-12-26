#!/usr/bin/env python3
"""GLI INGREDIENTI DEL CATALOGO CONTRO GLI ELENCHI UFFICIALI DELL'UE (5/12/2026, segnalazioni 58 e 61 di Skinmatch, sì
del PO). Gira il lunedì nel turno del mattino (scripts/squadra/turno.sh), a zero token, prima del catalogo.

⚠️ PERCHE ESISTE. Il 4/11/2026 lo SCCS ha giudicato non sicura la vitamina K ossido, e due contorno occhi del catalogo
la contenevano senza che nessuno lo sapesse; nel catalogo c'erano anche un solare col 4-MBC, due Shiseido col lilial e
un detergente col trisodium NTA, tutti vietati (formule vecchie nelle fonti dell'INCI). Gli allegati del regolamento
1223/2009 cambiano piu volte l'anno, e il catalogo cresce ogni mattina.

Cosa fa:
1. scarica da CosIng (la banca dati della Commissione, senza chiave) gli allegati II (vietati) e III (con limiti), in
   CSV, e ne tiene una copia in feeds-out/cosing/;
2. confronta i nomi INCI con l'INCI delle schede dei prodotti in vendita (src/data/schede.json, prodotti.json):
   - allegato II senza condizioni: il prodotto e FERMO. al_sito.py lo toglie dal catalogo a ogni giro, sull'INCI di
     quel giro e sulla copia dell'allegato di questo controllo (vietati()): se l'INCI viene corretto in admin, rientra
     da solo; se no si esclude a mano (esclusi.json);
   - allegato II con condizioni («except», «nano», «if they contain»…, come il petrolato o gli oli di agrumi): da
     leggere, il prodotto resta;
   - allegato III: si conta e si salva, non si segnala uno per uno (ci sono acido salicilico, conservanti, filtri
     solari: sono ammessi entro i limiti, e l'INCI non dice la percentuale);
   - gli ingredienti col parere preliminare negativo dello SCCS (ingredienti-sotto-esame.json, scritto a mano): li
     segna al_sito.py su ogni giro, qui si contano;
3. scrive feeds-out/ingredienti-ue.json e, se c'e qualcosa di nuovo rispetto alla settimana prima, una segnalazione in
   admin › Squadra.
Se CosIng non risponde non ferma niente: tiene i fermi della settimana prima e lo scrive nel registro.

Uso: python3 scripts/catalogo/ingredienti_ue.py [--senza-segnalazione]
"""
import csv
import io
import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

QUI = Path(__file__).resolve().parent
R = QUI.parents[1]
OUT = R / 'feeds-out' / 'ingredienti-ue.json'
COPIE = R / 'feeds-out' / 'cosing'
SOTTO_ESAME = QUI / 'ingredienti-sotto-esame.json'
URL = 'https://api.tech.ec.europa.eu/cosing20/1.0/api/annexes/{}/export-csv'
CONDIZIONI = re.compile(r"\bexcept\b|\bunless\b|\bif (?:they|the|it)\b|\bwhen\b|\bnano\b|>\s?\d|secondary alkyl", re.I)


def norma(voce):
    """Un nome INCI confrontabile: maiuscolo, senza parentesi («AQUA (WATER)»), spazi semplici."""
    v = re.sub(r'\s*\(.*?\)\s*', ' ', str(voce or '')).strip().upper()
    return re.sub(r'\s+', ' ', v)


_ESAME = None


def sotto_esame(inci):
    """La prima voce di ingredienti-sotto-esame.json che compare nell'INCI (lista di stringhe), o None."""
    if not inci:
        return None
    global _ESAME
    if _ESAME is None:
        _ESAME = [(ing, {norma(n) for n in ing['nomi']}) for ing in json.loads(SOTTO_ESAME.read_text(encoding='utf-8'))['ingredienti']]
    voci = {norma(x) for x in (inci if isinstance(inci, list) else str(inci).split(','))}
    return next((ing for ing, nomi in _ESAME if voci & nomi), None)


def allegato(numero, scarica=True):
    """[(riferimento, nome chimico, {nomi INCI}, condizioni)] dall'export CSV di CosIng; scarica=False legge la copia
    dell'ultimo controllo (feeds-out/cosing/), quella che usa al_sito.py a ogni giro."""
    copia = COPIE / f'allegato-{numero}.csv'
    if scarica:
        req = urllib.request.Request(URL.format(numero), headers={'User-Agent': 'Mozilla/5.0 (Skinmatch, controllo INCI)'})
        testo = urllib.request.urlopen(req, timeout=120).read().decode('utf-8', 'ignore')
        COPIE.mkdir(parents=True, exist_ok=True)
        copia.write_text(testo, encoding='utf-8')
    elif copia.exists():
        testo = copia.read_text(encoding='utf-8')
    else:
        return [], ''
    righe = list(csv.reader(io.StringIO(testo)))
    aggiornato = next((c for r in righe[:4] for c in r if c.startswith('Last update')), '')
    testa = next(i for i, r in enumerate(righe) if r and r[0] == 'Reference Number')
    col = righe[testa].index('Identified INGREDIENTS or substances e.g.')
    voci = []
    for r in righe[testa + 1:]:
        if len(r) <= col or not r[0].strip():
            continue
        nomi = {norma(n) for n in r[col].split(',') if len(norma(n)) > 3}
        if nomi:
            voci.append((r[0].strip(), r[1].strip().replace('\n', ' '), nomi, bool(CONDIZIONI.search(r[1]))))
    return voci, aggiornato


_VIETATI = None


def vietati(inci):
    """Le voci dell'INCI che l'allegato II vieta senza condizioni (copia dell'ultimo controllo settimanale): per
    al_sito.py, che toglie il prodotto dal catalogo sull'INCI di quel giro (corretto in admin, rientra subito)."""
    global _VIETATI
    if _VIETATI is None:
        _VIETATI = {n: rif for rif, _, nomi, cond in allegato('II', scarica=False)[0] if not cond for n in nomi}
        if not _VIETATI:  # 26/12/2026: senza la copia di CosIng (una cartella di lavoro nuova) tre prodotti vietati erano tornati online
            raise SystemExit('manca feeds-out/cosing/allegato-II.csv: senza l elenco dei vietati il catalogo non si fa (ingredienti_ue.py)')
    return [f'{v} (allegato II, n. {_VIETATI[norma(v)]})' for v in (inci or []) if norma(v) in _VIETATI]


def controlla(II, III):
    schede = json.loads((R / 'src/data/schede.json').read_text())['schede']
    prodotti = {p['id']: p for p in json.loads((R / 'src/data/prodotti.json').read_text())['prodotti']}
    per_nome_II = {n: v for v in II for n in v[2]}
    per_nome_III = {n: v for v in III for n in v[2]}
    fermi, da_leggere, limiti, esame, con_inci = {}, {}, {}, {}, 0
    for pid, s in schede.items():
        inci = s.get('inci') or []
        if pid not in prodotti or not inci:
            continue
        con_inci += 1
        p = prodotti[pid]
        chi = f"{p['brand']} {p['name']}"
        for voce in inci:
            n = norma(voce)
            if n in per_nome_II:
                rif, nome, _, cond = per_nome_II[n]
                (da_leggere if cond else fermi).setdefault(pid, {'prodotto': chi, 'voci': []})['voci'].append(f'{voce} (allegato II, n. {rif})')
            elif n in per_nome_III:
                limiti.setdefault(pid, []).append(voce)
        ing = sotto_esame(inci)
        if ing:
            esame[pid] = {'prodotto': chi, 'ingrediente': ing['nome'], 'parere': ing['parere']}
    return {'prodotti_con_inci': con_inci, 'prodotti_in_vendita': len(prodotti), 'fermi': fermi, 'da_leggere': da_leggere,
            'allegato_III': {'prodotti': len(limiti), 'voci': sum(len(v) for v in limiti.values())}, 'sotto_esame': esame}


def main():
    prima = json.loads(OUT.read_text()) if OUT.exists() else {}
    try:
        II, agg_II = allegato('II')
        III, agg_III = allegato('III')
    except Exception as e:                                   # noqa: BLE001 — la rete o CosIng: si tengono i fermi di prima
        print(f'CosIng non risponde ({type(e).__name__}): tengo i fermi della settimana prima')
        return 0
    esito = {'data': date.today().isoformat(), 'allegato_II': agg_II, 'allegato_III_aggiornato': agg_III,
             'voci_allegato_II': len(II), 'voci_allegato_III': len(III), **controlla(II, III)}
    OUT.write_text(json.dumps(esito, ensure_ascii=False, indent=1))
    nuovi_fermi = sorted(set(esito['fermi']) - set(prima.get('fermi', {})))
    nuovi_leggere = sorted(set(esito['da_leggere']) - set(prima.get('da_leggere', {})))
    print(f"ingredienti UE ({agg_II}): {esito['prodotti_con_inci']} prodotti con INCI su {esito['prodotti_in_vendita']}; "
          f"fermi {len(esito['fermi'])} (nuovi {len(nuovi_fermi)}), da leggere {len(esito['da_leggere'])} (nuovi {len(nuovi_leggere)}), "
          f"sotto esame {len(esito['sotto_esame'])}, con voci dell'allegato III {esito['allegato_III']['prodotti']}")
    if (nuovi_fermi or nuovi_leggere) and '--senza-segnalazione' not in sys.argv:
        righe = [f"FERMO {pid}: {esito['fermi'][pid]['prodotto']} · {', '.join(esito['fermi'][pid]['voci'])}" for pid in nuovi_fermi]
        righe += [f"DA LEGGERE {pid}: {esito['da_leggere'][pid]['prodotto']} · {', '.join(esito['da_leggere'][pid]['voci'])}" for pid in nuovi_leggere]
        try:
            sys.path.insert(0, str(R / 'scripts' / 'admin'))
            from d1 import sql, L
            sql("INSERT INTO segnalazioni (agente, gravita, titolo, dettaglio, proposta) VALUES ('ingredienti-ue', "
                f"{L('alta' if nuovi_fermi else 'media')}, "
                f"{L(f'Ingredienti UE: {len(nuovi_fermi)} prodotti fermi e {len(nuovi_leggere)} da leggere (CosIng, {agg_II})')}, "
                f"{L(chr(10).join(righe)[:3500])}, "
                f"{L('I fermi escono dal catalogo al prossimo giro. Per ognuno: guardare l INCI attuale del produttore; se e vecchio, correggerlo con un arricchimento approvato, se no metterlo in esclusi.json. I da leggere sono voci con condizioni (raffinazione, nano, soglie): restano, da guardare.')})")
        except Exception as e:                               # noqa: BLE001
            print('segnalazione non scritta:', e)
    return 0


if __name__ == '__main__':
    esito = main()
    # 26/12/2026 (scelta 192 del PO): subito dopo, i richiami europei dei cosmetici contro il catalogo
    import subprocess
    subprocess.run([sys.executable, str(QUI / 'richiami_ue.py'), *[a for a in sys.argv[1:] if a == '--senza-segnalazione']], timeout=600, check=False)
    sys.exit(esito)
