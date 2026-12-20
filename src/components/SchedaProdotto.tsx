'use client';

import Link from 'next/link';
import IconaAttivo from '@/components/IconaAttivo';
import { negozio } from '@/lib/formato';
import { senzaAnno } from '@/lib/senza-anno';
import { indirizzo, categoriaDi } from '@/lib/indirizzo';
import type { Prodotto } from '@/lib/catalogo';
import { CATALOGO } from '@/lib/dati';
import Campione from '@/components/Campione';
import InfoNegozio from '@/components/InfoNegozio';
import './carta-cozy.css';

// ⚠️ LA CARD «COZY» (20/12/2026, scelte 149 e 15 del PO: la versione B delle card di Aedes, «stupenda, proviamola anche
// sugli altri»). Una card 4:5: il prodotto scontornato da Apple Vision posato su una tinta presa dal suo colore (cz nel
// catalogo, scripts/catalogo/foto_scontorni.py), oppure la foto intera in multiply o come tessera quando lo scontorno non
// regge. Da ferma: il passaggio e il momento in alto, marca e nome in basso; in fondo, sempre alla stessa altezza, il
// campione (il prezzo e «Acquista», link di affiliazione col clic contato). Il retro sale col mouse sul computer e col
// bottone tondo sul telefono (CarteAperte): sottotitolo, attivi, spedizione e codici, tag e «La scheda completa».
// La tinta si mescola con la carnagione della categoria (tonoProdotto): resta il colore del prodotto, nei toni di Fototipi.
// Il campione sta FUORI dal link della card (niente link dentro un link) ed e sopra il retro, quindi si vede sempre.
// Prima del 20/12: una carta orizzontale con la foto a sinistra (Federico, 15/10). Niente prezzo ogni 10 ml.
type Cz = [string | null, string | null, number | null, string, number?];

const CARNE: Record<string, string> = {
  detergenti: '#fbefe7', cerotti: '#fbefe7', creme: '#f6ebe4', sieri: '#f2e3d8', attivi: '#efdfd3',
  capelli: '#eedcd0', shampoo: '#eedcd0', barba: '#eedcd0', integratori: '#ecdacd',
};
const BREVE: Record<string, string> = {
  detergenti: 'Detergente', sieri: 'Siero', creme: 'Crema', solari: 'Solare', attivi: 'Trattamento', maschere: 'Maschera',
  occhi: 'Contorno occhi', cerotti: 'Cerotti', shampoo: 'Shampoo', capelli: 'Capelli', barba: 'Barba', integratori: 'Integratore',
};

export default function SchedaProdotto({ p, da, sopra, sotto, conTag = true }: { p: Prodotto; da: string; sopra?: React.ReactNode; sotto?: React.ReactNode; conTag?: boolean }) {
  const dove = negozio(p);
  const href = indirizzo(p);
  const cat = categoriaDi(p);
  const tag = conTag ? p.tag.map((t) => CATALOGO.tag.find((x) => x.id === t)?.nome).filter(Boolean).slice(0, 3) : [];
  const misura = p.scheda?.misura ? `${String(p.scheda.misura.valore).replace('.', ',')} ${p.scheda.misura.unita}` : null;
  const momento = p.scheda?.momento;
  const chip = [BREVE[cat?.id || ''] || cat?.nome, momento && momento !== 'mattina e sera' ? momento : null].filter(Boolean).join(' · ');
  const cz = (p as Prodotto & { cz?: Cz; amb?: number | string }).cz;
  const amb = (p as Prodotto & { amb?: number | string }).amb === 'p' && !!p.image;
  const modo = amb ? 'a' : cz && p.image ? (cz[3] === 's' && cz[1] ? 's' : cz[3] === 't' ? 't' : 'm') : 'm';
  const src = modo === 's' ? cz![1]! : p.image;
  const titolo = senzaAnno(p.name).nome;   // niente anno nel titolo della card (20/12/2026, lib/senza-anno.ts)
  const lungo = titolo.length > 48 ? '2' : titolo.length > 32 ? '1' : undefined;
  const stile = { ['--tinta' as string]: cz?.[0] || undefined, ['--carne' as string]: CARNE[cat?.id || ''] || '#f6ebe4' } as React.CSSProperties;
  const attivi = (p.scheda?.attivi || []).slice(0, 3);
  const nome = `${p.brand} ${titolo}`;

  const tela = (
    <>
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className={amb ? 'cozy-foto' : 'cozy-pezzo'} src={src} alt="" width={modo === 's' ? 400 : 208} height={modo === 's' ? Math.round(400 / (cz?.[2] || 1)) : 208} loading="lazy" decoding="async" />
        : <span className="cozy-vuota" aria-hidden="true"><span /><span /></span>}
      {chip && <span className="cozy-testa"><span className="cozy-chip">{chip}</span></span>}
      <span className="cozy-piede">
        <span className="cozy-marca">{p.brand}</span>
        <span className="cozy-nome" data-lungo={lungo}>{titolo}</span>
        <span className="cozy-riga"><span className="cozy-dove">{misura || dove}</span></span>
      </span>
      <span className="cozy-retro" aria-hidden="true">
        <span className="cozy-marca">{p.brand}</span>
        <span className="cozy-nome cozy-nome-retro">{titolo}</span>
        {p.subtitle && <span className="cozy-sotto">{p.subtitle}</span>}
        {!p.scheda && p.description && <span className="cozy-sotto">{p.description}</span>}
        {attivi.length > 0 && (
          <span className="cozy-attivi">
            {attivi.map((a) => <span key={a.nome}><IconaAttivo id={a.nome} size={16} />{a.nome + (a.perc ? ` ${String(a.perc).replace('.', ',')}%` : '')}</span>)}
          </span>
        )}
        {tag.length > 0 && <span className="cozy-tag">{tag.map((t) => <span key={t}>{t}</span>)}</span>}
        <InfoNegozio negozio={dove} prezzo={p.price} breve />
        {href && <span className="cozy-scheda">La scheda completa <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg></span>}
      </span>
    </>
  );

  return (
    <article className={`cozy cozy-${modo === 'a' ? 'a' : 'b'} cozy-${modo}`} style={stile} data-id={p.id}>
      {sopra}
      {href
        ? <Link href={href} className="cozy-tela" aria-label={`${nome}${misura ? `, ${misura}` : ''}`}>{tela}</Link>
        : <div className="cozy-tela">{tela}</div>}
      <button type="button" className="cozy-apri" aria-expanded="false" aria-label={`Mostra i dettagli di ${nome}`} data-nome={nome}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <span className="cozy-compra">
        <Campione href={p.affiliateUrl} prezzo={p.price} dove={dove} id={p.id} da={da} />
      </span>
      {sotto}
    </article>
  );
}
