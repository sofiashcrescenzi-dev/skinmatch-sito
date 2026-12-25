'use client';
// QUALE PELLE HAI?, CON LO SPECCHIO (prova del 25/12/2026). Stesse frasi, stesso ordine. Su schermo grande accanto alla lista c'è lo
// specchio: due mezzelune grandi con la foto della frase su cui passi, che si chiudono quando la scegli. Sul telefono la frase che
// arriva a metà schermo si accende e le sue mezzelune si uniscono (solo CSS, legato allo scorrimento).
import Link from 'next/link';
import { useState } from 'react';

export type Frase = { id: string; frase: string; titolo: string; foto?: string; fuoco?: string; tono: string };
export default function SpecchioVivo({ frasi }: { frasi: Frase[] }) {
  const [qui, setQui] = useState(0);
  const mezze = (f: Frase) => [0, 1].map((k) => <span key={k}>{f.foto && <img src={f.foto} alt="" loading="lazy" decoding="async" style={f.fuoco ? { objectPosition: f.fuoco } : undefined} />}</span>);
  return (
    <div className="xv">
      <ul className="xv-lista">
        {frasi.map((f, i) => (
          <li key={f.id}>
            <Link href={`/biotipi/${f.id}`} className={`xv-riga${i === qui ? ' qui' : ''}`} style={{ ['--tono' as string]: f.tono }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setQui(i); }} onFocus={() => setQui(i)}>
              <span className="xv-piccole" aria-hidden="true">{mezze(f)}</span>
              <span className="xv-testo"><span className="xv-frase">«{f.frase}»</span><span className="xv-nome">{f.titolo} <span aria-hidden="true">→</span></span></span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="xv-specchio" aria-hidden="true">
        {frasi.map((f, i) => <div key={f.id} className={`xv-grande${i === qui ? ' qui' : ''}`} style={{ ['--tono' as string]: f.tono }}>{mezze(f)}</div>)}
      </div>
    </div>
  );
}
