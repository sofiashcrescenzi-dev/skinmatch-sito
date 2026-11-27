'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { visibile } from '@/lib/conto';

// LA VOCE DEL MENU (27/11/2026): «Il mio Skinmatch» per chi è dentro. In prova non compare a nessun altro; quando
// Federico apre (APERTO_A_TUTTI in lib/conto.ts) diventa «Entra» per tutti.
export default function VoceConto({ classe, menu = false }: { classe: string; menu?: boolean }) {
  const [si, setSi] = useState(false);
  useEffect(() => setSi(visibile()), []);
  if (!si) return null;
  return <Link href="/il-mio-skinmatch" className={classe}>{menu ? 'Il mio Skinmatch' : 'Il mio Skinmatch'}</Link>;
}
