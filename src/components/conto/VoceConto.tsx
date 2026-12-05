'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { visibile, dentro } from '@/lib/conto';

// LA VOCE DEL MENU (27/11/2026): «Il mio Skinmatch». Chi è dentro va nell'area, gli altri su /accedi (5/12/2026: l'area
// si apre solo con la sessione).
export default function VoceConto({ classe }: { classe: string; menu?: boolean }) {
  const [si, setSi] = useState(false);
  const [su, setSu] = useState('/accedi');
  useEffect(() => { setSi(visibile()); setSu(dentro() ? '/il-mio-skinmatch' : '/accedi'); }, []);
  if (!si) return null;
  return <Link href={su} className={classe}>Il mio Skinmatch</Link>;
}
