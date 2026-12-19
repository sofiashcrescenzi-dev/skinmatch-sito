// GLI INTERRUTTORI (13/12/2026): le parti nuove del metodo che aspettano il sì di Sofia e di Federico.
//
// Una domanda, un passaggio, un biotipo o un bisogno con `interruttore: "<id>"` esiste nei dati (src/data/test.json,
// src/data/biotipi.json, src/lib/integratori.ts) ma sul sito non c'è finché il suo interruttore qui sotto è spento: la
// domanda non si fa, il passaggio non si apre, il biotipo non ha pagina. Un interruttore che non è in questo elenco conta
// come spento. I limiti e le scelte restano nei dati: senza la loro domanda nessuno li può raggiungere.
//
// Per accenderne uno: il sì scritto nella segnalazione dell'admin (admin › To do list), poi `true` qui e un commit.
//   s5-non-esiste  le tre frasi su forfora, rossori e pelle reattiva, macchie: per loro non esiste un integratore con
//                  un'indicazione autorizzata (S5)
//   s7-ferro       la domanda sulle analisi del ferro, il passaggio, il biotipo e il bisogno «ferro» (S7)
//   s7-ossa        la domanda sulle ossa, il passaggio, il biotipo e il bisogno «calcio e vitamina D» (S7)
// Il testo da approvare è nelle segnalazioni 120 (S5), 121 (ferro) e 122 (ossa) di admin › To do list, e sul Mac in
// squadra/lavoro/mario/integratori-20261213/da-approvare.md. Per questi testi sulla salute non vale il tacito assenso.
// 13/12/2026 sera: accesi tutti e tre col sì di Federico e di Sofia (Federico in chat: «ti do il sì mio e di Sofia»).
//   abbonamento    l'armadietto dell'abbonamento in prova (scan, routine da quello che hai, meteo, stagione, anno di pelle,
//                  scadenze; 19/12/2026): acceso solo nella build di integration, spento sul sito vero. Le API lo
//                  ricontrollano col loro interruttore (ABBONAMENTO=prova in wrangler.jsonc, worker/armadietto.js).
export const INTERRUTTORI: Record<string, boolean> = {
  's5-non-esiste': true,
  's7-ferro': true,
  's7-ossa': true,
  abbonamento: process.env.NEXT_PUBLIC_AMBIENTE === 'integration',
};

// senza interruttore una cosa è sempre accesa; con un interruttore sconosciuto è spenta
export const acceso = (id?: string | null) => !id || INTERRUTTORI[id] === true;

// per le prove (prove/integrazione.test.mjs): accende o spegne a mano, mai nel sito
export function prova(id: string, valore: boolean) { INTERRUTTORI[id] = valore; }
