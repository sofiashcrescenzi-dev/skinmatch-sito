'use client';
import { useState } from 'react';
import Icona from '@/components/Icona';

// L'indirizzo del server MCP con il tasto per copiarlo (pagina /assistenti, 13/12/2026).
export default function CopiaIndirizzo({ indirizzo }: { indirizzo: string }) {
  const [fatto, setFatto] = useState(false);
  const copia = async () => {
    try {
      await navigator.clipboard.writeText(indirizzo);
      setFatto(true);
      setTimeout(() => setFatto(false), 2400);
    } catch { /* il browser non lo permette: l'indirizzo resta scritto e si seleziona a mano */ }
  };
  return (
    <div className="carta" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
      <code style={{ fontSize: 'clamp(16px, 4.2vw, 20px)', overflowWrap: 'anywhere', userSelect: 'all' }}>{indirizzo}</code>
      <button type="button" className="bottone" onClick={copia} aria-live="polite">
        <Icona nome={fatto ? 'spunta' : 'copia'} size={18} />{fatto ? 'Copiato' : 'Copia l’indirizzo'}
      </button>
    </div>
  );
}
