// LE RISPOSTE DI PRIMA, LETTE COL TEST DI OGGI (25/12/2026). Dal 25/12 le domande «pori», «crema» e «spella» non ci sono più, la
// pelle che si spella sta in «tira», e macchie e rasatura hanno risposte nuove. Chi ha un test salvato (nell'account, nel telefono,
// nell'armadietto) non deve rifarlo: qui le sue risposte diventano quelle di oggi. Chi ha già risposto al test nuovo passa intatto.
// ⚠️ Niente import dei dati: è una traduzione fissa fra due versioni del test. Se una risposta non si traduce, la domanda resta senza
// risposta, che il motore sa già trattare.
type Risposte = Record<string, string | string[]>;

const ACQUA: Record<string, Record<string, number>> = {
  tira: { bene: 0, poco: 1, molto: 2 }, spella: { mai: 0, 'a-volte': 1, spesso: 2 }, crema: { assorbe: 0, beve: 2, unta: 0 },
};
const una = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';

export function diOggi(r: Risposte): Risposte {
  const vecchio = 'spella' in r || 'crema' in r || 'pori' in r || ['qualcuna', 'molte'].includes(una(r.macchie)) || ['no', 'irritata', 'ok'].includes(una(r.barba));
  if (!vecchio) return r;
  const { pori: _p, spella: _s, crema: _c, ...n } = r;
  void _p; void _s; void _c;
  if ('spella' in r || 'crema' in r) {
    // le tre domande sull'acqua si sommavano: da 3 punti la pelle era disidratata
    const idr = Object.entries(ACQUA).reduce((t, [d, v]) => t + (v[una(r[d])] || 0), 0);
    n.tira = idr >= 3 ? (una(r.tira) === 'molto' ? 'molto' : 'ruvida') : idr ? 'poco' : 'bene';
  }
  if (['qualcuna', 'molte'].includes(una(r.macchie))) n.macchie = 'sparse';
  if (['no', 'irritata', 'ok'].includes(una(r.barba))) {
    n.barba = 'lame';
    if (una(r.barba) === 'ok') n.dopobarba = 'bruciore'; // «Senza regolarità, e a volte la pelle si irrita»
  }
  return n;
}

// ⚠️ IL BUDGET NON È PIÙ UNA DOMANDA (25/12/2026): si sceglie nel risultato, col prezzo davanti (components/BudgetRoutine.tsx). La cifra
// sta fra le risposte, «budget»: '120'; si leggono ancora quelle di prima («fino-100», «consigliami»).
export const budgetDi = (r: Risposte): number => Number(una(r.budget).replace(/^fino-/, '')) || 0;
