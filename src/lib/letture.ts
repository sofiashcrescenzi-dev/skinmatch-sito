// CHE COSA LEGGERE, PAGINA PER PAGINA (25/12/2026, il PO: «approva gli articoli, rendiamoli più visibili»).
// Un posto solo per abbinare gli articoli della Rivista a una categoria, a un prodotto, a un risultato del test e alla home.
// Nessuna lista a mano: l'abbinamento nasce dai dati che ci sono (di che cosa parla l'articolo, quali prodotti cita, quali
// attivi e quali tipi di pelle spiega), quindi un articolo nuovo trova le sue pagine da solo.
// ⚠️ SOTTO LA SOGLIA NON SI MOSTRA NIENTE: un articolo che non c'entra non riempie un posto vuoto.
// La prova: scripts/prova-letture.ts (la lancia anche `npm run prove`, prove/letture.test.mjs).
import { ARTICOLI, ATTIVI, BIOTIPI, TERMINI, conAttivo, type Area, type Articolo } from './dati';
import { categoriaDi, prodottoPerId } from './catalogo';
import type { Product } from './products';
import type { Risultato } from './motore';

/** Le parole con cui un articolo nomina una categoria del catalogo. Una categoria nuova senza parole resta senza articoli. */
const PAROLE: Record<string, RegExp> = {
  detergenti: /detergent[ei]|struccant[ei]|micellar[ei]/gi,
  sieri: /\bsier[oi]\b/gi,
  creme: /\bcrem[ae]\b/gi,
  solari: /protezione|\bsolar[ei]\b|\bspf\b/gi,
  attivi: /retinolo|retinale|tretinoina|esfoliant[ei]|acido (?:salicilico|azelaico|glicolico|mandelico)/gi,
  maschere: /mascher[ae]/gi,
  occhi: /contorno occhi|occhiaie|borse sotto gli occhi/gi,
  cerotti: /cerott[oi]|brufol[oi]/gi, // la categoria si chiama «Cerotti per brufoli»
  shampoo: /shampoo|forfora/gi,
  capelli: /capelli|lisciatur[ae]/gi,
  barba: /\bbarba\b|rasatura|\buomo\b/gi,
  integratori: /integrator[ei]|\bda bere\b/gi,
};
const CATEGORIE = Object.keys(PAROLE);
const AREA: Record<string, Area> = { shampoo: 'cute', capelli: 'cute', integratori: 'integrazione' };
const areaDi = (categoria: string): Area => AREA[categoria] || 'pelle';

// gli articoli scritti per qualcuno in particolare si mostrano solo a lui
const GRAVIDANZA = /gravidanza|allattamento/i, UOMO = /\buomo\b/i, ANNI = /\b(\d{2})\s+anni\b/;
const ETA: Record<string, [number, number]> = { 'meno-25': [15, 24], '25-34': [25, 34], '35-44': [35, 44], '45-54': [45, 54], '55-piu': [55, 90] };
// gli attivi che pizzicano: in gravidanza, e a chi ha una pelle da far vedere al medico, il test non li dà; gli articoli nemmeno
const FORTI = new Set(['retinoidi', 'aha-pha', 'salicilico', 'esfolianti']);
// un articolo su un problema è per chi ce l'ha: il termine che approfondisce e il bisogno del prodotto
const PROBLEMI: Record<string, string> = { acne: 'acne-sebo', macchie: 'macchie-luminosita', rosacea: 'rossori-sensibilita', forfora: 'forfora', caduta: 'caduta' };
const ATTIVO = new Set(TERMINI.filter((t) => ['ingredienti', 'integrazione'].includes(t.categoria)).map((t) => t.id));
const SCEGLIERE = /sceglier|\bqual[ei]\b|cosa usare/i;

type Ritratto = {
  a: Articolo;
  temi: Set<string>; // gli attivi e i problemi che spiega (termini del glossario)
  attivi: string[]; // fra i temi, gli attivi: un articolo su un attivo è per i prodotti che ce l'hanno
  nomina: Set<string>; // le categorie nominate nel titolo
  parla: Record<string, number>; // quanto parla di ogni categoria
  cita: Record<string, number>; // quanti prodotti di ogni categoria cita
  aree: Set<Area>;
  bisogni: Set<string>;
  gravidanza: boolean; uomo: boolean; anni: number | null;
  eta: number; // quanto è vecchio, in giorni, rispetto all'ultimo uscito
};
const conta = (t: string, r: RegExp) => (t.match(r) || []).length;
const dice = (t: string, parola: string) => new RegExp(`(^|[^\\p{L}])${parola.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(t);
const comuni = (x: Set<string>, y: Set<string>) => [...x].some((k) => y.has(k));

function ritratto(a: Articolo): Ritratto {
  const citati = (a.prodotti || []).map((id) => prodottoPerId(id)).map((p) => (p ? categoriaDi(p)?.id : undefined)).filter((c): c is string => !!c);
  const nomina = new Set(CATEGORIE.filter((c) => conta(a.titolo, PAROLE[c])));
  // «una crema per le occhiaie» parla del contorno occhi, non delle creme viso
  if (nomina.size > 1 && nomina.has('creme') && ['occhi', 'solari', 'capelli', 'shampoo'].some((c) => nomina.has(c))) nomina.delete('creme');
  const volte = Object.fromEntries(CATEGORIE.map((c) => [c, conta(a.testo, PAROLE[c])]));
  const tutte = Math.max(6, Object.values(volte).reduce((x, y) => x + y, 0));
  const cita = Object.fromEntries(CATEGORIE.map((c) => [c, citati.filter((x) => x === c).length]));
  // il titolo, la parte dei prodotti citati, la parte delle parole: da 0 a 9
  const parla = Object.fromEntries(CATEGORIE.map((c) => [c, (nomina.has(c) ? 3 / nomina.size : 0)
    + (cita[c] > 1 || nomina.has(c) ? (3 * cita[c]) / Math.max(1, citati.length) : 0) + (3 * volte[c]) / tutte]));
  // a chi si rivolge: lo dice il titolo o, se il titolo non nomina una categoria, il tipo di pelle o di cute; più i prodotti citati
  const tipi = (a.biotipi || []).map((id) => BIOTIPI.find((b) => b.id === id)).filter((b) => !!b);
  const aree = new Set<Area>((['pelle', 'cute', 'integrazione'] as Area[]).filter((area) => citati.filter((c) => areaDi(c) === area).length > 1
    || (nomina.size ? [...nomina].some((c) => areaDi(c) === area) : tipi.filter((b) => b.area === area).length * 3 >= Math.max(1, tipi.length))));
  if (!aree.size) aree.add('pelle');
  // «idratazione» serve quasi a tutti: conta solo se ce l'ha il primo tipo dell'articolo, quello di cui parla di più
  const bisogni = new Set(tipi.flatMap((b) => [...(b.bisogni.concerns || []), ...(b.bisogni.capelli || [])]));
  if (bisogni.size > 1 && !tipi[0].bisogni.concerns?.includes('idratazione')) bisogni.delete('idratazione');
  const temi = new Set([...(a.approfondisce || []), ...(a.termini || []).filter((id) => TERMINI.find((t) => t.id === id)?.parole.some((p) => dice(a.titolo, p)))]);
  const anni = a.titolo.match(ANNI);
  return {
    a, nomina, parla, cita, aree, bisogni, temi, attivi: [...temi].filter((t) => ATTIVO.has(t)),
    gravidanza: GRAVIDANZA.test(a.titolo), uomo: UOMO.test(a.titolo), anni: anni ? Number(anni[1]) : null,
    eta: (Date.parse(ARTICOLI[0].pubblicato_il) - Date.parse(a.pubblicato_il)) / 864e5,
  };
}
let _ritratti: Ritratto[] | null = null;
const ritratti = () => (_ritratti ||= ARTICOLI.map(ritratto));

// un articolo appena uscito passa davanti a parità; una rassegna di novità invecchia in fretta
const tempo = (r: Ritratto) => (r.eta <= 14 ? 0.5 : 0) - (r.a.tipo !== 'novita' || r.eta <= 14 ? 0 : r.eta <= 30 ? 1 : 2.5);

type Voto = { r: Ritratto; v: number };
/** I migliori sopra la soglia; `vari`: mai due articoli sullo stesso argomento. */
function scegli(voti: Voto[], soglia: number, quanti: number, vari: boolean): Articolo[] {
  const presi: Ritratto[] = [];
  for (const { r } of voti.filter((x) => x.v >= soglia).sort((x, y) => y.v - x.v)) {
    if (presi.length < quanti && !(vari && presi.some((p) => comuni(p.temi, r.temi)))) presi.push(r);
  }
  return presi.map((r) => r.a);
}

/** «Da leggere prima di scegliere», nelle pagine del catalogo: `gruppo` è una categoria (sieri) o una selezione (gravidanza). */
export function perCategoria(gruppo: string, quanti = 2): Articolo[] {
  return scegli(ritratti().map((r) => {
    if (gruppo === 'gravidanza') return { r, v: r.gravidanza ? 9 : 0 };
    if (r.gravidanza || r.anni || (r.uomo && gruppo !== 'barba')) return { r, v: 0 };
    // una selezione che è anche una parola del glossario (k-beauty): gli articoli che la spiegano
    if (!PAROLE[gruppo]) return { r, v: r.a.termini?.includes(gruppo) ? 5 : 0 };
    if (!r.aree.has(areaDi(gruppo))) return { r, v: 0 };
    return { r, v: r.parla[gruppo] + (SCEGLIERE.test(`${r.a.titolo} ${r.a.sommario}`) ? 1 : 0) + tempo(r) };
  }), 4, quanti, true);
}

/** «Da leggere», nella scheda di un prodotto. */
export function perProdotto(p: Product, quanti = 3): Articolo[] {
  const categoria = categoriaDi(p)?.id || '';
  const s = p.scheda as (Product['scheda'] & { lavoro?: string[]; principale?: { id: string } | null }) | undefined;
  // gli attivi del prodotto, con le parole del glossario
  const termini = (nome: string) => [...ATTIVI.filter((a) => a.termine && a.nomi.includes(nome)).map((a) => a.termine), ...TERMINI.filter((t) => t.parole.some((x) => x.toLowerCase() === nome.toLowerCase())).map((t) => t.id)];
  const nomi = s?.attivi || [];
  const primo = new Set([ATTIVI.find((a) => a.id === s?.principale?.id)?.termine || termini(nomi[0]?.nome || '')[0]].filter((t): t is string => !!t));
  const dichiarati = new Set(nomi.filter((x) => x.perc).flatMap((x) => termini(x.nome)));
  const altri = new Set([...ATTIVI.filter((a) => a.termine && conAttivo(p, a)).map((a) => a.termine), ...nomi.flatMap((x) => termini(x.nome))]);
  const lavori = new Set((s?.lavoro || []).flatMap((l) => l.split('+')));
  const suoi = new Set<string>([...(p.concerns || []), ...(p.hairConcerns || [])]);
  return scegli(ritratti().map((r) => {
    const cita = !!r.a.prodotti?.includes(p.id);
    const { titolo, approfondisce: spiega } = r.a;
    if (!r.aree.has(areaDi(categoria)) || (r.gravidanza && !altri.has('retinoidi')) || (r.anni && !cita) || (r.uomo && categoria !== 'barba')) return { r, v: 0 };
    const lavora = !!spiega?.some((t) => lavori.has(t));
    // un articolo su un attivo che il prodotto non ha, o su un problema che non è il suo
    if (!cita && r.attivi.length && !r.attivi.some((t) => altri.has(t)) && !lavora) return { r, v: 0 };
    if (!cita && (spiega?.some((t) => PROBLEMI[t] && !suoi.has(PROBLEMI[t])) || (r.nomina.has('cerotti') && !r.nomina.has(categoria) && !suoi.has('acne-sebo')))) return { r, v: 0 };
    // un integratore per il sonno e uno per i capelli stanno nella stessa categoria: conta il lavoro che fanno
    if (!cita && categoria === 'integratori' && !comuni(r.temi, altri) && ![...lavori].some((l) => dice(titolo, l))) return { r, v: 0 };
    // la guida alla sua categoria («Retinolo, acidi e trattamenti» è troppo larga); se cita prodotti, almeno uno è di quella categoria
    const guida = categoria !== 'attivi' && r.nomina.has(categoria) && r.parla[categoria] >= 3.5 && (r.uomo || r.cita[categoria] > 0 || !r.a.prodotti?.length);
    // di che cosa parla: del suo attivo principale, di un altro attivo (di più se ha la percentuale), del lavoro che fa
    const v = (cita ? 4 : 0)
      + (spiega?.some((t) => primo.has(t)) ? 4 : comuni(r.temi, primo) ? 3 : comuni(r.temi, dichiarati) ? 2.5 : comuni(r.temi, altri) ? 1 : 0)
      + (lavora ? 2.5 : 0) + (guida ? 2.5 : 0);
    if (!v) return { r, v: 0 };
    // e a chi serve: se i bisogni non si toccano, l'articolo è per un'altra pelle
    return { r, v: v + (r.gravidanza ? 0.9 : comuni(r.bisogni, suoi) ? 1.5 : r.bisogni.size && suoi.size && !r.uomo ? -2 : 0) + (cita ? 0 : tempo(r)) };
  }), 2.5, quanti, false);
}

/** «Da leggere», dopo il risultato del test: per il tipo uscito, i tratti e l'obiettivo. Si calcola nel telefono, come il risultato. */
export function perRisultato(ris: Risultato, quanti = 2): Articolo[] {
  const { scelte } = ris.profilo;
  const incinta = scelte.gravidanza === true, delicati = ris.limiti.some((l) => l.solo_delicati);
  const [da, a] = ETA[String(scelte.eta)] || [0, 0];
  const routine = ris.aree.flatMap((x) => x.passaggi.map((p) => p.consigliato.prodotto));
  const suoi = new Set(routine.map((p) => p.id)), categorie = new Set(routine.map((p) => categoriaDi(p)?.id || ''));
  const perArea = ris.aree.map((x) => {
    const tipi: [string, number][] = [...(x.biotipo ? [[x.biotipo.id, 4] as [string, number]] : []), ...x.tratti.map((t) => [t.id, 3] as [string, number])];
    return scegli(ritratti().map((r) => {
      if (!r.aree.has(x.area)) return { r, v: 0 };
      if (r.gravidanza) return { r, v: incinta && x.area === 'pelle' ? 9 : 0 };
      const forte = comuni(r.temi, FORTI) || r.nomina.has('attivi');
      if ((incinta && (forte || r.aree.has('integrazione'))) || (delicati && (forte || r.temi.has('vitc')))) return { r, v: 0 };
      // «a 50 anni» vale dai 45 ai 59; un articolo per ragazzine non esce a chi può fare il test
      const [min, max] = r.anni ? (r.anni < 18 ? [r.anni - 2, r.anni + 2] : [r.anni - 5, r.anni + 9]) : [0, 99];
      if ((r.uomo && scelte.genere !== 'uomo') || (r.anni && (a < min || da > max))) return { r, v: 0 };
      // chi ha appena fatto il test sa già che pelle ha
      if ((r.a.approfondisce?.[0] || r.a.termini?.[0]) === 'biotipo') return { r, v: 0 };
      // quanto è scritto per quel tipo: il primo che l'articolo dichiara è quello di cui parla di più
      const pesi = tipi.map(([id, peso]) => { const i = r.a.biotipi?.indexOf(id) ?? -1; return i < 0 ? 0 : peso * Math.max(0.4, 1 - i * 0.2); }).sort((u, w) => w - u);
      if (!pesi[0]) return { r, v: 0 };
      return { r, v: pesi[0] + 0.25 * pesi.slice(1).reduce((u, w) => u + w, 0) + (r.bisogni.has(String(scelte.obiettivo)) ? 1 : 0)
        // parla di un passaggio che c'è nella routine, o di uno che non c'è
        + (r.nomina.size ? (comuni(r.nomina, categorie) ? 0.6 : -1.5) : 0)
        + (r.a.prodotti?.some((id) => suoi.has(id)) ? 0.7 : 0) + (r.anni ? 2 : r.uomo ? 0.5 : 0) + tempo(r)
        // spiega proprio quello che è uscito (macchie, rosacea) o lo dice nel titolo («Routine per la pelle mista»)
        + (tipi.some(([id]) => r.a.approfondisce?.includes(id) || dice(r.a.titolo, BIOTIPI.find((b) => b.id === id)?.titolo || id)) ? 0.8 : 0) };
    }), 2.4, quanti, true);
  });
  // con due aree (viso e cute) prima uno per area
  const presi: Articolo[] = [];
  for (let i = 0; i < quanti; i++) for (const lista of perArea) if (lista[i] && !presi.includes(lista[i]) && presi.length < quanti) presi.push(lista[i]);
  return presi;
}

/** Gli ultimi articoli, per la home: dal più recente, uno per argomento (tre usciti insieme sul retinolo contano uno). */
export function recenti(quanti = 5): Articolo[] {
  const visti = new Set<string>();
  return ARTICOLI.filter((a) => {
    const tema = a.approfondisce?.[0] || a.termini?.[0] || a.slug;
    return visti.has(tema) ? false : !!visti.add(tema);
  }).slice(0, quanti);
}
