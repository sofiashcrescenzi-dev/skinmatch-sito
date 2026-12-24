// LE PROVE DELL'INTEGRAZIONE NEL MOTORE (13/12/2026): S4, S5, S6 e S7 di strategia/integrazione-e-test-2026-12-13.md.
// Uso: npx tsx scripts/prova-integrazione.ts  (la lancia anche `npm run prove`, prove/integrazione.test.mjs)
//
// Prima con gli interruttori come sono nel sito (dal 13/12/2026 sera S5 e S7 accesi; S5 si spegne a mano per provare lo spento), poi con i dati interi e gli interruttori accesi, come
// sarà dopo il sì di Sofia e Federico. I prodotti di S2 e S7 non sono ancora nel catalogo: un passaggio senza prodotto
// conta come aperto se è fra i «vuoti».
import { TEST, TEST_TUTTO, BIOTIPI_TUTTI, type Percorso } from '../src/lib/dati';
import { consiglia, domandeDi, usaDati, type Risposte, type Risultato } from '../src/lib/motore';
import { BISOGNI_TUTTI, serveA } from '../src/lib/integratori';
import { prova, INTERRUTTORI } from '../src/lib/interruttori';
import { testDaContare } from '../src/lib/eventi';
import { SANITARIE } from '../src/lib/conto';

let falliti = 0;
const ok = (nome: string, cond: boolean, dettaglio = '') => {
  console.log(`${cond ? '  ✓' : '  ✗'} ${nome}${!cond && dettaglio ? ` (${dettaglio})` : ''}`);
  if (!cond) falliti++;
};
const percorso = (id: string): Percorso => TEST.percorsi.find((p) => p.id === id)!;
// la prima risposta a ogni domanda, come i guardiani; poi le risposte del caso
const base = (): Risposte => Object.fromEntries(TEST_TUTTO.domande.filter((d) => !d.interruttore).map((d) => [d.id, d.multipla ? [d.opzioni[0].id] : d.opzioni[0].id]));
const con = (r: Risposte) => ({ ...base(), int_obiettivo: ['nessuno'], ...r });
const integ = (r: Risultato) => r.aree.find((a) => a.area === 'integrazione')!;
const aperti = (r: Risultato) => { const a = integ(r); return [...a.passaggi.map((x) => x.passaggio.id), ...a.vuoti.map((x) => x.id)]; };
const prodottiInteg = (r: Risultato) => integ(r).passaggi.flatMap((x) => [x.consigliato, x.alternativa].filter(Boolean)).map((s) => s!);
const domande = (pid: string, r: Risposte) => domandeDi(percorso(pid), r).map((d) => d.id);

// le frasi ammesse: l'indicazione principale del bisogno o una di quelle autorizzate dei suoi attivi
const ammesse = (chiave: string) => { const b = BISOGNI_TUTTI.find((x) => x.chiave === chiave)!; return [b.principale, ...b.autorizzati.map((a) => a.indicazione)].filter(Boolean) as string[]; };
function frasiGiuste(r: Risultato, caso: string) {
  for (const ps of integ(r).passaggi) {
    for (const s of [ps.consigliato, ps.alternativa].filter(Boolean)) {
      const p = s!.perche;
      ok(`${caso}: ${ps.passaggio.id} senza «aiuta a»`, !p.some((x) => /^aiuta a/.test(x)), p.join(' | '));
      const claim = p.filter((x) => /contribuisc|necessari/.test(x));
      ok(`${caso}: ${ps.passaggio.id} solo frasi del regolamento`, claim.every((x) => ammesse(ps.passaggio.con_bisogno!).some((a) => x.endsWith(a) || x === a)), claim.join(' | '));
      ok(`${caso}: ${ps.passaggio.id} prodotti del suo bisogno`, serveA(s!.prodotto, ps.passaggio.con_bisogno!), s!.prodotto.id);
    }
  }
}

console.log('Interruttori come nel sito (accesi il 13/12/2026 col sì di Sofia e Federico)');
ok('S5 e S7 accesi', INTERRUTTORI['s5-non-esiste'] && INTERRUTTORI['s7-ferro'] && INTERRUTTORI['s7-ossa']);
ok('le domande accese ci sono', TEST.domande.some((d) => d.id === 'ferro_analisi') && TEST.domande.some((d) => d.id === 'ossa_medico'));
ok('i passaggi accesi ci sono', TEST.passaggi.some((x) => x.id === 'ferro') && TEST.passaggi.some((x) => x.id === 'ossa'));
{
  const r = con({ stanchezza: 'scarica', genere: 'donna', eta: '55-piu', menopausa: 'si' });
  ok('le domande sul ferro e sulle ossa si fanno quando servono', domande('integrazione', r).some((d) => ['ferro_analisi', 'ossa_medico'].includes(d)));
}

console.log('S6: ogni scelta conta, al massimo tre');
{
  const r = consiglia(percorso('integrazione'), con({ int_obiettivo: ['capelli', 'unghie', 'sole'] }));
  const a = aperti(r);
  ok('capelli, unghie e sole aperti', ['int-capelli', 'int-unghie', 'int-sole'].every((x) => a.includes(x)), a.join(', '));
  frasiGiuste(r, 'tre scelte');
  const r2 = consiglia(percorso('integrazione'), con({ int_obiettivo: ['capelli', 'pelle-secca', 'tono', 'imperfezioni'], sonno: 'addormentarsi', stress: 'spesso', pesce: 'mai' }));
  ok('mai più di tre integratori', aperti(r2).length <= 3, aperti(r2).join(', '));
  const r3 = consiglia(percorso('integrazione'), con({ int_obiettivo: ['nessuno'] }));
  ok('«no, va bene così» non apre niente', !aperti(r3).some((x) => x.startsWith('int-')));
  const nessuno = TEST.domande.find((d) => d.id === 'int_obiettivo')!.opzioni.find((o) => o.id === 'nessuno');
  ok('«no, va bene così» esclude le altre', nessuno?.esclusiva === true);
  const r4 = consiglia(percorso('integrazione'), con({ int_obiettivo: ['tono', 'imperfezioni'] }));
  ok('due scelte, due passaggi', ['int-tono', 'int-imperfezioni'].every((x) => aperti(r4).includes(x)), aperti(r4).join(', '));
  frasiGiuste(r4, 'tono e imperfezioni');
  ok('il biotipo della prima scelta per priorità', integ(r4).biotipo?.id === 'tono-collagene', integ(r4).biotipo?.id);
}

console.log('S4: la caduta del test cute');
{
  const acuta = consiglia(percorso('completo'), con({ caduta: 'acuta' }));
  ok('caduta acuta: integratore per i capelli', aperti(acuta).includes('int-capelli'), aperti(acuta).join(', '));
  ok('caduta acuta: biotipo «integratori per capelli»', integ(acuta).biotipo?.id === 'sostegno-capelli', integ(acuta).biotipo?.id);
  frasiGiuste(acuta, 'caduta acuta');
  const mesi = consiglia(percorso('completo'), con({ caduta: 'progressiva' }));
  ok('caduta da mesi: integratore e consiglio del dermatologo', aperti(mesi).includes('int-capelli') && mesi.limiti.some((l) => l.id === 'diradamento'));
  const chiazze = consiglia(percorso('completo'), con({ caduta: 'chiazze', int_obiettivo: ['capelli'] }));
  ok('a chiazze: niente integratore, anche se chiesto', !aperti(chiazze).includes('int-capelli'), aperti(chiazze).join(', '));
  ok('a chiazze: il consiglio del medico', chiazze.limiti.some((l) => l.id === 'chiazze'));
  ok('a chiazze: niente biotipo per i capelli', integ(chiazze).biotipo?.id !== 'sostegno-capelli');
  const normale = consiglia(percorso('completo'), con({ caduta: 'normale' }));
  ok('senza caduta: niente integratore per i capelli', !aperti(normale).includes('int-capelli'));
  const incinta = consiglia(percorso('completo'), con({ caduta: 'acuta', genere: 'donna', gravidanza: 'si' }));
  ok('in gravidanza: nessun integratore', !aperti(incinta).length);
  const cute = consiglia(percorso('cute'), con({ caduta: 'acuta' }));
  ok('test cute: l\'integrazione arriva con S1, non ora', !cute.aree.some((a) => a.area === 'integrazione'));
}

console.log('S5 spento (prova)');
prova('s5-non-esiste', false);
{
  const r = consiglia(percorso('completo'), con({ forfora: 'secca', macchie: 'molte', rossore: 'sempre' }));
  ok('nessuna frase del «non esiste» con l\'interruttore spento', !integ(r).nonEsiste?.length);
}
prova('s5-non-esiste', true);

console.log('Le risposte sulla salute restano nel telefono');
ok('non si contano', !testDaContare(['ferro'], { ferro_analisi: 'bassi', ossa_medico: 'si', sonno: 'bene' }).r.some((x) => /ferro|ossa/.test(x)));
ok('non vanno nell\'account', SANITARIE.has('ferro_analisi') && SANITARIE.has('ossa_medico'));

// ── con gli interruttori accesi: i dati interi, come dopo il sì ─────────────────────────────────────────────────────
console.log('Interruttori accesi (prova)');
for (const id of ['s5-non-esiste', 's7-ferro', 's7-ossa']) prova(id, true);
usaDati(TEST_TUTTO, BIOTIPI_TUTTI);
const pT = (id: string) => TEST_TUTTO.percorsi.find((p) => p.id === id)!;
const domT = (pid: string, r: Risposte) => domandeDi(pT(pid), r).map((d) => d.id);

console.log('S7: il ferro');
{
  ok('con energia piena non si chiede', !domT('integrazione', con({ stanchezza: 'piena' })).includes('ferro_analisi'));
  ok('con un calo si chiede', domT('integrazione', con({ stanchezza: 'calo' })).includes('ferro_analisi'));
  const bassi = consiglia(pT('integrazione'), con({ stanchezza: 'scarica', ferro_analisi: 'bassi' }));
  ok('analisi basse: si apre il ferro', aperti(bassi).includes('ferro'), aperti(bassi).join(', '));
  ok('analisi basse: biotipo ferro', integ(bassi).biotipo?.id === 'ferro', integ(bassi).biotipo?.id);
  frasiGiuste(bassi, 'ferro');
  const norma = consiglia(pT('integrazione'), con({ stanchezza: 'scarica', ferro_analisi: 'norma' }));
  ok('analisi nella norma: niente ferro, la stanchezza resta', !aperti(norma).includes('ferro') && aperti(norma).includes('energia'));
  const senza = consiglia(pT('integrazione'), con({ stanchezza: 'scarica', ferro_analisi: 'no', raffreddori: 'spesso', frutta: 'poche' }));
  ok('senza analisi: niente ferro e il consiglio di farle', !aperti(senza).includes('ferro') && senza.limiti.some((l) => l.id === 'ferro-analisi'));
  ok('senza analisi: nessun prodotto col ferro, nemmeno per altro', !prodottiInteg(senza).some((s) => s.prodotto.scheda?.attivi.some((a) => a.nome === 'ferro')));
  const incinta = consiglia(pT('integrazione'), con({ genere: 'donna', stanchezza: 'scarica', ferro_analisi: 'bassi', gravidanza: 'si' }));
  ok('in gravidanza: niente ferro', !aperti(incinta).includes('ferro'));
}

console.log('S7: calcio e vitamina D');
{
  const donna = { genere: 'donna', eta: '55-piu', menopausa: 'si', aperto: 'quasi-mai' };
  ok('donna di 55 anni in menopausa: si chiede', domT('integrazione', con(donna)).includes('ossa_medico'));
  ok('donna di 45-54 in menopausa: si chiede', domT('integrazione', con({ ...donna, eta: '45-54' })).includes('ossa_medico'));
  ok('donna di 35-44 in menopausa: non si chiede', !domT('integrazione', con({ ...donna, eta: '35-44' })).includes('ossa_medico'));
  ok('uomo di 55 anni: non si chiede', !domT('integrazione', con({ ...donna, genere: 'uomo' })).includes('ossa_medico'));
  ok('anche nel test completo', domT('completo', con(donna)).includes('ossa_medico'));
  const no = consiglia(pT('integrazione'), con({ ...donna, ossa_medico: 'no' }));
  ok('nessuna diagnosi: calcio e vitamina D', aperti(no).includes('ossa'), aperti(no).join(', '));
  ok('al posto della vitamina D da sola', !aperti(no).includes('vitamina-d'));
  frasiGiuste(no, 'ossa');
  for (const risposta of ['si', 'non-so']) {
    const r = consiglia(pT('integrazione'), con({ ...donna, ossa_medico: risposta, raffreddori: 'spesso', frutta: 'poche' }));
    ok(`«${risposta}»: niente calcio né vitamina D`, !aperti(r).some((x) => ['ossa', 'vitamina-d'].includes(x)), aperti(r).join(', '));
    ok(`«${risposta}»: il consiglio del medico`, r.limiti.some((l) => l.id.startsWith('ossa-')));
    ok(`«${risposta}»: nessun prodotto con calcio o vitamina D`, !prodottiInteg(r).some((s) => s.prodotto.scheda?.attivi.some((a) => ['calcio', 'vitamina D'].includes(a.nome))));
    ok(`«${risposta}»: il biotipo non è la vitamina D`, integ(r).biotipo?.id !== 'vitamina-d', integ(r).biotipo?.id);
  }
}

console.log('S5 acceso');
{
  const r = consiglia(pT('completo'), con({ forfora: 'secca', macchie: 'qualcuna', rossore: 'sempre' }));
  const n = (integ(r).nonEsiste || []).map((x) => x.id);
  ok('forfora, rossori e macchie', ['forfora', 'rossori', 'macchie'].every((x) => n.includes(x)), n.join(', '));
  const r2 = consiglia(pT('completo'), con({}));
  ok('senza quei problemi, niente frasi', !(integ(r2).nonEsiste || []).length);
}

prova('s5-non-esiste', true); prova('s7-ferro', true); prova('s7-ossa', true);
usaDati();
console.log(falliti ? `\n${falliti} prove fallite` : '\nTutte le prove passano');
process.exit(falliti ? 1 : 0);
