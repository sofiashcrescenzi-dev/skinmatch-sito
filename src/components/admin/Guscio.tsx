'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApi } from './base';

// Le schede dell'admin, nell'ordine chiesto dal PO il 15/10/2026.
// ⚠️ 13/11/2026, Federico: «Traffico diventa Dashboard», «l'admin strutturalo con le tab in verticale». Sul telefono le
// schede stanno in un menu che si apre: in verticale, in colonna, non piu una fila da scorrere.
// ⚠️ RIORDINO DEL 5/12/2026 (Federico: «da raggruppare alcune tab [...] come agoranomos le tab specifiche per IA, Social,
// Ricerca organica. Avvisi lo chiamerei To do list con la spuntina. Poi Area "Test" [...] in orizzontale ci sono le tab
// Test Fatti - Lista Domande. Poi "Biotipo" --> in orizzontale Glossario, Nozioni, Biotipi poi catalogo --> Prodotti,
// Marche, Negozi poi Rivista Poi Salone [...] Utenti iscritti infine chi siamo»). Le voci con le sottoschede le mostrano
// in orizzontale sopra la pagina; gli indirizzi restano quelli di prima. Revisioni (metodo e biotipi, le note di Sofia)
// sta sotto Biotipo. «Icone» resta su /admin/icone, fuori dal menu (24/11).
type Voce = { nome: string; href: string; sotto?: [string, string][] };
const MENU: Voce[] = [
  // ⚠️ COME AGORANOMOS (6/12/2026, il PO: «la lista delle tab di skinmatch deve essere uniformata con agoranomos ma mantenere
  // solo il suo indice stilistico»): stessi nomi e stesso ordine delle schede comuni (Panoramica, Traffico e ricerche
  // organiche, Ricerche IA, Social), poi quelle che ha solo Skinmatch. Gli indirizzi non cambiano: /admin/ricerca è la scheda
  // «Traffico e ricerche organiche», /admin/ia le «Ricerche IA».
  { nome: 'Panoramica', href: '/admin' },
  { nome: 'Traffico e ricerche organiche', href: '/admin/ricerca' },
  { nome: 'Ricerche IA', href: '/admin/ia' },
  { nome: 'Social', href: '/admin/social' },
  { nome: 'To do list', href: '/admin/squadra' },
  { nome: 'Test', href: '/admin/test', sotto: [['/admin/test', 'Test fatti'], ['/admin/domande', 'Lista domande']] },
  { nome: 'Biotipo', href: '/admin/glossario', sotto: [['/admin/glossario', 'Glossario'], ['/admin/nozioni', 'Nozioni'], ['/admin/biotipi', 'Biotipi'], ['/admin/revisioni', 'Revisioni']] },
  { nome: 'Catalogo', href: '/admin/catalogo', sotto: [['/admin/catalogo', 'Prodotti'], ['/admin/marche', 'Marche'], ['/admin/negozi', 'Negozi']] },
  { nome: 'Rivista', href: '/admin/rivista' },
  { nome: 'Salone', href: '/admin/salone', sotto: [['/admin/salone', 'Recensioni attive'], ['/admin/salone/post', 'Post attivi'], ['/admin/salone/coda', 'Da rivedere']] },
  { nome: 'Utenti iscritti', href: '/admin/iscritti' },
  { nome: 'Chi siamo', href: '/admin/chi-siamo' },
];
const gruppoDi = (qui: string) => MENU.find((v) => v.href === qui || v.sotto?.some(([h]) => h === qui));

export default function Guscio({ children }: { children: React.ReactNode }) {
  const qui = (usePathname() || '/admin').replace(/\/$/, '') || '/admin';
  const chi = useApi<{ email: string }>('/api/admin/chi');
  const gruppo = gruppoDi(qui);
  const attuale = gruppo?.nome || 'Admin';
  const elenco = MENU.map((v) => <Link key={v.href} href={v.href} aria-current={gruppo === v ? 'page' : undefined}>{v.nome}</Link>);
  const sotto = gruppo?.sotto && (
    <nav className="adm-sottoschede" aria-label={`Le schede di ${gruppo.nome}`}>
      {gruppo.sotto.map(([h, n]) => <Link key={h} href={h} aria-current={qui === h ? 'page' : undefined}>{n}</Link>)}
    </nav>
  );
  return (
    <div className="adm adm-colonne-guscio">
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
          {chi.errore ? <div className="consulto"><b>L&apos;admin non risponde</b><span>{chi.errore}</span></div> : <>{sotto}{children}</>}
        </main>
      </div>
    </div>
  );
}
