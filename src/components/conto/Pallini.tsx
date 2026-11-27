'use client';

// I PALLINI (27/11/2026, voto a9: «recensioni con pallini»): cinque cerchi nei toni della scala dei fototipi. Da leggere
// (Pallini) e da scegliere (SceltaPallini, un gruppo di radio: si usa anche da tastiera con le frecce).
export function Pallini({ n, grande = false }: { n: number; grande?: boolean }) {
  const v = Math.round(n * 2) / 2;
  return (
    <span className={`pallini${grande ? ' grandi' : ''}`} role="img" aria-label={`${String(v).replace('.', ',')} pallini su 5`}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= v ? 'pieno' : i - 0.5 === v ? 'mezzo' : ''} />)}
    </span>
  );
}

const NOMI = ['', 'Per niente', 'Poco', 'Così così', 'Bene', 'Benissimo'];
export function SceltaPallini({ valore, cambia, nome }: { valore: number; cambia: (n: number) => void; nome: string }) {
  return (
    <fieldset className="scelta-pallini">
      <legend className="vista-sr">{nome}</legend>
      <div className="pallini grandi">
        {[1, 2, 3, 4, 5].map((i) => (
          <label key={i} className={i <= valore ? 'pieno' : ''}>
            <input type="radio" name={nome} value={i} checked={valore === i} onChange={() => cambia(i)} />
            <span className="vista-sr">{i} su 5, {NOMI[i].toLowerCase()}</span>
          </label>
        ))}
      </div>
      <span className="piccolo" aria-live="polite">{valore ? `${valore} su 5 · ${NOMI[valore]}` : 'Tocca un pallino'}</span>
    </fieldset>
  );
}
