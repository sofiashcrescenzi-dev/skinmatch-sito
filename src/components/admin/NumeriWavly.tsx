'use client';

import { useApi, Vuoto, quando } from './base';
import { Colonne, numero } from './grafici';

// ⚠️ I NUMERI DEI SOCIAL DA WAVLY (5/12/2026, Federico: «da integrare i dati social prendendoli da Wavly»). Il Worker
// legge l'API di sola lettura dello spazio Skinmatch (/api/admin/wavly → wavly.dev/api/esterno/numeri, chiave nel segreto
// WAVLY_CHIAVE: il browser non la vede). Profili, follower giorno per giorno, gli ultimi post e cosa c'è in calendario.
// Dove una rete non c'è ancora (TikTok e Threads, da ricollegare coi permessi nuovi) lo dice, invece di mostrare zeri.
type Profilo = { piattaforma: string; account: string; follower: number | null; video: number | null; visualizzazioni: number | null; like_totali: number | null; follower_30_giorni_fa: number | null };
type Giorno = { giorno: string; piattaforma: string; follower: number | null; visualizzazioni: number | null };
type PostW = { piattaforma: string; titolo: string | null; creato: string; visualizzazioni: number | null; mi_piace: number | null; commenti: number | null; condivisioni: number | null; link: string | null };
type W = { aggiornato: string; profili: Profilo[]; serie: Giorno[]; post: PostW[]; in_calendario: Record<string, number> };

const RETI: [string, string, string][] = [['instagram', 'Instagram', 'var(--f4)'], ['tiktok', 'TikTok', 'var(--cacao)'], ['youtube', 'YouTube', 'var(--f5)'], ['facebook', 'Facebook', 'var(--f3)'], ['threads', 'Threads', 'var(--grigio)']];
const NOME_STATO: Record<string, string> = { da_approvare: 'da approvare', pronto: 'pronti', caricato: 'caricati', programmato: 'programmati', pubblicato: 'pubblicati', scartato: 'scartati' };

export default function NumeriWavly() {
  const w = useApi<W>('/api/admin/wavly');
  if (w.errore) return <Vuoto>I numeri da Wavly non arrivano: {w.errore}</Vuoto>;
  if (!w.dati) return <Vuoto>Carico i numeri da Wavly…</Vuoto>;
  const d = w.dati;
  const per = (r: string) => d.profili.find((p) => p.piattaforma === r);
  const giorni = [...new Set(d.serie.map((x) => x.giorno))].sort().slice(-60);
  const conDati = RETI.filter(([r]) => d.serie.some((x) => x.piattaforma === r && x.follower != null));
  const dati = giorni.map((g) => ({
    k: g, etichetta: new Date(g).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }), lunga: new Date(g).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }),
    ...Object.fromEntries(conDati.map(([r]) => [r, d.serie.find((x) => x.giorno === g && x.piattaforma === r)?.follower ?? 0])),
  }));
  return (
    <section className="pila" style={{ ['--gap' as string]: '14px' }}>
      <div className="ms-riga" style={{ justifyContent: 'space-between' }}>
        <h2 className="titolo-2">I profili, da Wavly</h2>
        <span className="piccolo">Aggiornato {quando(d.aggiornato)}</span>
      </div>
      <div className="adm-numeri">
        {RETI.map(([r, nome]) => {
          const p = per(r);
          if (!p) return <div key={r}><span className="piccolo">{nome}</span><b>—</b><span className="piccolo">non collegato in Wavly</span></div>;
          const delta = p.follower != null && p.follower_30_giorni_fa != null ? p.follower - p.follower_30_giorni_fa : null;
          return (
            <div key={r}>
              <span className="piccolo">{nome} · {p.account}</span>
              <b>{numero(p.follower)}</b>
              <span className="piccolo">follower{delta != null ? ` · ${delta >= 0 ? '+' : ''}${delta} in 30 giorni` : ''}{p.visualizzazioni ? ` · ${numero(p.visualizzazioni)} visualizzazioni` : ''}</span>
            </div>
          );
        })}
      </div>
      {dati.length > 1 && conDati.length > 0
        ? <div className="carta pila"><Colonne titolo="Follower per giorno" dati={dati} serie={conDati.map(([r, nome, colore]) => ({ chiave: r, nome, colore }))} /></div>
        : <Vuoto>L’andamento dei follower compare dal secondo giorno di numeri.</Vuoto>}
      {Object.keys(d.in_calendario || {}).length > 0 && (
        <p className="piccolo">In calendario da oggi: {Object.entries(d.in_calendario).map(([k, n]) => `${n} ${NOME_STATO[k] || k}`).join(' · ')}.</p>
      )}
      <h3 className="titolo-3">Gli ultimi post</h3>
      {!d.post.length ? <Vuoto>Nessun post coi numeri, per ora.</Vuoto> : (
        <div className="adm-tabella"><table><thead><tr><th>Post</th><th>Rete</th><th className="num">Visualizz.</th><th className="num">Mi piace</th><th className="num">Commenti</th><th className="num">Condivisioni</th></tr></thead>
          <tbody>{d.post.slice(0, 30).map((p, i) => (
            <tr key={i}>
              <td>{p.link ? <a href={p.link} target="_blank" rel="noopener" className="link">{p.titolo || 'senza titolo'}</a> : (p.titolo || 'senza titolo')}<br /><span className="piccolo">{quando(p.creato)}</span></td>
              <td>{RETI.find(([r]) => r === p.piattaforma)?.[1] || p.piattaforma}</td>
              <td className="num">{numero(p.visualizzazioni)}</td><td className="num">{numero(p.mi_piace)}</td><td className="num">{numero(p.commenti)}</td><td className="num">{numero(p.condivisioni)}</td>
            </tr>
          ))}</tbody></table></div>
      )}
    </section>
  );
}
