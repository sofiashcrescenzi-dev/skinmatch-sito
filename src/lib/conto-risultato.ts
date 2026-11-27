// Il risultato del telefono pronto per Il mio Skinmatch (vedi lib/conto.ts). Separato perché porta dietro il motore.
import { consiglia, type Risposte } from './motore';
import { percorsoPerId } from './dati';
import { SANITARIE, MEDICI } from './conto';

// un risultato del telefono, pronto per l'account: solo viso e cute, solo le risposte non sanitarie, profilo ricalcolato
// su quelle. Dal test completo escono due risultati (viso e cute); gli integratori restano nel telefono.
export type PerConto = { percorso: 'viso' | 'cute'; risposte: Risposte; biotipo: string | null };
export function perConto(percorso: string, risposte: Risposte): PerConto[] {
  const quali = percorso === 'completo' ? ['viso', 'cute'] : percorso === 'viso' || percorso === 'cute' ? [percorso] : [];
  const out: PerConto[] = [];
  for (const id of quali) {
    const pc = percorsoPerId(id);
    if (!pc) continue;
    const pulite: Risposte = {};
    for (const d of pc.domande) if (!SANITARIE.has(d) && risposte[d] !== undefined) pulite[d] = risposte[d];
    if (Object.keys(pulite).length < 3) continue;
    let biotipo: string | null = null;
    try {
      const r = consiglia(pc, pulite);
      const a = r.aree[0];
      const b = [a?.biotipo, ...(a?.tratti || [])].find((x) => x && !MEDICI.has(x.id));
      biotipo = b?.id || null;
    } catch { /* il profilo si ricalcola quando si apre */ }
    out.push({ percorso: id as 'viso' | 'cute', risposte: pulite, biotipo });
  }
  return out;
}

