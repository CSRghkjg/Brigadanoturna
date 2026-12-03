/* Aviso de cookies (RGPD / Lei 41/2004).
   Única coisa opcional no site: o mapa do Google, que usa cookies da Google.
   A escolha fica guardada 12 meses em localStorage ("bn-consentimento"). */
(function () {
  'use strict';
  var CHAVE = 'bn-consentimento';
  var VALIDADE = 365 * 24 * 3600 * 1000;

  function ler() {
    try {
      var c = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (c && c.v === 1 && Date.now() - new Date(c.data).getTime() < VALIDADE) return c;
    } catch (e) { /* sem armazenamento: volta a perguntar */ }
    return null;
  }
  function gravar(mapa) {
    var c = { v: 1, mapa: !!mapa, data: new Date().toISOString() };
    try { localStorage.setItem(CHAVE, JSON.stringify(c)); } catch (e) { /* segue sem guardar */ }
    atual = c;
    document.dispatchEvent(new CustomEvent('bn-consentimento', { detail: c }));
    fechar();
  }
  var atual = ler();

  var aviso;
  function montar() {
    if (aviso) return aviso;
    aviso = document.createElement('section');
    aviso.className = 'cookies';
    aviso.setAttribute('role', 'dialog');
    aviso.setAttribute('aria-modal', 'false');
    aviso.setAttribute('aria-labelledby', 'cookies-titulo');
    aviso.innerHTML =
      '<div class="cookies__texto">' +
        '<h2 id="cookies-titulo">Cookies? Só o essencial.</h2>' +
        '<p>Não usamos estatísticas nem publicidade. A única coisa opcional é o <strong>mapa do Google</strong>, que guarda cookies da Google. ' +
        'Se recusares, mostramos uma imagem no lugar do mapa. <a href="/cookies/">Saber mais</a></p>' +
        '<p class="cookies__estado" data-cookies-estado></p>' +
      '</div>' +
      '<div class="cookies__botoes">' +
        '<button type="button" class="cookies__botao" data-cookies="0">Recusar</button>' +
        '<button type="button" class="cookies__botao cookies__botao--sim" data-cookies="1">Aceitar o mapa</button>' +
      '</div>';
    aviso.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cookies]');
      if (b) gravar(b.getAttribute('data-cookies') === '1');
    });
    document.body.appendChild(aviso);
    return aviso;
  }
  function abrir() {
    var a = montar();
    a.querySelector('[data-cookies-estado]').textContent = atual
      ? 'A tua escolha atual: mapa do Google ' + (atual.mapa ? 'aceite.' : 'recusado.')
      : '';
    a.hidden = false;
    requestAnimationFrame(function () { a.classList.add('aberto'); });
  }
  function fechar() {
    if (!aviso) return;
    aviso.classList.remove('aberto');
    setTimeout(function () { if (!aviso.classList.contains('aberto')) aviso.hidden = true; }, 350);
  }

  window.BNconsentimento = {
    mapa: function () { return !!(atual && atual.mapa); },
    aceitarMapa: function () { gravar(true); },
    abrir: abrir,
  };

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-cookies-abrir]')) { e.preventDefault(); abrir(); }
  });
  function iniciar() { if (!atual) abrir(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
