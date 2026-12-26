// Brigada Noturna: vai buscar ao Supabase os eventos, a galeria, a loja e as perguntas
// frequentes, põe-nos na página e depois arranca as animações (site.js).
// Usa a API REST do Supabase com a chave pública; sem bibliotecas extra.
(function () {
  'use strict';

  var C = window.BN_CONFIG;
  var MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var $ = function (s) { return document.querySelector(s); };

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function quebras(t) { return esc(t).replace(/\n/g, '<br>'); }
  function dois(n) { return (n < 10 ? '0' : '') + n; }

  // As datas mostram-se SEMPRE na hora de Portugal (os eventos são em Guimarães),
  // seja qual for o fuso horário de quem abre o site. lx() devolve um objeto com os
  // mesmos métodos de uma data normal, mas em hora de Lisboa.
  var FMT = (function () {
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); }
    catch (e) { return null; }
  })();
  function lx(valor) {
    var d = new Date(valor);
    if (!FMT || !FMT.formatToParts) return d;
    var p = {};
    FMT.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    var ano = +p.year, mes = +p.month - 1, dia = +p.day, h = +p.hour % 24, m = +p.minute;
    return {
      getFullYear: function () { return ano; }, getMonth: function () { return mes; }, getDate: function () { return dia; },
      getHours: function () { return h; }, getMinutes: function () { return m; },
      getDay: function () { return new Date(Date.UTC(ano, mes, dia)).getUTCDay(); },
      toDateString: function () { return ano + '-' + mes + '-' + dia; },
    };
  }
  function hora(d) { return dois(d.getHours()) + ':' + dois(d.getMinutes()); }
  function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function diaLongo(d) { return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()]; }
  function mesmoDia(a, b) { return a.toDateString() === b.toDateString(); }

  // "Sexta-feira, 31 de julho · 18:00 → domingo, 2 de agosto · 11:00"
  function quando(ev) {
    var ini = lx(ev.data_inicio);
    var texto = maiuscula(diaLongo(ini)) + ' de ' + ini.getFullYear() + ' · ' + hora(ini);
    if (ev.data_fim) {
      var fim = lx(ev.data_fim);
      texto = mesmoDia(ini, fim)
        ? texto + ' às ' + hora(fim)
        : maiuscula(diaLongo(ini)) + ' · ' + hora(ini) + ' → ' + diaLongo(fim) + ' · ' + hora(fim);
    }
    return texto;
  }
  function linkMapa(local) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(local); }

  // Fotos na Cloudinary: formato (WebP/AVIF) e tamanho escolhidos para cada ecrã
  var RE_NUVEM = /res\.cloudinary\.com\/[^/]+\/image\/upload\//;
  function nuvem(url, w) { return url.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_limit,w_' + w + '/'); }
  function imgNuvem(url, alt, tam, extra) {
    return '<img src="' + esc(nuvem(url, 900)) + '" srcset="' + [480, 700, 900, 1080, 1400, 2000].map(function (w) { return esc(nuvem(url, w)) + ' ' + w + 'w'; }).join(', ') +
      '" sizes="' + tam + '" alt="' + esc(alt) + '"' + (extra || '') + ' loading="lazy" decoding="async">';
  }
  window.BNnuvem = function (url) { return RE_NUVEM.test(url) ? nuvem(url, 2000) : url; };
  // Foto do álbum em grande: 1280 px chega para telemóveis e tablets (metade do peso); 2000 px para ecrãs grandes
  var LARGURA_ALBUM = window.screen && Math.min(screen.width, screen.height) > 900 ? 2000 : 1280;
  function fotoAlbum(url) { return RE_NUVEM.test(url) ? nuvem(url, LARGURA_ALBUM) : url; }
  function fotoRapida(url) { return RE_NUVEM.test(url) ? nuvem(url, 480) : url; }
  var JA_CARREGADAS = {};
  function preCarregar(url) {
    if (!url || JA_CARREGADAS[url]) return;
    JA_CARREGADAS[url] = 'a carregar';
    var im = new Image();
    im.onload = function () { JA_CARREGADAS[url] = true; };
    im.onerror = function () { delete JA_CARREGADAS[url]; };
    im.src = url;
  }

  // Fotos da loja que vieram com o site têm versões WebP em 3 tamanhos; as carregadas na app não.
  function imgProduto(caminho, alt, classe) {
    var comum = ' class="' + classe + '" alt="' + esc(alt) + '" width="1200" height="1500" loading="lazy" decoding="async"';
    var m = /^(assets\/img\/loja\/[\w-]+)\.jpg$/.exec(caminho || '');
    if (RE_NUVEM.test(caminho || '')) return imgNuvem(caminho, alt, '(max-width: 600px) 92vw, (max-width: 1040px) 46vw, 380px', ' class="' + classe + '" width="1200" height="1500"');
    if (!m) return '<img src="' + esc(caminho) + '"' + comum + '>';
    var b = m[1], tam = '(max-width: 600px) 92vw, (max-width: 1040px) 46vw, 380px';
    return '<picture><source type="image/webp" srcset="' + b + '-600.webp 600w, ' + b + '-900.webp 900w, ' + b + '-1200.webp 1200w" sizes="' + tam + '">' +
      '<img src="' + b + '-600.jpg" srcset="' + b + '-600.jpg 600w, ' + esc(caminho) + ' 1200w" sizes="' + tam + '"' + comum + '></picture>';
  }
  function imgGaleria(caminho, alt) {
    if (RE_NUVEM.test(caminho || '')) return imgNuvem(caminho, alt, '(max-width: 700px) 92vw, (max-width: 1040px) 46vw, 400px');
    var img = '<img src="' + esc(caminho) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">';
    return /^assets\/img\/hero-\d+\.jpg$/.test(caminho)
      ? '<picture><source type="image/webp" srcset="' + caminho.replace(/\.jpg$/, '.webp') + '">' + img + '</picture>'
      : img;
  }

  // ---------- Supabase (REST) ----------
  // pedidos grandes: o Supabase devolve no máximo 1000 linhas de cada vez, por isso vai aos blocos
  function apiTudo(caminho, de, juntas) {
    de = de || 0; juntas = juntas || [];
    return api(caminho + '&limit=1000&offset=' + de).then(function (bloco) {
      juntas = juntas.concat(bloco || []);
      return bloco && bloco.length === 1000 ? apiTudo(caminho, de + 1000, juntas) : juntas;
    });
  }
  function api(caminho, opcoes) {
    opcoes = opcoes || {};
    var cab = { apikey: C.supabaseChave, 'Content-Type': 'application/json' };
    for (var k in opcoes.cabecalhos || {}) cab[k] = opcoes.cabecalhos[k];
    return fetch(C.supabaseUrl + '/rest/v1/' + caminho, { method: opcoes.metodo || 'GET', headers: cab, body: opcoes.corpo })
      .then(function (r) {
        if (r.status === 204 || r.status === 201) return null;
        return r.json().then(function (j) {
          if (!r.ok) { var e = new Error(j.message || 'Erro'); e.codigo = j.code; throw e; }
          return j;
        });
      });
  }

  // "Faltam 23 dias", "É amanhã", "É hoje", "A decorrer" (dias de calendário em Lisboa)
  function faltam(ev) {
    var agora = Date.now();
    var ini = new Date(ev.data_inicio).getTime(), fim = new Date(ev.data_fim || ev.data_inicio).getTime();
    if (agora >= ini && agora <= Math.max(fim, ini + 6 * 3600e3)) return 'A decorrer';
    var a = lx(agora), b = lx(ini);
    var dias = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
    return dias <= 0 ? 'É hoje' : dias === 1 ? 'É amanhã' : 'Faltam ' + dias + ' dias';
  }

  // ---------- Vários eventos: carrossel com a "rota" das datas por cima ----------
  function montarCarrossel(agenda, proximos) {
    var topo = $('[data-agenda-topo]');
    if (proximos.length < 2) { agenda.classList.remove('agenda--carrossel'); if (topo) topo.hidden = true; return; }
    agenda.classList.add('agenda--carrossel');
    agenda.setAttribute('tabindex', '0');
    agenda.setAttribute('aria-roledescription', 'carrossel');
    agenda.setAttribute('aria-label', 'Próximos eventos: ' + proximos.length + '. Usa as setas para mudar.');
    if (!topo) {
      topo = document.createElement('div');
      topo.className = 'agenda__topo';
      topo.setAttribute('data-agenda-topo', '');
      agenda.parentNode.insertBefore(topo, agenda);
    }
    topo.hidden = false;
    topo.innerHTML =
      '<ol class="agenda__rota" aria-label="Escolhe o evento">' + proximos.map(function (ev, i) {
        var d = lx(ev.data_inicio);
        return '<li><button type="button" data-agenda-chip="' + i + '" aria-label="' + esc(ev.titulo) + ', ' + d.getDate() + ' ' + MESES[d.getMonth()] + '">' +
          '<span class="chip__dia">' + dois(d.getDate()) + '</span><span class="chip__mes">' + MESES_CURTOS[d.getMonth()] + '</span>' +
          '<span class="chip__titulo">' + esc(ev.titulo) + '</span></button></li>';
      }).join('') + '</ol>' +
      '<div class="agenda__controlo">' +
        '<span class="agenda__conta" aria-live="polite"><b data-agenda-n>01</b> / ' + dois(proximos.length) + '</span>' +
        '<span class="agenda__progresso" aria-hidden="true"><i data-agenda-barra></i></span>' +
        '<button type="button" data-agenda-ir="-1" aria-label="Evento anterior">‹</button>' +
        '<button type="button" data-agenda-ir="1" aria-label="Evento seguinte">›</button>' +
      '</div>';

    var slides = agenda.children, n = slides.length, atual = -1;
    function passo() { return slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : agenda.clientWidth; }
    function ir(i) {
      i = Math.max(0, Math.min(n - 1, i));
      agenda.scrollTo({ left: i * passo(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      marcar(i);
    }
    function marcar(i) {
      if (i === atual) return;
      atual = i;
      Array.prototype.forEach.call(slides, function (s, k) { s.classList.toggle('ativo', k === i); });
      topo.querySelectorAll('[data-agenda-chip]').forEach(function (b, k) {
        b.classList.toggle('ativo', k === i); b.setAttribute('aria-current', k === i ? 'true' : 'false');
        if (k === i) { var rota = b.closest('.agenda__rota'); rota.scrollTo({ left: b.parentNode.offsetLeft - rota.clientWidth / 2 + b.parentNode.offsetWidth / 2, behavior: 'smooth' }); }
      });
      topo.querySelector('[data-agenda-n]').textContent = dois(i + 1);
      topo.querySelector('[data-agenda-barra]').style.transform = 'scaleX(' + ((i + 1) / n) + ')';
      topo.querySelector('[data-agenda-ir="-1"]').disabled = i === 0;
      topo.querySelector('[data-agenda-ir="1"]').disabled = i === n - 1;
    }
    topo.addEventListener('click', function (e) {
      var c = e.target.closest('[data-agenda-chip]'); if (c) { ir(+c.getAttribute('data-agenda-chip')); return; }
      var b = e.target.closest('[data-agenda-ir]'); if (b) ir(atual + Number(b.getAttribute('data-agenda-ir')));
    });
    // clicar no cartão que espreita ao lado leva até ele
    agenda.addEventListener('click', function (e) {
      var li = e.target.closest('.evento');
      if (li && !li.classList.contains('ativo')) { e.preventDefault(); e.stopPropagation(); ir(Array.prototype.indexOf.call(slides, li)); }
    }, true);
    var pedido = 0;
    agenda.addEventListener('scroll', function () {
      cancelAnimationFrame(pedido);
      pedido = requestAnimationFrame(function () { marcar(Math.round(agenda.scrollLeft / passo())); });
    }, { passive: true });
    agenda.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); ir(atual + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); ir(atual - 1); }
    });
    marcar(0);
  }

  // ---------- Pôr os dados na página ----------
  function desenharEventos(eventos) {
    var limite = Date.now() - 6 * 3600e3;
    var fimDe = function (e) { return new Date(e.data_fim || e.data_inicio).getTime(); };
    var proximos = eventos.filter(function (e) { return fimDe(e) >= limite; })
      .sort(function (a, b) { return new Date(a.data_inicio) - new Date(b.data_inicio); }).slice(0, 12);
    var passados = eventos.filter(function (e) { return fimDe(e) < limite; })
      .sort(function (a, b) { return new Date(b.data_inicio) - new Date(a.data_inicio); });

    // Dados estruturados dos próximos eventos (resultados de eventos no Google)
    if (proximos.length) {
      var base = location.origin + location.pathname.replace(/[^/]*$/, '');
      jsonLd('ld-eventos', { '@context': 'https://schema.org', '@graph': proximos.map(function (e) {
        var ev = {
          '@type': 'Event', name: e.titulo, startDate: e.data_inicio,
          endDate: e.data_fim || new Date(new Date(e.data_inicio).getTime() + 3 * 3600e3).toISOString(),
          eventStatus: 'https://schema.org/EventScheduled',
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          location: { '@type': 'Place', name: e.local || 'Guimarães', address: { '@type': 'PostalAddress', streetAddress: e.local || '', addressLocality: 'Guimarães', addressCountry: 'PT' } },
          organizer: { '@type': 'Organization', name: 'Brigada Noturna', url: base },
          description: e.descricao || (e.so_mota ? 'Passeio de mota da Brigada Noturna.' : 'Evento da Brigada Noturna, aberto a todos.'),
          image: [e.imagem ? (/^https?:/.test(e.imagem) ? e.imagem : base + e.imagem) : base + 'assets/img/partilha.jpg'],
          isAccessibleForFree: true,
          url: base + '#eventos',
        };
        return ev;
      }) });
    }

    var p = proximos[0];
    if (p) {
      var d = lx(p.data_inicio);
      var cartao = $('[data-proximo]');
      cartao.innerHTML =
        '<span class="proximo__rotulo"><span class="ponto" aria-hidden="true"></span>Próxima saída</span>' +
        '<span class="proximo__titulo">' + esc(p.titulo) + '</span>' +
        '<span class="proximo__info">' + d.getDate() + ' ' + MESES_CURTOS[d.getMonth()] + ' · ' + hora(d) + ' · ' + esc(p.local) + '</span>' +
        '<span class="proximo__acesso">' + (p.so_mota ? 'Passeio: só de mota' : 'Aberto a todos, com ou sem mota') + '</span>';
      cartao.hidden = false;
    } else $('[data-proximo]').classList.add('proximo--sem'); // não há próxima saída: liberta o espaço reservado

    var agenda = $('[data-agenda]');
    if (proximos.length) {
      agenda.innerHTML = proximos.map(function (ev, i) {
        var d = lx(ev.data_inicio);
        return '<li class="evento revela' + (i === 0 ? ' evento--proximo' : '') + '">' +
          '<div class="evento__data" aria-hidden="true"><span class="evento__dia">' + dois(d.getDate()) + '</span>' +
          '<span class="evento__mes">' + MESES_CURTOS[d.getMonth()] + ' ' + d.getFullYear() + '</span></div>' +
          '<div class="evento__corpo"><div class="evento__selos">' +
          (i === 0 ? '<span class="evento__selo">A seguir</span>' : '') +
          '<span class="evento__falta">' + faltam(ev) + '</span>' +
          (ev.so_mota
            ? '<span class="selo-acesso selo-acesso--mota" title="Passeio: só participa quem vem de mota">Só de mota</span>'
            : '<span class="selo-acesso" title="Qualquer pessoa pode participar, com ou sem mota">Aberto a todos</span>') +
          '</div><h3 class="evento__titulo">' + esc(ev.titulo) + '</h3>' +
          '<p class="evento__quando"><time datetime="' + esc(ev.data_inicio) + '">' + esc(quando(ev)) + '</time></p>' +
          (ev.descricao ? '<p class="evento__desc">' + quebras(ev.descricao) + '</p>' : '') +
          '<div class="evento__acoes">' +
          '<a class="ligacao" href="' + linkMapa(ev.local) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>' + esc(ev.local) + '</a>' +
          '<a class="ligacao" href="#eventos" data-calendario="' + ev.id + '" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>Guardar no calendário</a>' +
          '</div></div>' +
          '</li>';
      }).join('');
      agenda.hidden = false;
      montarCarrossel(agenda, proximos);
      $('[data-sem-eventos]').hidden = true;
    }
    if (passados.length) {
      PASSADOS = passados;
      desenharPassados();
      $('[data-passados]').hidden = false;
    }
    window.BNdados.eventos = proximos;
  }

  // ---------- "Já aconteceu": estrada com um marco por evento ----------
  var PASSADOS = [];
  function urlImagem(c, w) {
    if (!c) return '';
    return /res\.cloudinary\.com/.test(c) ? c.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_fill,w_' + w + ',h_' + Math.round(w * 0.66) + '/') : c;
  }
  function desenharPassados() {
    var pista = $('[data-estrada-pista]');
    if (!pista || !PASSADOS.length) return;
    $('[data-passados-n]').textContent = '· ' + PASSADOS.length + (PASSADOS.length > 1 ? ' saídas' : ' saída');
    pista.innerHTML = PASSADOS.map(function (ev, i) {
      var album = ALBUNS[ev.id];
      var foto = ev.imagem || (album && album.fotos[0].imagem);
      var ano = lx(ev.data_inicio).getFullYear();
      var nf = album ? album.n : 0;
      var fundoPilha = album && album.fotos[1] ? ';--capa:url(\'' + esc(urlImagem(album.fotos[1].imagem, 400)) + '\')' : '';
      return '<li class="marco' + (album ? ' marco--album' : '') + '" style="--i:' + i + fundoPilha + '">' +
        (album ? '<button type="button" class="marco__abrir" data-album-de="' + ev.id + '" aria-label="Ver as ' + nf + ' fotos de ' + esc(ev.titulo) + '"></button>' : '') +
        '<div class="marco__pilha"><div class="marco__foto">' +
          (foto ? '<img src="' + esc(urlImagem(foto, 600)) + '"' + (RE_NUVEM.test(foto) ? ' srcset="' + esc(urlImagem(foto, 300)) + ' 300w, ' + esc(urlImagem(foto, 600)) + ' 600w" sizes="300px"' : '') + ' alt="' + esc(ev.titulo) + '" loading="lazy" decoding="async">'
                : '<span class="marco__ano" aria-hidden="true">' + ano + '</span>') +
          '<span class="marco__carimbo" aria-hidden="true">Realizado</span>' +
          (album ? '<span class="marco__contador" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>' + nf + '</span>' +
                   '<span class="marco__ver" aria-hidden="true">Ver álbum →</span>' : '') +
        '</div></div>' +
        '<span class="marco__poste" aria-hidden="true"></span>' +
        '<div class="marco__info">' +
          '<span class="marco__data">' + diasEvento(ev) + '</span>' +
          '<h4>' + esc(ev.titulo) + '</h4>' +
          (ev.local ? '<p class="marco__local">' + esc(ev.local) + '</p>' : '') +
          '<div class="marco__fundo"><span class="marco__tipo">' + (ev.so_mota ? 'Passeio de mota' : 'Aberto a todos') + '</span>' +
          (album ? '<span class="marco__fotos" aria-hidden="true">Ver ' + nf + ' foto' + (nf > 1 ? 's' : '') + ' <span>→</span></span>'
                 : (Date.now() - new Date(ev.data_fim || ev.data_inicio).getTime() < 365 * 864e5 ? '<span class="marco__embreve">Fotos em breve</span>' : '')) +
          '</div></div></li>';
    }).join('');
    var marcos = pista.querySelectorAll('.marco');
    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('visto'); obs.unobserve(en.target); } });
      }, { threshold: 0.35 });
      marcos.forEach(function (m) { obs.observe(m); });
    } else marcos.forEach(function (m) { m.classList.add('visto'); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-album-de]');
    if (b) { abrirAlbum(ALBUNS[b.getAttribute('data-album-de')], 0); return; }
    var s = e.target.closest('[data-estrada]');
    if (s) {
      var pista = $('[data-estrada-pista]');
      var passo = (pista.firstElementChild ? pista.firstElementChild.offsetWidth + 20 : 300) * Math.max(1, Math.floor(pista.clientWidth / 320));
      pista.scrollTo({ left: pista.scrollLeft + Number(s.getAttribute('data-estrada')) * passo, behavior: 'smooth' });
    }
  });

  // Galeria: um cartão quadrado por evento (capa = primeira foto); ao clicar abre o álbum
  var ALBUNS = {};
  function resumo(t, n) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    if (t.length <= n) return t;
    return t.slice(0, n).replace(/[\s,.;:!?-]+\S*$/, '') + '…';
  }
  function diasEvento(ev) {
    var a = lx(ev.data_inicio), b = ev.data_fim ? lx(ev.data_fim) : null;
    var ini = a.getDate() + ' ' + MESES_CURTOS[a.getMonth()];
    if (!b || b.toDateString() === a.toDateString()) return ini + ' ' + a.getFullYear();
    if (a.getFullYear() !== b.getFullYear()) return ini + ' ' + a.getFullYear() + ' – ' + b.getDate() + ' ' + MESES_CURTOS[b.getMonth()] + ' ' + b.getFullYear();
    if (a.getMonth() === b.getMonth()) return a.getDate() + ' – ' + b.getDate() + ' ' + MESES_CURTOS[a.getMonth()] + ' ' + a.getFullYear();
    return ini + ' – ' + b.getDate() + ' ' + MESES_CURTOS[b.getMonth()] + ' ' + a.getFullYear();
  }
  // resumos: [{ evento_id, n, fotos: [1.ª, 2.ª], legenda }]; as restantes fotos vêm ao abrir o álbum
  function desenharGaleria(eventos, resumos) {
    var porId = {};
    eventos.forEach(function (e) { porId[e.id] = e; });
    var lista = (resumos || []).filter(function (r) { return porId[r.evento_id] && r.fotos && r.fotos.length; }).map(function (r) {
      return (ALBUNS[r.evento_id] = { ev: porId[r.evento_id], n: r.n, legenda: r.legenda, fotos: r.fotos.map(function (u) { return { imagem: u }; }) });
    });
    if (!lista.length) return;
    lista.sort(function (a, b) { return new Date(b.ev.data_inicio) - new Date(a.ev.data_inicio); });
    var ul = $('[data-galeria]');
    ul.className = 'albuns';
    ul.innerHTML = lista.map(function (a, i) {
      var capa = a.fotos[0], n = a.n;
      var desc = resumo(a.legenda, 110); // legenda da 1.ª foto que tiver legenda
      return '<li class="revela" style="--i:' + (i % 3) + '"><button type="button" class="album" data-album="' + a.ev.id + '" aria-label="Ver as ' + n + ' fotos de ' + esc(a.ev.titulo) + '">' +
        imgGaleria(capa.imagem, 'Fotografias de ' + a.ev.titulo + ', Brigada Noturna') +
        '<span class="album__n">' + n + ' foto' + (n > 1 ? 's' : '') + '</span>' +
        '<span class="album__info"><small>' + diasEvento(a.ev) + '</small>' +
        '<strong>' + esc(a.ev.titulo) + '</strong>' + (desc ? '<span>' + esc(desc) + '</span>' : '') + '</span></button></li>';
    }).join('');
    ul.addEventListener('pointerdown', function (ev) {
      var b = ev.target.closest('[data-album]');
      var a = b && ALBUNS[b.getAttribute('data-album')];
      if (a) preparar(a);
    });
    ul.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-album]');
      if (b) abrirAlbum(ALBUNS[b.getAttribute('data-album')], 0);
    });
    $('#galeria').hidden = false;
    $('#menu a[href="#galeria"]').hidden = false;
    desenharPassados();
  }

  // ---------- Álbum (visor com várias fotos) ----------
  // Pede a lista completa das fotos de um álbum (uma só vez; se falhar, volta a tentar na próxima)
  function completar(album) {
    if (!album.pedido) {
      album.pedido = apiTudo('galeria?select=imagem&evento_id=eq.' + album.ev.id + '&order=ordem.asc,id.asc').then(function (fotos) {
        if (fotos.length) { album.fotos = fotos; album.n = fotos.length; }
        album.completo = true;
      });
      album.pedido.catch(function () { album.pedido = null; });
    }
    return album.pedido;
  }
  // ao tocar no cartão (antes de largar o dedo) já começa a carregar
  function preparar(album) {
    album.fotos.slice(0, 2).forEach(function (f) { preCarregar(fotoAlbum(f.imagem)); });
    if (album.n > album.fotos.length) completar(album).catch(function () {});
  }
  var visorAlbum = null;
  function abrirAlbum(album, inicio) {
    if (!album) return;
    var lenis = window.BNlenis && window.BNlenis();
    if (!visorAlbum) {
      visorAlbum = document.createElement('dialog');
      visorAlbum.className = 'album-visor';
      visorAlbum.innerHTML =
        '<div class="album-visor__topo"><div><strong data-a-titulo></strong><span data-a-contador></span></div>' +
        '<button type="button" class="album-visor__fechar" data-a-fechar aria-label="Fechar">×</button></div>' +
        '<div class="album-visor__palco">' +
        '<button type="button" class="album-visor__seta album-visor__seta--ant" data-a-ant aria-label="Foto anterior">‹</button>' +
        '<img alt="" data-a-img>' +
        '<button type="button" class="album-visor__seta album-visor__seta--seg" data-a-seg aria-label="Foto seguinte">›</button></div>' +
        '<div class="album-visor__minis" data-a-minis></div>';
      document.body.appendChild(visorAlbum);
      visorAlbum.addEventListener('close', function () { var l = window.BNlenis && window.BNlenis(); if (l) l.start(); document.documentElement.classList.remove('com-visor'); });
      visorAlbum.addEventListener('click', function (e) {
        if (e.target === visorAlbum || e.target.closest('[data-a-fechar]')) visorAlbum.close();
        else if (e.target.closest('[data-a-ant]')) mostrar(visorAlbum._i - 1);
        else if (e.target.closest('[data-a-seg]')) mostrar(visorAlbum._i + 1);
        else if (e.target.closest('[data-a-mini]')) mostrar(+e.target.closest('[data-a-mini]').getAttribute('data-a-mini'));
      });
      visorAlbum.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') mostrar(visorAlbum._i - 1);
        if (e.key === 'ArrowRight') mostrar(visorAlbum._i + 1);
      });
      // deslizar o dedo para mudar de foto
      var x0 = null;
      visorAlbum.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      visorAlbum.addEventListener('touchend', function (e) {
        if (x0 == null) return;
        var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 45) mostrar(visorAlbum._i + (dx < 0 ? 1 : -1));
      });
    }
    function mostrar(i) {
      var album = visorAlbum._album, fs = album.fotos, n = album.n;
      if (i < 0 || i >= n) return; // sem voltas: na última foto para, na primeira também
      if (i >= fs.length) { visorAlbum._espera = i; return; } // a lista ainda vem a caminho
      visorAlbum._espera = null;
      var antes = visorAlbum._i;
      visorAlbum._i = i;
      $('[data-a-ant]', visorAlbum).disabled = i === 0;
      $('[data-a-seg]', visorAlbum).disabled = i === n - 1;
      var f = fs[i], img = $('[data-a-img]', visorAlbum);
      img.classList.remove('entrar'); void img.offsetWidth; img.classList.add('entrar');
      var grande = fotoAlbum(f.imagem);
      if (JA_CARREGADAS[grande] === true || !RE_NUVEM.test(f.imagem)) {
        img.src = grande; img.classList.remove('a-focar');
      } else {
        // mostra logo uma versão pequena (carrega num instante) e troca pela grande quando chegar
        img.src = fotoRapida(f.imagem); img.classList.add('a-focar');
        var im = new Image();
        im.onload = function () {
          JA_CARREGADAS[grande] = true;
          if (visorAlbum._i === i && visorAlbum._album === album) { img.src = grande; img.classList.remove('a-focar'); }
        };
        im.src = grande;
      }
      img.alt = 'Foto ' + (i + 1) + ' de ' + visorAlbum._album.ev.titulo;
      $('[data-a-contador]', visorAlbum).textContent = n > 1 ? (i + 1) + ' / ' + n : '';
      marcarAtual(i, antes);
      // pré-carregar as próximas duas e a anterior
      [i + 1, i + 2, i - 1].forEach(function (k) { if (fs[k]) preCarregar(fotoAlbum(fs[k].imagem)); });
    }
    function marcarAtual(i, antes) {
      var minis = $('[data-a-minis]', visorAlbum).children;
      if (minis[antes]) minis[antes].setAttribute('aria-current', 'false');
      if (minis[i]) { minis[i].setAttribute('aria-current', 'true'); minis[i].scrollIntoView({ block: 'nearest', inline: 'center' }); }
    }
    function desenharMinis() {
    $('[data-a-minis]', visorAlbum).innerHTML = album.n > 1 ? album.fotos.map(function (f, k) {
      var src = /res\.cloudinary\.com/.test(f.imagem) ? f.imagem.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_fill,w_160,h_160/') : f.imagem;
      return '<button type="button" data-a-mini="' + k + '" aria-label="Foto ' + (k + 1) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>';
    }).join('') : '';
    }
    visorAlbum._album = album;
    visorAlbum._i = visorAlbum._espera = null;
    $('[data-a-titulo]', visorAlbum).textContent = album.ev.titulo;
    visorAlbum.classList.toggle('album-visor--uma', album.n < 2);
    desenharMinis();
    if (typeof visorAlbum.showModal === 'function') visorAlbum.showModal(); else visorAlbum.setAttribute('open', '');
    document.documentElement.classList.add('com-visor');
    if (lenis) lenis.stop();
    mostrar(inicio || 0);
    if (!album.completo && album.n > album.fotos.length) {
      completar(album).then(function () {
        if (visorAlbum._album !== album || !visorAlbum.open) return;
        desenharMinis();
        var i = visorAlbum._espera != null ? visorAlbum._espera : visorAlbum._i;
        if (i !== visorAlbum._i) mostrar(Math.min(i, album.n - 1)); // carregou em "seguinte" antes de a lista chegar
        else marcarAtual(i);
      }).catch(function () {
        if (visorAlbum._album === album) $('[data-a-contador]', visorAlbum).textContent = 'Sem ligação: não foi possível carregar as outras fotos.';
      });
    }
  }

  function desenharLoja(produtos) {
    if (!produtos.length) return;
    $('[data-produtos]').innerHTML = produtos.map(function (p, i) {
      var preco = p.preco != null ? '<p class="produto__preco">' + Number(p.preco).toFixed(2).replace('.', ',') + ' €</p>' : '';
      return '<li class="produto revela" style="--i:' + (i % 3) + '">' +
        '<div class="produto__fotos' + (p.imagem_verso ? ' produto__fotos--duas' : '') + '">' +
        (p.imagem ? imgProduto(p.imagem, p.nome, 'produto__frente') : '') +
        (p.imagem_verso ? imgProduto(p.imagem_verso, p.nome + ', costas', 'produto__verso') +
          '<button type="button" class="produto__dica" data-virar aria-pressed="false">Ver costas</button>' : '') +
        '</div><div class="produto__info"><h3>' + esc(p.nome) + '</h3>' + preco +
        (p.descricao ? '<p class="produto__desc">' + esc(p.descricao) + '</p>' : '') +
        '<a class="produto__pedir" href="#duvidas" data-pedir="' + esc(p.nome) + '">Pedir informação <span aria-hidden="true">→</span></a>' +
        '</div></li>';
    }).join('');
    $('#loja').hidden = false;
    $('#menu a[href="#loja"]').hidden = false;
  }

  // Perguntas que valem sempre (respostas curtas e factuais: ajudam o Google e a pesquisa com IA)
  var PERGUNTAS_FIXAS = [
    { pergunta: 'Preciso de ter mota para ir aos eventos?', resposta: 'Nos passeios, sim: são só de mota. A concentração e os restantes eventos estão abertos a todos, com ou sem mota.' },
    { pergunta: 'Quando e onde é a concentração motard?', resposta: 'Todos os verões, num fim de semana entre o fim de julho e o início de agosto, no Parque de São Torcato, em Guimarães. A data de cada edição aparece na secção Eventos.' },
    { pergunta: 'Como falo com a Brigada Noturna?', resposta: 'Pelo formulário desta página, pelo email bn.gmotard@gmail.com ou pelo Instagram e Facebook do grupo.' },
  ];
  function jsonLd(id, dados) {
    var s = document.getElementById(id) || document.createElement('script');
    s.type = 'application/ld+json';
    s.id = id;
    s.textContent = JSON.stringify(dados);
    document.head.appendChild(s);
  }
  function desenharPerguntas(lista) {
    lista = PERGUNTAS_FIXAS.concat(lista || []);
    jsonLd('ld-perguntas', { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: lista.map(function (q) {
      return { '@type': 'Question', name: q.pergunta, acceptedAnswer: { '@type': 'Answer', text: q.resposta } };
    }) });
    $('[data-faq]').innerHTML = '<h3>Perguntas frequentes</h3>' + lista.map(function (q) {
      return '<details><summary>' + esc(q.pergunta) + '</summary><p>' + quebras(q.resposta) + '</p></details>';
    }).join('');
    $('[data-faq]').hidden = false;
  }

  // ---------- Guardar no calendário: abre o calendário com o evento e os dias já preenchidos ----------
  function dataGoogle(d) { return new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function opcoesCalendario(e) {
    var fim = e.data_fim || new Date(new Date(e.data_inicio).getTime() + 3 * 3600e3).toISOString();
    var titulo = 'Brigada Noturna: ' + e.titulo;
    var detalhes = (e.descricao ? e.descricao + '\n\n' : '') + 'Mais informação: https://www.brigadanoturna.pt/#eventos';
    var q = function (o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); };
    var google = { nome: 'Google Calendar', url: 'https://calendar.google.com/calendar/render?' + q({ action: 'TEMPLATE', text: titulo, dates: dataGoogle(e.data_inicio) + '/' + dataGoogle(fim), details: detalhes, location: e.local || '', ctz: 'Europe/Lisbon' }), novo: true };
    var apple = { nome: 'iPhone / Apple', url: '/api/calendario?id=' + e.id, novo: false };
    var outlook = { nome: 'Outlook', url: 'https://outlook.live.com/calendar/0/action/compose?' + q({ subject: titulo, startdt: new Date(e.data_inicio).toISOString(), enddt: new Date(fim).toISOString(), location: e.local || '', body: detalhes, path: '/calendar/action/compose', rru: 'addevent' }), novo: true };
    var ficheiro = { nome: 'Outro (ficheiro .ics)', url: '/api/calendario?id=' + e.id, novo: false, ficheiro: true };
    var maca = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
    return maca ? [apple, google, outlook] : [google, apple, outlook, ficheiro];
  }
  var botaoMenuCal = null;
  function fecharMenuCalendario() {
    var m = $('.calendario-menu');
    if (m) m.remove();
    if (botaoMenuCal) { botaoMenuCal.setAttribute('aria-expanded', 'false'); botaoMenuCal = null; }
  }
  // o menu fica por cima de tudo (preso ao ecrã), logo abaixo do botão; se não couber, abre para cima
  function posicionarMenuCal(menu, botao) {
    var r = botao.getBoundingClientRect();
    var w = menu.offsetWidth, h = menu.offsetHeight;
    var esq = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
    var topo = r.bottom + 6;
    if (topo + h > window.innerHeight - 12 && r.top - h - 6 > 12) topo = r.top - h - 6;
    menu.style.left = esq + 'px';
    menu.style.top = topo + 'px';
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-calendario]');
    if (!a) { if (!ev.target.closest('.calendario-menu')) fecharMenuCalendario(); return; }
    ev.preventDefault();
    ev.stopPropagation();
    var aberto = botaoMenuCal === a;
    fecharMenuCalendario();
    if (aberto) return;
    var e = (window.BNdados.eventos || []).filter(function (x) { return String(x.id) === a.getAttribute('data-calendario'); })[0];
    if (!e) return;
    var menu = document.createElement('div');
    menu.className = 'calendario-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = '<p>Adicionar ao calendário</p>' + opcoesCalendario(e).map(function (o) {
      return '<a role="menuitem" href="' + esc(o.url) + '"' + (o.novo ? ' target="_blank" rel="noopener"' : '') + (o.ficheiro ? ' download' : '') + '>' + esc(o.nome) + '</a>';
    }).join('');
    a.setAttribute('aria-expanded', 'true');
    botaoMenuCal = a;
    document.body.appendChild(menu);
    posicionarMenuCal(menu, a);
    menu.addEventListener('click', function (x) { if (x.target.closest('a')) setTimeout(fecharMenuCalendario, 50); });
    if (ev.detail === 0) { var primeiro = $('a', menu); if (primeiro) primeiro.focus({ preventScroll: true }); } // só com teclado
  }, true);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && botaoMenuCal) { var b = botaoMenuCal; fecharMenuCalendario(); b.focus(); }
  });
  window.addEventListener('scroll', function () { if (botaoMenuCal) posicionarMenuCal($('.calendario-menu'), botaoMenuCal); }, { passive: true });
  window.addEventListener('resize', fecharMenuCalendario);

  // ---------- Enviar dúvida ----------
  function enviarDuvida(formData) {
    if (formData.get('website')) return Promise.resolve({ ok: true, mensagem: 'Mensagem enviada.' }); // armadilha anti-robôs
    var assunto = formData.get('assunto');
    var corpo = {
      nome: String(formData.get('nome') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      mensagem: (assunto ? '[' + assunto + '] ' : '') + String(formData.get('mensagem') || '').trim(),
    };
    return api('duvidas', { metodo: 'POST', corpo: JSON.stringify(corpo), cabecalhos: { Prefer: 'return=minimal' } })
      .then(function () { return { ok: true, mensagem: 'Mensagem enviada. Vamos responder para o teu email.' }; })
      .catch(function (e) {
        if (e.codigo === 'P0001') return { ok: false, mensagem: e.message };
        if (e.codigo === '23514') return { ok: false, mensagem: 'Verifica o email e o tamanho da mensagem.' };
        if (e instanceof TypeError) return { ok: false, mensagem: 'Sem ligação. Tenta outra vez daqui a pouco.' };
        return { ok: false, mensagem: 'Não foi possível enviar agora. Tenta mais tarde.' };
      });
  }

  window.BNdados = { enviarDuvida: enviarDuvida, eventos: [] };

  // ---------- Arranque ----------
  function arrancar() {
    window.BNiniciarSite(); // menu, mapa e formulário funcionam logo, sem esperar pelos dados
    var pEventos = api('eventos?select=id,titulo,data_inicio,data_fim,local,descricao,so_mota,imagem&visivel=eq.true&order=data_inicio.desc&limit=300');
    var pedidos = [
      pEventos.then(desenharEventos),
      // só o resumo de cada álbum (capa e número de fotos): as fotos pedem-se ao abrir
      Promise.all([pEventos, api('rpc/albuns')]).then(function (r) { desenharGaleria(r[0], r[1]); }),
      api('produtos?select=nome,descricao,preco,imagem,imagem_verso&visivel=eq.true&order=ordem.asc,id.asc').then(desenharLoja),
      api('rpc/perguntas_frequentes', { metodo: 'POST', corpo: '{}' }).then(desenharPerguntas, function () { desenharPerguntas([]); }),
    ].map(function (p) { return p.catch(function (e) { if (window.console) console.warn('Supabase:', e.message); }); });
    // Arranca as animações das secções quando os dados chegarem (ou ao fim de 4 s, se a ligação estiver lenta)
    var arrancou = false;
    var iniciar = function () { if (!arrancou) { arrancou = true; window.BNcomDados(); } };
    Promise.all(pedidos).then(iniciar);
    setTimeout(iniciar, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
})();
