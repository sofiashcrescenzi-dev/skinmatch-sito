import Link from 'next/link';
import { immagine } from '@/lib/dati';
import Scorre from '@/components/Scorre';
import type { Pannello } from '@/lib/contesti';

// L'APERTURA DELLE PAGINE CON UN ELENCO (24/12/2026, restyling 2027): categoria, selezione, categoria per tipo di pelle, attivo.
// Titolo, una frase, la foto nelle due mezzelune del segno e i pannelli del contesto: come si sceglie, per quale pelle, quali
// attivi contano, che cosa leggere. Sul telefono i pannelli stanno su una riga che scorre col dito (del secondo si legge già il titolo, e con la tastiera si va con le frecce),
// così sotto si vede già il primo prodotto; su schermo largo sono colonne. Niente riquadri: un filo sopra ogni pannello.

/** Una foto tagliata nelle due mezzelune del segno. `classe` decide la misura. */
export function Mezze({ nome, classe = '', sizes = '120px', priorita, alt = '' }: { nome: string; classe?: string; sizes?: string; priorita?: boolean; alt?: string }) {
  const im = immagine(nome);
  if (!im) return null;
  const foto = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={im.piccola} srcSet={`${im.piccola} 800w, ${im.src} 1600w`} sizes={sizes} alt="" loading={priorita ? 'eager' : 'lazy'} fetchPriority={priorita ? 'high' : undefined} decoding="async" style={im.fuoco ? { objectPosition: im.fuoco } : undefined} />
  );
  return <span className={`mezze ${classe}`} {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}><span>{foto}</span><span>{foto}</span></span>;
}

export default function Apertura({ via, titolo, intro, foto, pannelli }: { via: [string, string][]; titolo: string; intro: React.ReactNode; foto?: string; pannelli: Pannello[] }) {
  return (
    <header className="ap">
      <nav className="briciole" aria-label="Dove sei">
        {via.map(([href, nome], i) => <span key={href}>{i > 0 && <span aria-hidden="true">/</span>}<Link href={href}>{nome}</Link></span>)}
      </nav>
      <div className="ap-testa">
        <h1 className={titolo.length > 34 ? 'ap-lungo' : undefined}>{titolo}</h1>
        <p className="ap-intro">{intro}</p>
        {foto && <Mezze nome={foto} classe="ap-mezze" sizes="(max-width: 760px) 170px, 600px" priorita alt={immagine(foto)?.alt || titolo} />}
      </div>
      <Pannelli pannelli={pannelli} />
    </header>
  );
}

export function Pannelli({ pannelli }: { pannelli: Pannello[] }) {
  if (!pannelli.length) return null;
  return (
    <Scorre nome="Che cosa sapere prima di scegliere" className="ap-pannelli" style={{ ['--quanti' as string]: pannelli.length }}>
      {pannelli.map((p) => (
        <section key={p.titolo} className="ap-pannello">
          <h2>{p.titolo}</h2>
          {p.testo && <p>{p.testo}</p>}
          {p.lista && <ul className="ap-lista">{p.lista.map((x) => <li key={x}>{x}</li>)}</ul>}
          {p.righe && (
            <ul className="ap-righe">
              {p.righe.map((r) => <li key={r.nome}>{r.href ? <Link href={r.href}><b>{r.nome}</b>{r.dice && <span>{r.dice}</span>}</Link> : <span className="ap-ferma"><b>{r.nome}</b>{r.dice && <span>{r.dice}</span>}</span>}</li>)}
            </ul>
          )}
        </section>
      ))}
    </Scorre>
  );
}
