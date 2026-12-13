// IL WIDGET DI SKINMATCH DENTRO CHATGPT E CLAUDE (13/12/2026, Federico: «fallo il widget skinmatch e fammelo vedere,
// ognuno con la sua identità»). Le regole di oggi, con le fonti, in strategia/widget-ia-2026-12-13.md.
//
// È una risorsa MCP Apps (lo standard che usano tutte e due le app): l'host la legge con resources/read, la apre in una
// cornice isolata e le passa il risultato dello strumento (structuredContent) via postMessage. Una pagina sola per
// quattro strumenti: cerca_prodotti, biotipo, biotipi_da_segni e test_skinmatch; la vista si sceglie dalla forma dei dati.
// Il testo che gli strumenti restituiscono non cambia: i client senza interfaccia leggono quello, come prima.
//
// ⚠️ IL WIDGET NON RACCOGLIE NIENTE: niente moduli, niente conteggi, niente chiamate verso fuori (nessun connectDomains).
// Da fuori carica solo i caratteri del marchio da skinmatch.it/brand/caratteri (public/_headers li apre agli altri
// domini); se l'host non li lascia passare, si vede il carattere di sistema e il resto non cambia.
// ⚠️ I DATI SONO DI TERZI (nomi e testi dei negozi): entrano nella pagina solo come testo (textContent), mai come HTML;
// i link si aprono solo se portano a https://skinmatch.it.
// ⚠️ Niente ui.domain: Claude lo vuole nel formato <hash>.claudemcpcontent.com e mostra un errore se non torna,
// ChatGPT lo vuole uguale al dominio del sito. ChatGPT riceve il suo alias (openai/widgetDomain), Claude l'origine standard.
// ⚠️ L'URI è la chiave della cache degli host: se il widget cambia in modo che le vecchie copie si rompano, si passa a -v2.

const CARATTERI = 'https://skinmatch.it/brand/caratteri';
const TEST = 'https://skinmatch.it/test?utm_source=mcp&utm_medium=assistente';

export const WIDGET = {
  uri: 'ui://skinmatch/scheda-v1.html',
  name: 'scheda_skinmatch',
  title: 'Skinmatch',
  description: 'Le schede di Skinmatch nelle app degli assistenti: prodotti con prezzo, negozio e attivi, il profilo di un biotipo e il richiamo al test gratuito.',
  mimeType: 'text/html;profile=mcp-app',
};

// i metadati della risorsa, uguali nell'elenco e nella lettura (la bozza della specifica vuole che l'host guardi tutti e due)
export const WIDGET_META = {
  ui: { csp: { resourceDomains: ['https://skinmatch.it'] }, prefersBorder: false },
  'openai/widgetDomain': 'https://skinmatch.it',
  'openai/widgetDescription': 'Il widget mostra già i risultati di Skinmatch come schede (prodotti con prezzo, negozio, attivi e link alla scheda; oppure il profilo del biotipo con il link al test gratuito): non serve ripetere l\'elenco, basta commentarlo.',
};

const CSS = String.raw`
@font-face { font-family: 'Familjen Grotesk'; src: url(${CARATTERI}/familjen-grotesk-latin.woff2) format('woff2'); font-weight: 400 700; font-display: swap; }
@font-face { font-family: 'Inclusive Sans'; src: url(${CARATTERI}/inclusive-sans-latin.woff2) format('woff2'); font-weight: 300 700; font-style: normal; font-display: swap; }
@font-face { font-family: 'Inclusive Sans'; src: url(${CARATTERI}/inclusive-sans-corsivo-latin.woff2) format('woff2'); font-weight: 300 700; font-style: italic; font-display: swap; }
/* i token di Fototipi (src/app/globals.css, media/brand/IDENTITA.md): stessi colori del sito */
:root {
  --cacao: #2e1c15; --latte: #faf6f4; --velo: #f1e9e4;
  --f1: #f6ddcc; --f2: #ebc3a6; --f3: #d29e78; --f4: #a8714e; --f5: #7b4b33; --f6: #4a2c1f;
  --fondo: var(--latte); --carta: #ffffff; --testo: var(--cacao); --grigio: #66574f; --terra: var(--f5);
  --riga: rgba(46, 28, 21, .12); --riga-forte: rgba(46, 28, 21, .28); --tenue: var(--velo);
  --bene: #3e5f3a; --bene-tenue: #e6eee2; --attenzione: #8a5a12; --attenzione-tenue: #f6ecd9;
  --bottone: var(--cacao); --sul-bottone: var(--latte); --mezza: var(--f5);
  --scatola: var(--cacao); --sulla-scatola: var(--latte); --link-scatola: var(--f2);
  --f-titolo: 'Familjen Grotesk', var(--font-host, system-ui), sans-serif;
  --f-testo: 'Inclusive Sans', var(--font-host, system-ui), sans-serif;
  --curva: cubic-bezier(.2, .7, .2, 1);
  --spazio: clamp(14px, 4vw, 22px);
}
/* il lato scuro del marchio: fondo cacao, testo latte, il fototipo II per accenti e bottoni (come segno-chiaro.svg) */
[data-tema='scuro'] {
  --fondo: var(--cacao); --carta: #3b2820; --testo: var(--latte); --grigio: #d9c8be; --terra: var(--f2);
  --riga: rgba(250, 246, 244, .14); --riga-forte: rgba(250, 246, 244, .32); --tenue: rgba(250, 246, 244, .09);
  --bene: #b5d0a9; --bene-tenue: rgba(181, 208, 169, .14); --attenzione: #e8c07a; --attenzione-tenue: rgba(232, 192, 122, .13);
  --bottone: var(--f2); --sul-bottone: var(--cacao); --mezza: var(--f2);
  --scatola: var(--f6); --sulla-scatola: var(--latte); --link-scatola: var(--f2);
}
* { box-sizing: border-box; }
html, body { margin: 0; background: transparent; }
body { padding: var(--sa-t, 0px) var(--sa-r, 0px) var(--sa-b, 0px) var(--sa-l, 0px); font: 15px/1.5 var(--f-testo); color: var(--testo); -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
:focus-visible { outline: 2px solid var(--terra); outline-offset: 2px; }
[hidden] { display: none !important; }
.sk { display: grid; gap: 14px; padding: var(--spazio); background: var(--fondo); border: 1px solid var(--riga); border-radius: 18px; min-width: 0; overflow: hidden; }
.sk > * { min-width: 0; }
h1, h2, p, ol, ul { margin: 0; }
.etichetta { font-size: 11.5px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--terra); }
.testa { display: grid; gap: 6px; }
.titolo { font-family: var(--f-titolo); font-weight: 600; font-size: clamp(21px, 5.6vw, 26px); line-height: 1.12; letter-spacing: -.015em; text-wrap: balance; }
.titolo.grande { font-size: clamp(26px, 7.4vw, 34px); line-height: 1.04; }
.sotto { color: var(--grigio); font-size: 14.5px; }
.motto { font-style: italic; color: var(--terra); font-size: clamp(16.5px, 4.4vw, 18.5px); line-height: 1.4; }
.testo { font-size: 15.5px; line-height: 1.6; max-width: 62ch; }
/* il gesto del marchio: la striscia dei sei fototipi sotto il titolo; mentre aspetta, si stende e si ritira */
.striscia { display: grid; grid-template-columns: repeat(6, 1fr); width: min(168px, 46%); height: 10px; border-radius: 5px; overflow: hidden; margin: 4px 0 2px; transform-origin: left; animation: stendi .7s var(--curva) both; }
.striscia i:nth-child(1) { background: var(--f1); } .striscia i:nth-child(2) { background: var(--f2); } .striscia i:nth-child(3) { background: var(--f3); }
.striscia i:nth-child(4) { background: var(--f4); } .striscia i:nth-child(5) { background: var(--f5); } .striscia i:nth-child(6) { background: var(--f6); }
[data-tema='scuro'] .striscia { box-shadow: 0 0 0 1px rgba(250, 246, 244, .12); }
.attesa .striscia { animation: respira 1.4s var(--curva) infinite alternate; }
@keyframes stendi { from { transform: scaleX(.22); } to { transform: none; } }
@keyframes respira { from { transform: scaleX(.22); } to { transform: none; } }
.filtri { display: flex; flex-wrap: wrap; gap: 5px; list-style: none; padding: 0; }
.filtri .chip { font-size: 12.5px; padding: 5px 10px; }
.chip { display: inline-flex; align-items: center; font-size: 13px; font-weight: 600; line-height: 1.2; padding: 6px 11px; border-radius: 999px; background: var(--tenue); color: var(--testo); overflow-wrap: anywhere; }
/* le carte prodotto: una colonna sul telefono, due o tre quando c'è spazio. Compatte: una carta in linea non scorre
   dentro di sé e gli host la tagliano oltre una certa altezza (linee guida di Claude e ChatGPT) */
.prodotti { list-style: none; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); align-items: start; }
.prodotto { display: flex; flex-direction: column; gap: 5px; height: 100%; padding: 12px 14px 13px; background: var(--carta); border: 1px solid var(--riga); border-radius: 14px; min-width: 0; }
.p-cat { display: flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 700; letter-spacing: .13em; text-transform: uppercase; color: var(--terra); white-space: nowrap; }
.mezza { width: 6px; height: 12px; border-radius: 6px 0 0 6px; background: var(--mezza); flex: none; }
.p-nome { font-family: var(--f-titolo); font-weight: 600; font-size: 16.5px; line-height: 1.24; letter-spacing: -.01em; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.p-sotto, .p-attivi { font-size: 13.5px; line-height: 1.45; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; overflow: hidden; }
.p-sotto { color: var(--grigio); }
.p-attivi .nome-riga { color: var(--grigio); }
.p-senza { display: flex; align-items: flex-start; gap: 6px; font-size: 13px; font-weight: 600; line-height: 1.35; color: var(--bene); }
.p-senza::before { content: ''; flex: none; width: 9px; height: 5px; margin: 4px 2px 0 1px; border-left: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(-45deg); }
@media (min-width: 480px) { .p-sotto, .p-attivi { -webkit-line-clamp: 2; } }
.p-fondo { margin-top: auto; padding-top: 7px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.p-negozio { font-size: 13.5px; color: var(--grigio); }
/* i prodotti scelti di un biotipo: righe, perché lì accompagnano il profilo (le carte sono per quando sono la risposta) */
.righe { list-style: none; padding: 2px 14px; background: var(--carta); border: 1px solid var(--riga); border-radius: 14px; }
.righe li + li { border-top: 1px solid var(--riga); }
.riga { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px; min-height: 56px; padding: 9px 0; color: var(--testo); text-decoration: none; }
.r-nome { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-weight: 700; font-size: 14.5px; line-height: 1.3; }
.r-info { display: block; font-size: 12.5px; color: var(--grigio); margin-top: 1px; }
.r-prezzo { display: inline-flex; align-items: center; gap: 8px; font-family: var(--f-titolo); font-weight: 600; font-size: 16px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.r-prezzo::after { content: ''; width: 7px; height: 7px; border-top: 2px solid var(--terra); border-right: 2px solid var(--terra); transform: rotate(45deg); margin-right: 3px; }
@media (hover: hover) { a.riga:hover .r-nome { text-decoration: underline; text-underline-offset: 3px; } }
/* il campione del sito: il prezzo e la scheda, due tasselli sfalsati come le metà del segno, che si incontrano al passaggio */
.campione { display: inline-flex; align-items: stretch; min-height: 44px; margin-left: 3px; font-size: 15px; font-weight: 700; white-space: nowrap; text-decoration: none; color: inherit; transition: transform .15s var(--curva); }
.campione > span { display: inline-flex; align-items: center; padding: 0 14px; transition: transform .22s var(--curva), background .2s; }
.campione .cp { background: var(--tenue); color: var(--testo); border-radius: 999px 0 0 999px; transform: translateX(-3px); font-family: var(--f-titolo); font-size: 16.5px; font-variant-numeric: tabular-nums; }
.campione .cn { background: var(--bottone); color: var(--sul-bottone); border-radius: 0 999px 999px 0; transform: translate(3px, 3px); }
@media (hover: hover) { .campione:hover > span { transform: none; } }
.campione:focus-visible > span, .campione:active > span { transform: none; }
.campione:active { transform: scale(.98); }
.altri { justify-self: start; min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--riga-forte); background: transparent; color: var(--testo); font: 600 14.5px/1 var(--f-testo); cursor: pointer; }
.altri:active { transform: translateY(1px); }
/* il biotipo */
.due { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); }
.colonna { padding: 12px 14px 13px; background: var(--carta); border: 1px solid var(--riga); border-radius: 14px; display: grid; gap: 8px; align-content: start; }
.colonna h2, .sezione { font-family: var(--f-titolo); font-weight: 600; font-size: 16.5px; line-height: 1.2; letter-spacing: -.01em; }
.colonna ul { list-style: none; padding: 0; display: grid; gap: 6px; }
.colonna li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 8px; font-size: 14.5px; line-height: 1.4; }
.colonna li::before { content: '+'; display: grid; place-items: center; width: 18px; height: 18px; margin-top: 1px; border-radius: 50%; font-weight: 700; font-size: 13px; line-height: 1; background: var(--bene-tenue); color: var(--bene); }
.colonna.evita li::before { content: '\2013'; background: var(--attenzione-tenue); color: var(--attenzione); }
.consiglio { display: grid; gap: 6px; padding: 14px 16px; border-radius: 14px; background: var(--bene-tenue); border-left: 4px solid var(--bene); }
.consiglio .etichetta { color: var(--bene); }
.consiglio p { font-size: 14.5px; line-height: 1.5; }
.consiglio .firma { font-size: 13px; color: var(--grigio); }
.sezione { margin-top: 4px; }
/* la stima dalle parole */
.stime { list-style: none; padding: 0; display: grid; gap: 8px; }
.stima { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-height: 56px; padding: 12px 14px; background: var(--carta); border: 1px solid var(--riga); border-radius: 14px; color: var(--testo); text-decoration: none; }
.st-nome { font-family: var(--f-titolo); font-weight: 600; font-size: 16.5px; line-height: 1.25; text-decoration: underline; text-decoration-color: var(--riga-forte); text-underline-offset: 4px; }
@media (hover: hover) { a.stima:hover .st-nome { text-decoration-color: currentColor; } }
.st-segni { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--grigio); white-space: nowrap; }
.scala { display: inline-grid; grid-template-columns: repeat(6, 7px); gap: 2px; }
.scala i { height: 9px; border-radius: 2px; background: var(--riga); }
.scala i.su:nth-child(1) { background: var(--f1); } .scala i.su:nth-child(2) { background: var(--f2); } .scala i.su:nth-child(3) { background: var(--f3); }
.scala i.su:nth-child(4) { background: var(--f4); } .scala i.su:nth-child(5) { background: var(--f5); } .scala i.su:nth-child(6) { background: var(--f6); }
[data-tema='scuro'] .scala i.su:nth-child(6) { background: #6b4330; }
.fatti { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
/* il richiamo al test: la scatola scura e l'invito con le due metà del segno, come «Fai il test» sul sito */
.scatola { display: grid; gap: 14px; padding: 16px; border-radius: 14px; background: var(--scatola); color: var(--sulla-scatola); }
.scatola p { font-size: 15px; line-height: 1.5; }
.azioni { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; }
.invito { display: inline-flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 22px 0 17px; border-radius: 999px; background: var(--f2); color: var(--cacao); font-weight: 700; font-size: 16px; text-decoration: none; white-space: nowrap; transition: background .2s var(--curva), transform .2s var(--curva); }
.invito .s { position: relative; width: 22px; height: 22px; flex: none; }
.invito .s i { position: absolute; top: 0; width: 11px; height: 22px; transition: transform .26s var(--curva); }
.invito .s i:first-child { left: 0; border-radius: 11px 0 0 11px; background: var(--f5); transform: translate(-2px, -2px); }
.invito .s i:last-child { right: 0; border-radius: 0 11px 11px 0; background: var(--f4); transform: translate(2px, 2px); }
@media (hover: hover) { .invito:hover .s i { transform: none; } }
.invito:focus-visible .s i { transform: none; }
.invito:active { transform: translateY(1px); background: var(--f3); }
.invito.pieno { background: var(--bottone); color: var(--sul-bottone); }
/* come sul sito: sul bottone cacao la metà sinistra è il fototipo II; sul bottone chiaro del tema scuro è il V */
.invito.pieno .s i:first-child { background: var(--f2); }
[data-tema='scuro'] .invito.pieno .s i:first-child { background: var(--f5); }
/* la scala che si stende: il link secondario del sito */
.stendi { display: inline-grid; gap: 5px; justify-items: start; padding: 10px 0; font-weight: 700; color: var(--link-scatola); text-decoration: none; }
.stendi .barra { display: grid; grid-template-columns: repeat(6, 1fr); width: 100%; height: 4px; border-radius: 2px; overflow: hidden; transform: scaleX(.22); transform-origin: left; transition: transform .32s var(--curva); }
.stendi .barra i:nth-child(1) { background: var(--f1); } .stendi .barra i:nth-child(2) { background: var(--f2); } .stendi .barra i:nth-child(3) { background: var(--f3); }
.stendi .barra i:nth-child(4) { background: var(--f4); } .stendi .barra i:nth-child(5) { background: var(--f5); } .stendi .barra i:nth-child(6) { background: var(--f6); }
@media (hover: hover) { .stendi:hover .barra { transform: none; } }
.stendi:focus-visible .barra, .stendi:active .barra { transform: none; }
.piede { padding-top: 12px; border-top: 1px solid var(--riga); font-size: 12.5px; line-height: 1.5; color: var(--grigio); }
/* mentre arriva il risultato: lo scheletro delle carte, niente rotelle */
.ossa { display: grid; gap: 10px; }
.ossa i { display: block; height: 14px; border-radius: 7px; background: var(--tenue); }
.ossa .o1 { width: 62%; height: 24px; } .ossa .o2 { width: 40%; }
.ossa .o3 { height: 112px; border-radius: 14px; }
/* a schermo intero (dopo «Mostra gli altri», se l'host lo concede) la pagina scorre dentro di sé */
html.intero, html.intero body { height: 100%; }
html.intero body { overflow-y: auto; }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

// ⚠️ Lo script sta in un template String.raw: niente apici inversi e niente dollaro seguito da graffa, qui dentro.
const JS = String.raw`
(function () {
  'use strict';
  var TEST = '${TEST}';
  var CATEGORIA = { detergenti: 'Detergente', sieri: 'Siero', creme: 'Crema viso', solari: 'Solare', attivi: 'Trattamento mirato', maschere: 'Maschera', occhi: 'Contorno occhi', cerotti: 'Cerotti', shampoo: 'Shampoo', capelli: 'Capelli', barba: 'Barba', integratori: 'Integratore' };
  var CATEGORIA_CERCATA = { detergenti: 'Detergenti', sieri: 'Sieri', creme: 'Creme viso', solari: 'Solari', attivi: 'Trattamenti mirati', maschere: 'Maschere', occhi: 'Contorno occhi', cerotti: 'Cerotti', shampoo: 'Shampoo', capelli: 'Capelli', barba: 'Barba', integratori: 'Integratori' };
  var SENZA = { profumo: 'profumo', alcol: 'alcol', oli_essenziali: 'oli essenziali' };
  // come sul sito (biotipi/[id]/page.tsx e NOMI_AREA in lib/dati.ts)
  var AREA = { pelle: ['Tipo di pelle', 'Si aggiunge al tipo di pelle', 'Pelle'], cute: ['Tipo di cuoio capelluto', 'Si aggiunge al tipo di cute', 'Cute e capelli'], integrazione: ['Bisogno', 'Da tenere presente', 'Integrazione'] };
  var radice = document.getElementById('sk');
  var stato = { capacita: {}, pronto: false, argomenti: null, risultato: null, aperti: {}, modi: [], modo: 'inline' };
  // sul telefono si vedono 3 carte, da 560 px in su 4 (due file da due)
  var telefono = window.matchMedia ? window.matchMedia('(max-width: 559px)') : null;
  function stretto() { return telefono ? telefono.matches : window.innerWidth < 560; }

  // ── il canale con l'host: JSON-RPC 2.0 su postMessage (MCP Apps, specifica 2026-01-26) ──
  var prossimo = 1, attese = {};
  function manda(m) { try { window.parent.postMessage(m, '*'); } catch (e) { /* fuori da una cornice */ } }
  function chiedi(metodo, parametri, scadenza) {
    var id = prossimo++;
    manda({ jsonrpc: '2.0', id: id, method: metodo, params: parametri || {} });
    return new Promise(function (ok, no) {
      attese[id] = { ok: ok, no: no };
      if (scadenza) setTimeout(function () { if (attese[id]) { delete attese[id]; no(new Error('nessuna risposta')); } }, scadenza);
    });
  }
  function avvisa(metodo, parametri) { manda({ jsonrpc: '2.0', method: metodo, params: parametri || {} }); }
  function rispondi(id, risultato) { manda({ jsonrpc: '2.0', id: id, result: risultato || {} }); }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var m = ev.data;
    if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return;
    if (m.id != null && typeof m.method !== 'string') {
      var a = attese[m.id];
      if (a) { delete attese[m.id]; if (m.error) a.no(m.error); else a.ok(m.result); }
      return;
    }
    switch (m.method) {
      case 'ui/notifications/tool-input': stato.argomenti = (m.params && m.params.arguments) || {}; if (!stato.risultato) disegna(); break;
      case 'ui/notifications/tool-result': stato.risultato = m.params || {}; disegna(); break;
      case 'ui/notifications/tool-cancelled': if (!stato.risultato) { stato.risultato = { annullato: true }; disegna(); } break;
      case 'ui/notifications/host-context-changed': contesto(m.params || {}); break;
      case 'ui/resource-teardown': case 'ping': if (m.id != null) rispondi(m.id, {}); break;
      default: if (m.id != null) manda({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Metodo non supportato' } });
    }
  });

  function tema(t) { document.documentElement.setAttribute('data-tema', t === 'dark' ? 'scuro' : 'chiaro'); }
  // a schermo intero la pagina scorre; tornando in linea l'elenco si richiude, perché la carta resti bassa
  function modo(m) {
    if (!m || m === stato.modo) return;
    var prima = stato.modo;
    stato.modo = m;
    document.documentElement.classList.toggle('intero', m === 'fullscreen');
    if (prima === 'fullscreen') { stato.aperti = {}; adatta(); window.scrollTo(0, 0); }
  }
  function contesto(c) {
    if (c.theme) tema(c.theme);
    if (Array.isArray(c.availableDisplayModes)) stato.modi = c.availableDisplayModes;
    if (c.displayMode) modo(c.displayMode);
    var r = document.documentElement.style;
    if (c.safeAreaInsets) { var s = c.safeAreaInsets; r.setProperty('--sa-t', (+s.top || 0) + 'px'); r.setProperty('--sa-r', (+s.right || 0) + 'px'); r.setProperty('--sa-b', (+s.bottom || 0) + 'px'); r.setProperty('--sa-l', (+s.left || 0) + 'px'); }
    var v = c.styles && c.styles.variables;
    if (v && typeof v['--font-sans'] === 'string') r.setProperty('--font-host', v['--font-sans']);
  }

  // ── l'altezza: la carta cresce col contenuto e lo dice all'host (niente scorrimento interno) ──
  var ultimo = '', inCoda = false;
  function misura() {
    if (inCoda) return;
    inCoda = true;
    requestAnimationFrame(function () {
      inCoda = false;
      var html = document.documentElement, prima = html.style.height;
      html.style.height = 'max-content';
      var h = Math.ceil(html.getBoundingClientRect().height);
      html.style.height = prima;
      var w = Math.ceil(window.innerWidth);
      if (w + 'x' + h === ultimo) return;
      ultimo = w + 'x' + h;
      if (stato.pronto) avvisa('ui/notifications/size-changed', { width: w, height: h });
      if (window.openai && typeof window.openai.notifyIntrinsicHeight === 'function') { try { window.openai.notifyIntrinsicHeight(h); } catch (e) { /* niente */ } }
    });
  }

  // ── i link: solo verso skinmatch.it, aperti dall'host quando può (ui/open-link), altrimenti dal link stesso ──
  function sicuro(u) {
    // i link toccati nel widget portano anche utm_content=widget (13/12/2026): in Traffico si distinguono da quelli del testo
    try {
      var x = new URL(String(u));
      if (x.protocol !== 'https:' || (x.hostname !== 'skinmatch.it' && x.hostname !== 'www.skinmatch.it')) return null;
      if (x.searchParams.get('utm_source') === 'mcp') x.searchParams.set('utm_content', 'widget');
      return x.href;
    }
    catch (e) { return null; }
  }
  function apri(ev) {
    var u = sicuro(ev.currentTarget.getAttribute('href'));
    if (!u) { ev.preventDefault(); return; }
    if (stato.capacita && stato.capacita.openLinks) { ev.preventDefault(); chiedi('ui/open-link', { url: u }).catch(function () {}); return; }
    if (window.openai && typeof window.openai.openExternal === 'function') { ev.preventDefault(); try { window.openai.openExternal({ href: u }); } catch (e) { /* niente */ } }
  }

  // ── i pezzi ──
  function el(tag, attr, figli) {
    var n = document.createElement(tag);
    if (attr) Object.keys(attr).forEach(function (k) {
      var v = attr[k];
      if (v == null || v === false) return;
      if (k === 'class') n.className = v; else if (k === 'testo') n.textContent = String(v); else n.setAttribute(k, String(v));
    });
    (figli || []).forEach(function (f) { if (f == null || f === false) return; n.appendChild(typeof f === 'object' ? f : document.createTextNode(String(f))); });
    return n;
  }
  function link(u, attr, figli) {
    var s = sicuro(u);
    if (!s) return el('span', attr, figli);
    attr = Object.assign({}, attr, { href: s, target: '_blank', rel: 'noopener noreferrer' });
    var a = el('a', attr, figli);
    a.addEventListener('click', apri);
    return a;
  }
  function sei(classe) { return el('span', { class: classe, 'aria-hidden': 'true' }, [el('i'), el('i'), el('i'), el('i'), el('i'), el('i')]); }
  function euro(n) { return typeof n === 'number' && isFinite(n) ? n.toFixed(2).replace('.', ',') + ' €' : ''; }
  function elenco(v) { return v.length < 2 ? v.join('') : v.slice(0, -1).join(', ') + ' e ' + v[v.length - 1]; }
  function testo(v) { return typeof v === 'string' ? v : v == null ? '' : String(v); }

  function testa(etichetta, titolo, sotto, grande) {
    return el('header', { class: 'testa' }, [
      el('p', { class: 'etichetta', testo: etichetta }),
      el('h1', { class: grande ? 'titolo grande' : 'titolo', testo: titolo }),
      sei('striscia'),
      sotto ? el('p', { class: 'sotto', testo: sotto }) : null,
    ]);
  }

  function carta(p) {
    var cat = CATEGORIA[p.categoria] || '';
    var senza = (Array.isArray(p.senza) ? p.senza : []).map(function (s) { return SENZA[s] || testo(s).split('_').join(' '); });
    var attivi = (Array.isArray(p.attivi) ? p.attivi : []).slice(0, 3).map(testo);
    var prezzo = euro(p.prezzo), negozio = testo(p.negozio);
    return el('li', { class: 'prodotto' }, [
      cat ? el('p', { class: 'p-cat' }, [el('i', { class: 'mezza', 'aria-hidden': 'true' }), cat]) : null,
      el('h2', { class: 'p-nome', testo: p.nome }),
      p.sottotitolo ? el('p', { class: 'p-sotto', testo: p.sottotitolo }) : null,
      attivi.length ? el('p', { class: 'p-attivi' }, [el('span', { class: 'nome-riga', testo: 'Attivi: ' }), attivi.join(', ')]) : null,
      senza.length ? el('p', { class: 'p-senza', testo: 'Senza ' + elenco(senza) }) : null,
      el('div', { class: 'p-fondo' }, [
        link(p.url, { class: 'campione', 'aria-label': 'Scheda di ' + testo(p.nome) + ' su Skinmatch' + (prezzo ? ', ' + prezzo : '') + (negozio ? ' da ' + negozio : '') }, [
          prezzo ? el('span', { class: 'cp', testo: prezzo }) : null,
          el('span', { class: 'cn', testo: 'Scheda' }),
        ]),
        negozio ? el('span', { class: 'p-negozio', testo: 'da ' + negozio }) : null,
      ]),
    ]);
  }

  // un prodotto scelto per un biotipo: una riga sola, tutta cliccabile (nome, categoria e negozio, prezzo)
  function riga(p) {
    var cat = CATEGORIA[p.categoria] || '', prezzo = euro(p.prezzo), negozio = testo(p.negozio);
    var info = [cat, negozio ? 'da ' + negozio : ''].filter(Boolean).join(' · ');
    return el('li', null, [link(p.url, { class: 'riga', 'aria-label': 'Scheda di ' + testo(p.nome) + ' su Skinmatch' + (prezzo ? ', ' + prezzo : '') + (negozio ? ' da ' + negozio : '') }, [
      el('span', null, [el('span', { class: 'r-nome', testo: p.nome }), info ? el('span', { class: 'r-info', testo: info }) : null]),
      el('span', { class: 'r-prezzo', testo: prezzo || 'Scheda' }),
    ])]);
  }

  // l'elenco, con «Mostra gli altri» quando è lungo (un solo prodotto in più si mostra e basta). Se l'host offre lo
  // schermo intero, «Mostra gli altri» lo chiede: in linea la carta resta bassa, a schermo intero si scorre
  // quanti può dipendere dalla larghezza: quando cambia, aggiorna() rifà solo i conti, senza ridisegnare la carta
  var adattatori = [];
  function adatta() { adattatori.forEach(function (f) { f(); }); misura(); }
  function elencoProdotti(lista, quanti, chiave, pezzo, classe) {
    var ol = el('ol', { class: classe });
    lista.forEach(function (p) { ol.appendChild(pezzo(p || {})); });
    var b = el('button', { class: 'altri', type: 'button', 'aria-expanded': 'false' });
    var visibili = lista.length;
    function aggiorna() {
      var q = typeof quanti === 'function' ? quanti() : quanti;
      visibili = stato.aperti[chiave] || lista.length <= q + 1 ? lista.length : q;
      Array.prototype.forEach.call(ol.children, function (c, i) { c.hidden = i >= visibili; });
      b.hidden = visibili >= lista.length;
      b.textContent = 'Mostra gli altri ' + (lista.length - visibili);
    }
    b.addEventListener('click', function () {
      var primo = ol.children[visibili];
      stato.aperti[chiave] = true;
      aggiorna();
      misura();
      // il fuoco passa al primo prodotto apparso, perché il bottone sparisce
      var a = primo && primo.querySelector('a');
      if (a) a.focus({ preventScroll: true });
      if (stato.modi.indexOf('fullscreen') >= 0 && stato.modo !== 'fullscreen') {
        chiedi('ui/request-display-mode', { mode: 'fullscreen' }).then(function (r) { if (r && r.mode) modo(r.mode); }).catch(function () {});
      }
    });
    aggiorna();
    adattatori.push(aggiorna);
    return [ol, b];
  }
  function carte(lista, quanti, chiave) { return elencoProdotti(lista, quanti, chiave, carta, 'prodotti'); }
  function righe(lista, quanti, chiave) { return elencoProdotti(lista, quanti, chiave, riga, 'righe'); }

  function scatolaTest(frase, urlTest, url2, etichetta2) {
    return el('aside', { class: 'scatola', 'aria-label': 'Il test di Skinmatch' }, [
      el('p', { testo: frase }),
      el('div', { class: 'azioni' }, [
        link(sicuro(urlTest) || TEST, { class: 'invito' }, [el('span', { class: 's', 'aria-hidden': 'true' }, [el('i'), el('i')]), 'Fai il test']),
        url2 ? link(url2, { class: 'stendi' }, [etichetta2, sei('barra')]) : null,
      ]),
    ]);
  }
  function piede() {
    return el('p', { class: 'piede', testo: 'Alcuni link sono di affiliazione: se compri, Skinmatch riceve una commissione e il prezzo per te non cambia. I prezzi sono quelli dei negozi all\'ultimo aggiornamento.' });
  }

  function filtri(a) {
    var v = [];
    if (a.testo) v.push('«' + testo(a.testo).slice(0, 60) + '»');
    if (a.categoria) v.push(CATEGORIA_CERCATA[a.categoria] || testo(a.categoria));
    if (a.biotipo) v.push(testo(a.biotipo).split('-').join(' '));
    if (a.attivo) v.push(testo(a.attivo));
    if (Array.isArray(a.senza)) a.senza.forEach(function (s) { v.push('Senza ' + (SENZA[s] || testo(s).split('_').join(' '))); });
    if (typeof a.prezzo_max === 'number' && isFinite(a.prezzo_max)) v.push('Fino a ' + euro(a.prezzo_max).replace(',00', ''));
    if (!v.length) return null;
    return el('ul', { class: 'filtri', 'aria-label': 'Filtri della ricerca' }, v.map(function (x) { return el('li', { class: 'chip', testo: x }); }));
  }

  function vistaProdotti(sc, a) {
    var lista = sc.prodotti, tot = typeof sc.totale === 'number' ? sc.totale : lista.length;
    if (!lista.length) return [
      testa('Catalogo di Skinmatch', 'Nessun prodotto con questi filtri'),
      filtri(a),
      el('p', { class: 'testo', testo: 'Togliendo un filtro, per esempio il prezzo massimo o «senza», di solito qualcosa si trova.' }),
      scatolaTest('Per sapere cosa serve davvero alla tua pelle c\'è il test di Skinmatch: è gratuito e senza registrazione.'),
    ];
    return [
      testa('Catalogo di Skinmatch', tot === 1 ? 'Un prodotto trovato' : tot + ' prodotti trovati'),
      filtri(a),
    ].concat(carte(lista, function () { return stretto() ? 3 : 4; }, 'p'), [piede()]);
  }

  function vistaBiotipo(sc) {
    var area = AREA[sc.area] || AREA.pelle;
    var parti = [testa((sc.tipo === 'tratto' ? area[1] : area[0]) + ' · ' + area[2], sc.titolo, null, true)];
    if (sc.motto) parti.push(el('p', { class: 'motto', testo: sc.motto }));
    var colonna = function (titolo, voci, classe) {
      voci = Array.isArray(voci) ? voci : [];
      return voci.length ? el('section', { class: 'colonna ' + classe }, [el('h2', { testo: titolo }), el('ul', null, voci.map(function (x) { return el('li', { testo: x }); }))]) : null;
    };
    parti.push(el('div', { class: 'due' }, [colonna('Cosa cercare', sc.cerca, 'cerca'), colonna('Cosa evitare', sc.evita, 'evita')]));
    if (sc.consiglio_medico) parti.push(el('aside', { class: 'consiglio' }, [
      el('p', { class: 'etichetta', testo: 'Il consiglio del medico' }),
      el('p', { testo: sc.consiglio_medico }),
      el('p', { class: 'firma', testo: 'Rivisto da Sofia Crescenzi, medico estetico' }),
    ]));
    // il test prima dei prodotti: se l'host taglia la carta, l'invito resta in vista
    parti.push(scatolaTest('Questo è il profilo generale. Il test di Skinmatch trova il tuo e ti dà una routine per mattina e sera: è gratuito e senza registrazione.', sc.test, sc.url, 'Pagina del biotipo'));
    var prodotti = Array.isArray(sc.prodotti) ? sc.prodotti : [];
    if (prodotti.length) parti = parti.concat([el('h2', { class: 'sezione', testo: 'I prodotti scelti da Skinmatch' })], righe(prodotti, 3, 'b'), [piede()]);
    return parti;
  }

  function vistaStima(sc) {
    var lista = Array.isArray(sc.biotipi) ? sc.biotipi : [];
    var max = Math.max.apply(null, lista.map(function (b) { return +b.segni_in_comune || 0; }).concat([1]));
    return [
      testa('Una stima dalle parole, non il test', lista.length === 1 ? 'Il biotipo più vicino' : 'I biotipi più vicini', 'Le parole della descrizione confrontate con le caratteristiche di ogni biotipo: è un primo orientamento.'),
      el('ol', { class: 'stime' }, lista.map(function (b) {
        var n = +b.segni_in_comune || 0, pieni = Math.max(1, Math.round(n / max * 6));
        var scala = el('span', { class: 'scala', 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5].map(function (i) { return el('i', { class: i < pieni ? 'su' : null }); }));
        return el('li', null, [link(b.url, { class: 'stima' }, [
          el('span', { class: 'st-nome', testo: b.titolo }),
          el('span', { class: 'st-segni' }, [scala, n === 1 ? '1 segno in comune' : n + ' segni in comune']),
        ])]);
      })),
      scatolaTest('Per il risultato vero, con la routine, serve il test: guarda molto più delle parole, è gratuito e senza registrazione.', sc.test),
    ];
  }

  function vistaTest(sc) {
    var n = +sc.biotipi || 0;
    return [
      testa('Il test di Skinmatch', 'Il tuo biotipo e la tua routine'),
      el('p', { class: 'testo', testo: 'Domande su quello che vedi allo specchio e sulle abitudini, per pelle, cuoio capelluto e integrazione. Alla fine trovi un biotipo per area e una routine mattina e sera con prodotti veri, i loro INCI e i prezzi.' }),
      el('ul', { class: 'fatti' }, [el('li', { class: 'chip', testo: 'Gratuito' }), el('li', { class: 'chip', testo: 'Senza registrazione' }), n ? el('li', { class: 'chip', testo: n + ' biotipi' }) : null]),
      el('div', { class: 'azioni' }, [link(sicuro(sc.url) || TEST, { class: 'invito pieno' }, [el('span', { class: 's', 'aria-hidden': 'true' }, [el('i'), el('i')]), 'Fai il test'])]),
    ];
  }

  // senza dati strutturati (un biotipo inventato, un errore): una frase per le persone, non il testo per il modello
  function vistaVuota(r) {
    return [
      testa('Skinmatch', r.isError ? 'Qualcosa non ha funzionato' : 'Nessun risultato', r.isError ? 'Riprova tra poco.' : 'Questa ricerca non ha trovato niente su Skinmatch.'),
      scatolaTest('Per un consiglio sulla tua pelle c\'è il test di Skinmatch: è gratuito e senza registrazione.'),
    ];
  }

  function disegna() {
    var r = stato.risultato, parti;
    adattatori = [];
    radice.className = r ? 'sk' : 'sk attesa';
    if (!r) parti = [el('div', { class: 'testa' }, [el('p', { class: 'etichetta', testo: 'Skinmatch' }), sei('striscia')]), el('div', { class: 'ossa', 'aria-hidden': 'true' }, [el('i', { class: 'o1' }), el('i', { class: 'o2' }), el('i', { class: 'o3' }), el('i', { class: 'o3' })])];
    else if (r.annullato) parti = [testa('Skinmatch', 'Ricerca interrotta')];
    else {
      var sc = r.structuredContent;
      if (r.isError || !sc || typeof sc !== 'object') parti = vistaVuota(r);
      else if (Array.isArray(sc.prodotti) && 'totale' in sc) parti = vistaProdotti(sc, stato.argomenti || {});
      else if (sc.titolo && Array.isArray(sc.cerca)) parti = vistaBiotipo(sc);
      else if (sc.stima) parti = vistaStima(sc);
      else if (sc.gratuito) parti = vistaTest(sc);
      else parti = vistaVuota(r);
    }
    radice.setAttribute('aria-busy', r ? 'false' : 'true');
    radice.replaceChildren.apply(radice, parti.filter(Boolean));
    misura();
  }

  // ── l'avvio ──
  tema(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  // ChatGPT passa gli stessi dati anche in window.openai (alias del canale standard): se ci sono già, si usano subito
  var oa = window.openai;
  if (oa) { if (oa.theme) tema(oa.theme); if (oa.toolInput) stato.argomenti = oa.toolInput; if (oa.toolOutput) stato.risultato = { structuredContent: oa.toolOutput }; }
  window.addEventListener('openai:set_globals', function (e) {
    var g = e && e.detail && e.detail.globals;
    if (!g) return;
    if (g.theme) tema(g.theme);
    if (g.toolInput) stato.argomenti = g.toolInput;
    if (g.toolOutput) { stato.risultato = { structuredContent: g.toolOutput }; disegna(); }
  });
  disegna();
  if (window.ResizeObserver) { var ro = new ResizeObserver(misura); ro.observe(document.documentElement); ro.observe(document.body); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(misura);
  if (telefono && telefono.addEventListener) telefono.addEventListener('change', adatta);
  chiedi('ui/initialize', { appInfo: { name: 'skinmatch', version: '1.0.0' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] }, protocolVersion: '2026-01-26' }, 10000)
    .then(function (r) {
      r = r || {};
      stato.capacita = r.hostCapabilities || {};
      contesto(r.hostContext || {});
      avvisa('ui/notifications/initialized', {});
      stato.pronto = true;
      ultimo = '';
      misura();
    })
    .catch(function () { /* fuori da un host: resta la pagina col tema del sistema */ });
})();
`;

export const WIDGET_HTML = `<!DOCTYPE html>
<html lang="it" data-tema="chiaro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Skinmatch</title>
<style>${CSS}</style>
</head>
<body>
<main id="sk" class="sk attesa" aria-live="polite" aria-busy="true"></main>
<script>${JS}</script>
</body>
</html>
`;
