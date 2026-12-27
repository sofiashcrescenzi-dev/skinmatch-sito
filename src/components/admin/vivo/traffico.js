// TRAFFICO (27/12/2026): da dove arrivano, quando, dove entrano, dove si fermano; poi come ci mostra Google e che cosa si cerca nel catalogo.
// I numeri li fa src/lib/viste.ts, gli stessi di prima; qui si sceglie la forma di ognuno e la frase che lo spiega.
// ⚠️ Un numero che manca si dice con una frase, mai zero. ⚠️ La posizione su Google migliora quando scende: 1 è il primo posto.
import { statoDi } from '@/lib/panoramica';
import { el, num, lunga, tratto, quanti, lista, maiusc } from './nodi.js';
import { creaMoto } from './moto.js';
import { Icona, Segno } from './icone.js';
import { Linea, Provenienze } from './grafici.js';
import { Calendario, Rami } from './forme.js';
import { Segnavia, Lente, Calendarietto, Bivio, Risultati, Scaffale } from './disegni-viste.js';
import { Nota, Cambio, Scheda, Riquadro, Dettagli, Tabella, Fila } from './pezzi.js';
import { PAGINA, pct, suCento, ogniCento } from './parole.js';
import { Testa, Luoghi, Capo, Valori, ChiContiamo, dec } from './insieme.js';

const CHE = {
  motori: 'Le visite di chi ha toccato un nostro risultato su Google, Bing o un altro motore. Le contiamo noi, senza cookie e senza robot: per questo non sono mai uguali ai clic che conta Google, più sotto.',
  quando: 'Le visite cominciate dall’Italia, giorno per giorno. Più il quadretto è scuro, più gente è arrivata.',
  entrano: 'La prima pagina di ogni visita. Chi arriva da un motore entra quasi sempre da una pagina interna, chi scrive l’indirizzo entra dalla home.',
  fermano: 'Tutte le barre hanno la stessa scala, quella delle visite. Le due strade non si escludono: chi fa il test può anche aprire un negozio. Al negozio si va anche senza fare il test.',
  impressioni: 'Un’impressione è una volta in cui Google ha mostrato una nostra pagina fra i risultati, anche se nessuno l’ha toccata. Arriva da Search Console.',
  clic: 'I clic sono quelli che conta Google. CTR vuol dire quante volte su cento chi ci vede poi tocca. La posizione è la media di tutti i risultati: 1 è il primo posto, dall’11 in poi si sta nella seconda pagina.',
  parole: 'Le ricerche scritte su Google che hanno mostrato una nostra pagina, e le pagine mostrate. Google tiene per sé le ricerche fatte da pochissime persone, quindi la somma è più bassa del totale.',
  catalogo: 'Le parole scritte nel campo «cerca» del nostro catalogo, ripulite e contate per giorno. Quelle senza risultati dicono che cosa manca.',
};
const giorno = (g) => g && `${Number(g.slice(8))}/${Number(g.slice(5, 7))}`;
const ora = (s) => (s ? new Date(s.replace(' ', 'T') + (/[Z+]/.test(s) ? '' : 'Z')).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const percento = (x) => `${dec(x * 100)}%`, via = (u) => u.replace(/^https?:\/\/(www\.)?skinmatch\.it/, '') || '/';
const SETTIMANA = ['il lunedì', 'il martedì', 'il mercoledì', 'il giovedì', 'il venerdì', 'il sabato', 'la domenica'];

/** S: la memoria della vista; vai(): ridisegna; azioni.aggiorna(): rilegge Search Console */
export function creaVista({ S, vai, azioni }) {
  const moto = creaMoto(S.moto ||= {}), cifra = (chiave, v, f = num) => (v == null ? '—' : moto.numero(el('span', {}), chiave, v, f)), k = (x) => statoDi(x);
  const linea = (X, s, chiave, nome, altro) => Linea({ moto, chiave, nome, ora: s.ora, prima: X.pari ? s.prima : [], nomeOra: tratto(X.per.da, X.per.a), nomePrima: tratto(X.pp.da, X.pp.a), nuda: true, alto: 180, ...altro });

  function Cima(X) {
    const v = X.visite.v, m = X.motori.v, s = k(X.motori), q = X.quota, n = X.per.giorni;
    const titolo = !v ? 'In questo periodo non è entrato nessuno.' : !m ? 'Dai motori di ricerca, in questo periodo, non è arrivato nessuno.' : `${v >= 30 ? `Su 100 visite, ${q === 0 ? 'meno di una arriva' : q === 1 ? 'una arriva' : `${num(q)} arrivano`} dai motori di ricerca` : `Dai motori di ricerca ${m === 1 ? 'è arrivata una visita' : `sono arrivate ${num(m)} visite`} su ${num(v)}`}${s === 'su' ? ', e crescono' : s === 'giu' ? ', e sono in calo' : ''}.`;
    return Testa({ X, titolo, sotto: `${quanti(v, 'visita', 'visite')}, ${m ? `${num(m)} dai motori di ricerca` : 'nessuna dai motori di ricerca'}.`, prima: X.visite.prima != null && `${quanti(X.visite.prima, 'visita', 'visite')}, ${num(X.motori.prima)} dai motori.`,
      oggi: X.oggi != null && `Oggi, finora: ${quanti(X.oggi, 'visita', 'visite')}, ${X.oggiMotori ? `${num(X.oggiMotori)} dai motori di ricerca` : 'nessuna dai motori di ricerca'}. In questo periodo la media è ${dec(v / n)} al giorno.`,
      scena: X.canali.length > 0 && Segnavia({ moto, canali: X.canali, dice: `Visite per provenienza: ${X.canali.slice(0, 5).map((c) => `${c.nome} ${num(c.v)}`).join(', ')}` }), didascalia: 'Ogni cartello è una provenienza: più è lungo, più visite sono arrivate da lì.' });
  }
  function Motori(X) {
    const f = X.daMotori.fonti, m = X.motori.v;
    return Scheda({ nome: 'Dai motori di ricerca', icona: 'cerca', passo: 'p5', tinta: 'pesca', valore: cifra('motori', m), unita: X.visite.v ? `su ${num(X.visite.v)} visite, il ${num(X.quota)}%` : null, stato: k(X.motori), cambio: Cambio(X.motori, k(X.motori)), che: CHE.motori,
      frase: !m ? 'Nel periodo nessuno è arrivato da Google, da Bing o da un altro motore.' : f.length === 1 ? `Arrivano tutte da ${f[0].nome}.` : `${f[0].nome} ne porta ${num(f[0].v)} su ${num(m)}.`,
      forma: m > 0 && [Provenienze({ moto, chiave: 'motori', righe: f.map((x) => ({ segno: Segno(x.k), nome: x.nome, v: x.v, prima: X.pari ? x.prima : null })), nomePrima: X.pari && tratto(X.pp.da, X.pp.a) }), m > 4 && linea(X, X.serieMotori, 'linea-motori', 'Visite dai motori', { alto: 150 })],
      coda: X.tutte.fonti.length > 0 && Dettagli('Tutte le provenienze, una per una', () => Tabella('Da dove arrivano le visite', [['Da dove'], ['Visite', 1], X.visite.prima != null && ['Prima', 1]].filter(Boolean), X.tutte.fonti.map((x) => [x.nome, num(x.v), X.visite.prima != null && num(x.prima)].filter((c) => c !== false)))) });
  }
  function Quando(X) {
    const s = X.serie.ora, v = X.visite.v, top = [...s].sort((a, b) => b.v - a.v)[0], somme = Array(7).fill(0), volte = Array(7).fill(0);
    s.forEach((x) => { const j = (new Date(`${x.g}T12:00:00Z`).getUTCDay() + 6) % 7; somme[j] += x.v; volte[j] += 1; });
    const medie = somme.map((t, j) => (volte[j] ? t / volte[j] : 0)), j = medie.indexOf(Math.max(...medie));
    return Riquadro({ titolo: 'Quando arrivano', icona: 'calendario', passo: 'p7', che: CHE.quando, disegno: Calendarietto(), frase: !v ? 'Nel periodo non è arrivato nessuno.' : [`Il giorno più pieno è stato ${lunga(top.g)}, con ${quanti(top.v, 'visita', 'visite')}.`, s.length >= 21 && v >= 60 && ` Nella settimana il giorno più forte è ${SETTIMANA[j]}: in media ${dec(medie[j])}.`] },
      v > 0 && el('div', { class: 'vv-forma' }, Calendario({ giorni: s, nome: 'Visite', uno: 'visita', molti: 'visite' })),
      v > 0 && Dettagli('Giorno per giorno', () => Tabella('Visite giorno per giorno', [['Giorno'], ['Visite', 1], ['Dai motori', 1]], s.map((x, i) => [maiusc(lunga(x.g)), num(x.v), num(X.serieMotori.ora[i].v)]).reverse())));
  }
  function Entrano(X) {
    const chi = S.entrate === 'motori' ? 'motori' : 'tutte', E = chi === 'motori' ? X.daMotori : X.tutte, p = E.pagine, tot = p.reduce((t, x) => t + x.v, 0), somma = (q) => q.pagine.reduce((t, x) => t + x.v, 0);
    return Riquadro({ titolo: 'Da che pagina entrano', icona: 'porta', passo: 'p7', che: CHE.entrano, frase: !p.length ? 'Nel periodo non c’è nessun ingresso da raccontare.' : p.length === 1 ? `Entrano tutti da qui: ${PAGINA[p[0].k] || maiusc(p[0].k)}.` : `${PAGINA[p[0].k] || maiusc(p[0].k)} al primo posto: ${num(p[0].v)} ingressi su ${num(tot)}.` },
      Fila({ nome: 'Chi guardare', scelta: chi, scegli: (q) => { S.entrate = q; vai(); }, voci: [{ k: 'tutte', nome: 'Tutti', coda: num(somma(X.tutte)) }, { k: 'motori', nome: 'Dai motori', coda: num(somma(X.daMotori)) }] }),
      p.length > 0 && Luoghi({ moto, chiave: `entrate-${chi}`, righe: p.slice(0, 6).map((x) => ({ k: x.k, nome: PAGINA[x.k] || maiusc(x.k), v: x.v })) }), p.length > 6 && Nota(`Poi: ${lista(p.slice(6).map((x) => `${PAGINA[x.k] || maiusc(x.k)} ${num(x.v)}`))}.`),
      X.daMotori.coppie.length > 0 && Dettagli('Motore per motore', () => Tabella('Pagine d’arrivo dai motori', [['Da dove'], ['Pagina'], ['Visite', 1]], X.daMotori.coppie.map((x) => [x.fonte, PAGINA[x.pagina] || maiusc(x.pagina), num(x.v)]))));
  }
  function Fermano(X) {
    const v = X.visite.v, i = X.iniziati.v, f = X.finiti.v, c = X.clic.v, n = X.vendite, a = pct(i, v), b = pct(c, v);
    return Riquadro({ titolo: 'Dove si fermano', icona: 'traguardo', passo: 'p5', che: CHE.fermano, disegno: Bivio(), frase: v < 30 ? 'Le visite sono ancora poche per dire dove si ferma la gente.' : `Su 100 visite, circa ${num(100 - Math.min(100, a))} non cominciano il test e circa ${num(100 - Math.min(100, b))} non toccano un negozio.` },
      v > 0 && el('div', { class: 'vv-forma' }, Rami({ moto, chiave: 'rami', Icona, dice: 'Che cosa fa chi entra', tronco: { nome: 'Visite', v, icona: 'porta' }, rami: [
        { k: 'cute', nome: 'Verso il test', icona: 'prova', passi: [{ nome: 'Test cominciati', v: i, quota: `${suCento(a)} lo cominciano` }, { nome: 'Test finiti', v: f, quota: i > 0 && `${suCento(pct(f, i))} di chi comincia` }] },
        { k: 'viso', nome: 'Verso un negozio', icona: 'borsa', passi: [{ nome: 'Clic', v: c, quota: ogniCento(b) }, { nome: 'Vendite', v: n, quota: c > 0 && (n ? `da ${num(c)} clic` : 'nessuna, finora') }] }] })));
  }

  // ── Google ──
  const Mossa = (m, tipo, parole) => { const di = { numero: (x) => `${num(x)}% in ${m.verso === 'su' ? 'più' : 'meno'}`, ctr: (x) => `${dec(x)} punti in ${m.verso === 'su' ? 'più' : 'meno'}`, posizione: (x) => `${dec(x)} più in ${m.verso === 'su' ? 'alto' : 'basso'}` }[tipo];
    return el('p', { class: 'vv-cambio' }, m.verso === 'vuoto' ? null : m.verso === 'pari' ? el('b', {}, tipo === 'posizione' ? 'stessa posizione' : 'uguale') : el('b', { class: m.verso }, m.daZero ? 'prima era zero' : di(m.quanto)), el('span', {}, m.verso === 'vuoto' ? 'ancora niente da confrontare' : parole)); };
  function Sitemap(G) {
    const s = G.sitemap; if (!s) return null;
    return Nota('Sitemap ', el('a', { href: s.indirizzo, target: '_blank', rel: 'noopener' }, via(s.indirizzo)), `: inviata ${ora(s.inviata)}, letta da Google ${s.letta ? ora(s.letta) : 'non ancora'}, `, s.errori || s.avvisi ? el('b', {}, `${num(s.errori)} errori e ${num(s.avvisi)} avvisi`) : 'nessun errore', '.');
  }
  function Google(X) {
    const G = X.google, tasto = el('button', { type: 'button', class: 'vv-tasto', 'data-f': 'aggiorna', disabled: X.leggo, on: { click: () => azioni.aggiorna() } }, Icona('aggiorna', { width: 18, height: 18 }), X.leggo ? 'Sto leggendo…' : 'Aggiorna');
    const capo = Capo('cerca', 'Su Google', G?.aggiornato ? `Da Search Console, in diretta. Numeri letti il ${ora(G.aggiornato)}.` : 'Da Search Console, in diretta.', tasto);
    const solo = (frase, ...altro) => [capo, el('div', { class: 'vv-schede vv-ferme' }, Riquadro({ titolo: 'Come ci mostra Google', icona: 'occhio', passo: 'p12', che: CHE.impressioni, disegno: Lente(), frase }, altro))];
    if (!G) return solo(X.muto || 'Sto leggendo Search Console…');
    if (G.stato === 'presto') return solo('Search Console non ha ancora nessun giorno di questo periodo: conta i giorni in ora del Pacifico, e in California è ancora ieri.');
    if (G.stato === 'muto') return solo('Google non mostra ancora Skinmatch nelle ricerche.', Nota('La sitemap è stata inviata e le pagine entrano nell’indice un po’ alla volta: di solito le prime impressioni arrivano nel giro di qualche giorno, poi qui si vedono giorno per giorno.'), Sitemap(G));
    const i = G.impressioni, c = G.clic, x = G.ctr.v == null ? null : G.ctr.v * 100, pos = G.posizione.v, si = statoDi({ v: i.v, prima: i.prima, pari: true }), sc = statoDi({ v: c.v, prima: c.prima, pari: true });
    const vedi = Scheda({ nome: 'Quante volte ci mostra', icona: 'occhio', passo: 'p7', valore: cifra('impressioni', i.v), unita: 'impressioni', stato: si, cambio: Mossa(i.mossa, 'numero', G.parole), che: CHE.impressioni, disegno: Lente(),
      frase: `${G.pagineViste === 1 ? 'Una nostra pagina è comparsa' : `${num(G.pagineViste)} nostre pagine sono comparse`} almeno una volta.${G.schermi.length ? ` ${G.schermi[0].quota > 0.5 ? 'Più della metà delle volte' : 'Il più delle volte'} chi cercava aveva in mano ${{ MOBILE: 'il telefono', DESKTOP: 'il computer', TABLET: 'il tablet' }[G.schermi[0].k] || G.schermi[0].nome}.` : ''}`,
      forma: Linea({ moto, chiave: 'impressioni', nome: 'Impressioni su Google', ora: G.serie.impressioni, nomeOra: G.serie.impressioni.length ? tratto(G.serie.impressioni[0].g, G.serie.impressioni[G.serie.impressioni.length - 1].g) : '', nuda: true, alto: 200 }),
      coda: [G.schermi.length > 0 && el('ul', { class: 'vv-fatti' }, G.schermi.map((q) => el('li', {}, Icona(q.k === 'MOBILE' ? 'telefono' : 'schermo', { width: 17, height: 17 }), el('b', {}, percento(q.quota)), ` ${q.nome.toLowerCase()}`))), Dettagli('Impressioni e clic, giorno per giorno', () => [Tabella('Google giorno per giorno', [['Giorno'], ['Impressioni', 1], ['Clic', 1]], G.serie.impressioni.map((q, j) => [maiusc(lunga(q.g)), num(q.v), num(G.serie.clic[j].v)]).reverse()), G.altriGiorni && Nota(`Search Console conta i giorni in ora del Pacifico: qui ci sono i giorni dal ${giorno(G.altriGiorni.da)} al ${giorno(G.altriGiorni.a)}.`)])] });
    const tocca = Scheda({ nome: 'Quanti ci toccano, e a che posto siamo', icona: 'tocco', passo: 'p5', valore: cifra('clic-google', c.v), unita: 'clic', stato: sc, cambio: Mossa(c.mossa, 'numero', G.parole), che: CHE.clic,
      frase: pos == null ? 'Non c’è ancora una posizione da raccontare.' : `In media siamo al posto ${dec(pos)}: ${pos <= 3.5 ? 'fra i primi tre, dove si guarda davvero' : pos <= 10.5 ? 'nella prima pagina' : `alla pagina ${num(Math.ceil(Math.round(pos) / 10))}, dove arrivano in pochi`}.`,
      fianco: pos != null && Risultati({ moto, posizione: pos, dice: `Pagina dei risultati di Google: siamo in media al posto ${dec(pos)}` }), forma: Valori([['CTR', x == null ? '—' : cifra('ctr', x, (q) => `${dec(q)}%`), Mossa(G.ctr.mossa, 'ctr', G.parole)], ['Posizione media', pos == null ? '—' : cifra('posizione', pos, dec), Mossa(G.posizione.mossa, 'posizione', G.parole)]]) });
    const chi = S.google === 'pagine' ? 'pagine' : 'ricerche', righe = G[chi], nome = (r) => (chi === 'pagine' ? el('a', { href: r.k, target: '_blank', rel: 'noopener' }, via(r.k)) : r.k);
    const parole = Riquadro({ titolo: 'Con che parole, e con che pagine', icona: 'messaggio', passo: 'p12', che: CHE.parole, frase: !righe.length ? 'Ancora nessuna, in questo periodo.' : chi === 'pagine' ? `La pagina più mostrata è ${via(righe[0].k)}: ${num(righe[0].impressioni)} volte.` : `La ricerca che ci mostra di più è «${righe[0].k}»: ${num(righe[0].impressioni)} volte.` },
      Fila({ nome: 'Parole o pagine', scelta: chi, scegli: (q) => { S.google = q; vai(); }, voci: [{ k: 'ricerche', nome: 'Parole cercate', icona: 'cerca' }, { k: 'pagine', nome: 'Pagine mostrate', icona: 'pagina' }] }),
      righe.length > 0 && el('div', { class: 'vv-colonne' }, Provenienze({ moto, chiave: `google-${chi}`, righe: righe.slice(0, 8).map((r) => ({ nome: nome(r), v: r.impressioni, coda: `${num(r.clic)} clic${r.posizione == null ? '' : `, posto ${dec(r.posizione)}`}` })) })),
      righe.length > 0 && Dettagli(chi === 'pagine' ? 'Tutti i numeri delle prime 15 pagine' : 'Tutti i numeri delle prime 15 ricerche', () => Tabella(chi === 'pagine' ? 'Pagine su Google' : 'Ricerche su Google', [[chi === 'pagine' ? 'Pagina' : 'Ricerca'], ['Impressioni', 1], ['Clic', 1], ['CTR', 1], ['Posizione', 1]], righe.slice(0, 15).map((r) => [nome(r), num(r.impressioni), num(r.clic), percento(r.ctr), r.posizione == null ? '—' : dec(r.posizione)]))), Sitemap(G));
    return [capo, el('div', { class: 'vv-schede vv-ferme' }, vedi, tocca, parole)];
  }
  function Catalogo(X) {
    const meta = (titolo, righe, pieno, vuoto, chiave) => el('div', { class: 'vv-meta' }, el('div', { class: 'vv-apre' }, el('div', {}, el('h3', {}, titolo), el('p', { class: 'vv-nota' }, righe.length ? `${quanti(righe.reduce((t, x) => t + x.v, 0), 'volta', 'volte')} in tutto.` : vuoto)), Scaffale(pieno)),
      righe.length > 0 && Provenienze({ moto, chiave, righe: righe.slice(0, 6).map((x) => ({ nome: x.k, v: x.v })) }), righe.length > 6 && Dettagli(righe.length === 7 ? 'Un’altra' : `Altre ${num(Math.min(15, righe.length) - 6)}`, () => Provenienze({ moto, chiave: `${chiave}-altre`, righe: righe.slice(6, 15).map((x) => ({ nome: x.k, v: x.v })) })));
    return Riquadro({ titolo: 'Che cosa cercano nel catalogo', icona: 'cerca', passo: 'p12', tinta: 'velo', che: CHE.catalogo, frase: !X.ricerche.length ? 'Nel periodo nessuno ha usato la ricerca del catalogo.' : X.aVuoto.length ? `La parola più cercata è «${X.ricerche[0].k}»${X.ricerche[0].k === X.aVuoto[0].k ? ', ed è anche quella che manca di più.' : `. Quella che manca di più è «${X.aVuoto[0].k}».`}` : `La parola più cercata è «${X.ricerche[0].k}», e tutti hanno trovato qualcosa.` },
      el('div', { class: 'vv-due' }, meta('Tutte le ricerche', X.ricerche, true, 'Nessuna ricerca.', 'cercate'), meta('Senza risultati: che cosa manca', X.aVuoto, false, 'Nessuna ricerca a vuoto.', 'vuote')));
  }
  return (X) => [Cima(X), el('div', { class: 'vv-schede vv-ferme' }, Motori(X), Quando(X), Entrano(X), Fermano(X)), Google(X), el('div', { class: 'vv-schede vv-ferme' }, Catalogo(X)), ChiContiamo(X, 'ricerca')].flat(3).filter(Boolean);
}
