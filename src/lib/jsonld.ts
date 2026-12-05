// I DATI STRUTTURATI COME OGGETTO UNICO (29/11/2026, Friday dai «Guasti nelle pagine» di admin › Test, sì del PO): un solo
// oggetto con «@context» e «@graph» al posto della lista di oggetti. Safari su iPhone si inceppa sulle liste di JSON-LD
// (bug WebKit 255764: 8 dei 9 guasti); Google legge @graph allo stesso modo.
type Nodo = Record<string, unknown>;
export const grafo = (nodi: Nodo[]) => ({
  '@context': 'https://schema.org',
  '@graph': nodi.map((n) => Object.fromEntries(Object.entries(n).filter(([k]) => k !== '@context'))),
});
