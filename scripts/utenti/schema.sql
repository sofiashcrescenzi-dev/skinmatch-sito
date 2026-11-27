-- IL MIO SKINMATCH: il database delle persone iscritte (D1 «skinmatch-utenti», giurisdizione UE: i dati restano in
-- Europa). Creato il 27/11/2026 (voto a1 di Federico nella pagina «Area riservata Skinmatch»), separato da
-- «skinmatch-dati», che tiene admin e conteggi anonimi.
--
-- ⚠️ COSA NON C'È, APPOSTA:
--  · le risposte sanitarie del test (diagnosi, gravidanza, menopausa, farmaci, caduta dei capelli) e il test degli
--    integratori: restano nel telefono (voto a2 e decisione del 25/11). «risultati» tiene solo le altre risposte;
--  · il numero di telefono: solo la sua impronta (HMAC con il segreto TELEFONO_SALE). Serve a un account per persona,
--    non a contattare nessuno, e non si manda nessun messaggio (voto a4, 27/11);
--  · password: si entra con il link via email (e con Google quando ci sarà il client OAuth).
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
  ultimo_accesso TEXT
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
  creato_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS link_email_email ON link_email (email, creato_il);

-- le sessioni: l'impronta del gettone che sta nel cookie sm_s (HttpOnly)
CREATE TABLE IF NOT EXISTS sessioni (
  impronta TEXT PRIMARY KEY,
  persona TEXT NOT NULL,
  scade INTEGER NOT NULL,
  creata_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS sessioni_persona ON sessioni (persona);

-- il registro dei consensi: cosa, sì o no, quale versione del testo, quando
CREATE TABLE IF NOT EXISTS consensi (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  cosa TEXT NOT NULL,                        -- termini | privacy | promemoria | foto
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
  pelle TEXT,                                -- il tipo di pelle mostrato sotto il nome
  eta TEXT,                                  -- la fascia d'età mostrata sotto il nome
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
