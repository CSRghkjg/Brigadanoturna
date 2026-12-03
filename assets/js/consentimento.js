/* Aceitação dos Termos e Condições + escolha de cookies (RGPD / Lei 41/2004).
   - Na primeira visita, a pessoa tem de aceitar os Termos e a Política de Privacidade
     e escolher os cookies (o único opcional é o mapa do Google).
   - Fica guardado 12 meses em localStorage ("bn-consentimento"). Se os Termos mudarem
     (TERMOS_VERSAO), volta a perguntar.
   - Nas páginas legais o aviso não bloqueia, para se poder ler os termos antes de aceitar. */
(function () {
  'use strict';
  var CHAVE = 'bn-consentimento';
  var TERMOS_VERSAO = '2026-12-03';
  var VALIDADE = 365 * 24 * 3600 * 1000;
  var PAGINA_LEGAL = /^\/(privacidade|cookies|termos)\/?/.test(location.pathname);

  function ler() {
    try {
      var c = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (c && c.v === 2 && c.termos === TERMOS_VERSAO && Date.now() - new Date(c.data).getTime() < VALIDADE) return c;
    } catch (e) { /* sem armazenamento: volta a perguntar */ }
    return null;
  }
  var atual = ler();

  function gravar(mapa) {
    var c = { v: 2, termos: TERMOS_VERSAO, mapa: !!mapa, data: new Date().toISOString() };
    try { localStorage.setItem(CHAVE, JSON.stringify(c)); } catch (e) { /* segue sem guardar */ }
    atual = c;
    document.dispatchEvent(new CustomEvent('bn-consentimento', { detail: c }));
    fechar();
  }

  var aviso, fundo;
  function montar() {
    if (aviso) return aviso;
    fundo = document.createElement('div');
    fundo.className = 'consent-fundo';
    fundo.hidden = true;
    aviso = document.createElement('section');
    aviso.className = 'consent';
    aviso.hidden = true;
    aviso.setAttribute('role', 'dialog');
    aviso.setAttribute('aria-labelledby', 'consent-titulo');
    aviso.setAttribute('aria-describedby', 'consent-texto');
    aviso.innerHTML =
      '<button type="button" class="consent__fechar" data-consent-fechar aria-label="Fechar" hidden>×</button>' +
      '<p class="consent__km">Km 00 <span>Antes de arrancar</span></p>' +
      '<h2 id="consent-titulo">Termos e cookies</h2>' +
      '<p id="consent-texto" class="consent__texto">Para usar o site, lê e aceita os nossos <a href="/termos/">Termos e Condições</a> e a <a href="/privacidade/">Política de Privacidade</a>. ' +
        'Não usamos estatísticas nem publicidade: só o essencial e, se quiseres, o mapa do Google.</p>' +
      '<label class="consent__aceito"><input type="checkbox" data-consent-termos> <span>Li e aceito os <a href="/termos/">Termos e Condições</a> e a <a href="/privacidade/">Política de Privacidade</a>.</span></label>' +
      '<p class="consent__erro" role="alert" data-consent-erro></p>' +
      '<div class="consent__opcoes" data-consent-opcoes hidden>' +
        '<label class="consent__opcao"><span><strong>Essenciais</strong><small>Guardam esta escolha e fazem o site funcionar. Sempre ativos.</small></span>' +
          '<input type="checkbox" checked disabled><i aria-hidden="true"></i></label>' +
        '<label class="consent__opcao"><span><strong>Mapa do Google</strong><small>Mostra o mapa interativo do Parque de São Torcato. A Google guarda cookies. <a href="/cookies/">Saber mais</a></small></span>' +
          '<input type="checkbox" data-consent-mapa><i aria-hidden="true"></i></label>' +
      '</div>' +
      '<div class="consent__botoes">' +
        '<button type="button" class="consent__botao" data-consent="essenciais">Só essenciais</button>' +
        '<button type="button" class="consent__botao consent__botao--sim" data-consent="tudo">Aceitar tudo</button>' +
      '</div>' +
      '<button type="button" class="consent__personalizar" data-consent="personalizar" aria-expanded="false">Personalizar cookies</button>';
    document.body.appendChild(fundo);
    document.body.appendChild(aviso);

    var termos = aviso.querySelector('[data-consent-termos]');
    var erro = aviso.querySelector('[data-consent-erro]');
    var opcoes = aviso.querySelector('[data-consent-opcoes]');
    var mapa = aviso.querySelector('[data-consent-mapa]');
    var personalizar = aviso.querySelector('[data-consent="personalizar"]');
    termos.addEventListener('change', function () {
      if (termos.checked) { erro.textContent = ''; aviso.classList.remove('falta'); }
    });
    aviso.addEventListener('click', function (e) {
      if (e.target.closest('[data-consent-fechar]')) { fechar(); return; }
      var b = e.target.closest('[data-consent]');
      if (!b) return;
      var acao = b.getAttribute('data-consent');
      if (acao === 'personalizar') {
        var abrirOpcoes = opcoes.hidden;
        opcoes.hidden = !abrirOpcoes;
        personalizar.setAttribute('aria-expanded', String(abrirOpcoes));
        personalizar.textContent = abrirOpcoes ? 'Guardar as minhas escolhas' : 'Personalizar cookies';
        if (abrirOpcoes) { personalizar.setAttribute('data-consent', 'guardar'); }
        return;
      }
      if (!termos.checked) {
        erro.textContent = 'Para continuar, tens de aceitar os Termos e Condições e a Política de Privacidade.';
        aviso.classList.remove('falta'); void aviso.offsetWidth; aviso.classList.add('falta');
        termos.focus();
        return;
      }
      gravar(acao === 'tudo' ? true : acao === 'essenciais' ? false : mapa.checked);
    });
    aviso.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && atual) fechar();
      if (e.key !== 'Tab') return;
      // mantém o foco dentro do aviso enquanto está aberto
      var focaveis = Array.prototype.filter.call(aviso.querySelectorAll('a, button, input:not([disabled])'), function (el) { return el.offsetParent !== null; });
      var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    });
    return aviso;
  }

  function travarScroll(sim) {
    document.documentElement.classList.toggle('com-consent', sim);
    var l = window.BNlenis && window.BNlenis();
    if (l) { if (sim) l.stop(); else l.start(); }
  }

  var focoAntes = null;
  function abrir(opcoes) {
    opcoes = opcoes || {};
    var a = montar();
    var termos = a.querySelector('[data-consent-termos]');
    var mapa = a.querySelector('[data-consent-mapa]');
    termos.checked = !!atual;
    mapa.checked = opcoes.mapa != null ? opcoes.mapa : !!(atual && atual.mapa);
    a.querySelector('[data-consent-erro]').textContent = '';
    var mostrarOpcoes = !!(atual || opcoes.mapa != null);
    a.querySelector('[data-consent-opcoes]').hidden = !mostrarOpcoes;
    var p = a.querySelector('.consent__personalizar');
    p.setAttribute('data-consent', mostrarOpcoes ? 'guardar' : 'personalizar');
    p.setAttribute('aria-expanded', String(mostrarOpcoes));
    p.textContent = mostrarOpcoes ? 'Guardar as minhas escolhas' : 'Personalizar cookies';
    a.querySelector('[data-consent-fechar]').hidden = !atual;
    var bloqueia = !PAGINA_LEGAL;
    a.classList.toggle('consent--modal', bloqueia);
    a.setAttribute('aria-modal', String(bloqueia));
    fundo.hidden = !bloqueia;
    a.hidden = false;
    if (bloqueia) travarScroll(true);
    focoAntes = document.activeElement;
    requestAnimationFrame(function () {
      a.classList.add('aberto'); fundo.classList.add('aberto');
      (atual ? a.querySelector('.consent__botao--sim') : termos).focus({ preventScroll: true });
    });
  }
  function fechar() {
    if (!aviso) return;
    aviso.classList.remove('aberto'); fundo.classList.remove('aberto');
    travarScroll(false);
    setTimeout(function () { if (!aviso.classList.contains('aberto')) { aviso.hidden = true; fundo.hidden = true; } }, 350);
    if (focoAntes && focoAntes.focus && document.contains(focoAntes)) focoAntes.focus({ preventScroll: true });
  }

  window.BNconsentimento = {
    termosAceites: function () { return !!atual; },
    mapa: function () { return !!(atual && atual.mapa); },
    // botão "Ver mapa": se os termos já estão aceites, liga o mapa; senão abre o aviso com o mapa marcado
    aceitarMapa: function () { if (atual) gravar(true); else abrir({ mapa: true }); },
    abrir: abrir,
  };

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-cookies-abrir]')) { e.preventDefault(); abrir(); }
  });
  function iniciar() { if (!atual) abrir(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
