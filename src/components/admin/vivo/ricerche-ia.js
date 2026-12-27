// RICERCHE IA (27/12/2026): chi ci legge fra gli assistenti, che cosa legge, chi arriva da lì; e Google e Bing accanto. I numeri li fa
// src/lib/viste.ts, gli stessi di prima.
// ⚠️ TRE GESTI, MAI SOMMATI, e ognuno ha il suo colore in tutta la pagina: un robot legge (per l'indice o per l'addestramento), un
// assistente apre una pagina mentre risponde a qualcuno, una persona arriva sul sito.
import { statoDi } from '@/lib/panoramica';
import { DOMANDE_DAL, IA_DAL, MOTORI_DAL } from '@/lib/viste';
import { el, num, lunga, tratto, quanti, lista, maiusc } from './nodi.js';
import { creaMoto } from './moto.js';
import { Icona, Segno } from './icone.js';
import { Linea, Provenienze } from './grafici.js';
import { Parti, Pile } from './forme.js';
import { Lettura, Risposta, Porta, Cassettiera, Domanda, Indice } from './disegni-viste.js';
import { Nota, Cambio, Scheda, Riquadro, Dettagli, Tabella, Fila } from './pezzi.js';
import { PAGINA } from './parole.js';
import { Testa, Luoghi, Capo, Valori, ChiContiamo, senzaGiorno } from './insieme.js';

const CHE = {
  persone: 'Le visite di chi ha toccato la fonte dentro una risposta di ChatGPT, Perplexity, Gemini, Claude o di un altro assistente. Sono persone, contate da noi senza cookie.',
  risposte: 'Le pagine che un assistente ha aperto mentre rispondeva a qualcuno (ChatGPT-User, Claude-User, Perplexity-User…). È il segnale più vicino a una citazione, ma non dice se poi ci ha nominati.',
  robot: 'Programmi che leggono le pagine da soli, senza nessuno che aspetta. Per l’indice: preparano le ricerche dell’assistente. Per l’addestramento: allenano i modelli. Si riconoscono dal nome che dichiarano.',
  chi: 'Un assistente per riga. In cima chi apre le nostre pagine per rispondere a qualcuno, poi chi legge di più.',
  pagine: 'Le parti del sito aperte dagli assistenti. «Per rispondere» conta solo le pagine aperte mentre rispondevano a qualcuno, «Tutte» anche le letture dei robot.',
  mcp: 'Il server MCP è la porta di servizio per le IA: invece di leggere le pagine, l’assistente usa i nostri strumenti e riceve la risposta già pronta. Un collegamento è un’app che si presenta, una chiamata è uno strumento usato.',
  domande: 'I filtri, le parole e gli ingredienti che gli assistenti mandano al server MCP. Le descrizioni della pelle scritte dalle persone non si salvano: di quelle si conta solo il biotipo che ne esce.',
  motori: 'Le pagine lette da Googlebot e da Bingbot. Contano anche per le IA: le risposte di Google (AI Overviews, AI Mode, Gemini) partono dall’indice di Google, quelle di Copilot e DuckDuckGo da Bing.',
};
const GESTI = [['risposta', 'per una risposta'], ['indice', 'per l’indice'], ['addestramento', 'per l’addestramento']];
const STRUMENTI = { cerca_prodotti: 'Cerca prodotti', biotipo: 'Leggi un biotipo', elenca_biotipi: 'Elenca i biotipi', biotipi_da_segni: 'Biotipi da una descrizione', ingrediente: 'Spiega un ingrediente', articoli: 'Articoli della rivista', test_skinmatch: 'Il test', initialize: 'collegamento' };
const SEZIONI = { home: 'Home', 'llms.txt': 'llms.txt, la guida per le IA', markdown: 'Pagine in testo per le IA', catalogo: 'Catalogo', biotipi: 'Biotipi', rivista: 'Rivista', test: 'Test', glossario: 'Glossario', nozioni: 'Nozioni', 'chi-siamo': 'Chi siamo', integratori: 'Integratori', ingredienti: 'Ingredienti', marche: 'Marche', 'dati-ia': 'Dati per le IA (json)', '.well-known': 'Scheda del server MCP' };
const sezione = (s) => SEZIONI[s] || `/${s}`;
const CAMPI = { senza_risultati: 'cerca a vuoto', non_trovato: 'biotipo che non esiste', attivo: 'attivo cercato', ingrediente: 'spiegato dal glossario', fuori_glossario: 'non è nel glossario', termine: 'termine negli articoli', categoria: 'categoria', senza: 'senza', prezzo: 'prezzo massimo', area: 'area', biotipo: 'biotipo chiesto', stima: 'stimato da una descrizione', cliente: 'app', parola: 'parola' };
const VUOTO = { vuoto: 'Nessuna ricerca a vuoto, in questo periodo.', parole: 'Nessuna parola, in questo periodo.', attivi: 'Nessun ingrediente, in questo periodo.', filtri: 'Nessun filtro, in questo periodo.', biotipi: 'Nessun biotipo, in questo periodo.', app: 'Nessun collegamento, in questo periodo.' };
const SPIEGA = { vuoto: 'Che cosa cercavano e non c’era: prodotti o biotipi che mancano.', parole: 'Le parole scritte nella ricerca dei prodotti.', attivi: 'Gli ingredienti cercati, e quelli che il glossario ancora non spiega.', filtri: 'Categorie, aree e limiti chiesti insieme alla ricerca.', biotipi: 'I biotipi chiesti per nome e quelli stimati da una descrizione.', app: 'I programmi che si sono collegati al server.' };
const valore = (d) => (d.campo === 'prezzo' ? `${d.valore} €` : d.campo === 'senza' ? `senza ${d.valore.replace(/_/g, ' ')}` : d.valore);

/** S: la memoria della vista; vai(): ridisegna */
export function creaVista({ S, vai }) {
  const moto = creaMoto(S.moto ||= {}), cifra = (chiave, v, f = num) => (v == null ? '—' : moto.numero(el('span', {}), chiave, v, f)), k = (x) => statoDi(x);

  function Cima(X) {
    const A = X.ia, n = X.persone.v, a = A?.risposte.v;
    const persone = n ? `${n === 1 ? 'una visita arriva' : `${num(n)} visite arrivano`} da lì` : 'da lì, per ora, non arriva nessuno';
    const titolo = !A ? (n ? `Dagli assistenti IA ${n === 1 ? 'arriva una visita' : `arrivano ${num(n)} visite`}.` : 'Dagli assistenti IA, in questo periodo, non è arrivato nessuno.') : a ? `Gli assistenti ci hanno aperto ${a === 1 ? 'una volta' : `${num(a)} volte`} per rispondere a qualcuno, e ${persone}.` : `Nessun assistente ci ha aperto per rispondere a qualcuno, e ${persone}.`;
    const gesto = (figura, v, nome, classe) => el('li', { class: classe }, figura, el('b', {}, v), el('span', {}, nome));
    return Testa({ X, titolo, sotto: `${quanti(X.visite.v, 'visita', 'visite')} in tutto, ${n ? `${num(n)} dagli assistenti` : 'nessuna dagli assistenti'}.${A ? ` I robot hanno letto ${quanti(A.robot.v, 'pagina', 'pagine')}.` : ''}`,
      prima: X.persone.prima != null && `${quanti(X.persone.prima, 'visita', 'visite')} dagli assistenti${A?.risposte.prima != null ? ` e ${quanti(A.risposte.prima, 'pagina aperta', 'pagine aperte')} per rispondere` : ''}.`,
      oggi: X.oggiPersone != null && `Oggi, finora: ${A?.oggi != null ? `${A.oggi ? quanti(A.oggi, 'pagina aperta', 'pagine aperte') : 'nessuna pagina aperta'} per rispondere, ` : ''}${X.oggiPersone ? quanti(X.oggiPersone, 'visita', 'visite') : 'nessuna visita'} dagli assistenti.`,
      scena: A && el('ul', { class: 'vv-gesti', 'aria-label': 'Tre cose diverse' }, gesto(Lettura(), num(A.robot.v), 'pagine lette dai robot'), gesto(Risposta(), num(a), 'aperte per rispondere', 'risposta'), gesto(Porta({ moto, aperta: a ? n / a : n ? 1 : 0 }), num(n), 'visite di persone', 'persone')),
      didascalia: 'Tre cose diverse, mai sommate. La porta si apre di più quando, a parità di risposte, arrivano più visite.' });
  }
  function Persone(X) {
    const n = X.persone.v, f = X.entrate.fonti, c = X.entrate.coppie, p = X.entrate.pagine;
    return Scheda({ nome: 'Chi arriva dalle IA', icona: 'utente', passo: 'p5', tinta: 'pesca', valore: cifra('persone', n), unita: X.visite.v ? `su ${num(X.visite.v)} visite, il ${num(X.quota)}%` : null, stato: k(X.persone), cambio: Cambio(X.persone, k(X.persone)), che: CHE.persone,
      frase: !n ? 'Nel periodo nessuno è arrivato toccando una fonte.' : [f.length === 1 ? `Arrivano tutte da ${f[0].nome}.` : `${f[0].nome} ne porta ${num(f[0].v)} su ${num(n)}.`, p.length > 0 && ` Entrano soprattutto da qui: ${(PAGINA[p[0].k] || maiusc(p[0].k)).toLowerCase()}.`],
      forma: n > 0 && [Provenienze({ moto, chiave: 'fonti-ia', righe: f.map((x) => ({ segno: Segno(x.k), nome: x.nome, v: x.v, prima: X.pari ? x.prima : null })), nomePrima: X.pari && tratto(X.pp.da, X.pp.a) }), n > 4 && Linea({ moto, chiave: 'linea-ia', nome: 'Visite dagli assistenti', ora: X.serie.ora, prima: X.pari ? X.serie.prima : [], nomeOra: tratto(X.per.da, X.per.a), nomePrima: tratto(X.pp.da, X.pp.a), nuda: true, alto: 150 })],
      coda: [c.length > 0 && Dettagli('Da che pagina entrano', () => Tabella('Pagine d’arrivo dalle IA', [['Assistente'], ['Pagina'], ['Visite', 1]], c.map((x) => [x.fonte, PAGINA[x.pagina] || maiusc(x.pagina), num(x.v)]))), n > 0 && Dettagli('Giorno per giorno', () => Tabella('Visite dalle IA', [['Giorno'], ['Visite', 1]], X.serie.ora.map((x) => [maiusc(lunga(x.g)), num(x.v)]).reverse()))] });
  }
  function Risposte(X) {
    const A = X.ia, a = A.risposte.v, n = X.persone.v, primo = A.assistenti.find((x) => x.utente > 0), top = [...A.giorni].sort((x, y) => y.risposte - x.risposte)[0];
    return Scheda({ nome: 'Quante volte ci usano per rispondere', icona: 'messaggio', passo: 'p7', valore: cifra('risposte', a), unita: 'pagine aperte', stato: k(A.risposte), cambio: Cambio(A.risposte, k(A.risposte)), che: CHE.risposte, disegno: Domanda(),
      frase: !a ? 'Nel periodo nessun assistente ha aperto una pagina per rispondere a qualcuno.' : [`${primo.utente === a ? `Tutte da ${primo.nome}` : `${num(primo.utente)} da ${primo.nome}`}. Il giorno più pieno è stato ${lunga(top.g)}, con ${num(top.risposte)}.`, a >= 30 && ` Ogni 100 pagine aperte arrivano ${num((n / a) * 100)} visite.`],
      forma: a > 0 && Linea({ moto, chiave: 'linea-risposte', nome: 'Pagine aperte per rispondere', ora: A.giorni.map((x) => ({ g: x.g, v: x.risposte })), prima: A.risposte.pari && A.primaRisposte.length === A.giorni.length ? A.primaRisposte : [], nomeOra: tratto(A.giorni[0].g, A.giorni[A.giorni.length - 1].g), nomePrima: tratto(X.pp.da, X.pp.a), nuda: true, alto: 190 }),
      coda: Dettagli('Giorno per giorno', () => Tabella('Gli assistenti giorno per giorno', [['Giorno'], ['Per una risposta', 1], ['Letture dei robot', 1]], A.giorni.map((x) => [maiusc(lunga(x.g)), num(x.risposte), num(x.letture)]).reverse())) });
  }
  function Robot(X) {
    const A = X.ia, i = A.indice.v, d = A.addestramento.v, chi = (t) => [...A.assistenti].sort((a, b) => b[t] - a[t]).filter((x) => x[t] > 0)[0], a = chi('ricerca'), b = chi('addestramento');
    return Riquadro({ titolo: 'Quanto leggono i robot', icona: 'ingranaggio', passo: 'p5', tinta: 'velo', che: CHE.robot, disegno: Lettura(), frase: !i && !d ? 'Nel periodo nessun robot delle IA è passato.' : lista([a && `Per l’indice legge soprattutto ${a.nome}`, b && `${a ? 'per' : 'Per'} l’addestramento soprattutto ${b.nome}`].filter(Boolean)) + '.' },
      el('div', { class: 'vv-forma' }, Valori([['Per l’indice', cifra('indice', i), Cambio(A.indice, k(A.indice))], ['Per l’addestramento', cifra('addestramento', d), Cambio(A.addestramento, k(A.addestramento))]])), i + d > 0 && Pile({ moto, chiave: 'pile-robot', nome: 'Letture dei robot', giorni: A.giorni.map((x) => ({ g: x.g, letture: x.letture })), parti: [['letture', 'letture, indice e addestramento insieme']] }));
  }
  function Chi(X) {
    const A = X.ia, v = A.assistenti, chi = S.chi === 'tutte' ? 'tutte' : 'risposta', utili = v.filter((x) => x.utente > 0), tot = v.reduce((t, x) => t + x.tutte, 0);
    return Riquadro({ titolo: 'Quale assistente', icona: 'assistente', passo: 'p7', che: CHE.chi, frase: !v.length ? 'Ancora nessuno.' : utili.length ? `${utili[0].nome} è quello che ci usa di più per rispondere. In tutto ne sono passati ${num(v.length)}, e la maggior parte legge soltanto.` : `Ne sono passati ${num(v.length)}, ma solo per leggere: nessuno rispondeva a qualcuno.` },
      Fila({ nome: 'Che cosa contare', scelta: chi, scegli: (q) => { S.chi = q; vai(); }, voci: [{ k: 'risposta', nome: 'Per rispondere', icona: 'messaggio', coda: num(A.risposte.v) }, { k: 'tutte', nome: 'Tutte le aperture', icona: 'pagina', coda: num(tot) }] }),
      chi === 'risposta' ? (utili.length > 0 ? Provenienze({ moto, chiave: 'chi-risposta', righe: utili.map((x) => ({ segno: Icona('assistente'), nome: x.nome, v: x.utente })) }) : Nota('Nessuno, in questo periodo.')) : Parti({ moto, chiave: 'chi-tutte', parti: GESTI, righe: v.map((x) => ({ nome: x.nome, valori: { risposta: x.utente, indice: x.ricerca, addestramento: x.addestramento }, coda: [x.utente && `${num(x.utente)} per una risposta`, x.ricerca && `${num(x.ricerca)} per l’indice`, x.addestramento && `${num(x.addestramento)} per l’addestramento`].filter(Boolean).join(', ') })) }),
      v.length > 0 && Dettagli('Assistente per assistente', () => Tabella('Quale assistente', [['Assistente'], ['Risposte', 1], ['Indice', 1], ['Addestramento', 1], ['In tutto', 1]], v.map((x) => [x.nome, num(x.utente), num(x.ricerca), num(x.addestramento), num(x.tutte)]))));
  }
  function Pagine(X) {
    const s = X.ia.sezioni, chi = S.pagine === 'tutte' ? 'tutte' : 'citazioni', v = [...s].filter((x) => x[chi] > 0).sort((a, b) => b[chi] - a[chi]), tot = (q) => s.reduce((t, x) => t + x[q], 0);
    return Riquadro({ titolo: 'Che cosa leggono', icona: 'pagina', passo: 'p5', che: CHE.pagine, frase: !s.length ? 'Ancora nessuna pagina.' : !v.length ? 'Nel periodo nessuna pagina aperta per rispondere.' : `${chi === 'citazioni' ? 'Quando rispondono a qualcuno aprono soprattutto' : 'Fra tutte le letture, in testa c’è'}: ${sezione(v[0].sezione).toLowerCase()}, ${num(v[0][chi])} su ${num(tot(chi))}.` },
      s.length > 0 && Fila({ nome: 'Che cosa contare', scelta: chi, scegli: (q) => { S.pagine = q; vai(); }, voci: [{ k: 'citazioni', nome: 'Per rispondere', coda: num(tot('citazioni')) }, { k: 'tutte', nome: 'Tutte', coda: num(tot('tutte')) }] }),
      v.length > 0 && Luoghi({ moto, chiave: `sezioni-${chi}`, righe: v.slice(0, 6).map((x) => ({ k: x.sezione, nome: sezione(x.sezione), v: x[chi] })) }),
      s.length > 0 && Dettagli('Tutte le parti del sito', () => Tabella('Quali pagine leggono', [['Parte del sito'], ['Per rispondere', 1], ['Tutte', 1]], s.map((x) => [sezione(x.sezione), num(x.citazioni), num(x.tutte)]))));
  }
  function Strumenti(X) {
    const A = X.ia, c = A.chiamate.v, s = A.strumenti;
    return Scheda({ nome: 'Gli strumenti che usano', icona: 'ingranaggio', passo: 'p7', valore: cifra('chiamate', c), unita: c === 1 ? 'chiamata al server MCP' : 'chiamate al server MCP', stato: k(A.chiamate), cambio: Cambio(A.chiamate, k(A.chiamate)), che: CHE.mcp, disegno: Cassettiera(),
      frase: `${A.collegamenti ? `Le app si sono presentate al server ${A.collegamenti === 1 ? 'una volta' : `${num(A.collegamenti)} volte`}` : 'Nessuna app si è presentata al server'}${c ? `. Lo strumento più usato è «${STRUMENTI[s[0].strumento] || s[0].strumento}», ${num(s[0].n)} volte.` : ', e nessuno strumento è stato usato.'}`,
      forma: c > 0 && Provenienze({ moto, chiave: 'strumenti', righe: s.map((x) => ({ nome: STRUMENTI[x.strumento] || x.strumento, v: x.n })) }),
      coda: c + A.collegamenti > 0 && Dettagli('Giorno per giorno', () => [Pile({ moto, chiave: 'pile-mcp', nome: 'Chiamate al server MCP', giorni: A.giorni, parti: [['chiamate', 'chiamate agli strumenti']] }), Tabella('Il server MCP giorno per giorno', [['Giorno'], ['Chiamate', 1], ['Collegamenti', 1]], A.giorni.map((x) => [maiusc(lunga(x.g)), num(x.chiamate), num(x.collegamenti)]).reverse())]) });
  }
  function Chiedono(X) {
    const D = X.ia.domande, scelto = D.find((g) => g.k === S.domande) || D.find((g) => g.righe.length) || D[0], v = scelto.righe, coda = (x) => [CAMPI[x.campo] || x.campo, scelto.campi.length > 1 || x.strumento !== 'cerca_prodotti' ? STRUMENTI[x.strumento] || x.strumento : ''].filter(Boolean).join(', ');
    const riga = (x) => ({ nome: valore(x), v: x.n, coda: coda(x) });
    return Riquadro({ titolo: 'Che cosa chiedono', icona: 'aiuto', passo: 'p7', che: CHE.domande, disegno: Domanda(), frase: D.some((g) => g.righe.length) ? 'Sono le richieste arrivate al server MCP. Le ricerche senza risultati dicono che cosa ci manca.' : 'Nel periodo nessuna richiesta al server MCP.' },
      Fila({ nome: 'Che cosa guardare', scelta: scelto.k, scegli: (q) => { S.domande = q; vai(); }, voci: D.map((g) => ({ k: g.k, nome: g.nome, coda: num(g.righe.reduce((t, x) => t + x.n, 0)) })) }),
      Nota(v.length ? SPIEGA[scelto.k] : VUOTO[scelto.k]), v.length > 0 && Provenienze({ moto, chiave: `domande-${scelto.k}`, righe: v.slice(0, 6).map(riga) }), v.length > 6 && Dettagli(v.length === 7 ? 'Un’altra' : `Altre ${num(Math.min(12, v.length) - 6)}`, () => Provenienze({ moto, chiave: `domande-${scelto.k}-altre`, righe: v.slice(6, 12).map(riga) })),
      X.per.da < DOMANDE_DAL && Nota(`Si contano dal ${senzaGiorno(DOMANDE_DAL)}.`));
  }
  function Motori(X) {
    const M = X.ia.motori, tot = M.google + M.bing;
    return Riquadro({ titolo: 'Google e Bing, accanto', icona: 'cerca', passo: 'p5', che: CHE.motori, disegno: Indice(), frase: !tot ? 'Ancora nessuna visita di Google o di Bing, in questo periodo.' : `Sono robot anche questi, e leggono per i motori di ricerca. ${M.google >= M.bing ? 'Google legge più di Bing.' : 'Bing legge più di Google.'}` },
      tot > 0 && Valori([['Pagine lette da Google', cifra('googlebot', M.google)], ['Pagine lette da Bing', cifra('bingbot', M.bing)]]), tot > 0 && Pile({ moto, chiave: 'pile-motori', nome: 'Pagine lette dai motori', giorni: M.giorni, parti: [['google', 'Google'], ['bing', 'Bing']] }),
      tot > 0 && Dettagli('Quali pagine leggono', () => Tabella('Le parti del sito lette da Google e Bing', [['Parte del sito'], ['Google', 1], ['Bing', 1], ['In tutto', 1]], M.sezioni.map((x) => [sezione(x.sezione), num(x.google), num(x.bing), num(x.tutte)]))),
      tot > 0 && Dettagli('Giorno per giorno', () => Tabella('Google e Bing giorno per giorno', [['Giorno'], ['Google', 1], ['Bing', 1]], M.giorni.map((x) => [maiusc(lunga(x.g)), num(x.google), num(x.bing)]).reverse())), X.per.da < MOTORI_DAL && Nota(`Si contano dal ${senzaGiorno(MOTORI_DAL)}.`));
  }
  const Piede = (X) => el('section', { class: 'vv-piede', 'aria-label': 'Gli indirizzi per le IA' }, Nota(el('b', {}, 'Gli indirizzi per le IA. '), 'Il server MCP è ', el('a', { href: '/.well-known/mcp.json', target: '_blank', rel: 'noopener' }, 'skinmatch.it/mcp'), ', la guida è ', el('a', { href: '/llms.txt', target: '_blank', rel: 'noopener' }, '/llms.txt'), `. Robot e risposte si contano dal ${senzaGiorno(IA_DAL)}${X.per.da < IA_DAL ? ': prima è vuoto perché non si contava' : ''}.`));

  return (X) => {
    const A = X.ia, solo = (frase, ...altro) => Riquadro({ titolo: 'Gli assistenti', icona: 'assistente', passo: 'p7', disegno: Risposta(), frase }, altro);
    if (!A) return [Cima(X), el('div', { class: 'vv-schede' }, Persone(X), solo(X.muto || 'Sto leggendo quali assistenti sono passati…')), ChiContiamo(X, 'ia')].filter(Boolean);
    const vuota = !A.risposte.v && !A.robot.v && !A.chiamate.v;
    return [Cima(X), Capo('messaggio', 'Le persone e le risposte', 'Un assistente apre una pagina mentre risponde, e a volte chi legge arriva fin qui.'), el('div', { class: 'vv-schede' }, Persone(X), vuota ? solo('Ancora nessun assistente, in questo periodo.', Nota('Il conteggio è partito il 19 novembre, quando sono andati online la guida per le IA, le pagine in testo e il server MCP.')) : [Risposte(X), Chi(X), Pagine(X)]),
      Capo('ingranaggio', 'Le macchine', 'Robot e programmi che leggono o usano il sito da soli. Qui non c’è nessuna persona.'), el('div', { class: 'vv-schede' }, !vuota && [Robot(X), Strumenti(X), Chiedono(X)], Motori(X)), Piede(X), ChiContiamo(X, 'ia')].filter(Boolean);
  };
}
