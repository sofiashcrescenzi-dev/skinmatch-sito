// LA POSTA DI IL MIO SKINMATCH DA ZOHO (5/12/2026, Federico: «il resto invece sempre con l'invio della mail, e poi creazione
// password»; mittente info@skinmatch.it, come le altre email di Skinmatch). Il piano a pagamento di Cloudflare per l'invio
// delle email resta fermo (27/11), quindi il Worker parla SMTP con Zoho da solo, su una connessione TLS (porta 465):
// la stessa casella e la stessa password per le app di scripts/admin/mail_marche.py.
//
// Segreti del Worker (mai nel repository): SMTP_UTENTE (la casella principale di Zoho) e SMTP_PASSWORD (password per le
// app). Variabili: SMTP_HOST (smtppro.zoho.eu) e MITTENTE (info@skinmatch.it, alias della casella).
// skinmatch.it ha già MX, SPF (include:zohomail.eu) e DKIM di Zoho: le email partono firmate dal dominio.
import { connect } from 'cloudflare:sockets';

const enc = new TextEncoder();
const dec = new TextDecoder();

function base64(byte) {
  let s = '';
  for (let i = 0; i < byte.length; i += 0x8000) s += String.fromCharCode(...byte.subarray(i, i + 0x8000));
  return btoa(s);
}
const b64 = (testo) => base64(enc.encode(testo));
const righe76 = (s) => s.replace(/.{1,76}/g, '$&\r\n');
const intestazione = (testo) => (/^[\x20-\x7e]*$/.test(testo) ? testo : `=?UTF-8?B?${b64(testo)}?=`);

export const postaPronta = (env) => !!(env.SMTP_UTENTE && env.SMTP_PASSWORD);

function messaggio(env, { a, oggetto, testo, html, intestazioni = {} }) {
  const mittente = env.MITTENTE || 'info@skinmatch.it';
  const confine = `sm-${crypto.randomUUID()}`;
  return [
    `From: ${intestazione('Skinmatch')} <${mittente}>`,
    `To: <${a}>`,
    `Subject: ${intestazione(oggetto)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@skinmatch.it>`,
    'MIME-Version: 1.0',
    'Auto-Submitted: auto-generated',
    // le intestazioni in più (5/12/2026: List-Unsubscribe dei promemoria), senza a capo dentro
    ...Object.entries(intestazioni).filter(([k, v]) => /^[A-Za-z-]+$/.test(k) && !/[\r\n]/.test(String(v))).map(([k, v]) => `${k}: ${v}`),
    `Content-Type: multipart/alternative; boundary="${confine}"`,
    '',
    `--${confine}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    righe76(b64(testo)),
    `--${confine}`,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    righe76(b64(html)),
    `--${confine}--`,
    '',
  ].join('\r\n');
}

// Manda una email. Lancia un errore se Zoho non la accetta (il chiamante risponde «l'email non è partita»).
export async function inviaPosta(env, mail) {
  if (!postaPronta(env)) throw new Error('posta non configurata');
  if (/[\r\n]/.test(mail.a)) throw new Error('destinatario non valido');
  const mittente = env.MITTENTE || 'info@skinmatch.it';
  const sock = connect({ hostname: env.SMTP_HOST || 'smtppro.zoho.eu', port: 465 }, { secureTransport: 'on' });
  const w = sock.writable.getWriter();
  const r = sock.readable.getReader();
  let buf = '';
  // una risposta SMTP: righe «250-…» che continuano e l'ultima «250 …»
  const leggi = async () => {
    for (;;) {
      const righe = buf.split('\r\n');
      for (let i = 0; i < righe.length - 1; i++) {
        if (/^\d{3}(?: |$)/.test(righe[i])) {
          buf = righe.slice(i + 1).join('\r\n');
          return { codice: Number(righe[i].slice(0, 3)), testo: righe.slice(0, i + 1).join(' | ') };
        }
      }
      const { value, done } = await r.read();
      if (done) throw new Error('SMTP: Zoho ha chiuso la connessione');
      buf += dec.decode(value, { stream: true });
    }
  };
  const scrivi = (s) => w.write(enc.encode(s));
  const passo = async (nome, comando, atteso) => {
    if (comando != null) await scrivi(comando + '\r\n');
    const x = await leggi();
    if (x.codice !== atteso) throw new Error(`SMTP ${nome}: ${x.testo.slice(0, 160)}`);
  };
  const lavoro = (async () => {
    await passo('saluto', null, 220);
    await passo('EHLO', 'EHLO skinmatch.it', 250);
    await passo('AUTH', 'AUTH LOGIN', 334);
    await passo('utente', b64(env.SMTP_UTENTE), 334);
    await passo('password', b64(env.SMTP_PASSWORD), 235);
    await passo('MAIL', `MAIL FROM:<${mittente}>`, 250);
    await passo('RCPT', `RCPT TO:<${mail.a}>`, 250);
    await passo('DATA', 'DATA', 354);
    // il corpo è in base64: nessuna riga comincia con un punto, quindi niente «dot stuffing»
    await scrivi(messaggio(env, mail) + '\r\n.\r\n');
    await passo('invio', null, 250);
    await scrivi('QUIT\r\n').catch(() => {});
  })();
  let timer;
  const tempo = new Promise((_, no) => { timer = setTimeout(() => no(new Error('SMTP: Zoho non risponde')), 20000); });
  try {
    await Promise.race([lavoro, tempo]);
  } finally {
    clearTimeout(timer);
    lavoro.catch(() => {});
    try { await sock.close(); } catch { /* già chiusa */ }
  }
}
