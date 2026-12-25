-- IL MIO SKINMATCH: il database delle persone iscritte (D1 «skinmatch-utenti», giurisdizione UE: i dati restano in
-- Europa). Creato il 27/11/2026 (voto a1 di Federico nella pagina «Area riservata Skinmatch»), separato da
-- «skinmatch-dati», che tiene admin e conteggi anonimi.
--
-- ⚠️ COSA NON C'È, APPOSTA:
--  · le risposte sanitarie del test (diagnosi, gravidanza, menopausa, farmaci, caduta dei capelli) e il test degli
--    integratori: restano nel telefono (voto a2 e decisione del 25/11). «risultati» tiene solo le altre risposte;
--  · il numero di telefono: solo la sua impronta (HMAC con il segreto TELEFONO_SALE). Serve a un account per persona,
--    non a contattare nessuno, e non si manda nessun messaggio (voto a4, 27/11);
--  · la password in chiaro: solo la sua impronta PBKDF2 con pepe (worker/conto.js). Dal 5/12/2026 si entra con Google
--    oppure con l'email: la prima volta link o codice, poi la password.
--
-- ⚠️ I DATABASE CHE ESISTONO GIÀ non si rifanno: le colonne e le tabelle nuove si aggiungono con
--    python3 scripts/utenti/migra.py skinmatch-utenti --remote   (solo aggiunte, mai DROP)
--
-- Si applica con: npx wrangler d1 execute skinmatch-utenti --remote --file scripts/utenti/schema.sql
-- (in locale: --local). Ogni istruzione è «IF NOT EXISTS»: si può rilanciare.

CREATE TABLE IF NOT EXISTS persone (
  id TEXT PRIMARY KEY,                       -- 16 byte casuali in esadecimale
  email TEXT NOT NULL UNIQUE,                -- in minuscolo, privata
  nome TEXT,                                 -- privato
  cognome TEXT,                              -- privato
  nome_pubblico TEXT UNIQUE COLLATE NOCASE,  -- quello che compare: «Nome Cognome» o un nome utente (voto a8)
  telefono_impronta TEXT UNIQUE,             -- HMAC-SHA256 del numero normalizzato
  ruolo TEXT NOT NULL DEFAULT 'persona',     -- persona | medico | redazione
  specialita TEXT,                           -- per i medici verificati
  creata_il TEXT NOT NULL DEFAULT (datetime('now')),
  completata_il TEXT,                        -- quando ha dato nome, telefono, 18 anni e consensi
  ultimo_accesso TEXT,
  password TEXT,                             -- «pbkdf2-sha256$iterazioni$sale$impronta», mai la password (5/12/2026)
  password_il TEXT,
  telegram_chat TEXT,                        -- l'id della chat col bot dei promemoria, dopo la conferma del numero
  promemoria_canale TEXT DEFAULT 'email',    -- email | telegram
  promemoria_il TEXT,                        -- l'ultimo promemoria mandato
  stato TEXT DEFAULT 'attivo'                -- attivo | sospeso (dall'admin, con una nota in note_account)
);

-- gli accessi da fuori (Google, poi forse Apple): un soggetto di un fornitore porta a una persona
CREATE TABLE IF NOT EXISTS accessi (
  fornitore TEXT NOT NULL,
  soggetto TEXT NOT NULL,
  persona TEXT NOT NULL,
  creato_il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (fornitore, soggetto)
);

-- i link via email: si tiene l'impronta del gettone, mai il gettone; valgono 20 minuti e una volta sola
CREATE TABLE IF NOT EXISTS link_email (
  impronta TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  scade INTEGER NOT NULL,                    -- millisecondi
  usato INTEGER NOT NULL DEFAULT 0,
  creato_il TEXT NOT NULL DEFAULT (datetime('now')),
  scopo TEXT NOT NULL DEFAULT 'entra',       -- entra | password (password dimenticata)
  codice TEXT,                               -- HMAC del codice di sei cifre dell'email
  tentativi INTEGER NOT NULL DEFAULT 0       -- codici sbagliati: al quinto il link non vale più
);
CREATE INDEX IF NOT EXISTS link_email_email ON link_email (email, creato_il);

-- le sessioni: l'impronta del gettone che sta nel cookie sm_s (HttpOnly)
CREATE TABLE IF NOT EXISTS sessioni (
  impronta TEXT PRIMARY KEY,
  persona TEXT NOT NULL,
  scade INTEGER NOT NULL,
  creata_il TEXT NOT NULL DEFAULT (datetime('now')),
  via TEXT                                   -- link | codice | password | google
);
CREATE INDEX IF NOT EXISTS sessioni_persona ON sessioni (persona);

-- il registro dei consensi: cosa, sì o no, quale versione del testo, quando
CREATE TABLE IF NOT EXISTS consensi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  cosa TEXT NOT NULL,                        -- termini | privacy | promemoria | foto | risultati (24/12/2026)
  valore INTEGER NOT NULL,
  versione TEXT,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS consensi_persona ON consensi (persona, cosa, il);

-- i risultati salvati: solo viso e cute, solo le risposte non sanitarie (il telefono ricalcola il profilo da queste)
CREATE TABLE IF NOT EXISTS risultati (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  percorso TEXT NOT NULL,                    -- viso | cute
  risposte TEXT NOT NULL,                    -- JSON {domanda: opzione | [opzioni]}
  biotipo TEXT,                              -- mai un profilo medico (atopica, psoriasi, rosacea…)
  fatto_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS risultati_persona ON risultati (persona, percorso, fatto_il);

-- la routine: i prodotti in ordine per momento (mattina, pranzo, sera, settimana)
CREATE TABLE IF NOT EXISTS routine (
  persona TEXT NOT NULL,
  momento TEXT NOT NULL,
  ordine INTEGER NOT NULL,
  prodotto TEXT NOT NULL,
  passo TEXT,
  ogni TEXT,
  aggiunto_il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persona, momento, prodotto)
);

-- «Com'è la pelle»: una riga per settimana, pallini e parole scelte da una lista (niente testo libero)
CREATE TABLE IF NOT EXISTS diario (
  persona TEXT NOT NULL,
  settimana TEXT NOT NULL,                   -- il lunedì, AAAA-MM-GG
  pallini INTEGER NOT NULL,
  parole TEXT,                               -- JSON
  il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persona, settimana)
);

-- le recensioni: una per persona e prodotto, pallini 1-5 e fino a 150 parole (voto a9)
CREATE TABLE IF NOT EXISTS recensioni (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  prodotto TEXT NOT NULL,
  pallini INTEGER NOT NULL,
  testo TEXT NOT NULL,
  pelle TEXT,                                -- non si scrive e non si mostra più (24/12/2026)
  eta TEXT,                                  -- non si scrive e non si mostra più (24/12/2026)
  stato TEXT NOT NULL DEFAULT 'in_attesa',   -- in_attesa | pubblicata | rifiutata | tolta
  motivo TEXT,                               -- perché è stata rifiutata o tolta (DSA, art. 17)
  deciso_da TEXT,
  deciso_il TEXT,
  creata_il TEXT NOT NULL DEFAULT (datetime('now')),
  modificata_il TEXT,
  UNIQUE (persona, prodotto)
);
CREATE INDEX IF NOT EXISTS recensioni_prodotto ON recensioni (prodotto, stato);
CREATE INDEX IF NOT EXISTS recensioni_stato ON recensioni (stato, creata_il);

-- le segnalazioni di una recensione da parte di chi legge
CREATE TABLE IF NOT EXISTS segnalazioni (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recensione INTEGER NOT NULL,
  da TEXT,                                   -- la persona che segnala, se è dentro
  motivo TEXT NOT NULL,
  stato TEXT NOT NULL DEFAULT 'aperta',      -- aperta | chiusa
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- le impostazioni: «aperto» = 'si' quando Il mio Skinmatch apre al pubblico (lo decide Federico dall'admin)
CREATE TABLE IF NOT EXISTS impostazioni (
  chiave TEXT PRIMARY KEY,
  valore TEXT,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- chi può entrare mentre è in prova (oltre a Federico e Sofia, già in ADMIN_EMAILS)
CREATE TABLE IF NOT EXISTS tester (
  email TEXT PRIMARY KEY,
  aggiunto_da TEXT,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- la posta di prova: finché l'invio email non è attivo, i link d'accesso dei tester si leggono in admin › Iscritti
CREATE TABLE IF NOT EXISTS posta_prova (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  a TEXT NOT NULL,
  oggetto TEXT NOT NULL,
  link TEXT NOT NULL,
  scade INTEGER NOT NULL,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ——— dal 5/12/2026 ———

-- la foto del profilo: la vede solo chi la mette (worker/conto.js, /api/conto/foto); lato 320, al massimo 220 kB
CREATE TABLE IF NOT EXISTS foto_profilo (
  persona TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,                        -- image/jpeg | image/png | image/webp
  dati BLOB NOT NULL,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- le password sbagliate, per email: dopo 8 in un quarto d'ora si entra solo col link
CREATE TABLE IF NOT EXISTS tentativi_accesso (
  email TEXT NOT NULL,
  il INTEGER NOT NULL                        -- millisecondi
);
CREATE INDEX IF NOT EXISTS tentativi_accesso_email ON tentativi_accesso (email, il);

-- i prodotti cambiati, tolti o lasciati per l'economico nella scelta della routine (28/11/2026)
CREATE TABLE IF NOT EXISTS saltati (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  prodotto TEXT NOT NULL,
  passo TEXT,
  come TEXT NOT NULL,
  biotipo TEXT,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- i codici di una volta per collegare Telegram (t.me/<bot>?start=<codice>): l'impronta, 15 minuti, la chat che l'ha usato
CREATE TABLE IF NOT EXISTS telegram_codici (
  impronta TEXT PRIMARY KEY,
  persona TEXT NOT NULL,
  scade INTEGER NOT NULL,
  chat TEXT
);

-- i promemoria mandati (canale ed esito), per l'admin e per non scrivere due volte
CREATE TABLE IF NOT EXISTS promemoria_inviati (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  canale TEXT NOT NULL,
  esito TEXT,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- le note di moderazione sull'account: recensioni o post tolti e sospesi col motivo, sospensioni, note dell'admin
CREATE TABLE IF NOT EXISTS note_account (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  cosa TEXT NOT NULL,
  motivo TEXT,
  da TEXT,
  il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS note_account_persona ON note_account (persona, il);

-- ——— IL SALONE (5/12/2026, prima versione, solo in integration finché il PO non dice sì: worker/salone.js) ———
CREATE TABLE IF NOT EXISTS salone_post (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  stanza TEXT NOT NULL,                      -- domande | storie | prodotti | medico
  titolo TEXT NOT NULL,
  testo TEXT NOT NULL,
  stato TEXT NOT NULL DEFAULT 'in_revisione', -- in_revisione | pubblicato | sospeso | tolto | rifiutato
  motivo TEXT,                               -- perché è stato sospeso o tolto: lo vede chi ha scritto (DSA, art. 17)
  deciso_da TEXT,
  deciso_il TEXT,
  sanitario INTEGER NOT NULL DEFAULT 0,      -- il filtro ha trovato parole di salute (S3)
  scelta INTEGER,                            -- la «Risposta scelta» da chi ha chiesto (S9)
  pubblico INTEGER NOT NULL DEFAULT 0,       -- leggibile da tutti (S11): lo decide l'admin
  fissato INTEGER NOT NULL DEFAULT 0,        -- fissato in cima alla stanza (l'introduzione di Sofia in «Lo chiedo al medico»)
  creato_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS salone_post_stanza ON salone_post (stanza, stato, creato_il);
CREATE TABLE IF NOT EXISTS salone_risposte (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post INTEGER NOT NULL,
  persona TEXT NOT NULL,
  testo TEXT NOT NULL,
  stato TEXT NOT NULL DEFAULT 'in_revisione',
  motivo TEXT,
  deciso_da TEXT,
  deciso_il TEXT,
  sanitario INTEGER NOT NULL DEFAULT 0,
  medico INTEGER NOT NULL DEFAULT 0,         -- la risposta del medico, in «Lo chiedo al medico»
  creato_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS salone_risposte_post ON salone_risposte (post, stato);
CREATE TABLE IF NOT EXISTS salone_utili (
  persona TEXT NOT NULL,
  risposta INTEGER NOT NULL,
  il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persona, risposta)
);
CREATE TABLE IF NOT EXISTS salone_segnalazioni (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post INTEGER,
  risposta INTEGER,
  da TEXT,
  motivo TEXT NOT NULL,
  stato TEXT NOT NULL DEFAULT 'aperta',
  il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ——— GLI AVVISI EXTRA (5/12/2026, Federico: «si aggiungi, ma per ora spenti poi ci lavoriamo»: worker/avvisi-utenti.js) ———
-- Tre avvisi scelti dalla persona nel profilo (consensi «avviso_salone», «avviso_prezzi», «avviso_rivista»): risposte nel
-- Salone, cali di prezzo dei prodotti della routine, articoli nuovi della Rivista. Tutto spento finché in «impostazioni»
-- la chiave «avvisi_extra» non è 'si' (admin › Utenti iscritti). Nei messaggi mai dati sanitari: solo frasi generiche.
-- gli avvisi mandati (canale, esito, quante cose dentro): per l'admin e per i limiti (Salone 3 ore, prezzi e Rivista una settimana)
CREATE TABLE IF NOT EXISTS avvisi_inviati (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  tipo TEXT NOT NULL,                        -- salone | prezzi | rivista
  canale TEXT NOT NULL,                      -- telegram | email
  esito TEXT,                                -- in corso | inviato | errore: …
  quanti INTEGER NOT NULL DEFAULT 1,         -- risposte, prodotti o articoli raggruppati nel messaggio
  il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS avvisi_inviati_persona ON avvisi_inviati (persona, tipo, il);
-- cosa è già stato raccontato (una risposta, un articolo): mai due avvisi per la stessa cosa
CREATE TABLE IF NOT EXISTS avvisi_fatti (
  persona TEXT NOT NULL,
  tipo TEXT NOT NULL,
  rif TEXT NOT NULL,                         -- id della risposta o slug dell'articolo
  il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persona, tipo, rif)
);
-- il prezzo di riferimento dei prodotti della routine: quello del salvataggio, poi quello dell'ultimo avviso
CREATE TABLE IF NOT EXISTS avvisi_prezzi (
  persona TEXT NOT NULL,
  prodotto TEXT NOT NULL,
  prezzo REAL NOT NULL,
  il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persona, prodotto)
);
-- l'ultima volta che si è guardato per una persona (prezzi, Rivista): a turno, senza ripetere sempre le stesse
CREATE TABLE IF NOT EXISTS avvisi_controlli (
  persona TEXT NOT NULL,
  tipo TEXT NOT NULL,
  il TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (persona, tipo)
);

-- ——— IL REGISTRO DELLE ELIMINAZIONI (7/12/2026): chi ha eliminato un account e quando; dell'email resta solo un'impronta ———
CREATE TABLE IF NOT EXISTS account_eliminati (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  il TEXT NOT NULL DEFAULT (datetime('now')),
  da TEXT NOT NULL,                          -- l'admin che ha eliminato
  impronta TEXT NOT NULL,                    -- SHA-256 dell'email, 16 caratteri: serve a riconoscere un doppione, non a ritrovare l'indirizzo
  ruolo TEXT
);
