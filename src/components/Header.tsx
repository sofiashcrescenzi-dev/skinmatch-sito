'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/components/Logo';
import VoceConto from '@/components/conto/VoceConto';
import ProfiloConto from '@/components/conto/ProfiloConto';

// Il menu a pillola (lo stesso schema di sofiacrescenzi.it). La Rivista compare quando ha
// almeno un articolo: una sezione vuota nel menu sarebbe una promessa non mantenuta.
export default function Header({ rivista }: { rivista: boolean }) {
  const [aperto, setAperto] = useState(false);
  const qui = usePathname();
  useEffect(() => setAperto(false), [qui]);
  // sopra i contenuti il vetro si fa più trasparente: la classe cambia solo quando si passa la soglia
  const [sopra, setSopra] = useState(false);
  useEffect(() => {
    const guarda = () => setSopra(window.scrollY > 12);
    guarda();
    window.addEventListener('scroll', guarda, { passive: true });
    return () => window.removeEventListener('scroll', guarda);
  }, []);
  const voci = [
    { nome: 'Tipi di pelle', href: '/biotipi' },
    { nome: 'Catalogo', href: '/catalogo' },
    { nome: 'Integratori', href: '/integratori' },
    { nome: 'Glossario', href: '/glossario' },
    ...(rivista ? [{ nome: 'Rivista', href: '/rivista' }] : []),
  ];
  const attivo = (h: string) => (qui === h || qui?.startsWith(h + '/') ? 'page' : undefined);
  return (
    <>
      <div className={`sm-nav${sopra || aperto ? ' sopra' : ''}`}>
        <nav aria-label="Navigazione principale" className="sm-nav-pill">
          <Link href="/" className="sm-nav-logo" aria-label="Skinmatch, la home">
            <Logo />
          </Link>
          <div className="sm-nav-links">
            {voci.map((v) => <Link key={v.href} href={v.href} className="sm-nav-link" aria-current={attivo(v.href)}>{v.nome}</Link>)}
          </div>
          {/* l'icona del profilo al posto della scritta (28/11/2026): vedi conto/ProfiloConto.tsx */}
          <ProfiloConto />
          <Link href="/test" className="sm-nav-cta">Fai il test</Link>
          {/* Il segno del menu (19/11/2026, Federico: «le icone degli hamburger menu sono bruttine, trova delle icone più
              coese con i siti»): tre righe nei toni dei fototipi, dalla più chiara alla più scura; aperto, la X. */}
          <button className="sm-nav-burger" onClick={() => setAperto((x) => !x)} aria-label={aperto ? 'Chiudi il menu' : 'Apri il menu'} aria-expanded={aperto}>
            <svg className="glifo" viewBox="0 0 22 16" aria-hidden="true">
              <g className="g" strokeLinecap="round" strokeWidth="2.6"><path d="M2 3 H20" stroke="var(--f1)" /><path d="M2 8 H15" stroke="var(--f3)" /><path d="M2 13 H10" stroke="var(--f4)" /></g>
              <g className="x"><path d="M5 2 L17 14 M17 2 L5 14" /></g>
            </svg>
          </button>
        </nav>
        {aperto && (
          <div className="sm-nav-menu">
            <Link href="/test">Il test</Link>
            <VoceConto classe="" menu />
            {voci.map((v) => <Link key={v.href} href={v.href}>{v.nome}</Link>)}
          </div>
        )}
      </div>
      <div className="sm-nav-spazio" />
    </>
  );
}
