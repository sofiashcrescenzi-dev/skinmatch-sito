'use client';

// IL BOTTONE TONDO DELLE CARD (20/12/2026, card «cozy», scelta 149 del PO). Sul telefono il passaggio del mouse non
// esiste: il retro della card si apre col bottone tondo, e il resto della card porta alla scheda. Un ascoltatore solo
// per tutta la pagina (le card del catalogo nascono e muoiono coi filtri e con «Mostra altri»), niente stato in React. Se ne apri una, le
// altre si chiudono.
import { useEffect } from 'react';

export default function CarteAperte(): null {
  useEffect(() => {
    const segna = (c: Element, aperta: boolean) => {
      c.classList.toggle('aperta', aperta);
      const b = c.querySelector<HTMLElement>('.cozy-apri');
      if (b) {
        b.setAttribute('aria-expanded', String(aperta));
        b.setAttribute('aria-label', `${aperta ? 'Chiudi' : 'Mostra'} i dettagli di ${b.dataset.nome || 'questo prodotto'}`);
      }
      c.querySelector('.cozy-retro')?.setAttribute('aria-hidden', String(!aperta));
    };
    const clic = (e: MouseEvent) => {
      const b = (e.target as Element | null)?.closest?.('.cozy-apri') as HTMLElement | null;
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const c = b.closest('.cozy');
      if (!c) return;
      const apri = !c.classList.contains('aperta');
      if (apri) document.querySelectorAll('.cozy.aperta').forEach((x) => x !== c && segna(x, false));
      segna(c, apri);
    };
    document.addEventListener('click', clic);
    return () => document.removeEventListener('click', clic);
  }, []);
  return null;
}
