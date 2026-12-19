// LE REGOLE DELL'INCI NEL WORKER (19/12/2026, abbonamento in prova: scan e armadietto).
//
// ⚠️ PERCHÉ. «L'IA legge, le nostre regole decidono» (il brief del PO): quello che lo scan dice di un prodotto (quando si
// usa, quanto è forte, gli attivi, se rende sensibili al sole, profumo e alcol) nasce dalle stesse regole del catalogo,
// che valgono su qualsiasi INCI, anche di un prodotto che non vendiamo. Le espressioni non si riscrivono qui: arrivano da
// scripts/catalogo/inci.py e traduci.py attraverso src/data/regole-inci.json (scripts/catalogo/regole_js.py). Qui c'è solo
// la logica che le usa, la stessa di Python; prove/regole-inci.test.mjs la confronta con Python su tutti gli INCI del
// catalogo.
// ⚠️ DIFFERENZE VOLUTE: lo scan ha solo il nome sulla confezione e l'INCI, niente descrizione del negozio; le percentuali
// si leggono solo dal nome («Niacinamide 10% + Zinc 1%»). Niente «gravidanza: sì»: per un prodotto letto da una foto non
// lo diciamo mai. Gli integratori lo scan non li legge (passaggio «integratore», nessun giudizio).
import R from '../src/data/regole-inci.json';

const rx = (s, f = '') => new RegExp(s, f);
const ATTIVI = R.attivi.map(([n, s]) => [n, rx(s, 'i')]);
const SOLO_DA_INCI = new Set(R.solo_da_inci);
const SOLO_DA_INCI_SE_C_E = new Set(R.solo_da_inci_se_c_e);
const CONSERVANTI = rx(R.conservanti);
const VOCE_ACIDO = Object.fromEntries(Object.entries(R.voce_acido).map(([n, s]) => [n, rx(s)]));
const DICHIARATO = Object.fromEntries(Object.entries(R.dichiarato_nel_titolo).map(([n, s]) => [n, rx(s, 'i')]));
const FINE = rx(R.fine, 'i'), FUNZIONE = rx(R.funzione), FRASE = rx(R.frase);
const PROFUMO = rx(R.profumo), ALCOL = rx(R.alcol), ALLERGENI_OLI = rx(R.allergeni_oli), OLIO = rx(R.olio), PARTE = rx(R.parte), PIANTE = rx(R.piante), OLI_DI_FRUTTO = rx(R.oli_di_frutto);
const PASSAGGI = R.passaggi.map(([n, s]) => [n, rx(s)]);
const TEXTURE = R.texture.map(([n, s]) => [n, rx(s)]);
const BISOGNI = Object.entries(R.bisogni).map(([b, [s, att]]) => [b, rx(s), new Set(att)]);
const PELLE = Object.entries(R.pelle).map(([k, s]) => [k, rx(s)]);
export const RETINOIDI = new Set(R.retinoidi);
export const ACIDI = new Set(R.acidi);
const CAPELLI = new Set(['shampoo', 'trattamento cute', 'balsamo e maschera capelli']);
const PERC = rx(R.perc, 'g');
const MASSIMI = R.massimi;
const BISOGNO_SITO = R.bisogno_sito;
const ATTIVI_G = ATTIVI.map(([n, r]) => [n, rx(r.source, 'gi')]);
// «più» finisce con una lettera che per \b di JavaScript non è una lettera: qui il confine si scrive per esteso
const CONFRONTO = /^\s*(?:in\s+)?(?:meno|più|piu|less|more|di sconto|sconto|off)(?![\p{L}\p{N}_])/iu;

// str.strip(caratteri) di Python
const togli = (s, c) => { let a = 0, b = s.length; while (a < b && c.includes(s[a])) a++; while (b > a && c.includes(s[b - 1])) b--; return s.slice(a, b); };
const voce = (v) => togli(String(v).toUpperCase().replace(/\s+/g, ' '), ' .*');

/** Da una stringa INCI alla lista degli ingredienti (inci.py, leggi). */
export function leggiInci(testo) {
  if (!testo) return [];
  let s = String(testo).replace(/\[[^\]]*\]/g, ' ');
  const m = s.match(FINE);
  if (m) s = s.slice(0, m.index);
  const out = [];
  for (const parte of s.split(/,|;|•|\s·\s/)) {
    let p = togli(togli(parte.replace(/\s+/g, ' '), ' .*-–:').toUpperCase().replace(FUNZIONE, ''), ' .*-–:');
    const pezzi = p.split(/(?<!\d):(?!\d)/);
    p = togli(pezzi[pezzi.length - 1], ' .*-–(');
    if (p.length >= 2 && p.length <= 90 && !/\b(PUÒ CONTENERE|MAY CONTAIN|\+\/-)\b/.test(p) && !FRASE.test(p)) out.push(p);
  }
  return out;
}

/** Le percentuali attaccate a un attivo nel nome (inci.py, _concentrazioni): «retinolo 1%», «1% di retinolo». */
export function concentrazioni(testo) {
  const out = new Map();
  const t = String(testo || '');
  for (const m of t.matchAll(PERC)) {
    const v = parseFloat(m[1].replace(',', '.'));
    if (v > 40) continue;
    const fine = m.index + m[0].length;
    if (CONFRONTO.test(t.slice(fine, fine + 20))) continue;
    const dopo = t.slice(fine, fine + 40).replace(/^\s*(?:\)\s*)?(?:di |d['’]|of |de )?/, '');
    const prima = t.slice(Math.max(0, m.index - 40), m.index).replace(/(?:\s+|\(|:|-|\b(?:al|all['’]|at|a|con|il|lo)\b)*$/, '');
    let migliore = null;
    for (const [nome, r] of ATTIVI) {
      if (SOLO_DA_INCI.has(nome)) continue;
      const d = r.exec(dopo.slice(0, 40));
      if (d && d.index <= 8 && !/[,.;:+\d%()]/.test(dopo.slice(0, d.index)) && !/\b(?:e|ed|and)\b/i.test(dopo.slice(0, d.index))) { migliore = nome; break; }
    }
    if (migliore === null) {
      for (const [nome, r] of ATTIVI_G) {
        if (SOLO_DA_INCI.has(nome)) continue;
        const ultimi = [...prima.matchAll(r)].filter((u) => prima.length - (u.index + u[0].length) <= 22
          && !/[,.;:+\d%()]/.test(prima.slice(u.index + u[0].length)) && !/\b(?:e|ed|and|ma|oltre)\b/i.test(prima.slice(u.index + u[0].length)));
        if (ultimi.length) { migliore = nome; break; }
      }
    }
    if (migliore && !out.has(migliore)) out.set(migliore, v);
  }
  return out;
}

/** Gli attivi riconosciuti (inci.py, attivi): dall'INCI, e dal nome solo quelli che il nome può dire, con le percentuali del nome. */
export function attiviDi(nome, inci) {
  const sorgente = (inci || []).join(' , ');
  const testo = nome ? `${nome} . ` : '';
  const trovati = new Map();  // un nome può avere più espressioni: conta una volta (setdefault di Python)
  for (const [n, r] of ATTIVI) {
    if (trovati.has(n)) continue;
    if ((sorgente && r.test(sorgente)) || (testo && !SOLO_DA_INCI.has(n) && !(sorgente && SOLO_DA_INCI_SE_C_E.has(n)) && r.test(testo))) trovati.set(n, null);
  }
  for (const [n, v] of concentrazioni(testo)) {
    if (sorgente && SOLO_DA_INCI_SE_C_E.has(n) && !trovati.has(n)) continue;
    trovati.set(n, n in MASSIMI && v > MASSIMI[n] ? null : v);
  }
  return [...trovati].map(([n, perc]) => ({ nome: n, perc }));
}

/** Gli acidi in traccia (inci.py, acidi_in_traccia): dopo il primo conservante, senza percentuale né titolo che li dichiari. */
export function acidiInTraccia(att, inci, titolo = '', dichiarati = new Set()) {
  const voci = (inci || []).map(voce);
  const c = voci.findIndex((v) => CONSERVANTI.test(v));
  if (c < 0) return [];
  const out = [];
  for (const a of att) {
    const r = VOCE_ACIDO[a.nome];
    if (!r || a.perc || dichiarati.has(a.nome) || DICHIARATO[a.nome].test(titolo || '')) continue;
    const pos = voci.findIndex((v) => r.test(v));
    if (pos >= 0 && pos > c) out.push(a.nome);
  }
  return out;
}

export function passaggioDi(nome) {
  const t = String(nome || '').toLowerCase();
  for (const [n, r] of PASSAGGI) if (r.test(t)) return n;
  return null;
}
export function textureDi(nome) {
  const t = String(nome || '').toLowerCase();
  for (const [n, r] of TEXTURE) if (r.test(t)) return n;
  return null;
}

/** 1 delicato · 2 medio · 3 forte (traduci.py, forza). */
export function forzaDi(attivi, pas) {
  const a = new Map(attivi.map((x) => [x.nome, x.perc]));
  if (['detergente', 'shampoo', 'integratore', 'cerotti'].includes(pas)) return [...a.keys()].some((k) => ACIDI.has(k)) && pas === 'detergente' ? 2 : 1;
  let f = 1;
  for (const r of RETINOIDI) {
    if (!a.has(r)) continue;
    const p = a.get(r);
    if (r === 'retinoide estere') f = Math.max(f, 2);
    else if (p == null || (r === 'retinolo' && p >= 0.3) || (r === 'retinale' && p >= 0.05)) f = 3;
    else f = Math.max(f, 2);
  }
  for (const x of ACIDI) if (a.has(x)) { const p = a.get(x); f = Math.max(f, p && p >= 10 && x !== 'PHA' ? 3 : 2); }
  if (a.has('vitamina C') && (a.get('vitamina C') || 0) >= 15) f = Math.max(f, 2);
  if (a.has('niacinamide') && (a.get('niacinamide') || 0) >= 10) f = Math.max(f, 2);
  if (a.has('acido azelaico') || a.has('acido tranexamico')) f = Math.max(f, 2);
  return f;
}

/** Profumo, alcol, oli essenziali (inci.py, segnali). */
export function segnaliDi(inci) {
  const voci = (inci || []).map((v) => togli(String(v).toUpperCase().replace(/\s+/g, ' '), ' .'));
  if (!voci.length) return {};
  const oli = (v) => ALLERGENI_OLI.test(v) || /ESSENTIAL OIL|ESSENZIAL/.test(v)
    || (OLIO.test(v) && (PIANTE.test(v) || PARTE.test(v)) && !(/\bSEED\b|\bSEMI\b|KERNEL|NOCCIOLO|FRUIT|FRUTT/.test(v) && !OLI_DI_FRUTTO.test(v)));
  return { profumo: voci.some((v) => PROFUMO.test(v)), alcol: voci.some((v) => ALCOL.test(v)), oli_essenziali: voci.some(oli) };
}

/** Se l'elenco sembra intero (inci.py, completo): solo allora si può dire «senza profumo». */
export function completo(inci, pas) {
  const voci = inci || [];
  if (voci.length < (pas === 'cerotti' ? 5 : 12)) return false;
  const sporche = voci.filter((v) => /\.COM\b|WWW\.|\b\d{5}\b|\bRUE\b|\bSTREET\b|ELENCO|POTREBBE|INGREDIENTI\b|\bL['’]/.test(String(v).toUpperCase())).length;
  return sporche === 0 && String(voci[voci.length - 1]).trim().length >= 4;
}

const SEBO_TIPI = { alto: ['grassa', 'mista'], medio: ['normale', 'mista'], basso: ['secca'] };

/**
 * Tutto quello che le regole dicono di un prodotto da nome e INCI (traduci.py, scheda, e al_sito.py per i tipi di pelle e
 * i bisogni del sito): passaggio, attivi (senza quelli in traccia), forza, momento, sole, bisogni, pelle, profumo/alcol/oli.
 * `nome` è il nome sulla confezione (marca e prodotto).
 */
export function analizza({ nome = '', inci = [], passaggio = null }) {
  const pas = passaggio || passaggioDi(nome) || 'crema';
  if (pas === 'integratore') return { passaggio: pas, integratore: true, attivi: [], inTraccia: [], bisogni: [], concerns: [], skinTypes: null, inciIntero: false };
  let att = attiviDi(nome, inci);
  // attivi_veri: i filtri solari solo sui solari
  if (!(pas === 'spf' || /\bspf\s*\d{1,2}/.test(String(nome).toLowerCase()))) att = att.filter((x) => x.nome !== 'filtri solari');
  const traccia = inci.length ? acidiInTraccia(att, inci, nome) : [];
  att = att.filter((x) => !traccia.includes(x.nome));
  const nomi = new Set(att.map((x) => x.nome));
  const prudenti = new Set([...nomi, ...traccia]);
  const tit = String(nome).toLowerCase();
  const haRet = [...nomi].some((x) => RETINOIDI.has(x));
  const haAcidi = [...nomi].some((x) => ACIDI.has(x));
  const momento = pas === 'spf' || (nomi.has('vitamina C') && !haRet) ? 'mattina'
    : haRet || (haAcidi && ['esfoliante', 'siero'].includes(pas)) || /\bnotte\b|night/.test(tit) ? 'sera' : 'mattina e sera';
  const forza = forzaDi(att, pas);
  const lascia = !['detergente', 'shampoo', 'maschera'].includes(pas);
  const fotosensibilizzante = !!(lascia && (haRet || ['acido glicolico', 'acido lattico', 'acido mandelico'].some((x) => prudenti.has(x))));
  const bisogni = CAPELLI.has(pas) ? [] : BISOGNI.filter(([, r, a]) => r.test(tit) || [...nomi].some((x) => a.has(x))).map(([b]) => b);
  const tp = new Set(PELLE.filter(([, r]) => r.test(tit)).map(([k]) => k));
  const texture = textureDi(nome);
  const seg = segnaliDi(inci);
  const intero = completo(inci, pas);
  const tre = (k) => (seg[k] ? true : intero ? false : null);
  const profumo = tre('profumo'), alcol = tre('alcol'), oli = tre('oli_essenziali');
  // per quale pelle (traduci.py, «per quale pelle»; al_sito.py, skinTypes e sensitiveSafe)
  let pelle = null, skinTypes = null, sensitiveSafe = null;
  if (!CAPELLI.has(pas)) {
    const nessuna = !tp.has('grassa') && !tp.has('secca') && !tp.has('tutte');
    let sebo = tp.has('tutte') || (!tp.has('grassa') && !tp.has('secca')) ? ['basso', 'medio', 'alto']
      : [...(tp.has('grassa') ? ['medio', 'alto'] : []), ...(tp.has('secca') ? ['basso', 'medio'] : [])];
    sebo = ['basso', 'medio', 'alto'].filter((x) => sebo.includes(x));
    if (nessuna && ['gel', 'fluido', 'gel-crema', 'mousse', 'acqua micellare'].includes(texture)) sebo = ['medio', 'alto'];
    else if (nessuna && ['balsamo', 'crema ricca', 'olio'].includes(texture)) sebo = ['basso', 'medio'];
    const idr = tp.has('disidratata') || tp.has('secca') || nomi.has('idratazione') || nomi.has('acido ialuronico') ? ['ok', 'disidratata'] : ['ok'];
    let rea = tp.has('sensibile') ? 2 : 1;
    if (forza === 3) rea = 0;
    else if (forza === 2) rea = Math.min(rea, 1);
    if (profumo || oli || alcol) rea = Math.min(rea, 1);
    // l'alcol fra i primi cinque ingredienti: non per la pelle secca né per quella reattiva (decisione 22, 25/10/2026)
    if ((inci || []).slice(0, 5).some((v) => ALCOL.test(togli(String(v).toUpperCase().replace(/\s+/g, ' '), ' .')))) {
      sebo = sebo.filter((x) => x !== 'basso');
      if (!sebo.length) sebo = ['medio', 'alto'];
      rea = 0;
    }
    pelle = { sebo, idr, reattiva: rea };
    const tipi = new Set(sebo.flatMap((v) => SEBO_TIPI[v]));
    if (rea === 2) tipi.add('sensibile');
    skinTypes = tipi.size ? [...tipi].sort() : ['normale', 'mista', 'secca', 'grassa'];
    sensitiveSafe = rea === 2 ? true : rea === 0 ? false : null;
  }
  const concerns = [...(pas === 'spf' ? ['protezione-solare'] : []), ...bisogni.filter((b) => BISOGNO_SITO[b]).map((b) => BISOGNO_SITO[b])];
  return {
    passaggio: pas, attivi: att, inTraccia: traccia, forza, momento, fotosensibilizzante, bisogni, concerns, pelle, skinTypes, sensitiveSafe,
    dichiara: [...tp], texture, profumo, alcol, oli_essenziali: oli, inciIntero: intero,
    // per gli avvisi prudenti: c'è un acido o un retinoide, anche in traccia
    acidiOretinoidi: haRet || [...prudenti].some((x) => ACIDI.has(x)), retinoidi: haRet, acidi: haAcidi,
  };
}
