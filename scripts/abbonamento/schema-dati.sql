-- L'ABBONAMENTO IN PROVA (19/12/2026): i prodotti letti dallo scan e il conto degli scan. Solo in integration
-- (skinmatch-dati-integration):
--   npx wrangler d1 execute skinmatch-dati-integration --remote --env integration --file scripts/abbonamento/schema-dati.sql
-- Un prodotto riconosciuto si salva una volta (quale prodotto è, mai la foto), così il prossimo che lo scansiona non
-- paga un'altra lettura. Nessun dato di chi l'ha scansionato: «usi» è solo un conteggio anonimo.
CREATE TABLE IF NOT EXISTS prodotti_letti (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ean TEXT UNIQUE,                           -- il codice a barre, se c'è
  chiave TEXT,                               -- marca|nome in minuscolo, per ritrovarlo senza codice
  marca TEXT,
  nome TEXT NOT NULL,
  inci TEXT,                                 -- l'elenco come letto (stringa)
  pao_mesi INTEGER,
  fonte TEXT NOT NULL,                       -- open beauty facts | foto | foto+open beauty facts
  prodotto TEXT,                             -- id del catalogo, se è un nostro prodotto
  usi INTEGER NOT NULL DEFAULT 1,
  creato_il TEXT NOT NULL DEFAULT (datetime('now')),
  aggiornato_il TEXT
);
CREATE INDEX IF NOT EXISTS prodotti_letti_chiave ON prodotti_letti (chiave);
-- gli scan con l'IA di tutti, giorno per giorno, coi neuroni consumati (il tetto e il costo vero)
CREATE TABLE IF NOT EXISTS scan_giorno (
  giorno TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  neuroni REAL NOT NULL DEFAULT 0
);
