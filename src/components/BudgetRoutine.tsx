'use client';

import { euro } from '@/lib/formato';
import { estremiBudget, type Risultato } from '@/lib/motore';

// QUANTO VUOI SPENDERE (25/12/2026). Prima era l'ultima domanda del test, «Quanto vuoi spendere per iniziare?»: si rispondeva senza
// aver visto un prezzo. Ora si sceglie qui, col totale davanti, e la routine si rifà mentre si sposta il cursore. La regola è
// quella di sempre (motore.ts, dentroIlBudget): dove serve, al posto della prima scelta entra l'alternativa. Il cursore va dalla
// routine più economica a quella con tutte le prime scelte, quindi una cifra che non ci sta non si può chiedere.
const PASSO = 5;
export default function BudgetRoutine({ r, tetto, cambia }: { r: Risultato; tetto: number; cambia: (n: number) => void }) {
  const e = estremiBudget(r), lo = Math.ceil(e.da / PASSO) * PASSO, hi = Math.ceil(e.a / PASSO) * PASSO;
  if (e.passaggi < 2 || hi - lo < 2 * PASSO) return null;
  const v = tetto && tetto < hi ? Math.max(lo, tetto) : hi, limite = v < hi;
  return (
    <section className="carta pila budget-routine" aria-labelledby="budget-t" style={{ ['--gap' as string]: '6px' }}>
      <h2 id="budget-t" className="titolo-3">Quanto vuoi spendere?</h2>
      <p className="budget-cifra" aria-live="polite">{limite ? <>Fino a <b>{euro(v)}</b></> : <>Tutta la routine, <b>{euro(e.a)}</b></>}</p>
      <div className="prezzo-scala uno">
        <div className="prezzo-binario"><b style={{ left: 0, right: `${100 - ((v - lo) / (hi - lo)) * 100}%` }} /></div>
        <input type="range" min={lo} max={hi} step={PASSO} value={v} aria-label="Quanto vuoi spendere per tutta la routine" aria-valuetext={limite ? `fino a ${euro(v)}` : 'senza limite'}
          onChange={(x) => { const n = Number(x.target.value); cambia(n >= hi ? 0 : n); }} />
      </div>
      <p className="piccolo">{limite && r.budget
        ? <>La routine costa <strong>{euro(r.budget.totale)}</strong>: in ogni passaggio, il prodotto segnato «Nel tuo budget».</>
        : 'Queste sono le prime scelte. Se vuoi spendere meno sposta il cursore: dove serve entra l’alternativa.'}</p>
    </section>
  );
}
