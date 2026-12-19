'use client';

import { useMemo, useState } from 'react';
import { CATALOGO, type Catalogo as Doc, type CategoriaCatalogo, type Modifica } from '@/lib/dati';
import { PRODUCTS } from '@/lib/products';
import { indirizzo } from '@/lib/indirizzo';
import { PROPOSTE, FUORI, TIPI } from '@/lib/tipologie';
import { useDocumento, BarraSalva, Vuoto } from './base';

// LE CATEGORIE DEI PRODOTTI (18/12/2026, T3, il PO: «t3 si»; la revisione a mano in admin › Revisioni, non in una pagina
// nuova). Ogni mattina scripts/catalogo/tipologie.py legge il tipo di ogni prodotto e propone di spostare quelli che stanno
// in una categoria diversa (src/data/tipologie.json, «proposte»). Qui il presidente decide:
// - «Sì» scrive la categoria nelle correzioni del catalogo (modifiche → categoria, come in admin › Catalogo): l'indirizzo
//   vecchio porta al nuovo da solo, col 301 del worker (lo slug resta lo stesso, /indirizzi.json dice dove sta ora);
// - «No» lo scrive in «tipologie_no» (id → «da>a»): la stessa proposta non torna; se il tipo cambia, ne arriva una nuova;
// - i prodotti «fuori» (corpo, trucco, cofanetti, presidi) ancora nel catalogo: «Sì» li nasconde;
// - in cima le due scelte sulle categorie: la nuova «Tonici» (T6) e il nome di «attivi» senza i retinoidi.
// Poi «Salva» e «Pubblica», come nel resto dell'admin: il catalogo va online coi controlli dei guardiani.
const NOME_CAT = Object.fromEntries(CATALOGO.categorie.map((c) => [c.id, c.nome]));
const TONICI: CategoriaCatalogo = {
  id: 'tonici', nome: 'Tonico viso ed essenze', regola: { categoria: 'tonici' }, immagine: 'tonici', // la foto sua (Pexels 8131574, TP1 del 18/12/2026): mai una foto ripetuta (guardiani)
  descrizione: 'Dopo il detergente e prima del siero: tonici delicati, essenze idratanti e mist da spruzzare. Un passaggio leggero in più, non indispensabile.',
};
const ATTIVI_NOME = 'Esfolianti e trattamenti mirati';
const ATTIVI_DESCRIZIONE = 'Acidi esfolianti, peeling delicati e trattamenti localizzati, da introdurre piano e di sera.';

type Decisione = 'si' | 'no' | '';

export default function RevisioneTipologie() {
  const doc = useDocumento<Doc>('catalogo', CATALOGO);
  const [aperto, setAperto] = useState('');
  const prodotti = useMemo(() => new Map(PRODUCTS.map((p) => [p.id, p])), []);
  const d = doc.dati;
  if (doc.errore) return <Vuoto>Non riesco a leggere il catalogo: {doc.errore}</Vuoto>;
  if (!d) return <Vuoto>Carico…</Vuoto>;

  const no = d.tipologie_no || {};
  const haTonici = d.categorie.some((c) => c.id === 'tonici');
  const attivi = d.categorie.find((c) => c.id === 'attivi');
  const nomeCat = (id: string) => d.categorie.find((c) => c.id === id)?.nome || NOME_CAT[id] || TIPI[id]?.nome || id;

  const mettiM = (base: typeof d, id: string, m: Modifica | null) => {
    const mm = { ...base.modifiche };
    if (m && Object.values(m).some((x) => x !== undefined)) mm[id] = Object.fromEntries(Object.entries(m).filter(([, x]) => x !== undefined)) as Modifica; else delete mm[id];
    return { ...base, modifiche: mm };
  };
  const mettiNo = (base: typeof d, id: string, v: string | null) => {
    const n = { ...(base.tipologie_no || {}) };
    if (v) n[id] = v; else delete n[id];
    return { ...base, tipologie_no: n };
  };

  // le proposte ancora valide: il prodotto c'è, e non è già stato spostato a mano altrove
  const righe = Object.entries(PROPOSTE).map(([id, x]) => ({ id, ...x, p: prodotti.get(id) })).filter((r) => r.p && !d.modifiche[r.id]?.nascosto);
  const decisione = (r: (typeof righe)[number]): Decisione => (d.modifiche[r.id]?.categoria === r.a ? 'si' : no[r.id] === `${r.da}>${r.a}` ? 'no' : '');
  const decidi = (base: typeof d, r: (typeof righe)[number], v: Decisione) => {
    const m = base.modifiche[r.id] || {};
    let n = mettiM(base, r.id, { ...m, categoria: v === 'si' ? r.a : m.categoria === r.a ? undefined : m.categoria });
    n = mettiNo(n, r.id, v === 'no' ? `${r.da}>${r.a}` : null);
    return n;
  };
  const gruppi = new Map<string, typeof righe>();
  for (const r of righe) gruppi.set(`${r.da}>${r.a}`, [...(gruppi.get(`${r.da}>${r.a}`) || []), r]);
  const ordinati = [...gruppi].sort((a, b) => b[1].length - a[1].length);
  const daDecidere = righe.filter((r) => !decisione(r)).length;

  const fuori = Object.entries(FUORI).map(([id, x]) => ({ id, ...x, p: prodotti.get(id) })).filter((r) => r.p);
  const decFuori = (id: string): Decisione => (d.modifiche[id]?.nascosto ? 'si' : no[id] === 'fuori' ? 'no' : '');
  const decidiFuori = (id: string, v: Decisione) => {
    const m = d.modifiche[id] || {};
    let n = mettiM(d, id, { ...m, nascosto: v === 'si' || undefined });
    n = mettiNo(n, id, v === 'no' ? 'fuori' : null);
    doc.setDati(n);
  };

  const bottoni = (v: Decisione, cambia: (v: Decisione) => void, si = 'Sì', bloccato = false) => (
    <div className="adm-scelta" role="group" aria-label="Decisione">
      <button type="button" className="chip" aria-pressed={v === 'si'} disabled={bloccato} onClick={() => cambia(v === 'si' ? '' : 'si')}>{si}</button>
      <button type="button" className="chip" aria-pressed={v === 'no'} onClick={() => cambia(v === 'no' ? '' : 'no')}>No</button>
    </div>
  );

  return (
    <section className="pila" style={{ ['--gap' as string]: '12px' }}>
      <h2 className="titolo-3">Le categorie dei prodotti{daDecidere ? ` · ${daDecidere} da decidere` : ''}</h2>
      <p className="piccolo" style={{ fontSize: 14.5, maxWidth: '75ch' }}>
        Il tipo di ogni prodotto si legge ogni mattina da titolo, descrizione del negozio e ingredienti. Questi prodotti stanno in una categoria diversa
        dal loro tipo. «Sì» li sposta: chi arriva dal vecchio indirizzo finisce sul nuovo. «No» li lascia dove sono e la proposta non torna.
        Poi «Salva» e «Pubblica», in fondo.
      </p>

      {(!haTonici || (attivi && attivi.nome !== ATTIVI_NOME)) && (
        <div className="griglia" style={{ ['--min' as string]: '280px' }}>
          {!haTonici && (
            <div className="carta adm-scatola pila" style={{ ['--gap' as string]: '8px' }}>
              <b>Una categoria nuova: {TONICI.nome}</b>
              <span className="piccolo">{TONICI.descrizione}</span>
              <span className="piccolo">Entrano i tonici dei negozi controllati a mano (28 su 28 corretti nel campione del 18/12) e si possono spostare qui {righe.filter((r) => r.a === 'tonici').length} prodotti che oggi stanno fra sieri e detergenti. Va subito dopo i detergenti.</span>
              <div><button type="button" className="bottone" onClick={() => { const i = d.categorie.findIndex((c) => c.id === 'detergenti'); const cc = [...d.categorie]; cc.splice(i + 1, 0, TONICI); doc.setDati({ ...d, categorie: cc }); }}>Sì, aggiungila</button></div>
            </div>
          )}
          {attivi && attivi.nome !== ATTIVI_NOME && (
            <div className="carta adm-scatola pila" style={{ ['--gap' as string]: '8px' }}>
              <b>«{attivi.nome}» diventa «{ATTIVI_NOME}»</b>
              <span className="piccolo">Con i sieri al retinolo spostati fra i sieri, qui restano acidi esfolianti, peeling e trattamenti localizzati. La descrizione nuova: «{ATTIVI_DESCRIZIONE}»</span>
              <div><button type="button" className="bottone" onClick={() => doc.setDati({ ...d, categorie: d.categorie.map((c) => (c.id === 'attivi' ? { ...c, nome: ATTIVI_NOME, descrizione: ATTIVI_DESCRIZIONE } : c)) })}>Sì, rinominala</button></div>
            </div>
          )}
        </div>
      )}

      {!righe.length ? <Vuoto>Nessuno spostamento da decidere.</Vuoto> : ordinati.map(([k, rr]) => {
        const [da, a] = k.split('>');
        const aperta = aperto === k;
        const mancano = rr.filter((r) => !decisione(r)).length;
        const senzaCategoria = a === 'tonici' && !haTonici;
        return (
          <div key={k} className="carta adm-scatola pila" style={{ ['--gap' as string]: '8px' }}>
            <button type="button" className="adm-gruppo" aria-expanded={aperta} onClick={() => setAperto(aperta ? '' : k)}>
              <span><b>{nomeCat(da)} → {nomeCat(a)}</b> <span className="piccolo">· {rr.length} {rr.length === 1 ? 'prodotto' : 'prodotti'}{mancano ? `, ${mancano} da decidere` : ', decisi'}</span></span>
              <span aria-hidden="true">{aperta ? '−' : '+'}</span>
            </button>
            {aperta && (
              <div className="pila" style={{ ['--gap' as string]: '6px' }}>
                {senzaCategoria && <p className="piccolo" style={{ color: 'var(--attenzione)' }}>Prima serve la categoria Tonici, qui sopra.</p>}
                {!senzaCategoria && mancano > 1 && (
                  <div><button type="button" className="chip" onClick={() => doc.setDati(rr.filter((r) => !decisione(r)).reduce((n, r) => decidi(n, r, 'si'), d))}>Sì a tutti quelli da decidere ({mancano})</button></div>
                )}
                {rr.map((r) => {
                  const url = r.p ? indirizzo(r.p) : null;
                  return (
                    <div key={r.id} className="adm-riga-tipologia">
                      <div className="pila" style={{ ['--gap' as string]: '2px', minWidth: 0 }}>
                        <span><b>{r.p!.brand}</b> {r.p!.name}{url && <> · <a href={url} target="_blank" rel="noreferrer" className="link">vedi</a></>}</span>
                        <span className="piccolo">{r.perche}</span>
                      </div>
                      {bottoni(decisione(r), (v) => doc.setDati(decidi(d, r, v)), 'Sì, sposta', senzaCategoria)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {fuori.length > 0 && (
        <div className="carta adm-scatola pila" style={{ ['--gap' as string]: '8px' }}>
          <b>Fuori da viso, capelli e integratori · {fuori.length}</b>
          <span className="piccolo">Prodotti per il corpo, trucco, cofanetti o presidi ancora nel catalogo. «Sì» li nasconde; l'indirizzo porta alla categoria.</span>
          {fuori.map((r) => (
            <div key={r.id} className="adm-riga-tipologia">
              <div className="pila" style={{ ['--gap' as string]: '2px', minWidth: 0 }}>
                <span><b>{r.p!.brand}</b> {r.p!.name}</span>
                <span className="piccolo">{TIPI.fuori?.sottotipi[r.sottotipo] || r.sottotipo} · {r.perche}</span>
              </div>
              {bottoni(decFuori(r.id), (v) => decidiFuori(r.id, v), 'Sì, nascondi')}
            </div>
          ))}
        </div>
      )}
      <BarraSalva doc={doc} cosa="catalogo" />
    </section>
  );
}
