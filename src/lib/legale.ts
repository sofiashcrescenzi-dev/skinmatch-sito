// LE PAGINE LEGALI (15/10/2026): privacy, cookie, note legali. Testi in markdown, con i dati di chi
// pubblica presi da src/data/legale.json.
//
// ⚠️ NON SONO UN PARERE LEGALE: descrivono quello che il sito fa davvero (vedi worker/index.js,
// src/lib/eventi.ts, il test che salva solo sul telefono). Se il sito cambia — un'analisi del
// traffico con cookie, un modulo di contatto, la vendita diretta — questi testi vanno aggiornati
// insieme, e vanno fatti rileggere a un consulente prima dell'apertura ai pazienti (tappa 9).

import legale from '@/data/legale.json';

export const LEGALE = legale as { titolare: string; codice_fiscale?: string; indirizzo: string; partita_iva: string; email: string; aggiornato_il: string };
// ⚠️ SOLO LA PARTITA IVA, MAI IL CODICE FISCALE (20/11/2026, Federico, dalla revisione privacy: «ok allora togli codice
// fiscale»). Nessuna legge chiede di pubblicarlo e facilita i furti d'identità; la partita IVA arriva con la società.
const codici = () => (LEGALE.partita_iva ? ` (partita IVA ${LEGALE.partita_iva})` : '');
export const MANCA = '**[da completare]**';
export const completo = () => !!(LEGALE.titolare && LEGALE.indirizzo && LEGALE.email);
const v = (x: string) => x || MANCA;
const email = () => (LEGALE.email ? `[${LEGALE.email}](mailto:${LEGALE.email})` : MANCA);
export const aggiornato = () => new Date(LEGALE.aggiornato_il).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

export const PRIVACY = () => `
Questa informativa spiega quali dati personali tratta skinmatch.it, perché e con quali diritti per te, come chiede il Regolamento europeo 2016/679 (GDPR). In breve: **le risposte del test sulla salute restano sul tuo telefono**, le altre le contiamo senza sapere chi sei, non usiamo cookie di profilazione e non vendiamo dati a nessuno.

## Chi è il titolare

${v(LEGALE.titolare)}${codici()}, ${v(LEGALE.indirizzo)}. Per qualsiasi domanda sui tuoi dati: ${email()}.

## Dove vanno le risposte al test

Il risultato si calcola **nel tuo browser**, e le risposte restano nella sua memoria per fartelo ritrovare. Se tocchi «Salva il risultato», resta lì finché non lo togli. Puoi cancellare tutto quando vuoi dalla pagina [Cookie](/cookie) o dalle impostazioni del browser.

**Le risposte sulla salute non ci arrivano.** Sono quelle su diagnosi, gravidanza, menopausa, farmaci, caduta dei capelli, analisi del ferro e cure per le ossa. Le altre ci arrivano in due casi: quando finisci il test, per contarle senza sapere chi sei, e se salvi il risultato in un account. Tutti e due i casi sono spiegati qui sotto.

**L'indirizzo della pagina.** Quando finisci il test, l'indirizzo che arriva al nostro server non dice il tuo tipo di pelle. Ci entra se condividi tu il risultato, e mai se il tipo parla di salute, come la psoriasi, la rosacea o la caduta dei capelli.

## Quali dati trattiamo

- **Dati tecnici di navigazione.** Il sito è ospitato da Cloudflare, che per farlo funzionare e proteggerlo dagli attacchi tratta l'indirizzo IP e i dati tecnici della richiesta (browser, pagina, ora). Non li usiamo per sapere chi sei. Nei nostri registri non teniamo una riga per ogni pagina aperta: teniamo gli errori e le note di servizio del sito, che si cancellano da soli entro sette giorni.
- **Conteggi d'uso, anonimi.** Contiamo quanti test vengono iniziati e finiti, quali tipi di pelle escono e quanti clic portano ai negozi, sommati per giorno. Contiamo anche, sempre sommato per giorno, quante volte viene scelta ogni risposta del test e quante volte ogni prodotto compare nelle routine proposte per ciascun tipo: dal tuo telefono parte l'elenco delle risposte scelte, che diventa un «+1» su dei contatori e non viene salvato. Non partono le risposte sulla salute elencate sopra, né i tipi che parlano di salute, come la psoriasi, la rosacea o la caduta dei capelli. Se indichi una diagnosi non parte nemmeno il tipo di pelle. Se indichi brufoli profondi e dolorosi, un rossore che dura ore o placche spesse sulla cute, contiamo solo che un test è finito, quanto è durato e da che tipo di fonte arrivavi. Quando cerchi nel catalogo contiamo anche le parole cercate e se hanno trovato qualcosa, sommate per giorno: prima di salvarle togliamo indirizzi email, link e numeri lunghi, e non sappiamo chi le ha scritte. Contiamo quante volte compare, si chiude o si usa il riquadro che invita a seguirci o a iscriverti, senza dire su quale pagina. All'ingresso contiamo anche da che tipo di fonte arriva la visita (un motore di ricerca, un social, un messaggio o un'email, un altro sito, un programma automatico, oppure diretto: indirizzo scritto o segnalibro) e la sezione in cui entra, mai l'indirizzo completo della pagina di provenienza: per riconoscere le app (Instagram, TikTok, LinkedIn, Snapchat, Telegram) e i programmi automatici il browser legge il nome con cui si presenta ai siti (user agent); nei link che mandiamo noi (promemoria, risultato condiviso) c'è una sigla di una o due lettere, che il browser toglie dalla barra subito dopo averla letta. Per non contare due volte la stessa visita il browser tiene un segno nella memoria della scheda (sessionStorage), che si cancella quando la chiudi. Per contare solo le persone, il server guarda anche il programma che la richiesta dichiara (user agent) e il paese da cui arriva secondo Cloudflare, senza salvarli: i passaggi dei programmi automatici e quelli da fuori Italia si sommano a parte, solo come numero (per quelli da fuori, con la sigla del paese). Il conteggio non contiene indirizzi IP, identificativi o cookie e non permette di risalire a una persona: non è un dato personale.
- **Il server per gli assistenti (MCP).** Se colleghi Skinmatch a ChatGPT, a Claude o a un altro assistente, l'assistente chiama il nostro server per cercare nel catalogo. Contiamo, sommato per giorno, cosa viene cercato (categoria, attivo, filtri e al massimo sei parole della ricerca, ripulite), quali biotipi vengono chiesti o stimati e il nome dell'app che chiama. Non salviamo le descrizioni libere della pelle, né indirizzi IP o identificativi: non è un dato personale. La conversazione resta nell'assistente, che la tratta secondo la sua informativa.
- **Le email che ci scrivi.** Se ci contatti, usiamo il tuo indirizzo e quello che ci scrivi solo per risponderti.
- **L'area riservata.** Chi gestisce il sito entra nell'area riservata con il proprio indirizzo email, verificato da Cloudflare.
- **I profili social di Skinmatch.** Token e numeri dei nostri profili Instagram, Facebook, Threads, TikTok e YouTube, spiegati più sotto.
- **Il mio Skinmatch, se crei un account.** Vedi la sezione qui sotto.

## Se crei un account: Il mio Skinmatch

Creare un account è facoltativo: il test e il resto del sito funzionano anche senza. Se lo crei, trattiamo:

- **i dati dell'account**: email, nome e cognome (non li mostriamo a nessuno) e il nome pubblico che scegli, cioè nome e cognome oppure un nome utente;
- **come entri**. Con l'email: la prima volta, e quando chiedi «Password dimenticata», ti mandiamo un link e un codice di sei cifre che valgono 20 minuti; poi entri con la password che scegli. Della password teniamo solo un'impronta cifrata (PBKDF2 con una chiave che sta fuori dal database): non la conosciamo e non si ricava. Per proteggere l'account teniamo per 24 ore l'email e l'ora dei tentativi con la password sbagliata. **Con Google**: Google ci conferma la tua email e ci passa nome, cognome e un codice che identifica il tuo account Google; non riceviamo la tua password di Google, i tuoi contatti né altro. Usiamo questi dati solo per farti entrare e per riempire il profilo, mai per pubblicità;
- **i promemoria, se li chiedi**: tre mesi dopo l'ultimo test salvato ti ricordiamo di rifarlo, al massimo una volta ogni tre mesi. Il messaggio contiene solo l'invito a rifare il test, niente sulla tua pelle; parte da info@skinmatch.it (Zoho) oppure, se lo colleghi, dal bot Telegram di Skinmatch. Ogni promemoria ha il link per non riceverne più, e li spegni anche da Il mio Skinmatch. Teniamo la data e l'esito di ogni promemoria mandato;
- **Telegram, se lo colleghi**: per collegare il bot condividi con lui il tuo contatto; il numero lo confrontiamo con l'impronta del tuo telefono e non lo salviamo. Teniamo solo il codice della chat, per scriverti. Telegram tratta i messaggi secondo la sua [informativa](https://telegram.org/privacy); ti scolleghi da Il mio Skinmatch o scrivendo /stop al bot;
- **la foto del profilo, se la metti**: la vedi solo tu, in Il mio Skinmatch e nell'icona in alto. La riduciamo a un quadrato piccolo prima di salvarla, non la guardiamo e non la usiamo per valutare la pelle; la togli quando vuoi;
- **un'impronta del tuo numero di telefono**: serve solo a fare in modo che ogni persona abbia un account, così le recensioni sono di persone diverse. Il numero lo trasformiamo in un codice cifrato da cui non si ricava; non ti mandiamo messaggi e non lo usiamo per contattarti;
- **quello che salvi**: se ci dai il consenso, i risultati dei test della pelle e di cute e capelli **senza le risposte sulla salute** (diagnosi, nei che cambiano, cure in corso, allergie, gravidanza, menopausa, farmaci, caduta dei capelli, che restano sul tuo telefono); le altre risposte ci sono tutte, anche quelle su brufoli, rossore e forfora. Poi la routine, le recensioni e, se l'hai usato, «Com'è la pelle» (un voto da 1 a 5 e parole scelte da una lista): sul sito è fermo, e il tuo storico lo scarichi o lo cancelli da Il mio Skinmatch;
- **i consensi** che dai o togli, con la data, e le sessioni aperte (i cookie tecnici sono spiegati nella pagina [Cookie](/cookie)).

Il test degli integratori non si salva nell'account. Le recensioni sono pubbliche con il tuo nome pubblico; il tipo di pelle e l'età non si vedono.

**Perché e su quale base.** Darti il servizio che hai chiesto creando l'account, compreso l'accesso con email o con Google: esecuzione del contratto (art. 6.1.b GDPR, i [termini d'uso](/termini)). Tenere nell'account i risultati dei test: solo con il tuo consenso esplicito (art. 9.2.a), perché il tipo di pelle e le risposte possono dire qualcosa della tua salute. Lo dai e lo togli in Il mio Skinmatch, alla voce I miei test; se lo togli cancelliamo i risultati salvati. Le email di promemoria per rifare il test: solo con il tuo consenso (art. 6.1.a), che togli quando vuoi. Tenere il servizio sicuro (i tentativi di accesso) e controllare le recensioni: legittimo interesse e obblighi di legge (art. 6.1.c e 6.1.f).

**Dove e chi ci aiuta.** I dati dell'account stanno in un database di Cloudflare con i dati fermi nell'Unione europea. Le email con il link e il codice partono da info@skinmatch.it attraverso **Zoho**, con i dati nell'Unione europea. Se entri con Google, **Google** tratta i dati del tuo account Google con la sua [informativa](https://policies.google.com/privacy); l'accesso che ci hai dato lo togli anche dalla pagina delle [autorizzazioni di terze parti](https://myaccount.google.com/connections).

**Per quanto.** Finché tieni l'account. Da Il mio Skinmatch › Dati e privacy puoi scaricare tutti i tuoi dati in un file e cancellare l'account: la cancellazione è immediata e comprende foto, routine, diario, preferenze, promemoria, recensioni, quello che hai scritto nel Salone e il collegamento con Google. Cloudflare tiene per un po' le copie di sicurezza del database, che servono a rimediare a un guasto: quello che hai cancellato sparisce anche da lì entro 30 giorni. Se lo chiedi a noi, o se un account viola le regole del Salone, lo cancelliamo noi allo stesso modo; di ogni cancellazione fatta da noi teniamo solo un'impronta cifrata dell'email, la data e chi l'ha fatta, senza altri dati della persona. I link e i codici valgono 20 minuti; le sessioni 60 giorni; i tentativi di accesso 24 ore. Per cambiare l'email dell'account, o per qualsiasi richiesta sui tuoi dati, scrivi a ${email()}.

**Il Salone.** Se scrivi nel Salone, i tuoi post e le tue risposte li leggono gli altri iscritti, con il tuo nome pubblico; alcune discussioni scelte da noi (con una risposta scelta e senza dati di salute) si possono leggere anche senza account. Ti chiediamo di non scrivere dati di salute; se lo fai, al primo post ci dai il consenso esplicito a conservarli finché non li cancelli (art. 9.2.a GDPR), e i testi con parole di salute li leggiamo prima di pubblicarli. Teniamo anche le segnalazioni e le decisioni di moderazione, con il motivo. Togli quello che hai scritto quando vuoi; cancellando l'account sparisce tutto.

**Età.** L'account è per chi ha almeno 18 anni.

## Perché e su quale base

- Far funzionare il sito e tenerlo sicuro: legittimo interesse del titolare (art. 6.1.f GDPR).
- Rispondere a chi ci scrive: richiesta dell'interessato e legittimo interesse (art. 6.1.b e 6.1.f).
- Gestire l'area riservata: legittimo interesse e rapporto con chi collabora al sito.
- Pubblicare i post sui profili di Skinmatch e leggerne i numeri: legittimo interesse del titolare.

## A chi arrivano i dati

- **Cloudflare, Inc.**, che ospita il sito, il database dei conteggi e quello degli account (con i dati nell'Unione europea) e protegge l'area riservata, come responsabile del trattamento. Cloudflare può trattare dati anche negli Stati Uniti: il trasferimento avviene nel quadro dell'EU-US Data Privacy Framework e delle clausole contrattuali standard della Commissione europea.
- **Zoho**, che gestisce la casella email con cui ti rispondiamo e da cui partono le email di accesso a Il mio Skinmatch, come responsabile del trattamento, con i dati nell'Unione europea.
- **Google**, solo se scegli «Continua con Google»: per confermarci chi sei, come titolare autonomo dei dati del tuo account Google.
- **Telegram**, solo se colleghi il bot dei promemoria: consegna i messaggi che ti mandiamo, come titolare autonomo dei dati del tuo account Telegram.
- **I negozi.** Le immagini dei prodotti vengono caricate dai server dei negozi (per esempio Liki24), che ricevono il tuo indirizzo IP come per qualsiasi immagine sul web.
- Nessuno riceve i tuoi dati per fini di marketing.

## Quando vai su un negozio

I link verso i prodotti portano al sito del negozio o di una rete di affiliazione (oggi Adtraction e Awin). Da quel momento i tuoi dati li tratta il negozio, con la sua informativa e i suoi cookie, compresi quelli che servono a riconoscere che sei arrivato da Skinmatch. Leggi le informative di quei siti prima di comprare.

## I profili social di Skinmatch e YouTube

Dall'area riservata pubblichiamo i post di Skinmatch sui suoi profili: Instagram, la Pagina Facebook, Threads, TikTok e il canale YouTube. Ogni profilo si collega col login della sua rete, che ci dà un token valido **solo per quel profilo**: serve a pubblicare i nostri post e a leggerne i numeri. Questi collegamenti non toccano i dati di chi visita il sito o fa il test.

- **YouTube.** L'area riservata usa i servizi API di YouTube (YouTube API Services) per caricare i video sul canale di Skinmatch e leggere i dati del canale e dei suoi video, come titoli, visualizzazioni e iscritti. Chi la usa accetta i [Termini di servizio di YouTube](https://www.youtube.com/t/terms). I dati che tratta Google seguono le [norme sulla privacy di Google](http://www.google.com/policies/privacy).
- **Cosa conserviamo.** Il token di ogni rete e i numeri dei profili e dei post (visualizzazioni, mi piace, follower), nel database del sito su Cloudflare. I token non compaiono nelle pagine e non li passiamo a nessuno. Non salviamo copie dei video di YouTube né dati di canali che non sono nostri.
- **Come si toglie l'accesso.** Una rete si scollega dall'area riservata o dalle impostazioni della rete stessa; per Google c'è la pagina delle [autorizzazioni di terze parti](https://security.google.com/settings/security/permissions). Quando un accesso viene tolto, cancelliamo il suo token e i numeri letti con quel collegamento entro 30 giorni.
- **Domande o reclami** su come usiamo questi dati: ${email()}.

## Per quanto tempo

I dati tecnici restano nei sistemi di Cloudflare per il tempo previsto dalle sue regole di sicurezza; i registri degli errori al massimo sette giorni; i dati dell'account finché non lo cancelli (vedi sopra); le email per il tempo necessario a risponderti e a gestire la richiesta; i token e i numeri dei profili social finché il collegamento resta attivo, e non oltre 30 giorni da quando viene tolto; i conteggi anonimi senza scadenza, perché non sono dati personali.

## I tuoi diritti

Puoi chiedere di accedere ai tuoi dati, correggerli, cancellarli, limitarne il trattamento, opporti e riceverli in un formato leggibile (articoli 15-22 del GDPR), scrivendo a ${email()}. Se pensi che il trattamento non sia corretto puoi rivolgerti al Garante per la protezione dei dati personali ([garanteprivacy.it](https://www.garanteprivacy.it)).

## Minori

Per fare il test non chiediamo nome né email. I contatti via email sono pensati per chi ha almeno 14 anni; l'account di Il mio Skinmatch per chi ne ha almeno 18.

## Modifiche

Se il sito cambia il modo in cui tratta i dati, questa pagina si aggiorna e la data in alto cambia.
`;

export const COOKIE = () => `
**Skinmatch non usa cookie di profilazione né cookie di statistica.** Usa solo strumenti tecnici, che servono a far funzionare quello che chiedi: per questo non ti chiede il consenso con un banner.

## Cosa salva il sito su questo telefono

Non sono cookie ma la memoria del browser, e restano sul tuo dispositivo. Che cosa arriva a noi è scritto in fondo a questo elenco.

- **I risultati che salvi** (memoria locale, «skinmatch-risultati»). Quando tocchi «Salva il risultato», il telefono tiene un risultato per test, con la data, per fartelo rivedere in «I tuoi risultati». Resta finché non lo togli.
- **Il risultato che aspetta l'iscrizione** (memoria locale, «skinmatch-da-agganciare»; memoria della sessione, «sm-salva-chiusa» e «sm-salva-fatto»). Dopo il test, un riquadro in basso ti propone di iscriverti. Se tocchi «Iscriviti» o «Ho già un account», il telefono tiene per qualche giorno (al massimo tre) il tipo di pelle e le risposte che non riguardano la salute, per portarli nel tuo account appena sei dentro e ci dai il consenso; poi li cancella. Le risposte sulla salute (diagnosi, gravidanza, menopausa, farmaci, caduta dei capelli) non entrano mai in questa copia né nell'account. I due segni della sessione ricordano solo che hai risposto di no quando ti abbiamo chiesto di tenere il risultato, o che è già stato salvato, finché non chiudi la scheda.
- **Le risposte del test** (memoria locale, «skinmatch-test-2»). Le risposte del test in corso o dell'ultimo fatto, per riprendere da dove eri. Comprendono anche le risposte sulla salute, se le dai: quelle non escono dal browser.
- **Le curiosità già lette** (memoria locale, «skinmatch-nozioni-viste»). Per non mostrarti due volte lo stesso «Lo sapevi che».
- **La visita già contata** (memoria della sessione, «sm-arrivo»). Un segno che si cancella quando chiudi la scheda, perché la stessa visita non si conti due volte. Il sito riceve solo la famiglia della fonte (un motore di ricerca, un social, un'IA, un messaggio, un promemoria) e la sezione d'ingresso, senza sapere chi sei. La famiglia si ricava da ciò che il tuo browser dice a ogni sito: la pagina da cui arrivi, il programma che usi (per esempio il browser dentro Instagram o TikTok), se il sito è aperto dalla schermata Home, e da una sigla di una o due lettere che mettiamo nei link che ti mandiamo noi (un promemoria, un risultato condiviso). La sigla si toglie dalla barra appena aperta la pagina. Lo stesso nome di famiglia viene aggiunto, senza altro, al conteggio dei test iniziati e finiti e dei clic verso i negozi, per capire da dove arrivano le persone che fanno il test e comprano; e ai link dei negozi, dove diventa una lettera nel riferimento che le reti di affiliazione rimandano con la vendita (mai chi sei). Sono conteggi: nessuno li collega a una persona.
- **L'invito a ritrovarci** (memoria locale, «skinmatch-invito» e «skinmatch-invito-test»; memoria della sessione, «sm-invito»). Il riquadro che ti propone di seguirci sui social, e dopo il test di iscriverti. Se lo chiudi o lo usi, il telefono tiene solo la data fino a cui non te lo mostra più: 30 giorni, sei mesi se ci segui sui social. Il segno della sessione conta i primi dieci secondi sul sito e ricorda che l'hai già visto, finché non chiudi la scheda.
- **La ricarica dopo un errore** (memoria della sessione, «skinmatch-ricaricata»). L'ora dell'ultima ricarica automatica, perché non si ripeta di continuo.

Al sito arrivano solo dei conteggi: test iniziati e finiti, i tipi di pelle usciti e quante volte è stata scelta ogni risposta, mai se parlano di salute, i prodotti proposti, le parole cercate nel catalogo (ripulite), i clic verso i negozi, quante volte l'invito a seguirci o a iscriverti compare, si chiude o si usa, gli errori delle pagine. Le risposte partono insieme quando finisci il test, diventano subito dei «+1» e l'elenco non si salva. Chi sei non lo scriviamo.

## Cookie tecnici

- **Cloudflare**, che ospita e protegge il sito, può usare cookie tecnici di breve durata per distinguere le persone dai programmi automatici.
- **Il mio Skinmatch, se hai un account.** «sm_s» ti tiene dentro dopo che sei entrato: contiene un codice a caso, non leggibile dalla pagina (HttpOnly), e dura 60 giorni o finché tocchi «Esci». «sm_dentro» dice solo che c'è qualcuno dentro, senza dati, perché l'icona in alto mostri la tua foto; dura quanto «sm_s». «sm_g» esiste per 10 minuti solo mentre entri con Google: serve a controllare che il ritorno da Google sia proprio il tuo.
- **Google**, se scegli «Continua con Google»: per quei pochi secondi sei sulle pagine di Google, che usano i loro cookie secondo la loro [informativa](https://policies.google.com/technologies/cookies).
- **Nell'area di chi gestisce il sito**, un cookie di accesso di Cloudflare Access.
- **I caratteri tipografici** sono serviti dal sito stesso: il tuo browser non contatta Google per caricarli.

## Cookie dei negozi

Quando tocchi «Vedi su…» e passi a un negozio, il negozio e la rete di affiliazione possono usare i loro cookie, anche per riconoscere che sei arrivato da Skinmatch e riconoscerci una commissione se compri. Li trovi descritti nelle cookie policy di quei siti. Le immagini dei prodotti arrivano dai server dei negozi, che non installano cookie attraverso Skinmatch.

## Perché non c'è un banner

Gli strumenti tecnici, che servono a darti un servizio che hai chiesto, non hanno bisogno del consenso (art. 122 del Codice privacy e Linee guida del Garante del 10 giugno 2021). Se un giorno aggiungessimo statistiche o altri strumenti che lo richiedono, te lo chiederemo prima, con «Accetta» e «Rifiuta» sullo stesso piano.

## Come gestirli

Qui sotto vedi cosa c'è adesso in questo browser e puoi cancellarlo con un tasto. Puoi farlo anche dalle impostazioni del browser (in genere: Impostazioni → Privacy → Dati dei siti). Cancellando perdi solo i risultati salvati e le risposte del test, che puoi rifare quando vuoi.

Per tutto il resto vale l'[informativa privacy](/privacy).
`;

export const NOTE = () => `
## Chi pubblica il sito

skinmatch.it è pubblicato da ${v(LEGALE.titolare)}${codici()}, ${v(LEGALE.indirizzo)}. Contatti: ${email()}.

## Non è una diagnosi

Skinmatch aiuta a scegliere i cosmetici e gli integratori adatti a una pelle e a un cuoio capelluto, partendo da quello che si vede allo specchio. **Non fa diagnosi, non prescrive cure e non sostituisce il parere di un medico.** Quando una risposta fa pensare a qualcosa da far vedere a un medico, il risultato lo dice per primo. I cosmetici non curano malattie della pelle; gli integratori non sostituiscono una dieta varia. In gravidanza, in allattamento o se prendi farmaci, chiedi sempre al tuo medico.

## Prodotti e prezzi

Le informazioni sui prodotti vengono dalle schede dei produttori e dai negozi. Prezzi e disponibilità sono indicativi e si aggiornano con i cataloghi dei negozi: fa fede quello che vedi sul sito del negozio al momento dell'acquisto. L'acquisto avviene sul sito del negozio, che ne è l'unico responsabile, comprese spedizione, resi e garanzie.

## I link di affiliazione

Alcuni link verso i negozi sono di affiliazione: se compri, Skinmatch riceve una piccola commissione dal negozio, **a te il prezzo non cambia**. Le commissioni non decidono quali prodotti consigliamo: il test li sceglie sul biotipo, e quando c'è mostriamo anche un'alternativa che fa lo stesso lavoro e costa meno.

## Contenuti, marchi e immagini

Testi, test, biotipi, glossario e grafica di Skinmatch sono protetti dal diritto d'autore: puoi citarli con il link alla pagina, non copiarli per intero. I marchi dei prodotti appartengono ai rispettivi titolari e sono citati solo per descrivere i prodotti. Le fotografie vengono da Pexels, con licenza Pexels, e il nome dell'autore è indicato dove compaiono.

## YouTube e gli altri social

Skinmatch pubblica i suoi video anche su YouTube, Instagram, Facebook, Threads e TikTok. Per caricarli su YouTube l'area riservata del sito usa i servizi API di YouTube: chi la usa accetta i [Termini di servizio di YouTube](https://www.youtube.com/t/terms) e le [norme sulla privacy di Google](http://www.google.com/policies/privacy). Come trattiamo i dati di questi collegamenti lo spiega l'[informativa privacy](/privacy), alla voce «I profili social di Skinmatch e YouTube».

## Responsabilità

Curiamo i contenuti con attenzione e li aggiorniamo, ma non possiamo garantire che siano sempre completi o privi di errori. Se ne trovi uno, scrivici: lo correggiamo. Skinmatch non risponde dei siti esterni a cui rimanda.

## Legge applicabile

Valgono la legge italiana e, per i consumatori, le tutele del Codice del consumo.
`;

// ⚠️ I TERMINI D'USO DI IL MIO SKINMATCH (27/11/2026, Federico: «valida quello che serve, poi ne parliamo con l'avvocato
// in futuro»). Scritti su quello che il sito fa davvero (worker/conto.js) e controllati su: Codice del consumo (recensioni,
// art. 22 c. 4-bis e art. 23), Digital Services Act (Reg. UE 2022/2065: punto di contatto, regole chiare, segnalazioni,
// motivazione delle decisioni; da piccola impresa niente rapporti di trasparenza), GDPR. Da rileggere con un avvocato.
export const TERMINI = () => `
Questi termini valgono per **Il mio Skinmatch**, l'area per chi crea un account su skinmatch.it, e per le recensioni. Il resto del sito si usa senza account e senza accettare niente.

## Chi offre il servizio

${v(LEGALE.titolare)}${codici()}, ${v(LEGALE.indirizzo)}. Per qualsiasi cosa, anche per segnalare un contenuto o contestare una nostra decisione: ${email()}. Ci puoi scrivere in italiano o in inglese.

## L'account

- È gratuito, per chi ha almeno 18 anni, e uno per persona: per questo all'iscrizione chiediamo un numero di telefono, di cui teniamo solo un'impronta cifrata (vedi l'[informativa privacy](/privacy)).
- Si entra con **Google** oppure con la **tua email**: la prima volta, e se dimentichi la password, ti mandiamo da info@skinmatch.it un link e un codice che valgono 20 minuti; poi entri con la password che scegli. Tieni al sicuro la password e la tua casella email: chi le ha può entrare nel tuo account. Se pensi che qualcuno sia entrato, cambia la password da Il mio Skinmatch o scrivici.
- La foto del profilo la vedi solo tu. Metti una foto tua, non di altre persone.
- I promemoria per rifare il test arrivano solo se li chiedi, per email o su Telegram, al massimo uno ogni tre mesi, e si tolgono in un tocco.
- L'email dell'account non si cambia da soli: per cambiarla scrivi a info@skinmatch.it.
- Puoi cancellare l'account quando vuoi, da Il mio Skinmatch › Dati e privacy. La cancellazione è immediata.

## Skinmatch non è un consulto medico

Il test, i profili della pelle, le routine e le recensioni sono informazioni cosmetiche: non sono una diagnosi né una cura. Per un problema della pelle, del cuoio capelluto o della salute rivolgiti a un medico.

## Le recensioni

- Si scrivono con l'account completo: pallini da 1 a 5 e un commento fino a 150 parole, una recensione per prodotto. Puoi modificarla o toglierla quando vuoi.
- Racconta la tua esperienza con il prodotto. **Non sono ammesse**: recensioni false o di prodotti che non hai usato; recensioni scritte per conto di un marchio o di un negozio, o in cambio di soldi, prodotti o sconti non dichiarati; offese, contenuti discriminatori o volgari; dati personali tuoi o di altri; link, indirizzi e numeri di telefono; diagnosi o consigli medici presentati come certi.
- Come le controlliamo è spiegato in [questa pagina](/recensioni).
- Scrivendo una recensione ci permetti di mostrarla su skinmatch.it e nei suoi canali, con il tuo nome pubblico, finché non la togli.

## Il Salone

- È lo spazio degli iscritti: Domande, Storie, Prodotti alla prova e Lo chiedo al medico. Valgono le sue regole, che trovi in cima al Salone: niente diagnosi né cure, niente farmaci con ricetta, niente pubblicità, rispetto per la pelle degli altri.
- I primi post di ogni iscritto, e quelli con parole di salute, li leggiamo prima di pubblicarli.
- Le risposte dei medici sono informazioni generali: non sono una diagnosi, una cura o un consulto, e non sostituiscono una visita.
- Scrivendo ci permetti di mostrare il tuo testo agli iscritti con il tuo nome pubblico e, per le discussioni che scegliamo di aprire, a chiunque, finché non lo togli.

## Segnalazioni e decisioni

- Ogni recensione ha il tasto **Segnala**; puoi anche scrivere a ${email()}. Guardiamo le segnalazioni entro un giorno lavorativo.
- Se togliamo o non pubblichiamo una recensione, te lo diciamo in Il mio Skinmatch con il motivo. Se non sei d'accordo scrivici: rivediamo la decisione e ti rispondiamo.
- Chi viola più volte queste regole può vedere l'account sospeso o chiuso, dopo un avviso.

## Modifiche e legge

Se questi termini cambiano te lo diciamo in Il mio Skinmatch prima che le modifiche valgano. Valgono la legge italiana e i diritti che ti dà il Codice del consumo.
`;

// ⚠️ COME CONTROLLIAMO LE RECENSIONI (27/11/2026): il Codice del consumo (art. 22, c. 4-bis) chiede di dire se e come
// verifichiamo che le recensioni vengano da chi ha usato il prodotto; l'art. 23 vieta di farle passare per verificate
// senza farlo e le recensioni false. Qui c'è esattamente quello che fanno worker/conto.js e admin › Iscritti.
export const RECENSIONI = () => `
Le recensioni di Skinmatch le scrivono persone con un account. Ecco cosa controlliamo e cosa no.

## Cosa controlliamo

- **Una persona, un account.** Per iscriversi serve un numero di telefono, che non può essere legato a due account; serve anche essere maggiorenni.
- **Una recensione per prodotto.** Chi cambia idea la modifica: non può scriverne una seconda.
- **Le prime tre di ogni persona le leggiamo noi** prima che escano. Dopo passano da sole, ma un filtro automatico ferma per un controllo quelle con link, contatti o parole offensive.
- **Le segnalazioni.** Ogni recensione ha il tasto Segnala; le guardiamo entro un giorno lavorativo. Se ne togliamo una, chi l'ha scritta vede il motivo.

## Cosa non controlliamo

**Non verifichiamo l'acquisto**: Skinmatch non vende prodotti e non sa chi ha comprato cosa. Chiediamo di recensire solo prodotti usati davvero.

## Cosa non facciamo mai

- Non paghiamo e non regaliamo niente in cambio di recensioni, e non le scriviamo noi.
- Non togliamo una recensione perché è negativa: togliamo solo quelle che violano i [termini d'uso](/termini).
- Non accettiamo recensioni scritte per conto di un marchio o di un negozio.

## Come si leggono

Le recensioni sono in ordine dalla più recente. La media dei pallini tiene conto di tutte quelle pubblicate. Accanto al testo trovi il nome pubblico di chi scrive e la data.

Per segnalare un problema: ${email()}.
`;
