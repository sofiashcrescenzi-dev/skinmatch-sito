// TEST (27/12/2026): quanti iniziano, dove smettono, quanti finiscono, quanto ci mettono, che cosa esce, quanti toccano un prodotto. I
// numeri li fa src/lib/viste.ts, gli stessi di prima.
// ⚠️ Qui arrivano solo conteggi per giorno, mai le risposte di qualcuno; e in quale domanda uno si ferma non si sa: il sito conta l'inizio e la fine.
import { statoDi } from '@/lib/panoramica';
import { el, num, lunga, tratto, quanti, maiusc } from './nodi.js';
import { creaMoto } from './moto.js';
import { Linea, Gocce, Provenienze } from './grafici.js';
import { Restano } from './forme.js';
import { Ampolla, Clessidra, Luna, Vassoio, Cerotto } from './disegni-viste.js';
import { Nota, Cambio, Scheda, Riquadro, Dettagli, Tabella } from './pezzi.js';
import { pct, suCento } from './parole.js';
import { Testa, ChiContiamo, dec } from './insieme.js';

const CHE = {
  iniziati: 'Un test comincia quando qualcuno dà la prima risposta. Chi ne fa due conta due volte.',
  finiti: 'I test arrivati alla pagina del risultato. Qui ci sono solo conteggi per giorno, mai le risposte di qualcuno.',
  smettono: 'Per ogni percorso, quanti lo cominciano e quanti arrivano in fondo. In quale domanda ci si ferma non lo sappiamo: il sito conta quando un test comincia e quando finisce, non i passi in mezzo.',
  tempo: 'Il tempo vero di chi ha finito, a mezzi minuti: metà ci mette meno e metà di più. La tacca è il «circa» scritto sul sito.',
  esce: 'I biotipi usciti dai test finiti. Un test può dare più di un biotipo, uno per area. Quelli legati a una malattia non si contano.',
  tocca: 'I tocchi su un prodotto fatti dalla pagina del risultato, nella routine proposta o fra le alternative. Chi ne tocca due conta due volte.',
  guasti: 'Gli errori che qualcuno ha visto sulle pagine, col messaggio tecnico e senza dati di chi li ha visti.',
};
const AREA = { pelle: 'pelle', cute: 'cute e capelli', integrazione: 'integrazione' }, minuti = (x) => `${dec(x)} min`;

/** S: la memoria della vista */
export function creaVista({ S }) {
  const moto = creaMoto(S.moto ||= {}), cifra = (chiave, v, f = num) => (v == null ? '—' : moto.numero(el('span', {}), chiave, v, f)), k = (x) => statoDi(x);

  function Cima(X) {
    const i = X.iniziati.v, f = X.finiti.v, s = k(X.finiti), dieci = Math.min(10, Math.round((f / i) * 10));
    const titolo = !i ? (f ? `Nel periodo ${quanti(f, 'test è arrivato', 'test sono arrivati')} al risultato.` : 'In questo periodo nessuno ha cominciato un test.') : `${i >= 10 ? `Su 10 test cominciati, ${dieci === 1 ? 'uno arriva' : `${num(dieci)} arrivano`} al risultato` : `${num(f)} test su ${num(i)} sono arrivati al risultato`}${s === 'su' ? ', e se ne finiscono di più' : s === 'giu' ? ', ma se ne finiscono di meno' : ''}.`;
    return Testa({ X, titolo, sotto: `${quanti(i, 'test cominciato', 'test cominciati')}, ${quanti(f, 'finito', 'finiti')}.`, prima: X.iniziati.prima != null && `${quanti(X.iniziati.prima, 'cominciato', 'cominciati')}, ${quanti(X.finiti.prima, 'finito', 'finiti')}.`,
      oggi: X.oggi != null && `Oggi, finora: ${X.oggi ? quanti(X.oggi, 'test cominciato', 'test cominciati') : 'nessun test cominciato'}${X.oggiFiniti ? ` e ${quanti(X.oggiFiniti, 'finito', 'finiti')}` : X.oggi ? ', nessuno finito' : ''}. In questo periodo la media è ${dec(i / X.per.giorni)} al giorno.`,
      scena: el('ul', { class: 'vv-ampolle', 'aria-label': 'Quanti finiscono, percorso per percorso' }, X.percorsi.map((p) => el('li', {}, Ampolla({ moto, k: p.id, pieno: p.iniziati ? p.finiti / p.iniziati : 0, dice: `${p.nome}: ${num(p.finiti)} finiti su ${num(p.iniziati)}` }), el('b', {}, p.iniziati ? `${num(p.quota)}%` : '—'), el('span', {}, p.nome)))),
      didascalia: 'Un’ampolla per percorso, piena quanto i test finiti su quelli cominciati.' });
  }
  function Iniziano(X) {
    const v = X.visite.v, i = X.iniziati.v, tanti = v >= 100, su = tanti ? 100 : v, q = tanti ? Math.min(100, Math.round((i / v) * 100)) : Math.min(v, Math.max(0, i));
    return Scheda({ nome: 'Quanti iniziano', icona: 'prova', passo: 'p5', valore: cifra('iniziati', i), unita: v ? `da ${num(v)} visite` : null, stato: k(X.iniziati), cambio: Cambio(X.iniziati, k(X.iniziati)), che: CHE.iniziati,
      frase: !v ? 'Nel periodo non è entrato nessuno.' : tanti ? `Su 100 visite, ${q === 0 ? (i > 0 ? 'meno di una comincia' : 'nessuna comincia') : q === 1 ? 'una comincia' : `${num(q)} cominciano`} un test.` : `${quanti(v, 'visita', 'visite')} e ${num(i)} test cominciati: troppo pochi per dire quanti su cento.`,
      forma: su > 0 && [Gocce({ moto, chiave: 'gocce-test', quante: q, su, dice: `${num(q)} su ${num(su)}` }), el('p', { class: 'vv-chiave' }, el('span', {}, el('i', { class: 'goccia' }), tanti ? 'ogni goccia è una visita su cento, piena se comincia un test' : 'ogni goccia è una visita, piena per ogni test cominciato'))] });
  }
  function Finiscono(X) {
    const f = X.finiti.v, i = X.iniziati.v, s = X.serieFiniti.ora, top = [...s].sort((a, b) => b.v - a.v)[0];
    return Scheda({ nome: 'Quanti arrivano al risultato', icona: 'traguardo', passo: 'p7', tinta: 'pesca', valore: cifra('finiti', f), unita: i ? `su ${num(i)} cominciati, il ${num(X.completati)}%` : null, stato: k(X.finiti), cambio: Cambio(X.finiti, k(X.finiti)), che: CHE.finiti,
      frase: f > 0 ? `Il giorno più pieno è stato ${lunga(top.g)}, con ${quanti(top.v, 'risultato', 'risultati')}.` : 'Nel periodo nessun test è arrivato in fondo.',
      forma: f > 0 && Linea({ moto, chiave: 'linea-finiti', nome: 'Test finiti', ora: s, prima: X.pari ? X.serieFiniti.prima : [], nomeOra: tratto(X.per.da, X.per.a), nomePrima: tratto(X.pp.da, X.pp.a), nuda: true, alto: 200 }),
      coda: i + f > 0 && Dettagli('Giorno per giorno', () => Tabella('Test giorno per giorno', [['Giorno'], ['Cominciati', 1], ['Finiti', 1]], s.map((x, j) => [maiusc(lunga(x.g)), num(X.serieIniziati.ora[j].v), num(x.v)]).reverse())) });
  }
  function Smettono(X) {
    const p = X.percorsi, tanti = p.filter((x) => x.iniziati >= 10).sort((a, b) => a.finiti / a.iniziati - b.finiti / b.iniziati), g = tanti[0], persi = Math.max(0, X.iniziati.v - X.finiti.v), si = p.reduce((t, x) => t + x.iniziati, 0), sf = p.reduce((t, x) => t + x.finiti, 0);
    return Riquadro({ titolo: 'Dove smettono', icona: 'fermo', passo: 'p7', che: CHE.smettono, frase: !X.iniziati.v ? 'Nel periodo nessun test da raccontare.' : [`${persi ? `${quanti(persi, 'test si è fermato', 'test si sono fermati')} prima della fine.` : 'Nessun test si è fermato per strada.'}`, g && g.finiti < g.iniziati && ` Il percorso che perde di più è «${g.nome}»: lo finiscono in ${suCento(pct(g.finiti, g.iniziati))}.`] },
      Restano({ moto, chiave: 'restano', righe: p.map((x) => ({ nome: x.nome, tutti: x.iniziati, restano: x.finiti, testo: x.iniziati ? `${num(x.finiti)} su ${num(x.iniziati)}` : num(x.finiti), coda: x.iniziati ? (x.finiti < x.iniziati ? `${num(x.iniziati - x.finiti)} non ${x.iniziati - x.finiti === 1 ? 'arriva' : 'arrivano'} al risultato` : 'arrivano tutti al risultato') : 'nessuno lo ha cominciato' })), nomi: ['cominciati', 'finiti'] }),
      // il totale toglie i robot riconosciuti prima del 21 dicembre, i percorsi no: si dice qui, dove le due somme si vedono insieme
      (si > X.iniziati.v || sf > X.finiti.v) && Nota(`Sommando i percorsi vengono ${num(si)} cominciati e ${num(sf)} finiti, più del totale: dentro ci sono ancora i test dei robot di prima del 21 dicembre, che il totale toglie.`),
      Dettagli('Tutti i numeri dei percorsi', () => Tabella('I percorsi', [['Percorso'], ['Iniziati', 1], ['Finiti', 1], ['Completati', 1], ['Tempo tipico', 1], ['Sul sito', 1]], p.map((x) => [x.nome, num(x.iniziati), num(x.finiti), `${num(x.quota)}%`, x.tempo ? `${minuti(x.tempo.minuti)} (${num(x.tempo.su)})` : '—', `circa ${num(x.minuti)} min`]))));
  }
  function Durano(X) {
    const v = X.percorsi.filter((x) => x.tempo), lontano = [...v].filter((x) => x.tempo.su >= 5).sort((a, b) => Math.abs(b.tempo.minuti - b.minuti) - Math.abs(a.tempo.minuti - a.minuti))[0], d = lontano && lontano.tempo.minuti - lontano.minuti;
    return Riquadro({ titolo: 'Quanto ci mettono', icona: 'orologio', passo: 'p5', che: CHE.tempo, disegno: Clessidra(), frase: !v.length ? 'Nel periodo non abbiamo ancora misurato nessun tempo.' : !lontano ? 'I tempi misurati sono ancora pochi per dire se il «circa» del sito è giusto.' : Math.abs(d) < 1 ? 'I tempi veri sono vicini a quelli scritti sul sito.' : `Il più lontano dal «circa» del sito è «${lontano.nome}»: ci mettono ${minuti(lontano.tempo.minuti)}, e il sito dice circa ${num(lontano.minuti)}.` },
      v.length > 0 && el('div', { class: 'vv-misure' }, Provenienze({ moto, chiave: 'tempi', righe: X.percorsi.map((x) => ({ nome: x.nome, v: x.tempo?.minuti || 0, testo: x.tempo ? minuti(x.tempo.minuti) : '—', prima: x.minuti, coda: x.tempo ? `il sito dice circa ${num(x.minuti)}, misurati ${num(x.tempo.su)}` : `il sito dice circa ${num(x.minuti)}, nessuno misurato` })), nomePrima: 'il «circa» scritto sul sito' })),
      Nota('Si corregge in ', el('a', { href: '/admin/domande' }, 'Lista domande'), ', sotto Percorsi, alla voce Minuti.'));
  }
  function Esce(X) {
    const b = X.biotipi, tot = b.reduce((t, x) => t + x.v, 0), riga = (x) => ({ segno: Luna(x.area), nome: x.nome, v: x.v, coda: AREA[x.area] });
    return Riquadro({ titolo: 'Che cosa esce', icona: 'luna', passo: 'p7', che: CHE.esce, frase: !b.length ? 'Nel periodo nessun biotipo è uscito.' : b.length === 1 ? `È uscito un biotipo solo: ${b[0].nome}.` : `Quello che esce più spesso è «${b[0].nome}», ${num(b[0].v)} volte su ${num(tot)}.` },
      b.length > 0 && el('div', { class: 'vv-luoghi vv-lune' }, Provenienze({ moto, chiave: 'biotipi', righe: b.slice(0, 6).map(riga) })), b.length > 6 && Dettagli(b.length === 7 ? 'L’altro biotipo' : `Gli altri ${num(b.length - 6)} biotipi`, () => Tabella('Biotipi usciti', [['Biotipo'], ['Area'], ['Volte', 1]], b.slice(6).map((x) => [x.nome, AREA[x.area] || 'non più sul sito', num(x.v)]))));
  }
  function Toccano(X) {
    const n = X.tocchi, f = X.finiti.v, tanti = f >= 10 && n > 0, ogni = tanti ? [10, 20, 50, 100].find((b) => (n / f) * b >= 1) || 100 : 0, q = tanti ? (n / f) * ogni : Math.min(10, n), nome = (c) => { const [, id = '', altro] = c.split('-'), p = X.percorsi.find((x) => x.id === id); return `${p ? p.nome : 'Risultato'}${altro ? ', fra le alternative' : ', dalla routine'}`; };
    return Scheda({ nome: 'Quanti toccano un prodotto', icona: 'borsa', passo: 'p5', valore: cifra('tocchi', n), unita: n === 1 ? 'tocco dal risultato' : 'tocchi dal risultato', che: CHE.tocca,
      frase: !f ? 'Nel periodo nessun risultato da cui toccare un prodotto.' : !n ? `Dopo ${quanti(f, 'test finito', 'test finiti')}, nessuno ha toccato un prodotto.` : tanti ? `Sono ${num(n)} su ${num(f)} test finiti, ${n >= f ? 'almeno uno a testa' : n / f >= 0.3 ? `circa ${num(q)} ogni dieci` : `circa uno ogni ${num(f / n)}`}.` : `Sono ${num(n)} su ${num(f)} test finiti: troppo pochi per una media.`,
      forma: el('div', { class: 'vv-centro' }, Vassoio({ moto, quanti: q, dice: tanti ? `${dec(q)} tocchi ogni ${ogni} test finiti` : `${num(n)} tocchi` }), el('p', { class: 'vv-chiave' }, tanti ? `colorati i tocchi ogni ${ogni} test finiti` : 'un flacone colorato per ogni tocco')),
      coda: X.daTest.length > 0 && Dettagli('Da quale risultato', () => Provenienze({ moto, chiave: 'da-test', righe: X.daTest.map((x) => ({ nome: nome(x.k), v: x.v })) })) });
  }
  function Guasti(X) {
    const g = X.guasti, tot = g.reduce((t, x) => t + x.v, 0);
    return Riquadro({ titolo: 'Errori nelle pagine', icona: 'attenzione', passo: 'p12', tinta: 'velo', che: CHE.guasti, disegno: Cerotto(), frase: !g.length ? 'Nel periodo nessuno ha visto un errore sulle pagine del sito.' : tot === 1 ? 'Un errore visto, una volta sola.' : `${num(tot)} errori visti, ${g.length === 1 ? 'sempre lo stesso' : `di ${num(g.length)} tipi diversi`}.` },
      g.length > 0 && Dettagli('Quali errori', () => Provenienze({ moto, chiave: 'guasti', righe: g.slice(0, 15).map((x) => ({ nome: x.k, v: x.v })) })));
  }
  return (X) => [Cima(X), el('div', { class: 'vv-schede vv-ferme' }, Iniziano(X), Finiscono(X), Smettono(X), Durano(X), Esce(X), Toccano(X), Guasti(X)), ChiContiamo(X, 'test')].filter(Boolean);
}
