// L'APERTURA VIVA (prova del 25/12/2026, il PO: «mantenendo la stessa struttura, i blocchi possono essere pensati in maniera più
// esteticamente appagante? o attraverso una animazione più completa?»). «La tua pelle. La tua routine.» diventa quello che si vede:
// la mezzaluna di sinistra è la pelle, quella di destra per qualche secondo si gira e mostra la routine, un passaggio alla volta,
// coi prodotti veri che il motore sceglie per un profilo d'esempio. Alla fine tornano i due volti di sempre. Tre giri, poi ferma.
// Solo CSS (blocchi.css); con «riduci movimento» restano i due volti.
import { PRODOTTI, type Prodotto } from '@/lib/catalogo';
import { BIOTIPI, TEST } from '@/lib/dati';
import { consiglia, type Risposte } from '@/lib/motore';
import { ritaglio } from '@/lib/ritaglio';

// le risposte d'esempio, per posto dell'opzione nella domanda: pelle secca che tira, una routine di quattro prodotti
const ESEMPIO: Record<string, number> = { eta: 1, tzona: 0, guance: 0, tira: 1, crema: 1, passi: 1, condizioni: 3, evitare: 3, budget: 3 };
export type PassoVero = { nome: string; quando: string; prodotto: Prodotto };
export function routineVera(): { profilo: string; passi: PassoVero[] } {
  const percorso = TEST.percorsi.find((p) => p.id === 'viso')!;
  const risposte: Risposte = {};
  for (const d of TEST.domande) risposte[d.id] = d.opzioni[ESEMPIO[d.id] ?? 0].id;
  const area = consiglia(percorso, risposte).aree.find((a) => a.area === 'pelle');
  const passi: PassoVero[] = [];
  for (const p of area?.passaggi || []) {
    const s = [p.consigliato, p.alternativa].find((x) => x && ritaglio(x.prodotto));
    if (s) passi.push({ nome: p.passaggio.nome === 'Protezione solare' ? 'Solare' : p.passaggio.nome === 'Detersione' ? 'Detergente' : p.passaggio.nome, quando: '', prodotto: s.prodotto });
  }
  return { profilo: area?.biotipo?.titolo || '', passi: passi.slice(0, 4) };
}

export default function AperturaViva({ credito }: { credito?: string }) {
  const { profilo, passi } = routineVera();
  const foto = <img src="/immagini/home-800.webp" srcSet="/immagini/home-800.webp 800w, /immagini/home-1600.webp 1600w" sizes="(max-width: 760px) 90vw, 520px" alt="" fetchPriority="high" decoding="async" />;
  return (
    <div className="av">
      <div className="mezze av-mezze" role="img" aria-label="Due pelli diverse nelle due mezzelune di Skinmatch; a destra compare la routine, un prodotto alla volta">
        <span>{foto}</span>
        <span>{foto}
          {passi.length === 4 && <span className="av-lato" aria-hidden="true">
            {passi.map((p, i) => {
              const r = ritaglio(p.prodotto)!;
              return <span key={p.nome} className="av-passo" style={{ ['--i' as string]: i }}>
                <b>{p.nome}</b>
                <img src={r.grande} alt="" loading="lazy" decoding="async" />
              </span>;
            })}
          </span>}
        </span>
      </div>
      <div className="av-piede">
        {passi.length === 4 && <span className="av-esempio">Una routine d’esempio, per {profilo.toLowerCase()}</span>}
        {credito && <small className="credito">Foto di {credito} su Pexels</small>}
      </div>
    </div>
  );
}
