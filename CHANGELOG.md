# Changelog — SkinMatch

Registro di ogni modifica fatta al repository. Ordine: dal più recente al più vecchio.

---

## 2026-12-06 — Rivista: una foto per articolo

- Sette articoli avevano una foto doppia: sei usavano la foto di riserva della Rivista (acido ialuronico, brufoli, punti neri,
  dermatite seborroica, routine a 50 anni, skincare uomo) e la vitamina C aveva la stessa foto Pexels (8990301) di spicole-pdrn.
  Ora ognuno ha la sua (7 foto Pexels nuove, in `public/immagini/` e `media/foto/`, crediti in `crediti.json`). Gli indirizzi non cambiano.
- Il registro (`scripts/admin/registro.py articolo`) rifiuta un articolo senza foto o con una foto già usata da un altro
  (stesso file, stessa foto Pexels con un file diverso, stessa immagine). I guardiani avvisano se succede online.
  Le regole sono in `squadra/lavoro/zeno/rivista-regole.md`.

## 2026-10-16 — Cloudflare Access attivo sull'admin

- **Zero Trust → Access**: applicazione «Admin Skinmatch» su `skinmatch.it/admin` e `skinmatch.it/api/admin`
  (sottopagine comprese), sessione 24 ore, accesso con codice via email (One-time PIN, metodo aggiunto ora),
  policy «Federico e Sofia» con `sofiashcrescenzi@gmail.com` e `hello@agoranomos.cloud`. Team già esistente:
  `fragrant-dawn-e18a`.
- `wrangler.jsonc`: `ACCESS_TEAM` e `ACCESS_AUD` impostati, così il Worker ricontrolla il gettone di Access.
- `DEPLOY.md`: stato di Access e come aggiungere una persona.
- La chiave temporanea (`ADMIN_CHIAVE`) resta finché Sofia e Federico confermano di entrare con Access; poi si
  toglie (`wrangler secret delete ADMIN_CHIAVE`).

## 2026-10-16 — Admin di nuovo chiuso al pubblico

- **L'admin era aperto a chiunque** conoscesse l'indirizzo (`ADMIN_APERTO = "si"` dal 15/10): pagine e API di
  modifica (`/api/admin/*`) rispondevano senza alcun controllo, anche su workers.dev. Su richiesta di Sofia
  `ADMIN_APERTO` torna a `"no"` in `wrangler.jsonc`: finché Cloudflare Access non è attivo si entra solo con il
  link con la chiave (segreto `ADMIN_CHIAVE`, già impostato); quando Access è attivo restano solo Access e
  `ADMIN_EMAILS`.
- Cloudflare Access: l'accesso OAuth di Wrangler non ha i permessi per crearlo (`auth.forbidden`); serve un token
  API con i permessi Access, oppure i passaggi in DEPLOY.md dalla dashboard.

## 2026-10-15 (sera) — Cerotti per brufoli e feed Liki24 del canale Skinmatch

- **Il feed di Liki24 del canale Skinmatch** (indirizzo nei segreti del Mac, `FEED_LIKI24`): si riscarica ogni
  mattina, così prezzi, disponibilità e la firma dei link (che scade dopo pochi giorni) restano aggiornati.
- **Cerotti per brufoli** (Federico): categoria nuova nel catalogo e passaggio «Al bisogno» nel test per chi ha
  brufoli ogni tanto o spesso. Marche: Hero (Mighty Patch) e Acnemy; Petitfee e Purederm solo per i cerotti; più
  quelli di COSRX, Isntree, Anua e CeraVe. Corretta la traduzione sbagliata del negozio «cerotti per eczema».

---

## 2026-10-15 (pomeriggio) — Il catalogo da Liki24, con le schede prodotto

- **Via Notino e Amazon** (Federico): il catalogo è ora la selezione da **Liki24** (Adtraction, canale
  «SKINMATCH - Content IT»), più i 7 prodotti Marionnaud rimasti.
- **Le marche**: decise da Federico e Sofia marca per marca (pagina «Le marche di Skinmatch»), salvate in
  `scripts/catalogo/decisioni_marche.json`. La dermocosmesi da farmacia entra solo come alternativa economica e
  con attivi; via tinte, decolorazioni, corpo, prima infanzia, trucco e cofanetti, con il registro di quello che
  si toglie (`feeds-out/esclusi-liki24.json`).
- **Le schede** (il formato del prototipo): passaggio e momento, per quale pelle (sebo, idratazione, fino a che
  reattività), bisogni, forza 1-3, gravidanza (sì / no / da verificare), fotosensibilizzante, attivi con la
  percentuale, texture, profumo, fascia, prezzo ogni 10 ml, e da dove viene ogni dato. La pipeline:
  `scripts/catalogo/` — `fonti.py` (un adattatore per negozio), `inci.py` (lettura dell'INCI), `traduci.py`
  (dalle informazioni del negozio alla scheda), `schede.py`, `al_sito.py` (la selezione per il sito,
  `src/data/prodotti.json`), `aggiorna.py` (ogni mattina).
- **L'arricchimento**: l'INCI dalle descrizioni, da Open Beauty Facts (archivio pubblico) e dallo stesso
  prodotto in altro formato; il resto lo cerca Zeno (lunedì, mercoledì e venerdì) con la fonte, e si approva in
  admin → Catalogo.
- **Il motore** usa la scheda: i prodotti forti solo a chi usa già gli attivi, con un limite medico solo i
  delicati, con la pelle molto reattiva niente profumo; premia gli attivi giusti per l'obiettivo; il «Perché
  questo» cita gli attivi e ricorda la protezione solare dopo retinoidi e acidi. La carta prodotto mostra gli
  attivi con la percentuale e il prezzo ogni 10 ml.

---

## 2026-10-15 — Il metodo arriva sul sito: test in quattro percorsi, biotipi, glossario, catalogo, Rivista e admin

Il prototipo del metodo (provato su agoranomos.cloud/skinmatch) trasportato qui, e il sito diventa gestibile da un admin.

- **I dati fuori dal codice** (`src/data/*.json`, letti da `src/lib/dati.ts`): test, biotipi, glossario, catalogo
  e Rivista. Si modificano dall'admin; `src/lib/quiz.ts` e `scripts/quiz/coverage.ts` non ci sono più.
- **Il test in quattro percorsi** (`/test`): *Viso*, *Cute e capelli*, *Integrazione*, *Tutto insieme*. Le domande
  sono su quello che si vede allo specchio (fronte a metà giornata, pelle dopo la detersione, rossori, radici,
  forfora, caduta…): ogni risposta dà punti su un asse (sebo, disidratazione, reattività, imperfezioni, macchie,
  segni del tempo; per la cute sebo, secchezza, desquamazione, caduta, sensibilità, lunghezze), fissa una scelta
  o apre un **limite**: il risultato comincia con il consulto e lascia solo prodotti delicati. Le domande che non
  riguardano chi risponde si saltano (barba solo agli uomini, menopausa solo alle donne dai 35 anni).
  I vecchi link `/test?percorso=capelli|completa` funzionano ancora. Le risposte restano sul telefono.
- **Il motore** (`src/lib/motore.ts`): prima i filtri (in gravidanza solo prodotti segnati sicuri; pelle molto
  reattiva o limite «solo delicati» → solo prodotti per pelli sensibili), poi la compatibilità 0-100 (alta da 70,
  media da 50), un consigliato per passaggio e accanto **un'alternativa che costa almeno un quinto in meno**
  (o la premium, se il consigliato è già il più economico e il budget lo permette), con «Perché questo».
- **I biotipi** (`/biotipi`, 36 pagine): i 24 di prima con gli stessi indirizzi, più *secca e disidratata*,
  *normale disidratata*, i tratti *reattiva* e *con imperfezioni*, sette profili di **integrazione** (sostegno
  per i capelli, idratazione dall'interno, tono ed elasticità, preparare la pelle al sole, unghie fragili,
  imperfezioni, nessun integratore) e il tratto *alimentazione vegana*. Ognuno ha un motto, i **tag di
  rappresentazione**, le regole con cui esce dal test, i bisogni con cui si scelgono i prodotti, una foto e i
  prodotti adatti. *Seborroica-secca* ora è «seborroica disidratata» (/biotipi/seborroica-disidratata) e *idratata-mista* «pelle mista» (/biotipi/pelle-mista), con rinvio 301 dai vecchi indirizzi.
- **Il glossario** (`/glossario`, 48 termini): la piccola «i» si accende da sola dove una parola del glossario
  compare in un testo del sito, la prima volta per blocco (`src/lib/glossario.ts`); le sigle contano solo in
  maiuscolo. Video facoltativo per termine.
- **Il catalogo** (`/catalogo`): categorie (aggiunta *Protezione solare*) e filtri *Premium*, *SkinCeuticals*,
  *Buona qualità/prezzo*, *K-beauty*, *Da farmacia*, *Per pelli sensibili*, *Anche in gravidanza*, *Per lui*, con
  una pagina ciascuno (`/catalogo/<categoria o filtro>`). Le correzioni a mano stanno in
  `src/data/catalogo.json` (modifiche per id) e sopravvivono all'aggiornamento dei feed.
- **La Rivista** (`/rivista`): gli articoli di Zeno, pubblicati dopo l'approvazione in admin. Finché è vuota
  non è nel menu né nella sitemap.
- **L'admin** (`/admin`): Traffico, Test fatti, Domande, Glossario, Catalogo, Biotipi, Rivista, Squadra. Salva
  versioni su D1 (`skinmatch-dati`), «Pubblica» mette in coda la pubblicazione che il Mac esegue entro un quarto
  d'ora (`scripts/admin/pubblica.py`). Si apre solo con Cloudflare Access (account di Federico e di Sofia):
  vedi DEPLOY.md, sezione 6.
- **Il Worker** (`worker/index.js`): oltre ai file statici, conta test iniziati e finiti, biotipi usciti e clic
  verso i negozi per giorno, **senza dati personali** (niente risposte, IP o cookie), e protegge l'admin.
- **I guardiani** (`scripts/guardiani.ts`, prima di ogni build): controllano i dati e le 18 persone tipo
  (il biotipo atteso deve uscire ancora; mai un prodotto non sicuro in gravidanza o con un limite).
- **Immagini e marchio**: logo, icone e foto (Pexels, con i crediti in `public/immagini/crediti.json`) preparati
  da Zeno; gli originali, anche per i social, in `media/`.

---

## 2026-10-10 — Test diviso in tre percorsi: Viso, Capelli, Routine completa

- **Scelta del percorso** (`src/app/test/page.tsx`): la prima domanda è ora
  "Su cosa vuoi concentrarti?" — *Viso*, *Capelli e cuoio capelluto* o *Routine
  completa*. Nella schermata iniziale i tre percorsi sono tre schede cliccabili;
  dalla homepage si entra direttamente con `/test?percorso=viso|capelli|completa`.
  Ogni percorso mostra solo le sue domande (viso ~11, capelli ~9, completa ~17).
- **Nuove domande capelli**: come si presenta la caduta (recente e diffusa / lenta
  e progressiva / a chiazze), tipo di cuoio capelluto (si unge in fretta /
  equilibrato / secco), cuoio capelluto sensibile, condizioni diagnosticate
  (dermatite seborroica, psoriasi del cuoio capelluto), capelli colorati o trattati
  col calore, frequenza dei lavaggi. Ambiente, sole, stile di vita e barba restano
  nel percorso viso.
- **Risultati per percorso**: titolo, biotipi e sezioni cambiano in base al
  percorso. Da un percorso singolo si può "aggiungere" l'altro: il test chiede solo
  le domande mancanti e mostra la routine completa.
- **Avvisi**: caduta a chiazze → invito esplicito alla visita dermatologica (i
  cosmetici non sono un trattamento); diradamento progressivo → visita consigliata;
  in gravidanza/allattamento nessun integratore proposto, con nota.
- **Nuovi biotipi del cuoio capelluto** (`src/lib/quiz.ts`, pagine create in
  automatico in `/biotipi`): caduta reattiva (temporanea), cuoio capelluto con
  psoriasi, cuoio capelluto grasso, cuoio capelluto secco. **Nuovi tratti capelli**:
  cuoio capelluto sensibile, capelli colorati o stressati dal calore — nuova
  sezione nella pagina `/biotipi`.
- **Motore**: nuovo campo `scalpTypes` sui prodotti per capelli (tipo di cuoio
  capelluto adatto); punteggio capelli rivisto — lo shampoo specifico per psoriasi o
  dermatite seborroica prevale su tutto, i prodotti pensati per un altro problema
  vengono penalizzati, il trattamento compare solo se davvero pertinente;
  integratore solo se coerente col percorso, le formule "50+" solo in menopausa.
- **Link Amazon** (tag skinmatch21-21) aggiunti a 4 prodotti che ne erano privi:
  Bioscalin Nova Genina, ISDIN Psorisdin, Mise en Scène Perfect Serum, King C.
  Gillette Beard Balm. Descrizione di Bioscalin Nova Genina riscritta senza
  riferimenti a TikTok.
- **Homepage**: i tre passaggi generici del quiz sostituiti dalle tre schede dei
  percorsi.
- `scripts/quiz/coverage.ts` simula ora i tre percorsi (66.320 combinazioni):
  tutti i prodotti capelli con link vengono consigliati, tranne Dercos PSOlution
  (perde lo spareggio con Psorisdin, che ha già il link tracciato).

## 2026-10-10 — Catalogo da feed CJ (138 nuovi prodotti) collegato al test

- **Catalogo**: da 43 a 181 prodotti. Dai 2.212 prodotti scaricati da Notino.it e
  Marionnaud IT ne ho selezionati 138 a mano (scartati trucco, profumi, corpo,
  cofanetti e doppioni), scegliendo i prodotti di punta di ogni marca per coprire
  ogni tipo di pelle, tappa della routine e fascia di prezzo. Nuovo file
  `src/lib/products-feed.ts`; nome, prezzo, foto e link vengono dal feed, i tag
  del test (tipo di pelle, obiettivi, compatibilità gravidanza/pelle sensibile)
  sono assegnati in base alla funzione dichiarata del prodotto. Aggiornati anche
  17 prodotti già in catalogo che erano senza link.
- **Link**: finché Notino e Marionnaud non approvano l'account, i link portano alla
  pagina prodotto senza tracciamento (`linkPending`) — i clic non generano
  commissione. Nuovo `scripts/feeds/cj-sync-links.mjs`: all'approvazione sostituisce
  in automatico i link con quelli tracciati (oggi: 155 in attesa).
- **Integratori su Amazon**: Bioscalin TricoAge 50+ (ora confezione da 60
  compresse, 42,50€), Imedeen Time Perfection, Perfectil, Gold Collagen Forte Plus
  collegati con il tag `skinmatch21-21`.
- **Motore del test** (`src/lib/quiz.ts`), corretto e ampliato:
  - ogni tappa (detergente, siero, crema, solare, shampoo, trattamento) mostra il
    prodotto consigliato più fino a 2 alternative in altre fasce di prezzo;
  - il biotipo identificato ora orienta la scelta (prima veniva ignorato);
  - **bug corretto**: i prodotti specifici per pelle sensibile non ricevevano mai
    il punteggio di corrispondenza ("sensibile" è una domanda a parte, non un tipo
    di pelle) — proprio chi ha la pelle sensibile riceveva prodotti generici;
  - usate anche le risposte su ambiente e stile di vita, finora ignorate;
  - preferenza di prezzo più incisiva; forfora secca/grassa e psoriasi del cuoio
    capelluto ora portano a shampoo diversi;
  - a parità di punteggio la scelta varia col profilo (stesse risposte → stesso
    risultato) invece di premiare sempre il primo dell'elenco;
  - il test non consiglia più prodotti senza link d'acquisto.
- **Verifica di copertura** (`scripts/quiz/coverage.ts`): simula 25.600 percorsi del
  test. Prima delle correzioni 80 prodotti su 181 non venivano mai consigliati; ora
  158 dei 166 prodotti acquistabili sono raggiungibili (gli 8 esclusi sono
  equivalenti a un altro prodotto che vince sempre).
- **Schede prodotto**: foto, nome del negozio ("Vedi su Notino →"), link in nuova
  scheda con `rel="sponsored nofollow"`, versione compatta per le alternative,
  riquadro neutro per i prodotti senza foto. Le immagini Marionnaud non vengono
  usate perché il sito blocca il caricamento da altri domini (403).
- **Avviso di affiliazione** nel catalogo e nei risultati del test (sostituisce la
  nota interna "link in fase di attivazione"). Catalogo ordinato con i prodotti
  acquistabili e con foto in cima.
- Verificato via build + Playwright: 181 prodotti, 147/147 immagini caricate,
  percorsi donna (menopausa, rosacea, macchie, budget base) e uomo (pelle acneica,
  caduta, barba irritata) coerenti, nessun errore in console.

## 2026-10-10 — Integrazione API CJ Affiliate: importazione prodotti dai merchant

- Collegata l'API di **CJ Affiliate** (Personal Access Token, CID e PID salvati
  solo in locale in `~/.secrets/cj-affiliate.env`, mai nel repo né su
  Cloudflare). Testata con successo dopo l'attivazione dell'account editore.
- Mappati i merchant CJ che vendono davvero in Italia. Adatti a SkinMatch:
  **Notino.it** (copre quasi tutte le marche del catalogo e quelle richieste:
  Medicube, Caudalie, Sisley, SVR, La Roche-Posay, Avène, CeraVe, Bioderma,
  tutta la K-beauty, La Mer, Vichy, Ducray…), **Marionnaud IT** (forte su
  Sisley e La Mer — profumeria tradizionale, canale coerente con la
  distribuzione selettiva di Sisley) e **QVC IT** (Medicube, Missha, Beauty
  of Joseon). Scartati i marketplace generici (SHEIN, Temu, OnBuy).
  Non disponibili su CJ Italia: Augustinus Bader, SkinCeuticals, Bioscalin,
  Imedeen, Perfectil.
- Nuovo `scripts/feeds/cj-candidates.mjs`: scarica i prodotti delle marche
  scelte dai merchant indicati e li salva in `feeds-out/` (ignorata da git)
  come candidati da valutare prima di aggiungerli al catalogo. Per i merchant
  già approvati genera anche il link tracciato con il PID di skinmatch.it.
- Test: 139 prodotti reali per Caudalie/Sisley/SVR/Medicube (titoli in
  italiano, prezzi in EUR). Link tracciati ancora vuoti: in attesa
  dell'approvazione da Notino.it e Marionnaud IT.

## 2026-10-08 — Primi link di affiliazione reali (Amazon Associates) + 2 nuove marche

- Creato l'account **Amazon Associates Italia** (Associate ID `skinmatch21-21`).
- Collegati i primi link di affiliazione **reali e verificati** (ricercati uno per
  uno su Amazon.it, non inventati) per 4 prodotti già in catalogo — rimosso
  `linkPending`: Beauty of Joseon Relief Sun (kb1), Medicube Collagen Jelly
  Cream (kb4, prezzo aggiornato a 26€ in base alla scheda reale collegata),
  La Roche-Posay Cicaplast Baume B5 (dc4), Avène Cicalfate+ (dc6).
- **Trovato un vincolo reale**: Sisley non è vendibile tramite Amazon in
  Italia — un tribunale di Milano ha dato ragione a Sisley contro Amazon
  (distribuzione selettiva, Amazon non è rivenditore autorizzato). I due
  prodotti Sisley in catalogo (pr1, pr2) restano `linkPending`: serve un
  canale diverso (programma diretto del brand o un rivenditore autorizzato
  con affiliazione, es. tramite Awin).
- Aggiunte **2 nuove marche di dermocosmesi francese**, con link reali già
  collegati fin da subito: **Caudalie** (Vinoperfect Siero Illuminante
  Anti-Macchie, cd1) e **SVR** (Sebiaclear Gel Moussant per pelle grassa/
  acneica, sv1; Topialyse Baume Lavant per pelle secca/atopica, sv2).
  Catalogo totale: 42 prodotti.
- Verificato via build: i 7 link Amazon compaiono correttamente nell'HTML
  statico del catalogo con il tag di affiliazione `skinmatch21-21`.

## 2026-09-28 — Quiz più visibile in homepage

- Su richiesta: prima il test era richiamato solo dal pulsante nell'hero e
  dal menu — nessuna sezione dedicata in homepage lo spiegava.
- `src/app/page.tsx`: aggiunta una sezione dedicata subito dopo l'hero
  (sfondo tinto per distinguerla, coerente con lo stile della sezione
  K-beauty già esistente): eyebrow "Non sai da dove iniziare?", titolo
  "Scopri il tuo biotipo di pelle e cuoio capelluto", breve spiegazione, 3
  card "Poche domande / Scopri il tuo biotipo / Routine su misura" (stesso
  concetto della schermata introduttiva di `/test`), doppia CTA — "Fai il
  test →" e "Scopri i biotipi" (verso `/biotipi`).
- Verificato via build + screenshot Playwright: resa desktop (sezione ben
  distinta, subito visibile senza scroll eccessivo) e mobile (le 3 card si
  impilano correttamente).

## 2026-09-21 — Domanda su perimenopausa/menopausa + nuovo tratto

- Su richiesta: aggiunta una domanda dedicata alla menopausa, considerando
  quanto cambia la pelle in questa fase (calo di sebo anche su pelli
  storicamente grasse, barriera più fragile, possibile acne ormonale,
  rughe più marcate).
- `src/lib/quiz.ts`: nuovo campo `menopause: boolean` su `QuizAnswers`;
  nuovo tratto indipendente **"In perimenopausa o menopausa"** (stesso
  meccanismo dei tratti già esistenti — macchie, rosacea, segni di
  invecchiamento — si somma al biotipo primario, non lo sostituisce).
  `skincareScore()` dà un piccolo bonus ai prodotti per barriera cutanea,
  idratazione o anti-age quando il tratto è presente, anche se il biotipo
  di base è ancora "grasso": in menopausa serve più supporto a barriera e
  idratazione a prescindere dal tipo di pelle di partenza.
- `src/app/test/page.tsx`: nuova domanda "Sei in perimenopausa o
  menopausa?" (Sì/No), visibile solo nel ramo donna, subito dopo la
  domanda su gravidanza/allattamento (13 domande totali per la donna,
  invariate le 12 per l'uomo).
- Aggiornati `/biotipi` e la sitemap (ora 18 pagine biotipo/tratto, 22 URL
  totali) in automatico, nessuna modifica manuale necessaria.
- Verificato via build + Playwright: la domanda compare solo nel ramo
  donna (confermato che il ramo uomo salta direttamente da genere a tipo
  di pelle), il tratto compare correttamente nel risultato ("Pelle
  seborroica idratata" + "In perimenopausa o menopausa"), pagina di
  dettaglio `/biotipi/menopausa` corretta. Nessun errore in console.

## 2026-09-21 — Biotipi misti: nuovi tratti combinabili + pelle con psoriasi

- Su richiesta: il biotipo di pelle ora può essere **misto** (es. "pelle
  acneica" + "con tendenza a macchie"), invece di un'unica etichetta fissa.
- `src/lib/quiz.ts`:
  - Aggiunto un nono biotipo di pelle, **"Pelle con psoriasi"** — prima la
    domanda "Psoriasi" esisteva nel test ma non portava a nessun biotipo
    dedicato (finiva comunque in un altro biotipo in base alle altre
    risposte): incongruenza corretta.
  - Aggiunti 3 **tratti indipendenti**, che si sommano a qualsiasi biotipo
    di pelle di base invece di sostituirlo: "Con tendenza a macchie e
    discromie" (nuova domanda dedicata nel test), "Con tendenza a
    rosacea/couperose" (dalla domanda "condizioni diagnosticate" già
    esistente — prima la rosacea forzava il biotipo su "disidratata
    sensibile", ora è un tratto a sé che può comparire con qualunque
    biotipo), "Con segni di invecchiamento cutaneo" (dedotto quando
    l'obiettivo scelto è "Anti-age", senza bisogno di una domanda in più).
  - `getSkinTraits()` calcola i tratti applicabili; `getRecommendation()`
    li usa anche per affinare i consigli prodotto: la rosacea applica lo
    stesso filtro prudenziale `sensitiveSafe` della pelle sensibile, le
    macchie danno un bonus ai prodotti con `macchie-luminosita`.
- `src/app/test/page.tsx`: nuova domanda "Hai macchie scure, segni
  post-acne o altre discromie?" dopo l'obiettivo principale. Nella pagina
  risultati, il biotipo primario ora mostra sotto di sé dei "chip"
  cliccabili per ogni tratto aggiuntivo rilevato, ciascuno verso la propria
  pagina di dettaglio.
- `src/app/biotipi/page.tsx` e `src/app/biotipi/[id]/page.tsx`: aggiunta la
  terza sezione "Tratti che si possono aggiungere a qualsiasi biotipo" e
  l'etichetta "Tratto aggiuntivo" con una nota che spiega che non è un
  biotipo a sé. La sitemap (generata da `ALL_BIOTYPES`) passa così da 13 a
  17 pagine biotipo/tratto in automatico, senza modifiche manuali.
- Verificato via build + Playwright: percorso "pelle acneica + macchie"
  (badge combinato corretto), percorso "psoriasi" (biotipo dedicato),
  navigazione dall'indice biotipi al tratto "rosacea". Nessun errore in
  console.

## 2026-09-21 — Controllo indicizzazione: metadata, canonical, sitemap, robots, IndexNow

- Controllo completo su richiesta esplicita. Trovati e corretti diversi
  problemi reali (il sito non aveva mai avuto un controllo SEO/indicizzazione
  prima d'ora):
  - `src/app/layout.tsx`: mancava `metadataBase` (impostato su
    `https://skinmatch.it`) e non c'era nessun canonical, nemmeno sulla
    homepage.
  - `/catalogo` e `/test` sono componenti client (`'use client'`) e non
    avevano **nessun** title/description propri: mostravano entrambi il
    titolo generico "SkinMatch" ereditato dal layout — stesso problema di
    duplicazione già risolto su sofiacrescenzi.it. Risolto con due
    `layout.tsx` "ponte" (`src/app/catalogo/layout.tsx`,
    `src/app/test/layout.tsx`) che forniscono title/description/canonical
    dedicati senza dover convertire le pagine in server component.
  - `/biotipi` e `/biotipi/[id]` avevano già metadata propri ma senza
    canonical: aggiunto a entrambi.
  - **Non esisteva alcuna sitemap** (`/sitemap.xml` → 404) né un
    `robots.txt` con direttive proprie (solo il blocco automatico
    "Content Signal" iniettato da Cloudflare, senza riferimento alla
    sitemap). Aggiunti `src/app/sitemap.ts` (17 URL: pagine principali +
    generato dinamicamente da `ALL_BIOTYPES` per restare sempre
    sincronizzato, non un elenco manuale da aggiornare a mano) e
    `src/app/robots.ts` (allow-all + riferimento alla sitemap) — stesso
    schema di sofiacrescenzi-sito. Entrambi richiedono
    `export const dynamic = 'force-static'` per l'export statico in questa
    versione di Next.js.
  - **IndexNow** non era mai stato configurato su questo repo (presente solo
    su sofiacrescenzi-sito): aggiunta chiave
    (`public/8024a1b66a7bc1e8930a628e07b25337.txt`),
    `scripts/indexnow-ping.js` e script `postbuild` in `package.json` — ping
    automatico a ogni build (verificato: risposta 202, 17 URL notificati).
  - Ancora aperto, non risolvibile da qui: **verifica proprietà su Google
    Search Console** e invio della sitemap — il dominio è appena diventato
    raggiungibile, va fatta appena possibile (stesso percorso già seguito
    per sofiacrescenzi.it: DNS TXT record su Cloudflare).
- Verificato via build: 18 pagine generate, ciascuna con canonical unico e
  corretto (controllato uno per uno, nessuna duplicazione), sitemap.xml con
  tutti i 17 URL, robots.txt con `Sitemap:`/`Host:`, file chiave IndexNow
  presente nell'export statico.

## 2026-09-21 — skinmatch.it collegato al Worker (HTTP + HTTPS attivi)

- Rimosso il vecchio record DNS `A skinmatch.it → 62.149.128.40` (pagina di
  parcheggio Aruba) rimasto dall'import automatico, che bloccava l'aggiunta
  del Custom Domain ("Hostname already has externally managed DNS records").
- `skinmatch.it` collegato come Custom Domain al Worker `skinmatch-sito`.
  Verificato: HTTP serve già il sito nuovo, e il certificato SSL emesso
  automaticamente da Cloudflare è ora attivo (`https://skinmatch.it` → 200,
  `server: cloudflare`).
- Ancora da fare: `www.skinmatch.it` (CNAME + redirect 301 verso l'apex,
  stesso schema di sofiacrescenzi.it), SSL/TLS su "Full (strict)".

## 2026-09-21 — Pagine dedicate ai biotipi di pelle e cuoio capelluto

- Su richiesta: create pagine esplorabili con le caratteristiche di ogni
  biotipo (prima erano spiegati solo nel risultato del test).
- `src/lib/quiz.ts`: il modello `Biotype` è stato esteso con `kind`
  ('pelle' | 'cuoio-capelluto'), `characteristics` (elenco caratteristiche),
  `lookFor` (cosa cercare in un prodotto) e `avoid` (cosa evitare), per
  ciascuno degli 8 biotipi di pelle e 5 di cuoio capelluto. Esportati
  `ALL_BIOTYPES` e `getBiotypeById()`.
- **`src/app/biotipi/page.tsx`** (nuova): indice con tutti i biotipi divisi
  in due sezioni ("Biotipi di pelle" / "Biotipi di cuoio capelluto"), card
  cliccabili con titolo, estratto della descrizione e link alla pagina di
  dettaglio.
- **`src/app/biotipi/[id]/page.tsx`** (nuova, route dinamica con
  `generateStaticParams` per l'export statico): titolo, descrizione,
  "Caratteristiche principali", "Cosa cercare" / "Cosa evitare", CTA verso
  il test e il catalogo. Metadata (title/description) generati per pagina.
- `src/components/Header.tsx`: aggiunta voce "Biotipi" alla navigazione
  (desktop e dropdown mobile).
- `src/app/test/page.tsx`: le due card del risultato ("Il tuo biotipo
  cutaneo" / "Il tuo cuoio capelluto") ora linkano alla pagina di dettaglio
  corrispondente ("Scopri di più su questo biotipo →").
- **Bug trovato e corretto durante il test**: le 13 pagine `/biotipi/[id]`
  generavano tutte un 404 in produzione (`notFound()` sempre attivato).
  Causa: in questa versione di Next.js (16.3.5) `params` nelle route
  dinamiche è una `Promise`, non un oggetto sincrono — `generateMetadata`
  e il componente pagina leggevano `params.id` senza `await`, ottenendo
  sempre `undefined`. Risolto rendendo entrambe le funzioni `async` con
  `const { id } = await params`. Verificato sul file HTML statico generato
  (conteneva il boundary `notFound` di Next.js, non il contenuto) prima e
  dopo la correzione.
- Verificato via build + Playwright: indice con tutti i 13 biotipi, pagina
  di dettaglio (caratteristiche, cosa cercare/evitare, CTA), percorso
  completo dal test al link "Scopri di più" fino alla pagina di dettaglio
  corretta. Nessun errore in console.

## 2026-09-21 — Sezione introduttiva "Cosa significa trovare il tuo SkinMatch"

- `src/app/test/page.tsx`: aggiunta una schermata introduttiva prima della
  prima domanda (non conteggiata nella barra di avanzamento), che spiega il
  senso del test — capire prima il biotipo di pelle e cuoio capelluto,
  ricevere poi una routine coerente invece del prodotto più venduto del
  momento — con 3 card "Poche domande / Scopri il tuo biotipo / Routine su
  misura" e il pulsante "Inizia il test →". "Rifai il test" ora riporta a
  questa schermata invece che direttamente alla prima domanda.
- Verificato via build + screenshot Playwright: resa desktop e mobile, click
  su "Inizia il test" che avvia correttamente la prima domanda.

## 2026-09-21 — Identificazione del biotipo cutaneo e del cuoio capelluto nel test

- Su richiesta esplicita: prima dei consigli sui prodotti, il test ora
  identifica e **spiega** il biotipo cutaneo e del cuoio capelluto più
  probabile, come primo blocco della pagina risultati.
- `src/lib/quiz.ts`: aggiunti 8 biotipi cutanei (atopica, disidratata
  sensibile con barriera danneggiata, acneica, seborroica-secca,
  seborroica idratata, idratata mista, secca, normale-equilibrata) e 5
  biotipi del cuoio capelluto (diradamento, seborroico, secco e
  desquamante, capelli secchi/disidratati, equilibrato), ciascuno con
  titolo e spiegazione in linguaggio accessibile. Classificazione ad
  albero con priorità (condizioni diagnosticate > pelle sensibile con
  barriera compromessa > sottotipo pelle grassa/mista > pelle secca >
  normale), esposta come `getSkinBiotype` / `getScalpBiotype` e inclusa
  nel risultato di `getRecommendation` (`skinBiotype`, `scalpBiotype`).
- `src/app/test/page.tsx`: aggiunti due step condizionali per raccogliere
  il segnale necessario a distinguere i biotipi senza allungare il test
  per chi non ne ha bisogno — "Quale descrizione si avvicina di più alla
  tua pelle?" (solo se pelle grassa/mista: grassa senza imperfezioni /
  con punti neri e brufoli / grassa a chiazze con desquamazione) e "Come
  si presenta la forfora?" (solo se forfora: untuosa/giallastra o
  secca/bianca). Nella pagina risultati, due card affiancate ("Il tuo
  biotipo cutaneo" / "Il tuo cuoio capelluto") compaiono subito dopo
  l'eventuale avviso condizioni, prima della routine consigliata.
- Verificato via build + Playwright: comparsa dello step condizionale
  pelle grassa, percorso "pelle acneica + forfora secca" (entrambe le
  card biotipo corrette, routine coerente), priorità "dermatite atopica"
  sopra ogni altro segnale, resa mobile delle card biotipo. Nessun
  errore in console.

## 2026-09-21 — Test "Trova il tuo SkinMatch" (quiz reale) + catalogo integratori

- **`src/lib/products.ts`**: aggiunto il tagging necessario al test — `skinTypes`
  (secca/grassa/mista/normale/sensibile), `concerns` (idratazione, anti-age,
  acne-sebo, macchie-luminosità, rossori-sensibilità, barriera-cutanea,
  pori-dilatati, protezione-solare), `hairConcerns` (caduta, forfora,
  secchi-crespi, mantenimento), `beardConcerns` (irritazione, mantenimento),
  `pregnancySafe` e `sensitiveSafe` su tutti i 35 prodotti esistenti, assegnati
  in base alle formulazioni reali/posizionamento pubblico di ciascun prodotto
  (prudenziale: `pregnancySafe: false` per attivi ad alta concentrazione o
  anti-age con complessi brevettati, in assenza di certezza).
- Nuova categoria **`integratori`**, con 4 prodotti reali (ricercati via web,
  prezzi indicativi verificati su più farmacie online): Bioscalin TricoAge 50+
  (anticaduta, donna), Imedeen Time Perfection (anti-age pelle, donna),
  Vitabiotics Perfectil Original (pelle/capelli/unghie, unisex), Gold Collagen
  Forte Plus (collagene da bere, unisex). Catalogo totale: 39 prodotti.
- **`src/lib/quiz.ts`** (nuovo): motore di raccomandazione. Applica filtri
  prudenziali rigidi (genere, `pregnancySafe` se gravidanza/allattamento,
  `sensitiveSafe` se pelle sensibile) e poi assegna un punteggio ai prodotti
  compatibili in base a corrispondenza tipo di pelle/obiettivo/fascia di
  prezzo preferita, per proporre: routine skincare (detergente + siero +
  crema, + protezione solare se esposizione al sole medio/alta), 1-2 prodotti
  capelli, un prodotto barba (solo ramo uomo), un integratore.
- **`src/app/test/page.tsx`**: riscritta da zero (prima era un placeholder).
  Quiz a step con percorso **differenziato uomo/donna** (12 domande totali,
  di cui "gravidanza/allattamento" solo per il ramo donna e "barba" solo per
  il ramo uomo): genere, gravidanza, tipo di pelle, pelle sensibile, obiettivo
  principale, condizioni diagnosticate (dermatite/rosacea/psoriasi),
  esposizione solare, stile di vita, ambiente di vita, capelli, barba, fascia
  di prezzo preferita. Selezione singola → avanzamento automatico; selezione
  multipla → pulsante "Continua". Pagina risultati con routine completa,
  sezione capelli, sezione barba (solo se pertinente), integratore consigliato
  e avviso a consultare un dermatologo se sono state indicate condizioni
  diagnosticate. Nessuna diagnosi medica: solo un punto di partenza.
- Verificato via build + Playwright: percorso donna completo (11 domande,
  routine coerente con pelle secca/sensibile), percorso uomo completo (11
  domande inclusa barba, routine coerente con pelle grassa/fascia base),
  step multi-select su mobile, comparsa del disclaimer con una condizione
  diagnosticata selezionata. Nessun errore in console.

## 2026-09-21 — Ripresa migrazione dominio skinmatch.it

- Controllato lo stato del dominio: `skinmatch.it` è ancora sui nameserver
  Aruba e mostra la pagina di parcheggio (nessuna email attiva, solo un
  record MX di default). Il Worker `skinmatch-sito` è già live e
  raggiungibile su `skinmatch-sito.sofiashcrescenzi.workers.dev`.
- Creato `DEPLOY.md` (stesso schema di sofiacrescenzi-sito) con lo stato
  della migrazione e i passaggi ancora da fare per portare online
  `skinmatch.it`: aggiunta a Cloudflare, cambio nameserver su Aruba,
  collegamento come Custom Domain al Worker, `www` → redirect, SSL Full
  (strict), verifica WHOIS privacy, Google Search Console.

## 2026-09-19 — Nuovo header a pill fissa (stesso stile di sofiacrescenzi.it)

- Sostituito l'header statico a barra intera (che su mobile andava in
  sovrapposizione/a capo su 3 righe con logo, Catalogo, K-beauty e il
  pulsante CTA) con lo stesso pattern usato su sofiacrescenzi.it: una
  "pill" flottante fissa in alto (`position: fixed`, sfondo sfumato con
  blur, bordi arrotondati), con i link centrali visibili solo da desktop
  e un menu hamburger che apre un dropdown a schermo intero su mobile.
- `src/components/Header.tsx`: riscritto da zero su questo modello — logo
  "SkinMatch", link Catalogo/K-beauty, CTA "Trova il tuo SkinMatch" sempre
  visibile su desktop (nascosto nel dropdown su mobile), hamburger che
  anima in una X quando il menu è aperto. Aggiunto uno spacer nel flusso
  normale del documento (subito sotto la nav fissa) per evitare che il
  contenuto delle pagine finisca sotto la pill.
- `src/app/globals.css`: nuove classi `.sm-nav-links`, `.sm-nav-link`,
  `.sm-nav-cta-pill`, `.sm-nav-burger` con la stessa media query
  (`max-width: 640px`) usata sul sito medico per nascondere i link
  desktop e mostrare l'hamburger.
- Ridotto leggermente il padding-top di homepage, catalogo e pagina test
  (che prima presupponevano un header non fisso) per compensare lo
  spacer e mantenere le proporzioni corrette.
- Verificato via build + screenshot Playwright: desktop (pill centrata
  con link e CTA), mobile chiuso (solo logo + hamburger, una riga) e
  mobile con menu aperto (dropdown con Catalogo, K-beauty, CTA).

## 2026-09-19 — Immagini reali in homepage

- Recuperate dal Mac le immagini in `Desktop/SITO INTERNET/IMMAGINI SITO` (usate
  anche per sofiacrescenzi.it). Selezionate SOLO le foto a tema skincare/capelli
  generiche (pelle, creme, sieri, maschere in tessuto, gruppi di persone),
  escludendo esplicitamente tutte quelle di trattamenti medici/estetici (botox,
  filler, siringhe, PRP, radiofrequenza, ecc.) — SkinMatch non deve avere alcun
  collegamento visivo o di contenuto con l'ambito medico-estetico.
  Ogni immagine candidata è stata aperta e controllata a mano per escludere
  scritte, loghi o riferimenti al nome "Sofia Crescenzi": nessuna delle otto
  immagini scelte ne conteneva.
- Immagini ridimensionate e compresse (da 0,6–3,5 MB a 70–380 KB l'una) e
  copiate in `public/images/`: `hero-viso.jpg`, `cat-detergenti.jpg`,
  `cat-creme.jpg`, `cat-sieri.jpg`, `cat-shampoo.jpg`, `cat-barba.jpg`,
  `cat-capelli.jpg`, `kbeauty-mask.jpg`.
- `src/app/page.tsx`: aggiunta immagine hero accanto al testo introduttivo,
  ogni card categoria ora mostra una foto con overlay ed etichetta invece del
  solo testo, sezione K-beauty affiancata da un'immagine di maschera in
  tessuto coreana. Verificato via build + screenshot Playwright (desktop e
  mobile 390×844).
- Notato (non ancora corretto, fuori dallo scope di questa modifica): su
  mobile l'header (`src/components/Header.tsx`) è affollato — "SkinMatch",
  "Catalogo", "K-beauty" e il pulsante CTA si sovrappongono/vanno a capo su
  3 righe. Da sistemare in un prossimo intervento.

## 2026-09-18 — Fix pagina catalogo vuota nell'HTML statico

- Trovato un bug reale sul sito pubblicato: `/catalogo` restituiva un HTML
  statico quasi vuoto (~8 KB, nessun nome prodotto presente), perché il
  filtro-da-URL usava `useSearchParams()` dentro un `<Suspense fallback={null}>`
  — in export statico Next.js "cuoce" nell'HTML il fallback (`null`), non il
  contenuto vero, quindi i prodotti comparivano solo dopo il caricamento del
  JavaScript lato client. Non ideale per la SEO e poco affidabile.
- `src/app/catalogo/page.tsx`: rimosso `useSearchParams()`/`Suspense`; i filtri
  di default (nessun filtro attivo) sono ora quello che viene renderizzato
  nell'HTML statico, mentre la lettura di `?categoria=` e `?kbeauty=1` dalla URL
  (usata dai link diretti dalla home) avviene in un `useEffect` dopo il mount,
  con `window.location.search`. Verificato via build: `out/catalogo.html` passa
  da 8.399 byte a 48.277 byte e contiene i nomi prodotto reali (es. "Beauty of
  Joseon", "Medicube").
- Aggiornato anche il banner della pagina, rimasto obsoleto da quando i 35
  prodotti reali hanno sostituito i placeholder: da "prodotti mostrati sono
  segnaposto" a "prodotti reali — link di affiliazione in fase di attivazione".

## 2026-09-13 — Primo catalogo funzionante + homepage

- Definita insieme la struttura del sito: catalogo come impalcatura principale
  (genere, categoria, fascia Base/Top/Premium, K-beauty), test pelle come
  scorciatoia ("Trova il tuo SkinMatch") per chi non sa da dove iniziare.
- Definito insieme il flusso del test pelle (10 step, ramificato per genere —
  documentato in questa conversazione, da implementare).
- `src/lib/products.ts`: modello dati prodotto (genere, categoria, fascia,
  K-beauty, prezzo, link affiliazione) + **14 prodotti segnaposto**, chiaramente
  marcati `isPlaceholder: true` e con badge visivo "Esempio" — da sostituire con
  prodotti reali prima della pubblicazione.
- `src/app/catalogo/page.tsx`: pagina catalogo con filtri (genere, categoria,
  fascia, K-beauty), legge anche i filtri dalla URL (link diretti da home).
- `src/components/ProductCard.tsx`, `src/components/Header.tsx`: card prodotto
  e navigazione condivisa.
- `src/app/page.tsx`: homepage con hero "Trova il tuo SkinMatch", categorie in
  evidenza, sezione K-beauty.
- `src/app/test/page.tsx`: pagina segnaposto (il quiz vero è da costruire).
- Repo collegato a GitHub (`sofiashcrescenzi-dev/skinmatch-sito`).

### Da fare
- [ ] Costruire il quiz vero (10 step, logica ramificata per genere)
- [ ] Sostituire i 14 prodotti segnaposto con un catalogo reale
- [ ] Pagine legali: privacy/cookie policy + disclosure affiliazione
- [ ] Collegare Cloudflare Workers + dominio `skinmatch.it` (in attesa che Aruba
      risolva la privacy WHOIS)

---

## 2026-09-12 — Avvio progetto

- Progetto creato con `create-next-app` (Next.js, TypeScript, Tailwind, App Router,
  `src/` directory).
- **Sicurezza**: la versione iniziale (Next 14.2.5) aveva una vulnerabilità critica
  presente in tutta la linea 14.x e gran parte della 15.x. Aggiornato subito a
  **Next 16.3.5** (unica versione con la patch), con React/React-DOM 19.3.0 e
  `eslint-config-next`/`eslint` 9 allineati. `npm audit`: 0 vulnerabilità.
- `next.config.mjs`: `output: 'export'` — sito statico, stessa architettura di
  sofiacrescenzi.it (nessun server Node in produzione).
- `wrangler.jsonc` + `.nvmrc`: deploy come Cloudflare Worker "solo asset"
  (`assets.directory: ./out`), stesso schema del progetto sofiacrescenzi-sito.
- Aggiunto script `npm run deploy` (`next build && npx wrangler deploy`) per il
  deploy manuale locale, oltre a quello automatico da GitHub.
- Homepage placeholder minimale (in attesa di design/contenuti reali).
- **Decisione importante**: il sito **non è collegato all'identità professionale
  di Sofia Crescenzi (medico)** — nessun riferimento al suo nome, titolo o
  al sito sofiacrescenzi.it, per evitare conflitti di interesse deontologici
  legati a un sito di affiliazione/commerciale. Vedi conversazione del 2026-09-12.

### Da fare
- [ ] Registrare il dominio `skinmatch.it` (libero, verificato su registro .it) —
      tramite Cloudflare Registrar.
- [ ] Creare repo GitHub `skinmatch-sito` (stesso account, repo separato) e collegare.
- [ ] Creare progetto Cloudflare Workers + deploy automatico (come sofiacrescenzi-sito).
- [ ] Definire le domande del test pelle e la logica di raccomandazione.
- [ ] Costruire il catalogo prodotti (fasce di prezzo + sezione K-beauty).
- [ ] Pagine legali: privacy/cookie policy + disclosure affiliazione (obbligatoria
      per legge sui link che generano commissione).

---

## 2026-09-14 — Primi prodotti reali nel catalogo

- Rimossi gli 8 prodotti finti nelle categorie detergenti/creme/sieri/attivi,
  sostituiti con **12 prodotti reali** dei brand richiesti:
  - K-beauty: Beauty of Joseon (Relief Sun, Glow Serum), Medicube (Zero Pore
    Pad 2.0, Collagen Jelly Cream), Dr. Althea (345 Relief Cream)
  - Fascia Premium: Sisley (Sisleÿa L'Intégral, Balsamo ai Tre Oli), La Mer
    (Crème de la Mer, The Treatment Lotion)
  - Fascia intermedia: Dermalogica (Daily Microfoliant, Special Cleansing Gel,
    UltraCalming Serum Concentrate)
  - Prezzi indicativi trovati via ricerca web (alcuni confermati da rivenditori
    italiani, altri stimati) — da verificare sul rivenditore reale prima del
    lancio. Nessun link di affiliazione ancora attivo (`affiliateUrl: '#'`).
  - Restano segnaposto **solo** shampoo/barba/capelli (nessun brand fornito
    per queste categorie).
- `src/lib/products.ts`: nuovo campo `linkPending` per distinguere "prodotto
  reale, link da collegare" da "prodotto finto, da sostituire" (`isPlaceholder`).
- `src/components/ProductCard.tsx`: badge distinto per i due casi.

---

## 2026-09-14 — Shampoo, capelli, barba: prodotti reali

- Sostituiti i 6 prodotti finti residui (shampoo/capelli/barba) con **11 prodotti
  reali**, ricercati per notorietà/viralità:
  - Shampoo da farmacia: Vichy Dercos (aminexil), Ducray Anaphase, Bioscalin
    Nova Genina, ISDIN Psorisdin (antidesquamazione/psoriasi)
  - Capelli, K-beauty + farmacia: Ryo (Hanbang), Elizavecca CER-100 (trattamento
    virale sui social), Mise en Scène Perfect Serum, Bioscalin Attivatore Capillare
  - Barba: King C. Gillette Beard Balm, Vichy Homme Sensi Baume, Collistar Dopobarba
  - Prezzi indicativi (alcuni confermati via ricerca, es. Dercos ~18€ su
    comparatori italiani; altri stimati) — da verificare prima del lancio.
- **Il catalogo non ha più alcun prodotto finto (`isPlaceholder`)**: 22 prodotti
  reali su tutte le categorie, tutti in attesa del link di affiliazione
  (`linkPending: true`).

---

## 2026-09-14 — Dermocosmesi + altri K-beauty e lusso virali

- Aggiunti **13 nuovi prodotti reali** dopo ricerca su bestseller/virali 2026:
  - **Dermocosmesi (farmacia)**: CeraVe (Moisturizing Cream, Foaming Cleanser),
    Bioderma Sensibio H2O, La Roche-Posay (Cicaplast Baume B5, Anthelios
    UVMune 400), Avène Cicalfate+
  - **K-beauty aggiuntivi**: Anua Heartleaf 77% Toner, SKIN1004 Madagascar
    Centella Ampoule, COSRX Advanced Snail 96 Mucin Essence, Round Lab 1025
    Dokdo Toner, Torriden Dive-In Hyaluronic Serum
  - **Lusso aggiuntivo**: Augustinus Bader The Cream, SkinCeuticals C E Ferulic
- Catalogo ora a **35 prodotti reali**, tutti `linkPending: true` (in attesa
  di link di affiliazione). Prezzi indicativi da fonti web, alcuni convertiti
  da USD — da verificare sul rivenditore reale prima del lancio.
