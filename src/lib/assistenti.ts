// SKINMATCH DENTRO CHATGPT E CLAUDE (13/12/2026, Federico: «si» alla pagina che spiega come collegare il server MCP).
// I testi stanno qui perché li usano sia la pagina (/assistenti) sia la versione markdown per le IA (/md/assistenti.md).
// ⚠️ I passi delle due app vengono dalle loro guide ufficiali del 13/12/2026 (strategia/widget-ia-2026-12-13.md):
// cambiano spesso, quindi si ricontrollano ogni volta che si tocca il server o il widget.

export const INDIRIZZO_MCP = 'https://skinmatch.it/mcp';

export const PASSI: { app: string; passi: string[]; nota: string }[] = [
  {
    app: 'Claude',
    passi: [
      'Apri claude.ai/customize/connectors, oppure Impostazioni › Connettori nell’app.',
      'Scegli «Aggiungi connettore personalizzato», scrivi «Skinmatch» come nome e incolla l’indirizzo qui sotto.',
      'La prima volta che usa Skinmatch, Claude ti chiede il permesso di mostrare la carta con i prodotti: concedilo, per una volta o per sempre.',
    ],
    nota: 'Nei piani Team ed Enterprise il connettore lo aggiunge chi amministra l’account. Finché Skinmatch non è nella directory ufficiale, Claude può segnarlo come «non verificato».',
  },
  {
    app: 'ChatGPT',
    passi: [
      'Apri chatgpt.com/plugins.',
      'Tocca «+», scegli «Add custom MCP server» (o la voce uguale in italiano) e incolla l’indirizzo qui sotto. Non serve nessuna chiave.',
      'Conferma con «Create as a plugin»: da quel momento ChatGPT può usare Skinmatch quando chiedi della pelle.',
    ],
    nota: 'La possibilità di aggiungere server personalizzati dipende dal piano di ChatGPT e può cambiare. Stiamo chiedendo di entrare nelle directory ufficiali: quando ci saremo, basterà un tocco.',
  },
];

export const ESEMPI = [
  'Mi consigli un siero alla niacinamide senza profumo, sotto i 30 euro?',
  'Cosa devo usare se ho la pelle a tendenza acneica?',
  'Ho la pelle lucida sul naso ma tira sulle guance: che pelle ho?',
  'A cosa serve l’acido azelaico, e in quali prodotti lo trovo?',
  'Un detergente delicato per la pelle sensibile che non costi troppo.',
];

export const COSA_FA: [string, string][] = [
  ['Cerca nel catalogo', 'I prodotti per pelle, capelli e integratori dei negozi partner, con il prezzo aggiornato, gli attivi e cosa non contengono, solo quando l’INCI lo dimostra.'],
  ['Spiega i tipi di pelle', 'Come si riconosce ogni biotipo, cosa cercare e cosa evitare, con il consiglio rivisto dal medico.'],
  ['Spiega gli ingredienti', 'Cos’è un attivo, per chi va bene, a cosa fare attenzione e quali prodotti lo contengono.'],
  ['Ti porta al test', 'Dalle tue parole l’assistente può fare solo una stima. Il risultato vero, con la routine per mattina e sera, lo dà il test sul sito.'],
];

export const STRUMENTI = ['cerca_prodotti', 'biotipo', 'elenca_biotipi', 'biotipi_da_segni', 'ingrediente', 'articoli', 'test_skinmatch'];

export const PRIVACY_ASSISTENTI = 'Il server non sa chi sei e non salva le tue conversazioni. Conta soltanto, in forma anonima, cosa viene cercato (per esempio «niacinamide» o «detergenti») e quale app lo chiede, per capire cosa manca nel catalogo. Le descrizioni libere della pelle non vengono salvate.';
