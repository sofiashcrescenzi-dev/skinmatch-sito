// LE RIGHE DI CONTESTO SOPRA GLI ELENCHI (24/12/2026, il PO: «le categorie devono avere un po' più di contesto sopra, non
// possono partire solo con una lista di prodotti»). I testi stanno in src/data/contesti.json: vedi la nota in cima al file.
import contesti from '@/data/contesti.json';
import { ARTICOLI, ATTIVI, type Attivo } from './dati';
import { ingredienti } from './percorsi';
import { nelGruppo } from './catalogo';

type Voce = { bozza?: boolean; scegli: string; attiviTitolo?: string; attivi: { attivo?: string; termine?: string; nome?: string; dice: string }[]; leggi: string[] };
const DATI = contesti as unknown as { voci: Record<string, Voce>; intanto: Record<string, string[]> };
const BOZZE = process.env.NEXT_PUBLIC_BOZZE === '1';

export type Riga = { href: string; nome: string; dice?: string };
export type Contesto = { titolo: string; scegli: string; attiviTitolo: string; attivi: Riga[]; leggi: Riga[] };

const SENZA_ATTIVI = ['shampoo', 'capelli', 'salone', 'barba', 'integratori'];
const corto = (a: Attivo) => a.nome.split(' (')[0];
const prima = (t: string) => (t.match(/^.*?[.!?](?=\s|$)/)?.[0] || t).replace(/[;:].*$/, '').replace(/\.$/, '');
const minuscola = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** `senza`: gli articoli che la pagina mostra già fra i prodotti (lib/letture.ts), per non ripeterli. */
export function contestoDi(id: string, senza: string[] = []): Contesto {
  const v = DATI.voci[id];
  // i collegamenti agli articoli della Rivista sono già pubblicati: valgono anche quando la voce è una bozza
  const leggi = (v?.leggi || []).filter((s) => !senza.includes(s)).map((s) => ARTICOLI.find((a) => a.slug === s)).filter((a) => !!a).map((a) => ({ href: `/rivista/${a!.slug}`, nome: a!.titolo.split(': ')[0] }));
  if (v && (BOZZE || !v.bozza)) {
    const attivi = v.attivi.map((r) => {
      const a = ATTIVI.find((x) => x.id === r.attivo);
      return a ? { href: `/ingredienti/${a.id}`, nome: r.nome || corto(a), dice: r.dice } : r.termine ? { href: `/glossario#${r.termine}`, nome: r.nome!, dice: r.dice } : null;
    }).filter((r) => !!r);
    return { titolo: 'Come si sceglie', scegli: v.scegli, attiviTitolo: v.attiviTitolo || 'Gli attivi che contano', attivi, leggi };
  }
  // senza la voce approvata: la frase della Rivista e gli attivi più presenti nel gruppo, con le parole di attivi.json
  // (per capelli e integratori no: attivi.json parla della pelle del viso)
  const gruppo = SENZA_ATTIVI.includes(id) ? [] : nelGruppo(id);
  const attivi = ingredienti().map((a) => [a, gruppo.filter((p) => p.scheda?.attivi.some((x) => a.nomi.includes(x.nome))).length] as const)
    .filter(([, n]) => n > 2).sort((x, y) => y[1] - x[1]).slice(0, 3)
    .map(([a]) => ({ href: `/ingredienti/${a.id}`, nome: corto(a), dice: `per ${minuscola(prima(a.per_chi))}` }));
  const scegli = (DATI.intanto[id] || []).map((f) => (/[.!?]$/.test(f) ? f : `${f}.`)).join(' ').replaceAll("'", '’');
  return { titolo: 'Da sapere', scegli, attiviTitolo: 'Gli attivi più presenti', attivi, leggi };
}

/** Le frasi di «intanto» che nella Rivista non ci sono più: devono restare parole già pubblicate (guardiani.ts). */
export function frasiNonPubblicate(): string[] {
  const piano = (s: string) => s.replaceAll('’', "'").replace(/\*\*/g, '').replace(/\s+/g, ' ');
  const tutto = piano(ARTICOLI.map((a) => `${a.sommario} ${a.testo}`).join(' '));
  return Object.entries(DATI.intanto).flatMap(([id, ff]) => ff.filter((f) => !tutto.includes(piano(f))).map((f) => `${id}: ${f}`));
}
