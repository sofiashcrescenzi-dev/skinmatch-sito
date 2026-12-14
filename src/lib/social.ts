// I SOCIAL DI SKINMATCH (8/11/2026, il PO: «creare nell'admin di skinmatch anche tutta l'infrastruttura social: il
// linktree con la stessa struttura degli altri, tutti i loghi, background, descrizioni per instagram, tiktok, threads e
// youtube»). I dati stanno in src/data/social.json (documento dell'admin «social», admin › Social) e i post in
// src/data/social-post.json, che scrive il motore dei video (Agoranomos/social/remotion) con i file in public/social/.
import social from '@/data/social.json';
import indice from '@/data/social-post.json';
import RETI_JSON from '@/lib/reti-social.json';
import type { Stile } from '@/lib/stili-tasti';

export type Rete = 'instagram' | 'tiktok' | 'threads' | 'youtube';
export type Profilo = { nome: string; handle: string; bio: string; url: string; categoria: string };
export type Bottone = { etichetta: string; url: string; colore: Stile; attivo: boolean };
export type Vetrina = { mostra: boolean; scelti: string[] | null };
export type Social = { profili: Record<Rete, Profilo>; link: { titolo: string; frase: string; bottoni: Bottone[]; vetrina: Vetrina; piede: string } };
export type Post = {
  id: string; data: string; ora: string; tipo: 'video' | 'carosello'; titolo: string; slug: string; pagina: string;
  base: string; copertina: string; file: string[]; didascalie: Record<string, string>; hashtag: string[]; alt: string[];
  note?: string; sofia?: string;
};

export const SOCIAL = social as unknown as Social;
export const POST = ((indice as unknown as { post: Post[] }).post || []).slice().sort((a, b) => `${b.data} ${b.ora}`.localeCompare(`${a.data} ${a.ora}`));
export const RETI = RETI_JSON as { k: Rete; nome: string; base: string; d: string }[];

// I LIMITI DI CARATTERI di ogni piattaforma, per i contatori dell'admin (verificati l'8/11/2026)
export const LIMITI: Record<Rete, { nome: number; bio: number; handle: number }> = {
  instagram: { nome: 30, bio: 150, handle: 30 },
  tiktok: { nome: 30, bio: 80, handle: 24 },
  threads: { nome: 30, bio: 150, handle: 30 },
  youtube: { nome: 100, bio: 1000, handle: 30 },
};

// I CINQUE COLORI DEI BOTTONI, dalla palette Fototipi: stanno in lib/stili-tasti.ts (li usa anche la card dei social).
export { STILI, type Stile } from '@/lib/stili-tasti';

// ⚠️ LA VETRINA E «@ultimo-video» DI /link SONO FINITE NELLA CARD (14/12/2026): skinmatch.it/link va in 301 a /card, i tasti
// e «Da guardare» si scrivono in Wavly (src/components/CardSocial.tsx) e «L'ultimo video, spiegato» porta a /ultimo-video, che
// il Worker rimanda all'ultimo post uscito (worker/card.js). In social.json restano i campi di prima: li riscrive l'admin.
