'use client';

import { useState, type ReactNode } from 'react';
import { euro } from '@/lib/formato';
import { BIOTIPI } from '@/lib/dati';
import { fonteDalSubid } from '@/lib/subid';
import { useApi } from './base';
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
    spiega: ['Nei video non ci sono link: si arriva da skinmatch.it/link in bio o cercandoci.',
      'Riconosciamo chi arriva dal browser dentro l’app di TikTok; chi copia l’indirizzo finisce in «Diretto».'] },
  { k: 'youtube', nome: 'YouTube', famiglie: ['youtube'], colore: 'var(--f5)', social: 'youtube', vede: 'visualizzazioni degli Short',
    spiega: ['Il link sta sul canale e nella descrizione degli Short.', 'Chi arriva dall’app senza dirlo finisce in «Diretto».'] },
  { k: 'instagram', nome: 'Instagram', famiglie: ['instagram'], colore: 'var(--f3)', social: 'instagram', vede: 'visualizzazioni dei post',
    spiega: ['Il link sta nella bio (skinmatch.it/link) e nelle storie.', 'Riconosciamo chi arriva dal browser dentro l’app di Instagram.'] },
  { k: 'ia', nome: 'IA', famiglie: ['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'altra_ia'], colore: 'var(--f2)', vede: 'pagine aperte dagli assistenti per rispondere',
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
  { k: 'robot', nome: 'Programmi automatici', famiglie: ['robot'], colore: 'var(--riga)' },
];
const NOME_FAMIGLIA: Record<string, string> = { diretto: 'Diretto', app_installata: 'Schermata Home', whatsapp: 'WhatsApp', telegram: 'Telegram', condiviso: 'Copiato o condiviso dal telefono', email: 'Email', avviso: 'Nostri promemoria', linkedin: 'LinkedIn', snapchat: 'Snapchat', robot: 'Programmi automatici' };
const TUTTE = [...LINGUETTE, ...ALTRI];
const linguettaDi = (famiglia: string) => TUTTE.find((l) => l.famiglie.includes(famiglia))?.k || 'altro';

const n = (x: number | null | undefined) => (x == null ? '—' : Math.round(x).toLocaleString('it-IT'));
const circa = (x: number) => (x > 0 && x < 1 ? '<1' : n(x));
const pct = (a: number, b: number | null | undefined) => (b ? Math.round((a / b) * 1000) / 10 : null);
const pc = (x: number | null) => (x == null ? '—' : `${x.toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`);

export default function Percorso({ righe, vendite, giorni }: { righe: Riga[]; vendite: Vendita[]; giorni: number }) {
  const [aperta, setAperta] = useState<string | null>(null);
  const google = useApi<{ collegato: boolean; totali?: { impressioni: number } }>(`/api/admin/google?periodo=${giorni <= 7 ? '7g' : '30g'}`);
  const ia = useApi<{ perRobot: { tipo: string; n: number }[] }>(`/api/admin/ia?periodo=${giorni}g`);
  const wavly = useApi<Wavly>('/api/admin/wavly');
  const daISO = new Date(Date.now() - giorni * 864e5).toISOString().slice(0, 10);
  // le visualizzazioni dei post pubblicati nel periodo (non «le visualizzazioni del periodo»: la rete le dà per post, da
  // sempre). null = non lo misuriamo: rete non collegata in Wavly, Wavly che non risponde, nessun post coi numeri.
  const vedeSocial = (rete: string): number | null => {
    const w = wavly.dati;
    if (!w || !w.profili.some((p) => p.piattaforma === rete)) return null;
    const suoi = w.post.filter((p) => p.piattaforma === rete && p.visualizzazioni != null);
    if (!suoi.length) return null;
    return suoi.filter((p) => p.creato.slice(0, 10) >= daISO).reduce((t, p) => t + (p.visualizzazioni || 0), 0);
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
  const socialSotto = (v: number | null, nome: string) => v != null ? `Wavly, post pubblicati negli ultimi ${giorni} giorni` : wavly.errore ? 'Wavly non risponde' : `${nonMisurato}: nessun numero da ${nome} in Wavly`;
  const barraVede = (k: string, nome: string, v: number | null, colore: string, sotto: string) => ({ k, nome, valore: v || 0, colore, testo: v == null ? nonMisurato : undefined, sotto });
  // il diretto, scomposto: arrivi per famiglia e pagina d'ingresso del diretto rimasto
  const perFamiglia: Record<string, number> = {};
  for (const r of righe) if (r.tipo === 'arrivo') perFamiglia[r.chiave] = (perFamiglia[r.chiave] || 0) + r.n;
  const dirHome = righe.filter((r) => r.tipo === 'arrivo_pagina' && r.chiave === 'diretto:home').reduce((t, r) => t + r.n, 0);
  const dirTutto = perFamiglia.diretto || 0;
  const NUOVE = ['app_installata', 'whatsapp', 'telegram', 'condiviso', 'email', 'avviso', 'linkedin', 'snapchat', 'robot'];
  const classificati = NUOVE.reduce((t, f) => t + (perFamiglia[f] || 0), 0);

  return (
    <section className="pila" style={{ ['--gap' as string]: '12px' }}>
      <h2 className="titolo-2">Quanti ci vedono, quanti arrivano, quanti fanno il test, quanti comprano</h2>
      <p className="piccolo" style={{ margin: 0 }}>Google, i social e gli assistenti per chi ci vede; il nostro conteggio senza cookie per chi arriva, fa il test e clicca; le reti di affiliazione per chi compra. Ultimi {giorni} giorni.</p>
      <div className="prc-tre">
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="piccolo prc-etichetta">Ci vedono</span>
          <b className="prc-numero">{n(vedeTotale)}</b>
          <Barre righe={[
            barraVede('g', 'Google · impressioni', vedeGoogle, 'var(--f4)', vedeGoogle == null ? 'Search Console non risponde' : `Search Console, ${giorni <= 7 ? '7' : '30'} giorni`),
            barraVede('tt', 'TikTok · visualizzazioni', vedeTikTok, 'var(--f6)', socialSotto(vedeTikTok, 'TikTok')),
            barraVede('yt', 'YouTube · visualizzazioni', vedeYoutube, 'var(--f5)', socialSotto(vedeYoutube, 'YouTube')),
            barraVede('ig', 'Instagram · visualizzazioni', vedeInstagram, 'var(--f3)', socialSotto(vedeInstagram, 'Instagram')),
            { k: 'ia', nome: 'IA · pagine aperte per rispondere', valore: vedeIa, colore: 'var(--f2)', sotto: 'assistenti che leggono per qualcuno' },
          ]} />
          <span className="piccolo">{senzaNumero.length ? `Senza numero: ${senzaNumero.join(', ')}. Il totale somma solo quello che misuriamo.` : 'Tutte le fonti hanno un numero.'} Facebook e Threads non entrano nel conto.</span>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="piccolo prc-etichetta">Arrivano</span>
          <b className="prc-numero">{n(totArrivi)}</b>
          <Barre righe={righeCanali.filter((c) => c.arrivi > 0).sort((a, b) => b.arrivi - a.arrivi).map((c) => ({ k: c.k, nome: c.nome, valore: c.arrivi, colore: c.colore }))} vuoto="Nessuna visita contata nel periodo." />
          <span className="piccolo">Visite, non persone: senza cookie chi torna conta due volte.</span>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="piccolo prc-etichetta">Fanno il test</span>
          <b className="prc-numero">{n(testIniziati)}</b>
          <span className="piccolo"><b>{n(testFiniti)}</b> arrivano al risultato ({pc(pct(testFiniti, testIniziati))}); {pc(pct(testIniziati, totArrivi))} delle visite lo comincia.</span>
          <Barre titolo="Biotipi usciti" righe={biotipiUsciti.map(([k, v]) => ({ k, nome: nomeBiotipo(k), valore: v, colore: 'var(--f4)' }))} vuoto="Nessun test finito nel periodo." />
          <span className="piccolo">I percorsi, i tempi e le risposte stanno in «Test fatti».</span>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="piccolo prc-etichetta">Comprano</span>
          <b className="prc-numero">{n(vendite.length)}</b>
          <span className="piccolo"><b>{euro(commissioni)}</b> di commissioni. {totEsatte} con la fonte esatta (nel SubID dal 24/11); le altre {senzaN} divise come i clic stimati di ogni fonte (≈).</span>
          <Barre righe={righeCanali.filter((c) => c.vendite > 0).sort((a, b) => b.vendite - a.vendite).map((c) => ({ k: c.k, nome: c.nome, valore: c.vendite, colore: c.colore,
            testo: c.venditeStimate > 0.005 ? `≈ ${circa(c.vendite)}` : n(c.venditeEsatte),
            sotto: `${c.venditeEsatte} esatte${c.venditeStimate ? ` + ≈ ${circa(c.venditeStimate)} stimate` : ''} · ${euro(c.comm)}` }))}
            vuoto="Nessuna vendita nel periodo." />
        </div>
      </div>
      <div className="riga-chip" role="tablist" aria-label="Il percorso di una fonte">
        {LINGUETTE.map((l) => (
          <button key={l.k} type="button" role="tab" className="chip" aria-pressed={aperta === l.k} aria-selected={aperta === l.k}
            onClick={() => setAperta(aperta === l.k ? null : l.k)}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: aperta === l.k ? 'var(--fondo)' : l.colore, display: 'inline-block' }} />{l.nome}
          </button>
        ))}
      </div>
      {!scelta || !linguetta ? <p className="piccolo" style={{ margin: 0 }}>Tocca una fonte per vedere il suo percorso, da quanti ci vedono a quanti comprano.</p> : (
        <div className="pila" style={{ ['--gap' as string]: '10px' }}>
          <ol className="prc-passi">
            <Passo n={1} titolo="Ci vedono" valore={scelta.vede == null ? <span style={{ fontSize: 16, lineHeight: 1.2 }}>{nonMisurato}</span> : n(scelta.vede)}
              sotto={scelta.vede == null ? (scelta.k === 'ricerca' ? 'Search Console non risponde' : wavly.errore ? 'Wavly non risponde' : 'nessun numero per questa fonte in Wavly') : linguetta.vede} />
            <Freccia q={scelta.vede ? pct(scelta.arrivi, scelta.vede) : null} />
            <Passo n={2} titolo="Arrivano" valore={n(scelta.arrivi)} sotto="visite contate senza cookie" />
            <Freccia q={pct(scelta.test, scelta.arrivi)} />
            <Passo n={3} titolo="Fanno il test" valore={`≈ ${circa(scelta.test)}`}
              sotto={`${scelta.testMisurato ? `${pc(Math.round(scelta.tassoTest * 1000) / 10)} delle visite, contato su ${n(scelta.testCampione)} visite` : `media del sito (${pc(Math.round(tassoTestMedio * 1000) / 10)}): per ${scelta.nome} il conteggio per fonte è ancora corto`} · finiscono ≈ ${circa(scelta.fine)} (${pc(Math.round(scelta.tassoFine * 1000) / 10)})`} />
            <Freccia q={null} />
            <Passo n={4} titolo="Cliccano un negozio" valore={`≈ ${circa(scelta.clic)}`}
              sotto={scelta.misurato ? `${pc(Math.round(scelta.tasso * 1000) / 10)} delle visite, contato su ${n(scelta.campione)} visite` : `media del sito (${pc(Math.round(tassoMedio * 1000) / 10)}): per ${scelta.nome} ancora pochi clic con la fonte`} />
            <Freccia q={pct(scelta.vendite, scelta.clic)} />
            <Passo n={5} titolo="Comprano" valore={scelta.venditeStimate ? `≈ ${circa(scelta.vendite)}` : n(scelta.venditeEsatte)}
              sotto={`${scelta.venditeEsatte} esatte${scelta.venditeStimate ? ` + ≈ ${circa(scelta.venditeStimate)} stimate` : ''} · ${euro(scelta.comm)}`} />
          </ol>
          <div className="carta pila" style={{ ['--gap' as string]: '6px' }}>{linguetta.spiega.map((t) => <p key={t} className="piccolo" style={{ margin: 0, fontSize: 14 }}>{t}</p>)}</div>
        </div>
      )}
      {/* IL DIRETTO, SCOMPOSTO (6/12/2026, Federico: «il diretto app? si può in qualche modo classificare? o veramente solo gente che entra?») */}
      <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
        <h3 className="titolo-3">Il diretto, scomposto</h3>
        <p className="piccolo" style={{ margin: 0 }}>
          «Diretto» è chi arriva senza dire da dove: il {pc(pct(dirTutto, totArrivi))} delle visite di questo periodo ({n(dirTutto)} su {n(totArrivi)}).
          Dal 6/12 i link che mandiamo noi (promemoria, risultati condivisi, bio), i browser dentro le app, il sito aperto dalla schermata Home e i programmi automatici hanno la loro riga: {n(classificati)} visite classificate in questo periodo.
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
