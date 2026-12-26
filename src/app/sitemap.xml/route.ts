// L'indice delle sitemap: un file per sezione. Vedi src/lib/sitemap.ts.
import { indice, xml } from '@/lib/sitemap';
import { scelte } from '@/lib/mappe';

export const dynamic = 'force-static';

export function GET() {
  const s = scelte();
  return xml(indice([...(s.strategia.length ? ['sitemap-strategia.xml'] : []), 'sitemap-importanti.xml']));
}
