import Header from '@/components/Header';
import Piede from '@/components/Piede';
import Guasti from '@/components/Guasti';
import Arrivi from '@/components/Arrivi';
import CarteAperte from '@/components/CarteAperte';
import RiquadroInvito from '@/components/RiquadroInvito';
import { ARTICOLI, NOZIONI } from '@/lib/dati';
import { acceso, CLASSI } from '@/lib/ritocchi';
import '../ritocchi.css';
import '../materia.css';
import '../test-vivi.css';

export default function SitoLayout({ children }: { children: React.ReactNode }) {
  const rivista = ARTICOLI.length > 0 || NOZIONI.length > 0; // la Rivista ha anche «Lo sapevi che» (23/10)
  return (
    <>
      {/* «Salta al contenuto» (23/11/2026, il PO: «sì» a «fuoco-tastiera»): il primo tasto Tab porta oltre il menu. */}
      <a className="salta" href="#contenuto">Salta al contenuto</a>
      {/* la barra prende il vetro della materia nuova (27/12/2026), non gli altri ritocchi */}
      <div className={acceso('materia') ? 'r-materia' : undefined} style={{ display: 'contents' }}><Header rivista={rivista} /></div>
      {/* .sito-pagine (20/11/2026): il movimento delle pagine pubbliche (globals.css, «Luccichio») non tocca l'admin, che
          usa le stesse classi. display: contents: per l'impaginazione non c'è nessuna scatola in più. */}
      <span id="contenuto" tabIndex={-1} />
      <div className={`sito-pagine${CLASSI}`} style={{ display: 'contents' }}>{children}</div>
      <Piede rivista={rivista} />
      <Guasti />
      <Arrivi />
      {/* il bottone tondo delle card «cozy» (20/12/2026): un ascoltatore solo per la pagina */}
      <CarteAperte />
      {/* «potremmo perderci di vista» (26/12/2026): dopo dieci secondi di visita, in basso */}
      <RiquadroInvito />
    </>
  );
}
