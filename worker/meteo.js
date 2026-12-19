// IL METEO DELL'ABBONAMENTO (19/12/2026, il PO: «importante, e valutare anche con il meteo: giornate come oggi che fa
// freddo, sarebbe congeniale XXX per la tua pelle»). Un modulo solo: chi lo usa chiede «com'è il tempo oggi qui» e riceve
// sempre la stessa forma ({ temperatura, percepita, umidita, vento, uv, cielo, fonte, prova }), qualunque sia la fonte.
//
// ⚠️ LA FONTE SI CAMBIA CON UNA RIGA: FONTE qui sotto.
//   'prova'       le quattro giornate fisse di src/data/meteo-prova.json (freddo, caldo, vento, umido), per gli UAT in
//                 integration. L'interfaccia scrive che è una prova.
//   'met-norway'  api.met.no (Locationforecast 2.0): gratis anche per un servizio commerciale, con l'attribuzione CC BY 4.0
//                 («Dati meteo: MET Norway»). ⚠️ NON SI ACCENDE finché il PO non ha accettato i termini
//                 (https://api.met.no/doc/TermsOfService): l'adattatore qui sotto non parte se manca METEO_TERMINI=accettati.
// ⚠️ MAI l'API gratuita di Open-Meteo: vale solo per uso non commerciale, e Skinmatch è commerciale.
// ⚠️ LA POSIZIONE NON SI SALVA: la città che la persona sceglie (la tiene il suo telefono) o quella approssimata di
// Cloudflare (request.cf), letta per la richiesta e poi persa.
import prova from '../src/data/meteo-prova.json';

export const FONTE = 'prova';

const GIORNATE = Object.keys(prova.giornate);

// la giornata di prova: quella chiesta, se no una al giorno, a giro
function diProva(scenario, quando = Date.now()) {
  const id = GIORNATE.includes(scenario) ? scenario : GIORNATE[Math.floor(quando / 864e5) % GIORNATE.length];
  const g = prova.giornate[id];
  return { scenario: id, temperatura: g.temperatura, percepita: g.percepita, umidita: g.umidita, vento: g.vento, uv: g.uv, cielo: g.cielo,
    fonte: 'prova', prova: true, attribuzione: null };
}

// MET Norway: le coordinate arrotondate a due decimali (chiesto dai loro termini, e basta per una città). Non usata finché
// FONTE non è 'met-norway' e i termini non sono accettati.
async function diMetNorway(env, lat, lon) {
  if (env.METEO_TERMINI !== 'accettati') throw new Error('MET Norway: termini non ancora accettati dal PO');
  const u = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${Number(lat).toFixed(2)}&lon=${Number(lon).toFixed(2)}`;
  const r = await fetch(u, { headers: { 'user-agent': 'Skinmatch/1.0 https://skinmatch.it' }, cf: { cacheTtl: 1800 } });
  if (!r.ok) throw new Error(`MET Norway ${r.status}`);
  const d = (await r.json()).properties.timeseries[0].data;
  const x = d.instant.details;
  return { scenario: null, temperatura: x.air_temperature, percepita: null, umidita: x.relative_humidity, vento: Math.round((x.wind_speed || 0) * 3.6),
    uv: x.ultraviolet_index_clear_sky ?? null, cielo: d.next_1_hours?.summary?.symbol_code || null, fonte: 'met-norway', prova: false,
    attribuzione: 'Dati meteo: MET Norway (CC BY 4.0)' };
}

/** Il tempo di oggi. `luogo`: { citta, lat, lon } (dalla scelta della persona o da request.cf); `scenario` solo in prova. */
export async function meteoDi(env, luogo = {}, scenario = null) {
  if (FONTE === 'met-norway' && luogo.lat != null && luogo.lon != null) return diMetNorway(env, luogo.lat, luogo.lon);
  return diProva(scenario);
}

/** La città approssimata di Cloudflare, solo per questa richiesta (mai salvata). */
export function luogoDaRichiesta(req, citta) {
  const cf = req.cf || {};
  if (citta) return { citta: String(citta).slice(0, 60), lat: null, lon: null };
  return { citta: cf.city || null, lat: cf.latitude ?? null, lon: cf.longitude ?? null };
}

export const SCENARI = GIORNATE.map((id) => ({ id, nome: prova.giornate[id].nome }));
