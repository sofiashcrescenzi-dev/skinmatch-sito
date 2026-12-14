// I CINQUE COLORI DEI TASTI, dalla palette Fototipi (media/brand/IDENTITA.md): cacao pieno, fototipo II, velo,
// contorno su latte, fototipo V. Il primo tasto di solito è il pieno. Stanno qui da soli (14/12/2026) perché li usa anche la
// card dei social, che gira nel browser: lib/social.ts li ripete per l'admin.
export type Stile = 'pieno' | 'pesca' | 'velo' | 'contorno' | 'terra';
export const STILI: Record<Stile, { nome: string; fondo: string; testo: string; bordo: string }> = {
  pieno: { nome: 'Cacao', fondo: '#2E1C15', testo: '#FAF6F4', bordo: '#2E1C15' },
  pesca: { nome: 'Fototipo II', fondo: '#EBC3A6', testo: '#2E1C15', bordo: '#EBC3A6' },
  velo: { nome: 'Velo', fondo: '#F1E9E4', testo: '#2E1C15', bordo: '#F1E9E4' },
  contorno: { nome: 'Contorno', fondo: '#FFFFFF', testo: '#2E1C15', bordo: 'rgba(46, 28, 21, 0.28)' },
  terra: { nome: 'Fototipo V', fondo: '#7B4B33', testo: '#FAF6F4', bordo: '#7B4B33' },
};

// Gli stili dei tasti di Wavly (pieno, segno, velo, scuro, contorno) nei colori di Skinmatch: la card dei social si scrive in
// Wavly e si disegna qui. Wavly li mostra coi suoi colori nell'anteprima; sul sito valgono questi.
export const STILE_WAVLY: Record<string, Stile> = { pieno: 'pieno', segno: 'pesca', velo: 'velo', scuro: 'terra', contorno: 'contorno' };
