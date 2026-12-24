'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { visibile, api, fotoProfilo, iniziali, dentro } from '@/lib/conto';
import { leggiDaAgganciare, aggancia } from '@/lib/da-agganciare';

// Il risultato lasciato dalla finestra «Salva il tuo risultato» (components/conto/PopupSalva.tsx): appena la persona è dentro
// lo si manda al suo account, una volta (la bandierina evita il doppio invio fra due montaggi), e si cancella dal telefono.
let agganciando = false;

// L'ICONA DEL PROFILO NELLA TESTATA (28/11/2026, Federico: «l'header è più piccolo, invece del mio skinmatch andrei
// tranquillamente di icona del profilo, apre la finestra dove metti il mio SKMTC con login, registrati etc etc»).
// Al posto della scritta «Il mio Skinmatch», che allargava la pillola, un'icona che apre una finestrella:
// - fuori: «Il mio Skinmatch», due righe su cosa ci trovi, «Accedi» e «Registrati» (lo stesso link via email);
// - dentro: il saluto col nome pubblico, l'area, la routine, il profilo ed «Esci».
// In prova si vede solo dove l'area è aperta (visibile() in lib/conto.ts), come la voce di prima.
type Stato = { aperto?: boolean; io?: { nome_pubblico?: string | null; nome?: string | null; completo?: boolean; foto?: string | null } | null };

export default function ProfiloConto() {
  const [si, setSi] = useState(false);
  const [aperta, setAperta] = useState(false);
  const [stato, setStato] = useState<Stato | null>(null);
  const [agganciato, setAgganciato] = useState('');
  const [aspetta, setAspetta] = useState(false);
  const qui = usePathname();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setSi(visibile()), []);
  useEffect(() => setAperta(false), [qui]);
  useEffect(() => {
    if (agganciando || !dentro()) return;
    if (!leggiDaAgganciare().length) return;
    agganciando = true;
    (async () => {
      const come = await aggancia();
      // senza consenso, o con la sessione non ancora valida, il risultato resta nel telefono e si riprova alla prossima pagina
      // (dentro l'area la domanda c'è già: components/conto/IlMioSkinmatch.tsx)
      if (come !== 'salvato') { agganciando = false; if (come === 'aspetta' && !window.location.pathname.startsWith('/il-mio-skinmatch')) setAspetta(true); return; }
      setAgganciato('Risultato salvato nel tuo Skinmatch.');
      window.dispatchEvent(new Event('sm-conto'));
      // sulla pagina dell'area si ricarica una volta: il risultato appena agganciato compare senza rifare il test
      if (window.location.pathname.startsWith('/il-mio-skinmatch')) setTimeout(() => window.location.reload(), 900);
    })();
  }, [qui]);
  // Il mio Skinmatch avvisa quando cambia qualcosa (entrati, foto nuova): lo stato si richiede
  useEffect(() => {
    const cambia = () => setStato(null);
    window.addEventListener('sm-conto', cambia);
    return () => window.removeEventListener('sm-conto', cambia);
  }, []);
  // chi è dentro (il segno sm_dentro) vede subito la sua foto nell'icona: lo stato si chiede appena la pagina si apre
  useEffect(() => {
    const dentro = /(?:^|;\s*)sm_dentro=1/.test(document.cookie);
    if ((!aperta && !dentro) || stato) return;
    api<Stato>('/api/conto/stato').then((s) => setStato(s && !('errore' in s && s.errore) ? s : { io: null }));
  }, [aperta, stato]);
  useEffect(() => {
    if (!aperta) return;
    const fuori = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setAperta(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAperta(false); };
    document.addEventListener('mousedown', fuori);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuori); document.removeEventListener('keydown', esc); };
  }, [aperta]);
  if (!si) return null;
  const io = stato?.io;
  const esci = async () => {
    await api('/api/conto/esci', {});
    setStato({ io: null });
    window.location.href = '/';
  };
  return (
    <div className="sm-profilo" ref={box}>
      {agganciato && <p className="salva-conferma salva-toast" role="status">{agganciato}</p>}
      {aspetta && <p className="salva-conferma salva-toast" role="status">Il risultato del test aspetta un tuo sì. <Link href="/il-mio-skinmatch#profilo" className="link" onClick={() => setAspetta(false)}>Leggi e scegli</Link></p>}
      <button type="button" className="sm-profilo-bottone" aria-haspopup="dialog" aria-expanded={aperta} aria-controls="sm-profilo-finestra"
        aria-label={io ? `Il mio Skinmatch, ${io.nome_pubblico || 'il tuo profilo'}` : 'Il mio Skinmatch: accedi o registrati'} onClick={() => setAperta((x) => !x)}>
        {io?.foto ? <img className="sm-profilo-foto" src={fotoProfilo(io.foto)!} alt="" width={40} height={40} />
          : io ? <span className="sm-profilo-iniziali" aria-hidden="true">{iniziali(io.nome, null, io.nome_pubblico)}</span>
          : (
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <circle cx="12" cy="8.2" r="3.9" fill="none" stroke="currentColor" strokeWidth="1.9" />
            <path d="M4.6 20.2c1.3-3.6 4.1-5.4 7.4-5.4s6.1 1.8 7.4 5.4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        )}
      </button>
      {aperta && (
        <div id="sm-profilo-finestra" className="sm-profilo-finestra" role="dialog" aria-label="Il mio Skinmatch">
          {!stato && <p className="sm-profilo-testo">Un attimo…</p>}
          {stato && !io && (
            <>
              <p className="sm-profilo-titolo">Il mio Skinmatch</p>
              <p className="sm-profilo-testo">Salva il risultato del test e la tua routine, mattina e sera. Entri con Google o con la tua email.</p>
              <div className="sm-profilo-azioni">
                <Link href="/accedi" className="sm-profilo-pieno">Accedi</Link>
                <Link href="/accedi#registrati" className="sm-profilo-vuoto">Registrati</Link>
              </div>
            </>
          )}
          {stato && io && (
            <>
              <p className="sm-profilo-titolo">Ciao{io.nome_pubblico ? `, ${io.nome_pubblico}` : ''}</p>
              {!io.completo && <p className="sm-profilo-testo">Completa il profilo per salvare routine e recensioni.</p>}
              <nav className="sm-profilo-voci" aria-label="Il mio Skinmatch">
                <Link href="/il-mio-skinmatch">Il mio Skinmatch</Link>
                <Link href="/il-mio-skinmatch#routine">La mia routine</Link>
                <Link href="/il-mio-skinmatch#recensioni">Le mie recensioni</Link>
                <Link href="/il-mio-skinmatch#profilo">Il mio profilo</Link>
                <Link href="/il-mio-skinmatch#dati">Dati e privacy</Link>
              </nav>
              <button type="button" className="sm-profilo-esci" onClick={esci}>Esci</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
