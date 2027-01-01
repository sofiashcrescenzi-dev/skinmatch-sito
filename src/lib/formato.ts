// Piccoli aiuti di formato, senza dipendenze: li usano i componenti del sito senza tirarsi dietro il
// catalogo intero (che pesa 200 KB e serve solo al test e alla pagina del catalogo).
export const euro = (n: number) => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

/** Il prezzo scritto in una riga di testo: chi è venduto solo da Amazon non ne ha uno nei file del sito (lib/amazon.ts). */
export const prezzoDi = (p: { price: number; soloAmazon?: boolean }) => (p.soloAmazon ? 'prezzo su Amazon' : euro(p.price));

// il tipo di un articolo della Rivista, scritto allo stesso modo dappertutto
export const TIPO_ARTICOLO: Record<string, string> = { guida: 'Guida', novita: 'Novità', approfondimento: 'Approfondimento', confronto: 'Confronto' };

export function negozio(p: { merchant?: string; affiliateUrl: string }): string | null {
  if (p.merchant) return p.merchant;
  if (p.affiliateUrl.includes('amazon.')) return 'Amazon';
  return null;
}
