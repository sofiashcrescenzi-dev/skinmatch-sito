// LA PANORAMICA VIVA (26/12/2026, Federico: «l'admin di skinmatch dovrà seguire la stessa struttura nella parte relativa a panoramica dei
// dati»; «sugli altri admin mantieni i colori principali di quel brand»; «qualche altra immagine che dà colore»). I numeri li fa
// src/lib/panoramica.ts, gli stessi di prima: qui si sceglie la forma di ognuno, la frase che lo spiega e il disegno che lo accompagna.
// Ordine: che cosa è successo in una frase, i numeri (uno per riquadro, ognuno con la sua forma), fin dove arriva la gente, il pannello
// scuro che apre un canale, che cosa si clicca, chi si iscrive, chi ci segue, che cosa resta fuori dal conto.
// ⚠️ Un numero che manca si dice con una frase, mai zero. ⚠️ ≈ è una stima, e accanto c'è scritto da che cosa viene.
import { statoDi } from '@/lib/panoramica';
import { el, num, euro, circa, corta, lunga, tratto, quanti, lista, maiusc } from './nodi.js';
import { creaMoto } from './moto.js';
import { Icona, Segno } from './icone.js';
import { Linea, Striscia, Gocce, Gradini, Provenienze } from './grafici.js';
import { Mensola, Siero, Scontrino, Vetrina, Oggetto, Armadietto, Telefono, Setaccio, Specchio, Ingresso, Borsa, Pagine } from './disegni.js';
import { Stato, Tessera, Frase, Nota, Cambio, Scheda, Riquadro, Dettagli, Tabella, Fila, Passaggi, Pannello } from './pezzi.js';

// che cosa conta ogni numero, e da dove arriva: due righe, dietro la «i»
const CHE = {
  visti: 'Le volte che Google ha mostrato una nostra pagina, le visualizzazioni dei post usciti nel periodo e le pagine che gli assistenti IA hanno aperto per rispondere a qualcuno. Le reti danno il numero per post, dall’uscita a oggi.',
  visite: 'Le visite cominciate dall’Italia, contate dal sito senza cookie: chi torna conta due volte. Robot ed estero restano fuori.',
  test: 'I test arrivati al risultato, su quelli cominciati. Qui arriva solo quanti sono: le risposte non le vede nessuno.',
  clic: 'I tocchi sui tasti che portano a un negozio, contati dal sito senza cookie. Chi ne tocca due conta due volte.',
  vendite: 'Le commissioni comunicate dalle reti di affiliazione, per giorno della vendita. Si leggono ogni mattina.',
  strada: 'Tutto il sito insieme, coi numeri contati: visite, test cominciati, test finiti, clic verso i negozi, vendite. Al negozio si va anche senza fare il test, quindi i clic si confrontano con le visite.',
  negozi: 'I clic delle persone verso ogni negozio, contati da noi. Le reti contano ogni apertura del link, anche dei programmi che leggono le pagine: quel numero serve solo per confronto e non entra in nessun totale.',
  prodotti: 'Le schede da cui si è toccato il tasto di un negozio. Dei prodotti usciti dal catalogo resta il nome.', pagine: 'La pagina in cui stava il tasto toccato.',
  mio: 'Gli account di «Il mio Skinmatch». Qui arrivano solo i conteggi: mai nomi, mai dati sanitari.', social: 'I follower dei nostri profili e le visualizzazioni degli ultimi post, dall’uscita a oggi.',
  fuori: 'Programmi automatici e visite da fuori Italia, riconosciuti e contati a parte. Il paese sconosciuto resta fra le persone: non si sa, e non si butta.',
};
const DA_CANALE = { ricerca: 'dai motori di ricerca', tiktok: 'da TikTok', youtube: 'da YouTube', instagram: 'da Instagram', ia: 'dagli assistenti IA', diretto: 'senza dire da dove', app: 'dalla schermata Home', passaparola: 'dai link passati fra persone', avvisi: 'dai nostri promemoria', altro: 'da altri siti' };
const PAGINA = { home: 'Home', catalogo: 'Catalogo e schede', rivista: 'Rivista', test: 'Test', risultato: 'Risultato del test', biotipi: 'Biotipi', 'chi-siamo': 'Chi siamo', altro: 'Altre pagine' };
const EVENTO = { arrivo: 'Visite', test_inizio: 'Test cominciati', test_fine: 'Test finiti', clic: 'Clic verso i negozi', proposti: 'Routine proposte', ricerca: 'Ricerche nel catalogo', guasto: 'Errori nelle pagine' };
const PERCHE = { nome: 'dal nome del programma', browser: 'dal browser automatico', verificato: 'da Cloudflare', punteggio: 'dal punteggio di Cloudflare', vuoto: 'perché senza nome' };
const TENDE = ['ia', 'ricerca', 'tiktok', 'instagram', 'youtube', 'passaparola'], tenda = (s) => TENDE[[...s].reduce((t, x) => t + x.charCodeAt(0), 0) % TENDE.length],
  // più oggetti vicini: ognuno la sua tinta; chi la trova già presa passa alla seguente
  tende = (nomi) => { const prese = []; return nomi.map((s) => { let j = TENDE.indexOf(tenda(s)); for (let q = 0; q < TENDE.length && prese.includes(TENDE[j]); q++) j = (j + 1) % TENDE.length; prese.push(TENDE[j]); return TENDE[j]; }); };
const quota = (q) => (q >= 0.95 ? 'Quasi tutte le visite arrivano' : q > 0.53 ? 'Più della metà delle visite arriva' : q >= 0.47 ? 'Metà delle visite arriva' : q >= 0.38 ? 'Quasi metà delle visite arriva' : q >= 0.3 ? 'Circa una visita su tre arriva' : q >= 0.22 ? 'Circa una visita su quattro arriva' : null);
const pct = (a, b) => (b ? (a / b) * 100 : null), suCento = (q) => (q == null ? '' : q > 0 && q < 1 ? 'meno di 1 su 100' : `${num(q)} su 100`),
  parte = (q) => (q > 0 && q < 1 ? 'meno di 1 visita su 100' : Math.round(q) === 1 ? '1 visita su 100' : `${num(q)} visite su 100`), ogniCento = (q) => (q == null ? '' : q > 0 && q < 1 ? 'meno di 1 ogni 100 visite' : `${num(q)} ogni 100 visite`);

/** S: la memoria della vista (da dov'era ogni forma, quale canale è aperto); vai(): ridisegna */
export function creaVista({ S, vai }) {
  const moto = creaMoto(S.moto ||= {}), cifra = (chiave, v, f = num) => (v == null ? '—' : moto.numero(el('span', {}), chiave, v, f)), k = (x) => statoDi(x);

  function Testa(X) {
    const v = X.visite.v, forti = [...X.canali].filter((c) => c.visite > 0).sort((a, b) => b.visite - a.visite), primo = forti[0], q = primo && quota(primo.visite / v), s = k(X.visite);
    const titolo = !v ? 'In questo periodo non è entrato nessuno.' : `${q ? `${q} ${DA_CANALE[primo.k]}` : `Il canale più forte è ${primo.nome}, con ${quanti(primo.visite, 'visita', 'visite')}`}${s === 'su' ? ', e il sito cresce' : s === 'giu' ? ', ma entra meno gente' : ''}.`;
    const o = X.oggi, oggi = o && `Oggi, finora: ${lista([quanti(o.visite, 'visita', 'visite'), o.test ? quanti(o.test, 'test finito', 'test finiti') : 'nessun test finito', o.clic ? `${num(o.clic)} clic verso i negozi` : 'nessun clic verso i negozi'])}.`;
    return el('section', { class: 'vv-testa' }, el('div', { class: 'vv-parole' }, el('p', { class: 'vv-titolo' }, titolo),
      el('p', { class: 'vv-sotto' }, `${maiusc(X.per.nel)}: ${lista([quanti(v, 'visita', 'visite'), quanti(X.finiti.v, 'test finito', 'test finiti'), `${num(X.clic.v)} clic verso i negozi`, `${euro(X.vendite.commissioni)} di commissioni`])}.`),
      oggi && el('p', { class: 'vv-riga' }, Icona('orologio', { width: 18, height: 18 }), el('span', {}, oggi)),
      !X.pari && X.dal && el('p', { class: 'vv-riga' }, Icona('scala', { width: 18, height: 18 }), el('span', {}, X.pp.da < X.dal ? `Il conto delle sole persone vale dal ${lunga(X.dal).replace(/^\S+ /, '')}. Prima dentro c’erano anche robot non riconosciuti ed estero, quindi visite, test e clic non si possono ancora confrontare col periodo prima.` : 'Il periodo prima non è arrivato: per ora niente confronti.'))),
    forti.length > 0 && el('div', { class: 'vv-scena' }, Mensola({ moto, canali: forti.map((c) => ({ k: c.k, v: c.visite })), dice: `Visite per canale: ${forti.slice(0, 5).map((c) => `${c.nome} ${num(c.visite)}`).join(', ')}` }), el('p', {}, 'Ogni flacone è un canale: più è alto, più visite ha portato.')));
  }

  function Visti(X) {
    const note = X.chiVede.filter((c) => c.v > 0).sort((a, b) => b.v - a.v), muti = X.chiVede.filter((c) => c.v == null), primo = note[0], q = primo && primo.v / X.visti.v;
    const parti = primo ? `${q > 0.995 ? 'Tutte vengono' : q >= 0.85 ? 'Quasi tutte vengono' : q > 0.53 ? 'Più della metà viene' : 'La parte più grande viene'} ${DA_CANALE[primo.k]}: ${num(primo.v)} ${primo.vede}.` : 'Nel periodo nessuno ci ha visto dove possiamo contarlo.';
    return Scheda({ nome: 'Quanti ci vedono', icona: 'occhio', passo: 'p5', valore: cifra('visti', X.visti.v), stato: k(X.visti), cambio: X.visti.pari && Cambio(X.visti, k(X.visti)), che: CHE.visti, disegno: Specchio(),
      frase: [parti, !X.leggo && muti.length > 0 && ` ${muti.length === 1 ? `Manca ${muti[0].nome}` : `Mancano ${lista(muti.map((c) => c.nome))}`}, quindi il totale vero è più alto.`],
      forma: Striscia({ moto, chiave: 'striscia', parti: X.chiVede.map((c) => ({ ...c, coda: c.v == null ? (c.k === 'ricerca' ? X.muti.google || 'Search Console non risponde' : X.muti.wavly || 'nessun numero da questa rete') : c.vede })), dice: note.map((c) => `${c.nome} ${num(c.v)}`).join(', ') }) });
  }

  const linea = (X, ora, prima, chiave, nome, altro) => Linea({ moto, chiave, nome, ora, prima: X.pari ? prima : [], nomeOra: tratto(X.per.da, X.per.a), nomePrima: tratto(X.pp.da, X.pp.a), ...altro });
  function Visite(X) {
    const v = X.visite.v, n = X.per.giorni, m = v / n, top = [...X.serie.visite].sort((a, b) => b.v - a.v)[0];
    return Scheda({ nome: 'Visite', icona: 'porta', passo: 'p7', valore: cifra('visite', v), stato: k(X.visite), cambio: Cambio(X.visite, k(X.visite)), che: CHE.visite, disegno: Ingresso(),
      frase: v > 0 && `Circa ${m < 10 ? m.toLocaleString('it-IT', { maximumFractionDigits: 1 }) : num(m)} al giorno. Il giorno più pieno è stato ${lunga(top.g)}, con ${quanti(top.v, 'visita', 'visite')}.`,
      forma: linea(X, X.serie.visite, X.serie.prima, 'visite', 'Visite', { nuda: true, alto: 230 }), coda: Dettagli('Giorno per giorno', () => Tabella('Visite e clic, giorno per giorno', [['Giorno'], ['Visite', 1], ['Clic', 1]], X.serie.visite.map((x, j) => [maiusc(lunga(x.g)), num(x.v), num(X.serie.clic[j].v)]).reverse())) });
  }

  function Test(X) {
    const i = X.iniziati.v, f = X.finiti.v, q = pct(f, i), dieci = Math.round(q / 10), t = pct(i, X.visite.v);
    return Scheda({ nome: 'Test finiti', icona: 'prova', passo: 'p5', tinta: 'pesca', valore: cifra('test', f), unita: `su ${num(i)} cominciati`, stato: k(X.finiti), cambio: Cambio(X.finiti, k(X.finiti)), che: CHE.test,
      frase: !i ? 'Nel periodo nessuno ha cominciato un test.' : [i >= 10 ? `Su 10 persone che lo cominciano, ${dieci} arrivano al risultato.` : `${num(f)} su ${num(i)} sono arrivati al risultato: troppo pochi per una media.`, X.visite.v >= 30 && ` Fra chi entra, lo cominciano in ${suCento(t)}.`],
      fianco: Siero({ moto, pieno: i ? f / i : 0, testo: i ? `${num(Math.min(100, q))}%` : '0%', dice: `Flacone pieno al ${num(q || 0)}%: ${num(f)} test finiti su ${num(i)} cominciati` }) });
  }

  function Clic(X) {
    const v = X.visite.v, c = X.clic.v, tanti = v >= 100, q = tanti ? Math.min(100, Math.round((c / v) * 100)) : Math.min(v, Math.max(0, c)), su = tanti ? 100 : v;
    return Scheda({ nome: 'Clic verso i negozi', icona: 'borsa', passo: 'p7', valore: cifra('clic', c), stato: k(X.clic), cambio: Cambio(X.clic, k(X.clic)), che: CHE.clic, disegno: Borsa(),
      frase: !v ? null : tanti ? `Su 100 visite, ${q === 0 ? (c > 0 ? 'meno di una apre' : 'nessuna apre') : q === 1 ? 'una apre' : `${num(q)} aprono`} un negozio.` : `${quanti(v, 'visita', 'visite')} e ${num(c)} clic: troppo pochi per dire quanti su cento.`,
      forma: su > 0 && [Gocce({ moto, chiave: 'gocce', quante: q, su, dice: `${num(q)} su ${num(su)}` }), el('p', { class: 'vv-chiave' }, el('span', {}, el('i', { class: 'goccia' }), tanti ? 'ogni goccia è una visita su cento, piena se ha aperto un negozio' : 'ogni goccia è una visita, piena per ogni clic'))] });
  }

  function Vendite(X) {
    const V = X.vendite, fonti = [...new Set(V.elenco.map((v) => v.fonte).filter(Boolean))], s = V.primaN == null ? 'nuovo' : !V.n && !V.primaN ? 'fermo' : Math.max(V.n, V.primaN) < 30 ? 'pochi' : V.commissioni > V.primaCommissioni * 1.1 ? 'su' : V.commissioni < V.primaCommissioni * 0.9 ? 'giu' : 'pari';
    const frase = !V.n ? 'Nessuna vendita nel periodo. Le reti si leggono ogni mattina.' : [`${maiusc(quanti(V.n, 'vendita', 'vendite'))}, ${V.negozi.length === 1 ? `${V.n > 1 ? 'tutte ' : ''}da ${V.negozi[0][0]}` : `da ${num(V.negozi.length)} negozi`}.`, V.esatte > 0 && ` ${V.esatte === V.n ? 'Di ogni vendita' : `Di ${num(V.esatte)}`} si sa da dove arrivava chi ha comprato: ${lista(fonti)}.`];
    return Scheda({ nome: 'Commissioni', icona: 'scontrino', passo: 'p5', valore: cifra('commissioni', V.commissioni, euro), stato: s, cambio: V.primaCommissioni != null && el('p', { class: 'vv-cambio' }, el('span', {}, `prima ${euro(V.primaCommissioni)}`)), che: CHE.vendite, frase,
      forma: el('div', { class: 'vv-centro' }, Scontrino({ righe: V.negozi.slice(0, 5).map(([n, x]) => [`${n.length > 16 ? `${n.slice(0, 15)}…` : n}${x.n > 1 ? `, ${num(x.n)}` : ''}`, euro(x.commissione)]), totale: euro(V.commissioni) })),
      coda: V.n > 0 && Dettagli('Vendita per vendita', () => [Nota(`${V.stati.map(([n, x]) => `${maiusc(n)}: ${quanti(x.n, 'vendita', 'vendite')}, ${euro(x.commissione)}`).join('. ')}. ${V.reti.map(([n, x]) => `${n}: ${euro(x.commissione)} su ${euro(x.importo)} di ordini`).join('. ')}.`),
        Tabella('Le vendite del periodo', [['Data'], ['Negozio'], ['Rete'], ['Ordine', 1], ['Commissione', 1], ['Stato'], ['Da dove']], V.elenco.map((v) => [corta(v.data.slice(0, 10)), v.negozio, v.rete, euro(v.importo), euro(v.commissione), v.stato, v.fonte || 'non si sa']))]) });
  }

  function Strada(X) {
    const v = X.visite.v, i = X.iniziati.v, f = X.finiti.v, c = X.clic.v, n = X.vendite.n, quote = [pct(i, v), pct(f, i), pct(c, v), pct(n, c)];
    const stretti = [[0, v], [1, i], [2, v]].filter(([, b]) => b >= 30).sort((a, b) => quote[a[0]] - quote[b[0]]), g = stretti[0]?.[0];
    const DOVE = [`Il passaggio più stretto è il primo: su 100 visite, ${num(quote[0])} cominciano un test.`, `Il passaggio più stretto è dentro il test: su 100 che lo cominciano, ${num(quote[1])} arrivano in fondo.`, `Il passaggio più stretto è verso i negozi: su 100 visite, ${quote[2] < 1 ? 'meno di una ne apre' : Math.round(quote[2]) === 1 ? 'una ne apre' : `${num(quote[2])} ne aprono`} uno.`];
    return Riquadro({ titolo: 'Dalla visita alla vendita', icona: 'traguardo', passo: 'p7', che: CHE.strada, frase: g == null ? 'Le visite sono ancora poche per dire dove si perde la gente.' : DOVE[g] },
      Gradini({ moto, chiave: 'gradini', Icona, guarda: g, dice: 'Quanti restano a ogni passaggio', passi: [['Visite', 'porta', v], ['Test cominciati', 'prova', i], ['Test finiti', 'traguardo', f], ['Clic verso i negozi', 'borsa', c], ['Vendite', 'scontrino', n]].map(([nome, icona, x]) => ({ nome, icona, v: x, testo: num(x) })),
        legami: [quote[0] == null ? '' : `${suCento(quote[0])} lo cominciano`, quote[1] == null ? '' : `${suCento(quote[1])} lo finiscono`, ogniCento(quote[2]), c ? (n ? `${quanti(n, 'vendita', 'vendite')} da ${num(c)} clic` : 'nessuna, finora') : ''] }));
  }

  // ── IL PANNELLO dei canali: il numero scelto in alto comanda l'elenco e l'ordine ──
  const MISURE = [['visite', 'Visite', 'porta'], ['vedono', 'Ci vedono', 'occhio'], ['fine', 'Test finiti', 'traguardo'], ['clic', 'Clic', 'borsa'], ['vendite', 'Vendite', 'scontrino']];
  const stima = (c, m) => (m === 'visite' ? num(c.visite) : m === 'vedono' ? (c.vedono == null ? 'non letto' : num(c.vedono)) : m === 'vendite' ? (c.stimate ? `≈ ${circa(c.vendite)}` : num(c.esatte)) : `≈ ${circa(c[m])}`);
  function Canali(X) {
    const m = MISURE.some(([q]) => q === S.misura) ? S.misura : 'visite', totali = { visite: X.visite.v, vedono: X.visti.v, fine: X.finiti.v, clic: X.clic.v, vendite: X.vendite.n };
    const righe = X.canali.filter((c) => m !== 'vedono' || c.vede).map((c) => ({ c, v: m === 'vendite' ? c.vendite : c[m] })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1) || b.c.visite - a.c.visite);
    const sotto = (c) => (m === 'vedono' ? c.vede : m === 'visite' ? (c.visite ? parte(pct(c.visite, X.visite.v)) : 'nessuna visita') : c.visite ? `da ${quanti(c.visite, 'visita', 'visite')}` : 'nessuna visita');
    return el('section', { class: 'vv-canali', 'aria-label': 'I canali' }, Fila({ nome: 'Quale numero guardare', scelta: m, scegli: (q) => { S.misura = q; vai(); }, voci: MISURE.map(([q, nome, icona]) => ({ k: q, nome, icona, coda: totali[q] == null ? '—' : num(totali[q]) })) }),
      Pannello({ titolo: 'I canali', nota: `${MISURE.find(([q]) => q === m)[1]}, ${tratto(X.per.da, X.per.a)}.${['fine', 'clic'].includes(m) ? ' ≈ è una stima, spiegata dentro ogni canale.' : ''}`, memo: S, dettaglio: (q) => Canale(X, X.canali.find((c) => c.k === q)),
        righe: righe.map(({ c }) => { const x = m === 'visite' ? { v: c.visite, prima: c.primaVisite, pari: c.pari } : m === 'vedono' ? c.vedonoPrima : null; return { k: c.k, segno: Tessera(Segno(c.k), 'canale', `--c:var(--c-${c.k})`), nome: c.nome, sotto: sotto(c), stato: x?.pari && x.v ? k(x) : null, testo: stima(c, m), prima: x?.prima != null && `prima ${num(x.prima)}` }; }) }));
  }
  function Canale(X, c) {
    const x = { v: c.visite, prima: c.primaVisite, pari: c.pari }, media = !c.testMisurato || !c.misurato, home = c.pagine.find(([p]) => p === 'home')?.[1] || 0;
    const capo = el('header', { class: 'vv-chi' }, Tessera(Segno(c.k, { width: 26, height: 26 }), 'canale grande', `--c:var(--c-${c.k})`), el('div', {}, el('h2', {}, c.nome), el('p', {}, c.visite ? parte(pct(c.visite, X.visite.v)) : 'nessuna visita nel periodo')), c.pari && Stato(k(x)));
    const valori = el('div', { class: 'vv-valori' }, el('div', {}, el('p', { class: 'nome' }, 'Visite'), el('p', { class: 'vv-cifra' }, num(c.visite)), Cambio(x, k(x))), c.vede && el('div', {}, el('p', { class: 'nome' }, 'Ci vedono'), el('p', { class: c.vedono == null ? 'vv-manca' : 'vv-cifra' }, c.vedono == null ? 'non letto' : num(c.vedono)), el('p', { class: 'vv-cambio' }, c.vedono == null ? (c.k === 'ricerca' ? X.muti.google : X.muti.wavly) || 'nessun numero da questa rete' : c.vede)));
    const dentro = c.famiglieV.length > 1 && el('div', {}, el('h3', {}, 'Chi c’è dentro'), Provenienze({ moto, chiave: `fam-${c.k}`, righe: c.famiglieV.slice(0, 6).map((f) => ({ segno: Segno(f.k), nome: f.nome, v: f.v, prima: X.pari ? f.prima : null })), nomePrima: X.pari && tratto(X.pp.da, X.pp.a) }));
    const pagine = c.pagine.length > 0 && el('div', {}, el('h3', {}, 'Da che pagina entrano'), Provenienze({ moto, chiave: `pag-${c.k}`, righe: c.pagine.slice(0, 5).map(([p, v]) => ({ nome: PAGINA[p] || maiusc(p), v })) }));
    const via = c.visite > 0 && Passaggi({ titolo: 'Fin dove arriva chi entra da qui', passi: [['Visite', 'porta', c.visite, num(c.visite)], ['Test cominciati', 'prova', c.test, `≈ ${circa(c.test)}`], ['Test finiti', 'traguardo', c.fine, `≈ ${circa(c.fine)}`], ['Clic', 'borsa', c.clic, `≈ ${circa(c.clic)}`], ['Vendite', 'scontrino', c.vendite, stima(c, 'vendite')]].map(([nome, icona, v, testo]) => ({ nome, icona, testo, vuoto: !v })),
      legami: [suCento(pct(c.test, c.visite)), suCento(pct(c.fine, c.test)), ogniCento(pct(c.clic, c.visite)), ''],
      nota: `≈ è una stima. ${c.testMisurato ? `Per i test vale quello che ha fatto chi arriva da qui: dal ${corta(c.daTest)} ne abbiamo contati ${num(c.contati.test)} cominciati e ${num(c.contati.fine)} finiti.` : ''}${c.misurato ? ` Per i clic pure: ${num(c.contati.clic)} dal ${corta(c.daClic)}.` : ''}${media ? ` ${!c.testMisurato && !c.misurato ? 'Da questo canale si contano ancora meno di 30 visite, quindi test e clic seguono la media del sito.' : 'L’altro numero segue la media del sito, perché le visite contate sono ancora meno di 30.'}` : ''}` });
    return [capo, valori, Nota(c.spiega, c.k === 'diretto' && c.visite > 0 && ` In questo periodo ${num(home)} sono entrati dalla home e ${num(c.visite - home)} da una pagina interna, di solito un link ricevuto da un’app.`), c.visite > 4 && linea(X, c.serie, c.seriePrima, `canale-${c.k}`, `Visite da ${c.nome}`, { nuda: true, alto: 170 }), (dentro || pagine) && el('div', { class: 'vv-due' }, dentro, pagine), via];
  }

  function Negozi(X) {
    const n = X.negozi, tot = n.reduce((t, x) => t + x.v, 0), reti = X.perRete.reduce((t, x) => t + x.n, 0);
    // la vetrina più cliccata è più grande, e la griglia resta piena: una e due, o una e quattro
    const grande = n.length > 2 && n[0].v > n[1].v, mostra = grande ? (n.length > 4 ? 5 : 3) : Math.min(n.length, 4), tinte = tende(n.slice(0, mostra).map((x) => x.nome));
    return Riquadro({ titolo: 'I negozi che aprono', icona: 'negozio', passo: 'p7', che: CHE.negozi, frase: !n.length ? 'Nel periodo nessuno ha aperto un negozio.' : [n.length === 1 ? `Tutti i clic vanno a ${n[0].nome}.` : `${n[0].nome} ne raccoglie ${num(n[0].v)} su ${num(tot)}.`, reti > 0 && ` Le reti di affiliazione ne contano ${num(reti)}, ma dentro ci sono i robot: qui vedi solo le persone.`] },
      n.length > 0 && el('ul', { class: `vv-vetrine${grande && mostra === 3 ? ' tre' : ''}` }, n.slice(0, mostra).map((x, j) => el('li', { class: !j && grande ? 'prima' : null }, Vetrina(x.v, tinte[j]), el('b', {}, x.nome), el('span', {}, `${num(x.v)} clic`)))), n.length > mostra && Nota(`Poi: ${lista(n.slice(mostra).map((x) => `${x.nome} ${num(x.v)}`))}.`),
      X.clicReti.length > 0 && Dettagli('Quanti ne contano le reti, robot compresi', () => [Nota(X.perRete.map((x) => `${x.rete}: ${num(x.persone)} di persone, ${num(x.n)} per la rete`).join('. '), '.'), Tabella('Clic contati dalle reti', [['Negozio'], ['Rete'], ['Persone', 1], ['Per la rete', 1], ['Vendite', 1], ['Commissione', 1]], X.clicReti.map((x) => [x.negozio, x.rete, num(x.persone), num(x.clic), num(x.vendite || 0), euro(x.commissione || 0)]))]));
  }
  function Prodotti(X) {
    const q = X.prodotti, tinte = tende(q.slice(0, 5).map((x) => x.nome)); return Riquadro({ titolo: 'I prodotti più cliccati', icona: 'siero', passo: 'p5', che: CHE.prodotti, frase: q.length > 0 && (q.length === 1 || q[0].v > q[1].v ? `In testa ce n’è uno solo, con ${num(q[0].v)} clic.` : `I primi sono a pari merito, con ${num(q[0].v)} clic a testa.`) },
      !q.length ? Nota('Nel periodo nessun prodotto è stato cliccato.') : el('ol', { class: 'vv-prodotti' }, q.slice(0, 5).map((x, j) => el('li', {}, el('span', { class: 'posto' }, Oggetto(x.tipo, tinte[j])), x.slug ? el('a', { href: `/catalogo/${x.slug}`, target: '_blank', rel: 'noopener' }, x.nome) : el('span', {}, x.nome), el('b', {}, num(x.v), el('small', {}, ' clic'))))),
      q.length > 5 && Dettagli(`Gli altri ${num(Math.min(15, q.length) - 5)}`, () => Provenienze({ moto, chiave: 'altri-prodotti', righe: q.slice(5, 15).map((x) => ({ nome: x.nome, v: x.v })) })));
  }
  const PaginaClic = (X) => { const g = X.gruppiPagine, tot = g.reduce((t, x) => t + x.v, 0); return Riquadro({ titolo: 'Da quali pagine si clicca', icona: 'pagina', passo: 'p5', che: CHE.pagine, disegno: g.length > 0 && Pagine(), frase: g.length ? `${g[0].nome} al primo posto: ${num(g[0].v)} clic su ${num(tot)}.` : 'Nel periodo nessun clic da raccontare.' },
    g.length > 0 && Provenienze({ moto, chiave: 'pagine', righe: g.map((x) => ({ nome: x.nome, v: x.v })) }), X.pagine.length > 0 && Dettagli('Pagina per pagina', () => Tabella('Pagine da cui si clicca', [['Pagina'], ['Clic', 1]], X.pagine.slice(0, 15).map((x) => [x.k.replace(/-/g, ' '), num(x.v)])))); };

  function Mio(X) {
    const c = X.conto, base = { titolo: 'Il mio Skinmatch', icona: 'utente', passo: 'p7', che: CHE.mio }; if (!c) return Riquadro({ ...base, disegno: Armadietto(), frase: X.muti.conto || 'Sto leggendo quanti sono gli iscritti…' });
    const n = c.numeri, e = c.extra, su = (v) => (n.persone ? `${num(v)} su ${num(n.persone)}` : num(v)), rec = (s) => c.stati.find((x) => x.stato === s)?.n || 0;
    return Scheda({ nome: base.titolo, icona: base.icona, passo: 'p7', che: CHE.mio, valore: cifra('iscritti', n.persone), unita: n.persone === 1 ? 'iscritto' : 'iscritti', fianco: Armadietto(), frase: [e && `${e.nuove_7 ? `${num(e.nuove_7)} negli ultimi 7 giorni.` : 'Nessuno di nuovo negli ultimi 7 giorni.'}`, n.persone > 0 && ` ${num(n.attive)} sono passati negli ultimi 30.`],
      forma: Provenienze({ moto, chiave: 'mio', righe: [['Profilo completo', n.complete, 'spunta'], ['Attivi in 30 giorni', n.attive, 'orologio'], ['Con la routine', n.con_routine, 'siero'], ['Col diario', n.con_diario, 'calendario']].map(([nome, v, i]) => ({ nome, v, testo: su(v), segno: Icona(i) })) }),
      coda: el('ul', { class: 'vv-fatti' }, [[`${num(rec('pubblicata'))}`, 'recensioni pubblicate'], [num(rec('in_attesa')), 'da rivedere'], e && [num(e.con_google), 'entrano con Google'], e && [num(e.con_telegram), 'con Telegram'], e && [num(e.promemoria_30), 'promemoria in 30 giorni']].filter(Boolean).map(([v, t]) => el('li', {}, el('b', {}, v), ` ${t}`))) });
  }
  function Social(X) {
    const s = X.social, base = { icona: 'telefono', passo: 'p5', che: CHE.social }; if (!s) return Riquadro({ ...base, titolo: 'Chi ci segue', frase: X.muti.wavly || 'Sto leggendo i social…' });
    const post = [...s.ultimi].filter((p) => p.v != null).reverse(), top = [...post].sort((a, b) => b.v - a.v)[0], NOME = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', threads: 'Threads' };
    return Scheda({ ...base, nome: 'Chi ci segue', valore: cifra('follower', s.follower), unita: 'follower', fianco: Telefono({ moto, post, dice: `Visualizzazioni degli ultimi ${post.length} post` }), frase: top && [`Gli ultimi ${num(s.post)} post hanno fatto ${num(s.viste)} visualizzazioni. Fra gli ultimi ${num(post.length)}, disegnati sul telefono, il più visto è del ${corta(top.g)} su ${NOME[top.k] || top.k}: ${num(top.v)}.`],
      coda: el('ul', { class: 'vv-fatti' }, s.profili.map((p) => el('li', { style: `--c:var(--c-${p.k})` }, Segno(p.k, { width: 17, height: 17 }), el('b', {}, p.v == null ? 'non letto' : num(p.v)), ` su ${NOME[p.k] || p.k}`))) });
  }
  function Fuori(X) {
    const e = X.esclusi; if (!e) return null; const v = X.visite.v, a = e.robot.arrivo || 0, f = e.fuori.arrivo || 0, storico = Object.entries(e.storico).filter(([, n]) => n > 0);
    return Riquadro({ titolo: 'Fuori dal conto', icona: 'filtri', passo: 'p7', tinta: 'velo', che: CHE.fuori, disegno: Setaccio(), frase: a + f ? `${lista([a && `${quanti(a, 'visita di robot', 'visite di robot')}`, f && `${num(f)} da fuori Italia`].filter(Boolean))}: riconosciute, contate qui e mai sommate agli altri numeri.` : 'Nel periodo nessun robot e nessuna visita da fuori Italia.' },
      Provenienze({ moto, chiave: 'fuori', righe: [{ segno: Icona('utente'), nome: 'Persone, dall’Italia', v }, { segno: Icona('ingranaggio'), nome: 'Robot', v: a }, { segno: Icona('mondo'), nome: 'Da fuori Italia', v: f, coda: e.paesi.length > 0 && e.paesi.slice(0, 5).map(([p, n]) => `${p} ${num(n)}`).join(', ') }] }),
      e.robotTutti + e.fuoriTutti > 0 && Dettagli('Tutti i passaggi esclusi', () => [Tabella('Che cosa resta fuori', [['Che cosa'], ['Robot', 1], ['Fuori Italia', 1]], [...new Set([...Object.keys(e.robot), ...Object.keys(e.fuori)])].map((q) => [EVENTO[q] || maiusc(q), num(e.robot[q] || 0), num(e.fuori[q] || 0)])), Object.keys(e.perche).length > 0 && Nota(`Robot riconosciuti ${lista(Object.entries(e.perche).sort((x, y) => y[1] - x[1]).map(([q, n]) => `${PERCHE[q] || q} (${num(n)})`))}.`)]),
      X.monco && Nota(`Prima del ${corta(X.dal)} il sito non guardava né il paese né il programma: di quei giorni escono solo i robot che il browser aveva già riconosciuto${storico.length ? ` (${lista(storico.map(([q, n]) => `${num(n)} ${(EVENTO[q] || q).toLowerCase()}`))})` : ''}.`));
  }
  const PostHog = (X) => X.posthog && Riquadro({ titolo: 'PostHog', icona: 'laboratorio', passo: 'p12' }, el('ul', { class: 'vv-fatti' }, [[num(X.posthog.visitatori), 'visitatori'], [num(X.posthog.pagine_viste), 'pagine viste'], [X.posthog.tempo_medio || '—', 'tempo medio']].map(([v, t]) => el('li', {}, el('b', {}, v), ` ${t}`))));

  return (X) => [Testa(X), el('div', { class: 'vv-schede' }, Visti(X), Visite(X), Test(X), Clic(X), Strada(X), Vendite(X)), Canali(X), el('div', { class: 'vv-schede' }, Negozi(X), Prodotti(X), PaginaClic(X), Mio(X), Social(X), Fuori(X), PostHog(X))].filter(Boolean);
}
