// I RITOCCHI DI FINITURA (24/12/2026, il PO sul restyling: «no non mi piace, al massimo abbelliamo quello attuale»). Il sito
// resta quello di oggi: sei ritocchi, ognuno acceso o spento da solo. Il 25/12 il PO ne ha accesi cinque; «prezzo» no: gli piace
// l'animazione di oggi, col prezzo e «Acquista» che si uniscono quando ci passi sopra. `true` sulla riga lo accende. In anteprima: NEXT_PUBLIC_RITOCCHI=tutti, oppure i nomi con la virgola.
// Lo stile sta in src/app/ritocchi.css, un blocco per ritocco, sotto la classe r-<nome>.
export const RITOCCHI = {
  /** Prezzo e «Acquista» alla stessa altezza, uniti da una fessura sottile. */
  prezzo: false,
  /** Card in ordine: marca e nome partono dalla stessa altezza, nomi della stessa misura, niente cornice attorno ad alcune foto. */
  card: true,
  /** Qualche riga di contesto sopra gli elenchi: come si sceglie, quali attivi, che cosa leggere (components/Contesto.tsx). */
  contesto: true,
  /** I tipi di pelle senza il numero e, sul telefono, su una riga che scorre col dito. */
  pelli: true,
  /** Spazi regolari: meno vuoto in cima, foto delle categorie più bassa, la stessa distanza fra i blocchi. */
  spazi: true,
  /** Le scritte piccole (occhielli, marche) in minuscolo, senza lettere distanziate. */
  scritte: true,
  /** I quattro test della home nelle due mezzelune (components/blocchi/TestVivi.tsx, test-vivi.css). Scelta 109 del PO, 25/12:
      dei quattro blocchi provati entra solo questo; apertura, scaffale e tipi di pelle restano com'erano. */
  test: true,
  /** La materia nuova: vetro satinato e mezzelune disegnate (app/materia.css, app/lune.css, components/Lune.tsx, public/lune,
      scripts/disegni). Scelta 228 del PO, 27/12, poi il 28/12 «puoi sviluppare il nuovo skinmatch con lo stile che abbiamo fatto». Le due facce
      dell'apertura restano fotografie. */
  materia: true,
};
export type Ritocco = keyof typeof RITOCCHI;

const prova = process.env.NEXT_PUBLIC_RITOCCHI;
export const acceso = (r: Ritocco) => (prova ? prova === 'tutti' || prova.split(',').includes(r) : RITOCCHI[r]);
export const CLASSI = (Object.keys(RITOCCHI) as Ritocco[]).filter(acceso).map((r) => ` r-${r}`).join('');
