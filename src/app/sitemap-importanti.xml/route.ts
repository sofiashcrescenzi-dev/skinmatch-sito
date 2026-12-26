// Vedi src/lib/mappe.ts.
import { scelta } from '@/lib/mappe';
import { xml } from '@/lib/sitemap';

export const dynamic = 'force-static';

export function GET() {
  return xml(scelta('importanti'));
}
