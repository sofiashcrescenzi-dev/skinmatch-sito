// I DATI DEL SITO: test, biotipi, glossario, catalogo, rivista, nozioni.
//
// ⚠️ Stanno in src/data/*.json e si modificano dall'admin (skinmatch.it/admin): la
// pubblicazione dell'admin (scripts/admin/pubblica.py) riscrive quei file, li prova con i
// guardiani (scripts/guardiani.mjs), fa il commit e il deploy. Chi li cambia a mano nel
// repository li vede sovrascritti alla prossima pubblicazione: si passa dall'admin.

import test from '@/data/test.json';
import biotipi from '@/data/biotipi.json';
import glossario from '@/data/glossario.json';
import catalogo from '@/data/catalogo.json';
import rivista from '@/data/rivista.json';
import attivi from '@/data/attivi.json';
import negozi from '@/data/negozi.json';
import nozioni from '@/data/nozioni.json';
import chisiamo from '@/data/chisiamo.json';
import revisioni from '@/data/revisioni.json';
import cheratolitici from '@/data/cheratolitici.json';
import { acceso } from './interruttori';

export type Area = 'pelle' | 'cute' | 'integrazione';
export type AreaDomanda = Area | 'comune';
export type Valore = string | number | boolean;

// Una condizione: su un asse (min/max), su una scelta (valori), su un limite o su un biotipo già scelto.
export type Condizione = {
  asse?: string;
  min?: number;
  max?: number;
  scelta?: string;
  valori?: Valore[];
  limite?: string;
  biotipo?: string[];
  no?: boolean;
};

export type Asse = { id: string; nome: string; area: Area; termine?: string; soglie?: string };
export type Scelta = { id: string; nome: string; valori: Valore[] };
export type Opzione = {
  id: string;
  testo: string;
  punti?: Record<string, number>;
  scelte?: Record<string, Valore>;
  limite?: string;
  esclusiva?: boolean;
  // le frasi da leggere nel risultato, sul passaggio a cui servono (25/12/2026): «rimettila ogni due ore» a chi sta all'aperto
  note?: { passaggio: string; testo: string }[];
  // le risposte di prima che oggi sono questa (25/12/2026): chi ha un test salvato non deve rifarlo
  era?: string[];
};
export type Domanda = {
  id: string;
  area: AreaDomanda;
  testo: string;
  aiuto?: string;
  multipla?: boolean;
  // «Salta»: solo dove la domanda non serve davvero (non decide il biotipo né la sicurezza); senza risposta vale il default del motore (Federico, 16/10)
  saltabile?: boolean;
  se?: Condizione[];
  opzioni: Opzione[];
  // spenta finché il suo interruttore non è acceso (src/lib/interruttori.ts, 13/12/2026)
  interruttore?: string;
};
export type Percorso = {
  id: string;
  nome: string;
  titolo: string;
  descrizione: string;
  immagine: string;
  aree: Area[];
  minuti: number;
  domande: string[];
};
// senza_attivi (13/12/2026, S7): con questo limite i prodotti che contengono uno di questi attivi non si consigliano
// (con una diagnosi alle ossa niente calcio né vitamina D, senza analisi niente ferro, nemmeno dentro un multivitaminico)
// senza_bisogno (25/12/2026): con questo limite i prodotti nati per quel bisogno non si consigliano (un neo che cambia: niente
// prodotti per le macchie), e se era l'obiettivo scelto si passa al primo bisogno del biotipo
// avviso (25/12/2026): una cosa di cui teniamo conto (una cura in corso, un'allergia), non un motivo per andare dal medico: chi la
// scrive dal medico c'è già. area «comune»: vale per ogni percorso che fa quella domanda
export type Limite = { id: string; area: AreaDomanda; titolo: string; testo: string; solo_delicati: boolean; senza_attivi?: string[]; senza_bisogno?: string[]; avviso?: boolean };
export type Passaggio = {
  id: string;
  area: Area;
  nome: string;
  quando: string;
  categoria: string;
  // altre categorie in cui cercare (25/12/2026): gli attivi della sera stanno anche fra i sieri
  anche?: string[];
  con_bisogno?: string;
  senza_bisogno?: string;
  minimo?: number;
  se?: Condizione[];
  // perché il passaggio è nella routine, in una frase (7/11/2026, voto l-dossier): si legge nel risultato
  perche?: string;
  // i passaggi che questo prende il posto di, quando si apre (13/12/2026, S7: il calcio con la vitamina D sostituisce la
  // vitamina D da sola, così nessuno ne prende due)
  sostituisce?: string[];
  interruttore?: string;
};
export type Persona = {
  nome: string;
  nota: string;
  percorso: string;
  risposte: Record<string, string | string[]>;
  atteso: { pelle?: string; cute?: string; integrazione?: string; tratti?: string[]; consulto?: boolean };
};
export type Test = {
  assi: Asse[];
  scelte: Scelta[];
  percorsi: Percorso[];
  domande: Domanda[];
  limiti: Limite[];
  passaggi: Passaggio[];
  persone: Persona[];
};

export type Bisogni = { pelle?: string[]; concerns?: string[]; capelli?: string[]; cute?: string[] };
export type Biotipo = {
  id: string;
  area: Area;
  tipo: 'biotipo' | 'tratto';
  titolo: string;
  motto: string;
  famiglia: string;
  tag: string[];
  priorita: number;
  descrizione: string;
  caratteristiche: string[];
  cerca: string[];
  evita: string[];
  regole: Condizione[][];
  bisogni: Bisogni;
  // il consiglio del medico per questo biotipo (7/11/2026, voto d-compat): lo scrive o lo approva Sofia; sul sito
  // compare solo con la sua revisione (revisione('consiglio:<id>'))
  consiglio_medico?: string;
  // per i profili medici (7/11/2026, voto b-delicati): il titolo dell'elenco dei prodotti, che dice cosa hai indicato
  // («Hai indicato una psoriasi diagnosticata: qui trovi prodotti delicati che accompagnano la cura»); il titolo resta corto
  titolo_elenco?: string;
  interruttore?: string;
};
export type TagBiotipo = { id: string; nome: string; area: Area | 'tutti' };

export type Termine = { id: string; nome: string; categoria: string; testo: string; parole: string[]; video?: string; bozza?: boolean; fonte?: string };

export type RegolaProdotti = {
  categoria?: string;
  con_bisogno?: string;
  senza_bisogno?: string;
  fascia?: string[];
  marca?: string[];
  coreano?: boolean;
  sensibili?: boolean;
  gravidanza?: boolean;
  genere?: string[];
  segmento?: string[]; // il segmento della marca deciso nell'artifact «Le marche di Skinmatch»
  categorie?: string[]; // le categorie del catalogo (sieri, creme…): un filtro può valere solo per alcune
  // dall'INCI verificato (30/10/2026, Federico: «trova quali filtri marketing sono utilizzabili»): profumo, alcol, oli
  // essenziali che la scheda sa ASSENTI; un prodotto senza INCI non entra, perché non si sa
  senza?: string[];
  vegano?: boolean; // dichiarato vegano nella scheda
};
// la fascia di prezzo, rispetto agli altri prodotti dello stesso passaggio (scripts/catalogo/schede.py):
// il terzo più economico, la parte centrale, il 20% più caro
export const FASCE: Record<string, string> = { base: 'economica', top: 'media', premium: 'alta' };
export type CategoriaCatalogo = { id: string; nome: string; regola: RegolaProdotti; immagine: string; descrizione: string };
// un filtro: «home» lo mette tra le famiglie della homepage (in quest'ordine), «immagine» è la sua foto lì
export type TagCatalogo = { id: string; nome: string; regola: RegolaProdotti; descrizione: string; home?: boolean; immagine?: string };
// Le correzioni a mano su un prodotto, per id (dall'admin, scheda «Catalogo»).
export type Modifica = {
  nascosto?: boolean;
  tag_piu?: string[];
  tag_meno?: string[];
  name?: string;
  description?: string;
  tier?: 'base' | 'top' | 'premium';
  skinTypes?: string[];
  concerns?: string[];
  hairConcerns?: string[];
  scalpTypes?: string[];
  pregnancySafe?: boolean;
  sensitiveSafe?: boolean;
  categoria?: string; // la categoria del catalogo scelta a mano in admin: vince sulla regola
  sottotitolo?: string;
  nota?: string;
  // LA RECENSIONE DEL MEDICO (20/11/2026, Federico: «sui prodotti testati uscirà nella scheda un piccolo riquadro come
  // "recensione del medico" di Sofia Crescenzi e dentro ci sarà il suo commento al brand ed al prodotto»). La scrive
  // Sofia in admin › Catalogo, solo sui prodotti che ha provato; la scheda dice che il prodotto è arrivato dal marchio.
  recensione_medico?: { prodotto: string; marca?: string; data?: string };
};
export type Catalogo = { categorie: CategoriaCatalogo[]; tag: TagCatalogo[]; modifiche: Record<string, Modifica> };

export type Articolo = {
  slug: string;
  titolo: string;
  sommario: string;
  tipo: string;
  testo: string;
  immagine?: { file: string; autore?: string; pagina?: string; alt?: string };
  prodotti?: string[];
  biotipi?: string[];
  termini?: string[];
  approfondisce?: string[]; // i termini del glossario che spiega: lo mostrano sotto il termine e nei prodotti
  firma?: 'redazione' | 'sofia'; // chi l'ha scritto (7/11/2026, d-nome): «sofia» solo per i pezzi scritti da lei
  pubblicato_il: string;
  aggiornato_il?: string;
};

// ⚠️ GLI INTERRUTTORI (13/12/2026): domande, passaggi e biotipi con un interruttore spento (src/lib/interruttori.ts) non
// arrivano al sito. TEST_TUTTO e BIOTIPI_TUTTI sono i dati interi, per le prove e per chi rilegge.
export const TEST_TUTTO = test as unknown as Test;
export const BIOTIPI_TUTTI = (biotipi as unknown as { biotipi: Biotipo[] }).biotipi;
export function soloAccesi(t: Test): Test {
  const domande = t.domande.filter((d) => acceso(d.interruttore));
  const ci = new Set(domande.map((d) => d.id));
  const spente = new Set(t.domande.filter((d) => !ci.has(d.id)).map((d) => d.id));
  return {
    ...t, domande,
    percorsi: t.percorsi.map((p) => ({ ...p, domande: p.domande.filter((d) => !spente.has(d)) })),
    passaggi: t.passaggi.filter((x) => acceso(x.interruttore)),
  };
}
export const TEST = soloAccesi(TEST_TUTTO);
export const BIOTIPI = BIOTIPI_TUTTI.filter((b) => acceso(b.interruttore));
// LA DATA DEL METODO (7/11/2026, voto l-dossier): l'ultima volta che sono cambiate le regole del test o dei biotipi.
// La scrive la pubblicazione dall'admin (scripts/admin/pubblica.py, scrivi) nel campo _versione dei due file.
export const DATA_METODO: string | null = [(test as { _versione?: string })._versione, (biotipi as { _versione?: string })._versione]
  .filter((x): x is string => !!x).sort().pop() || null;
export const TAG_BIOTIPI = (biotipi as unknown as { tag: TagBiotipo[] }).tag;
// ⚠️ LE BOZZE NON VANNO ONLINE (13/11/2026): le voci nuove proposte da Zeno entrano con `bozza: true` e restano solo
// nell'admin finché Sofia non le rilegge e le approva (admin › Glossario, «Approva»). TERMINI_TUTTI è per l'admin.
export const TERMINI_TUTTI = (glossario as unknown as { termini: Termine[] }).termini;
export const TERMINI = TERMINI_TUTTI.filter((t) => !t.bozza);
export const CATALOGO = catalogo as unknown as Catalogo;
export const ARTICOLI = ((rivista as unknown as { articoli: Articolo[] }).articoli || [])
  .slice()
  .sort((a, b) => b.pubblicato_il.localeCompare(a.pubblicato_il));

// Gli attivi spiegati (src/data/attivi.json): la home li racconta, il catalogo li usa come filtro.
export type Attivo = { id: string; nome: string; nomi: string[]; termine: string; cosa: string; per_chi: string; attenzione: string; peso: number };
export const ATTIVI = (attivi as unknown as { attivi: Attivo[] }).attivi;
export const conAttivo = (p: { scheda?: { attivi: { nome: string }[] } }, a: Attivo) => !!p.scheda?.attivi.some((x) => a.nomi.includes(x.nome));

// LA RIVISTA COLLEGATA AL GLOSSARIO (Federico, 16/10: «un articolo della rivista collegato al glossario, che comparirà
// sotto i prodotti che lo hanno»). L'articolo dice quale termine spiega (`approfondisce`, scelto in admin › Rivista):
// si legge sotto quel termine e nelle pagine dei prodotti con l'attivo di quel termine (attivi.json → termine) o con
// quel lavoro (caduta, forfora, macchie, pori, barriera), e in quelle dei prodotti che l'articolo cita.
// ⚠️ IL GLOSSARIO PORTA ALLA RIVISTA DA SOLO (13/11/2026, Federico: «glossario: integrare di più e collegarlo agli articoli
// della Rivista»): prima l'articolo che approfondisce il termine, poi quelli che lo dichiarano nei loro termini, poi quelli
// che lo nominano nel titolo, nel sommario o nel testo. Così un articolo nuovo compare sotto le sue parole senza lavoro a mano.
const _parlaDi = (a: Articolo, t: Termine) => {
  const testo = `${a.titolo} ${a.sommario} ${a.testo}`;
  return t.parole.some((w) => {
    const sigla = w.length <= 4 && w === w.toUpperCase();
    const re = new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, sigla ? 'u' : 'iu');
    return re.test(testo);
  });
};
export const articoliDelTermine = (id: string) => {
  const t = TERMINI_TUTTI.find((x) => x.id === id);
  const peso = (a: Articolo) => (a.approfondisce?.includes(id) ? 3 : a.termini?.includes(id) ? 2 : t && _parlaDi(a, t) ? 1 : 0);
  return ARTICOLI.map((a) => [a, peso(a)] as const).filter(([, p]) => p > 0).sort((u, v) => v[1] - u[1]).map(([a]) => a);
};
// Gli articoli per una categoria, un prodotto, un risultato e la home: lib/letture.ts (25/12/2026).

// I negozi (src/data/negozi.json, admin › Negozi): commissione, spedizione, codici sconto.
export type Codice = { codice: string; descrizione: string; scade?: string };
export type Negozio = { id: string; nome: string; rete: string; commissione: number | null; attivo: boolean; spedizione: { costo: number | null; gratis_da: number | null; tempi: string; nota: string }; codici: Codice[]; nota?: string };
export type Negozi = { negozi: Negozio[] };
export const NEGOZI = negozi as unknown as Negozi;
export const negozioPerNome = (nome?: string | null) => NEGOZI.negozi.find((n) => n.nome.toLowerCase() === (nome || '').toLowerCase());

export const NOMI_AREA: Record<Area, string> = { pelle: 'Pelle', cute: 'Cute e capelli', integrazione: 'Integrazione' };

export const biotipoPerId = (id: string) => BIOTIPI.find((b) => b.id === id);
export const percorsoPerId = (id: string) => TEST.percorsi.find((p) => p.id === id);
// ⚠️ IL TEST COMPLETO NON SI SCEGLIE PIÙ (16/11/2026, Federico: «togliere il test completo, spingere sul poter fare i vari
// test in base al proprio interesse»). Resta nei dati solo perché i risultati già condivisi (/risultato#<codice>) si
// devono ancora aprire; ovunque si sceglie un test si usano questi tre, e /test?percorso=completo porta alla scelta.
// ⚠️ 21/11/2026, Federico: «rimettiamo il test completo che copre tutte le parti». Torna fra quelli che si scelgono, per primo
// (in home in grande, sopra i tre per interesse).
export const PERCORSI_SCELTA = [...TEST.percorsi.filter((p) => p.id === 'completo'), ...TEST.percorsi.filter((p) => p.id !== 'completo')];
export const percorsoDaScegliere = (id: string | null | undefined) => (id ? PERCORSI_SCELTA.find((p) => p.id === id) : undefined);
export const domandaPerId = (id: string) => TEST.domande.find((d) => d.id === id);
export const terminePerId = (id: string) => TERMINI.find((t) => t.id === id);

// L'immagine di una famiglia o di un percorso: i file li prepara Zeno in public/immagini
// (versioni da 1600 e 800 px); se un nome manca, si torna alle immagini di prima.
import crediti from '../../public/immagini/crediti.json';
export type Credito = { nome: string; autore?: string; pagina?: string; pexels_id?: number | string; alt?: string; uso?: string[] | string; fuoco?: string };
export const CREDITI = (Array.isArray(crediti) ? crediti : []) as Credito[];
export function immagine(nome: string): { src: string; piccola: string; alt: string; autore?: string; pagina?: string; fuoco?: string } | null {
  const c = CREDITI.find((x) => x.nome === nome);
  if (!c) return null;
  return { src: `/immagini/${nome}-1600.webp`, piccola: `/immagini/${nome}-800.webp`, alt: c.alt || '', autore: c.autore, pagina: c.pagina, fuoco: c.fuoco };
}
/** La foto di un articolo della Rivista, solo se è preparata (sta in crediti.json). Se no null: la lista mette quella della Rivista,
 * la pagina non mette niente, mai un riquadro vuoto (1/1/2027: gli articoli arrivano dall'admin e i guardiani non li fermano). */
export const fotoArticolo = (a: Pick<Articolo, 'immagine'>): string | null => (a.immagine?.file && immagine(a.immagine.file) ? a.immagine.file : null);

// La foto di un biotipo: la sua (biotipo-<id>, una per biotipo, così le pagine non ripetono la
// stessa immagine — il PO, 15/10/2026), altrimenti quella della sua famiglia.
export const fotoDi = (b: { id: string; famiglia: string }) => (CREDITI.some((c) => c.nome === `biotipo-${b.id}`) ? `biotipo-${b.id}` : b.famiglia);

// LE NOZIONI (23/10/2026, Federico: «i funnel più interattivi: ogni 4-5 domande un "lo sapevi che…", una nozione
// storica, tutte correlate»). Le scrive Zeno, con una fonte ciascuna; compaiono nel test dopo la domanda `dopo` e
// tutte insieme nella Rivista, scheda «Lo sapevi che» (/rivista/lo-sapevi-che).
export type Nozione = {
  id: string;
  tipo: 'lo-sapevi' | 'storia';
  dopo: string;
  titolo: string;
  testo: string;
  fonte: string;
  fonte_nome: string;
  legame?: string;
  bozza?: boolean; // proposta, non ancora riletta: solo in admin (13/11/2026)
};
export const NOZIONI_TUTTE = (nozioni as unknown as { nozioni: Nozione[] }).nozioni;
export const NOZIONI = NOZIONI_TUTTE.filter((n) => !n.bozza);
// ⚠️ SOLO DA LEGGERE (25/10/2026, Federico: «non devono essere altre scelte multiple o altri lavori da fare»): i quiz sono
// diventati nozioni, e il tipo «quiz» non c'e piu.
export const TIPO_NOZIONE: Record<Nozione['tipo'], string> = { 'lo-sapevi': 'Lo sapevi che…', storia: 'Un po\' di storia' };

// CHI SIAMO (7/11/2026, voto d-nome): le persone, modificabili da admin › Chi siamo. Finché «pubblica» è false le schede
// si vedono solo in anteprima (/chi-siamo#anteprima).
export type Membro = { id: string; nome: string; ruolo: string; testo: string[]; foto: string; link: { testo: string; url: string } };
export const CHI_SIAMO = chisiamo as unknown as { pubblica: boolean; persone: Membro[] };

// IL REGISTRO DELLE REVISIONI (7/11/2026, voto l-revisione): le approvazioni di Sofia ancora valide, per chiave
// («metodo», «biotipo:<id>», «consiglio:<id>», «articolo:<slug>»). Le scrive la pubblicazione dall'admin; qui c'è solo
// quello che si può dire sul sito: «rivisto da … il …» compare solo dove la revisione c'è davvero.
export type Revisione = { chi: string; data: string };
export const REVISIONI = (revisioni as unknown as { revisioni: Record<string, Revisione> }).revisioni;
export const revisione = (chiave: string): Revisione | null => REVISIONI[chiave] || null;
// ⚠️ I CHERATOLITICI DELLA PSORIASI (20/12/2026, scelta 30 del PO, chiesti da Sofia): l'elenco di
// scripts/catalogo/cheratolitici.py. Il test lo usa solo se l'approvazione di Sofia è ancora valida (chiave
// «prodotti:cheratolitici-psoriasi»; lo stesso testo lo calcola scripts/admin/pubblica.py, contenuti()).
export type Cheratolitico = { id: string; marca: string; nome: string; perche: string };
export const CHERATOLITICI = (cheratolitici as unknown as { psoriasica: Cheratolitico[] }).psoriasica || [];
export const CHIAVE_CHERATOLITICI = 'prodotti:cheratolitici-psoriasi';
export const contenutoCheratolitici = (l: Cheratolitico[] = CHERATOLITICI) => l.map((x) => `${x.marca} · ${x.nome} · ${x.perche}`).join('\n');
export const cheratoliticiApprovati = (): Set<string> => (REVISIONI[CHIAVE_CHERATOLITICI] ? new Set(CHERATOLITICI.map((x) => x.id)) : new Set());
export const dataLunga = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

// IL CONTENUTO CHE SI APPROVA (7/11/2026): il testo che Sofia ha letto. Lo stesso calcolo è in scripts/admin/pubblica.py
// (contenuti): se cambia uno, cambiare anche l'altro.
export const VERSIONI_METODO = { test: (test as { _versione?: string })._versione || '', biotipi: (biotipi as { _versione?: string })._versione || '' };
export const contenutoMetodo = (v = VERSIONI_METODO) => `test ${v.test} · biotipi ${v.biotipi}`;
export const contenutoBiotipo = (b: Biotipo) => [b.titolo, b.motto, b.descrizione, ...(b.caratteristiche || []), ...(b.cerca || []), ...(b.evita || [])].join('\n');
export const contenutoArticolo = (a: { titolo: string; sommario: string; testo: string }) => [a.titolo, a.sommario, a.testo].join('\n');
