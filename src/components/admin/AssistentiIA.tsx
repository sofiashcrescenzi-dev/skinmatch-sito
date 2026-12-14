'use client';

import { useState } from 'react';
import { useApi, Vuoto } from './base';
import { Colonne, Barre, numero } from './grafici';

// GLI ASSISTENTI IA (19/11/2026, Federico: «registra l'mcp e tracciamo le chiamate e citazioni sull'admin»).
// Due fonti, tutte e due contate dal Worker in D1 (/api/admin/ia):
// · ia_visite: ogni pagina aperta da un robot delle IA, riconosciuto dallo user agent (ROBOT_IA in worker/index.js).
//   «Per una risposta» = l'assistente apre la pagina mentre risponde a una persona (ChatGPT-User, Claude-User,
//   Perplexity-User…): è il segnale più vicino a una citazione. «Per l'indice» = i robot che preparano la ricerca
//   dell'assistente (OAI-SearchBot, Claude-SearchBot, PerplexityBot…). «Per l'addestramento» = GPTBot, ClaudeBot, CCBot…
// · mcp_chiamate: le chiamate al nostro server MCP (skinmatch.it/mcp), per strumento; «initialize» è un collegamento.
// ⚠️ Il conteggio parte il 19/11/2026: prima di quel giorno è zero perché non si contava, non perché nessuno passava.
// · mcp_domande (dal 13/12/2026, Federico: «anche registrare, importantissimo»): cosa chiedono gli assistenti al server MCP,
//   contato per giorno: ricerche senza risultati, parole, attivi, filtri, biotipi e l'app che si collega. Mai il testo libero
//   delle persone (di biotipi_da_segni si conta solo il biotipo stimato), mai IP o sessioni.
// · Google e Bing (dal 14/12/2026, scelta S2 di Luigi): stessa tabella ia_visite col tipo «motore», mostrati a parte in
//   fondo e tolti da tutti i numeri degli assistenti. Le risposte delle IA di Google e di Copilot partono dai loro indici.

type Robot = { robot: string; tipo: 'utente' | 'ricerca' | 'addestramento' | 'motore'; n: number };
type Sezione = { sezione: string; citazioni: number; tutte: number };
type Giorno = { giorno: string; citazioni: number; letture: number };
type Strumento = { strumento: string; n: number };
type GiornoMcp = { giorno: string; collegamenti: number; chiamate: number };
type Domanda = { strumento: string; campo: string; valore: string; n: number };
type GiornoMotori = { giorno: string; google: number; bing: number };
type SezioneMotori = { sezione: string; google: number; bing: number; tutte: number };
type Dati = { giorni: number; da: string; perRobot: Robot[]; perSezione: Sezione[]; perGiorno: Giorno[]; mcpStrumenti: Strumento[]; mcpGiorni: GiornoMcp[]; mcpDomande?: Domanda[]; motoriGiorni?: GiornoMotori[]; motoriSezioni?: SezioneMotori[] };

const PERIODI = [['7g', '7 giorni'], ['30g', '30 giorni'], ['90g', '90 giorni']] as const;
type Periodo = (typeof PERIODI)[number][0];
const INIZIO = '2026-11-19';

const STRUMENTI: Record<string, string> = {
  cerca_prodotti: 'Cerca prodotti', biotipo: 'Leggi un biotipo', elenca_biotipi: 'Elenca i biotipi',
  biotipi_da_segni: 'Biotipi da una descrizione', ingrediente: 'Spiega un ingrediente', articoli: 'Articoli della rivista',
  test_skinmatch: 'Il test',
};
const SEZIONI: Record<string, string> = {
  home: 'Home', 'llms.txt': 'llms.txt (la guida per le IA)', markdown: 'Pagine in testo per le IA', catalogo: 'Catalogo',
  biotipi: 'Biotipi', rivista: 'Rivista', test: 'Test', glossario: 'Glossario', nozioni: 'Nozioni', 'chi-siamo': 'Chi siamo',
  integratori: 'Integratori', 'dati-ia': 'Dati per le IA (json)', '.well-known': 'Scheda del server MCP',
};
const sezione = (s: string) => SEZIONI[s] || `/${s}`;

// COSA CHIEDONO: i gruppi del riquadro, ognuno coi campi che raccoglie (vedi vociDellaDomanda in worker/mcp.js)
const GRUPPI_DOMANDE: { titolo: string; campi: string[]; vuoto: string; nota?: string }[] = [
  { titolo: 'Ricerche senza risultati', campi: ['senza_risultati', 'non_trovato'], vuoto: 'Nessuna ricerca a vuoto, in questo periodo.', nota: 'Cosa cercavano e non c’era: prodotti o biotipi che mancano.' },
  { titolo: 'Le parole cercate', campi: ['parola'], vuoto: 'Nessuna parola, in questo periodo.' },
  { titolo: 'Attivi e ingredienti', campi: ['attivo', 'ingrediente', 'fuori_glossario', 'termine'], vuoto: 'Nessun ingrediente, in questo periodo.' },
  { titolo: 'Categorie e filtri', campi: ['categoria', 'senza', 'prezzo', 'area'], vuoto: 'Nessun filtro, in questo periodo.' },
  { titolo: 'Biotipi chiesti e stimati', campi: ['biotipo', 'stima'], vuoto: 'Nessun biotipo, in questo periodo.' },
  { titolo: 'Da quale app', campi: ['cliente'], vuoto: 'Nessun collegamento, in questo periodo.' },
];
const CAMPI: Record<string, string> = {
  senza_risultati: 'cerca a vuoto', non_trovato: 'biotipo che non esiste', attivo: 'attivo cercato', ingrediente: 'spiegato dal glossario',
  fuori_glossario: 'non è nel glossario', termine: 'termine negli articoli', categoria: 'categoria', senza: 'senza', prezzo: 'prezzo massimo',
  area: 'area', biotipo: 'biotipo chiesto', stima: 'stimato da una descrizione', cliente: 'app', parola: 'parola',
};
function valoreDomanda(d: Domanda) {
  if (d.campo === 'prezzo') return `${d.valore} €`;
  if (d.campo === 'senza') return `senza ${d.valore.replace(/_/g, ' ')}`;
  return d.valore;
}

// tutti i giorni del periodo, anche quelli a zero, dal più vecchio a oggi
function calendario(da: string) {
  const out: string[] = [];
  for (let t = Date.parse(`${da}T12:00:00Z`), oggi = Date.now(); t <= oggi; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
function etichetta(g: string, giorni: number, lunga = false) {
  const d = new Date(`${g}T12:00:00Z`);
  if (lunga) return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return giorni <= 7 ? `${d.toLocaleDateString('it-IT', { weekday: 'short', timeZone: 'UTC' })}\n${d.getUTCDate()}` : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default function AssistentiIA() {
  const [periodo, setPeriodo] = useState<Periodo>('30g');
  const api = useApi<Dati>(`/api/admin/ia?periodo=${periodo}`);
  // al cambio di periodo, i numeri vecchi spariscono finché non arrivano i nuovi
  const d = api.dati?.giorni === { '7g': 7, '30g': 30, '90g': 90 }[periodo] ? api.dati : null;

  const somma = (tipo: Robot['tipo']) => (d?.perRobot || []).filter((r) => r.tipo === tipo).reduce((t, r) => t + r.n, 0);
  const risposte = somma('utente'), indice = somma('ricerca'), addestramento = somma('addestramento');
  const chiamate = (d?.mcpStrumenti || []).reduce((t, r) => t + r.n, 0);
  const collegamenti = (d?.mcpGiorni || []).reduce((t, r) => t + r.collegamenti, 0);

  // un assistente per riga, coi tre tipi di visita nel dettaglio; prima chi ci apre per rispondere
  const assistenti = Object.values((d?.perRobot || []).filter((r) => r.tipo !== 'motore').reduce<Record<string, { nome: string; utente: number; ricerca: number; addestramento: number }>>((acc, r) => {
    const a = (acc[r.robot] ||= { nome: r.robot, utente: 0, ricerca: 0, addestramento: 0 });
    if (r.tipo !== 'motore') a[r.tipo] += r.n;
    return acc;
  }, {})).sort((a, b) => b.utente - a.utente || (b.utente + b.ricerca + b.addestramento) - (a.utente + a.ricerca + a.addestramento));

  const giorni = d ? calendario(d.da > INIZIO ? d.da : INIZIO) : [];
  const perGiorno = new Map((d?.perGiorno || []).map((g) => [g.giorno, g]));
  const mcpGiorno = new Map((d?.mcpGiorni || []).map((g) => [g.giorno, g]));
  const ogni = d && d.giorni <= 7 ? 1 : 7;
  const motoriGiorno = new Map((d?.motoriGiorni || []).map((g) => [g.giorno, g]));
  const google = (d?.motoriGiorni || []).reduce((t, g) => t + g.google, 0), bing = (d?.motoriGiorni || []).reduce((t, g) => t + g.bing, 0);

  return (
    <section className="pila vis" style={{ ['--gap' as string]: '14px' }}>
      <div className="vis-testa">
        <div className="pila" style={{ ['--gap' as string]: '4px' }}>
          <h2 className="titolo-2">Assistenti IA</h2>
          <p className="piccolo">Quando ChatGPT, Claude, Perplexity e gli altri aprono Skinmatch, e quando usano gli strumenti del nostro server MCP. Una visita «per una risposta» vuol dire che l’assistente ha letto la pagina mentre rispondeva a qualcuno: è il segnale più vicino a una citazione.</p>
        </div>
        <div className="riga-chip" role="group" aria-label="Periodo">
          {PERIODI.map(([k, nome]) => <button key={k} type="button" className="chip" aria-pressed={periodo === k} onClick={() => setPeriodo(k)}>{nome}</button>)}
        </div>
      </div>

      {api.errore && <Vuoto>Non riesco a leggere i numeri degli assistenti: {api.errore}</Vuoto>}
      {!d && !api.errore && <div className="adm-numeri vis-attesa" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i}><span className="piccolo">&nbsp;</span><b>&nbsp;</b></div>)}</div>}

      {d && (
        <>
          <div className="adm-numeri vis-numeri">
            <div><span className="piccolo">Per una risposta</span><b>{numero(risposte)}</b><span className="vis-delta"><span className="vis-prima">pagine aperte mentre l’assistente rispondeva</span></span></div>
            <div><span className="piccolo">Per l’indice</span><b>{numero(indice)}</b><span className="vis-delta"><span className="vis-prima">letture che preparano le ricerche degli assistenti</span></span></div>
            <div><span className="piccolo">Per l’addestramento</span><b>{numero(addestramento)}</b><span className="vis-delta"><span className="vis-prima">letture per allenare i modelli</span></span></div>
            <div><span className="piccolo">Chiamate MCP</span><b>{numero(chiamate)}</b><span className="vis-delta"><span className="vis-prima">{numero(collegamenti)} {collegamenti === 1 ? 'collegamento' : 'collegamenti'} al server</span></span></div>
          </div>

          {!risposte && !indice && !addestramento && !chiamate ? (
            <div className="carta vis-avviso pila" style={{ ['--gap' as string]: '6px' }}>
              <b>Ancora nessun assistente, in questo periodo.</b>
              <p className="piccolo">Il conteggio è partito il 19 novembre, quando sono andati online la guida per le IA (skinmatch.it/llms.txt), le pagine in testo e il server MCP. Il server è anche nel registro ufficiale dei server MCP, dove lo trovano le app che cercano strumenti: le prime visite di solito arrivano nel giro di qualche giorno.</p>
            </div>
          ) : (
            <>
              <div className="adm-due">
                <div className="carta">
                  <Colonne titolo="Visite degli assistenti, giorno per giorno" impilate ogni={ogni}
                    dati={giorni.map((g) => ({ k: g, etichetta: etichetta(g, d.giorni), lunga: etichetta(g, d.giorni, true), citazioni: perGiorno.get(g)?.citazioni || 0, letture: perGiorno.get(g)?.letture || 0 }))}
                    serie={[{ chiave: 'citazioni', nome: 'per una risposta', colore: 'var(--f5)' }, { chiave: 'letture', nome: 'letture (indice e addestramento)', colore: 'var(--f2)' }]} />
                </div>
                <div className="carta">
                  <Colonne titolo="Chiamate al server MCP" ogni={ogni}
                    dati={giorni.map((g) => ({ k: g, etichetta: etichetta(g, d.giorni), lunga: etichetta(g, d.giorni, true), chiamate: mcpGiorno.get(g)?.chiamate || 0 }))}
                    serie={[{ chiave: 'chiamate', nome: 'chiamate', colore: 'var(--cacao)' }]} />
                </div>
              </div>
              <div className="adm-due">
                <div className="carta">
                  <Barre titolo="Quale assistente" vuoto="Ancora nessuno."
                    righe={assistenti.map((a) => ({ k: a.nome, nome: a.nome, valore: a.utente + a.ricerca + a.addestramento,
                      sotto: [a.utente && `${numero(a.utente)} per una risposta`, a.ricerca && `${numero(a.ricerca)} per l’indice`, a.addestramento && `${numero(a.addestramento)} per l’addestramento`].filter(Boolean).join(' · ') }))} />
                </div>
                <div className="carta">
                  <Barre titolo="Quali pagine leggono" vuoto="Ancora nessuna." colore="var(--f4)"
                    righe={(d.perSezione || []).slice(0, 12).map((s) => ({ k: s.sezione, nome: sezione(s.sezione), valore: s.tutte, sotto: s.citazioni ? `${numero(s.citazioni)} per una risposta` : 'nessuna per una risposta' }))} />
                </div>
              </div>
              <div className="carta">
                <Barre titolo="Gli strumenti MCP più usati" vuoto="Nessuna chiamata agli strumenti, in questo periodo." colore="var(--cacao)"
                  righe={(d.mcpStrumenti || []).map((s) => ({ k: s.strumento, nome: STRUMENTI[s.strumento] || s.strumento, valore: s.n }))} />
              </div>
              <h2 className="titolo-3">Cosa chiedono gli assistenti</h2>
              <p className="piccolo">Dal 13 dicembre 2026. Si contano i filtri, le parole e gli ingredienti che gli assistenti mandano al server MCP, giorno per giorno. Le descrizioni della pelle scritte dalle persone non si salvano: di quelle si conta solo il biotipo che ne esce.</p>
              <div className="adm-due">
                {GRUPPI_DOMANDE.map((g) => {
                  const righe = (d.mcpDomande || []).filter((x) => g.campi.includes(x.campo)).slice(0, 12);
                  return (
                    <div className="carta" key={g.titolo}>
                      <Barre titolo={g.titolo} vuoto={g.vuoto} colore="var(--cacao)"
                        righe={righe.map((x) => ({ k: `${x.strumento}|${x.campo}|${x.valore}`, nome: valoreDomanda(x), valore: x.n,
                          sotto: [CAMPI[x.campo] || x.campo, g.campi.length > 1 || x.strumento !== 'cerca_prodotti' ? STRUMENTI[x.strumento] || (x.strumento === 'initialize' ? 'collegamento' : x.strumento) : ''].filter(Boolean).join(' · ') }))} />
                      {g.nota && <p className="piccolo">{g.nota}</p>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <h2 className="titolo-3">Google e Bing</h2>
          <p className="piccolo">Dal 14 dicembre 2026. Le pagine lette da Googlebot e da Bingbot. Contano anche per le IA: le risposte di Google (AI Overviews, AI Mode, Gemini) partono dall’indice di Google, quelle di Copilot e DuckDuckGo da Bing. Si riconoscono dal nome che il robot dichiara, come gli assistenti.</p>
          {!google && !bing ? (
            <Vuoto>Ancora nessuna visita di Google o di Bing, in questo periodo.</Vuoto>
          ) : (
            <div className="adm-due">
              <div className="carta">
                <Colonne titolo={`Pagine lette: ${numero(google)} da Google, ${numero(bing)} da Bing`} impilate ogni={ogni}
                  dati={giorni.filter((g) => g >= '2026-12-14').map((g) => ({ k: g, etichetta: etichetta(g, d.giorni), lunga: etichetta(g, d.giorni, true), google: motoriGiorno.get(g)?.google || 0, bing: motoriGiorno.get(g)?.bing || 0 }))}
                  serie={[{ chiave: 'google', nome: 'Google', colore: 'var(--f2)' }, { chiave: 'bing', nome: 'Bing', colore: 'var(--f5)' }]} />
              </div>
              <div className="carta">
                <Barre titolo="Quali pagine leggono" vuoto="Ancora nessuna." colore="var(--f4)"
                  righe={(d.motoriSezioni || []).map((s) => ({ k: s.sezione, nome: sezione(s.sezione), valore: s.tutte, sotto: [s.google && `${numero(s.google)} Google`, s.bing && `${numero(s.bing)} Bing`].filter(Boolean).join(' · ') }))} />
              </div>
            </div>
          )}
          <p className="piccolo vis-sitemap">Server MCP: <a className="link" href="/.well-known/mcp.json" target="_blank" rel="noopener">skinmatch.it/mcp</a> · guida per le IA: <a className="link" href="/llms.txt" target="_blank" rel="noopener">/llms.txt</a> · conteggio dal 19 novembre 2026</p>
        </>
      )}
    </section>
  );
}
