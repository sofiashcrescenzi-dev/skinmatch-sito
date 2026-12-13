# Deploy e infrastruttura — skinmatch.it

Documento operativo: com'è ospitato il sito, come si aggiorna e dove sta ogni cosa. Serve a chiunque debba riprendere
il sito senza di noi. Chi entra dove e di chi è ogni account sta nel documento delle utenze condiviso fra Sofia e Federico, fuori dal
repository; le password mai nel repository.

Ultimo aggiornamento: 2026-12-05 (avvisi extra spenti; prima: 2026-11-20, riscritto: la versione di settembre diceva il dominio ancora da collegare).

---

## 1. In breve

- Il sito è un'app **Next.js** esportata come **sito statico** (`next build` con `output: 'export'` → `out/`).
- È ospitato su **Cloudflare** come Worker `skinmatch-sito` (asset statici + un Worker piccolo su `/api/*` e
  `/admin*`), configurato da `wrangler.jsonc`, sull'account Cloudflare di Sofia.
- Dominio **skinmatch.it**: registrato su **Aruba**, nameserver di **Cloudflare** (hunts/eloise.ns.cloudflare.com),
  collegato al Worker. Indirizzo tecnico sempre attivo: `skinmatch-sito.sofiashcrescenzi.workers.dev`.
- Database **D1 `skinmatch-dati`** (admin, conteggi, social, pubblicazioni), sempre sull'account di Sofia.
- Codice su GitHub: `sofiashcrescenzi-dev/skinmatch-sito` (privato).

## 2. Come si aggiorna il sito

- **Ogni push su `main` va online da solo** in 2-5 minuti (build e deploy di Cloudflare collegati al repository).
- **Le modifiche fatte nell'admin** vanno online col bottone «Pubblica»: mette una riga `in_coda` nella tabella D1
  `pubblicazioni`; il Mac di Federico la prende entro 15 minuti (`scripts/admin/pubblica.py`, launchd
  `com.agoranomos.squadra.skinmatch-pubblica`), scrive `src/data/*.json`, fa build, guardiani, commit, push e deploy.
- Dopo un push di codice che tocca i dati dell'admin, si mette in coda anche una pubblicazione.
- Mai cambiare a mano `src/data/*.json`: la pubblicazione li riscrive dall'admin.

## 2b. Il catalogo

Dal 15/10/2026 il catalogo nasce dai feed dei negozi (Liki24 per primo, poi Farmaself, Beautycos e gli altri di
`src/data/negozi.json`) con la pipeline `scripts/catalogo/` (fonti → inci → traduci → schede → al_sito), ogni mattina
sul Mac. I feed sono in `~/.skinmatch-segreti.env` (`FEED_<NEGOZIO>`). Gli script CJ di `scripts/feeds/` (Notino,
Marionnaud, QVC) sono del prototipo e non si usano più.

## 3. Dominio e DNS — stato

- [x] Dominio registrato su Aruba
- [x] Zona su Cloudflare, nameserver cambiati su Aruba
- [x] `skinmatch.it` collegato al Worker, certificato attivo
- [x] Search Console verificata (account Google di Skinmatch), sitemap inviata
- [ ] Privacy WHOIS su Aruba: la richiesta di nascondere i dati del titolare non risulta confermata, da controllare
- [ ] Posta sul dominio: Google Workspace su skinmatch.it, quando si attiva

## 4. Accessi

Il documento delle utenze dice, per ogni servizio, a cosa serve, con quale account si entra, di chi è e dove sta
l'accesso. In sintesi: GitHub, Cloudflare e Aruba sono di Sofia; le chiavi dei programmi stanno sul Mac di Federico in
`~/.skinmatch-segreti.env` (e nei file `~/.skinmatch-*.json`), mai nel repository.

---

## 6. Il Worker, il database e l'admin (dal 2026-10-15)

- `wrangler.jsonc` ha ora un Worker piccolo (`worker/index.js`) che gira **solo** su `/api/*` e `/admin*`
  (`run_worker_first`); tutto il resto è servito dagli asset come prima.
- Database: **D1 `skinmatch-dati`** sull'account di Sofia (schema in `scripts/admin/schema.sql`).
- `/api/evento`: i conteggi del sito (test iniziati e finiti, biotipi usciti, clic verso i negozi), per giorno,
  senza dati personali.
- `/admin` e `/api/admin/*`: aperti solo a chi passa da **Cloudflare Access** ed è in `ADMIN_EMAILS`
  (`hello@agoranomos.cloud`, `sofiashcrescenzi@gmail.com`, `federico.greco@skinmatch.it`, `sofia.crescenzi@skinmatch.it`).
  Il Worker ricontrolla il gettone di Access: finché
  Access non è configurato, l'admin risponde «Area riservata» a tutti.

### Cloudflare Access — attivo dal 2026-10-16

- Team: `fragrant-dawn-e18a` (`fragrant-dawn-e18a.cloudflareaccess.com`), nome assegnato da Cloudflare.
- Applicazione **Admin Skinmatch** (self-hosted): `skinmatch.it/admin` e `skinmatch.it/api/admin`, con tutte le
  sottopagine; sessione di 24 ore. Dal 13/12/2026 (il PO) due modi di entrare: **Cloudflare** (il login del pannello
  Cloudflare: chi è già dentro col suo account entra senza codice, come negli admin di Agoranomos) e il **codice via
  email** (One-time PIN), che resta per chi non ha un account Cloudflare.
- Policy **Federico e Sofia** (Allow, solo di questa app): `sofiashcrescenzi@gmail.com`, `hello@agoranomos.cloud`,
  `federico.greco@skinmatch.it`, `sofia.crescenzi@skinmatch.it` (le ultime due dal 13/12). Per aggiungere una
  persona: Zero Trust → Access → Applications → Admin Skinmatch → Policies, e la stessa email in `ADMIN_EMAILS`.
- In `wrangler.jsonc` → `vars`: `ACCESS_TEAM` e `ACCESS_AUD` (l'Application Audience tag) già impostati: il Worker
  ricontrolla il gettone di Access anche su workers.dev, dove Access non c'è.
- Configurato via API con un token Access (in `~/.secrets/cloudflare-access.env` sul Mac di Sofia, mai nel repo).

### Attivare Cloudflare Access (procedura originale, già fatta)

1. **Zero Trust** (menu a sinistra) → se chiede di creare l'organizzazione, scegliere il nome del team
   (per esempio `skinmatch`) e il piano **Free**.
2. **Access → Applications → Add an application → Self-hosted**.
   - Nome: `Admin Skinmatch`. Durata della sessione: 24 ore.
   - Destinazioni: dominio `skinmatch.it`, percorso `admin`; aggiungere una seconda destinazione `skinmatch.it`,
     percorso `api/admin`.
3. **Policy**: nome `Federico e Sofia`, azione **Allow**, regola *Include → Emails* →
   `hello@agoranomos.cloud`, `sofiashcrescenzi@gmail.com`. Metodo di accesso: *One-time PIN* (codice via email).
4. Salvare, poi dalla pagina dell'applicazione copiare l'**Application Audience (AUD) Tag**.
5. In `wrangler.jsonc` → `vars`: `ACCESS_TEAM` = il nome del team (quello di `<team>.cloudflareaccess.com`),
   `ACCESS_AUD` = il tag copiato. Poi `npx wrangler deploy`.

### Pubblicare dall'admin

«Salva» scrive una versione nuova su D1 (si torna indietro dalla storia); «Pubblica» mette in coda la richiesta.
Sul Mac, ogni quarto d'ora (`launchd com.agoranomos.squadra.skinmatch-pubblica`), `scripts/admin/pubblica.py`
scrive `src/data/*.json`, aggiunge i rinvii 301 per le pagine tolte (`public/_redirects`), fa girare i guardiani,
la build, il commit «Redazione Skinmatch», il push, il deploy e IndexNow. L'esito si legge in admin → Squadra.
⚠️ Chi cambia a mano `src/data/*.json` li vede riscritti alla pubblicazione successiva: si passa dall'admin.

### La squadra

`scripts/admin/registro.py`: Zeno registra gli articoli della Rivista e le informazioni sui prodotti, la
squadra i suoi rapporti. `scripts/admin/vendite.py` scarica ogni mattina le vendite (oggi Adtraction; chiavi in
`~/.skinmatch-segreti.env`, mai nel repo).

Consiglio: collegare il repository a **Workers Builds** (Cloudflare → Workers → skinmatch-sito → Settings →
Builds → Connect) rende il deploy automatico a ogni push, senza dipendere dal Mac.

## 7. Il mio Skinmatch: account, accesso e posta (dal 2026-12-05)

- Database **D1 `skinmatch-utenti`** (binding `UTENTI`, giurisdizione UE), schema in `scripts/utenti/schema.sql`.
  Sui database che esistono già le colonne nuove si aggiungono con `python3 scripts/utenti/migra.py skinmatch-utenti --remote`
  (solo aggiunte, mai DROP; si può rilanciare). Integration: `skinmatch-utenti-integration --remote --env integration`.
- **Accesso**: Google (client OAuth di Skinmatch, lo stesso di YouTube: il ritorno è `https://skinmatch.it/api/collega/google`,
  lo stato `conto.` lo distingue dal canale) oppure email: link e codice di sei cifre la prima volta e per «Password dimenticata»,
  poi email e password. API in `worker/conto.js`.
- **Posta**: da `info@skinmatch.it` via **Zoho SMTP** (`worker/posta.js`, `smtppro.zoho.eu:465`). skinmatch.it ha MX, SPF e
  DKIM di Zoho.
- **Segreti del Worker** (mai nel repository): `SMTP_UTENTE` e `SMTP_PASSWORD` (gli stessi `ZOHO_LOGIN` e `ZOHO_PASSWORD_APP`
  di `~/.skinmatch-segreti.env`: se la password per le app di Zoho cambia, va ricaricata anche qui con `npx wrangler secret put`),
  `PASSWORD_PEPE` (il «pepe» delle password: **mai cambiarlo**, le password salvate smetterebbero di valere),
  `TELEFONO_SALE`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- **Apertura**: `impostazioni.aperto = 'si'` in `skinmatch-utenti` (admin › Iscritti). Con `no` entrano solo Federico, Sofia e
  la tabella `tester`.

### Promemoria per rifare il test (dal 2026-12-05)
- Li lancia il **Cron del Worker** (lo stesso giro al minuto dei social, `worker/index.js` → `giroPromemoria` in
  `worker/conto.js`), non il Mac: dalle 9 alle 12 ora italiana, due a giro. Solo a chi ha il consenso «promemoria» attivo e
  un test salvato più vecchio di 90 giorni, al massimo uno ogni 90 giorni. Testo senza dati sulla pelle: solo l'invito.
- Email da info@skinmatch.it (Zoho), con `List-Unsubscribe` e `List-Unsubscribe-Post` (disiscrizione in un tocco anche da
  Gmail). Il link `https://skinmatch.it/promemoria/via?p=…&f=…` è firmato con `PASSWORD_PEPE`.
- Chi ha collegato Telegram e lo ha scelto riceve il promemoria dal bot; se il bot è bloccato si torna all'email.
- Registro: tabella `promemoria_inviati` (canale ed esito), numeri in admin › Dashboard.

### Il bot Telegram dei promemoria (da creare: lo fa Federico)
1. Telegram › @BotFather › `/newbot` · nome **Skinmatch** · username **SkinmatchItBot** (se preso: `skinmatch_it_bot`).
2. Il token in un file leggibile solo da te:
   `printf '%s' 'IL_TOKEN' > ~/.skinmatch-telegram-bot.token && chmod 600 ~/.skinmatch-telegram-bot.token`
3. `python3 scripts/utenti/telegram.py collega`: carica i segreti `TELEGRAM_UTENTI_TOKEN`, `TELEGRAM_UTENTI_SEGRETO` e
   `TELEGRAM_BOT`, imposta il webhook `https://skinmatch.it/api/telegram` (col segreto nell'intestazione) e i comandi.
   Da lì «Collega Telegram» in Il mio Skinmatch si accende. Il bot degli avvisi dell'admin (`TELEGRAM_BOT_TOKEN`) è un altro.

### Gli avvisi extra (5/12/2026, costruiti e SPENTI: «si aggiungi, ma per ora spenti poi ci lavoriamo»)
Tre avvisi in più oltre al promemoria, in `worker/avvisi-utenti.js` (giro dal Cron del Worker, `scheduled` in `worker/index.js`):
**Salone** (qualcuno risponde a un tuo post, o il medico in «Lo chiedo al medico»: stesso messaggio generico), **prezzi**
(calo di almeno il 10% e di 2 € rispetto al salvataggio o all'ultimo avviso) e **Rivista** (articoli nuovi sui temi dell'ultimo
test).
- **L'interruttore generale**: riga `avvisi_extra` della tabella `impostazioni` di `skinmatch-utenti` ('si' = acceso, altro o
  niente = spento). Si cambia da admin › Utenti iscritti › «Avvisi extra» (`POST /api/admin/conto/avvisi-extra`). **Oggi è spento.**
  Spento: nel profilo le tre scelte non compaiono (`persona.avvisiExtra` falso in `/api/conto/io`), `/api/conto/consenso` rifiuta
  `avviso_*`, il giro esce alla prima riga (una lettura di D1) e il salvataggio della routine non scrive prezzi.
- **Consenso**: tre righe in `consensi` (`avviso_salone`, `avviso_prezzi`, `avviso_rivista`), spente finché la persona non le accende
  da Il mio Skinmatch › Avvisi. Canale: Telegram se ha collegato il bot (se il bot è bloccato lo scollega e va per email), altrimenti
  email da info@skinmatch.it con `List-Unsubscribe`. Disiscrizione: `/promemoria/via?p=…&f=…&t=salone|prezzi|rivista`, un tocco.
- **Limiti**: Salone un messaggio ogni 3 ore (raggruppa); prezzi e Rivista uno a settimana; solo dalle 9 alle 21 ora italiana;
  Salone ogni minuto (max 3 persone a giro), prezzi e Rivista ogni 10 minuti (max 5 persone a giro, ognuna riguardata al
  massimo ogni 20 ore). Prima si segna («in corso», con un'istruzione sola che rispetta il limite), poi si manda.
- **Niente dati sanitari**: frasi generiche («un articolo nuovo per la tua routine»), mai il tipo di pelle, i nomi dei prodotti, il
  testo dei post o il titolo/indirizzo degli articoli (il link è l'indice `/rivista`); i biotipi «neutra» di
  `src/data/condivisione.json` non entrano nel confronto.
- **Dati**: prezzi e articoli arrivano dai file statici del sito (`/dati-ia/prezzi.json`, nuovo, e `/dati-ia/articoli.json`), letti
  con `ASSETS`: nessun Mac di mezzo. Tabelle nuove (`avvisi_inviati`, `avvisi_fatti`, `avvisi_prezzi`, `avvisi_controlli`) in
  `scripts/utenti/schema.sql`: `python3 scripts/utenti/migra.py skinmatch-utenti --remote` (solo aggiunte); nascono comunque da sole
  quando si accende l'interruttore o gira il giro.
- **Prova**: `prove/avvisi-extra.test.mjs` (Miniflare 3 sul bundle di `npx wrangler deploy --dry-run --outdir <cartella>`; su questo
  Mac `wrangler dev` dà «spawn EBADF»). Vedi l'intestazione del file per il comando. Si salta da sola senza `BUNDLE`.
- **Privacy**: non cambiata. Il testo da aggiungere all'accensione è in `~/Skinmatch/squadra/lavoro/notifiche-extra.md`.

### DMARC (da aggiungere: lo fa Federico o Sofia, i token del Mac non hanno il permesso sul DNS)
- Controllato il 5/12: SPF `v=spf1 include:zohomail.eu ~all`; DKIM selettore `zmail` (d=skinmatch.it); le email del Worker
  passano da Zoho con SPF, DKIM e DMARC allineati (`dmarc=pass` negli header). Nessun altro manda posta come @skinmatch.it
  (i codici di Cloudflare Access partono da un dominio di Cloudflare).
- Cloudflare › skinmatch.it › DNS › Records › Add record: **TXT**, nome `_dmarc`, contenuto
  `v=DMARC1; p=none; rua=mailto:info@skinmatch.it; adkim=r; aspf=r`, TTL Auto.
- Dopo 2-4 settimane di rapporti puliti (arrivano a info@skinmatch.it), si passa a `p=quarantine`.

### L'admin su admin.skinmatch.it (acceso il 5/12/2026 sera)
- Access («Admin Skinmatch», stesso AUD) copre admin.skinmatch.it; il Worker è collegato con una **route**
  `admin.skinmatch.it/*` (non un Custom Domain: il record DNS c'era già e il Custom Domain non si collega sopra, la prima
  pubblicazione 7f94e0a si è fermata lì). `ADMIN_HOST = admin.skinmatch.it`: skinmatch.it/admin → 301, /api/admin sul
  dominio principale → 410. Verificato da fuori senza sessione: ogni percorso del sottodominio porta al login di Access.
- Se un giorno il token di GitHub (Redazione) non potesse più scrivere le route, la pubblicazione si fermerebbe lì: il
  token deve avere anche «Workers Routes: Edit» sulla zona skinmatch.it.

#### Com'era la procedura (fatta)
1. (Federico o Sofia) Zero Trust › Access › Applications › **Admin Skinmatch** › Configure › aggiungere la destinazione
   `admin.skinmatch.it` (dominio intero, percorso vuoto). Stessa policy «Federico e Sofia», stesso AUD.
2. Poi in `wrangler.jsonc`: la route `{ "pattern": "admin.skinmatch.it", "custom_domain": true }` e la variabile
   `ADMIN_HOST = "admin.skinmatch.it"`. Da quel deploy: skinmatch.it/admin → 301 → admin.skinmatch.it/admin, e sul
   sottodominio ogni richiesta passa dal gettone di Access anche nel Worker (`adminSulSottodominio` in worker/index.js).

### I numeri dei social da Wavly
- Admin › Social › Numeri e la Dashboard leggono `https://wavly.dev/api/esterno/numeri` (sola lettura, spazio Skinmatch)
  dal Worker, con la chiave nel segreto `WAVLY_CHIAVE` (caricato il 5/12). La chiave non passa mai dal browser.
