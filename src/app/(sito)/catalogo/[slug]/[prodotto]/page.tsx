import type { Metadata } from 'next';
import Link from 'next/link';
import { paginaMarca, ingredienti } from '@/lib/percorsi';
import { notFound } from 'next/navigation';
import { BIOTIPI, CATALOGO, CHI_SIAMO, dataLunga } from '@/lib/dati';
import { perProdotto } from '@/lib/letture';
import { Ritratto } from '@/components/Persone';
import { PRODOTTI, prodottoPerId, biotipiPer, categoriaDi, indirizzo, euro, negozio, type Prodotto } from '@/lib/catalogo';
import { estesa, type SchedaEstesa } from '@/lib/schede';
import { ConTermini } from '@/components/Termini';
import Campione from '@/components/Campione';
import FotoProdotto, { tonoProdotto } from '@/components/FotoProdotto';
import { cz, ritaglio } from '@/lib/ritaglio';
import InfoNegozio from '@/components/InfoNegozio';
import { Invito, Stendi } from '@/components/Inviti';
import { LAVORO, percheSimile } from '@/lib/simili';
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
const FASCIA: Record<string, string> = { base: 'fascia di prezzo economica', top: 'fascia di prezzo media', premium: 'fascia di prezzo alta' };

const perc = (n: number | null) => (n ? ` ${String(n).replace('.', ',')}%` : '');
const attiviTesto = (p: Prodotto) => (p.scheda?.attivi || []).map((a) => a.nome + perc(a.perc)).join(', ');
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
  // Open Beauty Facts chiede di citare la fonte e la licenza dei dati, la ODbL (24/12/2026, il sì del PO)
  if (f.includes('openbeautyfacts')) return <>Da <a className="link" href={f} target="_blank" rel="noopener">Open Beauty Facts</a>, <a className="link" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener license">licenza ODbL</a>.</>;
  if (f.startsWith('http')) return <>Da <a className="link" href={f} target="_blank" rel="noopener">{new URL(f).hostname.replace(/^www\./, '')}</a>.</>;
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
  const ricco = x?.confronto.ricco ? prodottoPerId(x.confronto.ricco) : undefined;
  const economico = x?.confronto.economico ? prodottoPerId(x.confronto.economico) : undefined;
  const lavori = [...(x?.bisogni || []), ...(x?.capelli?.bisogni || []), ...(x?.integrazione || [])].map((b) => LAVORO[b] || b);
  const [gSi, gNota] = gravidanza(x?.gravidanza ?? null, x?.fonti.gravidanza);
  // profumo, alcol, oli essenziali: «con» se l'INCI lo nomina, «senza» solo se lo sappiamo; il resto non si dice (16/10)
  const sensibili = s && s.passaggio !== 'integratore' ? (['profumo', 'alcol', 'oli_essenziali'] as const)
    .map((k) => [k === 'profumo' ? s.profumo === true : x?.[k] === true, k.replace('_', ' '), !!s.senza?.includes(k)] as const)
    .filter(([con, , senza]) => con || senza).map(([con, n]) => [con, n] as const) : [];
  const url = `https://skinmatch.it/catalogo/${slug}/${prodotto}`;
  const letture = perProdotto(p);

  // la recensione del medico (20/11/2026): vedi Modifica.recensione_medico in lib/dati.ts
  const rm = CATALOGO.modifiche[p.id]?.recensione_medico;
  const sofia = CHI_SIAMO.persone.find((x) => x.id === 'sofia');
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(36px, 6vw, 64px)' }}>
      <nav className="piccolo briciole" aria-label="Dove sei">
        <Link href="/catalogo">Catalogo</Link><span aria-hidden="true">/</span><Link href={`/catalogo/${cat.id}`}>{cat.nome}</Link>
      </nav>

      <header className="p-testa">
        <div className="p-foto"><FotoProdotto src={p.image} taglio={ritaglio(p)} intera={cz(p)?.[3] === 't'} alt={`${p.brand} ${p.name}`} variante="pagina" tono={tonoProdotto(cat.id)} priorita /></div>
        <div className="pila" style={{ ['--gap' as string]: '14px' }}>
          {/* la marca porta alla sua pagina e gli attivi alla loro (19/11/2026, voti r-marche e r-ingredienti) */}
          <span className="etichetta">{paginaMarca(p.brand) ? <Link href={paginaMarca(p.brand)!}>{p.brand}</Link> : p.brand}{pas ? ` · ${pas[0]}` : ''}</span>
          <h1 className="titolo-2" style={{ fontSize: 'clamp(28px, 4.4vw, 44px)' }}>{p.name}</h1>
          {p.subtitle && <p className="p-sottotitolo">{p.subtitle}</p>}
          {p.sottoEsame && <p className="p-avviso" role="note">{p.sottoEsame.testo} <a href={p.sottoEsame.fonte} rel="noopener" target="_blank">Il parere</a></p>}
          {s?.attivi.length ? (
            <div className="riga-chip">{s.attivi.slice(0, 6).map((a) => { const g = ingredienti().find((x) => x.nomi.includes(a.nome)); const dentro = <>{a.nome}{a.perc ? <b>{perc(a.perc)}</b> : null}</>; return g ? <Link key={a.nome} href={`/ingredienti/${g.id}`} className="chip tenue">{dentro}</Link> : <span key={a.nome} className="chip tenue">{dentro}</span>; })}</div>
          ) : null}
          <div><Campione href={p.affiliateUrl} prezzo={minimo} da_prezzo={!!x?.formati.length} dove={dove} id={p.id} da={`prodotto-${p.slug}`} /></div>
          <InfoNegozio negozio={dove} prezzo={minimo} />
          <p className="p-prezzo">
            {misura(p) ? <span>{x?.formati.length ? `${x.formati.length} misure` : misura(p)}</span> : null}
            <span>{FASCIA[p.tier]}</span>
          </p>
          <p className="piccolo" style={{ maxWidth: '52ch' }}>{dove ? `Si compra su ${dove}. ` : ''}Il link è di affiliazione: se compri, Skinmatch riceve una piccola commissione. Il prezzo per te non cambia e non decide cosa consigliamo.</p>
        </div>
      </header>

      {/* ⚠️ TUTTE LE OFFERTE (4/12/2026, Federico: «mostra tutti come alternative dal meno costoso al più costoso nella loro
          scheda prodotto come avviene anche sugli altri»): l'ordine lo dà al_sito.py (prezzo più la spedizione di un pezzo) */}
      {offerte.length > 1 && (
        <section className="pila p-sez" aria-labelledby="offerte">
          <h2 id="offerte" className="titolo-3">Dove si compra · {offerte.length} negozi</h2>
          <ol className="misure offerte">
            {offerte.map((o, i) => (
              <li key={o.negozio}>
                <span className="pila" style={{ ['--gap' as string]: '4px' }}>
                  <span><b>{o.negozio}</b>{i === 0 ? <span className="chip tenue offerta-prima">il più conveniente</span> : null}</span>
                  <InfoNegozio negozio={o.negozio} prezzo={o.prezzo} breve />
                </span>
                <Campione href={o.link} prezzo={o.prezzo} dove={o.negozio} id={p.id} da={`prodotto-${p.slug}-offerta`} />
              </li>
            ))}
          </ol>
          <p className="piccolo">Dal più conveniente al più caro: il prezzo, più la spedizione di un pezzo quando il negozio la dichiara. Prezzi dei negozi all’ultimo aggiornamento.</p>
        </section>
      )}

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

      <section className="pila p-sez" aria-labelledby="scheda">
        <h2 id="scheda" className="titolo-3">La scheda</h2>
        <dl className="voci">
          {pas && <div><dt>Passaggio · quando</dt><dd>{pas[0]}{s?.momento && SU_PELLE.has(s.passaggio) && s.passaggio !== 'cerotti' ? ` · ${s.momento}` : ''}<span className="piccolo">{pas[1][0].toUpperCase() + pas[1].slice(1)}.</span></dd></div>}
          {x?.pelle && SU_PELLE.has(s?.passaggio || '') && s?.passaggio !== 'cerotti' && (
            <div><dt>Per quale pelle</dt><dd>{pelleTesto(x.pelle)}{fonteSebo(x.fonti.sebo) && <span className="piccolo">{fonteSebo(x.fonti.sebo)}</span>}</dd></div>
          )}
          {x?.pelle && SU_PELLE.has(s?.passaggio || '') && (
            <div><dt><ConTermini testo="Pelle reattiva" /></dt><dd>{REATTIVA[x.pelle.reattiva]}</dd></div>
          )}
          {x?.capelli && (
            <div><dt>Per quale cute</dt><dd>{x.capelli.cute.map((c) => CUTE[c] || c).join(', ').replace(/^./, (c) => c.toUpperCase())}</dd></div>
          )}
          <div><dt>Attivi principali</dt><dd>{s?.attivi.length ? <ConTermini testo={attiviTesto(p)} /> : 'Non ancora riconosciuti'}<span className="piccolo">{s?.inci ? 'Letti dall’elenco degli ingredienti.' : 'Dal nome e dalla descrizione del prodotto: l’elenco degli ingredienti non c’è ancora.'}</span></dd></div>
          {lavori.length > 0 && <div><dt>Per cosa lavora</dt><dd>{lavori.join(', ').replace(/^./, (c) => c.toUpperCase())}</dd></div>}
          {s && SU_PELLE.has(s.passaggio) && (
            <div><dt>Forza</dt><dd><span className="pallini" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= s.forza ? 'on' : ''} />)}</span>{FORZA[s.forza]}<span className="piccolo">{FORZA_NOTA[s.forza][0].toUpperCase() + FORZA_NOTA[s.forza].slice(1)}.</span></dd></div>
          )}
          <div><dt>Gravidanza e allattamento</dt><dd>{gSi}<span className="piccolo">{gNota}</span></dd></div>
          {s && SU_PELLE.has(s.passaggio) && s.passaggio !== 'spf' && (
            <div><dt><ConTermini testo="Fotosensibilizzante" /></dt><dd>{s.fotosensibilizzante ? 'Sì: il giorno dopo serve la protezione solare' : 'No'}</dd></div>
          )}
          {s?.spf ? <div><dt>Protezione</dt><dd>SPF {s.spf}</dd></div> : null}
          {s?.texture && s.passaggio !== 'integratore' && <div><dt>Texture</dt><dd>{s.texture[0].toUpperCase() + s.texture.slice(1)}</dd></div>}
          {sensibili.length > 0 && (
            <div><dt>{elenca(sensibili.map(([, n]) => n))}</dt><dd>{sensibili.map(([c, n], i) => `${i ? (c ? 'con' : 'senza') : c ? 'Con' : 'Senza'} ${n}`).join(' · ')}</dd></div>
          )}
          <div><dt>Prezzo</dt><dd>{euro(p.price)}{misura(p) ? ` per ${misura(p)}` : ''}<span className="piccolo">{FASCIA[p.tier][0].toUpperCase() + FASCIA[p.tier].slice(1)}, rispetto agli altri prodotti dello stesso passaggio. Prezzo del negozio all’ultimo aggiornamento.</span></dd></div>
        </dl>
      </section>

      {x && x.formati.length > 1 && (
        <section className="pila p-sez" aria-labelledby="misure">
          <h2 id="misure" className="titolo-3">Misure disponibili</h2>
          <div className="misure">
            {x.formati.map((f) => (
              <div key={f.misura}>
                <span><b>{f.misura}</b></span>
                <Campione href={f.link} prezzo={f.prezzo} dove={dove} id={p.id} da={`prodotto-${p.slug}-misura`} />
              </div>
            ))}
          </div>
          <p className="piccolo">La misura si sceglie sul sito del negozio.</p>
        </section>
      )}

      {(ricco || economico) && (
        <section className="pila p-sez" aria-labelledby="confronto">
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <h2 id="confronto" className="titolo-3">A confronto</h2>
            <p className="piccolo" style={{ maxWidth: '62ch' }}>Prodotti simili: stesso passaggio, stesso attivo principale, formato vicino. {ricco && economico ? 'Uno più ricco di attivi e uno meno ricco che costa meno.' : ricco ? 'Uno più ricco di attivi.' : 'Uno meno ricco che costa meno.'}</p>
          </div>
          <div className="confronto">
            <Confronto p={p} etichetta="Questo" questo />
            {ricco && <Confronto p={ricco} etichetta="Più ricco" rispetto={p} />}
            {economico && <Confronto p={economico} etichetta="Più economico" rispetto={p} />}
          </div>
        </section>
      )}

      {letture.length > 0 && (
        <section className="pila p-sez" aria-labelledby="letture">
          <h2 id="letture" className="titolo-3">Da leggere</h2>
          {/* uno solo: prende metà riga, non una colonnina */}
          <div className="griglia" style={{ ['--min' as string]: letture.length === 1 ? '420px' : '260px' }}>
            {letture.map((a) => (
              <Link key={a.slug} href={`/rivista/${a.slug}`} className="carta pila" style={{ ['--gap' as string]: '6px' }}>
                <span className="etichetta">La Rivista</span><span className="titolo-3">{a.titolo}</span><span className="piccolo">{a.sommario}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="pila p-sez" aria-labelledby="inci">
        <h2 id="inci" className="titolo-3">Gli ingredienti</h2>
        {x?.inci ? (
          <details className="apri">
            <summary>L’elenco completo (INCI), {x.inci.length} ingredienti</summary>
            <p className="inci">{x.inci.map((i) => i[0] + i.slice(1).toLowerCase()).join(', ')}.</p>
            <p className="piccolo">{fonteInci(x.fonti.inci)} Dal più abbondante al meno abbondante; sotto l’1% l’ordine è libero.</p>
          </details>
        ) : (
          <p className="piccolo" style={{ maxWidth: '62ch' }}>L’elenco degli ingredienti non è ancora nella scheda: lo cerchiamo dalle fonti ufficiali del produttore. Finché manca, la gravidanza resta da verificare.</p>
        )}
      </section>

      {biotipi.length > 0 && (
        <section className="pila p-sez" aria-labelledby="biotipi">
          <h2 id="biotipi" className="titolo-3">Per quali tipi di pelle è</h2>
          <div className="riga-chip">{biotipi.slice(0, 8).map((b) => <Link key={b.id} href={`/biotipi/${b.id}`} className="chip">{b.titolo}</Link>)}</div>
          {biotipi.length > 8 && <p className="piccolo">E altri {biotipi.length - 8}: il test dice quale è il tuo.</p>}
        </section>
      )}

      {/* le recensioni di chi usa Il mio Skinmatch (27/11/2026): in prova le vede solo chi è dentro */}
      <RecensioniProdotto prodotto={p.id} nome={`${p.brand} ${p.name}`} />
      <section className="pila p-sez" aria-labelledby="fonti" style={{ ['--gap' as string]: '10px' }}>
        <h2 id="fonti" className="titolo-3">Come è fatta questa scheda</h2>
        <p className="piccolo" style={{ maxWidth: '68ch' }}>
          La scheda la compiliamo noi, dal nome, dalla descrizione e dall’elenco degli ingredienti del prodotto, con regole uguali per tutti i prodotti: la forza dagli attivi e dalle loro percentuali, la gravidanza dagli ingredienti da evitare, la pelle dalle indicazioni del produttore e dalla texture.
          {x?.mancano.length ? ` Ancora da verificare: ${x.mancano.map((m) => MANCA[m] || m).join(', ')}.` : ''}
        </p>
        <p className="piccolo">Non sostituisce il parere del medico o del farmacista. <Link className="link" href="/chi-siamo">Chi siamo</Link></p>
      </section>

      <section className="carta pila p-fine" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-3">Va bene per la tua pelle?</h2>
        <p className="piccolo" style={{ maxWidth: '52ch' }}>Il test parte da quello che vedi allo specchio, ti dice che tipo di pelle hai e ti dà una routine con i prodotti adatti.</p>
        <div className="riga-inviti"><Invito href="/test">Fai il test</Invito><Stendi href={`/catalogo/${cat.id}`}>Gli altri della categoria</Stendi></div>
      </section>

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

// Una colonna del confronto: cosa ha in più o in meno e quanto costa rispetto a questo (formati vicini: lib/simili.ts).
function Confronto({ p, etichetta, questo, rispetto }: { p: Prodotto; etichetta: string; questo?: boolean; rispetto?: Prodotto }) {
  const s = p.scheda!;
  const href = indirizzo(p);
  const nomi = (q?: Prodotto) => new Set((q?.scheda?.attivi || []).map((a) => a.nome));
  const inPiu = rispetto ? [...nomi(p)].filter((n) => !nomi(rispetto).has(n)) : [];
  const inMeno = rispetto ? [...nomi(rispetto)].filter((n) => !nomi(p).has(n)) : [];
  const diff = rispetto ? Math.round((1 - p.price / rispetto.price) * 100) : 0;
  return (
    <div className={`carta pila${questo ? ' questo' : ''}`} style={{ ['--gap' as string]: '10px' }}>
      <span className="etichetta">{etichetta}</span>
      <div className="prodotto">
        <div className="foto-carta"><FotoProdotto src={p.image} taglio={ritaglio(p)} alt="" variante="mini" tono={tonoProdotto(categoriaDi(p)?.id)} /></div>
        <div className="pila" style={{ ['--gap' as string]: '4px', minWidth: 0 }}>
          <span className="marca">{p.brand}</span>
          {questo || !href ? <span className="nome">{p.name}</span> : <Link className="nome" href={href}>{p.name}</Link>}
          {p.subtitle && <span className="sottotitolo">{p.subtitle}</span>}
          {!questo && href && <Link className="piccolo link-scheda" href={href}>Vai alla scheda</Link>}
        </div>
      </div>
      <dl className="voci stretta">
        <div><dt>Attivi</dt><dd>{s.attivi.length ? s.attivi.slice(0, 5).map((a) => a.nome + perc(a.perc)).join(', ') : 'non riconosciuti'}</dd></div>
        <div><dt>Forza</dt><dd><span className="pallini" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= s.forza ? 'on' : ''} />)}</span>{FORZA[s.forza]}</dd></div>
        <div><dt>INCI</dt><dd>{s.inci ? 'nella scheda' : 'non ancora'}</dd></div>
        <div><dt>Prezzo</dt><dd><b>{euro(p.price)}</b>{misura(p) ? ` · ${misura(p)}` : ''}</dd></div>
      </dl>
      {rispetto && percheSimile(rispetto, p) && <p className="piccolo perche-simile"><strong>Perché è simile:</strong> {percheSimile(rispetto, p)}</p>}
      {rispetto && (
        <p className="piccolo">
          {etichetta === 'Più ricco'
            ? <>{inPiu.length ? `In più: ${inPiu.slice(0, 4).join(', ')}. ` : 'Più attivi con la percentuale dichiarata. '}{diff > 0 ? `E costa il ${diff}% in meno.` : diff < 0 ? `Costa il ${-diff}% in più.` : ''}</>
            : <>{`Costa il ${diff}% in meno.`}{inMeno.length ? ` In meno: ${inMeno.slice(0, 4).join(', ')}.` : ''}</>}
        </p>
      )}
    </div>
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
    <main className="contenitore sezione pila esaurita" style={{ ['--gap' as string]: 'clamp(32px, 5vw, 56px)' }}>
      <nav className="piccolo briciole" aria-label="Dove sei">
        <Link href="/catalogo">Catalogo</Link><span aria-hidden="true">/</span><Link href={`/catalogo/${cat.id}`}>{cat.nome}</Link>
      </nav>
      <header className="p-testa">
        <div className="p-foto esaurita-foto"><FotoProdotto src={e.image} taglio={ritaglio(e)} alt={`${e.brand} ${e.name}`} variante="pagina" tono={tonoProdotto(cat.id)} priorita /></div>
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
                <FotoProdotto src={q.image} taglio={ritaglio(q)} alt="" variante="mini" tono={tonoProdotto(categoriaDi(q)?.id)} />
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
      <section className="carta pila p-fine" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-3">Va bene per la tua pelle?</h2>
        <p className="piccolo" style={{ maxWidth: '52ch' }}>Il test ti dice che tipo di pelle hai e ti dà una routine con i prodotti in vendita adatti a te.</p>
        <div className="riga-inviti"><Invito href="/test">Fai il test</Invito><Stendi href={`/catalogo/${cat.id}`}>Gli altri della categoria</Stendi></div>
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
