"""IL DATABASE DEGLI ISCRITTI, AGGIORNATO SENZA RIFARLO (5/12/2026, Federico: «va attivato il database per gli account
degli utenti»). Aggiunge a un D1 che esiste già le colonne e le tabelle nuove di scripts/utenti/schema.sql.
Solo aggiunte: niente DROP, niente righe toccate. Si può rilanciare: quello che c'è già si salta.

    python3 scripts/utenti/migra.py skinmatch-utenti --remote               # il sito vero
    python3 scripts/utenti/migra.py skinmatch-utenti-integration --remote --env integration
    python3 scripts/utenti/migra.py skinmatch-utenti --local                # wrangler dev
"""
import json
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SCHEMA = REPO / 'scripts/utenti/schema.sql'
# le colonne arrivate dopo la prima versione (27/11/2026): tabella → [(colonna, definizione)]
COLONNE = {
    'persone': [('password', 'TEXT'), ('password_il', 'TEXT'), ('telegram_chat', 'TEXT'), ('promemoria_canale', "TEXT DEFAULT 'email'"), ('promemoria_il', 'TEXT'), ('stato', "TEXT DEFAULT 'attivo'")],
    'link_email': [('scopo', "TEXT NOT NULL DEFAULT 'entra'"), ('codice', 'TEXT'), ('tentativi', 'INTEGER NOT NULL DEFAULT 0')],
    'sessioni': [('via', 'TEXT')],
    'salone_post': [('fissato', 'INTEGER NOT NULL DEFAULT 0')],   # 6/12/2026: l'introduzione fissata in cima a «Lo chiedo al medico'
}


def d1(db, dove, *argomenti, leggi=True):
    cmd = ['npx', 'wrangler', 'd1', 'execute', db, dove, *(['--json'] if leggi else []), *argomenti]
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f'wrangler: {(r.stderr or r.stdout)[-600:]}')
    # con --file in remoto wrangler stampa anche l'avanzamento del caricamento: lì non si legge il JSON
    return json.loads(r.stdout) if leggi else None


def main():
    if len(sys.argv) < 3 or sys.argv[2] not in ('--remote', '--local'):
        sys.exit(__doc__)
    db, dove, resto = sys.argv[1], sys.argv[2], sys.argv[3:]
    istruzioni = '\n'.join(r.split('--')[0] for r in SCHEMA.read_text().splitlines())
    if 'DROP ' in istruzioni.upper() or 'DELETE ' in istruzioni.upper():
        sys.exit('schema.sql contiene un DROP: fermo tutto.')
    fatte = []
    for tabella, colonne in COLONNE.items():
        info = d1(db, dove, *resto, '--command', f'PRAGMA table_info({tabella})')[0]['results']
        ci_sono = {c['name'] for c in info}
        if not ci_sono:
            continue  # la tabella nasce intera da schema.sql, qui sotto
        for nome, definizione in colonne:
            if nome not in ci_sono:
                d1(db, dove, *resto, '--command', f'ALTER TABLE {tabella} ADD COLUMN {nome} {definizione}')
                fatte.append(f'{tabella}.{nome}')
    # le tabelle e gli indici nuovi: tutto «IF NOT EXISTS»
    d1(db, dove, *resto, '--file', str(SCHEMA), *(['--yes'] if dove == '--remote' else []), leggi=False)
    tabelle = [r['name'] for r in d1(db, dove, *resto, '--command', "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name <> 'sqlite_sequence' ORDER BY name")[0]['results']]
    print(f'{db} ({dove[2:]}): colonne aggiunte {fatte or "nessuna"}; tabelle {", ".join(tabelle)}')


if __name__ == '__main__':
    main()
