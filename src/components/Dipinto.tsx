// GLI ACQUERELLI NELLE TESTATE (26/12/2026, il PO: «i nuovi stili sono da integrare anche sui vari siti»; Skinmatch si
// abbellisce soltanto, il 24/12): lo stile SK1 dei social nelle sole pagine che aprivano con le parole e basta. Home,
// test, Salone e le pagine con la fotografia restano come sono. Un'immagine nel documento, niente script: il testo le gira
// intorno e non ci passa mai sotto. I prodotti sono inventati, senza marca.
const MISURE = { biotipi: [480, 479], ingredienti: [480, 479], catalogo: [480, 480], marche: [479, 480], integratori: [480, 480], assistenti: [480, 480], sapevi: [480, 479] } as const;

export default function Dipinto({ nome }: { nome: keyof typeof MISURE }) {
  const [l, a] = MISURE[nome];
  return <img className="dipinto" src={`/acquerelli/${nome}.webp`} alt="" width={l} height={a} decoding="async" />;
}
