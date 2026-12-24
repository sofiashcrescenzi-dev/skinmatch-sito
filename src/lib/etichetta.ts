// GLI ATTIVI SULL'ETICHETTA (24/12/2026, restyling 2027): nell'elenco degli ingredienti gli attivi della scheda sono in grassetto,
// così si vede a che punto stanno. L'INCI è in latino e in inglese, la scheda in italiano: qui c'è come si riconoscono.
const COME: Record<string, RegExp> = {
  'vitamina C': /ascorb/i, 'vitamina E': /tocopher/i, niacinamide: /^niacinamide$/i, retinolo: /^retinol$/i, retinale: /^retinal(dehyde)?$/i,
  'retinoide estere': /retinyl|retinoate/i, 'acido glicolico': /^glycolic acid/i, 'acido lattico': /^lactic acid/i, 'acido mandelico': /^mandelic acid/i,
  PHA: /gluconolactone|lactobionic|polyhydroxy/i, 'acido salicilico': /^salicylic acid/i, LHA: /capryloyl salicylic/i, 'acido azelaico': /azela/i,
  'acido ialuronico': /hyaluron/i, ceramidi: /^ceramide|sphingosine/i, centella: /centella|madecass|asiatic/i, peptidi: /peptide/i,
  'acido tranexamico': /tranexamic/i, thiamidol: /thiamidol|isobutylamido/i, arbutina: /arbutin/i, pantenolo: /panthenol/i, urea: /^urea$/i,
  bakuchiol: /bakuchiol/i, zinco: /^zinc /i, 'acido ferulico': /^ferulic acid/i, allantoina: /^allantoin/i, squalano: /^squalane/i, caffeina: /^caffeine/i,
};
export const eAttivo = (ingrediente: string, attivi: string[]) => attivi.some((a) => COME[a]?.test(ingrediente.trim()));
