// Devolve um evento do site em formato de calendário (.ics).
// Aberto num iPhone/iPad/Mac, o Safari mostra logo o ecrã "Adicionar ao calendário"
// com o evento e os dias já preenchidos. Noutros sistemas, descarrega o ficheiro.
//   GET /api/calendario?id=12
'use strict';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xcrhirnolutbzrlpzdwz.supabase.co';
const SUPABASE_CHAVE = process.env.SUPABASE_CHAVE || 'sb_publishable_zSH-jRdv1i0rHcwBbamsrA_ciNndW6A';
const SITE = 'https://www.brigadanoturna.pt';

function texto(t) {
  return String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}
function data(d) {
  return new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}
// linhas com mais de 75 bytes são dobradas, como manda o formato iCalendar
function dobrar(linha) {
  const partes = [];
  let atual = '';
  for (const c of linha) {
    if (Buffer.byteLength(atual + c) > (partes.length ? 74 : 75)) { partes.push(atual); atual = ''; }
    atual += c;
  }
  partes.push(atual);
  return partes.join('\r\n ');
}

function montarIcs(e) {
  const fim = e.data_fim || new Date(new Date(e.data_inicio).getTime() + 3 * 3600e3).toISOString();
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Brigada Noturna//Site//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:evento-' + e.id + '@brigadanoturna.pt',
    'DTSTAMP:' + data(new Date()),
    'DTSTART:' + data(e.data_inicio),
    'DTEND:' + data(fim),
    'SUMMARY:' + texto('Brigada Noturna: ' + e.titulo),
    e.local ? 'LOCATION:' + texto(e.local) : null,
    'DESCRIPTION:' + texto((e.descricao ? e.descricao + '\n\n' : '') + 'Mais informação: ' + SITE + '/#eventos'),
    'URL:' + SITE + '/#eventos',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + texto(e.titulo), 'TRIGGER:-P1D', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean);
  return linhas.map(dobrar).join('\r\n') + '\r\n';
}

module.exports = async function handler(req, res) {
  const id = Number((req.query && req.query.id) || 0);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).send('Evento inválido.');
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/eventos?select=id,titulo,data_inicio,data_fim,local,descricao&visivel=eq.true&id=eq.' + id, {
      headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + SUPABASE_CHAVE },
    });
    if (!r.ok) throw new Error('Supabase ' + r.status);
    const e = (await r.json())[0];
    if (!e) return res.status(404).send('Evento não encontrado.');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="brigada-noturna-evento-' + e.id + '.ics"');
    res.setHeader('Cache-Control', 'public, s-maxage=300, max-age=0');
    return res.status(200).send(montarIcs(e));
  } catch (err) {
    console.error('calendario:', err && err.message);
    return res.status(502).send('Não foi possível obter o evento agora.');
  }
};

module.exports.montarIcs = montarIcs;
