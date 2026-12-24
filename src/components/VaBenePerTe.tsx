'use client';

import { useState } from 'react';
import type { Domande } from '@/lib/contesti';

// LE TRE DOMANDE NELLA SCHEDA (24/12/2026, restyling 2027, dalla prova C): va bene per la tua pelle? Le domande hanno le parole
// del test; le regole sono quelle della scheda (sebo, quanto può pizzicare, gravidanza). I testi stanno in
// src/data/contesti.json → domande e sono una bozza finché Sofia non li ha riletti. Niente si salva e niente parte: le risposte
// restano in questa pagina. Il segno a due metà si chiude solo quando il prodotto va d'accordo con le risposte.
export type PerChi = { sebo: string[]; reattiva: number; gravidanza: boolean | null; retinoide: boolean };

export default function VaBenePerTe({ testi, chi, children }: { testi: Domande; chi: PerChi; children?: React.ReactNode }) {
  const [r, setR] = useState<Record<string, string>>({});
  const { esiti, note } = testi;
  const mancano = testi.domande.filter((d) => !r[d.id]).length;
  const giudizio = (): [string, string, string] => {
    if (mancano === testi.domande.length) return ['', ...esiti.inizio];
    if (r.gravidanza === 'si' && chi.gravidanza === false) return ['no', ...(chi.retinoide ? esiti.retinoide : esiti.evita)];
    if (r.reazione === '2' && chi.reattiva === 0) return ['no', ...esiti.reagisce];
    const v: string[] = [];
    if (r.gravidanza === 'si') v.push(chi.gravidanza ? note['gravidanza-ok'] : note['gravidanza-chiedi']);
    if (r.reazione && Number(r.reazione) > chi.reattiva) v.push(note.prova);
    if (r.sebo && chi.sebo.length && !chi.sebo.includes(r.sebo)) v.push(chi.sebo.includes('alto') || (r.sebo === 'basso') ? note.secca : note.grassa);
    if (mancano) return [v.length ? 'piano' : '', esiti.manca[0], v.join(' ') || esiti.manca[1]];
    return v.length ? ['piano', esiti.attenzione[0], v.join(' ')] : ['si', ...esiti.si];
  };
  const [stato, titolo, testo] = giudizio();
  return (
    <section className="tre" aria-labelledby="tre-titolo">
      <div className="tre-domande">
        <h2 id="tre-titolo">{testi.titolo}</h2>
        {testi.domande.map((d) => (
          <fieldset key={d.id}>
            <legend>{d.testo}</legend>
            <div className="tre-risposte">
              {d.risposte.map(([v, n]) => (
                <label key={v}><input type="radio" name={`tre-${d.id}`} value={v} checked={r[d.id] === v} onChange={() => setR((x) => ({ ...x, [d.id]: v }))} /><span>{n}</span></label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="tre-esito" data-stato={stato}>
        <span className="tre-segno" aria-hidden="true"><i /><i /></span>
        <p aria-live="polite"><b>{titolo}</b> {testo}</p>
        {children}
      </div>
    </section>
  );
}
