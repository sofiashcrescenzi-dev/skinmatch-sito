'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApi } from './base';
import { PeriodoProvider } from './Periodo';

// Le schede dell'admin, nell'ordine chiesto dal PO il 15/10/2026.
// ⚠️ 13/11/2026, Federico: «Traffico diventa Dashboard», «l'admin strutturalo con le tab in verticale». Sul telefono le
// schede stanno in un menu che si apre: in verticale, in colonna, non piu una fila da scorrere.
// ⚠️ RIORDINO DEL 5/12/2026 (Federico: «da raggruppare alcune tab [...] come agoranomos le tab specifiche per IA, Social,
// Ricerca organica. Avvisi lo chiamerei To do list con la spuntina. Poi Area "Test" [...] in orizzontale ci sono le tab
// Test Fatti - Lista Domande. Poi "Biotipo" --> in orizzontale Glossario, Nozioni, Biotipi poi catalogo --> Prodotti,
// Marche, Negozi poi Rivista Poi Salone [...] Utenti iscritti infine chi siamo»). Le voci con le sottoschede le mostrano
// in orizzontale sopra la pagina; gli indirizzi restano quelli di prima. Revisioni (metodo e biotipi, le note di Sofia)
// sta sotto Biotipo. «Icone» resta su /admin/icone, fuori dal menu (24/11).
type Voce = { nome: string; href: string; area: string; sotto?: [string, string][] };
const MENU: Voce[] = [
  // ⚠️ COME AGORANOMOS (6/12/2026, il PO: «la lista delle tab di skinmatch deve essere uniformata con agoranomos ma mantenere
  // solo il suo indice stilistico»): stessi nomi e stesso ordine delle schede comuni (Panoramica, Traffico e ricerche
  // organiche, Ricerche IA, Social), poi quelle che ha solo Skinmatch. Gli indirizzi non cambiano: /admin/ricerca è la scheda
  // «Traffico e ricerche organiche», /admin/ia le «Ricerche IA».
  { nome: 'Panoramica', href: '/admin', area: 'numeri' },
  { nome: 'Traffico e ricerche organiche', href: '/admin/ricerca', area: 'numeri' },
  { nome: 'Ricerche IA', href: '/admin/ia', area: 'numeri' },
  { nome: 'Social', href: '/admin/social', area: 'social' },
  { nome: 'To do list', href: '/admin/squadra', area: 'todo' },
  { nome: 'Test', href: '/admin/test', area: 'test', sotto: [['/admin/test', 'Test fatti'], ['/admin/domande', 'Lista domande']] },
  { nome: 'Biotipo', href: '/admin/glossario', area: 'biotipo', sotto: [['/admin/glossario', 'Glossario'], ['/admin/nozioni', 'Nozioni'], ['/admin/biotipi', 'Biotipi'], ['/admin/revisioni', 'Revisioni']] },
  { nome: 'Catalogo', href: '/admin/catalogo', area: 'catalogo', sotto: [['/admin/catalogo', 'Prodotti'], ['/admin/marche', 'Marche'], ['/admin/negozi', 'Negozi']] },
  { nome: 'Rivista', href: '/admin/rivista', area: 'rivista' },
  { nome: 'Salone', href: '/admin/salone', area: 'salone', sotto: [['/admin/salone', 'Recensioni attive'], ['/admin/salone/post', 'Post attivi'], ['/admin/salone/coda', 'Da rivedere']] },
  { nome: 'Utenti iscritti', href: '/admin/iscritti', area: 'utenti' },
  { nome: 'Chi siamo', href: '/admin/chi-siamo', area: 'chisiamo' },
];
const gruppoDi = (qui: string) => MENU.find((v) => v.href === qui || v.sotto?.some(([h]) => h === qui));

// LE FILE DI LINGUETTE SCORRONO DI LATO (6/12/2026): la linguetta scelta si porta in vista e la sfumatura sul bordo (--sx, --dx)
// compare solo dove c'è altro da scorrere. Un solo punto per tutto l'admin: guarda le file dal DOM, anche quelle che
// compaiono dopo il caricamento dei dati.
const FILE_LINGUETTE = ".adm .riga-chip:has(> [aria-pressed]), .adm .riga-chip:has(> [role='tab']), .adm .adm-sottoschede";
function useLinguetteScorrevoli() {
  useEffect(() => {
    const aggiorna = (el: HTMLElement) => {
      el.style.setProperty('--sx', el.scrollLeft > 4 ? '1' : '0');
      el.style.setProperty('--dx', el.scrollLeft + el.clientWidth < el.scrollWidth - 4 ? '1' : '0');
    };
    const visti = new WeakSet<HTMLElement>();
    const scelta = (el: HTMLElement) => el.querySelector<HTMLElement>("[aria-pressed='true'], [aria-selected='true'], [aria-current='page']");
    const portaInVista = (el: HTMLElement) => {
      const c = scelta(el);
      if (c) el.scrollTo({ left: Math.max(0, c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2), behavior: 'auto' });
      aggiorna(el);
    };
    // la linguetta scelta si porta in vista alla prima volta e quando la scelta cambia; il resto (un riquadro che compare,
    // un dato che arriva) non deve riportare indietro chi sta scorrendo col dito
    // le tabelle: sfumatura a destra finché c'è altro da scorrere, e il testo intero nel title delle celle accorciate
    const tabelle = () => document.querySelectorAll<HTMLElement>('.adm .adm-tabella').forEach((t) => {
      if (!visti.has(t)) { visti.add(t); t.addEventListener('scroll', () => tabelle(), { passive: true }); }
      const altro = t.scrollLeft + t.clientWidth < t.scrollWidth - 4;
      if (altro) t.setAttribute('data-altro', '1'); else t.removeAttribute('data-altro');
      t.querySelectorAll<HTMLElement>('td, th').forEach((c) => { if (!c.title && c.scrollWidth > c.clientWidth + 1) c.title = c.textContent || ''; });
    });
    const giro = (ricentra: boolean) => { document.querySelectorAll<HTMLElement>(FILE_LINGUETTE).forEach((el) => {
      const nuova = !visti.has(el);
      if (nuova) { visti.add(el); el.addEventListener('scroll', () => aggiorna(el), { passive: true }); }
      if (nuova || ricentra) portaInVista(el); else aggiorna(el);
    }); tabelle(); };
    let t: ReturnType<typeof setTimeout> | undefined;
    let ricentra = false;
    const rinvia = (m?: MutationRecord[] | Event) => {
      if (Array.isArray(m) && m.some((x) => x.type === 'attributes')) ricentra = true;
      clearTimeout(t); t = setTimeout(() => { giro(ricentra); ricentra = false; }, 60);
    };
    const mo = new MutationObserver(rinvia);
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current'] });
    window.addEventListener('resize', rinvia);
    giro(true);
    return () => { mo.disconnect(); window.removeEventListener('resize', rinvia); clearTimeout(t); };
  }, []);
}

export default function Guscio({ children }: { children: React.ReactNode }) {
  useLinguetteScorrevoli();
  const qui = (usePathname() || '/admin').replace(/\/$/, '') || '/admin';
  const chi = useApi<{ email: string }>('/api/admin/chi');
  const gruppo = gruppoDi(qui);
  const attuale = gruppo?.nome || 'Admin';
  const elenco = MENU.map((v) => <Link key={v.href} href={v.href} aria-current={gruppo === v ? 'page' : undefined} style={{ ['--c' as string]: `var(--area-${v.area})` }}>{v.nome}</Link>);
  const sotto = gruppo?.sotto && (
    <nav className="adm-sottoschede" aria-label={`Le schede di ${gruppo.nome}`}>
      {gruppo.sotto.map(([h, n]) => <Link key={h} href={h} aria-current={qui === h ? 'page' : undefined}>{n}</Link>)}
    </nav>
  );
  return (
    <div className="adm adm-colonne-guscio" style={{ ['--area' as string]: `var(--area-${gruppo?.area || 'numeri'})` }}>
      <header className="adm-testa">
        <div className="contenitore" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px', alignItems: 'center', justifyContent: 'space-between', paddingBlock: 12 }}>
          <Link href="/" className="titolo" style={{ fontSize: 18, fontWeight: 600, textDecoration: 'none', color: 'var(--testo)' }}>Skinmatch · admin</Link>
          <span className="piccolo">{chi.dati?.email || (chi.errore ? 'accesso non attivo' : '…')}</span>
        </div>
        {/* key: cambiando scheda il menu si rimonta chiuso (prima restava aperto sopra la pagina nuova) */}
        <details key={qui} className="contenitore adm-menu">
          <summary>{attuale} <span aria-hidden="true">▾</span></summary>
          <nav className="adm-schede-v" aria-label="Schede dell'admin">{elenco}</nav>
        </details>
      </header>
      <div className="adm-corpo">
        <nav className="adm-lato adm-schede-v" aria-label="Schede dell'admin">{elenco}</nav>
        <main className="pila adm-principale" style={{ ['--gap' as string]: '24px', paddingBlock: '24px 120px' }}>
          {/* il periodo scelto (Periodo.tsx) resta cambiando scheda: lo tiene il Guscio, che non si rimonta */}
          {chi.errore ? <div className="consulto"><b>L&apos;admin non risponde</b><span>{chi.errore}</span></div> : <PeriodoProvider>{sotto}{children}</PeriodoProvider>}
        </main>
      </div>
    </div>
  );
}
