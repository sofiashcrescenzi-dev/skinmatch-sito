"""LA MAIL AI MARCHI DALLA CASELLA ZOHO (14/11/2026, Federico: «vorrei scrivere dalla mail agoranomos.cloud, ho quella
skinmatch@agoranomos.cloud su zoho mail»).

Il testo è uno solo, src/data/mail-marche.json (lo stesso dell'admin › Marche). Gli indirizzi stanno in D1
`marche_studio`. La casella e la password per le app si leggono da ~/.skinmatch-segreti.env, mai stampate:

    ZOHO_LOGIN=indirizzo-principale@agoranomos.cloud   # la casella vera: con questo si entra in IMAP/SMTP
    ZOHO_MAIL=info@skinmatch.it                         # il mittente: può essere un alias della casella
    ZOHO_PASSWORD_APP=...        # Zoho › Account › Sicurezza › Password specifiche per app, dell'account principale

    python3 scripts/admin/mail_marche.py prova                  # entra in IMAP e SMTP, non manda niente
    python3 scripts/admin/mail_marche.py elenco [--gruppo G]    # chi riceverebbe la mail, con la lingua
    python3 scripts/admin/mail_marche.py bozze  [--gruppo G] [--marche 3,7] [--max 25] [--sostituisci]
        # mette le mail nella cartella Bozze di Zoho: Federico le rilegge e le manda da lì
    python3 scripts/admin/mail_marche.py invia  --marche 3,7 [--max 25] --si
        # le manda davvero (solo col sì di Federico) e segna «Contattata» con la data, come il pulsante dell'admin

Il dominio agoranomos.cloud ha la posta su Zoho Europa (MX mx.zoho.eu, SPF include:zohomail.eu, DKIM «zmail»).
Le caselle di un dominio usano imappro/smtppro; se la prova fallisce si tenta anche imap/smtp.
"""
import argparse
import imaplib
import json
import re
import smtplib
import ssl
import sys
import time
from datetime import date
from email.message import EmailMessage
from email.utils import formataddr, make_msgid, formatdate
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from d1 import sql, L  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
MAIL = json.loads((REPO / 'src/data/mail-marche.json').read_text())
SEGRETI = Path.home() / '.skinmatch-segreti.env'
SERVER = [('imappro.zoho.eu', 'smtppro.zoho.eu'), ('imap.zoho.eu', 'smtp.zoho.eu')]
NOME = 'Federico Greco · Skinmatch'
PAUSA = 45  # secondi fra un invio e l'altro: una casella nuova che manda a raffica finisce nello spam
GIA_SCRITTE = ('contattata', 'risposto', 'nel_catalogo', 'rimandata', 'scartata')   # 14/12/2026: «decisa» non c'è più
GIA_DENTRO = ('Nel catalogo', 'Dai negozi del catalogo')


def segreti():
    env = {}
    if SEGRETI.exists():
        for riga in SEGRETI.read_text().splitlines():
            m = re.match(r'\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)', riga)
            if m:
                env[m.group(1)] = m.group(2).strip().strip('"\'')
    if not env.get('ZOHO_MAIL') or not env.get('ZOHO_PASSWORD_APP'):
        sys.exit('Mancano ZOHO_MAIL e ZOHO_PASSWORD_APP in ~/.skinmatch-segreti.env (vedi il commento in testa).')
    # skinmatch@agoranomos.cloud è un alias (14/11/2026): si entra con la casella principale, si scrive come l'alias
    return env.get('ZOHO_LOGIN') or env['ZOHO_MAIL'], env['ZOHO_MAIL'], env['ZOHO_PASSWORD_APP']


# stessa regola dell'admin (Marche.tsx, italiana): sito o email italiani, oppure origine italiana
def italiana(m):
    # le IT-beauty sono italiane anche col sito .com (14/12/2026: LeLang, Milanesi, Reizia, Skean)
    return bool(m.get('gruppo') == 'IT-beauty' or re.search(r'\.it(/|$)|/it([-/]|$)', m.get('sito') or '', re.I) or re.search(r'\.it$', m.get('email') or '', re.I)
                or re.search(r'itali', m.get('origine') or '', re.I))


def testo(m):
    t = MAIL['it'] if italiana(m) else MAIL['en']
    metti = lambda x: x.replace('{marca}', m['marca'])
    catalogo = metti(t['gia'] if m['gruppo'] in GIA_DENTRO or m.get('stato') == 'nel_catalogo' else t['nuova'])
    corpo = '\n'.join(catalogo if r == '{catalogo}' else metti(r) for r in t['righe'])
    return metti(t['oggetto']), corpo, 'it' if t is MAIL['it'] else 'en'


def primo_indirizzo(email):
    trovati = re.findall(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+', email or '')
    return trovati[0] if trovati else None


def messaggio(m, da):
    oggetto, corpo, _ = testo(m)
    msg = EmailMessage()
    msg['From'] = formataddr((NOME, da))
    msg['To'] = primo_indirizzo(m['email'])
    msg['Subject'] = oggetto
    msg['Date'] = formatdate(localtime=True)
    msg['Message-ID'] = make_msgid(domain=da.split('@')[1])
    msg.set_content(corpo)
    return msg


def scelte(args):
    righe = sql("SELECT * FROM marche_studio WHERE email IS NOT NULL AND email <> '' ORDER BY gruppo, marca")
    if args.marche:
        ids = {int(x) for x in args.marche.split(',')}
        righe = [m for m in righe if m['id'] in ids]
    else:
        # ⚠️ SOLO LE MARCHE DA CONTATTARE (20/11/2026): prima entravano tutte quelle con un'email non ancora scritte,
        # anche quelle «da studiare» o che lo studio di Zeno consiglia di non contattare
        righe = [m for m in righe if (m.get('stato') or '') == 'da_contattare']
    if args.gruppo:
        righe = [m for m in righe if m['gruppo'] == args.gruppo]
    # niente PEC (una mail normale verso una PEC di solito torna indietro: Bioderma) e un indirizzo una volta sola
    # (Cantabria Labs e Heliocare scrivono allo stesso servizio clienti): 14/11/2026
    # ⚠️ PIU MARCHE, UN INDIRIZZO (20/11/2026): La Roche-Posay, CeraVe, Vichy e SkinCeuticals scrivono tutte alla stampa
    # di L'Oréal Italia. Una mail sola, che le nomina tutte: «CeraVe, La Roche-Posay, SkinCeuticals e Vichy».
    per, ordine = {}, []
    for m in righe:
        a = (primo_indirizzo(m['email']) or '').lower()
        if not a or re.search(r'@(pec\.|legalmail\.|postacert\.)|\.pec\.', a):
            continue
        if a not in per:
            per[a] = []
            ordine.append(a)
        per[a].append(m)
    tenute = []
    for a in ordine:
        gruppo = per[a]
        m = dict(gruppo[0])
        m['_ids'] = [int(x['id']) for x in gruppo]
        if len(gruppo) > 1:
            nomi = sorted({x['marca'] for x in gruppo})
            m['marca'] = ', '.join(nomi[:-1]) + ' e ' + nomi[-1]
            if any(x['gruppo'] in GIA_DENTRO for x in gruppo):
                m['gruppo'] = 'Dai negozi del catalogo'
        tenute.append(m)
    return tenute[: args.max] if args.max else tenute


def entra_imap(da, pw):
    ultimo = None
    for imap, smtp in SERVER:
        try:
            c = imaplib.IMAP4_SSL(imap, 993)
            c.login(da, pw)
            return c, smtp
        except Exception as e:  # noqa: BLE001
            ultimo = e
    sys.exit(f'IMAP non entra ({type(ultimo).__name__}): controlla la password per le app e che l\'accesso IMAP sia attivo in Zoho.')


def cartella_bozze(c):
    _, caselle = c.list()
    for x in caselle or []:
        r = x.decode(errors='replace')
        if '\\Drafts' in r or re.search(r'"(Drafts|Bozze)"\s*$', r):
            return r.rsplit(' ', 1)[-1].strip('"')
    return 'Drafts'


def main():
    a = argparse.ArgumentParser()
    a.add_argument('azione', choices=['prova', 'elenco', 'bozze', 'invia'])
    a.add_argument('--gruppo')
    a.add_argument('--marche')
    a.add_argument('--max', type=int, default=25)
    a.add_argument('--si', action='store_true', help='per «invia»: il sì di Federico')
    a.add_argument('--sostituisci', action='store_true', help='per «bozze»: prima toglie la bozza vecchia mandata dall\'alias allo stesso indirizzo')
    args = a.parse_args()

    if args.azione == 'elenco':
        righe = scelte(args)
        for m in righe:
            print(f"{m['id']:>4}  {testo(m)[2]}  {m['gruppo'][:24]:<24}  {m['marca'][:28]:<28}  {primo_indirizzo(m['email'])}")
        print(f'{len(righe)} marche.')
        return

    accesso, da, pw = segreti()
    if args.azione == 'prova':
        # IMAP serve solo per le bozze; l'invio passa da SMTP (14/11/2026: IMAP era spento sull'account)
        try:
            c, smtp_host = entra_imap(accesso, pw)
            bozze = cartella_bozze(c)
            c.logout()
            stato_imap = f'IMAP ok, cartella delle bozze «{bozze}»'
        except SystemExit as e:
            smtp_host, stato_imap = SERVER[0][1], f'IMAP no: {e}'
        with smtplib.SMTP_SSL(smtp_host, 465, context=ssl.create_default_context()) as s:
            s.login(accesso, pw)
        print(f'Zoho: SMTP ok ({smtp_host}), si scrive come {da}. {stato_imap}. Nessuna mail mandata.')
        return

    righe = scelte(args)
    if not righe:
        print('Nessuna marca da scrivere con questi filtri.')
        return

    if args.azione == 'bozze':
        c, _ = entra_imap(accesso, pw)
        bozze = cartella_bozze(c)
        c.select(bozze)
        tolte = 0
        for m in righe:
            if args.sostituisci:
                # solo le bozze scritte dall'alias a quell'indirizzo: le altre (di Federico, di PadelMate) non si toccano
                _, trovate = c.search(None, 'FROM', da, 'TO', primo_indirizzo(m['email']))
                for n in (trovate[0].split() if trovate and trovate[0] else []):
                    c.store(n, '+FLAGS', '\\Deleted'); tolte += 1
                c.expunge()
            c.append(bozze, '(\\Draft)', imaplib.Time2Internaldate(time.time()), messaggio(m, da).as_bytes())
            print(f"bozza: {m['marca']} → {primo_indirizzo(m['email'])}")
        c.logout()
        print(f'{len(righe)} bozze in «{bozze}»{f", {tolte} vecchie tolte" if args.sostituisci else ""}. Si rileggono e si mandano da Zoho; poi «Contattata» in admin › Marche.')
        return

    if not args.si or not args.marche:
        sys.exit('«invia» manda davvero: servono --marche con gli id scelti e --si (il sì di Federico).')
    oggi = date.today().strftime('%d/%m/%Y')

    # ⚠️ UNA CONNESSIONE PER MAIL (20/11/2026): tenendone aperta una sola per tutto l'invio, dopo 24 mail in 18 minuti
    # Zoho l'ha chiusa («Connection unexpectedly closed») e le altre non sono partite. Ora si entra per ogni mail,
    # e se la connessione cade si riprova una volta dopo un minuto.
    def manda(msg):
        for tentativo in (1, 2):
            try:
                with smtplib.SMTP_SSL(SERVER[0][1], 465, context=ssl.create_default_context(), timeout=60) as s:
                    s.login(accesso, pw)
                    s.send_message(msg)
                return
            except (smtplib.SMTPServerDisconnected, smtplib.SMTPConnectError, OSError):
                if tentativo == 2:
                    raise
                time.sleep(60)

    if True:
        for i, m in enumerate(righe):
            if i:
                time.sleep(PAUSA)
            manda(messaggio(m, da))
            nota = ((m.get('note') or '') + '\n' if m.get('note') else '') + f'Scritta il {oggi} da {da}.'
            for i_m in m.get('_ids') or [int(m['id'])]:   # tutte le marche dello stesso indirizzo
                sql(f"UPDATE marche_studio SET stato='contattata', note={L(nota)}, aggiornato_il=datetime('now') WHERE id={i_m}")
            print(f"mandata: {m['marca']} → {primo_indirizzo(m['email'])}")
    print(f'{len(righe)} mail mandate e segnate «Contattata».')


if __name__ == '__main__':
    main()
