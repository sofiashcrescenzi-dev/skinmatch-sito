// ⚠️ NIENTE ANNO NEL TITOLO DELLE CARD (20/12/2026, il PO sulla card B: «da capire anche perche alcune presentano
// ancora la data e altre no, da uniformare tutti»). La regola, uguale su tutti i siti: l'anno di collezione (20xx in
// testa, in coda, tra parentesi, o in mezzo prima di un codice, di un colore o di «Donna») non va nel titolo della
// card; resta solo quando fa parte del nome di un evento («Mondiali 2026»). Solo il titolo che si vede nella card:
// slug, schede e dati strutturati non cambiano (gli indirizzi sono congelati). Copia di PadelMate, lib/format.js.
const ANNO_COLLEZIONE = /(\(\s*)?\b(20(?:1[5-9]|2\d))\b(\s*\))?/g;
const EVENTO = /\b(?:mondiali|mondiale|mundial|world\s*cup|coppa\s+del\s+mondo|olimpiadi|olympics?|europei|euro|giochi|giubileo|jubileo)\s*$/i;

export function senzaAnno(nome: string | null | undefined): { nome: string; anno: string | null } {
  const s = String(nome || '');
  let anno: string | null = null;
  const via = s.replace(ANNO_COLLEZIONE, (tutto: string, a: string | undefined, y: string, c: string | undefined, i: number) => {
    if (EVENTO.test(s.slice(0, i))) return tutto;
    if (!anno) anno = y;
    return ' ';
  });
  // un separatore rimasto appeso in fondo o in testa («alla vaniglia |» quando la marca in coda e gia tolta) se ne va
  if (!anno) return { nome: s.replace(/\s+[-–—|/:,]\s*$/, '').replace(/^\s*[-–—|/:,]\s+/, '').trim() || s, anno: null };
  const pulito = via
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+([,.;:)])/g, '$1')
    .replace(/(^|\s)[-–—|/:,](?=\s*(?:[-–—|/:,](?:\s|$)|$))/g, ' ')
    .replace(/^\s*[-–—|/:,]\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { nome: pulito || s, anno };
}
