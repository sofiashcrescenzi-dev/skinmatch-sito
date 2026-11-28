// LA SCELTA DELLA ROUTINE (28/11/2026, Federico: «quando salvi, deve aprirsi un pop up dove scegli i prodotti [...]
// puoi decidere di ricaricare la scelta [...] se in database abbiamo più prodotti di stessa fascia di prezzo che coprono
// un biotipo, fai decidere all'utente se vuole ricaricarne un altro simile, a quel punto si adegua anche la scelta più
// economica. in questo modo tracciamo anche quali prodotti la gente preferisce skippare, ovviamente puoi anche andare
// indietro»).
//
// Le regole, una per concetto:
// - «un altro simile»: fra i candidati del passo (motore.ts, `candidati`), quelli della stessa fascia di prezzo del
//   consigliato (tier), con la compatibilità fino a 15 punti sotto il consigliato e mai sotto 50 (come l'alternativa del
//   motore), con la foto, mai lo
//   stesso prodotto sotto un altro nome;
// - l'alternativa che costa meno si ricalcola sul nuovo consigliato con le regole del motore: almeno un quinto in meno,
//   prima una simile davvero (simili.ts), se no dello stesso passaggio, zona e forma, compatibilità non sotto 50;
// - la persona sceglie per ogni passo: il consigliato, quello che costa meno, oppure toglie il passo.
import type { PassaggioScelto, Scelto } from './motore';
import { simili, menoCaro, zonaDi, formaDi, stessoProdotto } from './simili';

export type Verso = 'consigliato' | 'economico';
export type SceltaPasso = { chiave: string; ps: PassaggioScelto; top: Scelto; alt: Scelto | null; verso: Verso; tolto: boolean; storia: string[]; saltati: string[] };

const stessa = (a: Scelto, b: Scelto) => a.prodotto.id === b.prodotto.id || stessoProdotto(a.prodotto, b.prodotto);

export function riserve(ps: PassaggioScelto): Scelto[] {
  const tutti = ps.candidati || [];
  if (!tutti.length) return [];
  const soglia = Math.max(50, ps.consigliato.compat - 15);   // come l'alternativa del motore
  const tier = ps.consigliato.prodotto.tier;
  const visti: Scelto[] = [];
  for (const c of tutti) {
    if (c.prodotto.tier !== tier || c.compat < soglia || !c.prodotto.image || stessa(c, ps.consigliato)) continue;
    if (visti.some((v) => stessa(v, c))) continue;
    visti.push(c);
  }
  return visti;
}

export function alternativaPer(ps: PassaggioScelto, top: Scelto): Scelto | null {
  if (!ps.candidati) return ps.alternativa;
  const candidate = ps.candidati.filter((c) => !stessa(c, top) && menoCaro(c.prodotto, top.prodotto) && c.compat >= Math.max(50, top.compat - 15));
  const ordine = (u: Scelto, v: Scelto) => v.compat - u.compat || u.prodotto.price - v.prodotto.price;
  const vicina = (c: Scelto) => !!c.prodotto.scheda && !!top.prodotto.scheda && zonaDi(c.prodotto) === zonaDi(top.prodotto)
    && formaDi(c.prodotto) === formaDi(top.prodotto) && c.prodotto.scheda.passaggio === top.prodotto.scheda.passaggio;
  return candidate.filter((c) => simili(top.prodotto, c.prodotto)).sort(ordine)[0] || candidate.filter(vicina).sort(ordine)[0] || null;
}

export function iniziale(chiave: string, ps: PassaggioScelto): SceltaPasso {
  return { chiave, ps, top: ps.consigliato, alt: ps.alternativa, verso: ps.nelBudget === 'alternativa' && ps.alternativa ? 'economico' : 'consigliato', tolto: false, storia: [], saltati: [] };
}

// il prossimo simile, a giro: dopo l'ultimo si ricomincia dal consigliato
export function ricarica(s: SceltaPasso): SceltaPasso {
  const lista = [ps0(s), ...riserve(s.ps)];
  if (lista.length < 2) return s;
  const qui = Math.max(0, lista.findIndex((c) => c.prodotto.id === s.top.prodotto.id));
  const prossimo = lista[(qui + 1) % lista.length];
  if (prossimo.prodotto.id === s.top.prodotto.id) return s;
  return { ...s, top: prossimo, alt: alternativaPer(s.ps, prossimo), storia: [...s.storia, s.top.prodotto.id], saltati: [...s.saltati, s.top.prodotto.id] };
}
const ps0 = (s: SceltaPasso) => s.ps.consigliato;

export function indietro(s: SceltaPasso): SceltaPasso {
  if (!s.storia.length) return s;
  const id = s.storia[s.storia.length - 1];
  const prima = [ps0(s), ...(s.ps.candidati || [])].find((c) => c.prodotto.id === id);
  if (!prima) return s;
  return { ...s, top: prima, alt: alternativaPer(s.ps, prima), storia: s.storia.slice(0, -1), saltati: s.saltati.slice(0, -1) };
}

export const quanteRiserve = (s: SceltaPasso) => riserve(s.ps).length;
export const prodottoDi = (s: SceltaPasso) => (s.verso === 'economico' && s.alt ? s.alt : s.top);
