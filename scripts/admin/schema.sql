-- IL DATABASE DI SKINMATCH (D1 «skinmatch-dati», account di Sofia).
-- Applicare con: npx wrangler d1 execute skinmatch-dati --remote --file scripts/admin/schema.sql

-- I conteggi del sito, senza dati personali: test iniziati e finiti per percorso, biotipi
-- usciti, clic verso i negozi per prodotto, negozio e pagina. Una riga per giorno e chiave.
CREATE TABLE IF NOT EXISTS eventi_giorno (
  giorno TEXT NOT NULL, tipo TEXT NOT NULL, chiave TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (giorno, tipo, chiave)
);

-- Le versioni dei dati modificati dall'admin (test, biotipi, glossario, catalogo): ogni
-- salvataggio è una riga nuova, l'ultima per tipo è quella in lavorazione. pubblicato_il si
-- segna quando la pubblicazione l'ha portata online.
CREATE TABLE IF NOT EXISTS documenti (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, dati TEXT NOT NULL, chi TEXT, nota TEXT,
  creato_il TEXT NOT NULL DEFAULT (datetime('now')), pubblicato_il TEXT
);
CREATE INDEX IF NOT EXISTS documenti_tipo ON documenti (tipo, id);

-- Gli articoli della Rivista: Zeno li propone, Federico o Sofia li approvano, la pubblicazione li porta online.
CREATE TABLE IF NOT EXISTS articoli (
  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, titolo TEXT NOT NULL, sommario TEXT, tipo TEXT,
  testo TEXT NOT NULL, immagine TEXT, prodotti TEXT, biotipi TEXT, termini TEXT, parole INTEGER,
  -- i termini del glossario che l'articolo spiega (16/10, ALTER TABLE): lo mostrano sotto il termine e nei prodotti
  approfondisce TEXT,
  stato TEXT NOT NULL DEFAULT 'in_approvazione', feedback TEXT, autore TEXT NOT NULL DEFAULT 'zeno',
  creato_il TEXT NOT NULL DEFAULT (datetime('now')), aggiornato_il TEXT, pubblicato_il TEXT
);

-- Le richieste di pubblicazione dall'admin: le esegue il Mac (scripts/admin/pubblica.py).
CREATE TABLE IF NOT EXISTS pubblicazioni (
  id INTEGER PRIMARY KEY AUTOINCREMENT, chi TEXT, cosa TEXT, stato TEXT NOT NULL DEFAULT 'in_coda', esito TEXT,
  chiesta_il TEXT NOT NULL DEFAULT (datetime('now')), fatta_il TEXT
);

-- I rapporti della squadra su Skinmatch (Jarvis, Friday, Zeno).
CREATE TABLE IF NOT EXISTS squadra (
  id INTEGER PRIMARY KEY AUTOINCREMENT, agente TEXT NOT NULL, tipo TEXT NOT NULL, titolo TEXT NOT NULL, sintesi TEXT,
  corpo TEXT, esito TEXT, creato_il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Le segnalazioni della squadra: idee e problemi su cui Federico e Sofia decidono (16/10/2026, come su
-- Agoranomos). «Sì» = in_lavoro (a Jarvis), «Dopo» = dopo, «No» = scartata; Jarvis le chiude (fatta).
CREATE TABLE IF NOT EXISTS segnalazioni (
  id INTEGER PRIMARY KEY AUTOINCREMENT, rapporto_id INTEGER, agente TEXT NOT NULL, gravita TEXT, titolo TEXT NOT NULL,
  dettaglio TEXT, proposta TEXT, stato TEXT NOT NULL DEFAULT 'aperta', nota_po TEXT, chi TEXT,
  creato_il TEXT NOT NULL DEFAULT (datetime('now')), aggiornato_il TEXT,
  link TEXT, solo_vista INTEGER NOT NULL DEFAULT 0   -- 24/11/2026: dove sta la cosa; 1 = basta la presa visione
);
CREATE INDEX IF NOT EXISTS idx_segnalazioni_stato ON segnalazioni (stato, creato_il);

-- Le marche da conoscere meglio (16/10/2026, Federico): da studiare, da confrontare, da trovare in un negozio;
-- con il contatto per scrivergli (email e pagina dove l'abbiamo trovata). Si gestiscono in admin › Marche.
CREATE TABLE IF NOT EXISTS marche_studio (
  id INTEGER PRIMARY KEY AUTOINCREMENT, marca TEXT NOT NULL UNIQUE, gruppo TEXT NOT NULL, perche TEXT, origine TEXT,
  sito TEXT, email TEXT, email_fonte TEXT, contatto_nota TEXT, stato TEXT NOT NULL DEFAULT 'da_studiare', note TEXT,
  chi TEXT, creato_il TEXT NOT NULL DEFAULT (datetime('now')), aggiornato_il TEXT
);

-- Le riscritture dei testi del test proposte da Zeno (16/10/2026, Federico: «più autorevole e meno da IA»): una per
-- campo, «prima» e «dopo»; in admin › Domande «Usa questa» la mette nella bozza del test, che poi si salva e si pubblica.
CREATE TABLE IF NOT EXISTS riscritture (
  id INTEGER PRIMARY KEY AUTOINCREMENT, agente TEXT NOT NULL, documento TEXT NOT NULL DEFAULT 'test', percorso TEXT NOT NULL,
  prima TEXT, dopo TEXT NOT NULL, motivo TEXT, stato TEXT NOT NULL DEFAULT 'proposta', nota TEXT, chi TEXT,
  creato_il TEXT NOT NULL DEFAULT (datetime('now')), aggiornato_il TEXT
);

-- Le vendite dalle reti di affiliazione (le scarica il Mac ogni mattina: scripts/admin/vendite.py).
CREATE TABLE IF NOT EXISTS vendite (
  id TEXT PRIMARY KEY, rete TEXT NOT NULL, negozio TEXT, data TEXT, importo REAL, commissione REAL, stato TEXT, subid TEXT,
  aggiornato_il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- L'arricchimento del catalogo: informazioni trovate sui prodotti (schede dei produttori, INCI,
-- feed), con la fonte. Approvate, diventano correzioni del catalogo.
CREATE TABLE IF NOT EXISTS arricchimenti (
  id INTEGER PRIMARY KEY AUTOINCREMENT, prodotto TEXT NOT NULL, campo TEXT NOT NULL, valore TEXT NOT NULL, fonte TEXT,
  stato TEXT NOT NULL DEFAULT 'proposto', chi TEXT, creato_il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- IL REGISTRO DELLE REVISIONI (7/11/2026, voto l-revisione): chi ha rivisto cosa e quando. Ogni approvazione porta il
-- contenuto che è stato letto: la pubblicazione la porta sul sito solo se il contenuto è ancora quello (se il testo
-- cambia, la revisione decade). chiave: «metodo», «biotipo:<id>», «consiglio:<id>», «articolo:<slug>».
CREATE TABLE IF NOT EXISTS revisioni (
  id INTEGER PRIMARY KEY AUTOINCREMENT, chiave TEXT NOT NULL, contenuto TEXT NOT NULL, esito TEXT NOT NULL,
  nota TEXT, chi TEXT NOT NULL, creato_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS revisioni_chiave ON revisioni (chiave, id);
-- la firma di un articolo (7/11/2026, d-nome): «redazione» (scritto dalla Redazione) o «sofia» (scritto da Sofia)
-- ALTER TABLE articoli ADD COLUMN firma TEXT;

-- LO STATO DEI POST SOCIAL (8/11/2026): da admin › Social, «L'ho pubblicato» / «Saltato».
CREATE TABLE IF NOT EXISTS social_stato (
  id TEXT PRIMARY KEY, stato TEXT NOT NULL, link TEXT, chi TEXT, aggiornato_il TEXT NOT NULL DEFAULT (datetime('now'))
);

-- IL CALENDARIO DEI POST (24/11/2026): giorno e ora scelti spostando il post in admin › Social › Il calendario, e le reti
-- su cui è già programmato (JSON {rete: quando}). Senza riga vale il giorno del piano (src/data/social-post.json).
CREATE TABLE IF NOT EXISTS social_calendario (id TEXT PRIMARY KEY, giorno TEXT, ora TEXT, reti TEXT, chi TEXT, aggiornato_il TEXT);

-- I NUMERI DI TIKTOK (19/11/2026, scripts/admin/social_tiktok.py, ogni 6 ore da pubblica.py): una riga al giorno per
-- profilo (le visualizzazioni sono la somma di tutti i video pubblici) e l'ultimo stato di ogni video. In admin › Social › I numeri.
CREATE TABLE IF NOT EXISTS social_profili (giorno TEXT, piattaforma TEXT, account TEXT, follower INTEGER, seguiti INTEGER,
  like_totali INTEGER, video INTEGER, visualizzazioni INTEGER, aggiornato TEXT, PRIMARY KEY (giorno, piattaforma, account));
CREATE TABLE IF NOT EXISTS social_video (piattaforma TEXT, id TEXT, account TEXT, titolo TEXT, creato TEXT, durata INTEGER,
  visualizzazioni INTEGER, mi_piace INTEGER, commenti INTEGER, condivisioni INTEGER, link TEXT, aggiornato TEXT, PRIMARY KEY (piattaforma, id));

-- IL SERVER MCP (19/11/2026, worker/mcp.js su /mcp): quante chiamate al giorno per strumento, senza dati delle persone
CREATE TABLE IF NOT EXISTS mcp_chiamate (giorno TEXT NOT NULL, strumento TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (giorno, strumento));
-- COSA CHIEDONO GLI ASSISTENTI AL SERVER MCP (13/12/2026, Federico: «anche registrare, importantissimo»). Solo conteggi per
-- giorno: lo strumento, il campo (categoria, attivo, biotipo, parola, senza_risultati, cliente…) e il valore ripulito.
-- Mai il testo libero di biotipi_da_segni (lì si conta solo il biotipo stimato), mai IP, sessioni o altro che porti a una persona.
CREATE TABLE IF NOT EXISTS mcp_domande (giorno TEXT NOT NULL, strumento TEXT NOT NULL, campo TEXT NOT NULL, valore TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (giorno, strumento, campo, valore));

-- LE VISITE DEGLI ASSISTENTI (19/11/2026, contaIa in worker/index.js): per giorno, robot delle IA, tipo (utente = apre la
-- pagina mentre risponde a una persona, cioè una citazione; ricerca; addestramento) e sezione del sito. Niente IP.
CREATE TABLE IF NOT EXISTS ia_visite (giorno TEXT NOT NULL, robot TEXT NOT NULL, tipo TEXT NOT NULL, sezione TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (giorno, robot, tipo, sezione));
