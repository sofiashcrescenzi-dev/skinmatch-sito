'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NellaCornice, useApi } from './base';
import SceltaPeriodo, { PeriodoProvider } from './Periodo';
import { tratto } from './vivo/icone.js';

// Le schede dell'admin, nell'ordine chiesto dal PO il 15/10/2026.
// ⚠️ 13/11/2026, Federico: «Traffico diventa Dashboard», «l'admin strutturalo con le tab in verticale». Sul telefono le
// schede stanno in un menu che si apre: in verticale, in colonna, non piu una fila da scorrere.
// ⚠️ RIORDINO DEL 5/12/2026 (Federico: «da raggruppare alcune tab [...] come agoranomos le tab specifiche per IA, Social,
// Ricerca organica. Avvisi lo chiamerei To do list con la spuntina. Poi Area "Test" [...] in orizzontale ci sono le tab
// Test Fatti - Lista Domande. Poi "Biotipo" --> in orizzontale Glossario, Nozioni, Biotipi poi catalogo --> Prodotti,
// Marche, Negozi poi Rivista Poi Salone [...] Utenti iscritti infine chi siamo»). Le voci con le sottoschede le mostrano
// in orizzontale sopra la pagina; gli indirizzi restano quelli di prima. Revisioni (metodo e biotipi, le note di Sofia)
// sta sotto Biotipo. «Icone» resta su /admin/icone, fuori dal menu (24/11).
// ⚠️ COME AGORANOMOS (6/12/2026, il PO: «la lista delle tab di skinmatch deve essere uniformata con agoranomos ma mantenere
// solo il suo indice stilistico»): stessi nomi e stesso ordine delle schede comuni (Panoramica, Traffico e ricerche
// organiche, Ricerche IA, Social), poi quelle che ha solo Skinmatch. Gli indirizzi non cambiano: /admin/ricerca è la scheda
// «Traffico e ricerche organiche», /admin/ia le «Ricerche IA».
// ⚠️ LA CORNICE VIVA (26/12/2026, Federico: «anche l'admin di skinmatch [...] dovrà seguire la stessa struttura»): le viste sui numeri
// stanno in alto in una pillola con icona e nome, sempre in vista; tutto il resto sta dietro il tasto «Il lavoro», in un cassetto. Titolo
// e periodo li scrive la cornice, sempre nello stesso posto. Nessuna voce si è persa e nessun indirizzo è cambiato: le sottoschede ci
// sono ancora, sopra la pagina, e nel cassetto hanno una riga loro.
type Voce = { nome: string; titolo?: string; href: string; area: string; sotto?: [string, string, string?][] };
const MENU: Voce[] = [
  { nome: 'Panoramica', href: '/admin', area: 'numeri' },
  { nome: 'Traffico e ricerche organiche', href: '/admin/ricerca', area: 'numeri' },
  { nome: 'Ricerche IA', href: '/admin/ia', area: 'numeri' },
  { nome: 'Social', titolo: 'I social', href: '/admin/social', area: 'social' },
  { nome: 'To do list', href: '/admin/squadra', area: 'todo' },
  { nome: 'Test', href: '/admin/test', area: 'test', sotto: [['/admin/test', 'Test fatti'], ['/admin/domande', 'Lista domande', 'Le domande del test']] },
  { nome: 'Biotipo', href: '/admin/glossario', area: 'biotipo', sotto: [['/admin/glossario', 'Glossario'], ['/admin/nozioni', 'Nozioni'], ['/admin/biotipi', 'Biotipi', 'I biotipi'], ['/admin/revisioni', 'Revisioni', 'Le revisioni']] },
  { nome: 'Catalogo', href: '/admin/catalogo', area: 'catalogo', sotto: [['/admin/catalogo', 'Prodotti', 'Il catalogo'], ['/admin/marche', 'Marche'], ['/admin/negozi', 'Negozi', 'I negozi']] },
  { nome: 'Rivista', titolo: 'La Rivista', href: '/admin/rivista', area: 'rivista' },
  { nome: 'Salone', href: '/admin/salone', area: 'salone', sotto: [['/admin/salone', 'Recensioni attive'], ['/admin/salone/post', 'Post attivi'], ['/admin/salone/coda', 'Da rivedere']] },
  { nome: 'Utenti iscritti', href: '/admin/iscritti', area: 'utenti' },
  { nome: 'Chi siamo', href: '/admin/chi-siamo', area: 'chisiamo' },
];
const gruppoDi = (qui: string) => MENU.find((v) => v.href === qui || v.sotto?.some(([h]) => h === qui));
// le viste sui numeri: stanno nella pillola e hanno il periodo in cima
const VISTE: [string, string, string][] = [['/admin', 'Panoramica', 'panoramica'], ['/admin/ricerca', 'Traffico', 'andamento'], ['/admin/ia', 'Ricerche IA', 'assistente'], ['/admin/test', 'Test', 'prova']];
const Segno = ({ nome }: { nome: string }) => <svg className="vv-ico" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true"><path d={tratto(nome)} /></svg>;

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

// IL CASSETTO DEL LAVORO: tutte le schede che non sono numeri, una riga per ognuna, sottoschede comprese
function Cassetto({ qui, email, chiudi, menu }: { qui: string; email: string; chiudi: () => void; menu: React.RefObject<HTMLElement | null> }) {
  return (
    <nav className="adm-cassetto" id="adm-cassetto" aria-label="Il lavoro" ref={menu}>
      <div className="adm-cassetto-capo"><b>Il lavoro</b><button type="button" onClick={chiudi} aria-label="Chiudi il menu"><Segno nome="chiudi" /></button></div>
      {MENU.filter((v) => !VISTE.some(([h]) => h === v.href) || v.sotto).map((v) => (
        <div key={v.href} style={{ ['--c' as string]: `var(--area-${v.area})` }}>
          {v.sotto ? <><p>{v.nome}</p>{v.sotto.map(([h, n]) => <Link key={h} href={h} aria-current={qui === h ? 'page' : undefined} onClick={chiudi}>{n}</Link>)}</> : <Link className="sola" href={v.href} aria-current={qui === v.href ? 'page' : undefined} onClick={chiudi}>{v.nome}</Link>}
        </div>
      ))}
      <div className="adm-cassetto-piede"><span>{email}</span><Link href="/" onClick={chiudi}>Torna al sito</Link></div>
    </nav>
  );
}

export default function Guscio({ children }: { children: React.ReactNode }) {
  useLinguetteScorrevoli();
  const qui = (usePathname() || '/admin').replace(/\/$/, '') || '/admin';
  const chi = useApi<{ email: string }>('/api/admin/chi');
  const gruppo = gruppoDi(qui), voce = gruppo?.sotto?.find(([h]) => h === qui), titolo = voce ? voce[2] || voce[1] : gruppo?.titolo || gruppo?.nome;
  const numeri = VISTE.some(([h]) => h === qui), nomeBreve = voce?.[1] || gruppo?.nome || 'Il lavoro';
  const [aperto, setAperto] = useState(false), menu = useRef<HTMLElement>(null), apri = useRef<HTMLButtonElement>(null);
  // col cassetto aperto la pagina sotto non scorre, Esc lo chiude e il fuoco torna dove stava
  useEffect(() => {
    if (!aperto) return;
    const prima = document.body.style.overflow, da = apri.current, tasto = (e: KeyboardEvent) => { if (e.key === 'Escape') setAperto(false); };
    document.body.style.overflow = 'hidden'; document.addEventListener('keydown', tasto);
    const poi = setTimeout(() => (menu.current?.querySelector<HTMLElement>("[aria-current='page']") || menu.current?.querySelector('button'))?.focus({ preventScroll: true }), 60);
    return () => { clearTimeout(poi); document.body.style.overflow = prima; document.removeEventListener('keydown', tasto); da?.focus({ preventScroll: true }); };
  }, [aperto]);
  useEffect(() => { setAperto(false); }, [qui]);
  // la vista dove sei si porta al centro della pillola, muovendo solo la pillola
  const pillola = useRef<HTMLElement>(null);
  useEffect(() => { const f = pillola.current, q = f?.querySelector<HTMLElement>("[aria-current='page']"); if (f && q) f.scrollTo({ left: q.offsetLeft - f.offsetLeft - (f.clientWidth - q.offsetWidth) / 2, behavior: 'auto' }); }, [qui]);
  // finché si è in cima la barra è trasparente sulle due mezzelune del fondo; quando si scende diventa piena
  const cima = useRef<HTMLElement>(null), [giu, setGiu] = useState(false);
  useEffect(() => { if (!cima.current) return; const o = new IntersectionObserver(([v]) => setGiu(!v.isIntersecting)); o.observe(cima.current); return () => o.disconnect(); }, []);

  return (
    <div className="adm adm-viva" data-cassetto={aperto ? '1' : '0'} style={{ ['--area' as string]: `var(--area-${gruppo?.area || 'numeri'})` }}>
      <i className="adm-cima" ref={cima} aria-hidden="true" />
      <header className="adm-alto" data-giu={giu ? '1' : '0'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Link href="/admin" className="adm-casa" aria-label="Skinmatch, la Panoramica"><img src="/brand/logo.svg" alt="" width={140} height={20} /></Link>
        <nav className="adm-viste" aria-label="I numeri" ref={pillola}>
          {VISTE.map(([h, n, i]) => <Link key={h} href={h} aria-current={qui === h ? 'page' : undefined}><Segno nome={i} />{n}</Link>)}
        </nav>
        <button type="button" className={`adm-lavoro${numeri ? '' : ' qui'}`} ref={apri} aria-controls="adm-cassetto" aria-expanded={aperto} onClick={() => setAperto(true)}><Segno nome="menu" />{numeri ? 'Il lavoro' : nomeBreve}</button>
      </header>
      {aperto && <button type="button" className="adm-velo" tabIndex={-1} aria-label="Chiudi il menu" onClick={() => setAperto(false)} />}
      <Cassetto qui={qui} email={chi.dati?.email || (chi.errore ? 'accesso non attivo' : '…')} chiudi={() => setAperto(false)} menu={menu} />
      <PeriodoProvider>
        <main className="adm-principale">
          <div className="adm-testata">
            {titolo && <h1>{titolo}</h1>}
            {gruppo?.sotto && (
              <nav className="adm-sottoschede" aria-label={`Le schede di ${gruppo.nome}`}>
                {gruppo.sotto.map(([h, n]) => <Link key={h} href={h} aria-current={qui === h ? 'page' : undefined}>{n}</Link>)}
              </nav>
            )}
            {/* il periodo scelto (Periodo.tsx) resta cambiando scheda: lo tiene la cornice, che non si rimonta */}
            {numeri && !chi.errore && <SceltaPeriodo confronto={qui === '/admin'} />}
          </div>
          {chi.errore ? <div className="consulto"><b>L&apos;admin non risponde</b><span>{chi.errore}</span></div> : <NellaCornice.Provider value={true}><div className="pila adm-dentro" style={{ ['--gap' as string]: '24px' }}>{children}</div></NellaCornice.Provider>}
        </main>
      </PeriodoProvider>
    </div>
  );
}
