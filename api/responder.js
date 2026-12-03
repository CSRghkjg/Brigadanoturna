// Envia por email a resposta do presidente a uma dúvida do site.
// Corre no Vercel (função serverless). O email sai da conta Gmail do grupo,
// por isso a cópia fica nos "Enviados" do Gmail.
//
// Variáveis de ambiente no Vercel (Settings → Environment Variables):
//   GMAIL_USER          = bn.gmotard@gmail.com
//   GMAIL_APP_PASSWORD  = palavra-passe de aplicação de 16 letras criada na conta Google
// (nunca pôr estes valores no código nem no GitHub)
'use strict';

const nodemailer = require('nodemailer');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xcrhirnolutbzrlpzdwz.supabase.co';
const SUPABASE_CHAVE = process.env.SUPABASE_CHAVE || 'sb_publishable_zSH-jRdv1i0rHcwBbamsrA_ciNndW6A';
const SITE = 'https://www.brigadanoturna.pt';

function configurado() {
  return !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Pedido ao Supabase COM a sessão do presidente: as regras RLS decidem o que pode ler.
async function supa(caminho, token, opcoes = {}) {
  const r = await fetch(SUPABASE_URL + caminho, {
    ...opcoes,
    headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(opcoes.headers || {}) },
  });
  if (!r.ok) {
    const e = new Error('Supabase ' + r.status);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

function montarEmail(d) {
  const primeiro = String(d.nome).trim().split(/\s+/)[0] || '';
  const texto =
    `Olá ${primeiro},\n\n${d.resposta}\n\nUm abraço,\nBrigada Noturna\n${SITE}\n\n` +
    `— A tua mensagem —\n> ${String(d.mensagem).replace(/\n/g, '\n> ')}\n`;
  const html = `<!doctype html><html lang="pt-PT"><body style="margin:0;padding:24px;background:#f4f2ee;font-family:Arial,Helvetica,sans-serif;color:#1b1b1d">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e4e0d8">
    <div style="background:#0c0c0d;padding:18px 24px"><span style="color:#ffffff;font-weight:bold;font-size:18px;letter-spacing:1px;text-transform:uppercase">Brigada Noturna</span></div>
    <div style="padding:24px;font-size:15px;line-height:1.6">
      <p style="margin:0 0 14px">Olá ${esc(primeiro)},</p>
      <div style="white-space:pre-wrap">${esc(d.resposta)}</div>
      <p style="margin:20px 0 0">Um abraço,<br><strong>Brigada Noturna</strong></p>
    </div>
    <div style="padding:16px 24px;border-top:1px solid #eee;font-size:13px;color:#6b665e">
      <p style="margin:0 0 6px">A tua mensagem:</p>
      <div style="white-space:pre-wrap;border-left:3px solid #d01a42;padding-left:12px">${esc(d.mensagem)}</div>
    </div>
    <div style="padding:14px 24px;background:#faf9f6;font-size:12px;color:#8a857d">
      Recebeste este email porque escreveste no site <a href="${SITE}" style="color:#d01a42">brigadanoturna.pt</a>.
      Podes responder diretamente a este email. <a href="${SITE}/privacidade/" style="color:#8a857d">Privacidade</a>
    </div>
  </div></body></html>`;
  return { texto, html };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // A app pergunta se o envio automático está ligado
  if (req.method === 'GET') return res.status(200).json({ configurado: configurado() });
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });
  if (!configurado()) return res.status(503).json({ erro: 'O envio de emails ainda não está configurado.' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const id = Number((req.body && req.body.id) || 0);
  if (!token) return res.status(401).json({ erro: 'Sessão em falta. Volta a entrar na app.' });
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ erro: 'Pedido inválido.' });

  try {
    // só o presidente pode enviar
    const ePresidente = await supa('/rest/v1/rpc/e_admin', token, { method: 'POST', body: '{}' });
    if (ePresidente !== true) return res.status(403).json({ erro: 'Sem permissão.' });

    const linhas = await supa('/rest/v1/duvidas?select=nome,email,mensagem,resposta&id=eq.' + id, token);
    const d = linhas[0];
    if (!d) return res.status(404).json({ erro: 'Dúvida não encontrada.' });
    if (!d.resposta) return res.status(400).json({ erro: 'Escreve a resposta antes de enviar.' });

    const { texto, html } = montarEmail(d);
    const correio = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
    await correio.sendMail({
      from: { name: 'Brigada Noturna', address: process.env.GMAIL_USER },
      to: { name: d.nome, address: d.email },
      replyTo: process.env.GMAIL_USER,
      subject: 'Re: a tua mensagem à Brigada Noturna',
      text: texto,
      html,
    });
    return res.status(200).json({ enviado: true });
  } catch (e) {
    if (e.status === 401) return res.status(401).json({ erro: 'A sessão expirou. Volta a entrar na app.' });
    if (e.code === 'EAUTH') return res.status(502).json({ erro: 'O Gmail recusou a palavra-passe de aplicação. Confirma-a no Vercel.' });
    console.error('responder:', e && e.message);
    return res.status(502).json({ erro: 'Não foi possível enviar o email agora.' });
  }
};

module.exports.montarEmail = montarEmail;
