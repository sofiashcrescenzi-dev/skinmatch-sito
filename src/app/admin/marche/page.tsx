import Marche from '@/components/admin/Marche';
import { PRODOTTI } from '@/lib/catalogo';
import { slugMarca } from '@/lib/percorsi';

// quanti prodotti ha ogni marca nel catalogo del sito: si conta qui, alla build, e al browser arriva solo il conto
export default function AdminMarche() {
  const prodotti: Record<string, number> = {};
  for (const p of PRODOTTI) if (p.brand) prodotti[slugMarca(p.brand)] = (prodotti[slugMarca(p.brand)] || 0) + 1;
  return <Marche prodotti={prodotti} />;
}
