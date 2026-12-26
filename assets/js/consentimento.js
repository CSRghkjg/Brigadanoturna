/* Aviso de cookies no canto do ecrã (RGPD / Lei 41/2004).
   Não bloqueia o site. A única coisa opcional é o mapa do Google, que usa cookies da Google.
   A escolha fica guardada 12 meses em localStorage ("bn-consentimento").
   (A aceitação dos Termos é pedida no formulário de contacto, numa caixa obrigatória.) */
(function () {
  'use strict';
  // ano do rodapé (este ficheiro está em todas as páginas)
  [].forEach.call(document.querySelectorAll('[data-ano]'), function (e) { e.textContent = new Date().getFullYear(); });

  var CHAVE = 'bn-consentimento';
  var VALIDADE = 365 * 24 * 3600 * 1000;

  function ler() {
    try {
      var c = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (c && (c.v === 2 || c.v === 3) && Date.now() - new Date(c.data).getTime() < VALIDADE) return c;
    } catch (e) { /* sem armazenamento: volta a perguntar */ }
    return null;
  }
  var atual = ler();

  function gravar(mapa) {
    var c = { v: 3, mapa: !!mapa, data: new Date().toISOString() };
    try { localStorage.setItem(CHAVE, JSON.stringify(c)); } catch (e) { /* segue sem guardar */ }
    atual = c;
    document.dispatchEvent(new CustomEvent('bn-consentimento', { detail: c }));
    fechar();
  }

  var aviso;
  function montar() {
    if (aviso) return aviso;
    aviso = document.createElement('section');
    aviso.className = 'consent';
    aviso.hidden = true;
    aviso.setAttribute('role', 'region');
    aviso.setAttribute('aria-label', 'Cookies');
    aviso.innerHTML =
      '<button type="button" class="consent__fechar" data-consent-fechar aria-label="Fechar" hidden>×</button>' +
      '<h2>Cookies</h2>' +
      '<p class="consent__texto">Só usamos o essencial: nada de estatísticas nem publicidade. O <strong>mapa do Google</strong> é opcional e guarda cookies da Google. ' +
        '<a href="/cookies/">Política de Cookies</a> · <a href="/privacidade/">Privacidade</a></p>' +
      '<div class="consent__opcoes" data-consent-opcoes hidden>' +
        '<label class="consent__opcao"><span><strong>Essenciais</strong><small>Fazem o site funcionar. Sempre ativos.</small></span>' +
          '<input type="checkbox" checked disabled><i aria-hidden="true"></i></label>' +
        '<label class="consent__opcao"><span><strong>Mapa do Google</strong><small>Mapa interativo do Parque de São Torcato.</small></span>' +
          '<input type="checkbox" data-consent-mapa><i aria-hidden="true"></i></label>' +
      '</div>' +
      '<div class="consent__botoes">' +
        '<button type="button" class="consent__botao" data-consent="recusar">Recusar</button>' +
        '<button type="button" class="consent__botao consent__botao--sim" data-consent="aceitar">Aceitar</button>' +
      '</div>' +
      '<button type="button" class="consent__personalizar" data-consent="personalizar" aria-expanded="false">Personalizar</button>';
    document.body.appendChild(aviso);

    var opcoes = aviso.querySelector('[data-consent-opcoes]');
    var mapa = aviso.querySelector('[data-consent-mapa]');
    var personalizar = aviso.querySelector('.consent__personalizar');
    aviso.addEventListener('click', function (e) {
      if (e.target.closest('[data-consent-fechar]')) { fechar(); return; }
      var b = e.target.closest('[data-consent]');
      if (!b) return;
      var acao = b.getAttribute('data-consent');
      if (acao === 'personalizar') { mostrarOpcoes(true); return; }
      gravar(acao === 'aceitar' ? true : acao === 'recusar' ? false : mapa.checked);
    });
    aviso.addEventListener('keydown', function (e) { if (e.key === 'Escape' && atual) fechar(); });
    function mostrarOpcoes(sim) {
      opcoes.hidden = !sim;
      personalizar.setAttribute('aria-expanded', String(sim));
      personalizar.setAttribute('data-consent', sim ? 'guardar' : 'personalizar');
      personalizar.textContent = sim ? 'Guardar escolhas' : 'Personalizar';
    }
    aviso._mostrarOpcoes = mostrarOpcoes;
    return aviso;
  }

  function abrir(op) {
    op = op || {};
    var a = montar();
    a.querySelector('[data-consent-mapa]').checked = op.mapa != null ? op.mapa : !!(atual && atual.mapa);
    a._mostrarOpcoes(!!(atual || op.mapa != null));
    a.querySelector('[data-consent-fechar]').hidden = !atual;
    a.hidden = false;
    requestAnimationFrame(function () { a.classList.add('aberto'); });
    if (op.foco) a.querySelector('.consent__botao--sim').focus({ preventScroll: true });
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
    if (e.target.closest('[data-cookies-abrir]')) { e.preventDefault(); abrir({ foco: true }); }
  });
  function iniciar() { if (!atual) abrir(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
