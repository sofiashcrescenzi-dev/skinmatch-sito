'use client';

import Link from 'next/link';
import IconaAttivo from '@/components/IconaAttivo';
import { negozio } from '@/lib/formato';
import { senzaAnno } from '@/lib/senza-anno';
import { indirizzo, categoriaDi } from '@/lib/indirizzo';
import type { Prodotto } from '@/lib/catalogo';
import { CATALOGO } from '@/lib/dati';
import { cz as czDi, ritaglio } from '@/lib/ritaglio';
import { postoFoto } from '@/lib/margini';
import Campione from '@/components/Campione';
import { usePrima, useAmazon, fotoAmazon, finitoAmazon, oraDi } from '@/lib/amazon';
import { primaDi } from '@/lib/offerte';
import InfoNegozio from '@/components/InfoNegozio';
import './carta-cozy.css';

// ⚠️ LA CARD «COZY» (20/12/2026, scelte 149 e 15 del PO: la versione B delle card di Aedes, «stupenda, proviamola anche
// sugli altri»). Una card 4:5: il prodotto scontornato da Apple Vision posato sul fondo bianco unico, oppure la foto
// intera in multiply o come tessera quando lo scontorno non regge. Da ferma: il passaggio e il momento in alto, marca e
// nome in basso; in fondo, sempre alla stessa altezza, il
// campione (il prezzo e «Acquista», link di affiliazione col clic contato). Il retro si vede col mouse sul computer e col
// bottone tondo sul telefono (CarteAperte). Dal 23/12/2026 la card SI GIRA (il PO: «con l'animazione che si gira, non che
// arriva da sopra»): col mouse sul computer, col dito di lato o col bottone sul telefono. Sul retro (il PO: «controlla bene il miglior modo per strutturarlo» e
// «puntare su la qualità degli attivi»): marca e misura, nome, gli attivi uno per riga con la percentuale, spedizione, scheda.
// Le card B hanno un solo fondo bianco: i dati colore del catalogo restano disponibili, ma non cambiano la card.
// Il campione sta FUORI dal link della card (niente link dentro un link) ed e sopra il retro, quindi si vede sempre.
// Prima del 20/12: una carta orizzontale con la foto a sinistra (Federico, 15/10). Niente prezzo ogni 10 ml.

const BREVE: Record<string, string> = {
  detergenti: 'Detergente', sieri: 'Siero', creme: 'Crema', solari: 'Solare', attivi: 'Trattamento', maschere: 'Maschera',
  occhi: 'Contorno occhi', cerotti: 'Cerotti', shampoo: 'Shampoo', capelli: 'Capelli', barba: 'Barba', integratori: 'Integratore',
};

export default function SchedaProdotto({ p, da, sopra, sotto, conTag = true }: { p: Prodotto; da: string; sopra?: React.ReactNode; sotto?: React.ReactNode; conTag?: boolean }) {
  // Amazon davanti solo quando costa meno, col prezzo di oggi e la sua ora (lib/amazon.ts); se no il negozio di sempre
  const prima = usePrima(p.id, primaDi(p));
  const dove = prima?.negozio || negozio(p);
  const ora = prima?.preso ? `Amazon, ${oraDi(prima.preso)}` : null;
  const amazon = useAmazon();
  const fotoOggi = fotoAmazon(amazon, p.id);   // solo per chi lo vende soltanto Amazon: la foto è la sua, mai copiata
  const immagine = p.image || fotoOggi || '';
  const href = indirizzo(p);
  const cat = categoriaDi(p);
  const tag = conTag ? p.tag.map((t) => CATALOGO.tag.find((x) => x.id === t)?.nome).filter(Boolean).slice(0, 3) : [];
  const misura = p.scheda?.misura ? `${String(p.scheda.misura.valore).replace('.', ',')} ${p.scheda.misura.unita}` : null;
  const momento = p.scheda?.momento;
  const chip = [BREVE[cat?.id || ''] || cat?.nome, momento && momento !== 'mattina e sera' ? momento : null].filter(Boolean).join(' · ');
  const cz = czDi(p);
  const taglio = ritaglio(p);
  const amb = (p as Prodotto & { amb?: number | string }).amb === 'p' && !!immagine;
  const modo = amb ? 'a' : cz && immagine ? (taglio ? 's' : cz[3] === 't' ? 't' : 'm') : 'm';
  const src = modo === 's' ? taglio!.src : immagine;
  const posto = modo === 'm' || modo === 't' ? postoFoto(p) : null; // la foto intera, col prodotto alla scala degli scontornati
  const titolo = senzaAnno(p.name).nome;   // niente anno nel titolo della card (20/12/2026, lib/senza-anno.ts)
  const lungo = titolo.length > 48 ? '2' : titolo.length > 32 ? '1' : undefined;
  const attivi = (p.scheda?.attivi || []).slice(0, 3);
  const nome = `${p.brand} ${titolo}`;

  const tela = (
    <>
      <span className="cozy-fronte">
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className={amb ? 'cozy-foto' : `cozy-pezzo${posto ? ' cozy-posto' : ''}`} style={posto || undefined} src={src} srcSet={modo === 's' ? `${taglio!.src} 2x, ${taglio!.grande} 3x` : undefined} alt={misura ? `${nome}, ${misura}` : nome} width={modo === 's' ? Math.round(400 * Math.min(1, taglio!.ar)) : 208} height={modo === 's' ? Math.round(400 / Math.max(1, taglio!.ar)) : 208} loading="lazy" decoding="async" />
        : <span className="cozy-vuota" aria-hidden="true"><span /><span /></span>}
      {chip && <span className="cozy-testa"><span className="cozy-chip">{chip}</span></span>}
      <span className="cozy-piede">
        <span className="cozy-marca">{p.brand}</span>
        <span className="cozy-nome" data-lungo={lungo}>{titolo}</span>
        <span className="cozy-riga"><span className="cozy-dove">{[misura, ora].filter(Boolean).join(' · ') || dove}</span></span>
      </span>
      </span>
      <span className="cozy-retro" aria-hidden="true">
        <span className="cozy-marca">{p.brand}{misura ? ` · ${misura}` : ''}</span>
        <span className="cozy-nome cozy-nome-retro">{titolo}</span>
        {attivi.length > 0 ? (
          <span className="cozy-attivi">
            {attivi.map((a) => (
              <span key={a.nome}><IconaAttivo id={a.nome} size={18} /><span>{a.nome}</span>{a.perc ? <b>{String(a.perc).replace('.', ',')}%</b> : null}</span>
            ))}
          </span>
        ) : tag.length > 0 && <span className="cozy-tag">{tag.map((t) => <span key={t}>{t}</span>)}</span>}
        <InfoNegozio negozio={dove} prezzo={prima?.prezzo ?? p.price} offerta={prima} breve />
        {href && <span className="cozy-scheda">La scheda completa <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg></span>}
      </span>
    </>
  );

  return (
    <article className={`cozy cozy-${modo === 'a' ? 'a' : 'b'} cozy-${modo}`} data-id={p.id}>
      {sopra}
      {href
        ? <Link href={href} className="cozy-tela" aria-label={`${nome}${misura ? `, ${misura}` : ''}`}>{tela}</Link>
        : <div className="cozy-tela">{tela}</div>}
      <button type="button" className="cozy-apri" aria-expanded="false" aria-label={`Mostra i dettagli di ${nome}`} data-nome={nome}>
        <span className="cozy-tondo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.3M20 4.3v5h-5" /></svg></span>
      </button>
      <span className="cozy-compra">
        <Campione href={prima?.link || p.affiliateUrl} prezzo={prima?.prezzo ?? null} dove={dove} id={p.id} da={da} gira assente={!prima && finitoAmazon(amazon, p.id)} />
      </span>
      {sotto}
    </article>
  );
}
