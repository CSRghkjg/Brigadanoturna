// Fotos na Cloudinary: só o presidente pode enviar e apagar.
//   GET  /api/fotos                                  -> { configurado, protegido }
//   POST /api/fotos { acao: 'assinar', pasta }       -> autorização de envio (vale 1 hora)
//   POST /api/fotos { acao: 'apagar', urls: [...] }  -> apaga as fotos também na Cloudinary (até 100)
//
// Variáveis de ambiente no Vercel (Settings → Environment Variables):
//   CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET  (Cloudinary → Settings → API Keys)
// (nunca pôr estes valores no código nem no GitHub)
'use strict';

const crypto = require('crypto');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xcrhirnolutbzrlpzdwz.supabase.co';
const SUPABASE_CHAVE = process.env.SUPABASE_CHAVE || 'sb_publishable_zSH-jRdv1i0rHcwBbamsrA_ciNndW6A';
const NUVEM = 'bt23gvr4';
const PRESET_ABERTO = 'brigada_noturna'; // era por aqui que qualquer pessoa podia enviar
const PASTAS = ['galeria', 'loja'];
const RE_FOTO = new RegExp('^https://res\\.cloudinary\\.com/' + NUVEM + '/image/upload/(?:v\\d+/)?(brigada-noturna/[\\w-]+/[\\w-]+)\\.\\w+$');

const chave = () => (process.env.CLOUDINARY_API_KEY || '').trim();
const segredo = () => (process.env.CLOUDINARY_API_SECRET || '').trim();
const configurado = () => !!(chave() && segredo());

// Assinatura da Cloudinary: parâmetros por ordem alfabética + segredo, em SHA-256
function assinar(parametros, segredoApi) {
  const texto = Object.keys(parametros).sort().map((k) => k + '=' + parametros[k]).join('&');
  return crypto.createHash('sha256').update(texto + segredoApi).digest('hex');
}

function admin(caminho, metodo, corpo) {
  return fetch('https://api.cloudinary.com/v1_1/' + NUVEM + caminho, {
    method: metodo,
    headers: { Authorization: 'Basic ' + Buffer.from(chave() + ':' + segredo()).toString('base64') },
    body: corpo,
  });
}

// Fecha o envio sem assinatura. Repetir não faz mal; basta uma vez por arranque da função.
let fechado = false;
async function fecharEnvioAberto() {
  if (fechado) return true;
  try {
    const r = await admin('/upload_presets/' + PRESET_ABERTO, 'PUT', new URLSearchParams({ unsigned: 'false' }));
    if (!r.ok && r.status !== 404) console.error('fotos: fechar envio aberto', r.status, 'chave …' + String(process.env.CLOUDINARY_API_KEY).trim().slice(-4), (await r.text()).slice(0, 300));
    fechado = r.ok || r.status === 404; // 404: já não existe
  } catch (e) { console.error('fotos: fechar envio aberto', e && e.message); }
  return fechado;
}

async function ePresidente(token) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/e_admin', {
    method: 'POST', body: '{}',
    headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  });
  return r.ok && (await r.json()) === true;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ configurado: configurado(), protegido: configurado() && await fecharEnvioAberto() });
  }
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });
  if (!configurado()) return res.status(503).json({ erro: 'A Cloudinary ainda não está configurada.' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ erro: 'Sessão em falta. Volta a entrar na app.' });
  const corpo = req.body || {};

  try {
    if (!(await ePresidente(token))) return res.status(403).json({ erro: 'Sem permissão.' });

    if (corpo.acao === 'assinar') {
      if (!PASTAS.includes(corpo.pasta)) return res.status(400).json({ erro: 'Pedido inválido.' });
      // Sem permissões na Cloudinary a chave não serve para enviar: a app continua com o envio antigo (503)
      // e passa sozinha para o novo assim que a chave tiver permissões.
      if (!(await fecharEnvioAberto())) return res.status(503).json({ erro: 'A chave da Cloudinary ainda não tem permissões.' });
      const campos = { allowed_formats: 'jpg,png,webp', folder: 'brigada-noturna/' + corpo.pasta, timestamp: Math.floor(Date.now() / 1000) };
      return res.status(200).json({ campos: { ...campos, api_key: chave(), signature: assinar(campos, segredo()) } });
    }

    if (corpo.acao === 'apagar') {
      const urls = Array.isArray(corpo.urls) ? corpo.urls.slice(0, 100) : [];
      const ids = urls.map((u) => (RE_FOTO.exec(String(u)) || [])[1]).filter(Boolean); // só fotos do grupo
      if (!ids.length) return res.status(200).json({ apagadas: 0 });
      const q = new URLSearchParams({ invalidate: 'true' });
      ids.forEach((i) => q.append('public_ids[]', i));
      const r = await admin('/resources/image/upload', 'DELETE', q);
      if (!r.ok) throw new Error('Cloudinary ' + r.status + ' ' + (await r.text()).slice(0, 300));
      return res.status(200).json({ apagadas: ids.length });
    }
    return res.status(400).json({ erro: 'Pedido inválido.' });
  } catch (e) {
    console.error('fotos:', e && e.message);
    return res.status(502).json({ erro: 'Não foi possível falar com a Cloudinary agora.' });
  }
};

module.exports.assinar = assinar;
