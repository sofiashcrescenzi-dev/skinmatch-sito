// LE ICONE DEGLI ATTIVI (6/12/2026, Federico: «agli attivi creiamo una piccola iconcina rappresentativa»).
// Un set solo, dello stesso disegno di components/Icona.tsx (griglia 24, tratto 1,75, estremi tondi, colore del testo) e nei
// toni di Fototipi quando stanno nel tondo. Ogni attivo ha un disegno che lo racconta (la sua forma, la sua origine o il suo
// lavoro); quello che non ne ha uno suo prende quello della famiglia (FAMIGLIA più sotto). Niente file da scaricare.
// Uso: <IconaAttivo id="niacinamide" /> · <IconaAttivo id="vitc" tondo /> (nel tondo colorato) · iconaDi(nome) per un nome qualunque.
// Il catalogo si vede in /admin/icone, sezione «Gli attivi».

type D = string;
export const DISEGNI: Record<string, { d: D; nome: string }> = {
  // gli attivi (ids di src/data/attivi.json)
  niacinamide: { nome: 'Niacinamide: l’anello della vitamina B3 con il suo gruppo', d: 'M9 5l4.5 0 2.25 3.9-2.25 3.9H9L6.75 8.9zM15.75 12.8l2.5 4.3M18.25 17.1h2.5M18.25 17.1l-.6 3' },
  retinoidi: { nome: 'Retinoidi: la luna, si usano la sera', d: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5zM17 4v3M15.5 5.5h3' },
  'vitamina-c': { nome: 'Vitamina C: l’agrume tagliato', d: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18' },
  'aha-pha': { nome: 'Acidi esfolianti: lo strato che si solleva', d: 'M4 19h16M4 14.5h16M4 10.5c4 0 6-2.5 9-2.5s4.5 1 7 3.5M13 8l-.5-3.5M13 8l3.5-.5' },
  salicilico: { nome: 'Acido salicilico: la foglia di salice', d: 'M5 19C4.5 10 10 4.5 19.5 4.5 19.5 14 14 19.5 5 19zM5 19l8-8M10 8.5l3 .5M8 12.5l3.5.5' },
  azelaico: { nome: 'Acido azelaico: la spiga dei cereali', d: 'M12 21V8M12 8c0-2 .8-3.3 0-4.5-.8 1.2 0 2.5 0 4.5zM12 12.5c-2.2 0-3.7-1-4.2-3 2.2 0 3.7 1 4.2 3zM12 12.5c2.2 0 3.7-1 4.2-3-2.200 0-3.7 1-4.2 3zM12 17c-2.2 0-3.7-1-4.2-3 2.2 0 3.7 1 4.2 3zM12 17c2.2 0 3.700-1 4.200-3-2.2 0-3.700 1-4.200 3z' },
  ialuronico: { nome: 'Acido ialuronico: la goccia che trattiene l’acqua', d: 'M12 3.5s6 6.2 6 11a6 6 0 0 1-12 0c0-4.800 6-11 6-11zM9.500 15a2.500 2.500 0 0 0 2.500 2.500' },
  ceramidi: { nome: 'Ceramidi: i mattoni della barriera', d: 'M3.500 6.500h17v11h-17zM3.500 12h17M9 6.500V12M15 12v5.500M9 12' },
  centella: { nome: 'Centella: la foglia tonda con le nervature', d: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 20v-8M12 12l-4-3.500M12 12l4-3.500M12 16l-3-2M12 16l3-2' },
  peptidi: { nome: 'Peptidi: la catena di amminoacidi', d: 'M6 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM15 14a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM7.800 7l5.500 3.500M15.800 13.800l1.500 2.200' },
  antimacchia: { nome: 'Antimacchia: il punto scuro che si schiarisce', d: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9 10a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM14.500 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.500 16.500h.01' },
  pantenolo: { nome: 'Pantenolo: la provitamina B5', d: 'M4 6.500h3.500a2.200 2.200 0 0 1 0 4.500H4zM4 11h4a2.300 2.300 0 0 1 0 4.700H4zM4 6.500v9.200M19.500 6.500h-4.200l-.6 4.200c1-.6 2.300-.5 3.100.2a2.500 2.500 0 0 1-.9 4c-.9.300-1.900.1-2.600-.5M5 19.500h14' },
  urea: { nome: 'Urea: i cristalli', d: 'M8 3.500l4 4.500-4 5-4-5zM8 8h0M17 11l3.500 4-3.500 5-3.500-5zM6 17.500l2 3' },
  bakuchiol: { nome: 'Bakuchiol: la piantina da cui viene', d: 'M12 21v-9M12 12c0-4 3-6.500 7.500-6.500 0 4.500-3 6.500-7.500 6.500zM12 15.500c0-3-2.200-5-6-5 0 3.500 2.200 5 6 5z' },
  zinco: { nome: 'Zinco: il simbolo Zn', d: 'M3.500 5.500h5l-5 7h5M12.500 12.500v-3a2 2 0 0 1 4 0v3M12.500 12.500v-3M12 17.500h8' },
  // le famiglie
  'f-acido': { nome: 'Acidi', d: 'M9 3.500h6M10 3.500v5.500L5 18a2 2 0 0 0 1.800 3h10.400A2 2 0 0 0 19 18l-5-9V3.500M8 15.500h8' },
  'f-vitamina': { nome: 'Vitamine e antiossidanti', d: 'M12 3.500l1.800 4.700 4.700 1.800-4.700 1.800L12 16.500l-1.800-4.700L5.500 10l4.700-1.800zM18.500 16l.7 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7z' },
  'f-idratante': { nome: 'Idratanti', d: 'M8 4.500s4 4.300 4 7.500a4 4 0 0 1-8 0c0-3.200 4-7.500 4-7.500zM17 10.500s3 3.200 3 5.500a3 3 0 0 1-6 0c0-2.300 3-5.500 3-5.500z' },
  'f-barriera': { nome: 'Barriera e emollienti', d: 'M12 3.500l7 2.500v5.500c0 4.500-3 8-7 9.500-4-1.500-7-5-7-9.500V6zM8.500 11.500h7M12 8v7' },
  'f-pianta': { nome: 'Piante e botanici', d: 'M12 21V4M12 8L8 5M12 8l4-3M12 13l-5-3.500M12 13l5-3.500M12 18l-4-2.500M12 18l4-2.500' },
  'f-minerale': { nome: 'Minerali e filtri solari', d: 'M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600L18 18M6 18l1.400-1.400M16.600 7.400L18 6M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  'f-integratore': { nome: 'Integratori', d: 'M8.500 4.500l11 11a4.200 4.200 0 0 1-6 6l-11-11a4.200 4.200 0 0 1 6-6zM8 10.500l5.500 5.500' },
  'f-cute': { nome: 'Cute e capelli', d: 'M6 20c0-5 1-9 3-14M10.500 20c0-5 .5-9 1.500-14M15 20c0-5 .2-9-.5-14M19 20c0-4-.3-7-1.200-10' },
  'f-lavante': { nome: 'Tensioattivi e detergenti', d: 'M8 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.500 14.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM10 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z' },
};

// da un id (di attivi.json o del glossario) alla chiave del disegno: o il suo, o quello della famiglia
const ALIAS: Record<string, string> = {
  // glossario
  vitc: 'vitamina-c', esfolianti: 'aha-pha', tranexamico: 'antimacchia', arbutina: 'antimacchia',
  ferulico: 'f-vitamina', antiossidanti: 'f-vitamina', b12: 'f-vitamina', glicerina: 'f-idratante', umettanti: 'f-idratante',
  squalano: 'f-barriera', emollienti: 'f-barriera', occlusivi: 'f-barriera', barriera: 'f-barriera',
  omega3: 'f-integratore', biotina: 'f-integratore', collagene: 'f-integratore',
  piroctone: 'f-cute', solfati: 'f-lavante', tensioattivi: 'f-lavante', micellare: 'f-lavante',
  'filtri-minerali': 'f-minerale', spf: 'f-minerale', uva: 'f-minerale', pa: 'f-minerale',
};
// il tono del tondo, preso dalla scala dei fototipi: ogni famiglia ha il suo
const TONO: Record<string, string> = {
  niacinamide: 'var(--f2)', retinoidi: 'var(--f4)', 'vitamina-c': 'var(--f2)', 'aha-pha': 'var(--f3)', salicilico: 'var(--f2)', azelaico: 'var(--f3)',
  ialuronico: 'var(--f1)', ceramidi: 'var(--f3)', centella: 'var(--f2)', peptidi: 'var(--f1)', antimacchia: 'var(--f2)', pantenolo: 'var(--f1)',
  urea: 'var(--f1)', bakuchiol: 'var(--f3)', zinco: 'var(--f2)',
};

export function chiaveIcona(id: string): string | null {
  if (DISEGNI[id]) return id;
  if (ALIAS[id]) return ALIAS[id];
  return null;
}

// da un nome come compare nelle schede («retinolo», «vitamina C», «acido ialuronico», «niacinamide»…) alla chiave
const PAROLE: [RegExp, string][] = [
  [/retin|bakuchiol/i, 'retinoidi'], [/niacin|nicotinamid/i, 'niacinamide'], [/vitamina c|ascorb|vit\. ?c/i, 'vitamina-c'],
  [/salicil/i, 'salicilico'], [/azelaic/i, 'azelaico'], [/ialuron|hyalur/i, 'ialuronico'], [/ceramid/i, 'ceramidi'], [/centella|madecass/i, 'centella'],
  [/peptid/i, 'peptidi'], [/tranexam|thiamidol|arbutin|ferulic|kojic/i, 'antimacchia'], [/panten/i, 'pantenolo'], [/urea/i, 'urea'], [/zinc/i, 'zinco'],
  [/glicol|lattic|mandelic|aha|pha|gluconol|lattobion/i, 'aha-pha'],
];
export function iconaDi(nome: string): string | null {
  const t = nome.toLowerCase();
  if (t.includes('bakuchiol')) return 'bakuchiol';
  for (const [re, k] of PAROLE) if (re.test(t)) return k;
  return null;
}

export default function IconaAttivo({ id, size = 22, tondo = false, etichetta }: { id: string; size?: number; tondo?: boolean; etichetta?: string }) {
  const k = DISEGNI[id] ? id : chiaveIcona(id) || iconaDi(id);
  if (!k) return null;
  const el = (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      role={etichetta ? 'img' : undefined} aria-label={etichetta} aria-hidden={etichetta ? undefined : true} focusable="false" className="icona-attivo"><path d={DISEGNI[k].d} /></svg>
  );
  if (!tondo) return el;
  return <span className="tondo-icona tondo-attivo" style={{ ['--tono' as string]: TONO[k] || 'var(--f2)' }}>{el}</span>;
}
