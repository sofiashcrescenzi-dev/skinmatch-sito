'use client';

import SalvaImmagine from './SalvaImmagine';
import { useEffect, useState } from 'react';
import CalendarioPost, { quandoDi, type Cal } from './CalendarioPost';
import SezionePubblica, { Collegamenti, COLLEGABILI, DatiPubblica, RetiPredefinite } from './PubblicaPost';
import NumeriSocial from './NumeriSocial';
import NumeriWavly from './NumeriWavly';
import { SOCIAL, POST, RETI, LIMITI, type Social as Doc, type Rete, type Post } from '@/lib/social';
import { useDocumento, useApi, invia, BarraSalva, Campo, Testo, Titolo, Vuoto, quando } from './base';

// I SOCIAL DI SKINMATCH (8/11/2026, il PO: «creare nell'admin di skinmatch anche tutta l'infrastruttura social. quindi
// anche qui il linktree stessa struttura degli altri, tutti i loghi, background, descrizioni che servono per instagram,
// tiktok, thread e youtube»). Quattro parti: i profili (testi pronti da copiare, coi caratteri contati), la card dei
// social (dal 14/12/2026 skinmatch.it/card, scritta in Wavly), il kit delle immagini e la voce, il piano dei post con
// didascalie e file. I profili e la nota della card sono il documento «social» (Salva, poi Pubblica); lo stato dei post si
// salva subito (D1 social_stato).
// ⚠️ 29/11/2026 sera, Federico: «il punto per sofia non serve nella parte piano (rinominiamolo piano editoriale). La parte
// Numeri deve essere ben fatta, non sti quadratini deve essere una dashboard ben fatta. Profili e kit e voce da fondere».
// Le parti: Calendario · Piano editoriale (con «Programma» sotto ogni post) · Numeri (NumeriSocial.tsx) · Profili, kit e
// voce · La card · Impostazioni (social collegati e reti predefinite).

// ⚠️ LA CARD DEI SOCIAL (14/12/2026, Federico: «mi ricordo di averti chiesto di sviluppare i linktree di skinmatch con i
// tracciamenti tiktok instagram etc come fatto per gli altri brand […] su admin skinmatch sono ancora skinmatch.it/link
// unico»). Un indirizzo per bio, così ogni tocco dice da quale social arriva; /link va in 301 alla card (worker/card.js).
// I tasti, la frase, i profili e «Da guardare» si scrivono in Wavly, come per gli altri marchi: qui restano gli indirizzi da
// copiare, i clic degli ultimi 30 giorni (da Wavly, /api/admin/wavly) e la nota in fondo.
const CARD = 'https://skinmatch.it/card';
const BIO: [string, string, string][] = [['instagram', 'Instagram', 'ig'], ['tiktok', 'TikTok', 'tt'], ['youtube', 'YouTube', 'yt'], ['threads', 'Threads', 'th'], ['facebook', 'Facebook', 'fb']];
const SIGLA: Record<string, string> = Object.fromEntries(BIO.map(([k, , s]) => [k, s]));
const WAVLY_CARD = 'https://wavly.dev/app#/card/skinmatch';
const LOGHI: [string, string, boolean][] = [['logo.svg', 'Logo', false], ['logo-chiaro.svg', 'Logo chiaro', true], ['segno.svg', 'Segno', false], ['segno-chiaro.svg', 'Segno chiaro', true]];
const CARTE = ['acneica', 'calma', 'capelli-secchi', 'cute-grassa', 'cute-secca', 'difese', 'disidratata-sensibile', 'energia', 'equilibrato', 'equilibrio', 'generica', 'imperfezioni-interno', 'normale-disidratata', 'normale', 'omega-3', 'pelle-idratazione', 'pelle-mista', 'preparazione-sole', 'riposo', 'seborroica-disidratata', 'seborroica-idratata', 'seborroico', 'secca-disidratata', 'secca', 'secco-desquamante', 'sostegno-capelli', 'tono-collagene', 'unghie-fragili', 'vitamina-d'];
const KIT: { file: string; nome: string; misura: string; uso: string }[] = [
  { file: 'avatar-1080.png', nome: 'Foto profilo', misura: '1080 × 1080', uso: 'Instagram, TikTok, Threads: il segno su cacao, leggibile anche a 110 px' },
  { file: 'youtube-avatar-800.png', nome: 'Foto del canale YouTube', misura: '800 × 800', uso: 'YouTube › Personalizza canale › Branding' },
  { file: 'youtube-banner-2560x1440.png', nome: 'Copertina YouTube', misura: '2560 × 1440', uso: 'YouTube › Branding › Immagine del banner (la scritta sta nella zona sicura)' },
  { file: 'evidenza-test.png', nome: 'Storia in evidenza «Il test»', misura: '1080 × 1920', uso: 'Instagram › Storie in evidenza › copertina' },
  { file: 'evidenza-biotipi.png', nome: 'Storia in evidenza «Biotipi»', misura: '1080 × 1920', uso: 'Instagram › Storie in evidenza › copertina' },
  { file: 'evidenza-attivi.png', nome: 'Storia in evidenza «Attivi»', misura: '1080 × 1920', uso: 'Instagram › Storie in evidenza › copertina' },
  { file: 'evidenza-routine.png', nome: 'Storia in evidenza «Routine»', misura: '1080 × 1920', uso: 'Instagram › Storie in evidenza › copertina' },
  { file: 'evidenza-miti.png', nome: 'Storia in evidenza «Miti»', misura: '1080 × 1920', uso: 'Instagram › Storie in evidenza › copertina' },
  { file: 'sfondo-storia-1080x1920.png', nome: 'Sfondo per le storie', misura: '1080 × 1920', uso: 'Storie e video verticali: cacao con la striscia dei fototipi' },
  { file: 'sfondo-post-1080x1350.png', nome: 'Sfondo per i post, scuro', misura: '1080 × 1350', uso: 'Post e caroselli su cacao' },
  { file: 'sfondo-chiaro-1080x1350.png', nome: 'Sfondo per i post, chiaro', misura: '1080 × 1350', uso: 'Post e caroselli su latte' },
];
// 8/11, il PO su Aida: «troppo sensuale, va cambiata con qualcosa di simile ma meno sensuale» → Samanta è la voce in uso.
// Le altre restano qui da ascoltare: per cambiare basta dirlo, rifare le voci di tutti i video costa circa 4.300 caratteri.
const VOCI = [
  { file: 'samanta.mp3', nome: 'Samanta, la voce in uso', nota: '«Reassuring, Warm and Deep»: calda e profonda come Aida, senza il tono sussurrato.' },
  { file: 'aida.mp3', nome: 'Aida, la voce di prima', nota: 'Per il PO troppo sensuale: profonda e intima, 1,8 parole al secondo.' },
  { file: 'beatrice.mp3', nome: 'Beatrice, «Warm and Reassuring»', nota: 'Rassicurante e raffinata, più chiara di Samanta. 2,5 parole al secondo.' },
  { file: 'violetta.mp3', nome: 'Violetta, «Warm, Clear and Engaging»', nota: 'Calda e chiara, la voce femminile italiana più usata della libreria. 2,7 parole al secondo.' },
  { file: 'luna.mp3', nome: 'Luna, «Natural, Measured and Confident»', nota: 'Giovane, misurata, nata per spiegare. 2,8 parole al secondo.' },
];
// ⚠️ UNA DIDASCALIA SOLA (19/11/2026, Federico: «togliere le caption su Threads, uniformare caption TikTok e Instagram,
// anche YouTube, ma mettermi comunque il titolo per YT a parte; per i caroselli eliminare YouTube oltre che Threads»).
// La didascalia di Instagram vale per TikTok e YouTube; il titolo YouTube a parte, solo nei video.
// ⚠️ IL TITOLO DEI CAROSELLI SU TIKTOK (14/12/2026, Federico: «sui caroselli tiktok fa mettere un titolo, va creato anche quello e
// da copiare come fatto per titolo youtube»): TikTok chiede un titolo ai post foto, al massimo 90 caratteri. Sta in
// didascalie.tiktok_titolo del post.json; se manca si usa il titolo del post.
const didascalieDi = (p: Post): [string, string, number][] => {
  const d = p.didascalie as Record<string, string>;
  const una = d.instagram || d.tiktok || '';
  const out: [string, string, number][] = [[p.tipo === 'video' ? 'Instagram, TikTok e YouTube' : 'Instagram e TikTok', una, 2200]];
  if (p.tipo === 'video' && d.youtube_titolo) out.push(['YouTube, titolo', d.youtube_titolo, 100]);
  if (p.tipo === 'carosello') out.push(['TikTok, titolo', (d.tiktok_titolo || p.titolo || '').slice(0, 90), 90]);
  return out.filter(([, t]) => t);
};

function Copia({ testo, etichetta = 'Copia' }: { testo: string; etichetta?: string }) {
  const [fatto, setFatto] = useState(false);
  return (
    <button type="button" className="chip" onClick={() => { navigator.clipboard?.writeText(testo).then(() => { setFatto(true); setTimeout(() => setFatto(false), 1500); }).catch(() => {}); }}>
      {fatto ? 'Copiato' : etichetta}
    </button>
  );
}
const Conta = ({ n, max }: { n: number; max: number }) => <span className="piccolo" style={{ color: n > max ? 'var(--attenzione)' : undefined }}>{n}/{max}</span>;

function Profili({ d, metti }: { d: Doc; metti: (r: Rete, k: string, v: string) => void }) {
  const [rete, setRete] = useState<Rete>('instagram');
  const p = d.profili[rete], lim = LIMITI[rete];
  const bio = `${CARD}/${SIGLA[rete]}`;
  return (
    <section className="carta pila" id="sm-profili" style={{ ['--gap' as string]: '12px' }}>
      <h2 className="titolo-3">I testi dei profili</h2>
      <div className="riga-chip">{RETI.map((r) => <button key={r.k} type="button" className="chip" aria-pressed={rete === r.k} onClick={() => setRete(r.k)}>{r.nome}</button>)}</div>
      <div className="adm-due">
        <Campo etichetta="Nome visualizzato"><Testo valore={p.nome} cambia={(v) => metti(rete, 'nome', v)} /></Campo>
        <Campo etichetta="Handle (senza @)"><Testo valore={p.handle} cambia={(v) => metti(rete, 'handle', v.replace(/^@/, '').trim())} /></Campo>
      </div>
      <div className="riga-chip"><Conta n={[...p.nome].length} max={lim.nome} /><Copia testo={p.nome} etichetta="Copia il nome" /><Copia testo={p.handle} etichetta="Copia l’handle" /></div>
      <Campo etichetta={rete === 'youtube' ? 'Descrizione del canale' : 'Bio'}><Testo lungo valore={p.bio} cambia={(v) => metti(rete, 'bio', v)} /></Campo>
      <div className="riga-chip"><Conta n={[...p.bio].length} max={lim.bio} /><Copia testo={p.bio} etichetta={rete === 'youtube' ? 'Copia la descrizione' : 'Copia la bio'} /></div>
      <div className="adm-due">
        <Campo etichetta="Indirizzo del profilo" aiuto="L’indirizzo del profilo che esiste. Le icone della card dei social si cambiano in Wavly › Card."><Testo valore={p.url} placeholder={`${RETI.find((r) => r.k === rete)?.base}…`} cambia={(v) => metti(rete, 'url', v.trim())} /></Campo>
        <Campo etichetta="Categoria del profilo"><Testo valore={p.categoria} cambia={(v) => metti(rete, 'categoria', v)} /></Campo>
      </div>
      <div className="riga-chip"><span className="piccolo">Il link da mettere nella bio: <b>{bio.replace('https://', '')}</b></span><Copia testo={bio} etichetta="Copia il link" /></div>
      {/* ⚠️ LA VOCE SINTETICA SI DICHIARA SU OGNI RETE (20/11/2026, revisione privacy punto 10): non solo su TikTok. */}
      {rete === 'tiktok' && <p className="piccolo">Su TikTok, per ogni video con la voce sintetica: «Contenuto generato dall’IA» attivo.</p>}
      {rete === 'instagram' && <p className="piccolo">Su Instagram, per ogni video con la voce sintetica: Impostazioni avanzate › «Etichetta IA» attiva.</p>}
      {rete === 'youtube' && <p className="piccolo">Su YouTube, per ogni video con la voce sintetica: «Contenuti alterati o sintetici» › Sì.</p>}
    </section>
  );
}

type CardW = { marchio: string; indirizzo: string; tasti: { codice: string; etichetta: string; attivo: boolean }[]; clic30: { codice: string; fonte: string; n: number }[] };
const NOME_FONTE: Record<string, string> = { ...Object.fromEntries(BIO.map(([k, n]) => [k, n])), diretto: 'Senza social (link scritto a mano)', bio: 'Senza social (link scritto a mano)' };
// i codici dei tocchi: quello del tasto, «social-<rete>» per le icone dei profili, «post-<n>» per «Da guardare», «home» in fondo
function nomeTocco(codice: string, tasti: CardW['tasti']) {
  const t = tasti.find((x) => x.codice === codice);
  if (t) return `${t.etichetta}${t.attivo ? '' : ' (spento)'}`;
  if (codice.startsWith('social-')) return `L’icona di ${NOME_FONTE[codice.slice(7)] || codice.slice(7)}`;
  if (codice.startsWith('post-')) return `Da guardare, il post ${codice.slice(5)}`;
  if (codice === 'home') return 'skinmatch.it, in fondo';
  return codice;
}
const somma = (righe: { chiave: string; n: number }[]) => Object.entries(righe.reduce<Record<string, number>>((a, r) => ({ ...a, [r.chiave]: (a[r.chiave] || 0) + r.n }), {})).sort((a, b) => b[1] - a[1]);

function Clic() {
  const w = useApi<{ card?: CardW[] }>('/api/admin/wavly');
  if (w.errore) return <Vuoto>I clic arrivano da Wavly, che ora non risponde: {w.errore}</Vuoto>;
  if (!w.dati) return <Vuoto>Carico i clic da Wavly…</Vuoto>;
  const c = (w.dati.card || []).find((x) => x.marchio === 'skinmatch');
  if (!c) return <Vuoto>Wavly non manda ancora i clic della card: arrivano col suo prossimo aggiornamento.</Vuoto>;
  const tot = c.clic30.reduce((a, x) => a + x.n, 0);
  if (!tot) return <Vuoto>Nessun tocco negli ultimi 30 giorni. Si contano da quando le bio portano a skinmatch.it/card.</Vuoto>;
  const perTasto = somma(c.clic30.map((x) => ({ chiave: x.codice, n: x.n })));
  const perSocial = somma(c.clic30.map((x) => ({ chiave: x.fonte, n: x.n })));
  return (
    <div className="pila" style={{ ['--gap' as string]: '12px' }}>
      <p className="piccolo"><b>{tot}</b> {tot === 1 ? 'tocco' : 'tocchi'} negli ultimi 30 giorni, senza cookie.</p>
      <div className="adm-tabella"><table><thead><tr><th>Tasto</th><th className="num">Tocchi</th></tr></thead>
        <tbody>{perTasto.map(([k, n]) => <tr key={k}><td>{nomeTocco(k, c.tasti)}</td><td className="num">{n}</td></tr>)}</tbody></table></div>
      <div className="adm-tabella"><table><thead><tr><th>Da quale social</th><th className="num">Tocchi</th></tr></thead>
        <tbody>{perSocial.map(([k, n]) => <tr key={k}><td>{NOME_FONTE[k] || k}</td><td className="num">{n}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function LaCard({ d, cambia }: { d: Doc; cambia: (l: Doc['link']) => void }) {
  return (
    <section className="carta pila" style={{ ['--gap' as string]: '12px' }}>
      <h2 className="titolo-3">La card dei social</h2>
      <p className="piccolo">Nella bio di ogni social va il suo indirizzo: così ogni tocco dice da dove arriva. È la stessa pagina; skinmatch.it/link porta qui da solo.</p>
      <div className="pila" style={{ ['--gap' as string]: '8px' }}>
        {BIO.map(([k, nome, sigla]) => (
          <div key={k} className="riga-chip" style={{ justifyContent: 'space-between' }}>
            <span className="piccolo" style={{ minWidth: 0 }}><b>{nome}</b> · <a className="link" href={`/card/${sigla}`} target="_blank" rel="noopener">skinmatch.it/card/{sigla}</a></span>
            <Copia testo={`${CARD}/${sigla}`} />
          </div>
        ))}
      </div>
      <p className="piccolo">I tasti, la frase, i profili e «Da guardare» si cambiano in <a className="link" href={WAVLY_CARD} target="_blank" rel="noopener">Wavly › Card</a>: sul sito compaiono entro 15 secondi, senza pubblicare.</p>
      <h3 className="titolo-3">I tocchi</h3>
      <Clic />
      <Campo etichetta="Nota in fondo alla card"><Testo lungo valore={d.link.piede} cambia={(v) => cambia({ ...d.link, piede: v })} /></Campo>
    </section>
  );
}

function Kit() {
  return (
    <section className="carta pila" id="sm-kit" style={{ ['--gap' as string]: '12px' }}>
      <h2 className="titolo-3">Il kit delle immagini</h2>
      <p className="piccolo">Dal marchio Fototipi (media/brand/IDENTITA.md). Tocca un’immagine per aprirla, o «Salva sul telefono» per averla nelle Foto.</p>
      <div className="griglia" style={{ ['--min' as string]: '170px' }}>
        {KIT.map((k) => (
          <div key={k.file} className="pila" style={{ ['--gap' as string]: '6px' }}>
          <a href={`/social/kit/${k.file}`} target="_blank" rel="noopener" className="pila" style={{ ['--gap' as string]: '6px', textDecoration: 'none', color: 'inherit' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/social/kit/${k.file}`} alt="" loading="lazy" style={{ width: '100%', aspectRatio: k.misura.includes('1920') ? '9 / 16' : k.misura.includes('1440') ? '16 / 9' : k.misura.includes('1350') ? '4 / 5' : '1', objectFit: 'cover', borderRadius: 12, background: 'var(--velo)' }} />
            <b style={{ fontSize: 14 }}>{k.nome}</b>
            <span className="piccolo">{k.misura} · {k.uso}</span>
          </a>
          <SalvaImmagine src={`/social/kit/${k.file}`} />
          </div>
        ))}
      </div>
      <h3 className="titolo-3">I loghi</h3>
      <div className="griglia" style={{ ['--min' as string]: '170px' }}>
        {LOGHI.map(([file, nome, scuro]) => (
          <div key={file} className="pila" style={{ ['--gap' as string]: '6px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/brand/${file}`} alt="" loading="lazy" style={{ width: '100%', height: 90, objectFit: 'contain', borderRadius: 12, padding: 12, background: scuro ? 'var(--cacao)' : 'var(--velo)' }} />
            <b style={{ fontSize: 14 }}>{nome}</b>
            <SalvaImmagine src={`/brand/${file}`} />
          </div>
        ))}
      </div>
      <h3 className="titolo-3">Le card di condivisione dei test</h3>
      <p className="piccolo">Le immagini che escono con «Condividi il risultato», una per biotipo o tema.</p>
      <div className="griglia" style={{ ['--min' as string]: '150px' }}>
        {CARTE.map((f) => (
          <div key={f} className="pila" style={{ ['--gap' as string]: '6px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/condividi/${f}.jpg`} alt="" loading="lazy" style={{ width: '100%', borderRadius: 12, background: 'var(--velo)' }} />
            <b style={{ fontSize: 14 }}>{f.replace(/-/g, ' ')}</b>
            <SalvaImmagine src={`/condividi/${f}.jpg`} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Voce() {
  return (
    <section className="carta pila" id="sm-voce" style={{ ['--gap' as string]: '10px' }}>
      <h2 className="titolo-3">La voce dei video</h2>
      <p className="piccolo">In uso: Samanta, calda e profonda ma meno sensuale di Aida. Tutti i video sono fatti con lei; le altre si ascoltano qui, con la stessa frase.</p>
      {VOCI.map((v) => (
        <div key={v.file} className="pila" style={{ ['--gap' as string]: '4px' }}>
          <b style={{ fontSize: 15 }}>{v.nome}</b>
          <audio controls preload="none" src={`/social/voce/${v.file}`} style={{ width: '100%', maxWidth: 420 }} />
          <span className="piccolo">{v.nota}</span>
        </div>
      ))}
    </section>
  );
}

type Stato = { id: string; stato: string; link: string | null; chi: string | null; aggiornato_il: string };
// ⚠️ SALVARE I FILE DAL TELEFONO (13/11/2026, Federico: «serve un modo semplice di scaricare le immagini e i video»).
// Sul telefono si passa tutto al foglio di condivisione del sistema (una volta sola, tutte le slide insieme): da li
// «Salva in Foto». Dove la condivisione di file non c'e (il computer), ogni file si scarica con un clic.
function Salva({ p }: { p: Post }) {
  const [msg, setMsg] = useState('');
  const salva = async () => {
    setMsg('Preparo i file…');
    try {
      const file = await Promise.all(p.file.map(async (f) => {
        const r = await fetch(`${p.base}/${f}`);
        const b = await r.blob();
        return new File([b], `${p.slug || p.id}-${f}`, { type: b.type || (f.endsWith('.mp4') ? 'video/mp4' : 'image/png') });
      }));
      if (navigator.canShare?.({ files: file })) { await navigator.share({ files: file, title: p.titolo }); setMsg(''); return; }
      for (const f of file) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
        await new Promise((r) => setTimeout(r, 300));
      }
      setMsg('Scaricati.');
    } catch (e) { setMsg((e as Error).name === 'AbortError' ? '' : `Non riesco: ${(e as Error).message}`); }
  };
  return (
    <span className="riga-chip">
      <button type="button" className="bottone" onClick={salva}>{p.file.length > 1 ? `Salva le ${p.file.length} immagini sul telefono` : p.file[0]?.endsWith('.mp4') ? 'Salva il video sul telefono' : 'Salva sul telefono'}</button>
      {msg && <span className="piccolo" role="status">{msg}</span>}
    </span>
  );
}
function UnPost({ p, stato, poi, aperto, quando: q }: { p: Post; stato?: Stato; poi: () => void; aperto?: boolean; quando: { giorno: string; ora: string; spostato: boolean } }) {
  const [aperta, setAperta] = useState(!!aperto);
  const [err, setErr] = useState('');
  const [fatto, setFatto] = useState('');
  // ⚠️ 24/11/2026, Federico: «ci sono pulsanti che non cliccano». «Da pubblicare» su un post già da pubblicare non cambiava
  // niente a vista: ora il bottone dello stato attuale è acceso e ogni tocco dice cosa ha segnato.
  const segna = async (s: string) => { setErr(''); setFatto('Segno…'); try { await invia('/api/admin/social-stato', { id: p.id, stato: s }); setFatto(`Segnato: ${s === 'pubblicato' ? 'pubblicato' : s === 'saltato' ? 'saltato' : 'da pubblicare'}.`); poi(); } catch (e) { setFatto(''); setErr((e as Error).message); } };
  const ora = stato?.stato || 'da_pubblicare';
  const video = p.file.find((f) => f.endsWith('.mp4'));
  return (
    <details className="carta" id={`post-${p.id}`} open={aperto || undefined} onToggle={(e) => setAperta((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
        <span><b>{q.giorno.slice(8, 10)}/{q.giorno.slice(5, 7)} · {p.titolo}</b> <span className="piccolo">· {p.tipo === 'video' ? 'video' : 'carosello'}</span></span>
        <span className="chip tenue">{stato?.stato === 'pubblicato' ? `pubblicato ${quando(stato.aggiornato_il)}` : stato?.stato === 'saltato' ? 'saltato' : 'da pubblicare'}</span>
      </span></summary>
      <div className="pila" style={{ ['--gap' as string]: '10px', marginTop: 10 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {video
            ? <video controls preload="none" poster={`${p.base}/${p.copertina}`} src={`${p.base}/${video}`} style={{ width: 220, maxWidth: '100%', borderRadius: 12, background: 'var(--cacao)' }} />
            // eslint-disable-next-line @next/next/no-img-element
            : <span className="pila" style={{ ['--gap' as string]: '6px' }}><img src={`${p.base}/${p.copertina}`} alt="" style={{ width: 220, maxWidth: '100%', borderRadius: 12 }} /><SalvaImmagine src={`${p.base}/${p.copertina}`} nome={`${p.slug || p.id}-${p.copertina}`} /></span>}
          <div className="pila" style={{ ['--gap' as string]: '6px', flex: '1 1 260px', minWidth: 0 }}>
            <span className="piccolo">Esce il {q.giorno.slice(8, 10)}/{q.giorno.slice(5, 7)} alle {q.ora}{q.spostato ? ' (spostato nel calendario)' : ''} · porta a <a className="link" href={p.pagina} target="_blank" rel="noopener">{p.pagina}</a></span>
            <Salva p={p} />
            <span className="riga-chip">{p.file.map((f) => <a key={f} className="chip" href={`${p.base}/${f}`} download={`${p.slug || p.id}-${f}`}>⬇ {f}</a>)}</span>
            {p.note && <span className="piccolo">{p.note}</span>}
          </div>
        </div>
        {didascalieDi(p).map(([nome, t, lim]) => (
          <div key={nome} className="pila" style={{ ['--gap' as string]: '4px' }}>
            <div className="riga-chip"><b className="piccolo">{nome}</b><span className="piccolo" style={{ color: [...t].length > lim ? 'var(--attenzione)' : undefined }}>{[...t].length}/{lim} caratteri</span><Copia testo={t} /></div>
            <p className="testo" style={{ fontSize: 14.5, whiteSpace: 'pre-line', background: 'var(--velo)', borderRadius: 12, padding: '10px 12px' }}>{t}</p>
          </div>
        ))}
        <div className="riga-chip">
          <button type="button" className="bottone" aria-pressed={ora === 'pubblicato'} onClick={() => segna('pubblicato')}>{ora === 'pubblicato' ? 'Pubblicato ✓' : 'L’ho pubblicato'}</button>
          <button type="button" className="chip" aria-pressed={ora === 'saltato'} onClick={() => segna('saltato')}>Saltato</button>
          <button type="button" className="chip" aria-pressed={ora === 'da_pubblicare'} onClick={() => segna('da_pubblicare')}>Da pubblicare</button>
          {fatto && <span className="piccolo" role="status">{fatto}</span>}
        </div>
        {err && <p className="piccolo" style={{ color: 'var(--attenzione)' }}>{err}</p>}
        {aperta && <SezionePubblica p={p} giorno={q.giorno} ora={q.ora} />}
      </div>
    </details>
  );
}

// il calendario (23/11/2026) e il piano leggono gli stessi stati; dal calendario un tocco apre il post nel piano
function Piano({ apri, cal }: { apri?: string | null; cal: Record<string, Cal> }) {
  const api = useApi<{ stati: Stato[] }>('/api/admin/social-stato');
  const stati = Object.fromEntries((api.dati?.stati || []).map((s) => [s.id, s]));
  // nell'ordine del calendario: il giorno e l'ora spostati dal PO valgono più di quelli del piano
  const prossimi = POST.map((p) => ({ p, q: quandoDi(p, cal[p.id]) })).sort((a, b) => `${a.q.giorno} ${a.q.ora}`.localeCompare(`${b.q.giorno} ${b.q.ora}`));
  useEffect(() => { if (apri) document.getElementById(`post-${apri}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [apri]);
  return (
    <section className="pila" style={{ ['--gap' as string]: '10px' }}>
      <h2 className="titolo-3">Il piano editoriale</h2>
      <p className="piccolo">Un’uscita ogni tre giorni: un video per Reels, Facebook, Threads, TikTok e Shorts, un carosello per Instagram, Facebook, Threads e TikTok (come post foto). Apri un post per i file, le didascalie da copiare e «Programma».</p>
      {!prossimi.length && <Vuoto>I post compaiono qui quando il motore dei video li ha preparati.</Vuoto>}
      {prossimi.map(({ p, q }) => <UnPost key={p.id} p={p} quando={q} stato={stati[p.id]} poi={api.ricarica} aperto={apri === p.id} />)}
    </section>
  );
}

type Parte = 'calendario' | 'piano' | 'numeri' | 'profili' | 'link' | 'impostazioni';
const PARTI: [Parte, string][] = [['calendario', 'Calendario'], ['piano', 'Piano editoriale'], ['numeri', 'Numeri'], ['profili', 'Profili, kit e voce'], ['link', 'La card'], ['impostazioni', 'Impostazioni']];

export default function Social() {
  return <DatiPubblica><SocialDentro /></DatiPubblica>;
}

function SocialDentro() {
  const doc = useDocumento<Doc>('social', SOCIAL);
  // si apre sui numeri (5/12/2026: i dati da Wavly), il calendario è a un tocco
  const [parte, setParte] = useState<Parte>('numeri');
  const [apri, setApri] = useState<string | null>(null);
  // la parte si apre anche dall'indirizzo (#numeri, #piano…); tornando da «Collega TikTok» (o un'altra rete) si apre
  // Impostazioni, dove c'è l'esito
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const h = window.location.hash.slice(1) as Parte;
    if (Object.keys(COLLEGABILI).some((k) => q.has(k))) setParte('impostazioni');
    else if (PARTI.some(([k]) => k === h)) setParte(h);
    const cambia = () => { const x = window.location.hash.slice(1) as Parte; if (PARTI.some(([k]) => k === x)) setParte(x); };
    window.addEventListener('hashchange', cambia);
    return () => window.removeEventListener('hashchange', cambia);
  }, []);
  const vaiA = (k: Parte) => { setParte(k); window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${k}`); };
  const statiApi = useApi<{ stati: Stato[] }>('/api/admin/social-stato');
  const statoDi = (p: Post) => (statiApi.dati?.stati || []).find((s) => s.id === p.id)?.stato || 'da_pubblicare';
  const calApi = useApi<{ calendario: (Cal & { id: string })[] }>('/api/admin/social-calendario');
  const cal: Record<string, Cal> = Object.fromEntries((calApi.dati?.calendario || []).map((c) => [c.id, c]));
  const d = doc.dati;
  if (doc.errore) return <Vuoto>Non riesco a leggere i social: {doc.errore}</Vuoto>;
  if (!d) return <Vuoto>Carico…</Vuoto>;
  const metti = (r: Rete, k: string, v: string) => doc.setDati({ ...d, profili: { ...d.profili, [r]: { ...d.profili[r], [k]: v } } });
  return (
    <div className="pila" style={{ ['--gap' as string]: '20px' }}>
      <Titolo sotto="Il calendario e il piano editoriale con «Programma» su tutte le reti in un clic, i numeri, i profili col kit e la voce, la card dei social con un indirizzo per ogni bio.">I social</Titolo>
      <div className="riga-chip" role="tablist" aria-label="Parti dei social">
        {PARTI.map(([k, n]) => <button key={k} type="button" role="tab" className="chip" aria-selected={parte === k} aria-pressed={parte === k} onClick={() => vaiA(k)}>{n}</button>)}
      </div>
      {parte === 'calendario' && (calApi.dati || calApi.errore) && <CalendarioPost post={POST} statoDi={statoDi} cal={cal} poi={calApi.ricarica} onApri={(id) => { setApri(id); vaiA('piano'); }} />}
      {parte === 'calendario' && calApi.caricando && <Vuoto>Carico il calendario…</Vuoto>}
      {parte === 'piano' && <Piano apri={apri} cal={cal} />}
      {/* i numeri arrivano da Wavly (5/12/2026); sotto, quelli letti dal sito com'erano */}
      {parte === 'numeri' && <><NumeriWavly /><NumeriSocial /></>}
      {parte === 'profili' && (
        <>
          <div className="riga-chip"><a className="chip" href="#sm-profili">I testi dei profili</a><a className="chip" href="#sm-kit">Il kit delle immagini</a><a className="chip" href="#sm-voce">La voce</a></div>
          <Profili d={d} metti={metti} />
          <Kit />
          <Voce />
        </>
      )}
      {parte === 'link' && <LaCard d={d} cambia={(l) => doc.setDati({ ...d, link: l })} />}
      {parte === 'impostazioni' && (
        <>
          <section className="carta pila" style={{ ['--gap' as string]: '12px' }}>
            <h2 className="titolo-3">I social collegati</h2>
            <Collegamenti />
          </section>
          <section className="carta pila" style={{ ['--gap' as string]: '12px' }}>
            <h2 className="titolo-3">Le reti predefinite</h2>
            <p className="piccolo">Sotto ogni post sono già spuntate queste: con «Programma» il post va su tutte in un clic.</p>
            <RetiPredefinite />
          </section>
        </>
      )}
      {(parte === 'profili' || parte === 'link') && <BarraSalva doc={doc} cosa="social" />}
    </div>
  );
}
