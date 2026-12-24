import type { Metadata } from 'next';
import Link from 'next/link';
import { paginaMarca, ingredienti } from '@/lib/percorsi';
import { notFound } from 'next/navigation';
import { ARTICOLI, ATTIVI, BIOTIPI, CATALOGO, CHI_SIAMO, TERMINI, articoliPerProdotto, dataLunga } from '@/lib/dati';
import { Ritratto } from '@/components/Persone';
import { PRODOTTI, prodottoPerId, biotipiPer, categoriaDi, indirizzo, euro, negozio, type Prodotto } from '@/lib/catalogo';
import { estesa, type SchedaEstesa } from '@/lib/schede';
import { ConTermini } from '@/components/Termini';
import Campione from '@/components/Campione';
import FotoProdotto, { tonoProdotto } from '@/components/FotoProdotto';
import InfoNegozio from '@/components/InfoNegozio';
import { Invito } from '@/components/Inviti';
import { LAVORO, attivoPrincipale, principale, stessoProdotto } from '@/lib/simili';
import { domande, esteso } from '@/lib/contesti';
import { eAttivo } from '@/lib/etichetta';
import SchedaProdotto from '@/components/SchedaProdotto';
import VaBenePerTe from '@/components/VaBenePerTe';
import RecensioniProdotto from '@/components/conto/RecensioniProdotto';
import { grafo } from '@/lib/jsonld';
import { offerteDi } from '@/lib/offerte';
import ESAURITI from '@/data/esauriti.json';
import { categoriaDi as categoriaDiEsaurito } from '@/lib/indirizzo';
import type { Product } from '@/lib/products';

// LA PAGINA DI UN PRODOTTO, /catalogo/<categoria>/<oggetto>: la scheda per esteso, come nel prototipo
// di Skinmatch (passaggio, pelle, attivi, forza, gravidanza, sole, texture, prezzo), con le misure,
// l'INCI, i biotipi a cui risponde e, se ci sono, un prodotto più ricco e uno più economico.
// I dati: src/data/prodotti.json e src/data/schede.json (scripts/catalogo/al_sito.py).
// Un prodotto che esce dal catalogo non lascia un 404: il Worker rinvia alla sua categoria.

// ⚠️ LE PAGINE ESAURITE (4/12/2026, Federico: «un prodotto che esce dal catalogo resta una pagina "Esaurito" con le
// alternative, senza prezzo, e torna normale se un negozio lo rivende»): src/data/esauriti.json, scritto da al_sito.py.
// Stesso indirizzo di prima, niente prezzo né «Acquista»; sotto, almeno cinque prodotti in vendita dello stesso passaggio.
type Esaurito = Product & { uscito?: string };
const ESAURITE: Esaurito[] = Object.values((ESAURITI as unknown as { esauriti: Record<string, Esaurito> }).esauriti || {})
  .map((e) => ({ ...e, price: 0, affiliateUrl: '#' } as Esaurito))
  .filter((e) => e.slug && categoriaDiEsaurito(e) && !PRODOTTI.some((p) => p.slug === e.slug));
const esauritaPer = (slug: string, oggetto: string) => ESAURITE.find((e) => e.slug === oggetto && categoriaDiEsaurito(e)?.id === slug);

export function generateStaticParams() {
  return [
    ...PRODOTTI.filter((p) => p.slug && categoriaDi(p)).map((p) => ({ slug: categoriaDi(p)!.id, prodotto: p.slug! })),
    ...ESAURITE.map((e) => ({ slug: categoriaDiEsaurito(e)!.id, prodotto: e.slug! })),
  ];
}
export const dynamicParams = false;

const trova = (slug: string, oggetto: string) => PRODOTTI.find((p) => p.slug === oggetto && categoriaDi(p)?.id === slug);

// le alternative di un esaurito: stessa categoria e stesso passaggio, prima chi lavora sulle stesse cose e ha gli stessi
// attivi, poi la scheda più ricca; almeno cinque (se il passaggio ne ha meno, si completa con la categoria)
function alternativeDi(e: Esaurito): Prodotto[] {
  const att = new Set((e.scheda?.attivi || []).map((a) => a.nome));
  const lav = new Set(e.scheda?.lavoro || []);
  const voto = (p: Prodotto) => (p.scheda?.passaggio === e.scheda?.passaggio ? 10 : 0) + (p.brand === e.brand ? 3 : 0)
    + (p.scheda?.attivi || []).filter((a) => att.has(a.nome)).length * 2 + (p.scheda?.lavoro || []).filter((l) => lav.has(l)).length + (p.scheda?.valore || 0) / 100;
  return PRODOTTI.filter((p) => p.category === e.category && !p.fuoriTest).map((p) => ({ p, v: voto(p) })).sort((a, b) => b.v - a.v).slice(0, 8).map((x) => x.p);
}

const PASSAGGIO: Record<string, [string, string]> = {
  detergente: ['Detersione', 'sulla pelle bagnata, poi si risciacqua'],
  siero: ['Siero', 'dopo la detersione, prima della crema'],
  crema: ['Crema', 'dopo il siero'],
  spf: ['Protezione solare', 'per ultima, ogni mattina; si rimette ogni due ore se stai al sole'],
  esfoliante: ['Trattamento esfoliante', 'all’inizio due o tre volte a settimana, poi come la pelle lo tollera'],
  shampoo: ['Shampoo', 'sulla cute bagnata, massaggiando; poi si risciacqua'],
  'trattamento cute': ['Trattamento per la cute', 'sulla cute pulita, come indicato sulla confezione'],
  'balsamo e maschera capelli': ['Balsamo o maschera', 'dopo lo shampoo, sulle lunghezze'],
  barba: ['Barba', 'sulla barba e sulla pelle sotto, dopo la detersione o la rasatura'],
  integratore: ['Integratore', 'ogni giorno, come indicato sulla confezione'],
  cerotti: ['Cerotto per brufoli', 'sul brufolo pulito e asciutto, la notte o di giorno sotto il trucco'],
  maschera: ['Maschera', 'sulla pelle pulita, una o due volte a settimana, per il tempo indicato sulla confezione'],
  'contorno occhi': ['Contorno occhi', 'una piccola quantità picchiettata intorno all’occhio, dopo il siero; le patch sulla pelle pulita, per il tempo indicato'],
};
const SU_PELLE = new Set(['detergente', 'siero', 'crema', 'spf', 'esfoliante', 'barba', 'cerotti', 'maschera', 'contorno occhi']);
const CUTE: Record<string, string> = { normale: 'normale', grasso: 'grassa', secco: 'secca', sensibile: 'sensibile' };
const FORZA = ['', 'delicato', 'medio', 'forte'];
const FORZA_NOTA = ['', 'va bene anche se non hai mai usato prodotti con attivi', 'meglio se la pelle è già abituata a qualche attivo', 'da introdurre piano, solo se usi già attivi'];

const perc = (n: number | null) => (n ? ` ${String(n).replace('.', ',')}%` : '');
const misura = (p: Prodotto) => (p.scheda?.misura ? `${String(p.scheda.misura.valore).replace('.', ',')} ${p.scheda.misura.unita}` : null);

function pelleTesto(pe: NonNullable<SchedaEstesa['pelle']>) {
  const s = new Set(pe.sebo);
  const tipi = s.size === 3 || !s.size ? 'Tutti i tipi di pelle' : 'Pelle ' + [s.has('basso') && 'secca', s.has('medio') && 'normale', s.has('alto') && 'mista e grassa'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1');
  return tipi + (pe.idr.length === 1 && pe.idr[0] === 'disidratata' ? ', pensato per quando è disidratata' : '');
}
const REATTIVA = ['Solo pelli che non reagiscono: può pizzicare', 'Anche pelli un po’ reattive', 'Anche pelli molto reattive'];

function fonteSebo(f?: string) {
  if (!f) return null;
  if (f.includes('nessuna indicazione')) return 'Il produttore non indica un tipo di pelle: va bene per tutti.';
  if (f.includes('texture leggera')) return 'Dalla texture leggera.';
  if (f.includes('texture ricca')) return 'Dalla texture ricca.';
  return null;
}

function gravidanza(g: boolean | null, f?: string) {
  if (g === true) return ['Nessun ingrediente di attenzione', 'Nell’elenco completo degli ingredienti non troviamo quelli della nostra lista di attenzione. Non è un via libera: chiedi comunque al tuo medico.'];
  if (g === false) return ['Da evitare', f?.includes('retinoid') ? 'Contiene retinoidi.' : 'Contiene un ingrediente da evitare in gravidanza e allattamento.'];
  if (f?.includes('salicilico')) return ['Da chiedere al medico', 'Contiene acido salicilico da lasciare sulla pelle.'];
  if (f?.includes('integratore')) return ['Da chiedere al medico', 'Per un integratore in gravidanza decide il medico.'];
  return ['Da chiedere al medico', 'Non abbiamo ancora l’elenco completo degli ingredienti per escludere quelli da evitare.'];
}

function fonteInci(f?: string) {
  if (!f) return null;
  if (f.startsWith('http')) return <>Da <a className="link" href={f} target="_blank" rel="noopener">{f.includes('openbeautyfacts') ? 'Open Beauty Facts' : new URL(f).hostname.replace(/^www\./, '')}</a>.</>;
  if (f.startsWith('stesso prodotto')) return <>Dallo stesso prodotto in un altro formato.</>;
  return <>Dalla descrizione del negozio.</>;
}

const MANCA: Record<string, string> = { inci: 'l’elenco degli ingredienti', profumo: 'se c’è profumo', texture: 'la texture', attivi: 'gli attivi', bisogni: 'per cosa lavora', misura: 'il formato' };

export async function generateMetadata({ params }: { params: Promise<{ slug: string; prodotto: string }> }): Promise<Metadata> {
  const { slug, prodotto } = await params;
  const p = trova(slug, prodotto);
  const es = p ? undefined : esauritaPer(slug, prodotto);
  if (es) return { title: `${es.brand} ${es.name}: esaurito`, description: `${es.brand} ${es.name} oggi non lo vende nessuno dei nostri negozi. Le alternative dello stesso passaggio, in vendita.`.slice(0, 158), alternates: { canonical: `/catalogo/${slug}/${prodotto}` }, openGraph: { images: es.image ? [es.image] : undefined } };
  if (!p) return {};
  const x = estesa(p.id);
  const pas = PASSAGGIO[p.scheda?.passaggio || '']?.[0] || categoriaDi(p)?.nome || '';
  const att = (p.scheda?.attivi || []).slice(0, 3).map((a) => a.nome + perc(a.perc)).join(', ');
  const descr = [`${pas} di ${p.brand}${att ? ` con ${att}` : ''}.`, x?.pelle ? pelleTesto(x.pelle) + '.' : '', `${euro(p.price)}.`, 'Attivi, forza, gravidanza e INCI nella scheda di Skinmatch.'].filter(Boolean).join(' ');
  return {
    title: titoloDi(p),
    description: descr.slice(0, 158),
    alternates: { canonical: `/catalogo/${slug}/${prodotto}`, types: { 'text/markdown': `/md/catalogo/${slug}/${prodotto}.md` } },
    openGraph: { images: p.image ? [p.image] : undefined },
  };
}

// ⚠️ IL TITOLO SEMPRE INTERO (7/11/2026, Friday: «…per la barr»): prima si tagliava a 90 caratteri a metà parola. Ora il
// sottotitolo entra solo se ci sta tutto (con « | Skinmatch» resta sotto i 70 caratteri circa); se no marca e nome, interi.
function titoloDi(p: { brand: string; name: string; subtitle?: string | null }) {
  const base = `${p.brand} ${p.name}`;
  const lungo = `${base}: ${p.subtitle || 'attivi e per quale pelle'}`;
  return lungo.length <= 58 ? lungo : base;
}
const elenca = (v: string[]) => { const t = v.length > 1 ? `${v.slice(0, -1).join(', ')} e ${v[v.length - 1]}` : v[0] || ''; return t[0]?.toUpperCase() + t.slice(1); };

export default async function ProdottoPage({ params }: { params: Promise<{ slug: string; prodotto: string }> }) {
  const { slug, prodotto } = await params;
  const p = trova(slug, prodotto);
  if (!p) {
    const es = esauritaPer(slug, prodotto);
    if (es) return <PaginaEsaurita e={es} slug={slug} />;
    notFound();
  }
  const x = estesa(p.id);
  const offerte = offerteDi(p);
  const s = p.scheda;
  const cat = CATALOGO.categorie.find((c) => c.id === slug)!;
  const dove = negozio(p);
  const pas = PASSAGGIO[s?.passaggio || ''];
  const minimo = x?.formati.length ? Math.min(...x.formati.map((f) => f.prezzo)) : p.price;
  const biotipi = biotipiPer(p, BIOTIPI);
  const altri = stessoObiettivo(p, x);
  const primo = attivoPrincipale(p);
  const tre = SU_PELLE.has(s?.passaggio || '') && s?.passaggio !== 'cerotti' && x?.pelle ? domande() : undefined;
  // la foto: lo scontorno quando c'è, se no quella del negozio
  const cz = (p as Prodotto & { cz?: [string | null, string | null, number | null, string] }).cz;
  const foto = cz?.[3] === 's' && cz[1] ? { src: cz[1].replace(/-400\.webp$/, '-800.webp'), modo: 's' } : { src: p.image, modo: cz?.[3] === 't' ? 't' : 'm' };
  const lavori = [...(x?.bisogni || []), ...(x?.capelli?.bisogni || []), ...(x?.integrazione || [])].map((b) => LAVORO[b] || b);
  const [gSi, gNota] = gravidanza(x?.gravidanza ?? null, x?.fonti.gravidanza);
  // profumo, alcol, oli essenziali: «con» se l'INCI lo nomina, «senza» solo se lo sappiamo; il resto non si dice (16/10)
  const sensibili = s && s.passaggio !== 'integratore' ? (['profumo', 'alcol', 'oli_essenziali'] as const)
    .map((k) => [k === 'profumo' ? s.profumo === true : x?.[k] === true, k.replace('_', ' '), !!s.senza?.includes(k)] as const)
    .filter(([con, , senza]) => con || senza).map(([con, n]) => [con, n] as const) : [];
  const url = `https://skinmatch.it/catalogo/${slug}/${prodotto}`;
  const letture = articoliPerProdotto(p);

  // la recensione del medico (20/11/2026): vedi Modifica.recensione_medico in lib/dati.ts
  const rm = CATALOGO.modifiche[p.id]?.recensione_medico;
  const sofia = CHI_SIAMO.persone.find((x) => x.id === 'sofia');
  return (
    <main className="contenitore pagina scheda">
      <nav className="briciole" aria-label="Dove sei">
        <Link href="/catalogo">Catalogo</Link><span aria-hidden="true">/</span><Link href={`/catalogo/${cat.id}`}>{cat.nome}</Link>
      </nav>

      {/* ⚠️ LA SCHEDA È LA STESSA CARD, APERTA COME UN LIBRO (24/12/2026, restyling 2027, prova A): a sinistra il fronte, col
          prodotto e il negozio; a destra il retro, con gli attivi uno per uno. */}
      <article className="libro">
        <div className="libro-fronte"><div className="libro-dentro">
          <p className="libro-attivo">{primo ? <>{primo.nome}{primo.perc ? <b>{perc(primo.perc)}</b> : null}</> : pas?.[0]}</p>
          {foto.src
            // eslint-disable-next-line @next/next/no-img-element
            ? <img className={`libro-foto libro-foto-${foto.modo}`} src={foto.src} alt={`${p.brand} ${p.name}`} width={800} height={800} decoding="async" fetchPriority="high" />
            : <span className="libro-foto cozy-vuota" aria-hidden="true"><span /><span /></span>}
          <div className="libro-piede">
            <p className="libro-marca">{paginaMarca(p.brand) ? <Link href={paginaMarca(p.brand)!}>{p.brand}</Link> : p.brand}{misura(p) && !x?.formati.length ? `, ${misura(p)}` : ''}</p>
            <h1>{p.name}</h1>
            {p.subtitle && <p className="libro-sotto">{p.subtitle}</p>}
            <div className="libro-compra">
              <Campione href={p.affiliateUrl} prezzo={minimo} da_prezzo={!!x?.formati.length} dove={dove} id={p.id} da={`prodotto-${p.slug}`} />
              <div className="libro-dove">{dove && <span>su {dove}</span>}<InfoNegozio negozio={dove} prezzo={minimo} breve /></div>
            </div>
          </div>
        </div></div>
        <div className="libro-retro">
          {p.sottoEsame && <p className="p-avviso" role="note">{p.sottoEsame.testo} <a href={p.sottoEsame.fonte} rel="noopener" target="_blank">Il parere</a></p>}
          {s?.attivi.length ? inFila(p).map((a, i) => <Voce key={a.nome} nome={a.nome} quanto={a.perc} prima={i === 0} />) : (
            <div className="voce voce-ferma"><h2>Gli attivi</h2><div className="voce-dentro"><p>{s?.inci ? 'Nell’elenco degli ingredienti non abbiamo riconosciuto un attivo fra quelli che spieghiamo.' : 'Non li abbiamo ancora riconosciuti: l’elenco degli ingredienti di questo prodotto non c’è ancora.'}{p.description ? ` ${p.description}` : ''}</p></div></div>
          )}
          {s && s.attivi.length > 0 && !s.inci && <p className="libro-nota">Dal nome e dalla descrizione del prodotto: l’elenco degli ingredienti non c’è ancora.</p>}
        </div>
      </article>

      {rm?.prodotto && sofia && (
        <section className="recensione-medico pila" aria-labelledby="recensione" style={{ ['--gap' as string]: '10px' }}>
          <div className="recensione-testa">
            <span className="firma-foto"><Ritratto p={sofia} lato={56} /></span>
            <div>
              <h2 id="recensione" className="titolo-3">La recensione del medico</h2>
              <span className="piccolo">{sofia.nome}, medico estetico{rm.data ? ` · provato il ${dataLunga(rm.data)}` : ''}</span>
            </div>
          </div>
          <p className="testo">{rm.prodotto}</p>
          {rm.marca && <p className="testo"><b>Sul marchio {p.brand}.</b> {rm.marca}</p>}
          <p className="piccolo">Il prodotto ci è stato inviato da {p.brand} per provarlo. La recensione non è pagata e non cambia dove compare nelle routine.</p>
        </section>
      )}

      <section aria-labelledby="scheda">
        <h2 id="scheda">Prima di sceglierlo</h2>
        <dl className="fatti">
          {pas && <div><dt>Quando si usa</dt><dd>{pas[0]}{s?.momento && SU_PELLE.has(s.passaggio) && s.passaggio !== 'cerotti' ? `, ${s.momento}` : ''}: {pas[1]}.{s && SU_PELLE.has(s.passaggio) && s.passaggio !== 'spf' && s.fotosensibilizzante ? ' Il giorno dopo serve la protezione solare.' : ''}</dd></div>}
          {x?.pelle && SU_PELLE.has(s?.passaggio || '') && s?.passaggio !== 'cerotti' && (
            <div><dt>Per quale pelle</dt><dd>{pelleTesto(x.pelle)}. {REATTIVA[x.pelle.reattiva]}. {fonteSebo(x.fonti.sebo)}</dd></div>
          )}
          {x?.capelli && <div><dt>Per quale cute</dt><dd>{x.capelli.cute.map((c) => CUTE[c] || c).join(', ').replace(/^./, (c) => c.toUpperCase())}.</dd></div>}
          {s && SU_PELLE.has(s.passaggio) && (
            <div><dt>Quanto è forte</dt><dd><span className="pallini" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= s.forza ? 'on' : ''} />)}</span>{FORZA[s.forza][0].toUpperCase() + FORZA[s.forza].slice(1)}: {FORZA_NOTA[s.forza]}.</dd></div>
          )}
          <div><dt>In gravidanza e allattamento</dt><dd>{gSi}. {gNota}</dd></div>
          {lavori.length > 0 && <div><dt>Per che cosa lavora</dt><dd>{lavori.join(', ').replace(/^./, (c) => c.toUpperCase())}.</dd></div>}
          {(s?.spf || (s?.texture && s.passaggio !== 'integratore') || sensibili.length > 0) && (
            <div><dt>Che cosa sapere</dt><dd>{[
              s?.spf ? `SPF ${s.spf}` : '', s?.texture && s.passaggio !== 'integratore' ? `Texture ${s.texture}` : '',
              sensibili.map(([c, n], i) => `${i ? (c ? 'con' : 'senza') : c ? 'Con' : 'Senza'} ${n}`).join(', '),
            ].filter(Boolean).join('. ')}.</dd></div>
          )}
        </dl>
        {biotipi.length > 0 && <p className="scheda-tipi">Lo trovi fra i prodotti per: {biotipi.slice(0, 6).map((b, i) => <span key={b.id}>{i > 0 && ', '}<Link href={`/biotipi/${b.id}`}>{b.titolo.split(',')[0].replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase())}</Link></span>)}.</p>}
      </section>

      {tre && x?.pelle && (
        <VaBenePerTe testi={tre} chi={{ sebo: x.pelle.sebo, reattiva: x.pelle.reattiva, gravidanza: x.gravidanza, retinoide: !!x.fonti.gravidanza?.includes('retinoid') }}>
          <Link href="/test?percorso=viso" className="link">Fai il test intero, tre minuti</Link>
        </VaBenePerTe>
      )}

      <div className="due">
        <section aria-labelledby="inci">
          <h2 id="inci">L’etichetta</h2>
          {x?.inci ? (
            <>
              <p className="inci">{x.inci.map((i, n) => { const t = i[0] + i.slice(1).toLowerCase(); return <span key={n}>{n > 0 && ', '}{eAttivo(i, (s?.attivi || []).map((a) => a.nome)) ? <b>{t}</b> : t}</span>; })}.</p>
              <p className="piccolo">In grassetto gli attivi. Dal più abbondante al meno abbondante; sotto l’1% l’ordine è libero. {fonteInci(x.fonti.inci)}</p>
            </>
          ) : (
            <p className="piccolo">L’elenco degli ingredienti (INCI) non è ancora nella scheda: lo cerchiamo dalle fonti ufficiali del produttore. Finché manca, la gravidanza resta da verificare.</p>
          )}
        </section>

        {/* ⚠️ TUTTE LE OFFERTE (4/12/2026, Federico: «mostra tutti come alternative»): l'ordine lo dà al_sito.py (prezzo più la
            spedizione di un pezzo). Dal 24/12 senza «il più conveniente»: l'ordine lo dice già. */}
        <section aria-labelledby="offerte">
          <h2 id="offerte">Dove si compra</h2>
          {x && x.formati.length > 1 && (
            <ul className="negozi" aria-label="Misure disponibili">
              {x.formati.map((f) => <li key={f.misura}><span><b>{f.misura}</b><small>su {dove}</small></span><Campione href={f.link} prezzo={f.prezzo} dove={dove} id={p.id} da={`prodotto-${p.slug}-misura`} /></li>)}
            </ul>
          )}
          {(offerte.length > 1 || !(x && x.formati.length > 1)) && (
            <ul className="negozi">
              {(offerte.length ? offerte : [{ negozio: dove || 'Il negozio', prezzo: minimo, link: p.affiliateUrl }]).map((o) => (
                <li key={o.negozio}>
                  <span><b>{o.negozio}</b><InfoNegozio negozio={o.negozio} prezzo={o.prezzo} breve /></span>
                  <Campione href={o.link} prezzo={o.prezzo} dove={o.negozio} id={p.id} da={offerte.length > 1 ? `prodotto-${p.slug}-offerta` : `prodotto-${p.slug}`} />
                </li>
              ))}
            </ul>
          )}
          <p className="piccolo">Prezzi dei negozi all’ultimo aggiornamento. I link sono di affiliazione: se compri, Skinmatch riceve una piccola commissione. Per te non cambia nulla, e non decide che cosa consigliamo.</p>
        </section>
      </div>

      {altri.length > 0 && (
        <section aria-labelledby="altri">
          <h2 id="altri">Per lo stesso obiettivo</h2>
          <div className="scheda-altri scorri-x">{altri.map((q) => <SchedaProdotto key={q.id} p={q} da={`prodotto-${p.slug}-simili`} />)}</div>
        </section>
      )}

      {/* le recensioni di chi usa Il mio Skinmatch (27/11/2026): in prova le vede solo chi è dentro */}
      <RecensioniProdotto prodotto={p.id} nome={`${p.brand} ${p.name}`} />

      {letture.length > 0 && (
        <nav className="indice" aria-labelledby="letture">
          <h2 id="letture">Da leggere</h2>
          <ul className="indice-lungo">{letture.map((a) => <li key={a.slug}><Link href={`/rivista/${a.slug}`}>{a.titolo}</Link></li>)}</ul>
        </nav>
      )}

      {!tre && (
        <section className="fine">
          <div><h2>Va bene per te?</h2><p>Il test parte da quello che vedi allo specchio e ti dà una routine con i prodotti adatti.</p></div>
          <Invito href="/test">Fai il test</Invito>
        </section>
      )}

      <p className="piccolo scheda-fonti">
        La scheda la compiliamo noi, dal nome, dalla descrizione e dall’elenco degli ingredienti, con regole uguali per tutti i prodotti: la forza dagli attivi e dalle percentuali, la gravidanza dagli ingredienti da evitare, la pelle dalle indicazioni del produttore e dalla texture.
        {x?.mancano.length ? ` Ancora da verificare: ${x.mancano.map((m) => MANCA[m] || m).join(', ')}.` : ''} Non sostituisce il parere del medico o del farmacista. <Link className="link" href="/chi-siamo">Chi siamo</Link>
      </p>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo([{
        '@context': 'https://schema.org', '@type': 'Product', name: p.name, brand: { '@type': 'Brand', name: p.brand }, url,
        ...(rm?.prodotto ? { review: { '@type': 'Review', author: { '@type': 'Person', name: 'Sofia Crescenzi', jobTitle: 'Medico estetico', url: 'https://sofiacrescenzi.it' }, reviewBody: rm.prodotto, ...(rm.data ? { datePublished: rm.data } : {}) } } : {}),
        ...(p.image ? { image: p.image } : {}), description: p.description,
        offers: offerte.length > 1
          ? { '@type': 'AggregateOffer', lowPrice: Math.min(...offerte.map((o) => o.prezzo)).toFixed(2), highPrice: Math.max(...offerte.map((o) => o.prezzo)).toFixed(2), offerCount: offerte.length, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url }
          : { '@type': 'Offer', price: minimo.toFixed(2), priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url },
      }, {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Catalogo', item: 'https://skinmatch.it/catalogo' },
          { '@type': 'ListItem', position: 2, name: cat.nome, item: `https://skinmatch.it/catalogo/${cat.id}` },
          { '@type': 'ListItem', position: 3, name: p.name, item: url },
        ],
      }])).replace(/</g, '\\u003c') }} />
    </main>
  );
}

// gli attivi della scheda, dal principale in giù
function inFila(p: Prodotto) {
  const g = principale(p)?.attivo;
  const v = [...(p.scheda?.attivi || [])];
  return v.sort((a, b) => Number(!!g?.nomi.includes(b.nome)) - Number(!!g?.nomi.includes(a.nome)));
}

// ⚠️ PER LO STESSO OBIETTIVO (24/12/2026): al posto del confronto «più ricco / più economico» (dal 23/12 niente convenienza nei
// contenuti). Stessa categoria e stesso attivo principale, dalla scheda più completa; se sono pochi, chi lavora sulle stesse cose.
function stessoObiettivo(p: Prodotto, x?: SchedaEstesa): Prodotto[] {
  const g = principale(p)?.attivo.id;
  const lav = new Set(p.scheda?.lavoro || []);
  const scelti = [x?.confronto.ricco, x?.confronto.economico].map((id) => (id ? prodottoPerId(id) : undefined)).filter((q): q is Prodotto => !!q && !q.sottoEsame);
  const voto = (q: Prodotto) => (g && principale(q)?.attivo.id === g ? 100 : 0) + (q.scheda?.passaggio === p.scheda?.passaggio ? 60 : 0) + (q.scheda?.lavoro || []).filter((l) => lav.has(l)).length * 12 + (q.brand === p.brand ? -25 : 0) + (q.scheda?.valore || 0) / 10;
  const resto = PRODOTTI.filter((q) => q.id !== p.id && q.category === p.category && !q.sottoEsame && !q.fuoriTest && q.image && indirizzo(q) && !stessoProdotto(p, q) && !scelti.includes(q))
    .map((q) => ({ q, v: voto(q) })).sort((a, b) => b.v - a.v).map(({ q }) => q);
  const lista: Prodotto[] = [];
  for (const q of [...scelti, ...resto]) { if (!lista.some((y) => y.brand === q.brand && stessoProdotto(y, q))) lista.push(q); if (lista.length === 4) break; }
  return lista;
}

// Un attivo del retro. Il primo è aperto: è quello che si paga. Il testo per esteso (contesti.json) si vede quando è approvato;
// se no la voce usa attivi.json, già sul sito, e per gli altri ingredienti il glossario.
function Voce({ nome, quanto, prima }: { nome: string; quanto: number | null; prima: boolean }) {
  const e = esteso(nome);
  const a = ATTIVI.find((x) => x.nomi.includes(nome));
  const t = !a && !e ? TERMINI.find((x) => x.nome.toLowerCase() === nome.toLowerCase() || x.parole.some((w) => w.toLowerCase() === nome.toLowerCase())) : undefined;
  const pagina = a && ingredienti().some((x) => x.id === a.id) ? `/ingredienti/${a.id}` : t ? `/glossario#${t.id}` : null;
  const guida = e && ARTICOLI.find((x) => x.slug === e.leggi);
  const testa = <><span>{nome.charAt(0).toUpperCase() + nome.slice(1)}</span>{quanto ? <b>{perc(quanto)}</b> : null}</>;
  if (!e && !a && !t) return <div className="voce voce-ferma"><h2>{testa}</h2></div>;
  const coppie = (v: string[][]) => v.map(([n, c]) => <p key={n}>{n}{c && <span>, {c}</span>}</p>);
  return (
    <details className="voce" open={prima}>
      <summary><h2>{testa}</h2></summary>
      <div className="voce-dentro">
        <p>{e ? `${e.cosa} ${e.fa}` : a ? a.cosa : t!.testo}</p>
        {(e || a) && (
          <dl>
            {prima && <div><dt>Quanto ce n’è</dt><dd><p>{quanto ? `${perc(quanto).trim()}, dichiarato dalla marca.` : 'La marca non dichiara la percentuale.'}</p>{e?.quanto && <p><span>{e.quanto}</span></p>}</dd></div>}
            {e ? (
              <>
                <div><dt>Quanto ci vuole</dt><dd><p>{e.tempi}</p></dd></div>
                {prima && e.bene.length > 0 && <div><dt>Sta bene con</dt><dd>{coppie(e.bene)}</dd></div>}
                {prima && e.separato.length > 0 && <div><dt>Meglio separato da</dt><dd>{coppie(e.separato)}</dd></div>}
              </>
            ) : null}
            {a && !(e && prima) && <div><dt>Per chi è</dt><dd><p>{a.per_chi}</p></dd></div>}
            {a && <div><dt>Attenzione</dt><dd><p>{a.attenzione}</p></dd></div>}
          </dl>
        )}
        {pagina && <p className="voce-vie"><Link href={pagina} className="link">{a ? 'La pagina di questo attivo' : 'Nel glossario'}</Link>{prima && guida && <Link href={`/rivista/${guida.slug}`} className="link">La guida nella Rivista</Link>}</p>}
      </div>
    </details>
  );
}

// LA PAGINA DI UN ESAURITO (4/12/2026): «Esaurito» grande, nessun prezzo, subito le alternative in vendita, poi la scheda
// (secondaria). Torna una scheda normale da sola quando un negozio lo rivende (al_sito.py lo toglie da esauriti.json).
function PaginaEsaurita({ e, slug }: { e: Esaurito; slug: string }) {
  const cat = CATALOGO.categorie.find((c) => c.id === slug)!;
  const alt = alternativeDi(e);
  const pas = PASSAGGIO[e.scheda?.passaggio || ''];
  const url = `https://skinmatch.it/catalogo/${slug}/${e.slug}`;
  return (
    <main className="contenitore pagina scheda esaurita">
      <nav className="briciole" aria-label="Dove sei">
        <Link href="/catalogo">Catalogo</Link><span aria-hidden="true">/</span><Link href={`/catalogo/${cat.id}`}>{cat.nome}</Link>
      </nav>
      <header className="p-testa">
        <div className="p-foto esaurita-foto"><FotoProdotto src={e.image} alt={`${e.brand} ${e.name}`} variante="pagina" tono={tonoProdotto(cat.id)} priorita /></div>
        <div className="pila" style={{ ['--gap' as string]: '14px' }}>
          <span className="etichetta">{paginaMarca(e.brand) ? <Link href={paginaMarca(e.brand)!}>{e.brand}</Link> : e.brand}{pas ? ` · ${pas[0]}` : ''}</span>
          <h1 className="titolo-2" style={{ fontSize: 'clamp(28px, 4.4vw, 44px)' }}>{e.name}</h1>
          {e.subtitle && <p className="p-sottotitolo">{e.subtitle}</p>}
          <p className="esaurito-scritta">Esaurito</p>
          <p className="testo" style={{ maxWidth: '52ch' }}>Oggi nessuno dei nostri negozi lo vende. Se torna disponibile, questa pagina torna con il prezzo e il negozio. Qui sotto, prodotti in vendita che fanno lo stesso passaggio.</p>
        </div>
      </header>
      {alt.length > 0 && (
        <section className="pila p-sez" aria-labelledby="alternative">
          <h2 id="alternative" className="titolo-3">Le alternative in vendita</h2>
          <div className="scorri-alternative">
            {alt.map((q) => (
              <Link key={q.id} href={indirizzo(q)!} className="carta pila alternativa-esaurito" style={{ ['--gap' as string]: '8px' }}>
                <FotoProdotto src={q.image} alt="" variante="mini" tono={tonoProdotto(categoriaDi(q)?.id)} />
                <span className="marca">{q.brand}</span>
                <span className="nome">{q.name}</span>
                {q.subtitle && <span className="piccolo">{q.subtitle}</span>}
                <span className="piccolo"><b>{euro(q.price)}</b> · {negozio(q)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="pila p-sez" aria-labelledby="scheda-esaurita">
        <h2 id="scheda-esaurita" className="titolo-3">Com’era fatto</h2>
        <dl className="voci">
          {pas && <div><dt>Passaggio</dt><dd>{pas[0]}</dd></div>}
          {e.scheda?.attivi?.length ? <div><dt>Attivi principali</dt><dd><ConTermini testo={e.scheda.attivi.map((a) => a.nome + perc(a.perc)).join(', ')} /></dd></div> : null}
          {e.scheda?.misura ? <div><dt>Formato</dt><dd>{`${String(e.scheda.misura.valore).replace('.', ',')} ${e.scheda.misura.unita}`}</dd></div> : null}
        </dl>
        {e.description && <p className="testo" style={{ maxWidth: '68ch' }}>{e.description}</p>}
      </section>
      <section className="fine">
        <div><h2>Va bene per te?</h2><p>Il test ti dice che tipo di pelle hai e ti dà una routine con i prodotti in vendita adatti a te.</p><Link href={`/catalogo/${cat.id}`} className="link">Gli altri della categoria</Link></div>
        <Invito href="/test">Fai il test</Invito>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo([{
        '@context': 'https://schema.org', '@type': 'Product', name: e.name, brand: { '@type': 'Brand', name: e.brand }, url, ...(e.image ? { image: e.image } : {}), description: e.description,
        offers: { '@type': 'Offer', availability: 'https://schema.org/OutOfStock', url },
      }, {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Catalogo', item: 'https://skinmatch.it/catalogo' },
          { '@type': 'ListItem', position: 2, name: cat.nome, item: `https://skinmatch.it/catalogo/${cat.id}` },
          { '@type': 'ListItem', position: 3, name: e.name, item: url },
        ],
      }])).replace(/</g, '\\u003c') }} />
    </main>
  );
}
