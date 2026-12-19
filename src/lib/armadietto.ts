// L'ARMADIETTO, LATO PAGINA (19/12/2026, abbonamento in prova, solo in integration): quello che si dice di un prodotto
// scansionato, la routine da quello che hai, il consiglio col meteo, il cambio di stagione, l'anno di pelle e le scadenze.
//
// ⚠️ «L'IA LEGGE, LE NOSTRE REGOLE DECIDONO». Qui non si inventa niente: un prodotto del catalogo porta la sua scheda; uno
// letto dallo scan porta l'analisi di worker/regole-inci.js (le stesse regole del catalogo). La compatibilità con la pelle
// viene dal motore del test (giudica in motore.ts), coi «perché» già approvati. Le frasi nuove stanno tutte in
// src/data/abbonamento-testi.json e aspettano la revisione di Sofia (admin › Revisioni di integration).
// ⚠️ Niente dati sanitari: dall'armadietto non si deduce nessuna condizione della pelle; la pelle è quella del test salvato.
import { PRODOTTI, prodottoPerId, type Prodotto } from './catalogo';
import { TEST, BIOTIPI, percorsoPerId } from './dati';
import { giudica, consiglia, aiutaA, profiloDi, domandeDi, type Giudizio, type Risposte } from './motore';
import { scegliNegozi, type Carrello } from './offerte';
import TESTI from '@/data/abbonamento-testi.json';

// ——— i tipi che arrivano da worker/armadietto.js ———
export type Analisi = {
  passaggio: string; integratore?: boolean; attivi: { nome: string; perc: number | null }[]; inTraccia: string[]; forza?: number; momento?: string;
  fotosensibilizzante?: boolean; bisogni: string[]; concerns: string[]; skinTypes: string[] | null; sensitiveSafe?: boolean | null; texture?: string | null;
  profumo?: boolean | null; alcol?: boolean | null; oli_essenziali?: boolean | null; inciIntero: boolean; retinoidi?: boolean; acidi?: boolean;
};
export type Letto = { id: number; ean: string | null; marca: string | null; nome: string; pao_mesi: number | null; fonte: string; prodotto: string | null; inci: string[]; analisi: Analisi | null };
export type Riga = {
  id: number; prodotto: string | null; letto: Letto | null; nome: string; aperto_il: string | null; pao_mesi: number | null; pao_fonte: string | null;
  finito_il: string | null; prezzo_pagato: number | null; prezzo_migliore: number | null; prezzo_alto: number | null; aggiunto_il: string;
};
export type Meteo = { scenario: string | null; temperatura: number; percepita: number | null; umidita: number; vento: number; uv: number | null; cielo: string | null; fonte: string; prova: boolean; attribuzione: string | null; citta?: string | null };

// ——— i testi nuovi, coi segnaposto ———
type Gruppo = 'scan' | 'routine' | 'meteo' | 'stagione' | 'anno' | 'scadenze';
const G = Object.fromEntries(TESTI.gruppi.map((g) => [g.id, g.testi as unknown as Record<string, string>])) as Record<Gruppo, Record<string, string>>;
export function testo(g: Gruppo, k: string, v: Record<string, string | number> = {}): string {
  const t = G[g]?.[k];
  if (!t) return '';
  return t.replace(/\{(\w+)\}/g, (_, x) => (x in v ? String(v[x]) : `{${x}}`));
}
export const TESTI_DA_RIVEDERE = TESTI.gruppi.map((g) => ({ id: g.id, titolo: g.titolo, testi: g.testi as unknown as Record<string, string> }));
export const VERSIONE_TESTI = TESTI.versione;

// ——— un prodotto, del catalogo o letto, nella stessa forma ———
const CATEGORIA: Record<string, string> = {
  detergente: 'detergenti', 'struccante occhi': 'detergenti', tonico: 'sieri', siero: 'sieri', esfoliante: 'attivi', crema: 'creme', spf: 'creme',
  shampoo: 'shampoo', 'trattamento cute': 'capelli', 'balsamo e maschera capelli': 'capelli', barba: 'barba', integratore: 'integratori', cerotti: 'cerotti',
  maschera: 'maschere', 'contorno occhi': 'occhi', 'ciglia e sopracciglia': 'occhi',
};
const RETINOIDI = new Set(['retinolo', 'retinale', 'retinoide estere']);
const ACIDI = new Set(['acido glicolico', 'acido lattico', 'acido mandelico', 'acido salicilico', 'PHA', 'LHA']);
export type Info = {
  chiave: string; nome: string; immagine: string | null; passaggio: string; categoria: string; momento: string; attivi: { nome: string; perc: number | null }[];
  forza: number; fotosensibilizzante: boolean; skinTypes: string[]; concerns: string[]; senza: string[]; con: string[]; inTraccia: string[];
  texture: string | null; inci: boolean; intero: boolean; catalogo: Prodotto | null; retinoidi: boolean; acidi: boolean; viso: boolean;
};
const VISO = new Set(['detergente', 'struccante occhi', 'tonico', 'siero', 'esfoliante', 'crema', 'spf', 'maschera', 'contorno occhi']);

export function infoDaProdotto(p: Prodotto): Info {
  const sc = p.scheda;
  const attivi = sc?.attivi || [];
  const nomi = new Set(attivi.map((a) => a.nome));
  const passaggio = sc?.passaggio || 'crema';
  return {
    chiave: `c:${p.id}`, nome: `${p.brand} ${p.name}`, immagine: p.image || null, passaggio, categoria: p.category, momento: sc?.momento || 'mattina e sera', attivi,
    forza: sc?.forza || 1, fotosensibilizzante: !!sc?.fotosensibilizzante, skinTypes: p.skinTypes || [], concerns: p.concerns || [], senza: sc?.senza || [],
    con: sc?.con || [], inTraccia: [], texture: sc?.texture || null, inci: !!sc?.inci, intero: (sc?.senza?.length || 0) + (sc?.con?.length || 0) === 3,
    catalogo: p, retinoidi: [...nomi].some((x) => RETINOIDI.has(x)), acidi: [...nomi].some((x) => ACIDI.has(x)), viso: VISO.has(passaggio),
  };
}

// marca e nome senza ripetere la marca («Nivea Creme», non «Nivea Nivea Creme»); gemella di worker/armadietto-regole.js
const piano = (x: string | null | undefined) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function nomeIntero(marca: string | null | undefined, nome: string | null | undefined): string {
  const m = String(marca || '').trim(), n = String(nome || '').trim();
  return !m ? n : piano(n) === piano(m) || piano(n).startsWith(piano(m) + ' ') ? n : `${m} ${n}`.trim();
}

export function infoDaLetto(l: Letto): Info | null {
  if (l.prodotto) { const p = prodottoPerId(l.prodotto); if (p) return infoDaProdotto(p); }
  const a = l.analisi;
  if (!a) return null;
  const tre = (k: 'profumo' | 'alcol' | 'oli_essenziali') => a[k];
  return {
    chiave: `l:${l.id}`, nome: nomeIntero(l.marca, l.nome), immagine: null, passaggio: a.passaggio, categoria: CATEGORIA[a.passaggio] || 'creme',
    momento: a.momento || 'mattina e sera', attivi: a.attivi, forza: a.forza || 1, fotosensibilizzante: !!a.fotosensibilizzante, skinTypes: a.skinTypes || [],
    concerns: a.concerns || [], senza: (['profumo', 'alcol', 'oli_essenziali'] as const).filter((k) => tre(k) === false),
    con: (['profumo', 'alcol', 'oli_essenziali'] as const).filter((k) => tre(k) === true), inTraccia: a.inTraccia || [], texture: a.texture || null,
    inci: l.inci.length > 0, intero: a.inciIntero, catalogo: null, retinoidi: !!a.retinoidi, acidi: !!a.acidi, viso: VISO.has(a.passaggio),
  };
}

export function infoDaRiga(r: Riga): Info | null {
  if (r.prodotto) { const p = prodottoPerId(r.prodotto); return p ? infoDaProdotto(p) : null; }
  return r.letto ? infoDaLetto(r.letto) : null;
}

// un prodotto letto dallo scan, nella forma che il motore conosce (per giudica): solo i campi che il motore legge
function comeProdotto(i: Info): Prodotto {
  return {
    id: i.chiave, name: i.nome, brand: '', gender: 'unisex', category: i.categoria as Prodotto['category'], tier: 'top', korean: false, price: 0,
    description: '', affiliateUrl: '#', skinTypes: i.skinTypes as Prodotto['skinTypes'], concerns: i.concerns as Prodotto['concerns'], tag: [],
    sensitiveSafe: i.catalogo?.sensitiveSafe ?? undefined,
    scheda: { passaggio: i.passaggio, momento: i.momento, forza: i.forza, fotosensibilizzante: i.fotosensibilizzante, texture: i.texture,
      profumo: i.con.includes('profumo') ? true : i.senza.includes('profumo') ? false : null, attivi: i.attivi, inci: i.inci, completezza: 0,
      senza: i.senza as never, con: i.con as never },
  } as Prodotto;
}

// ——— quando si usa: i «quando» già approvati dei passaggi del test (test.json) ———
const QUANDO = Object.fromEntries(TEST.passaggi.filter((p) => p.area === 'pelle').map((p) => [p.id, (p as { quando?: string }).quando || '']));
export function quandoDi(i: Info): string {
  if (i.passaggio === 'spf') return QUANDO.spf || 'ogni mattina';
  if (i.momento === 'sera' && (i.retinoidi || i.acidi)) return QUANDO.sera || 'la sera';
  if (i.passaggio === 'esfoliante') return QUANDO.sera || 'la sera';
  if (i.passaggio === 'maschera') return testo('routine', 'a-settimana');
  if (i.passaggio === 'detergente') return QUANDO.detergente || 'mattina e sera';
  return i.momento === 'mattina' ? 'la mattina' : i.momento === 'sera' ? 'la sera' : 'mattina e sera';
}

// ——— la pelle del test salvato e il giudizio su un prodotto ———
export type Pelle = { risposte: Risposte; biotipo: string | null; titolo: string | null } | null;
export function giudizio(i: Info, pelle: Pelle): (Giudizio & { motivi: string[] }) | null {
  const percorso = percorsoPerId('viso');
  if (!pelle || !percorso || !i.viso) return null;
  const g = giudica(i.catalogo || comeProdotto(i), percorso, pelle.risposte);
  return { ...g, motivi: g.fuori.map((k) => testo('scan', k)).filter(Boolean) };
}

// i prodotti che il motore consiglia per la pelle del test, passaggio per passaggio (per quello che manca)
export function consigliatiPer(pelle: Pelle): Record<string, Prodotto> {
  const percorso = percorsoPerId('viso');
  if (!pelle || !percorso) return {};
  try {
    const r = consiglia(percorso, pelle.risposte);
    const out: Record<string, Prodotto> = {};
    for (const a of r.aree) for (const s of a.passaggi) out[s.passaggio.id] ||= s.consigliato.prodotto;
    return out;
  } catch { return {}; }
}

// ——— la routine da quello che hai ———
const ORDINE: Record<string, number> = { detergente: 1, 'struccante occhi': 1, tonico: 2, siero: 3, esfoliante: 3, 'contorno occhi': 4, crema: 5, spf: 6 };
export type VoceRoutine = { info: Info; quando: string };
export type Routine = { mattina: VoceRoutine[]; sera: VoceRoutine[]; settimana: VoceRoutine[]; avvisi: string[]; manca: { testo: string; prodotto: Prodotto | null }[]; fuori: string[] };

export function routineDa(infos: Info[], pelle: Pelle, consigliati: Record<string, Prodotto> = {}): Routine {
  const viso = infos.filter((i) => i.viso);
  const fuori = infos.filter((i) => !i.viso).map((i) => i.nome);
  const mattina: VoceRoutine[] = [], sera: VoceRoutine[] = [], settimana: VoceRoutine[] = [];
  for (const i of viso) {
    const v = { info: i, quando: quandoDi(i) };
    if (i.passaggio === 'maschera') { settimana.push(v); continue; }
    if (i.momento !== 'sera') mattina.push(v);
    if (i.momento !== 'mattina' && i.passaggio !== 'spf') sera.push(v);
  }
  const ordina = (l: VoceRoutine[]) => l.sort((a, b) => (ORDINE[a.info.passaggio] ?? 5) - (ORDINE[b.info.passaggio] ?? 5));
  ordina(mattina); ordina(sera);
  const avvisi: string[] = [];
  // la sera: un retinoide e un acido in due prodotti diversi, o due esfolianti
  const ret = sera.filter((v) => v.info.retinoidi), ac = sera.filter((v) => v.info.acidi);
  const coppia = ret.flatMap((r) => ac.filter((a) => a.info.chiave !== r.info.chiave).map((a) => [r, a] as const))[0];
  if (coppia) avvisi.push(testo('routine', 'retinoidi-acidi', { a: coppia[0].info.nome, b: coppia[1].info.nome }));
  else if (ac.length >= 2) avvisi.push(testo('routine', 'due-acidi', { a: ac[0].info.nome, b: ac[1].info.nome }));
  // i doppioni: lo stesso passaggio nello stesso momento (la mattina o la sera)
  const visti = new Set<string>();
  for (const [lista] of [[mattina], [sera]] as const) {
    const per = new Map<string, VoceRoutine[]>();
    for (const v of lista) per.set(v.info.passaggio, [...(per.get(v.info.passaggio) || []), v]);
    for (const [, l] of per) {
      if (l.length < 2) continue;
      const k = l.map((v) => v.info.chiave).sort().join('|');
      if (visti.has(k)) continue;
      visti.add(k);
      // tutti, non solo i primi due: «A, B e C fanno lo stesso passaggio…»
      const nomi = l.map((v) => v.info.nome);
      avvisi.push(testo('routine', 'doppione', { a: nomi.slice(0, -1).join(', '), b: nomi[nomi.length - 1] }));
    }
  }
  // cosa manca davvero: detergente, crema, protezione solare; poi il bisogno principale del test
  const ha = (pas: string) => viso.some((i) => i.passaggio === pas);
  const manca: Routine['manca'] = [];
  if (!ha('detergente')) manca.push({ testo: testo('routine', 'manca-detergente'), prodotto: consigliati.detergente || null });
  if (!ha('crema')) manca.push({ testo: testo('routine', 'manca-crema'), prodotto: consigliati.crema || null });
  if (!ha('spf')) {
    const fs = viso.find((i) => i.fotosensibilizzante);
    manca.push({ testo: fs ? testo('routine', 'manca-spf-urgente', { prodotto: fs.nome }) : testo('routine', 'manca-spf'), prodotto: consigliati.spf || null });
    if (fs) manca.unshift(manca.pop()!);
  }
  // l'obiettivo come lo legge il motore (la risposta «imperfezioni» vale il bisogno «acne-sebo»)
  const percorso = percorsoPerId('viso');
  const obiettivo = pelle && percorso ? String(profiloDi(pelle.risposte, domandeDi(percorso, pelle.risposte)).scelte.obiettivo || '') : '';
  if (obiettivo && aiutaA(obiettivo) && !viso.some((i) => i.concerns.includes(obiettivo))) {
    const p = Object.values(consigliati).find((x) => (x.concerns || []).includes(obiettivo as never)) || null;
    if (p) manca.push({ testo: testo('routine', 'manca-bisogno', { aiuta: aiutaA(obiettivo)!, prodotto: `${p.brand} ${p.name}` }), prodotto: p });
  }
  return { mattina, sera, settimana, avvisi, manca, fuori };
}

// ——— dove comprare: il prezzo migliore e il carrello col minor numero di negozi (src/lib/offerte.ts) ———
export function carrelloDi(infos: Info[]): Carrello | null {
  const nostri = [...new Map(infos.filter((i) => i.catalogo).map((i) => [i.catalogo!.id, i.catalogo!])).values()];
  return nostri.length ? scegliNegozi(nostri) : null;
}

// ——— il consiglio col meteo ———
const RICCA = new Set(['crema ricca', 'balsamo', 'olio']);
const LEGGERA = new Set(['gel', 'fluido', 'gel-crema', 'lozione', 'latte', 'mousse']);
const barriera = (i: Info) => i.concerns.includes('barriera-cutanea') || i.attivi.some((a) => ['ceramidi', 'urea'].includes(a.nome));
export type Consiglio = { testo: string; prodotto: string | null; catalogo: Prodotto | null; dalCatalogo: boolean; tipo: string };

// dal catalogo, quando l'armadietto non ha niente di adatto: prima quello che il test consiglia, poi il più completo
function dalCatalogo(filtro: (p: Prodotto) => boolean, pelle: Pelle, consigliati: Record<string, Prodotto>): Prodotto | null {
  const c = Object.values(consigliati).find(filtro);
  if (c) return c;
  const tipi = new Set<string>(BIOTIPI.find((b) => b.id === pelle?.biotipo)?.bisogni.pelle || []);
  // come per l'armadietto: niente di quello che il giudizio segna «da rivedere» (le cose da evitare del test comprese)
  return PRODOTTI.filter((p) => !p.fuoriTest && filtro(p) && (!tipi.size || (p.skinTypes || []).some((t) => tipi.has(t))))
    .sort((a, b) => (b.scheda?.valore || 0) - (a.scheda?.valore || 0))
    .find((p) => !giudizio(infoDaProdotto(p), pelle)?.fuori.length) || null;
}

export function consiglioMeteo(m: Meteo | null, infos: Info[], pelle: Pelle, consigliati: Record<string, Prodotto> = {}): Consiglio[] {
  if (!m) return [];
  // una regola per concetto: quello che il giudizio segna «da rivedere per la tua pelle» non diventa «congeniale» col meteo
  const viso = infos.filter((i) => i.viso && !(giudizio(i, pelle)?.fuori.length));
  const out: Consiglio[] = [];
  const freddo = m.temperatura <= 7 || (m.percepita != null && m.percepita <= 4);
  const vento = m.vento >= 35;
  const caldo = m.temperatura >= 27;
  const umido = m.umidita >= 85 && m.temperatura >= 18;
  const conCrema = (filtro: (i: Info) => boolean, filtroCat: (p: Prodotto) => boolean, tipo: string, k: string) => {
    const mio = viso.find((i) => ['crema', 'contorno occhi', 'siero'].includes(i.passaggio) && filtro(i));
    if (mio) { out.push({ testo: testo('meteo', k, { prodotto: mio.nome }), prodotto: mio.nome, catalogo: mio.catalogo, dalCatalogo: false, tipo }); return; }
    const p = dalCatalogo((x) => x.scheda?.passaggio === 'crema' && filtroCat(x), pelle, consigliati);
    if (p) out.push({ testo: testo('meteo', k, { prodotto: `${p.brand} ${p.name}` }), prodotto: `${p.brand} ${p.name}`, catalogo: p, dalCatalogo: true, tipo });
  };
  if (freddo || vento) {
    const ricca = viso.find((i) => i.passaggio === 'crema' && i.texture && RICCA.has(i.texture));
    if (ricca) out.push({ testo: testo('meteo', vento && !freddo ? 'vento' : 'freddo', { prodotto: ricca.nome }), prodotto: ricca.nome, catalogo: ricca.catalogo, dalCatalogo: false, tipo: 'freddo' });
    else {
      // prima chi aiuta la barriera (e la frase lo dice), poi una crema ricca (e la frase parla della texture)
      conCrema(barriera, (p) => (p.concerns || []).includes('barriera-cutanea'), 'freddo', vento && !freddo ? 'vento' : 'freddo-barriera');
      if (!out.length) conCrema(() => false, (p) => RICCA.has(p.scheda?.texture || ''), 'freddo', vento && !freddo ? 'vento' : 'freddo');
    }
  } else if (caldo || umido) {
    conCrema((i) => !!i.texture && LEGGERA.has(i.texture), (p) => LEGGERA.has(p.scheda?.texture || ''), 'caldo', caldo ? 'caldo' : 'umido');
  }
  if ((m.uv ?? 0) >= 6) {
    // la protezione solare che hai si usa comunque: col sole forte viene prima delle preferenze
    const spf = infos.find((i) => i.viso && i.passaggio === 'spf');
    if (spf) out.push({ testo: testo('meteo', 'sole', { uv: m.uv!, prodotto: spf.nome }), prodotto: spf.nome, catalogo: spf.catalogo, dalCatalogo: false, tipo: 'sole' });
    else {
      const p = dalCatalogo((x) => x.scheda?.passaggio === 'spf', pelle, consigliati);
      if (p) out.push({ testo: testo('meteo', 'sole-senza-spf', { uv: m.uv!, prodotto: `${p.brand} ${p.name}` }), prodotto: `${p.brand} ${p.name}`, catalogo: p, dalCatalogo: true, tipo: 'sole' });
    }
  }
  if (!out.length) out.push({ testo: testo('meteo', 'niente'), prodotto: null, catalogo: null, dalCatalogo: false, tipo: 'niente' });
  return out;
}

// ——— il cambio di stagione: due volte all'anno, verso il caldo (21 marzo) e verso il freddo (22 settembre) ———
export const giorno = (d: Date) => d.toISOString().slice(0, 10);
const traGiorni = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export function cambioDiStagione(oggi: string) {
  const anno = Number(oggi.slice(0, 4));
  const date = [`${anno - 1}-09-22`, `${anno}-03-21`, `${anno}-09-22`, `${anno + 1}-03-21`];
  // il controllo vale da dieci giorni prima a trenta giorni dopo il cambio
  const vicino = date.find((d) => { const x = traGiorni(d, oggi); return x >= -10 && x <= 30; });
  const prossimo = date.find((d) => d > oggi)!;
  const d = vicino || prossimo;
  return { verso: d.endsWith('-09-22') ? 'freddo' as const : 'caldo' as const, data: d, attivo: !!vicino, prossimo };
}
export function controlloDiStagione(oggi: string, infos: Info[], pelle: Pelle, consigliati: Record<string, Prodotto> = {}) {
  const s = cambioDiStagione(oggi);
  if (!s.attivo) return { ...s, titolo: null, righe: [] as { testo: string; prodotto: Prodotto | null }[] };
  const viso = infos.filter((i) => i.viso);
  const righe: { testo: string; prodotto: Prodotto | null }[] = [];
  const spf = viso.find((i) => i.passaggio === 'spf');
  const fs = viso.filter((i) => i.fotosensibilizzante);
  if (s.verso === 'freddo') {
    if (!viso.some((i) => i.passaggio === 'crema' && ((i.texture && RICCA.has(i.texture)) || barriera(i)))) {
      const p = dalCatalogo((x) => x.scheda?.passaggio === 'crema' && (RICCA.has(x.scheda?.texture || '') || (x.concerns || []).includes('barriera-cutanea')), pelle, consigliati);
      if (p) righe.push({ testo: testo('stagione', 'freddo-ricca', { prodotto: `${p.brand} ${p.name}` }), prodotto: p });
    }
    if (spf) righe.push({ testo: testo('stagione', 'freddo-spf'), prodotto: null });
    for (const i of fs.slice(0, 2)) righe.push({ testo: testo('stagione', 'freddo-attivi', { prodotto: i.nome }), prodotto: null });
  } else {
    if (!spf) {
      const p = dalCatalogo((x) => x.scheda?.passaggio === 'spf', pelle, consigliati);
      righe.push({ testo: testo('stagione', 'caldo-spf', { prodotto: p ? `${p.brand} ${p.name}` : 'una protezione solare' }), prodotto: p });
    }
    for (const i of viso.filter((x) => x.passaggio === 'crema' && x.texture && RICCA.has(x.texture)).slice(0, 2)) righe.push({ testo: testo('stagione', 'caldo-ricca', { prodotto: i.nome }), prodotto: null });
    for (const i of fs.slice(0, 2)) righe.push({ testo: testo('stagione', 'caldo-attivi', { prodotto: i.nome }), prodotto: null });
  }
  if (!righe.length) righe.push({ testo: testo('stagione', 'tutto-ok'), prodotto: null });
  return { ...s, titolo: testo('stagione', s.verso === 'freddo' ? 'freddo-titolo' : 'caldo-titolo'), righe };
}

// ——— il tuo anno di pelle: solo dati veri; quello che manca non si mostra ———
const NOMI_PASSAGGIO: Record<string, string> = { detergente: 'il detergente', siero: 'il siero', crema: 'la crema', spf: 'la protezione solare', esfoliante: 'l\'esfoliante', tonico: 'il tonico', 'contorno occhi': 'il contorno occhi', maschera: 'la maschera' };
export function annoDiPelle(righe: Riga[], anno: number) {
  const a = String(anno);
  const dellAnno = righe.filter((r) => r.aggiunto_il.startsWith(a) || (r.finito_il || '').startsWith(a));
  const finiti = righe.filter((r) => (r.finito_il || '').startsWith(a));
  const durate = finiti.filter((r) => r.aperto_il).map((r) => traGiorni(r.aperto_il!, r.finito_il!)).filter((g) => g > 0);
  const risparmio = dellAnno.filter((r) => r.prezzo_alto != null && r.prezzo_migliore != null && r.prezzo_alto > r.prezzo_migliore)
    .reduce((t, r) => t + (r.prezzo_alto! - r.prezzo_migliore!), 0);
  const infos = dellAnno.map(infoDaRiga).filter(Boolean) as Info[];
  const conta = (l: string[]) => [...l.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map<string, number>())].sort((x, y) => y[1] - x[1]);
  const attivo = conta(infos.flatMap((i) => [...new Set(i.attivi.map((x) => x.nome))]))[0];
  const passaggio = conta(infos.filter((i) => i.viso).map((i) => i.passaggio))[0];
  const righeAnno: string[] = [];
  if (dellAnno.length) righeAnno.push(testo('anno', 'provati', { n: dellAnno.length }));
  if (finiti.length) righeAnno.push(testo('anno', 'finiti', { n: finiti.length }));
  if (durate.length) righeAnno.push(testo('anno', 'durata', { giorni: Math.round(durate.reduce((t, g) => t + g, 0) / durate.length) }));
  if (risparmio >= 1) righeAnno.push(testo('anno', 'risparmio', { euro: risparmio.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) }));
  if (attivo && attivo[1] >= 2) righeAnno.push(testo('anno', 'attivo', { attivo: attivo[0] }));
  if (passaggio && passaggio[1] >= 2) righeAnno.push(testo('anno', 'passaggio', { passaggio: NOMI_PASSAGGIO[passaggio[0]] || passaggio[0] }));
  const pochi = dellAnno.length < 3;
  return { titolo: testo('anno', 'titolo', { anno }), righe: righeAnno, pochi, nota: pochi ? testo('anno', 'pochi-dati') : null,
    numeri: { provati: dellAnno.length, finiti: finiti.length, risparmio: Math.round(risparmio * 100) / 100, durata: durate.length ? Math.round(durate.reduce((t, g) => t + g, 0) / durate.length) : null } };
}

// ——— le scadenze dopo l'apertura (le stesse regole di worker/armadietto.js, scadenzaDi) ———
export function scadenzaDi(aperto_il: string | null, pao_mesi: number | null): string | null {
  if (!aperto_il || !/^\d{4}-\d{2}-\d{2}$/.test(aperto_il) || !pao_mesi) return null;
  const d = new Date(`${aperto_il}T12:00:00Z`);
  const g = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + Number(pao_mesi));
  if (d.getUTCDate() !== g) d.setUTCDate(0);
  return giorno(d);
}
export function statoScadenza(r: Pick<Riga, 'aperto_il' | 'pao_mesi' | 'finito_il'>, oggi: string): { testo: string; livello: 'ok' | 'presto' | 'passata' | 'manca'; scade: string | null; mancano: number | null } {
  if (r.finito_il) return { testo: '', livello: 'ok', scade: null, mancano: null };
  const scade = scadenzaDi(r.aperto_il, r.pao_mesi);
  if (!scade) return { testo: r.pao_mesi ? testo('scadenze', 'senza-data') : '', livello: 'manca', scade: null, mancano: null };
  const mancano = traGiorni(oggi, scade);
  const data = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  if (mancano < 0) return { testo: testo('scadenze', 'passata'), livello: 'passata', scade, mancano };
  if (mancano === 0) return { testo: testo('scadenze', 'oggi'), livello: 'presto', scade, mancano };
  if (mancano <= 14) return { testo: testo('scadenze', 'fra', { giorni: mancano }), livello: 'presto', scade, mancano };
  return { testo: testo('scadenze', 'entro', { aperto: data(r.aperto_il!), scade: data(scade) }), livello: 'ok', scade, mancano };
}

// ——— il codice a barre contro il catalogo (il catalogo toglie gli zeri davanti) ———
export const perCodice = (ean: string) => { const c = String(ean).replace(/\D/g, '').replace(/^0+/, ''); return c ? PRODOTTI.find((p) => p.gtin === c) || null : null; };
