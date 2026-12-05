'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/components/Logo';
import VoceConto from '@/components/conto/VoceConto';
import ProfiloConto from '@/components/conto/ProfiloConto';
import { PROVA } from '@/lib/conto';

// Il menu a pillola (lo stesso schema di sofiacrescenzi.it). La Rivista compare quando ha almeno un articolo: una sezione
// vuota nel menu sarebbe una promessa non mantenuta.
//
// ⚠️ LE VOCI (5/12/2026, Federico): «Catalogo» diventa una tendina con Skincare, Cura del capello e Integrazione; un'area
// informativa con Tipi di pelle, Glossario e Nozioni, «Capire la pelle» (voto del PO del 5/12 sulla scelta 74); poi Rivista; in ultimo «Salone», chiuso con «in arrivo» come deciso il 27/11 («Il Salone» per iscritti,
// la proposta la sta studiando Zeno). Le tendine sono bottoni che aprono un pannello (non menu ARIA: dentro ci sono link),
// si chiudono col clic fuori, con Esc e cambiando pagina.
const NOME_INFO = 'Capire la pelle';

// i link con i filtri del catalogo (?area=) aprono la pagina da capo: il catalogo legge l'indirizzo quando si apre, e da
// /catalogo a /catalogo?area=capelli la navigazione interna non lo farebbe rileggere
function Vai({ href, className, onClick, children }: { href: string; className?: string; onClick?: () => void; children: React.ReactNode }) {
  return href.includes('?') ? <a href={href} className={className} onClick={onClick}>{children}</a> : <Link href={href} className={className} onClick={onClick}>{children}</Link>;
}

type Voce = { nome: string; href: string; nota?: string };
type Gruppo = { id: string; nome: string; voci: Voce[]; tutto?: Voce; radici: string[] };

const GRUPPI: Gruppo[] = [
  {
    id: 'catalogo', nome: 'Catalogo', radici: ['/catalogo', '/integratori', '/marche'],
    voci: [
      { nome: 'Skincare', href: '/catalogo?area=viso', nota: 'Detergenti, sieri, creme, solari' },
      { nome: 'Cura del capello', href: '/catalogo?area=capelli', nota: 'Shampoo e trattamenti' },
      { nome: 'Integrazione', href: '/integratori', nota: 'Per bisogno: sonno, energia, pelle' },
    ],
    tutto: { nome: 'Tutto il catalogo', href: '/catalogo' },
  },
  {
    id: 'info', nome: NOME_INFO, radici: ['/biotipi', '/glossario', '/rivista/lo-sapevi-che', '/ingredienti'],
    voci: [
      { nome: 'Tipi di pelle', href: '/biotipi', nota: 'I biotipi di pelle e cute' },
      { nome: 'Glossario', href: '/glossario', nota: 'Attivi e parole della skincare' },
      { nome: 'Nozioni', href: '/rivista/lo-sapevi-che', nota: 'Lo sapevi che: curiosità e storie' },
    ],
  },
];

export default function Header({ rivista }: { rivista: boolean }) {
  const [aperto, setAperto] = useState(false);
  const [tendina, setTendina] = useState<string | null>(null);
  const qui = usePathname();
  const barra = useRef<HTMLElement>(null);
  useEffect(() => { setAperto(false); setTendina(null); }, [qui]);
  // sopra i contenuti il vetro si fa più trasparente: la classe cambia solo quando si passa la soglia
  const [sopra, setSopra] = useState(false);
  useEffect(() => {
    const guarda = () => setSopra(window.scrollY > 12);
    guarda();
    window.addEventListener('scroll', guarda, { passive: true });
    return () => window.removeEventListener('scroll', guarda);
  }, []);
  useEffect(() => {
    if (!tendina) return;
    const fuori = (e: MouseEvent) => { if (barra.current && !barra.current.contains(e.target as Node)) setTendina(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setTendina(null); };
    document.addEventListener('mousedown', fuori);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuori); document.removeEventListener('keydown', esc); };
  }, [tendina]);
  const dentro = (radici: string[]) => radici.some((h) => qui === h || qui?.startsWith(h + '/'));
  const rivistaQui = !!qui?.startsWith('/rivista') && !qui.startsWith('/rivista/lo-sapevi-che');
  return (
    <>
      <div className={`sm-nav${sopra || aperto ? ' sopra' : ''}`}>
        <nav ref={barra} aria-label="Navigazione principale" className="sm-nav-pill">
          <Link href="/" className="sm-nav-logo" aria-label="Skinmatch, la home">
            <Logo />
          </Link>
          <div className="sm-nav-links">
            {GRUPPI.map((g) => (
              <div key={g.id} className="sm-tendina">
                <button type="button" className="sm-nav-link sm-tendina-bottone" aria-expanded={tendina === g.id} aria-controls={`sm-tendina-${g.id}`}
                  data-qui={dentro(g.radici) ? '' : undefined} onClick={() => setTendina((t) => (t === g.id ? null : g.id))}>
                  {g.nome}
                  <svg className="sm-freccia" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
                </button>
                {tendina === g.id && (
                  <div id={`sm-tendina-${g.id}`} className="sm-tendina-pannello">
                    {g.voci.map((v) => (
                      <Vai key={v.href} href={v.href} className="sm-tendina-voce" onClick={() => setTendina(null)}>
                        <b>{v.nome}</b>{v.nota && <span>{v.nota}</span>}
                      </Vai>
                    ))}
                    {g.tutto && <Link href={g.tutto.href} className="sm-tendina-tutto" onClick={() => setTendina(null)}>{g.tutto.nome} →</Link>}
                  </div>
                )}
              </div>
            ))}
            {rivista && <Link href="/rivista" className="sm-nav-link" aria-current={rivistaQui ? 'page' : undefined}>Rivista</Link>}
            {/* il Salone c'è solo in integration (5/12/2026): sul sito vero resta «in arrivo» finché il PO non dice sì */}
            {PROVA ? <Link href="/salone" className="sm-nav-link" aria-current={qui?.startsWith('/salone') ? 'page' : undefined}>Salone</Link> : (
              <span className="sm-nav-link sm-nav-presto" aria-disabled="true" title="Il Salone apre presto, per chi ha l'account">
                Salone <small>in arrivo</small>
              </span>
            )}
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
            {GRUPPI.map((g) => (
              <div key={g.id} className="sm-nav-gruppo" role="group" aria-labelledby={`sm-gruppo-${g.id}`}>
                <span id={`sm-gruppo-${g.id}`} className="sm-nav-gruppo-nome">{g.nome}</span>
                {g.voci.map((v) => <Vai key={v.href} href={v.href}>{v.nome}</Vai>)}
                {g.tutto && <Link href={g.tutto.href} className="sm-nav-tutto">{g.tutto.nome}</Link>}
              </div>
            ))}
            {rivista && <Link href="/rivista">Rivista</Link>}
            {PROVA ? <Link href="/salone">Salone</Link> : <span className="sm-nav-menu-presto" aria-disabled="true">Salone <small>in arrivo</small></span>}
          </div>
        )}
      </div>
      <div className="sm-nav-spazio" />
    </>
  );
}
