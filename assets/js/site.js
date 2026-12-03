// Brigada Noturna: site público
// Animações com GSAP + ScrollTrigger e scroll suave com Lenis (em assets/vendor).
// Se as bibliotecas não carregarem, ou se a pessoa pedir menos movimento no sistema,
// o site funciona na mesma, sem animações.
// dados.js chama esta função depois de pôr na página os dados do Supabase.
window.BNiniciarSite = function () {
    'use strict';

    var html = document.documentElement;
    var reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var temGsap = !!(window.gsap && window.ScrollTrigger) && !reduzir;
    var $ = function (s, el) { return (el || document).querySelector(s); };
    var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

    var topo = $('[data-topo]');
    var progresso = $('[data-progresso]');
    var botaoMenu = $('[data-menu-botao]');
    var menuAberto = false;

    // ---------- Scroll suave (Lenis) ----------
    var lenis = null;
    window.BNlenis = function () { return lenis; };
    var ratoFino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!reduzir && ratoFino && window.Lenis) {
        lenis = new window.Lenis({ lerp: 0.14, wheelMultiplier: 1.05 });
        if (temGsap) {
            lenis.on('scroll', window.ScrollTrigger.update);
            window.gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
            window.gsap.ticker.lagSmoothing(0);
        } else {
            (function ciclo(t) { lenis.raf(t); requestAnimationFrame(ciclo); })(0);
        }
    }

    // ---------- Topo: sólido, barra de progresso ----------
    var ultimoY = window.scrollY;
    function aoFazerScroll() {
        var y = window.scrollY;
        var max = document.documentElement.scrollHeight - window.innerHeight;
        topo.classList.toggle('solido', y > 40);
        // O menu fica sempre visível (no PC e no telemóvel)
        if (progresso) progresso.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
        ultimoY = y;
    }
    if (lenis) lenis.on('scroll', aoFazerScroll);
    else window.addEventListener('scroll', aoFazerScroll, { passive: true });
    aoFazerScroll();

    // ---------- Menu do telemóvel ----------
    function abrirMenu() {
        menuAberto = true;
        document.body.classList.add('menu-aberto');
        botaoMenu.setAttribute('aria-expanded', 'true');
        $('.sr', botaoMenu).textContent = 'Fechar menu';
        topo.classList.remove('escondido');
        if (lenis) lenis.stop();
        setTimeout(function () { var a = $('#menu a'); if (a) a.focus({ preventScroll: true }); }, 350);
    }
    function fecharMenu(devolverFoco) {
        if (!menuAberto) return;
        menuAberto = false;
        document.body.classList.remove('menu-aberto');
        botaoMenu.setAttribute('aria-expanded', 'false');
        $('.sr', botaoMenu).textContent = 'Abrir menu';
        if (lenis) lenis.start();
        if (devolverFoco) botaoMenu.focus();
    }
    botaoMenu.addEventListener('click', function () { menuAberto ? fecharMenu() : abrirMenu(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') fecharMenu(true); });
    var mqLargo = window.matchMedia('(min-width: 881px)');
    var aoMudarLargura = function (m) { if (m.matches) fecharMenu(); };
    if (mqLargo.addEventListener) mqLargo.addEventListener('change', aoMudarLargura);
    else if (mqLargo.addListener) mqLargo.addListener(aoMudarLargura);

    // ---------- Navegação animada entre secções ----------
    function suave(t) { // easeInOutExpo
        if (t === 0 || t === 1) return t;
        return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
    }
    function chegou(secao) {
        if (!secao.querySelector('.km')) return;
        secao.classList.remove('chegou');
        void secao.offsetWidth; // reinicia a animação
        secao.classList.add('chegou');
        setTimeout(function () { secao.classList.remove('chegou'); }, 1200);
    }
    // Deslize animado sem Lenis (telemóvel): recalcula o destino a cada frame, porque as
    // imagens que vão carregando mudam a posição das secções, e pára se a pessoa tocar no ecrã.
    var animacaoScroll = 0;
    function deslizar(alvo, fim) {
        cancelAnimationFrame(animacaoScroll);
        var destino = function () { return Math.max(0, Math.min(alvo.getBoundingClientRect().top + window.pageYOffset, document.documentElement.scrollHeight - window.innerHeight)); };
        if (reduzir) { window.scrollTo(0, destino()); fim(); return; }
        var inicio = window.pageYOffset;
        html.style.scrollBehavior = 'auto'; // o CSS tem "smooth", que lutaria com a animação
        var duracao = Math.min(1100, Math.max(550, Math.abs(destino() - inicio) / 3));
        var t0 = null;
        var parar = function () { cancelAnimationFrame(animacaoScroll); limpar(); };
        var limpar = function () { html.style.scrollBehavior = ''; window.removeEventListener('touchstart', parar); window.removeEventListener('wheel', parar); };
        window.addEventListener('touchstart', parar, { passive: true });
        window.addEventListener('wheel', parar, { passive: true });
        (function passo(agora) {
            if (t0 === null) t0 = agora;
            var t = Math.min(1, (agora - t0) / duracao);
            window.scrollTo(0, inicio + (destino() - inicio) * suave(t));
            if (t < 1) animacaoScroll = requestAnimationFrame(passo);
            else { limpar(); fim(); }
        })(performance.now());
    }

    function irPara(id, depois) {
        var alvo = document.getElementById(id);
        if (!alvo) return;
        var fim = function () { chegou(alvo); if (depois) depois(); };
        if (lenis) {
            var distancia = Math.abs(alvo.getBoundingClientRect().top);
            lenis.scrollTo(alvo, {
                offset: 0,
                duration: Math.min(1.4, Math.max(0.7, distancia / 2600)),
                easing: suave,
                onComplete: fim,
            });
        } else {
            deslizar(alvo, fim);
        }
        if (history.replaceState) history.replaceState(null, '', id === 'inicio' ? location.pathname : '#' + id);
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        var id = a.getAttribute('href').slice(1);
        if (!document.getElementById(id)) return;
        ev.preventDefault();
        var depois = a.dataset.pedir ? function () { $('#f-nome').focus({ preventScroll: true }); } : null;
        if (menuAberto) { fecharMenu(); setTimeout(function () { irPara(id, depois); }, 420); }
        else irPara(id, depois);
    });

    // Link ativo no menu
    var ligacoes = $$('#menu a[href^="#"]');
    if ('IntersectionObserver' in window) {
        var obsSecao = new IntersectionObserver(function (entradas) {
            entradas.forEach(function (en) {
                if (!en.isIntersecting) return;
                ligacoes.forEach(function (a) { a.classList.toggle('ativo', a.getAttribute('href') === '#' + en.target.id); });
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        $$('main section[id]').forEach(function (s) { obsSecao.observe(s); });
    }

    // ---------- Mapa: só carrega o Google Maps quando a pessoa pede ----------
    var mapa = $('[data-mapa]');
    if (mapa) {
        $('[data-mapa-abrir]', mapa).addEventListener('click', function () {
            var iframe = document.createElement('iframe');
            iframe.src = mapa.getAttribute('data-mapa');
            iframe.title = 'Mapa do Parque de São Torcato';
            iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
            iframe.setAttribute('allowfullscreen', '');
            mapa.appendChild(iframe);
            mapa.classList.add('carregado');
        });
    }

    // ---------- Visor de fotografias ----------
    var visor = $('[data-visor]');
    if (visor && typeof visor.showModal === 'function') {
        var img = $('[data-visor-img]', visor);
        var legenda = $('[data-visor-legenda]', visor);
        $$('[data-foto]').forEach(function (b) {
            b.addEventListener('click', function () {
                img.src = b.dataset.foto;
                img.alt = b.dataset.legenda || 'Fotografia da Brigada Noturna';
                legenda.textContent = b.dataset.legenda || '';
                visor.showModal();
                if (lenis) lenis.stop();
            });
        });
        visor.addEventListener('close', function () { if (lenis) lenis.start(); });
        $('[data-visor-fechar]', visor).addEventListener('click', function () { visor.close(); });
        visor.addEventListener('click', function (ev) { if (ev.target === visor) visor.close(); });
    } else {
        $$('[data-foto]').forEach(function (b) {
            b.addEventListener('click', function () { window.open(b.dataset.foto, '_blank'); });
        });
    }

    // ---------- Loja: alternar frente / costas ----------
    function virar(produto) {
        var costas = produto.classList.toggle('a-ver-costas');
        var botao = $('[data-virar]', produto);
        if (botao) {
            botao.textContent = costas ? 'Ver frente' : 'Ver costas';
            botao.setAttribute('aria-pressed', String(costas));
        }
    }
    $$('.produto__fotos--duas').forEach(function (fotos) {
        fotos.addEventListener('click', function () { virar(fotos.closest('.produto')); });
    });

    // ---------- Loja: "Pedir informação" escreve a mensagem ----------
    var form = $('[data-formulario]');
    var mensagem = $('#f-mensagem');
    $$('[data-pedir]').forEach(function (a) {
        a.addEventListener('click', function () {
            mensagem.value = 'Olá! Gostava de saber mais sobre: ' + a.dataset.pedir + '.\nTamanho/cor: ';
        });
    });

    // ---------- Formulário de dúvidas ----------
    if (form && window.fetch) {
        var estado = $('[data-estado]', form);
        var enviar = $('[data-enviar]', form);
        form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            var invalido = null;
            $$('[required]', form).forEach(function (campo) {
                var ok = campo.checkValidity();
                campo.setAttribute('aria-invalid', ok ? 'false' : 'true');
                if (!ok && !invalido) invalido = campo;
            });
            if (invalido) {
                estado.className = 'formulario__estado erro';
                estado.textContent = invalido.type === 'email' && invalido.value ? 'Esse email não parece válido.' : 'Preenche o nome, o email e a mensagem.';
                invalido.focus();
                if (temGsap) window.gsap.fromTo(invalido, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
                return;
            }
            enviar.disabled = true;
            enviar.textContent = 'A enviar…';
            estado.className = 'formulario__estado';
            estado.textContent = '';
            window.BNdados.enviarDuvida(new FormData(form))
                .then(function (res) {
                    estado.className = 'formulario__estado' + (res.ok ? '' : ' erro');
                    estado.textContent = res.mensagem;
                    if (res.ok) {
                        form.reset();
                        if (temGsap) window.gsap.from(estado, { y: 12, autoAlpha: 0, duration: 0.6, ease: 'power3.out' });
                    }
                })
                .catch(function () {
                    estado.className = 'formulario__estado erro';
                    estado.textContent = 'Sem ligação. Tenta outra vez daqui a pouco.';
                })
                .finally(function () {
                    enviar.disabled = false;
                    enviar.textContent = 'Enviar mensagem';
                });
        });
    }

    // ---------- Animações ----------
    if (!temGsap) {
        html.classList.remove('js-anim');
        return;
    }
    var gsap = window.gsap;
    var ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    // não recalcular tudo quando a barra do navegador do telemóvel aparece/desaparece
    ST.config({ ignoreMobileResize: true });

    // Divide um título em letras (hero) ou palavras (secções), cada uma com máscara
    function dividirLetras(el) {
        var tmp = document.createElement('div');
        var extra = el.querySelector('.so-leitor'); // texto só para o Google/leitores de ecrã: fica de fora das letras
        if (extra) el.removeChild(extra);
        var linhas = el.innerHTML.split(/<br\s*\/?>/i).map(function (parte) { tmp.innerHTML = parte; return tmp.textContent.trim(); });
        el.setAttribute('aria-label', linhas.join(' '));
        el.innerHTML = linhas.map(function (linha) {
            return '<span class="linha-mascara" aria-hidden="true">' + linha.split('').map(function (c) {
                return '<span class="letra">' + (c === ' ' ? '&nbsp;' : c.replace(/&/g, '&amp;').replace(/</g, '&lt;')) + '</span>';
            }).join('') + '</span>';
        }).join('');
        if (extra) { el.appendChild(extra); el.setAttribute('aria-label', linhas.join(' ') + extra.textContent); }
        return $$('.letra', el);
    }
    function dividirPalavras(el) {
        var texto = el.textContent.trim();
        el.setAttribute('aria-label', texto);
        el.innerHTML = texto.split(/\s+/).map(function (p) {
            return '<span class="linha-mascara" style="display:inline-block" aria-hidden="true"><span class="palavra">' +
                p.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span></span>';
        }).join(' ');
        return $$('.palavra', el);
    }

    // Hero: a foto aproxima-se, o nome entra letra a letra
    var letras = dividirLetras($('.hero__titulo'));
    var intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
    intro
        .from('.hero__foto', { scale: 1.12, autoAlpha: 0, duration: 1.6, ease: 'power3.out' }, 0)
        .from('.hero .etiqueta', { autoAlpha: 0, x: -24, duration: 0.8 }, 0.2)
        .from(letras, { yPercent: 115, rotate: 6, duration: 1, stagger: 0.028 }, 0.25)
        .from(['.hero__slogan', '.hero__intro'], { autoAlpha: 0, y: 18, duration: 0.8, stagger: 0.08 }, 0.65)
        .from('.proximo', { autoAlpha: 0, x: 40, duration: 0.85 }, 0.8)
        .from('.estrada', { autoAlpha: 0, scaleY: 0, transformOrigin: 'top', duration: 0.7 }, 1.05);
    gsap.set('.hero__titulo, .hero__slogan, .hero__intro, .hero .etiqueta', { visibility: 'visible' });
    html.classList.remove('js-anim');

    // Hero ao descer: a foto fica para trás (parallax) e o texto afasta-se
    gsap.to('.hero__foto', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__conteudo', { y: -90, autoAlpha: 0.1, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 20%', scrub: true } });

    // O emblema (um pneu) roda com o scroll
    gsap.to('.marca img', { rotate: 720, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.6 } });

    // Marcos de km abrem como uma placa; títulos sobem palavra a palavra
    $$('.secao .km').forEach(function (k) {
        gsap.from(k, { clipPath: 'inset(0 100% 0 0)', duration: 0.6, ease: 'power3.inOut', scrollTrigger: { trigger: k, start: 'top 92%', once: true } });
    });
    $$('.secao .titulo').forEach(function (t) {
        gsap.from(dividirPalavras(t), { yPercent: 110, duration: 0.85, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: t, start: 'top 92%', once: true } });
    });

    // Grupos: aparecem em cascata quando entram no ecrã
    function grupo(seletor, de, para, extra) {
        var els = $$(seletor);
        if (!els.length) return;
        gsap.set(els, de);
        ST.batch(els, {
            start: 'top 95%',
            once: true,
            onEnter: function (lote) {
                gsap.to(lote, Object.assign({ duration: 0.8, ease: 'expo.out', stagger: 0.07, overwrite: true }, para));
                if (extra) extra(lote);
            },
        });
    }
    grupo('.pilar', { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0 });
    grupo('.evento', { autoAlpha: 0, x: 48 }, { autoAlpha: 1, x: 0, stagger: 0.09 }, function (lote) {
        gsap.from(lote.map(function (e) { return $('.evento__dia', e); }), { scale: 0.6, transformOrigin: '0% 100%', duration: 0.8, ease: 'back.out(1.8)', stagger: 0.09, delay: 0.08 });
    });
    grupo('.albuns li', { autoAlpha: 0, clipPath: 'inset(8% 8% 8% 8% round 14px)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0% round 14px)', duration: 0.9, stagger: 0.07 }, function (lote) {
        gsap.fromTo(lote.map(function (li) { return $('img', li); }), { scale: 1.15 }, { scale: 1, duration: 1.1, ease: 'expo.out', stagger: 0.07, clearProps: 'transform' });
    });
    grupo('.produto', { autoAlpha: 0, y: 44 }, { autoAlpha: 1, y: 0, stagger: 0.08, clearProps: 'transform' });
    grupo('.vazio, .faq, .passados:not(.com-viagem) .passados__cabeca', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0 });

    // ---------- "Já aconteceu" em 3D: viagem noturna pela estrada ----------
    // A secção fica presa ao ecrã e o scroll faz-nos avançar pela estrada; cada evento é uma placa
    // na berma, que vem do nevoeiro, acende quando passamos e leva o carimbo "Realizado".
    function montarViagem() {
        var bloco = $('[data-passados]');
        if (!bloco || bloco.hidden || bloco.querySelector('.viagem')) return false;
        var marcos = $$('.percurso .marco', bloco);
        if (marcos.length < 2 || !(window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d'))) return false;

        var estreito = window.innerWidth < 700;
        var GAP = estreito ? 620 : 760;          // distância entre placas
        var LADO = estreito ? 150 : 420;         // afastamento da placa ao centro da estrada
        var n = marcos.length;
        var fundo = (n + 2) * GAP;

        var v = document.createElement('div');
        v.className = 'viagem';
        var placas = marcos.map(function (m, i) {
            var lado = i % 2 ? 1 : -1;
            return '<div class="placa" data-i="' + i + '" style="--x:' + (lado * LADO) + 'px;--z:' + (-(i + 1) * GAP) + 'px;--ry:' + (lado * -14) + 'deg">' +
                '<div class="placa__cartao">' + m.innerHTML.replace('<span class="marco__poste" aria-hidden="true"></span>', '') + '</div>' +
                '<span class="placa__poste" aria-hidden="true"></span></div>';
        }).join('');
        var candeeiros = '';
        for (var k = 0; k * GAP / 2 < fundo; k++) {
            candeeiros += '<span class="candeeiro" style="--x:' + ((k % 2 ? 1 : -1) * (LADO + (estreito ? 70 : 150))) + 'px;--z:' + (-k * GAP / 2 - GAP / 4) + 'px"></span>';
        }
        v.innerHTML =
            '<div class="viagem__ceu" aria-hidden="true"></div>' +
            '<div class="viagem__cena"><div class="viagem__mundo">' +
            '<div class="viagem__estrada" style="--fundo:' + fundo + 'px" aria-hidden="true"></div>' +
            candeeiros + placas + '</div></div>' +
            '<div class="viagem__nevoeiro" aria-hidden="true"></div>' +
            '<div class="viagem__hud"><div><span class="viagem__rotulo">Já aconteceu</span>' +
            '<strong class="viagem__km">KM <span data-km>000</span></strong></div>' +
            '<span class="viagem__dica">Continua a descer para percorrer a estrada</span></div>';
        bloco.appendChild(v);
        bloco.classList.add('com-viagem');
        function larguraTotal() {
            v.style.marginLeft = '0px';
            v.style.width = '';
            var r = v.getBoundingClientRect();
            v.style.marginLeft = (-r.left) + 'px';
            v.style.width = document.documentElement.clientWidth + 'px';
        }
        larguraTotal();
        ST.addEventListener('refreshInit', larguraTotal);

        var mundo = $('.viagem__mundo', v);
        var els = $$('.placa', v);
        var km = $('[data-km]', v);
        var dica = $('.viagem__dica', v);
        var fim = n * GAP + 380;
        var anterior = -1;
        function aplicar(p) {
            var cam = p * fim;
            mundo.style.transform = 'translate3d(0,0,' + cam.toFixed(1) + 'px)';
            km.textContent = String(Math.round(p * n * 12)).padStart(3, '0');
            dica.style.opacity = p > 0.04 ? 0 : 1;
            els.forEach(function (el, i) {
                var z = -(i + 1) * GAP + cam;                 // distância da placa à câmara
                var o = z < -3400 ? 0 : z < -2300 ? (z + 3400) / 1100 : z > 260 ? 0 : z > 40 ? 1 - (z - 40) / 220 : 1;
                el.style.opacity = o.toFixed(3);
                el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
                var perto = z > -1150 && z < 120;
                if (perto !== el._perto) { el._perto = perto; el.classList.toggle('acesa', perto); }
            });
            if (p !== anterior) anterior = p;
        }
        aplicar(0);
        var estado = { p: 0 };
        gsap.to(estado, {
            p: 1, ease: 'none',
            onUpdate: function () { aplicar(estado.p); },
            scrollTrigger: { trigger: v, start: 'top top', end: '+=' + Math.round(n * (estreito ? 55 : 65)) + '%', pin: true, scrub: 0.7, anticipatePin: 1 },
        });
        return true;
    }
    var comViagem = montarViagem();
    if (!comViagem) grupo('.marco', { autoAlpha: 0, y: 40, rotate: 1.5 }, { autoAlpha: 1, y: 0, rotate: 0, stagger: 0.08, clearProps: 'transform' });
    grupo('.sobre__texto, .loja__nota, .duvidas__intro, .local__texto > :not(.km):not(.titulo)', { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, stagger: 0.05 });
    grupo('.local__mapa', { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.9 });
    grupo('.formulario', { autoAlpha: 0, y: 32 }, { autoAlpha: 1, y: 0 }, function (lote) {
        gsap.from($$('.campo, .botao', lote[0]), { autoAlpha: 0, y: 12, duration: 0.6, ease: 'power3.out', stagger: 0.05, delay: 0.1 });
    });
    grupo('.rodape__marca, .rodape__links li', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, stagger: 0.07 }, function (lote) {
        var logo = $('.rodape__marca img');
        if (lote.indexOf(logo.closest('.rodape__marca')) !== -1) gsap.from(logo, { rotate: -270, duration: 1.1, ease: 'expo.out' });
    });

    // As imagens mudam a altura da página quando carregam
    window.addEventListener('load', function () { ST.refresh(); });

    // Se a página abrir num endereço com #secção, vai lá com animação
    if (location.hash.length > 1 && document.getElementById(location.hash.slice(1))) {
        var id = location.hash.slice(1);
        window.scrollTo(0, 0);
        setTimeout(function () { irPara(id); }, 500);
    }
};
