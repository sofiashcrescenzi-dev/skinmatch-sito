'use client';

import { useMemo, useState } from 'react';
import { TEST, BIOTIPI } from '@/lib/dati';
import { PRODOTTI, euro } from '@/lib/catalogo';
import USCITI from '@/data/prodotti-usciti.json';
import { useApi, Titolo, Vuoto } from './base';
import { Colonne as Grafico, Barre } from './grafici';
import Visibilita from './Visibilita';
import AssistentiIA from './AssistentiIA';
import Percorso from './Percorso';
import { fonteDalSubid } from '@/lib/subid';

// TRAFFICO E TEST FATTI (15/10/2026). I numeri vengono dai conteggi del sito (worker/index.js,
// tabella eventi_giorno: niente dati personali) e dalle vendite che il Mac scarica ogni mattina
// dalle reti di affiliazione (scripts/admin/vendite.py).
type Riga = { giorno: string; tipo: string; chiave: string; n: number };
type Vendita = { id: string; rete: string; negozio: string; data: string; importo: number; commissione: number; stato: string; subid: string };
type ClicRete = { rete: string; negozio: string; clic: number; vendite: number; commissione: number };
type Dati = { da: string; giorni: number; righe: Riga[]; vendite: Vendita[]; clicReti?: ClicRete[] };

const somma = (r: Riga[], tipo: string) => r.filter((x) => x.tipo === tipo).reduce((s, x) => s + x.n, 0);
const perChiave = (r: Riga[], tipo: string) => {
  const o: Record<string, number> = {};
  r.filter((x) => x.tipo === tipo).forEach((x) => (o[x.chiave] = (o[x.chiave] || 0) + x.n));
  return Object.entries(o).sort((a, b) => b[1] - a[1]);
};

// le colonne per giorno, col dato al passaggio (19/11/2026: components/admin/grafici.tsx, gemello di Agoranomos)
function Colonne({ righe, tipo, giorni, da, nome = tipo, colore = 'var(--f4)' }: { righe: Riga[]; tipo: string; giorni: number; da: string; nome?: string; colore?: string }) {
  const dati = Array.from({ length: giorni }, (_, i) => {
    const g = new Date(new Date(da).getTime() + i * 864e5);
    const k = g.toISOString().slice(0, 10);
    return { k, etichetta: g.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }), lunga: g.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }),
      v: righe.filter((x) => x.tipo === tipo && x.giorno === k).reduce((s, x) => s + x.n, 0) };
  });
  return <Grafico dati={dati} serie={[{ chiave: 'v', nome, colore }]} />;
}

// le classifiche a barre (19/11/2026): il numero si legge accanto, e al passaggio anche la quota sul totale
function Tabella({ titolo, righe, nome, colonna = 'Clic', link }: { titolo: string; righe: [string, number][]; nome?: (k: string) => string; colonna?: string; link?: (k: string) => string | undefined }) {
  return <Barre titolo={titolo} righe={righe.slice(0, 15).map(([k, n]) => ({ k, nome: nome ? nome(k) : k, valore: n, sotto: colonna.toLowerCase(), link: link?.(k) }))} />;
}
// il prodotto di un clic, anche se nel frattempo è uscito dal catalogo (30/11/2026: si vedevano i codici «lk-…»):
// il nome dal catalogo di oggi o dall'archivio dei prodotti usciti; la pagina è /catalogo/<indirizzo> (le uscite rinviano)
const USCITI_ID = (USCITI as { usciti: Record<string, { brand?: string; name?: string; slug?: string }> }).usciti;
const prodottoDi = (id: string) => { const p = PRODOTTI.find((x) => x.id === id); return p ? { nome: `${p.brand} · ${p.name}`, slug: p.slug } : USCITI_ID[id] ? { nome: `${USCITI_ID[id].brand} · ${USCITI_ID[id].name} (non più in catalogo)`, slug: USCITI_ID[id].slug } : null; };

const GIORNI = [7, 30, 90];
// le famiglie delle fonti (src/components/Arrivi.tsx, worker FONTI)
const IA = new Set(['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'altra_ia']);
const MOTORI = new Set(['google', 'bing', 'altro_motore']);
const SOCIAL = new Set(['instagram', 'tiktok', 'facebook', 'youtube', 'threads', 'pinterest', 'link_in_bio', 'linkedin', 'snapchat']);
const NOMI_FONTE: Record<string, string> = { chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', claude: 'Claude', copilot: 'Copilot', altra_ia: 'Altre IA', google: 'Google', bing: 'Bing', altro_motore: 'Altri motori', instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', youtube: 'YouTube', threads: 'Threads', pinterest: 'Pinterest', link_in_bio: 'Link in bio', altro_sito: 'Altri siti (link da altre pagine web)', diretto: 'Diretto (indirizzo scritto, preferiti, app senza nome)', app_installata: 'Sito aperto dalla schermata Home', whatsapp: 'WhatsApp', telegram: 'Telegram', condiviso: 'Link copiato o condiviso dal telefono', email: 'Email', avviso: 'Nostri promemoria e avvisi', linkedin: 'LinkedIn', snapchat: 'Snapchat', robot: 'Programmi automatici' };
// il documento «cruscotto» (D1, documenti): lo scrive ogni mattina lo script di Skinmatch quando Search Console e PostHog
// sono collegati con account di Skinmatch. Finché non c'è, la Dashboard dice cosa manca.
type Cruscotto = { aggiornato?: string; search_console?: { clic: number; impressioni: number; posizione: number; indicizzate?: number; ricerche?: [string, number][]; pagine?: [string, number][] }; posthog?: { visitatori: number; pagine_viste: number; tempo_medio?: string } };
export default function Traffico({ vista }: { vista: 'traffico' | 'test' | 'ia' | 'ricerca' }) {
  const [giorni, setGiorni] = useState(30);
  const api = useApi<Dati>(`/api/admin/traffico?giorni=${giorni}`);
  const cruscotto = useApi<{ ultimo: { dati: Cruscotto } | null }>(vista === 'traffico' ? '/api/admin/documento?tipo=cruscotto' : null);
  // gli iscritti di Il mio Skinmatch, per la Dashboard (5/12/2026: «dentro più numeri possibili»)
  const wavly = useApi<{ aggiornato: string; profili: { piattaforma: string; follower: number | null }[]; post: { visualizzazioni: number | null }[] }>(vista === 'traffico' ? '/api/admin/wavly' : null);
  const conto = useApi<{ numeri: { persone: number; complete: number; attive: number; con_routine: number; con_diario: number; risultati: number }; stati: { stato: string; n: number }[]; extra?: { nuove_7: number; con_google: number; con_telegram: number; promemoria_30: number } }>(vista === 'traffico' ? '/api/admin/conto/riepilogo' : null);
  const r = api.dati?.righe || [];
  const vendite = api.dati?.vendite || [];
  const nomeProdotto = useMemo(() => (id: string) => prodottoDi(id)?.nome || `Prodotto non più in catalogo (${id})`, []);
  const scelta = (
    <div className="riga-chip">{GIORNI.map((g) => <button key={g} type="button" className="chip" aria-pressed={giorni === g} onClick={() => setGiorni(g)}>Ultimi {g} giorni</button>)}</div>
  );
  if (vista === 'test') {
    const iniziati = perChiave(r, 'test_inizio'), finiti = Object.fromEntries(perChiave(r, 'test_fine'));
    // il tempo medio misurato (la mediana, a mezzi minuti): il «circa N minuti» della scelta si corregge in admin › Domande
    const tempo = (id: string) => {
      const v = r.filter((x) => x.tipo === 'durata' && x.chiave.startsWith(id + ':')).flatMap((x) => Array(x.n).fill(+x.chiave.split(':')[1]) as number[]).sort((u, w) => u - w);
      return v.length ? `${(v[Math.floor(v.length / 2)] / 60).toLocaleString('it-IT', { maximumFractionDigits: 1 })} min (${v.length})` : '—';
    };
    return (
      <div className="pila" style={{ ['--gap' as string]: '24px' }}>
        <Titolo sotto="Quanti test partono e quanti arrivano al risultato, per percorso, quanto durano e quali biotipi escono, e gli errori che qualcuno ha visto sulle pagine. Se il tempo medio si allontana dal «circa» del sito, si corregge in Domande › Percorsi › Minuti. Le risposte non lasciano il telefono di chi fa il test: qui ci sono solo i conteggi.">Test fatti</Titolo>
        {scelta}
        {api.errore && <Vuoto>Non riesco a leggere i numeri: {api.errore}</Vuoto>}
        <div className="adm-numeri">
          <div><span className="piccolo">Test iniziati</span><b>{somma(r, 'test_inizio')}</b></div>
          <div><span className="piccolo">Arrivati al risultato</span><b>{somma(r, 'test_fine')}</b></div>
          <div><span className="piccolo">Completati</span><b>{somma(r, 'test_inizio') ? Math.round((somma(r, 'test_fine') / somma(r, 'test_inizio')) * 100) : 0}%</b></div>
        </div>
        <div className="carta pila"> <h2 className="titolo-3">Risultati per giorno</h2><Colonne nome="test finiti" righe={r} tipo="test_fine" giorni={giorni} da={api.dati?.da || new Date().toISOString().slice(0, 10)} /></div>
        <div className="adm-tabella"><table><thead><tr><th>Percorso</th><th className="num">Iniziati</th><th className="num">Finiti</th><th className="num">Completati</th><th className="num">Tempo medio</th><th className="num">Sul sito</th></tr></thead>
          <tbody>{TEST.percorsi.map((p) => { const i = iniziati.find(([k]) => k === p.id)?.[1] || 0, f = finiti[p.id] || 0; return <tr key={p.id}><td>{p.nome}</td><td className="num">{i}</td><td className="num">{f}</td><td className="num">{i ? Math.round((f / i) * 100) : 0}%</td><td className="num">{tempo(p.id)}</td><td className="num">circa {p.minuti} min</td></tr>; })}</tbody></table></div>
        <Tabella titolo="Biotipi usciti" righe={perChiave(r, 'biotipo')} nome={(k) => BIOTIPI.find((b) => b.id === k)?.titolo || k} colonna="Volte" />
        {/* gli errori delle pagine, dal 30/10/2026 (src/lib/guasti.ts): pagina · messaggio, senza dati di chi li ha visti */}
        <Tabella titolo="Guasti nelle pagine" righe={perChiave(r, 'guasto')} colonna="Volte" />
      </div>
    );
  }
  // ⚠️ LE SCHEDE A SÉ (5/12/2026, Federico: «come agoranomos le tab specifiche per IA, Social, Ricerca organica»)
  if (vista === 'ia' || vista === 'ricerca') {
    const fontiV = perChiave(r, 'arrivo');
    const arriviV = somma(r, 'arrivo');
    const tieni = (k: string) => (vista === 'ia' ? IA.has(k) : MOTORI.has(k));
    const suoi = fontiV.filter(([k]) => tieni(k));
    const tot = suoi.reduce((t, [, n]) => t + n, 0);
    const pagine = perChiave(r.filter((x) => x.tipo === 'arrivo_pagina' && tieni(x.chiave.split(':')[0])).map((x) => ({ ...x, chiave: `${NOMI_FONTE[x.chiave.split(':')[0]] || x.chiave.split(':')[0]} → ${x.chiave.split(':')[1]}` })), 'arrivo_pagina');
    const perGiorno = r.filter((x) => x.tipo === 'arrivo' && tieni(x.chiave)).map((x) => ({ ...x, tipo: 'scelte' }));
    return (
      <div className="pila" style={{ ['--gap' as string]: '24px' }}>
        <Titolo sotto={vista === 'ia'
          ? 'Chi arriva dalle risposte degli assistenti (ChatGPT, Perplexity, Gemini, Claude…), le pagine che aprono, e i robot delle IA che leggono il sito e chiamano il server MCP. Conteggi senza dati personali.'
          : 'Chi arriva dai motori di ricerca e come va Skinmatch su Google: impressioni, clic, posizioni e pagine, in diretta da Search Console.'}>{vista === 'ia' ? 'Ricerche IA' : 'Traffico e ricerche organiche'}</Titolo>
        {scelta}
        {api.errore && <Vuoto>Non riesco a leggere i numeri: {api.errore}</Vuoto>}
        <div className="adm-numeri">
          <div><span className="piccolo">{vista === 'ia' ? 'Visite dalle IA' : 'Visite dai motori'}</span><b>{tot}</b><span className="piccolo">{arriviV ? `${Math.round((tot / arriviV) * 100)}% delle visite` : '—'}</span></div>
          {suoi.slice(0, 4).map(([k, n]) => <div key={k}><span className="piccolo">{NOMI_FONTE[k] || k}</span><b>{n}</b></div>)}
        </div>
        <div className="carta pila"><h2 className="titolo-3">Per giorno</h2><Colonne nome={vista === 'ia' ? 'visite dalle IA' : 'visite dai motori'} righe={perGiorno} tipo="scelte" giorni={giorni} da={api.dati?.da || new Date().toISOString().slice(0, 10)} /></div>
        <Tabella titolo={vista === 'ia' ? 'Pagine d’arrivo dalle IA' : 'Pagine d’arrivo dai motori'} righe={pagine} colonna="Visite" />
        {vista === 'ia' ? <AssistentiIA /> : <Visibilita />}
      </div>
    );
  }
  const reti: Record<string, { n: number; importo: number; commissione: number }> = {};
  vendite.forEach((v) => { const x = (reti[v.rete] ||= { n: 0, importo: 0, commissione: 0 }); x.n++; x.importo += v.importo || 0; x.commissione += v.commissione || 0; });
  const stati: Record<string, { n: number; c: number }> = {};
  vendite.forEach((v) => { const k = /approv|confirm|accett|paid|pagat/i.test(v.stato) ? 'confermate' : /rifiut|declin|reject|annull|cancel/i.test(v.stato) ? 'rifiutate' : 'in attesa'; const x = (stati[k] ||= { n: 0, c: 0 }); x.n++; x.c += v.commissione || 0; });
  const arrivi = somma(r, 'arrivo'), clic = somma(r, 'clic');
  const fonti = perChiave(r, 'arrivo');
  const daIa = fonti.filter(([k]) => IA.has(k)).reduce((t, [, n]) => t + n, 0);
  const daMotori = fonti.filter(([k]) => MOTORI.has(k)).reduce((t, [, n]) => t + n, 0);
  const perMotore = (k: string) => fonti.find(([x]) => x === k)?.[1] || 0;
  const nomeMotori = `Motori di ricerca (Google ${perMotore('google')}, Bing ${perMotore('bing')}${perMotore('altro_motore') ? `, altri ${perMotore('altro_motore')}` : ''})`;
  const fontiVista = ([...fonti.filter(([k]) => !MOTORI.has(k)), ...(daMotori ? [['motori', daMotori]] : [])] as [string, number][]).sort((x, y) => y[1] - x[1]);
  const daSocial = fonti.filter(([k]) => SOCIAL.has(k)).reduce((t, [, n]) => t + n, 0);
  const commissioni = vendite.reduce((t, v) => t + (v.commissione || 0), 0);
  const pagineIa = perChiave(r.filter((x) => x.tipo === 'arrivo_pagina' && IA.has(x.chiave.split(':')[0])).map((x) => ({ ...x, chiave: `${NOMI_FONTE[x.chiave.split(':')[0]]} → ${x.chiave.split(':')[1]}` })), 'arrivo_pagina');
  const pc = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '—');
  const ph = cruscotto.dati?.ultimo?.dati?.posthog;
  return (
    <div className="pila" style={{ ['--gap' as string]: '24px' }}>
      <Titolo sotto="Chi arriva e da dove (anche dalle IA), cosa clicca verso i negozi e quanto rendono le vendite. I conteggi li fa il sito, senza dati personali; le vendite arrivano ogni mattina dalle reti di affiliazione; Google arriva in diretta da Search Console; PostHog si aggiunge quando è collegato.">Dashboard</Titolo>
      {scelta}
      {api.errore && <Vuoto>Non riesco a leggere i numeri: {api.errore}</Vuoto>}
      {/* ci vedono → arrivano → comprano, con le cinque linguette (24/11/2026): vedi Percorso.tsx */}
      {api.dati && <Percorso righe={r} vendite={vendite} giorni={giorni} />}
      <div className="adm-numeri">
        <div><span className="piccolo">Visite</span><b>{arrivi}</b><span className="piccolo">contate dal 13/11</span></div>
        <div><span className="piccolo">Dalle IA</span><b>{daIa}</b><span className="piccolo">{pc(daIa, arrivi)} delle visite</span></div>
        <div><span className="piccolo">Dai motori</span><b>{daMotori}</b><span className="piccolo">{pc(daMotori, arrivi)}</span></div>
        <div><span className="piccolo">Dai social</span><b>{daSocial}</b><span className="piccolo">{pc(daSocial, arrivi)}</span></div>
        <div><span className="piccolo">Test finiti</span><b>{somma(r, 'test_fine')}</b><span className="piccolo">{pc(somma(r, 'test_fine'), arrivi)} delle visite</span></div>
        <div><span className="piccolo">Clic verso i negozi</span><b>{clic}</b><span className="piccolo">{pc(clic, arrivi)} delle visite</span></div>
        <div><span className="piccolo">Vendite</span><b>{vendite.length}</b><span className="piccolo">{pc(vendite.length, clic)} dei clic</span></div>
        <div><span className="piccolo">Commissioni</span><b>{euro(commissioni)}</b><span className="piccolo">{clic ? `${euro(commissioni / clic)} per clic` : '—'}</span></div>
      </div>

      <div className="adm-due">
        <div className="carta pila"><h2 className="titolo-3">Visite per giorno</h2><Colonne nome="visite" righe={r} tipo="arrivo" giorni={giorni} da={api.dati?.da || new Date().toISOString().slice(0, 10)} /></div>
        <div className="carta pila"><h2 className="titolo-3">Clic per giorno</h2><Colonne nome="clic verso i negozi" colore="var(--cacao)" righe={r} tipo="clic" giorni={giorni} da={api.dati?.da || new Date().toISOString().slice(0, 10)} /></div>
      </div>

      <section className="pila" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">Da dove arrivano</h2>
        <div className="adm-due">
          {/* ⚠️ I MOTORI IN UNA RIGA (20/11/2026, Federico: «Google forse rappresenterei Search engine nel caso sia bing»):
              Google, Bing e gli altri motori diventano «Motori di ricerca», col dettaglio nel nome. */}
          <Tabella titolo="Fonti" righe={fontiVista} nome={(k) => k === 'motori' ? nomeMotori : `${NOMI_FONTE[k] || k}${IA.has(k) ? ' · IA' : ''}`} colonna="Visite" />
          <Tabella titolo="Pagine d’arrivo dalle IA" righe={pagineIa} colonna="Visite" />
        </div>
      </section>

      {/* Google (Search Console) e gli assistenti IA hanno ora le loro schede: Ricerca organica e IA (5/12/2026) */}
      {conto.dati?.numeri && (
        <section className="pila" style={{ ['--gap' as string]: '12px' }}>
          <h2 className="titolo-2">Il mio Skinmatch</h2>
          <div className="adm-numeri">
            <div><span className="piccolo">Iscritti</span><b>{conto.dati.numeri.persone}</b><span className="piccolo">{conto.dati.extra ? `${conto.dati.extra.nuove_7} negli ultimi 7 giorni` : ''}</span></div>
            <div><span className="piccolo">Profilo completo</span><b>{conto.dati.numeri.complete}</b></div>
            <div><span className="piccolo">Attivi in 30 giorni</span><b>{conto.dati.numeri.attive}</b></div>
            <div><span className="piccolo">Con la routine</span><b>{conto.dati.numeri.con_routine}</b></div>
            <div><span className="piccolo">Col diario</span><b>{conto.dati.numeri.con_diario}</b></div>
            <div><span className="piccolo">Recensioni pubblicate</span><b>{conto.dati.stati.find((x) => x.stato === 'pubblicata')?.n || 0}</b><span className="piccolo">{conto.dati.stati.find((x) => x.stato === 'in_attesa')?.n || 0} da rivedere</span></div>
            {conto.dati.extra && <div><span className="piccolo">Entrano con Google</span><b>{conto.dati.extra.con_google}</b><span className="piccolo">{conto.dati.extra.con_telegram} con Telegram</span></div>}
            {conto.dati.extra && <div><span className="piccolo">Promemoria in 30 giorni</span><b>{conto.dati.extra.promemoria_30}</b></div>}
            {wavly.dati && <div><span className="piccolo">Follower sui social</span><b>{wavly.dati.profili.reduce((t, p) => t + (p.follower || 0), 0)}</b><span className="piccolo">da Wavly · {wavly.dati.profili.length} reti</span></div>}
            {wavly.dati && <div><span className="piccolo">Visualizzazioni degli ultimi post</span><b>{wavly.dati.post.reduce((t, p) => t + (p.visualizzazioni || 0), 0)}</b><span className="piccolo">{wavly.dati.post.length} post</span></div>}
          </div>
        </section>
      )}

      {/* PostHog: solo quando c'è (24/11/2026, pulizia: il riquadro vuoto «il posto è già pronto» non serviva) */}
      {ph && <section className="pila" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">PostHog</h2>
        {ph ? (
          <div className="adm-numeri">
            <div><span className="piccolo">Visitatori (PostHog)</span><b>{ph.visitatori}</b></div>
            <div><span className="piccolo">Pagine viste</span><b>{ph.pagine_viste}</b></div>
            <div><span className="piccolo">Tempo medio</span><b>{ph.tempo_medio || '—'}</b></div>
          </div>
        ) : null}
      </section>}

      <section className="pila" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">Negozi e prodotti</h2>
        <div className="adm-due">
          <Tabella titolo="Negozi" righe={perChiave(r, 'clic_negozio')} />
          <Tabella titolo="Pagine da cui si clicca" righe={perChiave(r, 'clic_da')} />
        </div>
        <Tabella titolo="Prodotti più cliccati" righe={perChiave(r, 'clic')} nome={nomeProdotto} link={(id) => { const s = prodottoDi(id)?.slug; return s ? `/catalogo/${s}` : undefined; }} />
      </section>

      <section className="pila" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">Clic contati dalle reti</h2>
        {/* ⚠️ 4/12/2026: i clic che contano le reti stesse (clic_reti), accanto ai nostri («Negozi» qui sopra). Se le reti
            ne contano molti di più dei nostri, sono robot che aprono i link; se ne contano meno, link senza tracciamento. */}
        {!(api.dati?.clicReti || []).length ? <Vuoto>Nessun clic contato dalle reti nel periodo. Si leggono ogni mattina da Awin (conto SKINMATCH), TradeTracker (sito 519005) e Adtraction.</Vuoto> : (
          <>
            <div className="adm-numeri">{Object.entries((api.dati?.clicReti || []).reduce((o: Record<string, number>, x) => { o[x.rete] = (o[x.rete] || 0) + (x.clic || 0); return o; }, {})).map(([k, n]) => <div key={k}><span className="piccolo">{k}</span><b>{n}</b><span className="piccolo">clic contati dalla rete</span></div>)}</div>
            <div className="adm-tabella"><table><thead><tr><th>Rete</th><th>Negozio</th><th className="num">Clic</th><th className="num">Vendite</th><th className="num">Commissione</th></tr></thead>
              <tbody>{(api.dati?.clicReti || []).map((x) => <tr key={x.rete + x.negozio}><td>{x.rete}</td><td>{x.negozio}</td><td className="num">{x.clic}</td><td className="num">{x.vendite || 0}</td><td className="num">{euro(x.commissione || 0)}</td></tr>)}</tbody></table></div>
          </>
        )}
      </section>

      <section className="pila" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">Vendite e commissioni</h2>
        {!vendite.length ? <Vuoto>Nessuna vendita nel periodo. Le reti collegate: Adtraction (canale «SKINMATCH - Content IT») e Awin (il conto publisher SKINMATCH); le vendite arrivano ogni mattina.</Vuoto> : (
          <>
            <div className="adm-numeri">{['confermate', 'in attesa', 'rifiutate'].filter((k) => stati[k]).map((k) => <div key={k}><span className="piccolo">Commissioni {k}</span><b>{euro(stati[k].c)}</b><span className="piccolo">{stati[k].n} vendite</span></div>)}</div>
            <div className="adm-numeri">{Object.entries(reti).map(([k, x]) => <div key={k}><span className="piccolo">{k}</span><b>{euro(x.commissione)}</b><span className="piccolo">{x.n} vendite · {euro(x.importo)}</span></div>)}</div>
            <div className="adm-tabella"><table><thead><tr><th>Data</th><th>Rete</th><th>Negozio</th><th className="num">Ordine</th><th className="num">Commissione</th><th>Stato</th><th>Da dove</th></tr></thead>
              <tbody>{vendite.map((v) => <tr key={v.id}><td>{v.data}</td><td>{v.rete}</td><td>{v.negozio}</td><td className="num">{euro(v.importo || 0)}</td><td className="num">{euro(v.commissione || 0)}</td><td>{v.stato}</td><td className="piccolo">{fonteDalSubid(v.subid) ? `${NOMI_FONTE[fonteDalSubid(v.subid) as string] || fonteDalSubid(v.subid)}` : v.subid || '—'}</td></tr>)}</tbody></table></div>
          </>
        )}
      </section>
    </div>
  );
}
