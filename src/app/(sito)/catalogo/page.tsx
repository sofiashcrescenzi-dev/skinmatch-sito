import Dipinto from '@/components/Dipinto';
import Link from 'next/link';
import Catalogo from '@/components/Catalogo';
import { CATALOGO } from '@/lib/dati';
import { perCategoria } from '@/lib/letture';
import { letturaDi } from '@/components/Letture';

export default function CatalogoPage() {
  // quando si sceglie una tipologia, gli stessi articoli della sua pagina
  const letture = Object.fromEntries(CATALOGO.categorie.map((c) => [c.id, perCategoria(c.id).map(letturaDi)]));
  return (
    <main className="contenitore sezione pila elenco" style={{ ['--gap' as string]: 'clamp(28px, 5vw, 48px)' }}>
      <header className="con-dipinto">
        <span className="etichetta">Il catalogo</span>
        <h1 className="sopratitolo">I prodotti, con la loro scheda</h1>
        <Dipinto nome="catalogo" />
        <p className="intro">Per ognuno gli attivi e le percentuali, per quale pelle, quanto è forte e quanto costa. Scegli cosa cerchi, poi filtra per prezzo, pelle, attivo e marca; se preferisci partire dalla tua pelle, <Link href="/test" className="link">fai il test</Link>.</p>
      </header>
      <Catalogo letture={letture} />
    </main>
  );
}
