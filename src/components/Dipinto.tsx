import Lune, { haLune } from '@/components/Lune';

// IL SEGNO NELLE TESTATE CHE APRIVANO CON LE PAROLE E BASTA (28/12/2026): le due mezzelune disegnate, al posto degli
// acquerelli del 26/12. Il testo gli gira intorno e non ci passa mai sotto. Con «materia» spenta tornano gli acquerelli.
const MISURE = { biotipi: [480, 479], ingredienti: [480, 479], catalogo: [480, 480], marche: [479, 480], integratori: [480, 480], assistenti: [480, 480], sapevi: [480, 479] } as const;
const SCENE: Record<keyof typeof MISURE, string> = {
  biotipi: 'normale', ingredienti: 'cat-sieri', catalogo: 'cat-creme', marche: 'fam-farmacia', integratori: 'cat-integratori', assistenti: 'test-viso', sapevi: 'riv-metodo',
};

export default function Dipinto({ nome }: { nome: keyof typeof MISURE }) {
  if (haLune(SCENE[nome])) return <span className="dipinto"><Lune nome={SCENE[nome]} modo="solo" priorita larga="(max-width: 760px) 70px, 130px" /></span>;
  const [l, a] = MISURE[nome];
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="dipinto" src={`/acquerelli/${nome}.webp`} alt="" width={l} height={a} decoding="async" />;
}
