// LE TIPOLOGIE DEI PRODOTTI (18/12/2026, il PO: «serve riuscire a creare maggior filtro e dettaglio tra le tipologie di
// prodotti»). Le scrive ogni mattina scripts/catalogo/tipologie.py in src/data/tipologie.json: per ogni prodotto il tipo
// (detergenti, sieri, creme, solari…), il sottotipo (gel, schiuma, vitamina C, forfora…), gli attivi chiave, l'SPF e i
// filtri dei solari. La categoria del catalogo resta quella di sempre: il tipo serve alla seconda fila di scelte (T1),
// alla ricerca (T5) e alle proposte di spostamento in admin › Revisioni (T3).
// Modulo leggero apposta: lo usano il catalogo e la ricerca al telefono.

import T from '@/data/tipologie.json';

export type Tipologia = { tipo: string; sottotipo?: string | null; attivi?: string[]; spf?: string; filtri?: string; momento?: string; formato?: string };
export type Tipo = { nome: string; categoria: string | null; sottotipi: Record<string, string> };
export type Proposta = { da: string; a: string; perche: string };
type File = { tipi: Record<string, Tipo>; prodotti: Record<string, Tipologia>; proposte?: Record<string, Proposta>; fuori?: Record<string, { sottotipo: string; perche: string }> };

const F = T as unknown as File;
export const TIPI = F.tipi;
export const tipologiaDi = (id: string): Tipologia | undefined => F.prodotti[id];
export const PROPOSTE = F.proposte || {};
export const FUORI = F.fuori || {};

// la categoria del catalogo → il tipo che le corrisponde («attivi» → esfolianti e trattamenti mirati)
export const TIPO_DI_CATEGORIA: Record<string, string> = Object.fromEntries(
  Object.entries(TIPI).filter(([, t]) => t.categoria).map(([k, t]) => [t.categoria as string, k]),
);

// IL TITOLO DELLA SECONDA FILA: per i sieri si sceglie l'attivo, per gli shampoo il bisogno, per il resto la forma
export const TITOLO_SOTTOTIPI: Record<string, string> = {
  sieri: 'Con quale attivo', shampoo: 'Per cosa', integratori: 'Di che tipo', capelli: 'Di che tipo', cerotti: 'Di che tipo',
};
export const titoloSottotipi = (tipo: string) => TITOLO_SOTTOTIPI[tipo] || 'Di che tipo';

// i filtri dei solari, come si leggono nell'INCI (solo dove l'INCI c'è: mai indovinati)
export const FILTRI_SOLARI: [string, string][] = [['minerali', 'Filtri minerali'], ['chimici', 'Filtri chimici'], ['misti', 'Filtri misti']];
export const SPF_SOLARI: [string, string][] = [['50+', 'SPF 50+'], ['30', 'SPF 30']];
