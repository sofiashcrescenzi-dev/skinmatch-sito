// I DATI D'ESEMPIO DELL'AREA (28/11/2026, Federico: «mettimi un po' di dati mock così che vedo completa come verrebbe»).
// Solo nell'ambiente integration (APERTO_A_TUTTI): una persona inventata con tre test, una routine di prodotti veri del
// catalogo, otto settimane di diario e tre recensioni. Non tocca il database: si guarda e basta.
import type { Io } from './conto';
import { PRODOTTI } from './catalogo';
import { BIOTIPI } from './dati';

const lunediDi = (d: Date) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
const giorno = (d: Date) => d.toISOString().slice(0, 10);

function unoPer(passaggio: string, tier: string[] = ['top', 'premium', 'base']) {
  const c = PRODOTTI.filter((p) => p.scheda?.passaggio === passaggio && p.image && p.price > 8 && p.price < 45 && !p.linkPending);
  for (const t of tier) { const x = c.find((p) => p.tier === t); if (x) return x; }
  return c[0];
}

export function ioEsempio(): Io {
  const bio = BIOTIPI.find((b) => b.id === 'pelle-mista') || BIOTIPI.find((b) => b.area === 'pelle')!;
  const prima = BIOTIPI.find((b) => b.id === 'normale-disidratata') || bio;
  const cute = BIOTIPI.find((b) => b.id === 'equilibrato');
  const det = unoPer('detergente'), sie = unoPer('siero'), cre = unoPer('crema'), spf = unoPer('spf'), esf = unoPer('esfoliante');
  const routine = [
    det && { momento: 'mattina' as const, ordine: 1, prodotto: det.id, passo: 'detergente', ogni: null },
    sie && { momento: 'mattina' as const, ordine: 2, prodotto: sie.id, passo: 'siero', ogni: null },
    cre && { momento: 'mattina' as const, ordine: 3, prodotto: cre.id, passo: 'crema', ogni: null },
    spf && { momento: 'mattina' as const, ordine: 4, prodotto: spf.id, passo: 'spf', ogni: null },
    det && { momento: 'sera' as const, ordine: 5, prodotto: det.id, passo: 'detergente', ogni: null },
    cre && { momento: 'sera' as const, ordine: 6, prodotto: cre.id, passo: 'crema', ogni: null },
    esf && { momento: 'settimana' as const, ordine: 7, prodotto: esf.id, passo: 'esfoliante', ogni: '2 sere a settimana' },
  ].filter(Boolean) as Io['routine'];
  const lun = lunediDi(new Date());
  const settimane = Array.from({ length: 8 }, (_, i) => { const d = new Date(lun); d.setUTCDate(d.getUTCDate() - 7 * (7 - i)); return giorno(d); });
  const pallini = [2, 3, 3, 3, 4, 4, 4, 5];
  const PAROLE = [['secca', 'tesa'], ['lucida', 'spenta'], ['lucida'], ['morbida'], ['idratata', 'morbida'], ['uniforme'], ['luminosa', 'idratata'], ['luminosa', 'compatta', 'morbida']];
  const rec = [cre, det, sie].filter(Boolean);
  const TESTI = [
    'La uso mattina e sera da sei settimane. Si assorbe in fretta, sulla zona T non lucida e sulle guance non tira più. Il barattolo dura circa due mesi.',
    'Delicato, fa poca schiuma e non lascia la pelle che tira. Lo uso anche la sera per togliere la crema solare: con un secondo passaggio va via tutto.',
    'Lo uso da tre settimane la mattina. La pelle sembra più uniforme, ma è presto per dire se i segni si schiariscono: ne riparlo tra un mese.',
  ];
  const STATI = ['pubblicata', 'pubblicata', 'in_attesa'] as const;
  return {
    persona: { email: 'giulia@esempio.it', nome: 'Giulia', cognome: 'Esempio', nome_pubblico: 'Giulia R.', ruolo: 'tester', completo: true, dal: '2026-09-02 09:14:00',
      foto: null, password: true, google: false, telefono: true, fresca: false },
    consensi: { promemoria: true },
    risultati: [
      { id: 3, percorso: 'viso', risposte: {}, biotipo: bio.id, titolo: bio.titolo, fatto_il: `${settimane[7]} 08:40:00` },
      ...(cute ? [{ id: 2, percorso: 'cute' as const, risposte: {}, biotipo: cute.id, titolo: cute.titolo, fatto_il: `${settimane[3]} 21:05:00` }] : []),
      { id: 1, percorso: 'viso', risposte: {}, biotipo: prima.id, titolo: prima.titolo, fatto_il: '2026-09-02 09:20:00' },
    ],
    routine,
    diario: settimane.map((s, i) => ({ settimana: s, pallini: pallini[i], parole: PAROLE[i] })).reverse(),
    recensioni: rec.map((p, i) => ({ id: i + 1, prodotto: p!.id, pallini: [5, 4, 4][i], testo: TESTI[i], pelle: bio.titolo.toLowerCase(), eta: '30-39 anni', stato: STATI[i], motivo: null, creata_il: `${settimane[6 - i]} 19:30:00`, modificata_il: null })),
    settimana: giorno(lun),
  };
}
