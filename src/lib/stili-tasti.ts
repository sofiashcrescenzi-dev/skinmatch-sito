// I CINQUE COLORI DEI TASTI, dalla palette Fototipi (media/brand/IDENTITA.md): cacao pieno, fototipo II, velo,
// contorno su latte, fototipo V. Il primo tasto di solito è il pieno. Li ripete lib/social.ts
// per l'admin. La card dei social dal 26/12/2026 ha il suo disegno (components/card-social.css) e non li usa più.
export type Stile = 'pieno' | 'pesca' | 'velo' | 'contorno' | 'terra';
export const STILI: Record<Stile, { nome: string; fondo: string; testo: string; bordo: string }> = {
  pieno: { nome: 'Cacao', fondo: '#2E1C15', testo: '#FAF6F4', bordo: '#2E1C15' },
  pesca: { nome: 'Fototipo II', fondo: '#EBC3A6', testo: '#2E1C15', bordo: '#EBC3A6' },
  velo: { nome: 'Velo', fondo: '#F1E9E4', testo: '#2E1C15', bordo: '#F1E9E4' },
  contorno: { nome: 'Contorno', fondo: '#FFFFFF', testo: '#2E1C15', bordo: 'rgba(46, 28, 21, 0.28)' },
  terra: { nome: 'Fototipo V', fondo: '#7B4B33', testo: '#FAF6F4', bordo: '#7B4B33' },
};
