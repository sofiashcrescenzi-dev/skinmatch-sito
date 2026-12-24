import Link from 'next/link';
import Catalogo from '@/components/Catalogo';

export default function CatalogoPage() {
  return (
    <main className="contenitore pagina">
      <header className="ap">
        <div className="ap-testa">
          <h1>I prodotti, con la loro scheda</h1>
          <p className="ap-intro">Scegli che cosa cerchi, poi filtra per pelle, attivo e marca. Se preferisci partire dalla tua pelle, <Link href="/test" className="link">fai il test</Link>.</p>
        </div>
      </header>
      <Catalogo />
    </main>
  );
}
