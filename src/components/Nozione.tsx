import Link from 'next/link';
import { TIPO_NOZIONE, TERMINI, immagine, type Nozione as N } from '@/lib/dati';
import Foto from '@/components/Foto';
import Lune, { haLune, luneNozione } from '@/components/Lune';
import { acceso } from '@/lib/ritocchi';

// UNA NOZIONE (23/10/2026): la pausa del test e la carta della Rivista, «Lo sapevi che…».
// ⚠️ SI LEGGE E BASTA (25/10/2026, Federico: «non devono essere altre scelte multiple o altri lavori da fare,
// devono essere cose da leggere»): niente domande, niente bottoni. Il fatto, la fonte, e se serve un approfondimento.
// Nel test il link di approfondimento apre una scheda nuova, per non perdere il punto del test.
// La foto (24/10/2026, Federico: «un'immagine rappresentativa quando c'è una nozione») è public/immagini/
// nozione-<id>, scelta su Pexels con i crediti in crediti.json; se non c'è, la carta resta senza.
export default function Nozione({ n, livello = 'h2', nuovaScheda = false }: { n: N; livello?: 'h1' | 'h2' | 'h3'; nuovaScheda?: boolean }) {
  const Titolo = livello;
  const fuori = nuovaScheda ? { target: '_blank', rel: 'noopener' } : {};
  const lune = luneNozione(n.id);
  return (
    <article className="carta nozione pila" data-tipo={n.tipo}>
      {/* dal 28/12/2026 (stile «vetro e mezzelune») la fotografia lascia il posto al disegno; senza una scena giusta, solo testo */}
      {haLune(lune) && <Lune nome={lune} classe="foto-nozione lune-riquadro" priorita={livello === 'h1'} larga={livello === 'h1' ? '(max-width: 760px) 45vw, 300px' : '180px'} />}
      {!acceso('materia') && immagine(`nozione-${n.id}`) && <Foto nome={`nozione-${n.id}`} className="foto-nozione" credito priorita={livello === 'h1'} sizes={livello === 'h1' ? '(max-width: 760px) 100vw, 720px' : '(max-width: 760px) 100vw, 400px'} />}
      <span className="etichetta">{TIPO_NOZIONE[n.tipo]}</span>
      <Titolo className={livello === 'h1' ? 'titolo-2' : 'titolo-3'}>{n.titolo}</Titolo>
      <p>{n.testo}</p>
      <p className="piccolo">
        Fonte: <a className="link" href={n.fonte} target="_blank" rel="noopener nofollow">{n.fonte_nome}</a>
        {/* un termine ancora in bozza non è nel glossario online: niente link a un'ancora che non c'è (13/11/2026) */}
        {n.legame && !(n.legame.startsWith('/glossario#') && !TERMINI.some((t) => t.id === n.legame!.slice(11))) && <> · <Link className="link" href={n.legame} {...fuori}>Approfondisci</Link></>}
      </p>
    </article>
  );
}
