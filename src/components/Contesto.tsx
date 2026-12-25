import Link from 'next/link';
import { contestoDi } from '@/lib/contesti';

// Qualche riga prima dell'elenco (ritocco «contesto»): come si sceglie, quali attivi contano, che cosa leggere.
// Testo e collegamenti, niente riquadri: sta fra l'apertura e i filtri della pagina di oggi.
export default function Contesto({ id, senza = [] }: { id: string; senza?: string[] }) {
  const c = contestoDi(id, senza);
  if (!c.scegli && !c.attivi.length && !c.leggi.length) return null;
  return (
    <section className="ctx" aria-label="Prima di scegliere">
      {c.scegli && <div><h2 className="titolo-3">{c.titolo}</h2><p>{c.scegli}</p></div>}
      {c.attivi.length > 0 && (
        <div>
          <h2 className="titolo-3">{c.attiviTitolo}</h2>
          <ul>{c.attivi.map((a) => <li key={a.nome}><Link href={a.href}>{a.nome}</Link>{a.dice && <span>: {a.dice}</span>}</li>)}</ul>
        </div>
      )}
      {c.leggi.length > 0 && (
        <div>
          <h2 className="titolo-3">Nella Rivista</h2>
          <ul>{c.leggi.map((a) => <li key={a.href}><Link href={a.href}>{a.nome}</Link></li>)}</ul>
        </div>
      )}
    </section>
  );
}
