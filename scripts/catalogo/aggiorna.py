#!/usr/bin/env python3
"""L'AGGIORNAMENTO DEL CATALOGO, ogni mattina nel turno di Jarvis (zero token).

1. il feed di Liki24: se c'è FEED_LIKI24 in ~/.skinmatch-segreti.env lo riscarica (prezzi e disponibilità
   nuovi), se no usa l'ultima copia in feeds-out/liki24.csv;
2. le schede con l'arricchimento (Open Beauty Facts, stesso prodotto in altro formato, INCI approvati in admin),
   e quelle degli altri negozi attivi in admin (Farmaself, Beautycos), che completano Liki24: entrano solo i prodotti
   scelti dal PO, e lo stesso prodotto passa al negozio nuovo solo se costa almeno il 10% in meno;
3. la selezione per il sito (src/data/prodotti.json) e la lista di lavoro per Zeno;
4. i clic degli ultimi 90 giorni per prodotto (l'ordine «Più scelti» del catalogo);
5. se qualcosa è cambiato, mette in coda la pubblicazione (la esegue scripts/admin/pubblica.py).
"""
import hashlib, json, subprocess, sys, urllib.request
from pathlib import Path

R = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
import fonti

# ⚠️ PRIMA IL CODICE DI OGGI (26/12/2026). La cartella del Mac resta indietro quando si pubblica da un'altra copia: il 26/12 era 31
# commit indietro, e il giro avrebbe rifatto il catalogo senza i prodotti entrati nella notte. Si scarica GitHub (solo in avanti, mai
# forzando) e, se qualcosa è cambiato, il giro riparte col codice nuovo. Se GitHub non risponde si va avanti con quello che c'è.
if '--codice-fresco' not in sys.argv:
    import os
    testa = lambda: subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=R, capture_output=True, text=True).stdout.strip()
    c, era = ['git', '-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'], testa()
    try:
        subprocess.run([*c, 'fetch', '-q', 'origin', 'main'], cwd=R, timeout=120, check=True, capture_output=True)
        m = subprocess.run(['git', 'merge', '--ff-only', 'origin/main'], cwd=R, timeout=60, capture_output=True, text=True)
        print('codice: ' + ('già quello di oggi' if era == testa() else f'aggiornato da {era[:7]} a {testa()[:7]}') if not m.returncode else f'⚠️ codice non aggiornato: {m.stderr.strip()[-200:]}')
    except Exception as e:  # noqa: BLE001
        print(f'⚠️ GitHub non risponde ({type(e).__name__}): uso il codice che c\'è')
    if testa() != era:
        os.execv(sys.executable, [sys.executable, *sys.argv, '--codice-fresco'])

# ⚠️ I CODICI SCONTO, OGNI MATTINA (26/12/2026, il PO: «abbiamo tutte le promo attive aggiornate su tutti i siti?»): codici.py li
# legge dalle reti e li scrive in admin › Negozi; se cambiano, si pubblica anche a catalogo fermo. Se si rompe, il giro continua.
try:
    r = subprocess.run([sys.executable, str(Path(__file__).parent / 'codici.py'), '--scrivi'], capture_output=True, text=True, cwd=R, timeout=600)
    codici_nuovi = not r.returncode and 'Salvato in admin' in r.stdout
    print('codici sconto: ' + (f'non letti ({r.stderr.strip()[-200:]})' if r.returncode else 'cambiati' if codici_nuovi else 'gli stessi di ieri'))
except subprocess.TimeoutExpired:
    codici_nuovi = False
    print('codici sconto: le reti non rispondono, restano quelli di ieri')

feed = R / 'feeds-out' / 'liki24.csv'
url = fonti.segreto('FEED_LIKI24')
if url:
    try:
        feed.write_text(fonti._testo(url))
        print('feed Liki24 aggiornato')
    except Exception as e:
        print('feed Liki24 non scaricato, uso la copia:', type(e).__name__)
FILE = [R / 'src/data' / n for n in ('prodotti.json', 'schede.json', 'clic.json', 'esauriti.json', 'tipologie.json', 'allergeni.json')]
# i file che il giro scrive e registra (4/12/2026: anche le pagine esaurite, il registro degli indirizzi e l'archivio degli usciti)
GENERATI = ['src/data/prodotti.json', 'src/data/schede.json', 'src/data/clic.json', 'src/data/indirizzi-vecchi.json', 'src/data/esauriti.json', 'src/data/indirizzi-registro.json', 'src/data/prodotti-usciti.json',
            # 18/12/2026 (T4, sì del PO): le tipologie, rifatte dopo la selezione
            'src/data/tipologie.json',
            # 25/12/2026: le sostanze delle allergie accertate, per la domanda del test
            'src/data/allergeni.json',
            # 26/12/2026: le scelte delle sitemap (scripts/mappe.py)
            'src/data/mappe.json',
            # 1/1/2027: id del prodotto → codice Amazon (solo il codice, mai il prezzo)
            'src/data/amazon.json']
impronta = lambda: hashlib.md5(b''.join(f.read_bytes() for f in FILE if f.exists())).hexdigest()
prima = impronta()
subprocess.run([sys.executable, str(Path(__file__).parent / 'clic.py')], cwd=R)
# ⚠️ I PREZZI DI AMAZON PRIMA DI TUTTO (1/1/2027): valgono 24 ore e questo giro dura due ore. Riletti solo in fondo, ogni giorno
# sarebbero spariti dal sito per un pezzo. In fondo si cercano i codici nuovi.
try:
    subprocess.run([sys.executable, str(Path(__file__).parent / 'amazon.py'), '--solo-rinfresco'], cwd=R, timeout=900)
except subprocess.TimeoutExpired:
    print('amazon: rinfresco troppo lungo, si riprende in fondo al giro')
# ⚠️ I PREZZI LETTI SULLE PAGINE, DENTRO QUESTO GIRO (7/11/2026, il PO: «si attiva il giro e tutti gli altri lavori per
# rendere il catalogo sempre aggiornato»). Il turno a parte per Farmaself non è mai esistito (niente launchd nuovi):
# i prezzi letti il 2/11 scadevano il 10/11 e il sito tornava ai prezzi del feed, sbagliati del 13-15%. Ora, se l'ultima
# lettura di un negozio è più vecchia di OGNI giorni (o non c'è), la si rifà qui, prima delle schede: Farmaself ogni 6
# giorni (vale fonti.FARMASELF_VALIDI = 8), Clubfarma ogni 30 (vale fonti.PREZZI_VALIDI = 40; il turno del primo del
# mese resta, questo copre il Mac spento quel giorno). Una lettura fallita non ferma il catalogo.
from datetime import date
OGNI = {'farmaself': 6, 'clubfarma': 30}
for negozio, ogni in OGNI.items():
    f = R / 'feeds-out' / f'prezzi-{negozio}.json'
    try:
        ultima = max(date.fromisoformat(x['il']) for x in json.loads(f.read_text()).values())
        eta = (date.today() - ultima).days
    except Exception:
        eta = None
    if eta is not None and eta < ogni:
        continue
    print(f'prezzi {negozio}: ultima lettura {"mai" if eta is None else f"di {eta} giorni fa"}, rileggo le pagine')
    r = subprocess.run([sys.executable, str(Path(__file__).parent / 'prezzi_pagine.py'), negozio], capture_output=True, text=True, cwd=R)
    print((r.stdout.strip() or r.stderr.strip()[-300:]) or f'prezzi {negozio}: uscita {r.returncode}')
# gli altri negozi attivi in admin (oggi Farmaself) completano Liki24: stesso giro, il loro feed e le loro schede
altri = []
for n in json.loads((R / 'src/data/negozi.json').read_text())['negozi']:
    if n['id'] == 'liki24' or not n['attivo']:
        continue
    if n['id'] == 'amazon':  # non ha un feed: i prodotti scelti stanno in amazon-scelti.json
        altri.append(['schede.py', 'amazon', '--arricchisci'])
        continue
    url_n, file_n = fonti.segreto(f"FEED_{n['id'].upper()}"), R / 'feeds-out' / f"{n['id']}.raw"
    if url_n:
        try:
            file_n.write_bytes(fonti._testo(url_n).encode('utf-8'))
            print(f"feed {n['nome']} aggiornato")
        except Exception as e:
            print(f"feed {n['nome']} non scaricato, uso la copia:", type(e).__name__)
    if file_n.exists():
        altri.append(['schede.py', n['id'], '--file', str(file_n), '--arricchisci'])  # anche qui gli INCI approvati in admin
# le esclusioni e gli attivi gia sbagliati una volta (prova_esclusi.py, prova_attivi.py, 5/12/2026), e i cosmetici finiti
# fra gli integratori (prova_passaggi.py, 13/12/2026), e i titoli doppi o lunghi (prova_titoli.py, 19/12/2026, scelta 124 del
# PO), e le ricariche e i solari con un'altra protezione che facevano il prezzo di un altro prodotto (prova_offerte.py,
# 26/12/2026): se uno torna sbagliato il catalogo non si rifa
for prova in ('prova_esclusi.py', 'prova_attivi.py', 'prova_passaggi.py', 'prova_titoli.py', 'prova_offerte.py', 'prova_arricchimenti.py'):
    pe = subprocess.run([sys.executable, str(Path(__file__).parent / prova)], capture_output=True, text=True, cwd=R)
    if pe.returncode:
        sys.exit(f'{prova}: ' + (pe.stdout + pe.stderr)[-600:])
for cmd in (['schede.py', 'liki24', '--file', str(feed), '--arricchisci'], *altri, ['al_sito.py', 'liki24'], ['al_sito.py', 'liki24', '--lista']):
    r = subprocess.run([sys.executable, str(Path(__file__).parent / cmd[0]), *cmd[1:]], capture_output=True, text=True, cwd=R)
    if r.returncode:
        sys.exit(f'{cmd[0]}: {r.stderr[-800:]}')
# ⚠️ AMAZON (1/1/2027, il PO: «Integra amazon»): i prezzi di oggi in D1, al massimo 24 ore, e i codici nuovi cercati per codice a
# barre. Mai in un file del repository. Se l'API si chiude il giro va avanti: i prezzi scadono da soli e restano gli altri negozi.
try:
    r = subprocess.run([sys.executable, str(Path(__file__).parent / 'amazon.py'), '--chiamate', '500'], capture_output=True, text=True, cwd=R, timeout=1500)
    print((r.stdout.strip().splitlines() or [r.stderr[-300:]])[-1])
except subprocess.TimeoutExpired:
    print('amazon: il giro dura troppo, si riprende domani')
# ⚠️ LE TIPOLOGIE OGNI MATTINA (18/12/2026, T4, il PO: «si»): dopo la selezione, tipologie.py rilegge ogni prodotto (titolo
# del negozio, INCI, e la descrizione dai feed di feeds-out) e riscrive src/data/tipologie.json solo se cambia qualcosa.
# Se si rompe, il catalogo va avanti con le tipologie di ieri: un prodotto nuovo resta solo senza sottotipo.
r = subprocess.run([sys.executable, str(Path(__file__).parent / 'tipologie.py'), '--dai-feed', str(R / 'feeds-out')], capture_output=True, text=True, cwd=R)
print(r.stdout.splitlines()[0] if not r.returncode and r.stdout else f'tipologie non rifatte: {r.stderr[-300:]}')
# ⚠️ LE SOSTANZE DELLE ALLERGIE (25/12/2026): dalle schede appena rifatte, per chi nel test ha un'allergia accertata. Un prodotto nuovo
# che non c'è ancora nel file vale come «non si sa» e a quella persona non si propone.
r = subprocess.run([sys.executable, str(Path(__file__).parent / 'allergeni.py')], capture_output=True, text=True, cwd=R)
print(r.stdout.splitlines()[0] if not r.returncode and r.stdout else f'allergeni non rifatti: {r.stderr[-300:]}')
# ⚠️ LE CARD «COZY» (20/12/2026, scelte 149 e 15 del PO): al_sito.py riscrive prodotti.json da capo, lo scontorno
# rimette in ogni prodotto la tinta e il modo della card (foto_scontorni.py: guarda con Apple Vision solo le foto nuove,
# entro 15 minuti). Se non va, il giro continua: senza tinta la card posa la foto sulla carnagione della categoria.
r = subprocess.run([sys.executable, str(Path(__file__).parent / 'foto_scontorni.py'), '--minuti', '15',
                    '--base', '/immagini/sc/', '--copia-in', 'public/immagini/sc'], capture_output=True, text=True, cwd=R)
if r.returncode:
    print('card cozy, scontorno non fatto:', (r.stdout + r.stderr)[-300:])
else:
    print('\n'.join(l for l in r.stdout.splitlines() if l.startswith(('ATTENZIONE', 'nel catalogo'))))
dopo = impronta()
# ⚠️ IL GUARDIANO FERMA IL GIRO (4/12/2026, Federico: «il guardiano deve fermare il giro se qualcosa sfugge»). Prima di
# registrare il catalogo nuovo girano i guardiani (scripts/guardiani.ts): se una regola del catalogo blocca (codici a
# barre doppi, offerte fuori ordine o da negozi sotto il 3,2%, esauriti sull'indirizzo di un prodotto vivo, indirizzi
# passati a un altro prodotto, sitemap con doppioni, carrelli sbagliati, prodotti fuori dai test nei risultati) i file
# tornano quelli di ieri, niente si pubblica e resta una segnalazione in admin › Squadra.
CATALOGO_REGOLE = ('codice a barre', 'offert', 'esaurit', 'indirizz', 'sitemap', 'carrell', 'fuori dai test', 'negozi attivi', 'prodotti senza pagina', 'prodotti non sicuri')
if prima != dopo:
    g = subprocess.run(['npx', 'tsx', 'scripts/guardiani.ts'], capture_output=True, text=True, cwd=R)
    fermi = [l.strip() for l in g.stdout.splitlines() if '✗' in l and any(x in l for x in CATALOGO_REGOLE)]
    if fermi:
        subprocess.run(['git', 'checkout', '--', *[f for f in GENERATI if subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=R, capture_output=True).returncode == 0]], cwd=R)
        try:
            sys.path.insert(0, str(R / 'scripts' / 'admin'))
            from d1 import sql, L
            sql(f"INSERT INTO segnalazioni (agente, gravita, titolo, dettaglio, proposta) VALUES ('guardiani', 'alta', "
                f"{L('Il catalogo del mattino è fermo: ' + fermi[0][:120])}, {L(chr(10).join(fermi)[:3000])}, {L('Il sito resta col catalogo di ieri: correggere e rilanciare il giro.')})")
        except Exception as e:  # noqa: BLE001
            print('segnalazione non scritta:', e)
        sys.exit('guardiani: catalogo fermo · ' + ' | '.join(fermi)[:600])
if prima != dopo or codici_nuovi:
    sys.path.insert(0, str(R / 'scripts' / 'admin'))
    from d1 import sql
    # ⚠️ DAL 20/11/2026 LA PUBBLICAZIONE GIRA SU GITHUB (.github/workflows/redazione.yml), che non vede i file di questo
    # Mac: il catalogo nuovo si registra e si spinge qui (solo i file che genera il catalogo, più le foto nuove), poi
    # si mette in coda e si chiama il flusso, che pubblica come per «Pubblica» dall'admin.
    git = lambda *a: subprocess.run(['git', *a], cwd=R, capture_output=True, text=True)
    # le scelte delle sitemap e le date vere delle schede (scripts/mappe.py): se non riesce restano quelle di ieri
    venv = Path.home() / '.venv-gsc' / 'bin' / 'python'
    subprocess.run([str(venv) if venv.exists() else sys.executable, str(R / 'scripts' / 'mappe.py')], cwd=R, check=False, timeout=900)
    git('add', '--', *[f for f in GENERATI if (R / f).exists()], 'public/immagini', 'media')
    if (R / 'scripts' / 'catalogo' / 'foto-scontorni.json').exists():  # l'indice delle foto gia guardate dallo scontorno
        git('add', '--', 'scripts/catalogo/foto-scontorni.json')
    if git('diff', '--cached', '--quiet').returncode:
        git('commit', '-q', '-m', 'Catalogo e foto aggiornati\n\nRedazione Skinmatch\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>')
        git('pull', '--rebase', '--autostash', '--quiet')
        p = git('push', '--quiet')
        print('catalogo spinto su GitHub' if not p.returncode else f'push non riuscito: {p.stderr[-300:]}')
    sql(f"INSERT INTO pubblicazioni (chi, cosa) VALUES ('jarvis', '{'catalogo aggiornato dal feed' if prima != dopo else 'codici sconto aggiornati dalle reti'}')")
    # ⚠️ L'ACCOUNT GIUSTO (24/11/2026): l'account attivo di gh sul Mac è quello di PadelMate, che il repository di Sofia
    # non lo vede. Il flusso si chiama con l'account di Federico (Kalegtros, collaboratore del repository).
    import os
    tok = subprocess.run(['gh', 'auth', 'token', '-u', 'Kalegtros'], capture_output=True, text=True).stdout.strip()
    d = subprocess.run(['gh', 'api', '-X', 'POST', 'repos/sofiashcrescenzi-dev/skinmatch-sito/dispatches', '-f', 'event_type=pubblica'],
                       capture_output=True, text=True, env={**os.environ, **({'GH_TOKEN': tok} if tok else {})})
    print(('catalogo cambiato' if prima != dopo else 'codici cambiati') + ': pubblicazione in coda' + (' e flusso avviato' if not d.returncode else f' (flusso non avviato: {d.stderr[-200:]})'))
else:
    print('catalogo invariato')
