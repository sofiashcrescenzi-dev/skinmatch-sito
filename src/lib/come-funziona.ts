// COME FUNZIONA SKINMATCH (26/12/2026, scelta 227 di Federico): la pagina che spiega le parti del sito, per chi legge e per chi
// cita. I testi stanno qui, condivisi fra /come-funziona e /md/come-funziona.md: se cambia una regola cambiano insieme.
// ⚠️ Non ripete la Rivista: come si sceglie un prodotto sta in /rivista/metodo-skinmatch e in /chi-siamo#come-scegliamo.
// ⚠️ L'ESEMPIO NON È SCRITTO A MANO: lo calcola il motore del test a ogni build, quindi resta vero anche quando cambiano le
// domande o il catalogo. Niente nomi di prodotti né prezzi: qui si parla di chi rivede il metodo, e un medico non sta accanto
// ai prodotti (codice deontologico, vedi chi-siamo/page.tsx).
import { BIOTIPI, CATALOGO, TEST, percorsoPerId, type Biotipo } from './dati';
import { PRODOTTI, nelGruppo } from './catalogo';
import { biotipoDi, consiglia, massimoAsse, type Risposte } from './motore';

const RISPOSTE: Risposte = {
  genere: 'donna', eta: '25-34', tzona: 'lucidi', guance: 'normali', tira: 'poco', nuovo: 'a-volte', rossore: 'breve', brufoli: 'a-volte',
  macchie: 'brufoli', neo: 'no', sole: 'estate', condizioni: ['nessuna'], cura: ['niente'], gravidanza: 'no', obiettivo: 'imperfezioni',
  esperienza: 'mai', passi: 'quattro', evitare: ['niente'], zone: ['niente'],
};

export type Riga = { domanda: string; risposta: string; punti: { nome: string; n: number }[] };
export type PassoEsempio = { id: string; nome: string; quando: string; attivi: string };
export type Esempio = {
  domande: number; minuti: number; righe: Riga[]; biotipo: Biotipo; decisive: { domanda: string; risposta: string }[]; tendenze: string[];
  assi: { nome: string; n: number; max: number }[]; routine: PassoEsempio[];
};

const nomeAsse = (id: string) => TEST.assi.find((a) => a.id === id)?.nome || id;
const elenco = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);

/** Il percorso del viso di una persona d'esempio, calcolato dal motore. Null se le domande sono cambiate tanto da non dare un tipo. */
export function esempio(): Esempio | null {
  const viso = percorsoPerId('viso');
  if (!viso) return null;
  const r = consiglia(viso, RISPOSTE);
  const { biotipo, tratti } = biotipoDi('pelle', r.profilo);
  const area = r.aree.find((a) => a.area === 'pelle');
  if (!biotipo || !area?.passaggi.length) return null;
  const date = r.domande.flatMap((d) => d.opzioni.filter((o) => [RISPOSTE[d.id]].flat().includes(o.id)).map((o) => ({ d, o })));
  return {
    domande: r.domande.length, minuti: viso.minuti, biotipo, tendenze: tratti.map((t) => t.titolo),
    righe: date.flatMap(({ d, o }) => {
      const punti = Object.entries(o.punti || {}).filter(([, n]) => n > 0).map(([k, n]) => ({ nome: nomeAsse(k), n }));
      return punti.length ? [{ domanda: d.testo, risposta: o.testo, punti }] : [];
    }),
    decisive: area.peso,
    assi: TEST.assi.filter((a) => a.area === 'pelle').map((a) => ({ nome: a.nome, n: r.profilo.punti[a.id] || 0, max: massimoAsse(a.id, r.domande) }))
      .filter((a) => a.n > 0).sort((a, b) => b.n / b.max - a.n / a.max),
    routine: area.passaggi.map((s) => ({
      id: s.passaggio.id, nome: s.passaggio.nome, quando: s.passaggio.quando,
      attivi: elenco((s.consigliato.prodotto.scheda?.attivi || []).slice(0, 2).map((x) => `${x.nome}${x.perc ? ` ${String(x.perc).replace('.', ',')}%` : ''}`)),
    })),
  };
}

export const CONTI = {
  domande: TEST.domande.length, biotipi: BIOTIPI.filter((b) => b.tipo === 'biotipo').length, prodotti: PRODOTTI.length,
  categorie: CATALOGO.categorie.filter((c) => nelGruppo(c.id).length).length,
};
export const PERCORSI = TEST.percorsi.map((p) => ({ id: p.id, nome: p.nome, minuti: p.minuti }));
const numero = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

export const INTRO = 'Rispondi a domande su quello che vedi allo specchio. Skinmatch riconosce il tuo tipo di pelle o di cuoio capelluto e ti propone una routine, mattina e sera, con prodotti che trovi in vendita e il motivo di ogni scelta. È gratis, non serve registrarsi e non è una diagnosi.';

export const SCELTA = [
  'Il calcolo segue regole scritte da noi, uguali per tutti: non è un’intelligenza artificiale a decidere. Le stesse risposte, con lo stesso catalogo, danno sempre lo stesso risultato.',
  'Prima si tolgono i prodotti che non vanno bene per quello che hai indicato. Fra quelli che restano conta il lavoro che devono fare, poi quanto sono adatti alla tua pelle. Accanto alla prima scelta trovi, quando c’è, un’alternativa che fa lo stesso lavoro. La commissione che riceviamo dai negozi non entra nel calcolo.',
];

export const MEDICO = {
  segni: ['un neo o una macchia che cambia, o una ferita che non guarisce', 'brufoli grossi, profondi e dolorosi', 'un rossore che non va via quasi mai', 'macchie a chiazze larghe, uguali sui due lati del viso', 'placche spesse sul cuoio capelluto', 'capelli che cadono a chiazze'],
  dopo: 'In questi casi il risultato comincia da lì e ti dice di farti vedere. Poi, secondo la risposta, lascia solo prodotti delicati oppure toglie un passaggio: finché un dermatologo non ha guardato quel neo, per esempio, non ti proponiamo niente per le macchie.',
  gravidanza: 'In gravidanza e in allattamento restano solo i prodotti di cui abbiamo l’elenco completo degli ingredienti, senza quelli della nostra lista di attenzione. Non è un via libera: prima di usarli, chiedi al medico. Gli integratori in quel periodo non li consigliamo.',
};

export const DATI: [string, string][] = [
  ['I prezzi', 'Sono quelli dei negozi, riletti ogni giorno. Possono cambiare fra il nostro aggiornamento e il tuo acquisto: vale il prezzo che vedi sul sito del negozio.'],
  ['Gli ingredienti', 'L’elenco completo si chiama INCI. Lo prendiamo dal sito della marca, dal negozio o da una banca dati pubblica, e la scheda dice da dove viene. Se non l’abbiamo ancora trovato, è scritto anche quello.'],
  ['Le percentuali', 'Le riportiamo solo quando le dichiara chi produce o chi vende. Non le stimiamo.'],
  ['I prodotti finiti', 'Quando nessun negozio lo vende più, la pagina resta: è segnata «esaurito», senza prezzo e con le alternative.'],
];

export const CHI: [string, string][] = [
  ['Il metodo', 'Le domande del test le ha scritte Sofia Crescenzi, medico estetico, che rivede anche il metodo. Dove una pagina è stata rivista trovi il nome e la data.'],
  ['Gli articoli', 'Li scrive la redazione, con le fonti in fondo. Per le prime bozze usiamo anche strumenti di intelligenza artificiale: ogni testo che riguarda la salute lo rilegge una persona.'],
  ['Il catalogo', 'Le schede si compilano con regole uguali per tutti i prodotti, a partire dal nome, dalla descrizione e dagli ingredienti. Se trovi un errore scrivici: lo controlliamo e lo correggiamo.'],
];

export const PARTI: { nome: string; href: string; testo: string }[] = [
  { nome: 'I tipi di pelle', href: '/biotipi', testo: 'Come si riconosce ogni tipo, che cosa cercare negli ingredienti e che cosa evitare.' },
  { nome: 'Il catalogo', href: '/catalogo', testo: `${numero(CONTI.prodotti)} prodotti in ${CONTI.categorie} categorie. Ogni scheda dice per quale pelle è, quali attivi contiene, che cosa resta da verificare e quanto costa nei negozi.` },
  { nome: 'Gli ingredienti', href: '/ingredienti', testo: 'Che cosa fa ogni attivo e in quali prodotti si trova.' },
  { nome: 'La Rivista', href: '/rivista', testo: 'Articoli su pelle e capelli, con le fonti e con quello che ancora non si sa.' },
  { nome: 'Il mio Skinmatch', href: '/il-mio-skinmatch', testo: 'L’area personale, facoltativa: salvi la routine, rifai il test e scrivi recensioni dei prodotti che usi.' },
  { nome: 'Il Salone', href: '/salone', testo: 'Domande e storie di chi ha un account. Le discussioni sono fra persone: non sono consigli medici.' },
  { nome: 'Skinmatch in ChatGPT e Claude', href: '/assistenti', testo: 'Colleghi Skinmatch al tuo assistente e lui cerca nel nostro catalogo.' },
];

export const RISPOSTE_TUE = 'Il risultato si calcola sul tuo telefono. Le risposte sulla salute, come diagnosi, cure, farmaci, gravidanza e caduta dei capelli, restano lì. Delle altre contiamo quante volte viene scelta ognuna, sommate per giorno, senza sapere chi sei. Se crei un account e ci dai il consenso, puoi salvare il risultato, senza quelle risposte. Che cosa si salva, voce per voce, è scritto nell’informativa sulla privacy.';

export const PAROLE: [string, string][] = [
  ['Biotipo', 'Il tipo di pelle o di cuoio capelluto che esce dal test. Ha un nome semplice, per esempio «pelle mista».'],
  ['Tendenza', 'Qualcosa che si aggiunge al biotipo: macchie, brufoli, segni del tempo.'],
  ['Prima scelta', 'Il prodotto che fa meglio il lavoro di quel passaggio, per la tua pelle.'],
  ['Alternativa', 'Un prodotto diverso che fa lo stesso lavoro e costa almeno un quarto in meno. Le formule non sono uguali.'],
  ['Attivo', 'L’ingrediente che fa il lavoro, per esempio la niacinamide.'],
  ['INCI', 'L’elenco degli ingredienti di un cosmetico, dal più abbondante al meno abbondante. Sotto l’1% l’ordine è libero.'],
];
