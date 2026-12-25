// BN Presidente: app de gestão do site da Brigada Noturna
'use strict';

const raiz = document.getElementById('app');
const avisos = document.getElementById('avisos');
const S = { csrf: null, email: false, aba: 'duvidas', filtro: 'nova', novas: 0 };
window.S = S;

// ---------- Utilitários ----------
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const instante = (s) => new Date(String(s).replace(' ', 'T'));
const paraData = (s) => { const p = partesLisboa(instante(s)); return new Date(p.ano, p.mes, p.dia, p.h, p.m, p.s); };
const dataCurta = (s) => paraData(s).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' });
const dataHora = (s) => paraData(s).toLocaleString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// fotos do site ficam em assets/ (um nível acima da app); as novas vêm do Supabase Storage (URL completo)
const urlFoto = (c, w = 700) => (!c ? '' : /res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(c)
  ? c.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${w}/`)
  : /^(https?:|blob:|data:)/.test(c) ? c : '../' + c);

function haQuanto(s) {
  const seg = (Date.now() - instante(s).getTime()) / 1000;
  if (seg < 60) return 'agora';
  if (seg < 3600) return `há ${Math.floor(seg / 60)} min`;
  if (seg < 86400) return `há ${Math.floor(seg / 3600)} h`;
  if (seg < 86400 * 7) return `há ${Math.floor(seg / 86400)} dias`;
  return dataCurta(s);
}

const ICONES = {
  duvidas: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  eventos: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  galeria: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  loja: '<path d="M4 7h16l-1.5 12a2 2 0 0 1-2 1.8h-9a2 2 0 0 1-2-1.8L4 7z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  definicoes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  site: '<path d="M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  visto: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
  cima: '<path d="m18 15-6-6-6 6"/>',
  baixo: '<path d="m6 9 6 6 6-6"/>',
  foto: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="3.5"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const icone = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;

function avisar(texto, erro = false) {
  const el = document.createElement('div');
  el.className = 'aviso' + (erro ? ' aviso--erro' : '');
  el.textContent = texto;
  avisos.appendChild(el);
  setTimeout(() => el.remove(), erro ? 5000 : 3000);
}

// api(acao, dados) está em supabase-api.js (fala com o Supabase)

// Reduz fotos no telemóvel antes de enviar (mais rápido e evita limites do servidor)
async function reduzirFoto(ficheiro, maximo = 1800) {
  if (!ficheiro || !/^image\/(jpeg|png|webp)$/.test(ficheiro.type)) return ficheiro;
  try {
    const bmp = await createImageBitmap(ficheiro, { imageOrientation: 'from-image' });
    const f = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
    if (f === 1 && ficheiro.size < 2.5e6) return ficheiro;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * f);
    c.height = Math.round(bmp.height * f);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
    return blob ? new File([blob], ficheiro.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : ficheiro;
  } catch {
    return ficheiro;
  }
}

// Hora a que a foto foi tirada (vem no EXIF das fotos JPEG). Sem EXIF, usa a data do ficheiro.
async function horaDaFoto(ficheiro) {
  try {
    if (ficheiro.type === 'image/jpeg') {
      const v = new DataView(await ficheiro.slice(0, 128 * 1024).arrayBuffer());
      if (v.getUint16(0) === 0xffd8) {
        let o = 2;
        while (o + 4 < v.byteLength) {
          const marca = v.getUint16(o), tam = v.getUint16(o + 2);
          if (marca === 0xffe1 && v.getUint32(o + 4) === 0x45786966) { // "Exif"
            const t = o + 10, le = v.getUint16(t) === 0x4949;
            const u16 = (x) => v.getUint16(t + x, le), u32 = (x) => v.getUint32(t + x, le);
            const procurar = (ifd, etiqueta) => {
              const n = u16(ifd);
              for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === etiqueta) return e; }
              return -1;
            };
            const ptr = procurar(u32(4), 0x8769); // sub-IFD Exif
            const e = ptr >= 0 ? procurar(u32(ptr + 8), 0x9003) : -1; // DateTimeOriginal
            if (e >= 0) {
              let txt = '';
              for (let i = 0; i < 19; i++) txt += String.fromCharCode(v.getUint8(t + u32(e + 8) + i));
              const m = txt.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
              if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
            }
            break;
          }
          if ((marca & 0xff00) !== 0xff00) break;
          o += 2 + tam;
        }
      }
    }
  } catch { /* sem EXIF */ }
  return ficheiro.lastModified || 0;
}

// Detetor de nudez: corre no próprio telemóvel, em segundo plano (detetor-worker.js),
// para não encravar o ecrã. Nenhuma foto sai do aparelho para isto. Só arranca quando se escolhem fotos.
let detetorNudez = null;
const pedidosNudez = new Map();
function carregarDetetor() {
  if (!detetorNudez && 'Worker' in window) {
    try {
      detetorNudez = new Worker('detetor-worker.js?v=1');
      detetorNudez.onmessage = (e) => { const ok = pedidosNudez.get(e.data.id); pedidosNudez.delete(e.data.id); if (ok) ok(e.data.nudez); };
      detetorNudez.onerror = () => { pedidosNudez.forEach((ok) => ok(false)); pedidosNudez.clear(); };
    } catch { detetorNudez = null; }
  }
  return detetorNudez;
}
let idNudez = 0;
function temNudez(canvas) {
  const w = carregarDetetor();
  if (!w || !canvas) return Promise.resolve(false);
  // quadrado de 224 px ao centro, que é o que o detetor vê
  const lado = Math.min(canvas.width, canvas.height);
  const c = document.createElement('canvas');
  c.width = c.height = 224;
  const ctx = c.getContext('2d');
  ctx.drawImage(canvas, (canvas.width - lado) / 2, (canvas.height - lado) / 2, lado, lado, 0, 0, 224, 224);
  const imagem = ctx.getImageData(0, 0, 224, 224);
  const id = ++idNudez;
  return new Promise((ok) => {
    pedidosNudez.set(id, ok);
    w.postMessage({ id, imagem }, [imagem.data.buffer]);
  });
}

// Versão censurada: a foto fica tão desfocada que não se distingue nada
async function desfocarFoto(ficheiro) {
  const bmp = await createImageBitmap(ficheiro, { imageOrientation: 'from-image' });
  const f = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * f), h = Math.round(bmp.height * f);
  const pequeno = document.createElement('canvas');
  pequeno.width = Math.max(1, Math.round(w / 60)); pequeno.height = Math.max(1, Math.round(h / 60));
  pequeno.getContext('2d').drawImage(bmp, 0, 0, pequeno.width, pequeno.height);
  if (bmp.close) bmp.close();
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pequeno, 0, 0, w, h);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.8));
  return new File([blob], ficheiro.name.replace(/\.\w+$/, '') + '-censurada.jpg', { type: 'image/jpeg' });
}

async function ocupado(botao, tarefa) {
  const texto = botao.innerHTML;
  botao.disabled = true;
  botao.textContent = 'A guardar…';
  try { return await tarefa(); } finally { botao.disabled = false; botao.innerHTML = texto; }
}

// ---------- Folha (formulários) ----------
function abrirFolha({ titulo, corpo, rodape = '', aoAbrir }) {
  const d = document.createElement('dialog');
  d.className = 'folha';
  d.setAttribute('aria-label', titulo);
  d.innerHTML = `
    <div class="folha__cabeca"><h2>${esc(titulo)}</h2>
      <button type="button" class="botao-icone" data-fechar aria-label="Fechar">${icone('fechar')}</button></div>
    <div class="folha__corpo">${corpo}</div>
    ${rodape ? `<div class="folha__rodape">${rodape}</div>` : ''}`;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
  $('[data-fechar]', d).addEventListener('click', () => d.close());
  if (typeof d.showModal === 'function') {
    d.showModal();
  } else {
    // navegadores sem <dialog> (iOS < 15.4): mostra como painel fixo
    d.setAttribute('open', '');
    d.classList.add('folha--sem-dialog');
    d.close = () => d.remove();
  }
  if (aoAbrir) aoAbrir(d);
  return d;
}

function confirmar(texto) {
  return window.confirm(texto);
}

// Campo para escolher foto com pré-visualização
function campoFoto(nome, rotulo, atual, ajuda = '') {
  return `<div class="campo" data-campo-foto="${nome}">
    <span class="rotulo">${esc(rotulo)}</span>
    <div class="escolher-foto">
      ${atual ? `<img class="escolher-foto__pre" src="${esc(urlFoto(atual))}" alt="">` : `<div class="escolher-foto__pre">${icone('foto')}</div>`}
      <div class="escolher-foto__acoes">
        <label class="botao botao--sec">${atual ? 'Trocar foto' : 'Escolher foto'}
          <input type="file" name="${nome}" accept="image/jpeg,image/png,image/webp"></label>
        ${atual ? `<button type="button" class="botao botao--perigo" data-remover>Remover</button>` : ''}
        <input type="hidden" name="remover_${nome}" value="0">
      </div>
    </div>
    ${ajuda ? `<small>${esc(ajuda)}</small>` : ''}
  </div>`;
}
function ligarCamposFoto(raizEl) {
  $$('[data-campo-foto]', raizEl).forEach((c) => {
    const input = $('input[type=file]', c);
    const remover = $('input[type=hidden]', c);
    input.addEventListener('change', () => {
      const f = input.files[0];
      if (!f) return;
      const img = document.createElement('img');
      img.className = 'escolher-foto__pre';
      img.alt = '';
      img.src = URL.createObjectURL(f);
      $('.escolher-foto__pre', c).replaceWith(img);
      remover.value = '0';
    });
    const b = $('[data-remover]', c);
    if (b) b.addEventListener('click', () => {
      remover.value = '1';
      input.value = '';
      $('.escolher-foto__pre', c).outerHTML = `<div class="escolher-foto__pre">${icone('foto')}</div>`;
      b.remove();
    });
  });
}
async function dadosComFotos(form) {
  const fd = new FormData(form);
  for (const [k, v] of [...fd.entries()]) {
    if (v instanceof File) {
      if (!v.size) fd.delete(k);
      else fd.set(k, await reduzirFoto(v));
    }
  }
  return fd;
}

// ---------- Instalar a app ----------
// Android e PC (Chrome/Edge): o navegador deixa mostrar um botão "Instalar".
// iPhone/iPad: a Apple não deixa; instala-se pelo menu Partilhar do Safari, por isso mostra-se um guia.
let pedidoInstalar = null;
const ehIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const iosVersao = (() => { const m = navigator.userAgent.match(/OS (\d+)_(\d+)/); return m ? parseFloat(m[1] + '.' + m[2]) : 0; })();
const noSafari = ehIOS && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(navigator.userAgent);
const instalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const ICONE_PARTILHAR = '<svg class="i i--pequeno" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

function blocoInstalar() {
  if (instalada()) return '';
  if (pedidoInstalar) {
    return `<div class="instalar"><strong>Instala a app</strong>
      <span>Fica no ecrã principal e abre como uma app normal.</span>
      <button type="button" class="botao" data-instalar>Instalar app</button></div>`;
  }
  if (ehIOS) {
    const outroNavegador = !noSafari && iosVersao && iosVersao < 16.4;
    return `<div class="instalar"><strong>Instalar no ${/iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && !/iPhone/.test(navigator.userAgent) ? 'iPad' : 'iPhone'}</strong>
      ${outroNavegador ? '<span>Abre esta página no <b>Safari</b> (neste iOS só o Safari instala apps).</span>' : ''}
      <ol>
        <li>Toca em <b>Partilhar</b> ${ICONE_PARTILHAR} ${noSafari ? 'na barra de baixo do Safari' : 'no menu do navegador'}.</li>
        <li>Escolhe <b>Adicionar ao ecrã principal</b>.</li>
        <li>Carrega em <b>Adicionar</b>. A app "BN Presidente" aparece junto às outras.</li>
      </ol></div>`;
  }
  return '';
}
function atualizarInstalar() {
  $$('[data-bloco-instalar]').forEach((el) => { el.innerHTML = blocoInstalar(); });
}
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); pedidoInstalar = ev; atualizarInstalar(); });
window.addEventListener('appinstalled', () => { pedidoInstalar = null; atualizarInstalar(); avisar('App instalada. Já a podes abrir no ecrã principal.'); });
document.addEventListener('click', async (ev) => {
  if (!ev.target.closest('[data-instalar]') || !pedidoInstalar) return;
  pedidoInstalar.prompt();
  try { await pedidoInstalar.userChoice; } catch { /* ignora */ }
  pedidoInstalar = null;
  atualizarInstalar();
});

// ---------- Entrada ----------
function mostrarEntrada(expirou = false, configurado = true, aviso = '') {
  raiz.className = '';
  raiz.removeAttribute('aria-busy');
  raiz.innerHTML = `
    <main class="entrada"><div class="entrada__cartao">
      <img src="icons/icon-512.png" alt="Brigada Noturna">
      <h1>${configurado ? 'Área do<br>presidente' : 'Bem-vindo,<br>presidente'}</h1>
      <p>${aviso ? esc(aviso) : configurado ? (expirou ? 'A sessão terminou. Entra outra vez.' : 'Gere as dúvidas, os eventos, a galeria e a loja do site.')
        : 'É a primeira vez que a app é aberta. Escolhe a palavra-passe da área do presidente (mínimo 8 caracteres). Vai ser a única forma de entrar.'}</p>
      <form novalidate>
        <input type="text" name="username" value="Brigada Noturna" autocomplete="username" hidden readonly>
        <div class="campo">
          <label for="pw">${configurado ? 'Palavra-passe' : 'Nova palavra-passe'}</label>
          <input id="pw" name="password" type="password" autocomplete="${configurado ? 'current-password' : 'new-password'}" required minlength="8">
        </div>
        ${configurado ? '' : `<div class="campo"><label for="pw2">Repetir palavra-passe</label>
          <input id="pw2" name="password2" type="password" autocomplete="new-password" required minlength="8"></div>`}
        <p class="erro-form" role="alert"></p>
        <button class="botao botao--largo" type="submit">${configurado ? 'Entrar' : 'Guardar e entrar'}</button>
      </form>
      <div data-bloco-instalar>${blocoInstalar()}</div>
    </div></main>`;
  const form = $('form', raiz);
  $('#pw', form).focus();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erro = $('.erro-form', form);
    const pw = form.password.value;
    if (!configurado && pw !== form.password2.value) { erro.textContent = 'As palavras-passe não são iguais.'; return; }
    if (pw.length < (configurado ? 1 : 8)) { erro.textContent = configurado ? 'Escreve a palavra-passe.' : 'Usa pelo menos 8 caracteres.'; return; }
    erro.textContent = '';
    try {
      const r = await ocupado($('button[type=submit]', form), () => api(configurado ? 'entrar' : 'configurar', { password: pw }));
      S.csrf = r.csrf;
      iniciar();
    } catch (e) {
      erro.textContent = e.message;
      form.password.select();
    }
  });
}

// Chamado quando a pessoa abre o link de "nova palavra-passe" do email
window.BNmostrarNovaPassword = () => {
  raiz.className = '';
  raiz.innerHTML = `
    <main class="entrada"><div class="entrada__cartao">
      <img src="icons/icon-512.png" alt="Brigada Noturna">
      <h1>Nova<br>palavra-passe</h1>
      <p>Escolhe a nova palavra-passe (mínimo 8 caracteres).</p>
      <form novalidate>
        <div class="campo"><label for="np">Nova palavra-passe</label><input id="np" name="nova" type="password" autocomplete="new-password" minlength="8" required></div>
        <div class="campo"><label for="np2">Repetir</label><input id="np2" name="nova2" type="password" autocomplete="new-password" minlength="8" required></div>
        <p class="erro-form" role="alert"></p>
        <button class="botao botao--largo" type="submit">Guardar e entrar</button>
      </form>
    </div></main>`;
  const form = $('form', raiz);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erro = $('.erro-form', form);
    if (form.nova.value.length < 8) { erro.textContent = 'Usa pelo menos 8 caracteres.'; return; }
    if (form.nova.value !== form.nova2.value) { erro.textContent = 'As palavras-passe não são iguais.'; return; }
    try {
      await ocupado($('button', form), () => api('nova_password', { nova: form.nova.value }));
      history.replaceState(null, '', location.pathname);
      avisar('Palavra-passe alterada.');
      iniciar();
    } catch (e) { erro.textContent = e.message; }
  });
};
window.BNsessaoTerminada = () => { S.csrf = null; mostrarEntrada(true); };

// ---------- Estrutura principal ----------
const ABAS = [
  ['duvidas', 'Dúvidas'],
  ['eventos', 'Eventos'],
  ['galeria', 'Galeria'],
  ['loja', 'Loja'],
  ['definicoes', 'Definições'],
];

function desenharEstrutura() {
  raiz.className = 'app';
  raiz.removeAttribute('aria-busy');
  raiz.innerHTML = `
    <nav class="lateral" aria-label="Secções">
      <div class="lateral__marca"><img src="icons/icon-192.png" alt=""><div><strong>Brigada Noturna</strong><span>Área do presidente</span></div></div>
      ${ABAS.slice(0, 4).map(([id, nome]) => `<button class="aba" data-aba="${id}">${icone(id)}<span>${nome}</span>${id === 'duvidas' ? '<span class="aba__contador" data-contador hidden></span>' : ''}</button>`).join('')}
      <div class="lateral__fim">
        <button class="aba" data-aba="definicoes">${icone('definicoes')}<span>Definições</span></button>
        <a class="aba aba--sair" href="../" target="_blank" rel="noopener">${icone('site')}<span>Ver o site</span></a>
      </div>
    </nav>
    <main class="principal"><header class="cabeca"><h1 data-titulo></h1><div data-acao-cabeca></div></header><div class="conteudo" data-conteudo></div></main>`;
  $$('[data-aba]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.aba)));
}

function irPara(aba) {
  S.aba = aba;
  history.replaceState(null, '', '#' + aba);
  $$('[data-aba]').forEach((b) => (b.dataset.aba === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $('[data-titulo]').textContent = ABAS.find(([id]) => id === aba)[1];
  $('[data-acao-cabeca]').innerHTML = '';
  $('[data-conteudo]').innerHTML = '';
  window.scrollTo(0, 0);
  ({ duvidas: verDuvidas, eventos: verEventos, galeria: verGaleria, loja: verLoja, definicoes: verDefinicoes })[aba]();
}

async function atualizarContador() {
  try {
    const r = await api('resumo');
    S.novas = r.novas;
    const c = $('[data-contador]');
    if (c) { c.hidden = !r.novas; c.textContent = r.novas > 99 ? '99+' : r.novas; }
    if ('setAppBadge' in navigator) r.novas ? navigator.setAppBadge(r.novas).catch(() => {}) : navigator.clearAppBadge().catch(() => {});
  } catch { /* sem efeito */ }
}

function botaoCabeca(texto, acao) {
  const b = document.createElement('button');
  b.className = 'botao';
  b.innerHTML = `${icone('mais')}<span>${esc(texto)}</span>`;
  b.setAttribute('aria-label', texto);
  b.addEventListener('click', acao);
  $('[data-acao-cabeca]').replaceChildren(b);
}

function erroLista(el, e) {
  el.innerHTML = `<div class="vazio"><strong>Não foi possível carregar.</strong><span>${esc(e.message)}</span></div>`;
}

// ---------- Dúvidas ----------
async function verDuvidas() {
  const cont = $('[data-conteudo]');
  const filtros = [['nova', 'Por responder'], ['respondida', 'Respondidas'], ['arquivada', 'Arquivadas']];
  cont.innerHTML = `<div class="filtros" role="group" aria-label="Filtrar dúvidas">
      ${filtros.map(([id, n]) => `<button class="filtro" data-filtro="${id}" aria-pressed="${S.filtro === id}">${n}</button>`).join('')}
    </div><div class="lista" data-lista><p class="sr">A carregar…</p></div>`;
  $$('[data-filtro]', cont).forEach((b) => b.addEventListener('click', () => { S.filtro = b.dataset.filtro; verDuvidas(); }));
  const lista = $('[data-lista]', cont);
  try {
    const { itens } = await api('duvidas', { estado: S.filtro });
    atualizarContador();
    if (!itens.length) {
      lista.innerHTML = `<div class="vazio"><strong>${S.filtro === 'nova' ? 'Está tudo respondido.' : 'Nada aqui.'}</strong>
        <span>${S.filtro === 'nova' ? 'Quando alguém escrever no site, a mensagem aparece aqui.' : ''}</span></div>`;
      return;
    }
    lista.innerHTML = itens.map((d, i) => `
      <button class="cartao ${d.estado === 'nova' ? 'cartao--nova' : ''}" data-i="${i}">
        <span class="cartao__topo"><span class="cartao__nome">${esc(d.nome)}</span><span class="cartao__quando">${haQuanto(d.criada_em)}</span></span>
        <span class="cartao__texto">${esc(d.mensagem)}</span>
        ${d.publicar_faq == 1 ? '<span class="etiquetas"><span class="etiqueta etiqueta--verde">No site (FAQ)</span></span>' : ''}
      </button>`).join('');
    $$('[data-i]', lista).forEach((b) => b.addEventListener('click', () => abrirDuvida(itens[b.dataset.i])));
  } catch (e) { erroLista(lista, e); }
}

function abrirDuvida(d) {
  const respondida = d.estado === 'respondida';
  const folha = abrirFolha({
    titulo: d.nome,
    corpo: `
      <div class="meta"><a href="mailto:${esc(d.email)}">${esc(d.email)}</a><span>${esc(dataHora(d.criada_em))}</span></div>
      <div class="mensagem-original">${esc(d.mensagem)}</div>
      <form class="formulario" id="f-resposta" novalidate>
        <div class="campo">
          <label for="resposta">${respondida ? 'A tua resposta' : 'Responder'}</label>
          <textarea id="resposta" name="resposta" rows="6" placeholder="Escreve a resposta…">${esc(d.resposta || '')}</textarea>
          ${respondida ? `<small>Respondida ${esc(haQuanto(d.respondida_em))}. Se alterares e enviares, a pessoa recebe a nova resposta.</small>` : ''}
        </div>
        <div class="opcao"><div><span>Mostrar no site</span><small>Aparece nas perguntas frequentes (sem o nome nem o email). Só publiques se a pergunta não tiver dados pessoais, como moradas ou telefones.</small></div>
          <label class="interruptor"><input type="checkbox" name="publicar_faq" value="1" ${d.publicar_faq == 1 ? 'checked' : ''} aria-label="Mostrar no site como pergunta frequente"><span></span></label></div>
        ${S.email ? '' : '<p class="etiqueta etiqueta--aviso">O envio automático de emails não está configurado: ao enviar, abre-se o teu programa de email com a resposta já escrita.</p>'}
        <p class="erro-form" role="alert"></p>
      </form>`,
    rodape: `
      <div style="display:flex;gap:8px">
        ${d.estado === 'arquivada' ? '<button class="botao botao--sec" data-estado="nova">Desarquivar</button>' : '<button class="botao botao--sec" data-estado="arquivada">Arquivar</button>'}
        <button class="botao botao--perigo" data-apagar>Apagar</button>
      </div>
      <button class="botao" form="f-resposta" type="submit">Enviar resposta</button>`,
  });
  const form = $('#f-resposta', folha);
  if (!respondida) setTimeout(() => form.resposta.focus(), 250);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erro = $('.erro-form', form);
    if (!form.resposta.value.trim()) { erro.textContent = 'Escreve a resposta.'; form.resposta.focus(); return; }
    try {
      const r = await ocupado($('[form=f-resposta]', folha), () => api('duvida_responder', {
        id: d.id, resposta: form.resposta.value, publicar_faq: form.publicar_faq.checked ? '1' : '0',
      }));
      folha.close();
      if (r.enviado) avisar('Resposta enviada para ' + d.email);
      else { avisar((r.aviso ? r.aviso + ' ' : '') + 'Resposta guardada: abre-se o teu email para a enviares.'); window.location.href = r.mailto; }
      verDuvidas();
    } catch (e) { erro.textContent = e.message; }
  });
  $('[data-estado]', folha).addEventListener('click', async (ev) => {
    try {
      await api('duvida_estado', { id: d.id, estado: ev.currentTarget.dataset.estado });
      folha.close();
      avisar(ev.currentTarget.dataset.estado === 'arquivada' ? 'Arquivada.' : 'Voltou para "Por responder".');
      verDuvidas();
    } catch (e) { avisar(e.message, true); }
  });
  $('[data-apagar]', folha).addEventListener('click', async () => {
    if (!confirmar('Apagar esta mensagem de vez?')) return;
    try { await api('duvida_apagar', { id: d.id }); folha.close(); avisar('Mensagem apagada.'); verDuvidas(); } catch (e) { avisar(e.message, true); }
  });
}

// ---------- Eventos ----------
const nFotos = (e) => (e.galeria && e.galeria[0] ? e.galeria[0].count : 0);

async function verEventos() {
  botaoCabeca('Novo evento', () => editarEvento());
  const cont = $('[data-conteudo]');
  cont.innerHTML = '<div class="lista"><p class="sr">A carregar…</p></div>';
  try {
    const { itens } = await api('eventos');
    if (!itens.length) {
      cont.innerHTML = '<div class="vazio"><strong>Ainda não há eventos.</strong><span>Carrega em “Novo evento” para anunciar o primeiro.</span></div>';
      return;
    }
    const agora = Date.now() - 6 * 3600e3;
    const futuros = itens.filter((e) => instante(e.data_fim || e.data_inicio) >= agora).reverse();
    const passados = itens.filter((e) => instante(e.data_fim || e.data_inicio) < agora);
    const linha = (e) => {
      const d = paraData(e.data_inicio);
      return `<div class="cartao ${passados.includes(e) ? 'passado' : ''}"><div class="linha-evento">
        <div class="data-bloco"><strong>${d.getDate()}</strong><span>${MESES[d.getMonth()]}</span></div>
        <button class="botao-texto" data-editar="${e.id}"><strong>${esc(e.titulo)}</strong>
          <small>${esc(dataHora(e.data_inicio))} · ${esc(e.local)}</small>
          <span class="etiquetas">${e.so_mota == 1 ? '<span class="etiqueta etiqueta--aviso">Só de mota</span>' : '<span class="etiqueta etiqueta--verde">Aberto a todos</span>'}${e.visivel == 1 ? '' : '<span class="etiqueta">Escondido</span>'}${nFotos(e) ? `<span class="etiqueta">${nFotos(e)} foto${nFotos(e) > 1 ? 's' : ''}</span>` : ''}</span></button>
        <label class="interruptor" title="Visível no site"><input type="checkbox" data-visivel="${e.id}" ${e.visivel == 1 ? 'checked' : ''} aria-label="Visível no site: ${esc(e.titulo)}"><span></span></label>
      </div></div>`;
    };
    cont.innerHTML = `
      ${futuros.length ? `<div class="lista">${futuros.map(linha).join('')}</div>` : '<div class="vazio"><strong>Não há eventos marcados.</strong><span>O site mostra “Ainda não há saídas marcadas”.</span></div>'}
      ${passados.length ? `<h2 class="subtitulo">Já aconteceram</h2><div class="lista">${passados.map(linha).join('')}</div>` : ''}`;
    $$('[data-editar]', cont).forEach((b) => b.addEventListener('click', () => editarEvento(itens.find((e) => e.id == b.dataset.editar))));
    $$('[data-visivel]', cont).forEach((c) => c.addEventListener('change', async () => {
      try { await api('evento_visivel', { id: c.dataset.visivel, visivel: c.checked ? '1' : '0' }); avisar(c.checked ? 'Visível no site.' : 'Escondido do site.'); verEventos(); }
      catch (e) { c.checked = !c.checked; avisar(e.message, true); }
    }));
  } catch (e) { erroLista(cont, e); }
}

function editarEvento(ev = null) {
  const ini = ev ? paraData(ev.data_inicio) : null;
  const fim = ev && ev.data_fim ? paraData(ev.data_fim) : null;
  const iso = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '');
  const hm = (d) => (d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '');
  const folha = abrirFolha({
    titulo: ev ? 'Editar evento' : 'Novo evento',
    corpo: `<form class="formulario" id="f-evento" novalidate>
      <input type="hidden" name="id" value="${ev ? ev.id : ''}">
      <div class="campo"><label for="ev-titulo">Nome do evento</label>
        <input id="ev-titulo" name="titulo" required maxlength="120" value="${esc(ev?.titulo)}" placeholder="Ex.: Passeio noturno a Fafe"></div>
      <div class="duas">
        <div class="campo"><label for="ev-data">Data</label><input id="ev-data" name="data" type="date" required value="${iso(ini)}"></div>
        <div class="campo"><label for="ev-hora">Hora</label><input id="ev-hora" name="hora" type="time" required value="${hm(ini) || '21:00'}"></div>
      </div>
      <div class="campo"><label for="ev-local">Local</label>
        <input id="ev-local" name="local" required maxlength="160" value="${esc(ev?.local || 'São Torcato, Guimarães')}"></div>
      <div class="campo"><label for="ev-desc">Descrição <small>(opcional)</small></label>
        <textarea id="ev-desc" name="descricao" rows="4" placeholder="Percurso, ponto de encontro, o que levar…">${esc(ev?.descricao)}</textarea></div>
      <details ${fim ? 'open' : ''}><summary style="cursor:pointer;color:var(--texto-2);padding:4px 0">Evento de vários dias?</summary>
        <div class="duas" style="margin-top:12px">
          <div class="campo"><label for="ev-dfim">Termina no dia</label><input id="ev-dfim" name="data_fim" type="date" value="${iso(fim)}"></div>
          <div class="campo"><label for="ev-hfim">às</label><input id="ev-hfim" name="hora_fim" type="time" value="${hm(fim)}"></div>
        </div></details>
      <div class="opcao"><div><span>Passeio (só de mota)</span><small>Liga se só pode participar quem vem de mota. Desligado: aberto a todos, como a concentração e os convívios.</small></div>
        <label class="interruptor"><input type="checkbox" name="so_mota" value="1" ${ev?.so_mota == 1 ? 'checked' : ''} aria-label="Passeio: só participa quem vem de mota"><span></span></label></div>
      <div class="opcao"><div><span>Visível no site</span><small>Desliga para preparar o evento sem o mostrar.</small></div>
        <label class="interruptor"><input type="checkbox" name="visivel" value="1" ${!ev || ev.visivel == 1 ? 'checked' : ''} aria-label="Visível no site"><span></span></label></div>
      <p class="erro-form" role="alert"></p>
    </form>`,
    rodape: `${ev ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="botao botao--perigo" data-apagar>Apagar</button><button class="botao botao--sec" data-fotos-evento>' + icone('galeria') + 'Adicionar fotos</button></div>' : '<span></span>'}
      <button class="botao" type="submit" form="f-evento">Guardar</button>`,
    aoAbrir: (d) => { ligarCamposFoto(d); if (!ev) setTimeout(() => $('#ev-titulo', d).focus(), 250); },
  });
  const form = $('#f-evento', folha);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const erro = $('.erro-form', form);
    const falta = $$('[required]', form).find((c) => !c.value.trim());
    if (falta) { erro.textContent = 'Preenche o nome, a data, a hora e o local.'; falta.focus(); return; }
    try {
      await ocupado($('[form=f-evento]', folha), async () => api('evento_guardar', await dadosComFotos(form)));
      folha.close();
      avisar(ev ? 'Evento atualizado.' : 'Evento publicado no site.');
      verEventos();
    } catch (x) { erro.textContent = x.message; }
  });
  const fotosEvento = $('[data-fotos-evento]', folha);
  if (fotosEvento) fotosEvento.addEventListener('click', () => { folha.close(); escolherFotos(ev.id); });
  const apagar = $('[data-apagar]', folha);
  if (apagar) apagar.addEventListener('click', async () => {
    const n = nFotos(ev);
    if (!confirmar(`Apagar o evento “${ev.titulo}”${n ? ` e as ${n} foto${n > 1 ? 's' : ''} da galeria deste evento` : ''}?`)) return;
    try { await api('evento_apagar', { id: ev.id }); folha.close(); avisar('Evento apagado.'); verEventos(); } catch (x) { avisar(x.message, true); }
  });
}

// ---------- Galeria (cada foto pertence a um evento) ----------
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-aba]') && !e.target.closest('[data-aba="galeria"]')) {
    const barra = document.querySelector('.barra-selecao'); if (barra) barra.remove();
  }
});
const rotuloEvento = (e) => `${e.titulo} · ${dataCurta(e.data_inicio)}`;

const SEL = { ativo: false, ids: new Set() };

async function verGaleria() {
  SEL.ativo = false; SEL.ids.clear();
  botaoCabeca('Adicionar fotos', () => escolherFotos());
  const cont = $('[data-conteudo]');
  try {
    const { itens } = await api('galeria');
    if (!itens.length) {
      cont.innerHTML = '<div class="vazio"><strong>A galeria está vazia.</strong><span>Carrega em “Adicionar fotos”, escolhe o evento e as fotos. Também podes fazê-lo a partir de cada evento.</span></div>';
      return;
    }
    // agrupar por evento, do mais recente para o mais antigo
    const grupos = new Map();
    itens.forEach((f) => {
      const ev = f.eventos || { id: f.evento_id, titulo: 'Evento', data_inicio: f.criada_em };
      if (!grupos.has(ev.id)) grupos.set(ev.id, { ev, fotos: [] });
      grupos.get(ev.id).fotos.push(f);
    });
    const lista = [...grupos.values()].sort((a, b) => instante(b.ev.data_inicio) - instante(a.ev.data_inicio));
    cont.innerHTML = `<div class="galeria-ferramentas">
        <button class="botao botao--sec botao--pequeno" data-selecionar>${icone('visto')}Selecionar várias</button></div>` + lista.map((g) => `
      <div class="grupo-fotos" data-grupo="${g.ev.id}">
        <div class="grupo-fotos__cabeca">
          <h2 class="subtitulo">${esc(rotuloEvento(g.ev))} <span>· ${g.fotos.length} foto${g.fotos.length > 1 ? 's' : ''}</span></h2>
          <button class="botao botao--sec botao--pequeno" data-adicionar-a="${g.ev.id}">${icone('mais')}Adicionar</button>
          <button class="botao botao--sec botao--pequeno" data-todas="${g.ev.id}" hidden>Selecionar todas</button>
        </div>
        <div class="grelha-fotos">${g.fotos.map((f, k) => `
          <button class="foto" data-foto-id="${f.id}" data-do-evento="${g.ev.id}" aria-label="${esc(f.legenda || 'Foto de ' + g.ev.titulo)}${k === 0 ? ' (capa)' : ''}">
            <img src="${esc(urlFoto(f.imagem, 320))}" alt="" loading="lazy" decoding="async">${k === 0 ? '<em class="foto__capa">Capa</em>' : ''}${f.legenda ? `<span>${esc(f.legenda)}</span>` : ''}</button>`).join('')}</div>
      </div>`).join('');
    const capas = new Set(lista.map((g) => g.fotos[0].id));
    $$('[data-foto-id]', cont).forEach((b) => b.addEventListener('click', () => {
      if (SEL.ativo) return alternarFoto(b);
      editarFoto(itens.find((f) => f.id == b.dataset.fotoId), capas.has(Number(b.dataset.fotoId)));
    }));
    $('[data-selecionar]', cont).addEventListener('click', () => modoSelecao(!SEL.ativo));
    $$('[data-todas]', cont).forEach((b) => b.addEventListener('click', () => {
      const fotos = $$(`[data-do-evento="${b.dataset.todas}"]`, cont);
      const todas = fotos.every((f) => SEL.ids.has(Number(f.dataset.fotoId)));
      fotos.forEach((f) => alternarFoto(f, !todas));
    }));
    $$('[data-adicionar-a]', cont).forEach((b) => b.addEventListener('click', () => escolherFotos(Number(b.dataset.adicionarA))));
  } catch (e) { erroLista(cont, e); }
}

// ---- Seleção de várias fotos para apagar de uma vez ----
function modoSelecao(ligar) {
  const cont = $('[data-conteudo]');
  SEL.ativo = ligar;
  SEL.ids.clear();
  cont.classList.toggle('a-selecionar', ligar);
  $$('.foto', cont).forEach((f) => f.setAttribute('aria-pressed', 'false'));
  $$('[data-todas]', cont).forEach((b) => { b.hidden = !ligar; });
  $$('[data-adicionar-a]', cont).forEach((b) => { b.hidden = ligar; });
  $('[data-selecionar]', cont).innerHTML = ligar ? 'Cancelar' : `${icone('visto')}Selecionar várias`;
  let barra = $('.barra-selecao');
  if (ligar && !barra) {
    barra = document.createElement('div');
    barra.className = 'barra-selecao';
    barra.innerHTML = '<span data-n-sel>Toca nas fotos para as escolher</span><button class="botao botao--perigo" data-apagar-sel disabled>Apagar</button>';
    document.body.appendChild(barra);
    $('[data-apagar-sel]', barra).addEventListener('click', apagarSelecionadas);
  }
  if (!ligar && barra) barra.remove();
  atualizarSelecao();
}
function alternarFoto(botao, forcar) {
  const id = Number(botao.dataset.fotoId);
  const escolher = forcar ?? !SEL.ids.has(id);
  if (escolher) SEL.ids.add(id); else SEL.ids.delete(id);
  botao.setAttribute('aria-pressed', String(escolher));
  atualizarSelecao();
}
function atualizarSelecao() {
  const barra = $('.barra-selecao');
  if (!barra) return;
  const n = SEL.ids.size;
  $('[data-n-sel]', barra).textContent = n ? `${n} foto${n > 1 ? 's' : ''} escolhida${n > 1 ? 's' : ''}` : 'Toca nas fotos para as escolher';
  const b = $('[data-apagar-sel]', barra);
  b.disabled = !n;
  b.textContent = n ? `Apagar ${n}` : 'Apagar';
  $$('[data-todas]').forEach((t) => {
    const fotos = $$(`[data-do-evento="${t.dataset.todas}"]`);
    t.textContent = fotos.length && fotos.every((f) => SEL.ids.has(Number(f.dataset.fotoId))) ? 'Tirar seleção' : 'Selecionar todas';
  });
}
async function apagarSelecionadas() {
  const n = SEL.ids.size;
  if (!n || !confirmar(`Apagar ${n} foto${n > 1 ? 's' : ''} do site? Não dá para desfazer.`)) return;
  const b = $('[data-apagar-sel]');
  try {
    const r = await ocupado(b, () => api('galeria_apagar_varias', { ids: [...SEL.ids] }));
    avisar(`${r.apagadas} foto${r.apagadas > 1 ? 's apagadas' : ' apagada'}.`);
    const barra = $('.barra-selecao'); if (barra) barra.remove();
    verGaleria();
  } catch (e) { avisar(e.message, true); }
}

// Painel para adicionar fotos: 1) evento (obrigatório) 2) fotos
async function escolherFotos(eventoId = null) {
  let eventos;
  try { eventos = (await api('eventos')).itens; } catch (e) { avisar(e.message, true); return; }
  if (!eventos.length) {
    const folha = abrirFolha({
      titulo: 'Adicionar fotos',
      corpo: '<div class="vazio"><strong>Primeiro cria um evento.</strong><span>As fotos da galeria ficam sempre ligadas a um evento (um passeio, a concentração…).</span></div>',
      rodape: '<span></span><button class="botao" data-ir-eventos>Criar evento</button>',
    });
    $('[data-ir-eventos]', folha).addEventListener('click', () => { folha.close(); irPara('eventos'); editarEvento(); });
    return;
  }
  const folha = abrirFolha({
    titulo: 'Adicionar fotos',
    corpo: `<form class="formulario" id="f-fotos" novalidate>
      <div class="campo"><label for="fo-evento">Evento</label>
        <select id="fo-evento" name="evento_id" required>
          ${eventoId ? '' : '<option value="">Escolhe o evento…</option>'}
          ${eventos.map((e) => `<option value="${e.id}" ${e.id === eventoId ? 'selected' : ''}>${esc(rotuloEvento(e))}</option>`).join('')}
        </select>
        <small>As fotos aparecem no site na galeria, com o nome deste evento.</small></div>
      <div class="campo"><span class="rotulo">Fotos</span>
        <label class="botao botao--sec escolher-varias">${icone('foto')}<span data-n-fotos>Escolher fotos</span>
          <input type="file" name="fotos" accept="image/jpeg,image/png,image/webp" multiple hidden></label>
        <div class="previas-barra" data-previas-barra hidden><span data-estado-fotos></span>
          <button type="button" class="botao botao--sec botao--pequeno" data-ordenar-hora>${icone('relogio')}Ordenar pela hora</button></div>
        <p class="aviso-nudez" data-aviso-nudez hidden></p>
        <div class="previas" data-previas></div></div>
      <p class="erro-form" role="alert"></p>
    </form>`,
    rodape: '<span></span><button class="botao" type="submit" form="f-fotos">Enviar fotos</button>',
  });
  const form = $('#f-fotos', folha);
  const input = form.querySelector('input[type=file]');
  const previas = $('[data-previas]', form);
  previas.setAttribute('role', 'list');
  // fotos escolhidas, pela ordem em que vão ser enviadas. Cada uma tem o seu quadrado já feito:
  // ao reordenar só se mudam os quadrados de sítio (nada é redesenhado nem descodificado outra vez)
  let lista = [];
  let jaTem = 0; // fotos que o evento escolhido já tem na galeria
  const atualizarJaTem = () => {
    const e = eventos.find((x) => x.id === Number(form.evento_id.value));
    jaTem = (e && e.galeria && e.galeria[0] && e.galeria[0].count) || 0;
  };
  atualizarJaTem();
  const NUDEZ = { nao: 'Nudez · não vai', desfocada: 'Nudez · vai desfocada', normal: 'Vai normal' };
  const vai = (f) => !f.nudez || f.nudez !== 'nao';
  const rotular = () => {
    let k = 0;
    lista.forEach((f, i) => {
      if (previas.children[i] !== f.el) previas.insertBefore(f.el, previas.children[i] || null);
      const entra = vai(f);
      const capa = entra && jaTem === 0 && k === 0;
      const pos = jaTem + k + 1;
      f.etiqueta.textContent = !entra ? '—' : capa ? 'Capa' : String(pos);
      f.etiqueta.classList.toggle('foto__capa--n', !capa);
      f.el.classList.toggle('previa--nudez', !!f.nudez && f.nudez !== 'normal');
      f.el.classList.toggle('previa--fora', !entra);
      if (f.nudez) { f.botaoNudez.hidden = false; f.botaoNudez.textContent = NUDEZ[f.nudez]; }
      f.el.setAttribute('aria-label', `${!entra ? 'Não vai ser enviada' : capa ? 'Capa do álbum' : 'Foto ' + pos}. Arrasta ou usa as setas para mudar a ordem.`);
      f.tirar.setAttribute('aria-label', `Tirar esta foto (${i + 1} de ${lista.length})`);
      if (entra) k++;
    });
    const n = lista.length;
    $('[data-n-fotos]', form).textContent = n ? `${n} foto${n > 1 ? 's' : ''} · Juntar mais` : 'Escolher fotos';
    if (n > 1) previas.dataset.dica = 'Mantém o dedo numa foto e arrasta para mudar a ordem';
    else delete previas.dataset.dica;
    $('[data-previas-barra]', form).hidden = n < 2;
    const suspeitas = lista.filter((f) => f.nudez).length;
    const aviso = $('[data-aviso-nudez]', form);
    aviso.hidden = !suspeitas;
    aviso.textContent = suspeitas ? `⚠️ ${suspeitas} foto${suspeitas > 1 ? 's podem' : ' pode'} ter nudez e está${suspeitas > 1 ? 'o' : ''} escondida${suspeitas > 1 ? 's' : ''}. Toca na etiqueta da foto para escolher: não enviar, enviar desfocada ou enviar normal (se não tiver nudez).` : '';
  };
  const estado = (txt) => { $('[data-estado-fotos]', form).textContent = txt; };
  let mexeuAMao = false; // depois de arrastar à mão, a app já não reordena sozinha
  const porHora = () => { lista.sort((a, b) => a.hora - b.hora); rotular(); };
  $('[data-ordenar-hora]', form).addEventListener('click', () => { porHora(); avisar('Fotos ordenadas pela hora em que foram tiradas.'); });
  form.evento_id.addEventListener('change', () => { atualizarJaTem(); rotular(); });
  // miniatura pequena (uma vez só), para não andar a mexer em fotos de 12 MP no ecrã
  const miniatura = async (file) => {
    try {
      let bmp;
      try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: 360, resizeQuality: 'medium' }); }
      catch { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
      const k = 240 / Math.min(bmp.width, bmp.height);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * Math.min(1, k)));
      c.height = Math.max(1, Math.round(bmp.height * Math.min(1, k)));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      if (bmp.close) bmp.close();
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.8));
      if (blob) return { url: URL.createObjectURL(blob), canvas: c };
    } catch { /* usa a original */ }
    return { url: URL.createObjectURL(file), canvas: null };
  };
  const criarQuadrado = (item) => {
    const el = document.createElement('div');
    el.className = 'previa previa--a-carregar';
    el.tabIndex = 0;
    el.setAttribute('role', 'listitem');
    el.innerHTML = '<img alt="" draggable="false" decoding="async"><em class="foto__capa"></em><button type="button" class="previa__tirar">×</button><button type="button" class="previa__nudez" hidden></button>';
    item.el = el;
    item.botaoNudez = el.querySelector('.previa__nudez');
    item.etiqueta = el.querySelector('em');
    item.tirar = el.querySelector('.previa__tirar');
    el._item = item;
    return el;
  };
  let fila = Promise.resolve();
  let verificacoes = Promise.resolve();
  let porVerificar = 0;
  input.addEventListener('change', async () => {
    const novos = [...input.files].map((file) => ({ file, hora: 0 }));
    input.value = '';
    if (!novos.length) return;
    $('.erro-form', form).textContent = '';
    carregarDetetor(); // começa já a descarregar o detetor
    await Promise.all(novos.map(async (it) => { it.hora = await horaDaFoto(it.file); }));
    novos.forEach((it) => previas.appendChild(criarQuadrado(it)));
    lista.push(...novos);
    if (!mexeuAMao) porHora(); else rotular();
    porVerificar += novos.length;
    estado(`A verificar ${porVerificar} foto${porVerificar > 1 ? 's' : ''}…`);
    // miniaturas e verificação uma a uma, para não encher a memória do telemóvel
    novos.forEach((it) => {
      fila = fila.then(async () => {
        if (lista.includes(it)) {
          const mini = await miniatura(it.file);
          it.url = mini.url;
          const img = it.el.querySelector('img');
          img.onload = () => it.el.classList.remove('previa--a-carregar');
          img.src = it.url;
          verificacoes = verificacoes.then(() => temNudez(mini.canvas)).then((n) => {
            if (n && lista.includes(it)) { it.nudez = 'nao'; rotular(); }
          });
        }
        verificacoes = verificacoes.then(() => {
          porVerificar--;
          estado(porVerificar ? `A verificar ${porVerificar} foto${porVerificar > 1 ? 's' : ''}…` : '');
        });
      });
    });
  });
  const tirar = (item) => {
    const i = lista.indexOf(item);
    if (i < 0) return;
    if (item.url) URL.revokeObjectURL(item.url);
    item.el.remove();
    lista.splice(i, 1);
    rotular();
    const prox = lista[Math.min(i, lista.length - 1)];
    if (prox) prox.el.focus({ preventScroll: true });
  };
  const mover = (de, para) => {
    if (para < 0 || para >= lista.length || de === para) return;
    const [f] = lista.splice(de, 1);
    lista.splice(para, 0, f);
    rotular();
  };
  previas.addEventListener('click', (e) => {
    const b = e.target.closest('.previa__tirar');
    if (b) { tirar(b.closest('.previa')._item); return; }
    const n = e.target.closest('.previa__nudez');
    if (n) {
      const it = n.closest('.previa')._item;
      it.nudez = { nao: 'desfocada', desfocada: 'normal', normal: 'nao' }[it.nudez];
      rotular();
    }
  });
  previas.addEventListener('keydown', (e) => {
    const el = e.target.closest('.previa');
    if (!el || e.target !== el) return;
    const i = lista.indexOf(el._item);
    const passo = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (passo) { e.preventDefault(); mexeuAMao = true; mover(i, i + passo); el.focus(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); tirar(el._item); }
  });
  previas.addEventListener('contextmenu', (e) => { if (e.target.closest('.previa')) e.preventDefault(); });

  // arrastar: com o dedo, mantém pressionado um instante; com o rato, arrasta logo
  let arrasto = null;
  let quadro = 0;
  const comecarArrasto = (el, x, y, id) => {
    const caixas = lista.map((f) => f.el.getBoundingClientRect()); // medidas lidas uma só vez
    arrasto = { el, id, x0: x, y0: y, x, y, de: lista.indexOf(el._item), para: -1, caixas, alvo: null };
    el.classList.add('previa--a-mover');
    try { el.setPointerCapture(id); } catch { /* sem captura */ }
    if (navigator.vibrate) navigator.vibrate(12);
  };
  const desenharArrasto = () => {
    quadro = 0;
    if (!arrasto) return;
    const { el, x, y, x0, y0, caixas } = arrasto;
    el.style.transform = `translate3d(${x - x0}px, ${y - y0}px, 0) scale(1.06)`;
    let para = -1;
    for (let i = 0; i < caixas.length; i++) {
      const r = caixas[i];
      if (i !== arrasto.de && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { para = i; break; }
    }
    if (para !== arrasto.para) {
      if (arrasto.alvo) arrasto.alvo.classList.remove('previa--alvo');
      arrasto.alvo = para >= 0 ? lista[para].el : null;
      if (arrasto.alvo) arrasto.alvo.classList.add('previa--alvo');
      arrasto.para = para;
    }
  };
  previas.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.previa');
    if (!el || e.target.closest('.previa__tirar, .previa__nudez') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.pointerType === 'mouse') { comecarArrasto(el, e.clientX, e.clientY, e.pointerId); return; }
    const x0 = e.clientX, y0 = e.clientY;
    el.classList.add('previa--a-premir');
    const espera = setTimeout(() => { limpar(); comecarArrasto(el, x0, y0, e.pointerId); }, 280);
    const cancelar = (ev) => {
      if (ev.type === 'pointermove' && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 10) return;
      limpar();
    };
    function limpar() {
      clearTimeout(espera);
      el.classList.remove('previa--a-premir');
      ['pointermove', 'pointerup', 'pointercancel'].forEach((t) => el.removeEventListener(t, cancelar));
    }
    ['pointermove', 'pointerup', 'pointercancel'].forEach((t) => el.addEventListener(t, cancelar));
  });
  previas.addEventListener('touchmove', (e) => { if (arrasto) e.preventDefault(); }, { passive: false });
  previas.addEventListener('pointermove', (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    arrasto.x = e.clientX;
    arrasto.y = e.clientY;
    if (!quadro) quadro = requestAnimationFrame(desenharArrasto);
  });
  const largar = (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    if (quadro) { cancelAnimationFrame(quadro); quadro = 0; }
    const { el, de, para, alvo } = arrasto;
    arrasto = null;
    el.classList.remove('previa--a-mover');
    el.style.transform = '';
    if (alvo) alvo.classList.remove('previa--alvo');
    if (para >= 0) { mexeuAMao = true; mover(de, para); }
  };
  previas.addEventListener('pointerup', largar);
  previas.addEventListener('pointercancel', largar);
  folha.addEventListener('close', () => lista.forEach((f) => f.url && URL.revokeObjectURL(f.url)));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erro = $('.erro-form', form);
    if (!form.evento_id.value) { erro.textContent = 'Escolhe o evento a que as fotos pertencem.'; form.evento_id.focus(); return; }
    if (!lista.length) { erro.textContent = 'Escolhe pelo menos uma foto.'; return; }
    const botao = $('[form=f-fotos]', folha);
    botao.disabled = true;
    if (porVerificar) { botao.textContent = 'A verificar as fotos…'; await fila; await verificacoes; }
    const escolhidas = lista.filter(vai);
    if (!escolhidas.length) { botao.disabled = false; botao.textContent = 'Enviar fotos'; erro.textContent = 'Não há fotos para enviar: as que restam estão marcadas para não ir.'; return; }
    const ficheiros = escolhidas.map((f) => ({ file: f.file, desfocar: f.nudez === 'desfocada' }));
    const destino = Number(form.evento_id.value);
    let total = 0;
    const erros = [];
    for (let i = 0; i < ficheiros.length; i += 3) { // de 3 em 3
      botao.textContent = `A enviar ${Math.min(i + 3, ficheiros.length)} de ${ficheiros.length}…`;
      const fd = new FormData();
      fd.append('evento_id', destino);
      for (const f of ficheiros.slice(i, i + 3)) fd.append('fotos[]', f.desfocar ? await desfocarFoto(f.file) : await reduzirFoto(f.file));
      try { const r = await api('galeria_adicionar', fd); total += r.adicionadas; erros.push(...r.erros); }
      catch (e) { erros.push(e.message); }
    }
    folha.close();
    if (total) avisar(`${total} foto${total > 1 ? 's adicionadas' : ' adicionada'} ao evento.`);
    if (erros.length) avisar(erros[0], true);
    if (S.aba === 'galeria') verGaleria(); else if (S.aba === 'eventos') verEventos();
  });
}

async function editarFoto(f, eCapa = false) {
  let eventos = [];
  try { eventos = (await api('eventos')).itens; } catch { /* mantém só o atual */ }
  const folha = abrirFolha({
    titulo: 'Foto da galeria',
    corpo: `<img class="foto-grande" src="${esc(urlFoto(f.imagem))}" alt="">
      <form class="formulario" id="f-foto" novalidate>
        <div class="campo"><label for="foto-evento">Evento</label>
          <select id="foto-evento" name="evento_id">
            ${eventos.map((e) => `<option value="${e.id}" ${e.id === f.evento_id ? 'selected' : ''}>${esc(rotuloEvento(e))}</option>`).join('')}
          </select></div>
        <div class="campo"><label for="legenda">Legenda <small>(opcional)</small></label>
          <input id="legenda" name="legenda" maxlength="160" value="${esc(f.legenda)}" placeholder="Ex.: Paragem no miradouro"></div>
        ${eCapa ? '<p class="etiqueta etiqueta--verde">Esta é a capa do álbum no site.</p>' : '<button type="button" class="botao botao--sec" data-capa>Usar como capa do álbum</button>'}
      </form>`,
    rodape: `<button class="botao botao--perigo" data-apagar>Apagar foto</button><button class="botao" type="submit" form="f-foto">Guardar</button>`,
  });
  $('#f-foto', folha).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('galeria_legenda', { id: f.id, legenda: e.target.legenda.value, evento_id: e.target.evento_id.value });
      folha.close(); avisar('Foto atualizada.'); verGaleria();
    } catch (x) { avisar(x.message, true); }
  });
  const capa = $('[data-capa]', folha);
  if (capa) capa.addEventListener('click', async () => {
    try { await api('galeria_capa', { id: f.id }); folha.close(); avisar('Agora é a capa do álbum.'); verGaleria(); } catch (x) { avisar(x.message, true); }
  });
  $('[data-apagar]', folha).addEventListener('click', async () => {
    if (!confirmar('Apagar esta foto do site?')) return;
    try { await api('galeria_apagar', { id: f.id }); folha.close(); avisar('Foto apagada.'); verGaleria(); } catch (x) { avisar(x.message, true); }
  });
}

// ---------- Loja ----------
async function verLoja() {
  botaoCabeca('Novo produto', () => editarProduto());
  const cont = $('[data-conteudo]');
  try {
    const { itens } = await api('produtos');
    if (!itens.length) {
      cont.innerHTML = '<div class="vazio"><strong>Sem produtos.</strong><span>A secção Loja fica escondida no site até adicionares um produto.</span></div>';
      return;
    }
    cont.innerHTML = `<p style="color:var(--texto-2);margin:0 0 16px">A loja é só ilustrativa: o site mostra os produtos e um botão “Pedir informação” que chega às Dúvidas.</p>
      <div class="lista">${itens.map((p, i) => `
      <div class="cartao"><div class="produto-linha">
        ${p.imagem ? `<img src="${esc(urlFoto(p.imagem))}" alt="" loading="lazy">` : '<div class="sem-foto"></div>'}
        <button class="botao-texto" data-editar="${p.id}"><strong>${esc(p.nome)}</strong>
          <small>${p.preco !== null ? Number(p.preco).toFixed(2).replace('.', ',') + ' €' : 'Sem preço'}${p.visivel == 1 ? '' : ' · Escondido'}</small></button>
        <div class="produto-linha__acoes">
          <div class="setas">
            <button class="botao-icone" data-mover="cima" data-id="${p.id}" aria-label="Subir ${esc(p.nome)}" ${i === 0 ? 'disabled' : ''}>${icone('cima')}</button>
            <button class="botao-icone" data-mover="baixo" data-id="${p.id}" aria-label="Descer ${esc(p.nome)}" ${i === itens.length - 1 ? 'disabled' : ''}>${icone('baixo')}</button>
          </div>
          <label class="interruptor"><input type="checkbox" data-visivel="${p.id}" ${p.visivel == 1 ? 'checked' : ''} aria-label="Visível no site: ${esc(p.nome)}"><span></span></label>
        </div>
      </div></div>`).join('')}</div>`;
    $$('[data-editar]', cont).forEach((b) => b.addEventListener('click', () => editarProduto(itens.find((p) => p.id == b.dataset.editar))));
    $$('[data-mover]', cont).forEach((b) => b.addEventListener('click', async () => {
      try { await api('produto_mover', { id: b.dataset.id, direcao: b.dataset.mover }); verLoja(); } catch (e) { avisar(e.message, true); }
    }));
    $$('[data-visivel]', cont).forEach((c) => c.addEventListener('change', async () => {
      try { await api('produto_visivel', { id: c.dataset.visivel, visivel: c.checked ? '1' : '0' }); avisar(c.checked ? 'Visível no site.' : 'Escondido do site.'); verLoja(); }
      catch (e) { c.checked = !c.checked; avisar(e.message, true); }
    }));
  } catch (e) { erroLista(cont, e); }
}

function editarProduto(p = null) {
  const folha = abrirFolha({
    titulo: p ? 'Editar produto' : 'Novo produto',
    corpo: `<form class="formulario" id="f-produto" novalidate>
      <input type="hidden" name="id" value="${p ? p.id : ''}">
      <div class="campo"><label for="pr-nome">Nome</label><input id="pr-nome" name="nome" required maxlength="100" value="${esc(p?.nome)}" placeholder="Ex.: Camisola Oficial"></div>
      <div class="campo"><label for="pr-desc">Descrição</label><textarea id="pr-desc" name="descricao" rows="3" placeholder="Cores, tamanhos, material…">${esc(p?.descricao)}</textarea></div>
      <div class="campo"><label for="pr-preco">Preço <small>(opcional, só informativo)</small></label>
        <input id="pr-preco" name="preco" inputmode="decimal" value="${p && p.preco !== null ? String(p.preco).replace('.', ',') : ''}" placeholder="Ex.: 15,00"></div>
      ${campoFoto('imagem', 'Foto principal', p?.imagem)}
      ${campoFoto('imagem_verso', 'Foto das costas (opcional)', p?.imagem_verso, 'No site, aparece quando se passa o rato ou toca no produto.')}
      <div class="opcao"><div><span>Visível no site</span></div>
        <label class="interruptor"><input type="checkbox" name="visivel" value="1" ${!p || p.visivel == 1 ? 'checked' : ''} aria-label="Visível no site"><span></span></label></div>
      <p class="erro-form" role="alert"></p>
    </form>`,
    rodape: `${p ? '<button class="botao botao--perigo" data-apagar>Apagar</button>' : '<span></span>'}<button class="botao" type="submit" form="f-produto">Guardar</button>`,
    aoAbrir: (d) => ligarCamposFoto(d),
  });
  const form = $('#f-produto', folha);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const erro = $('.erro-form', form);
    if (!form.nome.value.trim()) { erro.textContent = 'Escreve o nome do produto.'; form.nome.focus(); return; }
    try {
      await ocupado($('[form=f-produto]', folha), async () => api('produto_guardar', await dadosComFotos(form)));
      folha.close();
      avisar(p ? 'Produto atualizado.' : 'Produto adicionado.');
      verLoja();
    } catch (x) { erro.textContent = x.message; }
  });
  const apagar = $('[data-apagar]', folha);
  if (apagar) apagar.addEventListener('click', async () => {
    if (!confirmar(`Apagar “${p.nome}”?`)) return;
    try { await api('produto_apagar', { id: p.id }); folha.close(); avisar('Produto apagado.'); verLoja(); } catch (x) { avisar(x.message, true); }
  });
}

// ---------- Definições ----------
function verDefinicoes() {
  const cont = $('[data-conteudo]');
  cont.innerHTML = `
    <div class="lista">
      <div class="cartao"><strong>Respostas por email</strong>
        <span class="cartao__texto" style="-webkit-line-clamp:unset">${S.email
          ? 'Ligado. As respostas saem logo da app, a partir do email do grupo, e ficam nos Enviados do Gmail.'
          : 'Ainda não está ligado: ao responder, a app abre o teu programa de email com a resposta já escrita. Para enviar logo da app, falta pôr a palavra-passe de aplicação do Gmail no Vercel.'}</span></div>
      <div class="cartao"><strong>Instalar a app</strong>
        ${instalada() ? '<span class="cartao__texto" style="-webkit-line-clamp:unset">Já estás a usar a app instalada.</span>'
          : `<div data-bloco-instalar>${blocoInstalar() || '<span class="cartao__texto" style="-webkit-line-clamp:unset">No Chrome ou Edge, carrega no ícone de instalar na barra de endereço. No iPhone, usa o Safari: Partilhar → Adicionar ao ecrã principal.</span>'}</div>`}</div>
      <form class="cartao formulario" id="f-pw" novalidate>
        <strong>Mudar palavra-passe</strong>
        <div class="campo"><label for="pw-atual">Palavra-passe atual</label><input id="pw-atual" name="atual" type="password" autocomplete="current-password" required></div>
        <div class="campo"><label for="pw-nova">Nova palavra-passe</label><input id="pw-nova" name="nova" type="password" autocomplete="new-password" minlength="8" required><small>Mínimo 8 caracteres.</small></div>
        <p class="erro-form" role="alert"></p>
        <button class="botao" type="submit" style="justify-self:start">Mudar palavra-passe</button>
      </form>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        <a class="botao botao--sec" href="../" target="_blank" rel="noopener">${icone('site')}Ver o site</a>
        <button class="botao botao--perigo" data-sair>${icone('sair')}Terminar sessão</button>
      </div>
    </div>`;
  const form = $('#f-pw', cont);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const erro = $('.erro-form', form);
    if (form.nova.value.length < 8) { erro.textContent = 'A nova palavra-passe tem de ter pelo menos 8 caracteres.'; return; }
    try { await ocupado($('button[type=submit]', form), () => api('alterar_password', { atual: form.atual.value, nova: form.nova.value })); form.reset(); erro.textContent = ''; avisar('Palavra-passe alterada.'); }
    catch (x) { erro.textContent = x.message; }
  });
  $('[data-sair]', cont).addEventListener('click', async () => {
    try { await api('sair'); } catch { /* ignora */ }
    S.csrf = null;
    mostrarEntrada();
  });
}

// ---------- Arranque ----------
async function iniciar() {
  try {
    const r = await api('estado');
    S.email = r.email;
    if (!r.autenticado) { mostrarEntrada(false, r.configurado); return; }
    S.csrf = r.csrf;
    desenharEstrutura();
    const aba = location.hash.slice(1);
    irPara(ABAS.some(([id]) => id === aba) ? aba : 'duvidas');
  } catch (e) {
    raiz.className = 'entrada';
    raiz.innerHTML = `<div class="entrada__cartao"><h1>Sem ligação</h1><p>${esc(e.message)}</p><button class="botao" onclick="location.reload()">Tentar outra vez</button></div>`;
  }
}

// Trocar de secção quando o endereço muda (#eventos, #loja…)
window.addEventListener('hashchange', () => {
  const aba = location.hash.slice(1);
  if (S.csrf && aba !== S.aba && ABAS.some(([id]) => id === aba)) irPara(aba);
});

// Atualiza o contador quando a app volta a ficar visível
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.csrf) atualizarContador(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
iniciar();
