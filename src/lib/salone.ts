// IL SALONE, LATO PAGINA (5/12/2026): le stanze, le regole e le parole di salute (le stesse di worker/salone.js, SALUTE).
export const STANZE: [string, string, string][] = [
  ['domande', 'Domande', 'Routine, ingredienti, abbinamenti: chiedi e rispondi.'],
  ['storie', 'Storie', 'Il diario di una routine: cosa hai cambiato e cosa è successo.'],
  ['prodotti', 'Prodotti alla prova', 'Com’è andata con un prodotto del catalogo.'],
  ['medico', 'Lo chiedo al medico', 'Domande generali per il medico: sceglie lui a quali rispondere.'],
];
export const SALUTE = /\b(gravidanz|incinta|allatt|rosacea|psorias|dermatit|eczem|acne\b|isotretinoin|roaccutan|tretinoin|antibiotic|cortison|minoxidil|finasterid|spironolatton|menopaus|tiroid|diabet|policistic|pcos|lupus|vitiligin|melanom|tumor|cancro|chemioterap|farmac|ricett|diagnos|alopeci|cheloid|herpes|micosi|scabbia|orticari|psicofarmac|antidepress)/i;
// S2: le regole del Salone (bozza di strategia/salone-proposta.md, da far leggere a Sofia)
export const REGOLE = [
  'Qui si parla di routine, prodotti, ingredienti, esperienze. Non si chiedono e non si danno diagnosi o cure: «cos’è questo?» e «cosa prendo?» vanno chieste a un medico.',
  'Non si contraddice quello che ha detto il tuo medico.',
  'Niente farmaci con ricetta, niente fai-da-te pericolosi (acidi in casa, bicarbonato, dentifricio sui brufoli).',
  'Niente foto: in questa prima versione il Salone è solo testo.',
  'Racconta la tua esperienza come tua: «a me ha fatto così», non «funziona» o «cura».',
  'Niente pubblicità, niente link a negozi, niente codici sconto personali. Chi lavora per una marca lo dice.',
  'Rispetto: niente giudizi sulla pelle degli altri.',
  'I medici rispondono a domande generali; non sono un servizio di consulto né di urgenza.',
  'I primi post di ogni iscritto li guardiamo prima di pubblicarli.',
  'Puoi cancellare tutto quello che hai scritto, quando vuoi.',
];
