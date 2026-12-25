// LA SCELTA DELLA ROUTINE (28/11/2026, Federico: «quando salvi, deve aprirsi un pop up dove scegli i prodotti [...]
// puoi decidere di ricaricare la scelta [...] se in database abbiamo più prodotti di stessa fascia di prezzo che coprono
// un biotipo, fai decidere all'utente se vuole ricaricarne un altro simile, a quel punto si adegua anche la scelta più
// economica. in questo modo tracciamo anche quali prodotti la gente preferisce skippare, ovviamente puoi anche andare
// indietro»).
//
// Le regole, una per concetto (25/12/2026: sono quelle del motore, in motore-scelta.ts, così il test e la scelta a mano dicono
// la stessa cosa):
// - «un altro simile»: fra i candidati del passo (motore.ts, `candidati`), quelli che fanno lo stesso lavoro per la stessa
//   pelle, con la foto, dal 40% in meno alla metà in più del prezzo del consigliato, mai lo stesso prodotto sotto un altro nome;
// - l'alternativa che costa meno si ricalcola sul nuovo consigliato: stesso lavoro, almeno un quarto in meno, mai una copia;
// - la persona sceglie per ogni passo: il consigliato, quello che costa meno, oppure toglie il passo.
import type { PassaggioScelto, Scelto } from './motore';
import { alternative, altriSimili, type Voto } from './motore-scelta';

export type Verso = 'consigliato' | 'economico';
export type SceltaPasso = { chiave: string; ps: PassaggioScelto; top: Scelto; alt: Scelto | null; verso: Verso; tolto: boolean; storia: string[]; saltati: string[] };

const voto = (s: Scelto): Voto => ({ x: s.prodotto, c: s.compat });
const scelti = (ps: PassaggioScelto, voti: Voto[]) => voti.map((v) => ps.candidati!.find((c) => c.prodotto.id === v.x.id)!);

export function riserve(ps: PassaggioScelto): Scelto[] {
  if (!ps.candidati?.length || !ps.regole) return [];
  return scelti(ps, altriSimili(voto(ps.consigliato), ps.candidati.map(voto), ps.regole));
}

export function alternativaPer(ps: PassaggioScelto, top: Scelto): Scelto | null {
  if (!ps.candidati?.length || !ps.regole || top.prodotto.id === ps.consigliato.prodotto.id) return ps.alternativa;
  return scelti(ps, alternative(voto(top), ps.candidati.map(voto), ps.regole))[0] || null;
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
