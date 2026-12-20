'use client';

import { useState, type ReactNode } from 'react';
import { euro } from '@/lib/formato';
import { BIOTIPI } from '@/lib/dati';
import Icona, { type NomeIcona } from '@/components/Icona';
import { fonteDalSubid } from '@/lib/subid';
import { useApi } from './base';
import type { Periodo } from '@/lib/periodo';
import { Barre } from './grafici';

// QUANTI CI VEDONO, QUANTI ARRIVANO, QUANTI FANNO IL TEST, QUANTI COMPRANO (24/11/2026, Federico: «voglio che lo adegui anche
// per skinmatch», dopo la Panoramica di Agoranomos; 6/12/2026: «in panoramica non vedo i social su ci vedono? replica
// esattamente la struttura di agoranomos aggiungendo la parte dei test»). Quattro riquadri e cinque linguette: Google e
// ricerca, TikTok, YouTube, Instagram, IA. Toccandone una si apre il suo percorso:
// ci vedono → arrivano → fanno il test → cliccano un negozio → comprano.
// · Ci vedono (6/12): anche i social, da Wavly (/api/admin/wavly): le visualizzazioni dei post pubblicati nel periodo. Dove
//   un canale non ha il numero (rete non collegata, nessun post coi numeri) si scrive «non lo misuriamo», mai zero.
// · Fanno il test (6/12): iniziati e finiti. Dal 6/12 anche test_inizio_fonte e test_fine_fonte dicono da quale fonte; finché
//   una fonte ha meno di 30 visite con quel conteggio vale la media del sito, come per i clic.
// · Il diretto (6/12): scomposto in famiglie (src/lib/arrivo.ts). Resta «diretto» solo l'indirizzo scritto a mano, il
//   segnalibro e le app che non dicono da dove vengono.
// · Ci vedono: Search Console (impressioni) e gli assistenti che aprono le pagine per rispondere a qualcuno (/api/admin/ia,
//   tipo «utente»), più i social.
// · Arrivano: il conteggio senza cookie (eventi_giorno, tipo arrivo, per famiglia della fonte).
// · Cliccano: dal 24/11 ogni clic porta la fonte della visita (tipo clic_fonte). Il tasso arrivi → clic di una fonte si
//   misura sui giorni in cui c'è quel conteggio (almeno 30 arrivi); prima, o con pochi arrivi, vale la media del sito.
// · Comprano: esatte quando il SubID ha la fonte (lib/subid.ts, dal 24/11); le altre si dividono come i clic stimati (≈).
type Riga = { giorno: string; tipo: string; chiave: string; n: number };
type Vendita = { commissione: number; subid: string };
type PostW = { piattaforma: string; creato: string; visualizzazioni: number | null };
type Wavly = { profili: { piattaforma: string }[]; post: PostW[] };

const LINGUETTE: { k: string; nome: string; famiglie: string[]; colore: string; vede: string; spiega: string[]; social?: string }[] = [
  { k: 'ricerca', nome: 'Google e ricerca', famiglie: ['google', 'bing', 'altro_motore'], colore: 'var(--f4)', vede: 'impressioni su Google',
    spiega: ['Chi cerca su Google un problema o un prodotto («crema per pelle sensibile», «Sensibio H2O») vede le nostre pagine fra i risultati: ogni volta è un’impressione.',
      'Chi sceglie noi arriva su Skinmatch, fa il test o apre una scheda e va al negozio. Search Console conta le impressioni; gli arrivi li contiamo noi, senza cookie.'] },
  { k: 'tiktok', nome: 'TikTok', famiglie: ['tiktok'], colore: 'var(--f6)', social: 'tiktok', vede: 'visualizzazioni dei video',
    spiega: ['Nei video non ci sono link: si arriva dalla card nella bio (skinmatch.it/card/tt) o cercandoci.',
      'Chi passa dalla card arriva col segno di TikTok; riconosciamo anche il browser dentro l’app. Chi copia l’indirizzo finisce in «Diretto».'] },
  { k: 'youtube', nome: 'YouTube', famiglie: ['youtube'], colore: 'var(--f5)', social: 'youtube', vede: 'visualizzazioni degli Short',
    spiega: ['Il link sta sul canale (skinmatch.it/card/yt) e nella descrizione degli Short.', 'Chi arriva dall’app senza dirlo finisce in «Diretto».'] },
  { k: 'instagram', nome: 'Instagram', famiglie: ['instagram'], colore: 'var(--f3)', social: 'instagram', vede: 'visualizzazioni dei post',
    spiega: ['Il link sta nella bio (skinmatch.it/card/ig) e nelle storie.', 'Riconosciamo chi arriva dal browser dentro l’app di Instagram.'] },
  { k: 'ia', nome: 'IA', famiglie: ['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'altra_ia', 'mcp_testo', 'mcp_widget'], colore: 'var(--f2)', vede: 'pagine aperte dagli assistenti per rispondere',
    spiega: ['ChatGPT, Perplexity, Claude e gli altri aprono le nostre pagine (o chiamano il server MCP) mentre rispondono a qualcuno.',
      'Chi poi tocca la fonte nella risposta arriva su Skinmatch, e da lì il percorso è lo stesso degli altri.'] },
];
// dal 6/12 il diretto è scomposto: ognuna di queste righe era dentro «Diretto o app»
const ALTRI = [
  { k: 'diretto', nome: 'Diretto (indirizzo scritto, segnalibro, app senza nome)', famiglie: ['diretto'], colore: 'var(--f1)' },
  { k: 'app', nome: 'Sito aperto dalla schermata Home', famiglie: ['app_installata'], colore: 'var(--cacao)' },
  { k: 'passaparola', nome: 'Link passati fra persone (WhatsApp, Telegram, copiato, email)', famiglie: ['whatsapp', 'telegram', 'condiviso', 'email'], colore: 'var(--grigio)' },
  { k: 'avvisi', nome: 'I nostri promemoria e avvisi', famiglie: ['avviso'], colore: 'var(--f2)' },
  { k: 'altro', nome: 'Altro (Facebook, Pinterest, LinkedIn, altri siti)', famiglie: ['facebook', 'threads', 'pinterest', 'link_in_bio', 'linkedin', 'snapchat', 'altro_sito'], colore: 'var(--riga)' },
  // ⚠️ niente più riga «Programmi automatici» (20/12/2026, Federico: «sono contati i click dei robot, toglili da tutti i dati»):
  // aveva arrivi, test, clic e vendite stimati come una fonte qualsiasi. I robot e i conteggi da fuori Italia arrivano già
  // tolti dalle righe (src/lib/persone.js) e si vedono solo in Traffico › «Fuori dal conto», mai sommati.
];
const NOME_FAMIGLIA: Record<string, string> = { diretto: 'Diretto', app_installata: 'Schermata Home', whatsapp: 'WhatsApp', telegram: 'Telegram', condiviso: 'Copiato o condiviso dal telefono', email: 'Email', avviso: 'Nostri promemoria', linkedin: 'LinkedIn', snapchat: 'Snapchat' };
// la tabella per fonte: nome corto e iconcina (la spiegazione lunga sta nel title e nella riga sotto la tabella)
const CORTO: Record<string, [string, NomeIcona]> = {
  ricerca: ['Google', 'cerca'], tiktok: ['TikTok', 'fotocamera'], youtube: ['YouTube', 'occhio'], instagram: ['Instagram', 'cuore'], ia: ['IA', 'stella'],
  diretto: ['Diretto', 'avanti'], app: ['Schermata Home', 'telefono'], passaparola: ['Passaparola', 'messaggio'], avvisi: ['Promemoria', 'campanella'],
  altro: ['Altro', 'esterno'],
};
const TUTTE = [...LINGUETTE, ...ALTRI];
const linguettaDi = (famiglia: string) => TUTTE.find((l) => l.famiglie.includes(famiglia))?.k || 'altro';

const n = (x: number | null | undefined) => (x == null ? '—' : Math.round(x).toLocaleString('it-IT'));
const circa = (x: number) => (x > 0 && x < 1 ? '<1' : n(x));
const pct = (a: number, b: number | null | undefined) => (b ? Math.round((a / b) * 1000) / 10 : null);
const pc = (x: number | null) => (x == null ? '—' : `${x.toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`);

export default function Percorso({ righe, vendite, per }: { righe: Riga[]; vendite: Vendita[]; per: Periodo }) {
  const [aperta, setAperta] = useState<string | null>(null);
  const google = useApi<{ collegato: boolean; totali?: { impressioni: number } }>(`/api/admin/google?${per.q}`);
  const ia = useApi<{ perRobot: { tipo: string; n: number }[] }>(`/api/admin/ia?${per.q}`);
  const wavly = useApi<Wavly>('/api/admin/wavly');
  // ripiego: i numeri che i script del Mac scrivono in D1 (admin › Social), per le reti che Wavly non ha (TikTok)
  const proprio = useApi<{ profili: { piattaforma: string }[]; video: { piattaforma: string; creato: string; visualizzazioni: number | null }[] }>('/api/admin/social-numeri');
  // le visualizzazioni dei post pubblicati nel periodo (non «le visualizzazioni del periodo»: la rete le dà per post, da
  // sempre). null = non lo misuriamo: rete non collegata in Wavly, Wavly che non risponde, nessun post coi numeri.
  const vedeSocial = (rete: string): number | null => {
    const da = (profili: { piattaforma: string }[] | undefined, post: { piattaforma: string; creato: string; visualizzazioni: number | null }[] | undefined) => {
      if (!profili || !post || !profili.some((p) => p.piattaforma === rete)) return null;
      const suoi = post.filter((p) => p.piattaforma === rete && p.visualizzazioni != null);
      if (!suoi.length) return null;
      return suoi.filter((p) => String(p.creato).slice(0, 10) >= per.da && String(p.creato).slice(0, 10) <= per.a).reduce((t, p) => t + (p.visualizzazioni || 0), 0);
    };
    return da(wavly.dati?.profili, wavly.dati?.post) ?? da(proprio.dati?.profili, proprio.dati?.video);
  };

  // arrivi e clic per linguetta
  const arrivi: Record<string, number> = {}, clicFonte: Record<string, number> = {}, arriviDaClic: Record<string, number> = {};
  const primoClicFonte = righe.filter((r) => r.tipo === 'clic_fonte').map((r) => r.giorno).sort()[0] || null;
  for (const r of righe) {
    if (r.tipo === 'arrivo') {
      const k = linguettaDi(r.chiave);
      arrivi[k] = (arrivi[k] || 0) + r.n;
      if (primoClicFonte && r.giorno >= primoClicFonte) arriviDaClic[k] = (arriviDaClic[k] || 0) + r.n;
    } else if (r.tipo === 'clic_fonte' && r.chiave !== 'ignota') {
      const k = linguettaDi(r.chiave);
      clicFonte[k] = (clicFonte[k] || 0) + r.n;
    }
  }
  const totArrivi = Object.values(arrivi).reduce((t, x) => t + x, 0);
  const totClic = righe.filter((r) => r.tipo === 'clic').reduce((t, r) => t + r.n, 0);
  const tassoMedio = totArrivi ? totClic / totArrivi : 0;
  // i test: totali del sito, e per fonte da quando il conteggio porta la fonte (6/12/2026)
  const somma = (tipo: string) => righe.filter((r) => r.tipo === tipo).reduce((t, r) => t + r.n, 0);
  const testIniziati = somma('test_inizio'), testFiniti = somma('test_fine');
  const tassoTestMedio = totArrivi ? testIniziati / totArrivi : 0, tassoFineMedio = testIniziati ? testFiniti / testIniziati : 0;
  const primoTestFonte = righe.filter((r) => r.tipo === 'test_inizio_fonte').map((r) => r.giorno).sort()[0] || null;
  const iniziFonte: Record<string, number> = {}, finiFonte: Record<string, number> = {}, arriviDaTest: Record<string, number> = {};
  for (const r of righe) {
    if (r.tipo === 'arrivo' && primoTestFonte && r.giorno >= primoTestFonte) arriviDaTest[linguettaDi(r.chiave)] = (arriviDaTest[linguettaDi(r.chiave)] || 0) + r.n;
    else if (r.tipo === 'test_inizio_fonte' && r.chiave !== 'ignota') iniziFonte[linguettaDi(r.chiave)] = (iniziFonte[linguettaDi(r.chiave)] || 0) + r.n;
    else if (r.tipo === 'test_fine_fonte' && r.chiave !== 'ignota') finiFonte[linguettaDi(r.chiave)] = (finiFonte[linguettaDi(r.chiave)] || 0) + r.n;
  }
  const biotipiUsciti = Object.entries(righe.filter((r) => r.tipo === 'biotipo').reduce((o: Record<string, number>, r) => { o[r.chiave] = (o[r.chiave] || 0) + r.n; return o; }, {})).sort((x, y) => y[1] - x[1]).slice(0, 5);

  // le vendite: esatte se il SubID ha la fonte, le altre da dividere
  const esatte: Record<string, { n: number; c: number }> = {};
  let senzaN = 0, senzaC = 0;
  for (const v of vendite) {
    const f = fonteDalSubid(v.subid);
    if (f) { const x = (esatte[linguettaDi(f)] ||= { n: 0, c: 0 }); x.n += 1; x.c += v.commissione || 0; }
    else { senzaN += 1; senzaC += v.commissione || 0; }
  }
  const nomeBiotipo = (id: string) => BIOTIPI.find((b) => b.id === id)?.titolo || id;
  const vedeIa = (ia.dati?.perRobot || []).filter((r) => r.tipo === 'utente').reduce((t, r) => t + r.n, 0);
  const vedeGoogle = google.dati?.collegato ? google.dati.totali?.impressioni ?? null : null;
  const canali = TUTTE.map((c) => {
    const a = arrivi[c.k] || 0, misurato = (arriviDaClic[c.k] || 0) >= 30;
    const tasso = misurato ? (clicFonte[c.k] || 0) / (arriviDaClic[c.k] || 1) : tassoMedio;
    const testMisurato = (arriviDaTest[c.k] || 0) >= 30;
    const tassoTest = testMisurato ? (iniziFonte[c.k] || 0) / (arriviDaTest[c.k] || 1) : tassoTestMedio;
    const iniz = a * tassoTest;
    const tassoFine = testMisurato && (iniziFonte[c.k] || 0) >= 10 ? (finiFonte[c.k] || 0) / (iniziFonte[c.k] || 1) : tassoFineMedio;
    const socialRete = 'social' in c ? (c as { social?: string }).social : undefined;
    return { ...c, arrivi: a, tasso, misurato, campione: arriviDaClic[c.k] || 0, clic: a * tasso,
      testMisurato, tassoTest, testCampione: arriviDaTest[c.k] || 0, test: iniz, fine: iniz * tassoFine, tassoFine,
      vede: c.k === 'ricerca' ? vedeGoogle : c.k === 'ia' ? vedeIa : socialRete ? vedeSocial(socialRete) : null };
  });
  const totClicStimati = canali.reduce((t, c) => t + c.clic, 0);
  const righeCanali = canali.map((c) => {
    const quota = totClicStimati ? c.clic / totClicStimati : 0;
    const e = esatte[c.k] || { n: 0, c: 0 };
    return { ...c, venditeEsatte: e.n, venditeStimate: senzaN * quota, vendite: e.n + senzaN * quota, comm: e.c + senzaC * quota };
  });
  const totEsatte = Object.values(esatte).reduce((t, x) => t + x.n, 0);
  const commissioni = vendite.reduce((t, v) => t + (v.commissione || 0), 0);
  const scelta = righeCanali.find((c) => c.k === aperta);
  const linguetta = LINGUETTE.find((l) => l.k === aperta);

  // «ci vedono»: Google, i tre social da Wavly e le IA. Un numero mancante si scrive, non vale zero.
  const vedeTikTok = vedeSocial('tiktok'), vedeYoutube = vedeSocial('youtube'), vedeInstagram = vedeSocial('instagram');
  const nonMisurato = 'non lo misuriamo';
  const vedeTotale = [vedeGoogle, vedeTikTok, vedeYoutube, vedeInstagram, vedeIa].reduce((t: number, x) => t + (x || 0), 0);
  const senzaNumero = [['Google', vedeGoogle], ['TikTok', vedeTikTok], ['YouTube', vedeYoutube], ['Instagram', vedeInstagram]].filter(([, v]) => v == null).map(([k]) => k as string);
  const socialSotto = (v: number | null, nome: string) => v != null ? `post pubblicati ${per.nel} (Wavly o admin › Social)` : wavly.errore ? 'Wavly non risponde' : `${nonMisurato}: nessun numero da ${nome}`;
  const barraVede = (k: string, nome: string, v: number | null, colore: string, sotto: string) => ({ k, nome, valore: v || 0, colore, testo: v == null ? nonMisurato : undefined, sotto });
  // il diretto, scomposto: arrivi per famiglia e pagina d'ingresso del diretto rimasto
  const perFamiglia: Record<string, number> = {};
  for (const r of righe) if (r.tipo === 'arrivo') perFamiglia[r.chiave] = (perFamiglia[r.chiave] || 0) + r.n;
  const dirHome = righe.filter((r) => r.tipo === 'arrivo_pagina' && r.chiave === 'diretto:home').reduce((t, r) => t + r.n, 0);
  const dirTutto = perFamiglia.diretto || 0;
  const NUOVE = ['app_installata', 'whatsapp', 'telegram', 'condiviso', 'email', 'avviso', 'linkedin', 'snapchat'];
  const classificati = NUOVE.reduce((t, f) => t + (perFamiglia[f] || 0), 0);

  return (
    <section className="pila" style={{ ['--gap' as string]: '12px' }}>
      <h2 className="titolo-2">Quanti ci vedono, quanti arrivano, quanti fanno il test, quanti comprano</h2>
      <p className="piccolo" style={{ margin: 0 }}>Google, i social e gli assistenti per chi ci vede; il nostro conteggio senza cookie per chi arriva, fa il test e clicca; le reti di affiliazione per chi compra. {per.etichetta.charAt(0).toUpperCase() + per.etichetta.slice(1)}.</p>
      <div className="riga-chip" role="tablist" aria-label="Il percorso di una fonte">
        <button type="button" role="tab" className="chip" aria-pressed={aperta === null} aria-selected={aperta === null} onClick={() => setAperta(null)}>Tutte le fonti</button>
        {LINGUETTE.map((l) => (
          <button key={l.k} type="button" role="tab" className="chip" aria-pressed={aperta === l.k} aria-selected={aperta === l.k}
            onClick={() => setAperta(aperta === l.k ? null : l.k)}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: aperta === l.k ? 'var(--fondo)' : l.colore, display: 'inline-block' }} />{l.nome}
          </button>
        ))}
      </div>
      {scelta && linguetta ? (
        <ol className="prc-passi">
          <Passo n={1} titolo="Ci vedono" valore={scelta.vede == null ? <span style={{ fontSize: 16, lineHeight: 1.2 }}>{nonMisurato}</span> : n(scelta.vede)}
            sotto={scelta.vede == null ? (scelta.k === 'ricerca' ? 'Search Console non risponde' : wavly.errore ? 'Wavly non risponde' : 'nessun numero per questa fonte') : linguetta.vede} />
          <Freccia q={scelta.vede ? pct(scelta.arrivi, scelta.vede) : null} />
          <Passo n={2} titolo="Arrivano" valore={n(scelta.arrivi)} sotto="visite contate senza cookie" />
          <Freccia q={pct(scelta.test, scelta.arrivi)} />
          <Passo n={3} titolo="Fanno il test" valore={`≈ ${circa(scelta.test)}`}
            sotto={`${scelta.testMisurato ? `${pc(Math.round(scelta.tassoTest * 1000) / 10)} delle visite, su ${n(scelta.testCampione)} visite` : `media del sito (${pc(Math.round(tassoTestMedio * 1000) / 10)}): conteggio per fonte ancora corto`} · finiscono ≈ ${circa(scelta.fine)}`} />
          <Freccia q={pct(scelta.clic, scelta.arrivi)} />
          <Passo n={4} titolo="Cliccano un negozio" valore={`≈ ${circa(scelta.clic)}`}
            sotto={scelta.misurato ? `${pc(Math.round(scelta.tasso * 1000) / 10)} delle visite, su ${n(scelta.campione)} visite` : `media del sito (${pc(Math.round(tassoMedio * 1000) / 10)}): per ${scelta.nome} ancora pochi clic con la fonte`} />
          <Freccia q={pct(scelta.vendite, scelta.clic)} />
          <Passo n={5} titolo="Comprano" valore={scelta.venditeStimate ? `≈ ${circa(scelta.vendite)}` : n(scelta.venditeEsatte)}
            sotto={`${scelta.venditeEsatte} esatte${scelta.venditeStimate ? ` + ≈ ${circa(scelta.venditeStimate)} stimate` : ''} · ${euro(scelta.comm)}`} />
        </ol>
      ) : (
        <ol className="prc-passi">
          <Passo n={1} titolo="Ci vedono" valore={n(vedeTotale)} sotto={senzaNumero.length ? `senza numero: ${senzaNumero.join(', ')}` : 'Google, social e IA'} />
          <Freccia q={senzaNumero.length ? null : pct(totArrivi, vedeTotale)} />
          <Passo n={2} titolo="Arrivano" valore={n(totArrivi)} sotto="visite di persone dall'Italia, robot esclusi: senza cookie chi torna conta due volte" />
          <Freccia q={pct(testIniziati, totArrivi)} />
          <Passo n={3} titolo="Fanno il test" valore={n(testIniziati)} sotto={`${n(testFiniti)} arrivano al risultato (${pc(pct(testFiniti, testIniziati))})${biotipiUsciti[0] ? ` · più uscito: ${nomeBiotipo(biotipiUsciti[0][0])}` : ''}`} />
          <Freccia q={pct(totClic, totArrivi)} />
          <Passo n={4} titolo="Cliccano un negozio" valore={n(totClic)} sotto="clic verso i negozi, contati dal sito" />
          <Freccia q={pct(vendite.length, totClic)} />
          <Passo n={5} titolo="Comprano" valore={n(vendite.length)} sotto={`${euro(commissioni)} di commissioni · ${totEsatte} con la fonte esatta, ${senzaN} divise (≈)`} />
        </ol>
      )}
      {scelta && linguetta ? <div className="carta pila" style={{ ['--gap' as string]: '6px' }}>{linguetta.spiega.map((t) => <p key={t} className="piccolo" style={{ margin: 0, fontSize: 14 }}>{t}</p>)}</div> : (
        <>
          <div className="adm-tabella"><table>
            <thead><tr><th>Fonte</th><th className="num">Ci vedono</th><th className="num">Arrivano</th><th className="num">Test</th><th className="num">Clic</th><th className="num">Comprano</th></tr></thead>
            <tbody>{righeCanali.map((c) => {
              const [corto, ico] = CORTO[c.k] || [c.nome, 'info' as NomeIcona];
              return (
                <tr key={c.k}><td title={c.nome}><span className="tab-fonte"><Icona nome={ico} size={16} />{corto}</span></td>
                  <td className="num">{'social' in c || c.k === 'ricerca' || c.k === 'ia' ? (c.vede == null ? <span className="piccolo" title="non lo misuriamo">n.m.</span> : n(c.vede)) : '—'}</td>
                  <td className="num">{n(c.arrivi)}</td><td className="num">≈ {circa(c.test)}</td><td className="num">≈ {circa(c.clic)}</td>
                  <td className="num">{c.venditeStimate ? `≈ ${circa(c.vendite)}` : n(c.venditeEsatte)}</td></tr>
              );
            })}</tbody></table></div>
          <p className="piccolo" style={{ margin: 0 }}>n.m. = non lo misuriamo. Diretto: indirizzo scritto, segnalibro, app senza nome. Passaparola: WhatsApp, Telegram, link copiato, email. Promemoria: i nostri avvisi. Altro: Facebook, Pinterest, LinkedIn, altri siti.</p>
        </>
      )}
      {/* IL DIRETTO, SCOMPOSTO (6/12/2026, Federico: «il diretto app? si può in qualche modo classificare? o veramente solo gente che entra?») */}
      <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
        <h3 className="titolo-3">Il diretto, scomposto</h3>
        <p className="piccolo" style={{ margin: 0 }}>
          «Diretto» è chi arriva senza dire da dove: il {pc(pct(dirTutto, totArrivi))} delle visite di questo periodo ({n(dirTutto)} su {n(totArrivi)}).
          Dal 6/12 i link che mandiamo noi (promemoria, risultati condivisi, bio), i browser dentro le app e il sito aperto dalla schermata Home hanno la loro riga: {n(classificati)} visite classificate in questo periodo. I programmi automatici non sono visite: stanno fuori dal conto.
          Le visite di prima non si possono riclassificare.
        </p>
        <Barre righe={['diretto', ...NUOVE].map((f) => ({ k: f, nome: NOME_FAMIGLIA[f] || f, valore: perFamiglia[f] || 0, colore: f === 'diretto' ? 'var(--f1)' : 'var(--cacao)' })).filter((r) => r.valore > 0)} vuoto="Nessuna visita nel periodo." />
        <p className="piccolo" style={{ margin: 0 }}>
          Quello che resta in «Diretto» ({n(dirTutto)}): <b>{n(dirHome)}</b> sono entrati dalla home (indirizzo scritto, segnalibro, ricerca dal browser), <b>{n(dirTutto - dirHome)}</b> da una pagina interna (di solito un link ricevuto da un&apos;app che non dice da dove viene). Non c’è altro modo di saperlo senza cookie né identificativi: è gente che entra.
        </p>
      </div>
    </section>
  );
}

function Passo({ n: num, titolo, valore, sotto }: { n: number; titolo: string; valore: ReactNode; sotto: string }) {
  return (
    <li className="carta prc-passo">
      <span className="piccolo prc-etichetta">{num} · {titolo}</span>
      <b className="prc-numero">{valore}</b>
      <span className="piccolo">{sotto}</span>
    </li>
  );
}
function Freccia({ q }: { q: number | null }) {
  return <li aria-hidden={q == null} className="prc-freccia">{q == null ? '→' : `${pc(q)} →`}</li>;
}
