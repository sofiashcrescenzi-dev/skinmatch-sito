"""IL BOT TELEGRAM DEI PROMEMORIA (5/12/2026, Federico: «metti la possibilità di inserire numero di telefono per invii su
telegram tramite un bot»). Il bot lo crea Federico con BotFather; questo script lo collega al Worker di skinmatch.it.

Prima (Federico, una volta):
  1. Telegram › @BotFather › /newbot · nome: Skinmatch · username: SkinmatchItBot (se è preso: skinmatch_it_bot)
  2. il token che BotFather risponde va in un file leggibile solo da te:
       printf '%s' 'IL_TOKEN' > ~/.skinmatch-telegram-bot.token && chmod 600 ~/.skinmatch-telegram-bot.token

Poi:
  python3 scripts/utenti/telegram.py collega   # segreti nel Worker, webhook su https://skinmatch.it/api/telegram, comandi
  python3 scripts/utenti/telegram.py stato     # chi è il bot e com'è il webhook (niente token a schermo)

Nel Worker finiscono tre segreti: TELEGRAM_UTENTI_TOKEN, TELEGRAM_UTENTI_SEGRETO (Telegram lo rimanda in ogni chiamata
al webhook: chi non lo ha non entra) e TELEGRAM_BOT (lo username, per il link t.me/<bot>?start=<codice>).
Il bot degli avvisi dell'admin (TELEGRAM_BOT_TOKEN) è un altro e non si tocca.
"""
import json
import secrets
import subprocess
import sys
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
FILE = Path.home() / '.skinmatch-telegram-bot.token'
WEBHOOK = 'https://skinmatch.it/api/telegram'


def token():
    if not FILE.exists():
        sys.exit(f'Manca {FILE}: crea il bot con BotFather e salva lì il token (vedi in testa a questo file).')
    if FILE.stat().st_mode & 0o077:
        sys.exit(f'{FILE} è leggibile da altri: chmod 600 {FILE}')
    return FILE.read_text().strip()


def api(metodo, dati=None):
    req = urllib.request.Request(f'https://api.telegram.org/bot{token()}/{metodo}', data=json.dumps(dati or {}).encode(),
                                 headers={'content-type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        j = json.load(r)
    if not j.get('ok'):
        sys.exit(f'Telegram {metodo}: {j.get("description")}')
    return j['result']


def segreto(nome, valore):
    r = subprocess.run(['npx', 'wrangler', 'secret', 'put', nome], cwd=REPO, input=valore, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f'wrangler secret put {nome}: {(r.stderr or r.stdout)[-300:]}')
    print(f'  segreto {nome}: caricato')


def collega():
    io = api('getMe')
    print(f'Bot: @{io["username"]} ({io["first_name"]})')
    chiave = secrets.token_urlsafe(32)
    segreto('TELEGRAM_UTENTI_TOKEN', token())
    segreto('TELEGRAM_UTENTI_SEGRETO', chiave)
    segreto('TELEGRAM_BOT', io['username'])
    api('setWebhook', {'url': WEBHOOK, 'secret_token': chiave, 'allowed_updates': ['message'], 'drop_pending_updates': True})
    api('setMyCommands', {'commands': [{'command': 'start', 'description': 'Collega il tuo account Skinmatch'},
                                       {'command': 'stop', 'description': 'Non ricevere più messaggi da Skinmatch'}]})
    api('setMyDescription', {'description': 'Il bot di Skinmatch: ti ricorda quando è il momento di rifare il test della pelle. '
                                            'Si collega da skinmatch.it › Il mio Skinmatch.'})
    api('setMyShortDescription', {'short_description': 'I promemoria di Skinmatch per rifare il test della pelle.'})
    print(f'Webhook: {WEBHOOK} · fatto. In Il mio Skinmatch «Collega Telegram» è attivo.')


def stato():
    io = api('getMe')
    w = api('getWebhookInfo')
    print(f'Bot: @{io["username"]} · webhook: {w.get("url") or "nessuno"} · in attesa: {w.get("pending_update_count")} · '
          f'ultimo errore: {w.get("last_error_message") or "nessuno"}')


if __name__ == '__main__':
    {'collega': collega, 'stato': stato}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: sys.exit(__doc__))()
