import { blocchi } from '@/components/Markdown';

// ⚠️ I PRODOTTI DENTRO L'ARTICOLO (12/12/2026, Federico: «i prodotti nell'articoli mettili come immagini nel mezzo
// dell'articolo non solo sotto»). Ogni prodotto dell'articolo va subito dopo il primo blocco che lo nomina (marca e
// parole del nome); se il blocco è un titolo, dopo il blocco che lo segue. Chi non è nominato da nessuna parte si
// distribuisce prima dei titoli di sezione, dal secondo in poi, così le foto cadono lungo il testo e non tutte insieme.
// Mai dopo il primo blocco (l'«In breve»). Al massimo 3 prodotti per punto e 6 per articolo: nel testo sono foto
// che accompagnano la lettura, non il catalogo. In fondo all'articolo resta l'elenco completo.
const PER_PUNTO = 3;
const IN_TUTTO = 6;

type ConNome = { id: string; brand: string; name: string; scheda?: { attivi?: { nome: string }[] } | null };

const piano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
// parole che compaiono in quasi tutti i nomi e non dicono quale prodotto sia
const VUOTE = new Set(['crema', 'viso', 'siero', 'corpo', 'pelle', 'detergente', 'idratante', 'protezione', 'solare', 'con', 'per', 'della', 'delle', 'alla', 'all', 'and', 'the', 'with', 'face', 'cream', 'serum', 'ml', 'spf']);

function testoDi(b: ReturnType<typeof blocchi>[number]): string {
  if ('testo' in b) return b.testo;
  if (b.t === 'tabella') return [...b.testa, ...b.righe.flat()].join(' ');
  return b.voci.join(' ');
}

// `sparsi`: i punti dove sono finiti prodotti che il testo non nomina (l'etichetta dice «Dal catalogo», non «Ne parliamo qui»)
export function ancore<P extends ConNome>(testo: string, prodotti: P[]): { posti: Map<number, P[]>; sparsi: Set<number> } {
  const bl = blocchi(testo);
  const piani = bl.map((b) => ` ${piano(testoDi(b))} `);
  const out = new Map<number, P[]>();
  let messi = 0;
  const metti = (i: number, p: P) => {
    const qui = out.get(i) || [];
    if (qui.length >= PER_PUNTO || messi >= IN_TUTTO) return false;
    out.set(i, [...qui, p]); messi++;
    return true;
  };
  const titolo = (i: number) => bl[i] && (bl[i].t === 'h2' || bl[i].t === 'h3');
  const senza: P[] = [];

  for (const p of prodotti) {
    const marca = piano(p.brand);
    const parole = piano(p.name).split(' ').filter((w) => w.length >= 4 && !VUOTE.has(w) && !marca.includes(w));
    let scelto = -1, meglio = 0;
    piani.forEach((t, i) => {
      if (i === 0 || !marca || !t.includes(` ${marca}`)) return;
      const n = parole.filter((w) => t.includes(` ${w}`)).length;
      // basta la marca; vince il primo blocco che ha più parole del nome
      const punti = 1 + n;
      if (punti > meglio) { meglio = punti; scelto = i; }
    });
    if (scelto < 0) { senza.push(p); continue; }
    while (titolo(scelto) && scelto < bl.length - 1) scelto++;
    if (!metti(scelto, p)) senza.push(p);
  }

  // chi non è nominato per marca, prova coi suoi attivi: il primo blocco che ne cita almeno due (o l'unico che ha)
  const ancora: P[] = [];
  for (const p of senza) {
    const att = (p.scheda?.attivi || []).map((a) => piano(a.nome)).filter((a) => a.length > 2);
    const serve = Math.min(2, att.length);
    let i = serve ? piani.findIndex((t, j) => j > 0 && !titolo(j) && att.filter((a) => t.includes(` ${a}`)).length >= serve) : -1;
    if (i > 0 && !metti(i, p)) i = -1;
    if (i < 0) ancora.push(p);
  }

  const sparsi = new Set<number>();
  if (ancora.length) {
    // prima di ogni titolo di sezione, dal secondo; senza titoli, a metà testo
    const soglie = bl.map((b, i) => (b.t === 'h2' && i > 1 ? i - 1 : -1)).filter((i) => i > 0).slice(1);
    const posti = (soglie.length ? soglie : [Math.max(1, Math.floor(bl.length / 2))]).filter((i) => !out.has(i));
    // un prodotto per posto libero, finché c'è spazio
    posti.forEach((i, k) => { if (ancora[k] && metti(i, ancora[k])) sparsi.add(i); });
  }
  return { posti: out, sparsi };
}
