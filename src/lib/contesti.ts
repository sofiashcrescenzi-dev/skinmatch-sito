// I CONTESTI (24/12/2026, restyling 2027; il PO: «le categorie o sub categorie devono avere un po' più di contesto sopra, non
// possono partire solo con una lista di prodotti»). I testi stanno in src/data/contesti.json.
// ⚠️ LE BOZZE NON VANNO ONLINE, come nel glossario e nelle nozioni: una voce con `bozza: true` non si mostra finché Sofia non
// l'ha riletta. Al suo posto la pagina usa testi già pubblicati (descrizione, attivi.json, biotipi.json, Rivista), così il
// contesto c'è comunque. Le frasi di `intanto` («Come si sceglie» finché la voce è una bozza) sono copiate dalla Rivista parola per
// parola, e il guardiano controlla che ci siano ancora. In anteprima le bozze si vedono con NEXT_PUBLIC_BOZZE=1.
import contesti from '@/data/contesti.json';
import { ARTICOLI, ATTIVI, biotipoPerId, type Attivo } from './dati';
import { incrocio, incrociDellaCategoria, ingredienti, PER } from './percorsi';
import { nelGruppo } from './catalogo';

type Riga = { biotipo?: string; attivo?: string; termine?: string; nome?: string; dice: string };
type Voce = { bozza?: boolean; intro?: string; scegli: string; pelli?: Riga[]; pelliTitolo?: string; attivi: Riga[]; attiviTitolo?: string; leggi: string[] };
export type Esteso = { bozza?: boolean; cosa: string; fa: string; quanto: string; tempi: string; bene: string[][]; separato: string[][]; leggi: string };
export type Domande = { bozza?: boolean; titolo: string; domande: { id: string; testo: string; risposte: [string, string][] }[]; esiti: Record<string, [string, string]>; note: Record<string, string> };

export const BOZZE = process.env.NEXT_PUBLIC_BOZZE === '1';
const visibile = <T extends { bozza?: boolean }>(v?: T): T | undefined => (v && (BOZZE || !v.bozza) ? v : undefined);
const DATI = contesti as unknown as { voci: Record<string, Voce>; intanto: Record<string, string[]>; attivi: Record<string, Esteso>; pagine: Record<string, string>; domande?: Domande };

/** Un attivo per esteso, dal nome che ha nella scheda («acido glicolico»). */
export const esteso = (nome: string) => visibile(DATI.attivi[nome]);
/** Un attivo per esteso, dalla sua pagina (/ingredienti/<id>). */
export const estesoDellaPagina = (id: string) => esteso(DATI.pagine[id] || '');
export const domande = () => visibile(DATI.domande);

export type RigaPannello = { href?: string; nome: string; dice?: string };
export type Pannello = { titolo: string; testo?: string; righe?: RigaPannello[]; lista?: string[] };

const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const corto = (a: Attivo) => a.nome.split(' (')[0];
const prima = (t: string) => (t.match(/^.*?[.!?](?=\s|$)/)?.[0] || t);

/** Dove porta un tipo di pelle da una categoria: la pagina «crema viso per pelle grassa» se esiste, se no il tipo di pelle. */
const versoPelle = (biotipo: string, categoria: string) => (incrocio(biotipo, categoria) ? `/biotipi/${biotipo}/${categoria}` : `/biotipi/${biotipo}`);

const riga = (r: Riga, categoria: string): RigaPannello | null => {
  if (r.biotipo) return biotipoPerId(r.biotipo) ? { href: versoPelle(r.biotipo, categoria), nome: r.nome!, dice: r.dice } : null;
  if (r.termine) return { href: `/glossario#${r.termine}`, nome: r.nome!, dice: r.dice };
  const a = ATTIVI.find((x) => x.id === r.attivo);
  return a ? { href: `/ingredienti/${a.id}`, nome: r.nome || corto(a), dice: r.dice } : null;
};
/** Una guida della Rivista in una riga corta: il titolo fino ai due punti, che nell'apertura basta a capire di che cosa parla. */
export const rigaGuida = (a: { slug: string; titolo: string }): RigaPannello => ({ href: `/rivista/${a.slug}`, nome: a.titolo.split(': ')[0], dice: a.titolo.includes(': ') ? 'la guida nella Rivista' : undefined });
const guide = (slugs: string[]): RigaPannello[] => slugs.map((s) => ARTICOLI.find((a) => a.slug === s)).filter((a) => !!a).map((a) => rigaGuida(a!));

// gli attivi più frequenti di un gruppo, con la frase già pubblicata: serve quando la voce è ancora una bozza
function attiviPresenti(id: string): RigaPannello[] {
  const g = nelGruppo(id);
  const conta = ingredienti().map((a) => [a, g.filter((p) => p.scheda?.attivi.some((x) => a.nomi.includes(x.nome))).length] as const);
  return conta.filter(([, n]) => n > 2).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([a]) => ({ href: `/ingredienti/${a.id}`, nome: corto(a), dice: maiuscola(prima(a.per_chi).replace(/[;:].*$/, '').replace(/\.$/, '')) }));
}

const TEST_DI: Record<string, [string, string]> = {
  shampoo: ['/test?percorso=cute', 'Il test della cute'], capelli: ['/test?percorso=cute', 'Il test della cute'], salone: ['/test?percorso=cute', 'Il test della cute'],
  integratori: ['/test?percorso=integrazione', 'Il test dell’integrazione'],
};

/** Le frasi di `intanto` che nella Rivista non ci sono più: devono restare parole già pubblicate (guardiani.ts). */
export function intantoNonPubblicati(): string[] {
  const piano = (s: string) => s.replaceAll('’', "'").replace(/\*\*/g, '').replace(/\s+/g, ' ');
  const tutto = piano(ARTICOLI.map((a) => `${a.sommario} ${a.testo}`).join(' '));
  return Object.entries(DATI.intanto).flatMap(([id, ff]) => ff.filter((f) => !tutto.includes(piano(f))).map((f) => `${id}: ${f}`));
}

/** L'apertura di una categoria o di una selezione: la frase sotto il titolo e i pannelli. */
export function contestoDelGruppo(id: string, descrizione: string, tipo: 'categoria' | 'tag'): { intro: string; pannelli: Pannello[] } {
  const v = visibile(DATI.voci[id]);
  const [testHref, testNome] = TEST_DI[id] || ['/test?percorso=viso', 'Il test della pelle'];
  // le guide sono collegamenti ad articoli già pubblicati: valgono anche quando la voce è una bozza
  const letture = [...guide(DATI.voci[id]?.leggi || []), { href: testHref, nome: testNome, dice: 'dice quali vanno bene per te' }];
  const leggi: Pannello = { titolo: 'Per approfondire', righe: letture };
  if (v) {
    const righe = (rr?: Riga[]) => (rr || []).map((r) => riga(r, tipo === 'categoria' ? id : '')).filter((r): r is RigaPannello => !!r);
    return {
      intro: v.intro || descrizione,
      pannelli: [
        { titolo: 'Come si sceglie', testo: v.scegli },
        ...(v.pelli?.length ? [{ titolo: v.pelliTitolo || 'Per quale pelle', righe: righe(v.pelli) }] : []),
        { titolo: v.attiviTitolo || 'Gli attivi che contano', righe: righe(v.attivi) },
        leggi,
      ],
    };
  }
  // senza la voce approvata: gli attivi presenti, i tipi di pelle con una pagina loro e le guide, tutto già pubblicato
  const attivi = attiviPresenti(id);
  const scegli = (DATI.intanto[id] || []).map((f) => (/[.!?]$/.test(f) ? f : `${f}.`)).join(' ').replaceAll("'", '’');
  const tipi = tipo === 'categoria' ? incrociDellaCategoria(id).filter((x) => ['secca', 'seborroica-idratata', 'pelle-mista', 'cute-grassa', 'secco-desquamante', 'capelli-secchi'].includes(x.biotipo)).slice(0, 3) : [];
  return {
    intro: descrizione,
    pannelli: [
      ...(scegli ? [{ titolo: 'Come si sceglie', testo: scegli }] : []),
      ...(tipi.length ? [{ titolo: ['shampoo', 'capelli'].includes(id) ? 'Per quale cute' : 'Per quale pelle', righe: tipi.map((x) => ({ href: `/biotipi/${x.biotipo}/${id}`, nome: maiuscola(PER[x.biotipo]), dice: undefined })) }] : []),
      ...(attivi.length ? [{ titolo: 'Gli attivi più presenti', righe: attivi }] : []),
      leggi,
    ],
  };
}
