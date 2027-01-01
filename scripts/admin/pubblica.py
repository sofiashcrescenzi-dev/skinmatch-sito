#!/usr/bin/env python3
"""LA PUBBLICAZIONE DALL'ADMIN DI SKINMATCH: dal database al sito, sul Mac.

Gira ogni quarto d'ora (launchd com.agoranomos.squadra.skinmatch-pubblica) e non costa niente
se non c'è niente da fare. Quando qualcuno ha premuto «Pubblica» nell'admin (tabella
pubblicazioni, stato in_coda), oppure con --approvati se ci sono articoli approvati:

1. git pull; il repository deve essere pulito (si accettano solo foto nuove in public/immagini e media/);
2. scrive src/data/*.json dall'ultima versione salvata nell'admin (test, biotipi, glossario,
   catalogo) e gli articoli approvati in src/data/rivista.json;
3. i biotipi, le categorie o i filtri tolti non lasciano 404: rinvio 301 in public/_redirects;
4. i guardiani (scripts/guardiani.ts): dal 19/11/2026 non fermano più niente (Federico): quello che fermerebbero va
   online lo stesso, finisce nell'esito come «DA CONTROLLARE» e in una segnalazione di admin › Squadra; gli avvisi
   (le persone tipo, dal 23/10) vanno nell'esito come prima;
5. build, commit «Redazione Skinmatch», push, deploy, IndexNow; poi segna tutto come pubblicato.

⚠️ Chi modifica a mano src/data/*.json nel repository li vede riscritti qui: si passa dall'admin.
"""
import argparse
import datetime as dt
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from d1 import L, REPO, ACCOUNT, sql  # noqa: E402

DATI = REPO / 'src' / 'data'
REDIRECTS = REPO / 'public' / '_redirects'
LOCK = REPO / '.pubblica.lock'
FIRMA = '\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
TIPI = ['test', 'biotipi', 'glossario', 'catalogo', 'negozi', 'nozioni', 'chisiamo', 'social']
# scritti da scripts/catalogo/aggiorna.py: la selezione, le schede delle pagine prodotto, i clic
# ⚠️ indirizzi-vecchi.json lo scrive anche aggiorna.py (gli alias degli indirizzi dei prodotti
# rinominati, 16/10): fuori da questo elenco la pubblicazione del catalogo restava «in attesa»
# per sempre (17/10, dalle 8:41).
CATALOGO_GENERATO = ['src/data/prodotti.json', 'src/data/schede.json', 'src/data/clic.json', 'src/data/indirizzi-vecchi.json',
                     # 4/12/2026: le pagine esaurite, il registro degli indirizzi, l'archivio dei prodotti usciti
                     'src/data/esauriti.json', 'src/data/indirizzi-registro.json', 'src/data/prodotti-usciti.json',
                     # 18/12/2026: le tipologie dei prodotti (scripts/catalogo/tipologie.py, nel giro del mattino)
                     'src/data/tipologie.json',
                     # 25/12/2026: le sostanze delle allergie accertate (scripts/catalogo/allergeni.py, nel giro del mattino)
                     'src/data/allergeni.json',
                     # 1/1/2027: id del prodotto → codice Amazon (scripts/catalogo/amazon.py, nel giro del mattino)
                     'src/data/amazon.json']


def run(*cmd, ok=True, **kw):
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, env={**os.environ, 'CLOUDFLARE_ACCOUNT_ID': ACCOUNT}, **kw)
    if ok and r.returncode:
        raise RuntimeError(f"{' '.join(cmd[:3])}: {(r.stderr or r.stdout)[-1500:]}")
    return r


def pulito():
    righe = run('git', 'status', '--porcelain').stdout.splitlines()
    # ⚠️ I DOCUMENTI DI LAVORO NON FERMANO LA PUBBLICAZIONE (7/11/2026: la cartella strategia/ dell'audit, non registrata,
    # ha tenuto in coda il catalogo del mattino per ore). Un file nuovo fuori da quello che la pubblicazione registra
    # (src/data, public, media) non tocca né la build né il commit.
    fuori = lambda r: r.startswith('?? ') and not r[3:].lstrip('"').startswith(('src/', 'public/', 'media/', 'scripts/', 'worker/'))
    sporchi = [r[3:] for r in righe if not fuori(r)]
    # si pubblicano anche le foto nuove di Zeno e la selezione del catalogo (scripts/catalogo/aggiorna.py)
    return [f for f in sporchi if not (f.startswith('public/immagini/') or f.startswith('media/') or f.startswith('"media/') or f in CATALOGO_GENERATO)]


def scrivi(nome, dati, nota):
    f = DATI / f'{nome}.json'
    vecchio = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
    corpo = {k: v for k, v in dati.items() if not k.startswith('_')}
    doc = {'_nota': vecchio.get('_nota', nota), **corpo}
    # ⚠️ LA DATA DEL METODO (7/11/2026, voto l-dossier): test e biotipi portano _versione, il giorno in cui sono cambiati
    # l'ultima volta; il risultato la mostra (src/lib/dati.ts, DATA_METODO). Una pubblicazione che non cambia niente la tiene.
    # Dei biotipi contano solo le regole: un testo o un consiglio del medico corretto non cambia il metodo.
    if nome in ('test', 'biotipi'):
        regole = lambda d: d if nome == 'test' else [[b.get(k) for k in ('id', 'area', 'tipo', 'priorita', 'regole', 'bisogni')] for b in d.get('biotipi', [])]
        prima = {k: v for k, v in vecchio.items() if not k.startswith('_')}
        uguale = regole(prima) == regole(corpo) and vecchio.get('_versione')
        doc = {'_nota': doc['_nota'], '_versione': vecchio.get('_versione') if uguale else dt.date.today().isoformat(), **corpo}
    f.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return vecchio


def foto_persone(dati):
    """LE FOTO DI CHI SIAMO (7/11/2026, d-nome): l'admin le salva nel documento come data URL (ridotte a 640 px); qui
    diventano file in public/immagini, col nome che cambia se cambia la foto, e nel JSON del sito resta il percorso."""
    import base64, hashlib, re
    for p in dati.get('persone', []):
        m = re.match(r'data:image/(webp|jpeg|png);base64,(.+)$', p.get('foto') or '', re.S)
        if not m:
            continue
        grezzo = base64.b64decode(m.group(2))
        nome = f"persona-{re.sub(r'[^a-z0-9-]', '', p['id'])}-{hashlib.sha1(grezzo).hexdigest()[:8]}.{'jpg' if m.group(1) == 'jpeg' else m.group(1)}"
        (REPO / 'public' / 'immagini' / nome).write_bytes(grezzo)
        p['foto'] = f'/immagini/{nome}'
    return dati


SOFIA = 'dr.ssa Sofia Crescenzi'


def contenuti():
    """Il contenuto che Sofia ha letto, per chiave: lo stesso calcolo di src/lib/dati.ts (contenuto*)."""
    test = json.loads((DATI / 'test.json').read_text(encoding='utf-8'))
    bio = json.loads((DATI / 'biotipi.json').read_text(encoding='utf-8'))
    riv = json.loads((DATI / 'rivista.json').read_text(encoding='utf-8'))
    out = {'metodo': f"test {test.get('_versione', '')} · biotipi {bio.get('_versione', '')}"}
    for b in bio.get('biotipi', []):
        out[f"biotipo:{b['id']}"] = '\n'.join([b['titolo'], b['motto'], b['descrizione'], *b.get('caratteristiche', []), *b.get('cerca', []), *b.get('evita', [])])
        if b.get('consiglio_medico'):
            out[f"consiglio:{b['id']}"] = b['consiglio_medico']
    for a in riv.get('articoli', []):
        out[f"articolo:{a['slug']}"] = '\n'.join([a['titolo'], a['sommario'], a['testo']])
    # i cheratolitici della psoriasi (20/12/2026, scelta 30): lo stesso testo di contenutoCheratolitici in src/lib/dati.ts
    ch = DATI / 'cheratolitici.json'
    lista = json.loads(ch.read_text(encoding='utf-8')).get('psoriasica', []) if ch.exists() else []
    if lista:
        out['prodotti:cheratolitici-psoriasi'] = '\n'.join(f"{x['marca']} · {x['nome']} · {x['perche']}" for x in lista)
    return out


def esporta_revisioni():
    """IL REGISTRO SUL SITO (7/11/2026, voto l-revisione): per ogni chiave l'ultima revisione; va online solo se è
    un'approvazione di Sofia e il contenuto è ancora quello che ha letto. Restituisce quante sono."""
    ultime = {}
    for r in sql('SELECT chiave, contenuto, esito, chi, creato_il FROM revisioni ORDER BY id'):
        ultime[r['chiave']] = r
    ora = contenuti()
    valide = {k: {'chi': SOFIA, 'data': r['creato_il'][:10]} for k, r in sorted(ultime.items())
              if r['esito'] == 'approvato' and 'sofia' in (r['chi'] or '').split('@')[0].lower() and ora.get(k) == r['contenuto']}
    f = DATI / 'revisioni.json'
    doc = json.loads(f.read_text(encoding='utf-8'))
    if doc.get('revisioni') != valide:
        doc['revisioni'] = valide
        f.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return len(valide)


def rinvii(vecchi, nuovi, base, verso):
    tolti = sorted(set(vecchi) - set(nuovi))
    if not tolti:
        return []
    righe = REDIRECTS.read_text(encoding='utf-8').splitlines() if REDIRECTS.exists() else ['# Pagine tolte dall\'admin: mai un 404 (scripts/admin/pubblica.py)']
    for t in tolti:
        r = f'{base}/{t} {verso} 301'
        if r not in righe:
            righe.append(r)
    REDIRECTS.write_text('\n'.join(righe) + '\n', encoding='utf-8')
    return tolti


SOCIAL_ULTIMO = Path.home() / '.skinmatch-tiktok.ultimo'


def numeri_social():
    """I numeri di TikTok e Instagram (scripts/admin/social_tiktok.py e social_instagram.py) al massimo ogni 6 ore. Passano da qui perche
    questo giro parte ogni 15 minuti da launchd e non si aggiungono plist nuovi. Un errore non ferma le pubblicazioni."""
    # su GitHub i numeri hanno un giro loro, ogni 6 ore (.github/workflows/redazione.yml, compito «social»)
    if os.environ.get('SKINMATCH_CI'):
        return
    try:
        if SOCIAL_ULTIMO.exists() and dt.datetime.now().timestamp() - SOCIAL_ULTIMO.stat().st_mtime < 6 * 3600:
            return
        SOCIAL_ULTIMO.touch()
        subprocess.run([sys.executable, str(Path(__file__).with_name('social_tiktok.py'))], timeout=300, check=False)
        # e Instagram (20/11/2026, social_instagram.py): stesso giro, stesso intervallo
        subprocess.run([sys.executable, str(Path(__file__).with_name('social_instagram.py'))], timeout=300, check=False)
    except Exception as e:  # noqa: BLE001
        print('numeri social:', e)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--approvati', action='store_true', help='pubblica anche senza richiesta se ci sono articoli approvati')
    a = ap.parse_args()
    numeri_social()

    coda = sql("SELECT id, chi, cosa FROM pubblicazioni WHERE stato = 'in_coda' ORDER BY id")
    approvati = sql("SELECT * FROM articoli WHERE stato = 'approvato' ORDER BY id")
    if not coda and not (a.approvati and approvati):
        return 0
    if not coda:
        coda = sql("INSERT INTO pubblicazioni (chi, cosa) VALUES ('jarvis', 'articoli approvati') RETURNING id, chi, cosa")
    ids = ', '.join(str(c['id']) for c in coda)
    try:
        LOCK.mkdir()
    except FileExistsError:
        print('un\'altra pubblicazione è in corso')
        return 0
    try:
        return pubblica(coda, ids)
    finally:
        LOCK.rmdir()


def pubblica(coda, ids):
    sporchi = pulito()
    if sporchi:
        sql(f"UPDATE pubblicazioni SET esito = {L('In attesa: nel repository ci sono modifiche non ancora salvate (' + ', '.join(sporchi[:3]) + '). Riprovo tra un quarto d’ora.')} WHERE id IN ({ids})")
        print('repository con modifiche locali:', sporchi[:5])
        return 0
    sql(f"UPDATE pubblicazioni SET stato = 'in_corso', esito = NULL WHERE id IN ({ids})")
    prima = run('git', 'rev-parse', 'HEAD').stdout.strip()
    try:
        # il catalogo rigenerato (scripts/catalogo/aggiorna.py) e le foto nuove si registrano prima del pull:
        # con modifiche non registrate il pull si ferma
        run('git', 'add', '--', *[f for f in CATALOGO_GENERATO if (REPO / f).exists()], 'public/immagini', 'media', ok=False)
        catalogo = bool(run('git', 'diff', '--cached', '--quiet', ok=False).returncode)
        if catalogo:
            run('git', 'commit', '-q', '-m', f"Catalogo e foto aggiornati\n\nRedazione Skinmatch{FIRMA}")
        run('git', 'pull', '--rebase', '--quiet')
        if run('git', 'diff', '--name-only', prima, 'HEAD').stdout.count('package'):
            run('npm', 'install', '--no-audit', '--no-fund')
        fatto, docs = (['catalogo e foto'] if catalogo else []), {}
        for tipo in TIPI:
            r = sql(f"SELECT id, dati, pubblicato_il FROM documenti WHERE tipo = {L(tipo)} ORDER BY id DESC LIMIT 1")
            if r and not r[0]['pubblicato_il']:
                docs[tipo] = r[0]['id']
                nuovo = json.loads(r[0]['dati'])
                if tipo == 'chisiamo':
                    nuovo = foto_persone(nuovo)
                vecchio = scrivi(tipo, nuovo, '')
                fatto.append(tipo)
                if tipo == 'biotipi':
                    tolti = rinvii([b['id'] for b in vecchio.get('biotipi', [])], [b['id'] for b in nuovo.get('biotipi', [])], '/biotipi', '/biotipi')
                    if tolti: fatto.append(f'rinvii per {", ".join(tolti)}')
                if tipo == 'catalogo':
                    gv = [x['id'] for x in vecchio.get('categorie', []) + vecchio.get('tag', [])]
                    gn = [x['id'] for x in nuovo.get('categorie', []) + nuovo.get('tag', [])]
                    rinvii(gv, gn, '/catalogo', '/catalogo')
        articoli = sql("SELECT * FROM articoli WHERE stato = 'approvato' ORDER BY id")
        if articoli:
            riv = json.loads((DATI / 'rivista.json').read_text(encoding='utf-8'))
            oggi = dt.date.today().isoformat()
            per_slug = {x['slug']: x for x in riv.get('articoli', [])}
            for x in articoli:
                per_slug[x['slug']] = {
                    'slug': x['slug'], 'titolo': x['titolo'], 'sommario': x['sommario'] or '', 'tipo': x['tipo'] or 'guida', 'testo': x['testo'],
                    'immagine': json.loads(x['immagine'] or '{}') or None, 'prodotti': json.loads(x['prodotti'] or '[]'),
                    'biotipi': json.loads(x['biotipi'] or '[]'), 'termini': json.loads(x['termini'] or '[]'), 'approfondisce': json.loads(x.get('approfondisce') or '[]'),
                    'firma': 'sofia' if x.get('firma') == 'sofia' else 'redazione',
                    'pubblicato_il': per_slug.get(x['slug'], {}).get('pubblicato_il', oggi), **({'aggiornato_il': oggi} if x['slug'] in per_slug else {}),
                }
            riv['articoli'] = sorted(per_slug.values(), key=lambda y: y['pubblicato_il'], reverse=True)
            (DATI / 'rivista.json').write_text(json.dumps(riv, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
            fatto.append(f'{len(articoli)} articoli')
        # le revisioni di Sofia: a ogni pubblicazione, perché un testo cambiato le fa decadere
        if esporta_revisioni():
            fatto.append('revisioni')
        g = run('npx', 'tsx', 'scripts/guardiani.ts', ok=False)
        # ⚠️ I GUARDIANI NON FERMANO PIÙ LE PUBBLICAZIONI DALL'ADMIN (19/11/2026, Federico: «le modifiche devono andare
        # online, che posso fare io da admin; poi tu al massimo fai il controllo dopo e lo tieni come alert da
        # controllare, non che me lo blocchi prima»). Quello che prima fermava ora va nell'esito come «DA CONTROLLARE»
        # e diventa una segnalazione in admin › Squadra, per chi controlla dopo. Si ferma solo ciò che non può andare
        # online per forza: un build che non compila.
        fermi = [l.strip() for l in g.stdout.splitlines() if '✗' in l]
        if g.returncode and fermi:
            try:
                sql(f"INSERT INTO segnalazioni (agente, gravita, titolo, dettaglio, proposta) VALUES ('guardiani', 'alta', "
                    f"{L('Da controllare dopo la pubblicazione: ' + fermi[0][:120])}, {L(chr(10).join(fermi)[:3000])}, "
                    f"{L('È già online: correggere in admin o dirlo a Claude.')})")
            except Exception as e:                                    # noqa: BLE001
                print('segnalazione non scritta:', e)
        # gli avvisi non fermano (23/10/2026): vanno nell'esito, e gli agenti li guardano dopo
        avvisi = [f'DA CONTROLLARE {l}' for l in fermi] + [l.strip() for l in g.stdout.splitlines() if 'AVVISA' in l and ': 0,' not in l]
        run('npx', 'next', 'build')
        run('git', 'add', 'src/data', 'public', 'media')
        if run('git', 'diff', '--cached', '--quiet', ok=False).returncode:
            chi = ', '.join(sorted({c['chi'] or '' for c in coda}))
            run('git', 'commit', '-q', '-m', f"Pubblicazione dall'admin: {', '.join(fatto) or 'foto'}\n\nChiesta da {chi} su skinmatch.it/admin.\n\nRedazione Skinmatch{FIRMA}")
        if run('git', 'rev-list', '--count', '@{u}..HEAD', ok=False).stdout.strip() not in ('', '0'):
            run('git', 'pull', '--rebase', '--quiet')
            run('git', 'push', '--quiet')
        # 20/12/2026: l'account Cloudflare di Skinmatch è su Workers Paid (100.000 file per versione), come gli altri siti:
        # niente resta fuori. Sopra i 95.000 file lo si dice nell'esito, prima che il deploy si fermi.
        nfile = sum(1 for f in (Path(REPO) / 'out').rglob('*') if f.is_file())
        if nfile > 95000:
            avvisi.append(f'DA CONTROLLARE {nfile} file statici: il tetto dei Workers è 100.000 per versione')
        run('npx', 'wrangler', 'deploy')
        run('node', 'scripts/indexnow-ping.js', ok=False)
        prova = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code}', 'https://skinmatch.it/'], capture_output=True, text=True).stdout
        for tipo, i in docs.items():
            sql(f"UPDATE documenti SET pubblicato_il = datetime('now') WHERE id = {i}")
        for x in articoli:
            sql(f"UPDATE articoli SET stato = 'online', pubblicato_il = coalesce(pubblicato_il, datetime('now')) WHERE id = {x['id']}")
        esito = f"Online: {', '.join(fatto) or 'niente di nuovo da scrivere'} (home {prova})." + (
            ' Da guardare: ' + ' | '.join(avvisi)[:900] if avvisi else '')
        sql(f"UPDATE pubblicazioni SET stato = 'fatta', esito = {L(esito)}, fatta_il = datetime('now') WHERE id IN ({ids})")
        print(esito)
        return 0
    except Exception as e:
        run('git', 'checkout', '--', *[f for f in ('src/data/test.json', 'src/data/biotipi.json', 'src/data/glossario.json', 'src/data/catalogo.json', 'src/data/negozi.json', 'src/data/rivista.json', 'src/data/nozioni.json')], ok=False)
        if REDIRECTS.exists():
            run('git', 'checkout', '--', 'public/_redirects', ok=False)
        sql(f"UPDATE pubblicazioni SET stato = 'fallita', esito = {L(str(e)[:1500])}, fatta_il = datetime('now') WHERE id IN ({ids})")
        print('fallita:', e)
        return 1


if __name__ == '__main__':
    sys.exit(main())
