'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { VOCI_PERIODO, erroreMisura, oggiUtc, periodoDi, primaDi, type Periodo, type SceltaPeriodo as Scelta } from '@/lib/periodo';
import { tratto } from './vivo/nodi.js';

// IL PERIODO DELL'ADMIN (18/12/2026, il PO: «filtri di tempo strutturati come mese corrente, mese precedente, full year [...]
// da fare anche su skinmatch, e ti direi togli i filtri 24h»). Un solo selettore per Panoramica, Traffico e ricerche, Ricerche
// IA e Test fatti: lo tiene il Guscio, così cambiando scheda il periodo scelto resta. Le regole stanno in src/lib/periodo.ts.
// ⚠️ LA FILA SCORRE COL DITO E NON VA A CAPO: è una .riga-chip con aria-pressed, quindi la regola delle linguette (globals.css)
// e Guscio.tsx le danno lo scorrimento, la sfumatura sul bordo e la voce scelta portata in vista.
// ⚠️ SU MISURA NON CAMBIA NIENTE FINCHÉ NON SI PREME «MOSTRA»: con due date, cambiare a ogni data scelta farebbe partire una
// lettura per un periodo a metà. Le date sono <input type="date"> (sul telefono apre il calendario del sistema) a 16 px.

type Contesto = { scelta: Scelta; setScelta: (s: Scelta) => void; per: Periodo };
const PeriodoContext = createContext<Contesto | null>(null);

export function PeriodoProvider({ children }: { children: React.ReactNode }) {
  const [scelta, setScelta] = useState<Scelta>({ k: '30' });
  const oggi = oggiUtc();
  const per = useMemo(() => periodoDi(scelta, oggi), [scelta, oggi]);
  return <PeriodoContext.Provider value={{ scelta, setScelta, per }}>{children}</PeriodoContext.Provider>;
}

// fuori dal Guscio (non dovrebbe succedere) valgono i 30 giorni, e il selettore non cambia niente
export function usePeriodo(): Contesto {
  return useContext(PeriodoContext) || { scelta: { k: '30' }, setScelta: () => {}, per: periodoDi({ k: '30' }) };
}

/** confronto: la vista mette i numeri accanto a quelli del periodo prima, e qui si dice quale */
export default function SceltaPeriodo({ confronto = false }: { confronto?: boolean }) {
  const { scelta, setScelta, per } = usePeriodo();
  const [aperto, setAperto] = useState(false);
  const [da, setDa] = useState(per.da);
  const [a, setA] = useState(per.a);
  // quando il periodo cambia, le date di partenza della scheda lo seguono
  useEffect(() => { if (!aperto) { setDa(per.da); setA(per.a); } }, [per.da, per.a, aperto]);
  const oggi = oggiUtc();
  const errore = aperto ? erroreMisura(da, a, oggi) : null;
  const attivo = aperto ? 'misura' : scelta.k;
  // le date per esteso, sempre: dal 26/12/2026 il periodo sta nella cornice, uguale in ogni vista
  const pp = primaDi(per);
  const mostra = (e: React.FormEvent) => {
    e.preventDefault();
    if (errore) return;
    setScelta({ k: 'misura', da, a });
    setAperto(false);
  };
  return (
    <div className="periodo">
      <div className="riga-chip" role="group" aria-label="Periodo">
        {VOCI_PERIODO.map((v) => (
          <button key={v.k} type="button" className="chip" aria-pressed={attivo === v.k}
            onClick={() => { if (v.k === 'misura') { setAperto(true); return; } setAperto(false); setScelta({ k: v.k }); }}>{v.nome}</button>
        ))}
      </div>
      {!aperto && <p className="periodo-date"><b>{tratto(per.da, per.a)}</b>{confronto && <>, confronto con {tratto(pp.da, pp.a)}</>}</p>}
      {aperto && (
        <form className="periodo-misura" onSubmit={mostra} aria-label="Periodo su misura">
          <label className="campo-filtro"><span>Dal</span>
            <input type="date" value={da} max={a && a < oggi ? a : oggi} onChange={(e) => setDa(e.target.value)} required />
          </label>
          <label className="campo-filtro"><span>Al</span>
            <input type="date" value={a} min={da || undefined} max={oggi} onChange={(e) => setA(e.target.value)} required />
          </label>
          <span className="periodo-azioni">
            <button type="submit" className="bottone" disabled={!!errore}>Mostra</button>
            <button type="button" className="bottone secondario" onClick={() => setAperto(false)}>Annulla</button>
          </span>
          {errore && da && a && <span role="alert" className="periodo-errore">{errore}</span>}
        </form>
      )}
    </div>
  );
}
