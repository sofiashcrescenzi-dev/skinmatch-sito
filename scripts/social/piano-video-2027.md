# Skinmatch: il piano dei 15 video nuovi

Nanni, 18/12/2026. Il presidente ha chiesto almeno 15 video di Skinmatch, «di diverse strutture e strategie, livello qualitativo di quello di wavly». Le voci devono essere più entusiaste e i contenuti nuovi. Poi ha aggiunto: «voglio roba di livello, 45-60 secondi, strategia FOCALIZZATA a coinvolgere e far sì che le persone vedano tutto il video, non voglio robe piatte. voglio roba che crea effettivamente valore in quello che guarda».

Questi video si aggiungono a quelli già fatti e in calendario. Si fanno solo con gli strumenti di Skinmatch: HyperFrames in `scripts/social/video`, la voce con `scripts/social/voce.mjs` e il ritmo con `ritmo.py`. Mai con quelli di Agoranomos.

## Le regole

- **Dove vanno.** In admin › Revisioni, dove approva il presidente, e nello spazio skinmatch di Wavly come «da approvare». Nessuno ha un giorno fissato.
- **Cosa non si dice.** Niente promesse di risultato e niente dati sanitari, e le frasi le rilegge Sofia. Il medico resta in fondo, come promemoria, mai come prima frase.
- **Il finale.** Porta al test: prima il test, poi i prodotti scelti per la tua pelle e dove comprarli. Mai «due negozi» o «meno spedizioni» come argomento.
- **I prezzi.** Due prezzi affiancati, mai barrati e mai con la data. Si rileggono sulla scheda viva il giorno della resa.
- **Durata e resa.** 45-60 secondi, in 2K (1440 × 2560). Nessuna inquadratura resta ferma più di 1,5 secondi e l'apertura dura al massimo 2 secondi.
- **Le riprese.** Solo da Pexels e Pixabay, segnate nel registro `stili/fonti.json` e mai riusate. Le immagini di Marta vengono solo dal motore personaggi.
- **I temi.** Li ho controllati contro `registro-uscite.json`, uscite e programmati. Restano fuori quelli già fatti: ordine dei passaggi, retinolo, punti neri, contorno occhi, macchie, cica, zinco, solari in montagna, sigle del solare, acidi, vitamina C, pH, urea, ialuronico e balsamo.
- **Il controllo del livello.** Ogni copione, prima della voce, ha una riga `livello` in `voce.json` con gli otto punti:
  1. il primo secondo dice cosa guadagni o cosa perdi;
  2. un anello aperto che la fine ripaga;
  3. qualcosa cambia ogni 2-3 secondi;
  4. un valore concreto da salvare;
  5. si capisce senza audio;
  6. la fine chiede una cosa sola e si riallaccia al primo fotogramma;
  7. 45-60 secondi, senza riempitivi;
  8. la voce sale.
- **I formati.** Ne uso almeno cinque diversi nei 15 video.

## La voce

Melania (yFIyzPMCVx0YH40nkloP), eleven_v3, stabilità 0, `[excited]` in testa, tempo 1,10 con `ritmo.py`.

⚠️ Nella prova del 18/12 Melania resta piatta anche con `[excited]`: circa 3,5 semitoni di escursione, contro gli 11-19 delle altre voci. Le due impostazioni escono quasi uguali. I campioni sono in `video/voci-vive-A` e `video/voci-vive-B`, 50 caratteri l'uno. Lo segnalo al presidente. Fra le voci già nel conto, Samanta, Beatrice e Violetta potrebbero essere più vive, ma la voce non la cambio senza il suo sì.

## La metafora del marchio

È la scala dei sei fototipi (cacao, latte, velo) che attraversa lo schermo. Ogni video ha un'immagine che è insieme il dato e il marchio. La firma è la scala che si chiude nel logo, con il link del test.

| # | Tema | Struttura (stile) | Strategia | Gancio, primo secondo | Prodotti veri (candidati) | Durata | Caratteri |
|---|---|---|---|---|---|---|---|
| 1 ★ | **«La crema fa i pallini»**: troppo prodotto, strati che non si legano (acqua sotto, siliconi sopra), poco tempo fra un passaggio e l'altro, sfregamento. Tre gesti per evitarli, e il terzo è quello che nessuno fa | La texture al microscopio: i pallini che si formano sotto il dito, poi i sei toni che attraversano lo schermo e la routine in ordine | Dolore concreto + come si fa | Il dito che passa sulla guancia e i pallini bianchi | crema idratante e solare dal catalogo, coi due prezzi | 50 s | ~800 · **primo giro** |
| 2 | Pelle mista: due zone, una routine | La mappa del viso: zona T e guance in due toni | Dolore (lucida qui, tira là) | La fronte lucida e la guancia che tira, nella stessa foto | gel leggero e crema ricca | 50 s | ~780 |
| 3 | Schiuma o latte? | Testa a testa: la linea che si sposta per tipo di pelle | Scelta fra due | Due detergenti che si scontrano | detergente in schiuma e latte detergente | 45 s | ~700 |
| 4 | Il tonico serve? | Le carte: tre tonici, tre mestieri diversi | Mito + risposta pratica | «Il tonico chiude i pori?», cancellato | tonici dal catalogo | 45 s | ~700 |
| 5 | «Non comedogenico» | Una parola nell'etichetta: cosa vuol dire e cosa no | Leggere l'etichetta | La scritta sul flacone a tutto schermo | creme con e senza la dicitura | 45 s | ~700 |
| 6 | «Per pelli sensibili» e «ipoallergenico» | L'archivio: i criteri comuni dei claim (Reg. UE 655/2013) | Leggere l'etichetta | Due scritte sul tubetto | creme «pelli sensibili» | 50 s | ~780 |
| 7 | Crema giorno e crema notte: cosa cambia davvero | Testa a testa sulla mensola | Mito + numeri (SPF, consistenza) | Il sole e la luna sui due vasetti | coppie dello stesso marchio | 45 s | ~700 |
| 8 | L'acqua termale spray | La texture: lo spray al rallentatore | Dolore (la pelle che tira) + verità | La nebbia sul viso | acque termali (Avène, La Roche-Posay, Uriage) | 45 s | ~680 |
| 9 | Doppia detersione anche senza trucco? | La mensola: due passaggi o uno | Scelta fra due | Il dischetto sporco dopo il primo lavaggio | oli struccanti e detergenti | 45 s | ~700 |
| 10 | La barba che pizzica | La lezione illustrata: pelo, follicolo, olio | Dolore (pubblico maschile) | La barba di una settimana e la mano che gratta | oli e balsami da barba | 45 s | ~700 |
| 11 | L'autoabbronzante arancione | L'archivio: Eva Wittgenstein e il DHA negli anni '50, la reazione con la pelle, i sei fototipi | Racconto + dolore. In primavera | La caviglia arancione | autoabbronzanti dal catalogo | 55 s | ~820 |
| 12 | Il Salone: le domande degli altri | Le carte: una carta per domanda (esempi inventati, mai persone) | Funzione del sito | «Te lo sei mai chiesto anche tu?» | nessuno | 45 s | ~680 |
| 13 | La scheda prodotto in 10 secondi | La schermata: il tocco entra nella scheda e scorre fino all'INCI e ai prezzi | Funzione del sito | Il cronometro dei 10 secondi | una scheda vera del catalogo | 45 s | ~680 |
| 14 | Quanta crema: un pisello? | Le misure in polpastrelli, passaggio per passaggio | Numeri da portare a casa. Lontano dal n. 1 (parente) | Il pisello vero accanto alla crema | crema, siero e contorno occhi | 45 s | ~700 |
| 15 | Acido la sera, solare la mattina | L'orologio: la lancetta dalla sera al mattino | Regola da portare a casa. In primavera | La luna e il sole sulla stessa boccetta | un esfoliante acido e un solare | 50 s | ~760 |

I formati usati sono texture, mappa, testa a testa, carte, etichetta, archivio, mensola, lezione, schermata, misure e orologio: undici su quindici.

**I caratteri.** Per i 14 video dopo il primo ne servono circa 10.500 (piano Creator di ElevenLabs, condiviso con Agoranomos).
