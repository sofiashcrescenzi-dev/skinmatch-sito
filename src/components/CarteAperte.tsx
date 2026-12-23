'use client';

// COME SI GIRA UNA CARD SUL TELEFONO (20/12/2026, card «cozy»; dal 23/12/2026 la card si gira, il PO: «da valutare da mobile
// come attivarla in maniera smart»). Il passaggio del mouse non esiste, quindi:
//  · un tocco sulla card apre la scheda, come sempre;
//  · il dito di lato gira la card, che lo segue: a meta strada si completa, prima torna indietro. In verticale la pagina scorre;
//  · il bottone tondo gira la card con un tocco, e serve anche alla tastiera e ai lettori di schermo;
//  · una volta per visita la prima card che si ferma sullo schermo si socchiude e torna, per far capire che ha un retro.
// Un ascoltatore solo per tutta la pagina (le card del catalogo nascono e muoiono coi filtri e con «Mostra altri»), niente
// stato in React. Se ne giri una, le altre tornano sul fronte.
import { useEffect } from 'react';

let cennoFatto = false;   // vale finche la pagina resta aperta: non si salva niente sul telefono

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
    const chiudiAltre = (c: Element) => document.querySelectorAll('.cozy.aperta').forEach((x) => x !== c && segna(x, false));

    let mossa = 0;   // quando e finito l'ultimo giro col dito: il clic che arriva subito dopo non deve aprire la scheda
    const clic = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (performance.now() - mossa < 350 && t?.closest?.('.cozy')) { e.preventDefault(); e.stopPropagation(); return; }
      const b = t?.closest?.('.cozy-apri') as HTMLElement | null;
      const c = b?.closest('.cozy');
      if (!b || !c) return;
      e.preventDefault();
      e.stopPropagation();
      cennoFatto = true;
      const apri = !c.classList.contains('aperta');
      if (apri) chiudiAltre(c);
      segna(c, apri);
    };

    // il dito
    let mano: { c: HTMLElement; id: number; x: number; y: number; base: number; g: number; presa: boolean; t: number } | null = null;
    const giu = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      const c = (e.target as Element | null)?.closest?.<HTMLElement>('.cozy');
      // dai bordi dello schermo parte il gesto «indietro» del telefono
      if (!c || c.closest('.scorri-x') || e.clientX < 22 || e.clientX > window.innerWidth - 22) return;
      mano = { c, id: e.pointerId, x: e.clientX, y: e.clientY, base: c.classList.contains('aperta') ? 180 : 0, g: 0, presa: false, t: e.timeStamp };
    };
    const muovi = (e: PointerEvent) => {
      if (!mano || e.pointerId !== mano.id) return;
      const dx = e.clientX - mano.x;
      if (!mano.presa) {
        if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - mano.y) * 1.2) return;
        mano.presa = true;
        mano.c.classList.remove('cenno');
        mano.c.classList.add('in-mano');
      }
      mano.g = Math.max(-180, Math.min(180, (dx / mano.c.offsetWidth) * 200));
      mano.c.style.setProperty('--cozy-g', `${mano.base + mano.g}deg`);
    };
    const su = (e: PointerEvent) => {
      if (!mano || e.pointerId !== mano.id) return;
      const { c, base, g, presa, t } = mano;
      mano = null;
      if (!presa) return;
      mossa = performance.now();
      cennoFatto = true;
      const veloce = Math.abs(g) / Math.max(1, e.timeStamp - t) > 0.45;
      const gira = e.type !== 'pointercancel' && (Math.abs(g) > 62 || (veloce && Math.abs(g) > 18));
      const arrivo = base + (gira ? Math.sign(g) * 180 : 0);
      c.classList.remove('in-mano');
      c.style.setProperty('--cozy-g', `${arrivo}deg`);
      if (gira) { if (!base) chiudiAltre(c); segna(c, !base); }
      // finito il giro si torna all'angolo della classe (0 o 180), senza muovere niente
      window.setTimeout(() => {
        if (mano?.c === c) return;
        c.classList.add('in-mano');
        c.style.removeProperty('--cozy-g');
        void c.offsetWidth;
        c.classList.remove('in-mano');
      }, 680);
    };

    // il cenno
    let fermo = 0;
    const cenno = () => {
      window.clearTimeout(fermo);
      if (cennoFatto) return;
      fermo = window.setTimeout(() => {
        if (cennoFatto || document.hidden) return;
        const alto = window.innerHeight;
        const c = [...document.querySelectorAll<HTMLElement>('.cozy')].find((x) => {
          const r = x.getBoundingClientRect();
          return r.width > 60 && r.top > 60 && r.bottom < alto - 40;
        });
        if (!c) return;
        cennoFatto = true;
        c.classList.add('cenno');
        c.addEventListener('animationend', () => c.classList.remove('cenno'), { once: true });
      }, 900);
    };
    const tocco = window.matchMedia('(hover: none)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.addEventListener('click', clic, true);
    document.addEventListener('pointerdown', giu, { passive: true });
    document.addEventListener('pointermove', muovi, { passive: true });
    document.addEventListener('pointerup', su);
    document.addEventListener('pointercancel', su);
    if (tocco) { window.addEventListener('scroll', cenno, { passive: true }); cenno(); }
    return () => {
      window.clearTimeout(fermo);
      document.removeEventListener('click', clic, true);
      document.removeEventListener('pointerdown', giu);
      document.removeEventListener('pointermove', muovi);
      document.removeEventListener('pointerup', su);
      document.removeEventListener('pointercancel', su);
      window.removeEventListener('scroll', cenno);
    };
  }, []);
  return null;
}
