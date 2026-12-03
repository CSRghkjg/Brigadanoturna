<?php
declare(strict_types=1);

require __DIR__ . '/includes/bootstrap.php';
$T = require __DIR__ . '/includes/conteudo.php';

$proximos = $passados = $galeria = $produtos = $faq = [];
try {
    $proximos = db()->query("SELECT * FROM eventos WHERE visivel = 1 AND COALESCE(data_fim, data_inicio) >= NOW() - INTERVAL 6 HOUR ORDER BY data_inicio LIMIT 12")->fetchAll();
    $passados = db()->query("SELECT * FROM eventos WHERE visivel = 1 AND COALESCE(data_fim, data_inicio) < NOW() - INTERVAL 6 HOUR ORDER BY data_inicio DESC LIMIT 8")->fetchAll();
    $galeria = db()->query("SELECT * FROM galeria ORDER BY ordem, id DESC LIMIT 24")->fetchAll();
    $produtos = db()->query("SELECT * FROM produtos WHERE visivel = 1 ORDER BY ordem, id")->fetchAll();
    $faq = db()->query("SELECT mensagem, resposta FROM duvidas WHERE publicar_faq = 1 AND estado = 'respondida' AND resposta IS NOT NULL ORDER BY respondida_em DESC LIMIT 10")->fetchAll();
} catch (Throwable $erro) {
    error_log('Site: ' . $erro->getMessage());
}

$proximo = $proximos[0] ?? null;
$csrf = tokenCsrf();
$estadoContacto = $_GET['contacto'] ?? '';

function hora(string $data): string
{
    return date('H:i', strtotime($data));
}
/** "Sexta, 31 de julho · 18:00 → domingo, 2 de agosto · 11:00" (ou só o início, se for no mesmo dia). */
function quando(array $ev): string
{
    $ini = strtotime($ev['data_inicio']);
    $dia = fn (int $t): string => DIAS_SEMANA[(int) date('w', $t)] . ', ' . date('j', $t) . ' de ' . MESES[(int) date('n', $t)];
    $texto = ucfirst($dia($ini)) . ' de ' . date('Y', $ini) . ' · ' . date('H:i', $ini);
    if (!empty($ev['data_fim'])) {
        $fim = strtotime($ev['data_fim']);
        $texto = date('Y-m-d', $fim) === date('Y-m-d', $ini)
            ? $texto . ' às ' . date('H:i', $fim)
            : ucfirst($dia($ini)) . ' · ' . date('H:i', $ini) . ' → ' . $dia($fim) . ' · ' . date('H:i', $fim);
    }
    return $texto;
}
/**
 * Imagem de produto. Para as fotos da loja que têm versões preparadas (WebP em 600/900/1200 px)
 * devolve um <picture>: o navegador escolhe o formato e o tamanho certos para o ecrã.
 * Fotos carregadas pela app (só um ficheiro) saem como <img> normal.
 */
function imgProduto(string $caminho, string $alt, string $classe = ''): string
{
    $base = preg_replace('/\.jpg$/', '', $caminho);
    $classeAttr = $classe ? ' class="' . e($classe) . '"' : '';
    $comum = ' alt="' . e($alt) . '" width="1200" height="1500" loading="lazy" decoding="async"';
    if ($base === $caminho || !is_file(__DIR__ . '/' . $base . '-600.webp')) {
        return '<img' . $classeAttr . ' src="' . e($caminho) . '"' . $comum . '>';
    }
    $tamanhos = '(max-width: 600px) 92vw, (max-width: 1040px) 46vw, 380px';
    $webp = [];
    foreach ([600, 900, 1200] as $l) {
        $webp[] = e("$base-$l.webp") . " {$l}w";
    }
    return '<picture><source type="image/webp" srcset="' . implode(', ', $webp) . '" sizes="' . $tamanhos . '">'
        . '<img' . $classeAttr . ' src="' . e("$base-600.jpg") . '" srcset="' . e("$base-600.jpg") . ' 600w, ' . e($caminho) . ' 1200w" sizes="' . $tamanhos . '"' . $comum . '></picture>';
}
function linkMapa(string $local): string
{
    return 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode($local);
}
?>
<!doctype html>
<html lang="pt-PT">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Brigada Noturna · Grupo Motard de Guimarães</title>
    <meta name="description" content="<?= e($T['intro']) ?>">
    <meta name="theme-color" content="#0c0c0d">
    <meta property="og:title" content="Brigada Noturna · Grupo Motard de Guimarães">
    <meta property="og:description" content="<?= e($T['intro']) ?>">
    <meta property="og:image" content="assets/img/hero-1280.jpg">
    <link rel="icon" href="assets/img/favicon.png" type="image/png">
    <link rel="apple-touch-icon" href="app/icons/apple-touch-icon.png">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600&family=Big+Shoulders+Display:wght@700;800;900&display=swap" rel="stylesheet">
    <link rel="preload" as="image" type="image/webp" href="assets/img/hero-1280.webp" imagesrcset="assets/img/hero-768.webp 768w, assets/img/hero-1280.webp 1280w, assets/img/hero-2048.webp 2048w" imagesizes="100vw" fetchpriority="high">
    <link rel="stylesheet" href="assets/css/site.css?v=6">
    <script>
        // Prepara as animações de entrada antes de a página aparecer.
        // Se o JavaScript falhar, tudo fica visível ao fim de 3 segundos.
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.documentElement.classList.add('js-anim');
            setTimeout(function () { document.documentElement.classList.remove('js-anim'); }, 3000);
        }
    </script>
</head>
<body>
<a class="saltar" href="#conteudo">Saltar para o conteúdo</a>

<header class="topo" data-topo>
    <div class="topo__dentro">
        <a class="marca" href="#inicio" aria-label="Brigada Noturna, início">
            <picture><source type="image/webp" srcset="assets/img/logo-96.webp"><img src="assets/img/logo-96.png" alt="" width="44" height="44"></picture>
            <span>Brigada<br>Noturna</span>
        </a>
        <nav class="menu" id="menu" aria-label="Principal">
            <?php $n = 0; ?>
            <a href="#sobre" style="--i:<?= $n++ ?>">Sobre</a>
            <a href="#eventos" style="--i:<?= $n++ ?>">Eventos</a>
            <?php if ($galeria): ?><a href="#galeria" style="--i:<?= $n++ ?>">Galeria</a><?php endif; ?>
            <?php if ($produtos): ?><a href="#loja" style="--i:<?= $n++ ?>">Loja</a><?php endif; ?>
            <a href="#local" style="--i:<?= $n++ ?>">Onde estamos</a>
            <a href="#duvidas" class="menu__cta" style="--i:<?= $n++ ?>">Fala connosco</a>
        </nav>
        <button class="menu-botao" type="button" aria-expanded="false" aria-controls="menu" data-menu-botao>
            <span class="menu-botao__linhas" aria-hidden="true"></span>
            <span class="sr">Abrir menu</span>
        </button>
    </div>
    <span class="progresso" data-progresso aria-hidden="true"></span>
</header>

<main id="conteudo">

    <!-- INÍCIO -->
    <section class="hero" id="inicio">
        <picture>
            <source type="image/webp" srcset="assets/img/hero-768.webp 768w, assets/img/hero-1280.webp 1280w, assets/img/hero-2048.webp 2048w" sizes="100vw">
            <img class="hero__foto"
             src="assets/img/hero-1280.jpg"
             srcset="assets/img/hero-768.jpg 768w, assets/img/hero-1280.jpg 1280w, assets/img/hero-2048.jpg 2048w"
             sizes="100vw" alt="Motas alinhadas à noite em frente ao Santuário de São Torcato, durante a concentração" fetchpriority="high" decoding="async">
        </picture>
        <div class="hero__sombra" aria-hidden="true"></div>
        <div class="hero__conteudo">
            <p class="etiqueta entra" style="--i:0">Grupo Motard · Guimarães</p>
            <h1 class="hero__titulo entra" style="--i:1">Brigada<br>Noturna</h1>
            <p class="hero__slogan entra" style="--i:2"><?= e($T['slogan']) ?></p>
            <p class="hero__intro entra" style="--i:3"><?= e($T['intro']) ?></p>
        </div>
        <?php if ($proximo): ?>
        <a class="proximo entra" style="--i:4" href="#eventos">
            <span class="proximo__rotulo"><span class="ponto" aria-hidden="true"></span>Próxima saída</span>
            <span class="proximo__titulo"><?= e($proximo['titulo']) ?></span>
            <span class="proximo__info">
                <?= date('j', strtotime($proximo['data_inicio'])) ?> <?= MESES_CURTOS[(int) date('n', strtotime($proximo['data_inicio']))] ?>
                · <?= hora($proximo['data_inicio']) ?> · <?= e($proximo['local']) ?>
            </span>
            <span class="proximo__acesso"><?= !empty($proximo['so_mota']) ? 'Passeio: só de mota' : 'Aberto a todos, com ou sem mota' ?></span>
        </a>
        <?php endif; ?>
        <div class="estrada" aria-hidden="true"></div>
    </section>

    <!-- SOBRE -->
    <section class="secao" id="sobre">
        <div class="contentor">
            <p class="km revela">Km 01 <span>Quem somos</span></p>
            <div class="sobre">
                <h2 class="titulo revela"><?= e($T['sobre_titulo']) ?></h2>
                <div class="sobre__texto revela">
                    <?php foreach ($T['sobre'] as $paragrafo): ?>
                        <p><?= e($paragrafo) ?></p>
                    <?php endforeach; ?>
                </div>
            </div>
            <ul class="pilares">
                <?php foreach ($T['pilares'] as $n => $pilar): ?>
                <li class="pilar revela" style="--i:<?= $n ?>">
                    <span class="pilar__n" aria-hidden="true">0<?= $n + 1 ?></span>
                    <h3><?= e($pilar['titulo']) ?></h3>
                    <p><?= e($pilar['texto']) ?></p>
                </li>
                <?php endforeach; ?>
            </ul>
        </div>
    </section>

    <!-- EVENTOS -->
    <section class="secao secao--escura" id="eventos">
        <div class="contentor">
            <p class="km revela">Km 02 <span>Agenda</span></p>
            <h2 class="titulo revela">Próximos eventos</h2>

            <?php if ($proximos): ?>
            <ol class="agenda">
                <?php foreach ($proximos as $i => $ev): $t = strtotime($ev['data_inicio']); ?>
                <li class="evento revela<?= $i === 0 ? ' evento--proximo' : '' ?>">
                    <div class="evento__data" aria-hidden="true">
                        <span class="evento__dia"><?= date('d', $t) ?></span>
                        <span class="evento__mes"><?= MESES_CURTOS[(int) date('n', $t)] ?> <?= date('Y', $t) ?></span>
                    </div>
                    <div class="evento__corpo">
                        <div class="evento__selos">
                            <?php if ($i === 0): ?><span class="evento__selo">A seguir</span><?php endif; ?>
                            <?php if (!empty($ev['so_mota'])): ?>
                                <span class="selo-acesso selo-acesso--mota" title="Passeio: só participa quem vem de mota">Só de mota</span>
                            <?php else: ?>
                                <span class="selo-acesso" title="Qualquer pessoa pode participar, com ou sem mota">Aberto a todos</span>
                            <?php endif; ?>
                        </div>
                        <h3 class="evento__titulo"><?= e($ev['titulo']) ?></h3>
                        <p class="evento__quando">
                            <time datetime="<?= date('c', $t) ?>"><?= e(quando($ev)) ?></time>
                        </p>
                        <?php if (!empty($ev['descricao'])): ?><p class="evento__desc"><?= nl2br(e($ev['descricao'])) ?></p><?php endif; ?>
                        <div class="evento__acoes">
                            <a class="ligacao" href="<?= e(linkMapa($ev['local'])) ?>" target="_blank" rel="noopener">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>
                                <?= e($ev['local']) ?>
                            </a>
                            <a class="ligacao" href="api/evento-ics.php?id=<?= (int) $ev['id'] ?>">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
                                Guardar no calendário
                            </a>
                        </div>
                    </div>
                    <?php if (!empty($ev['imagem'])): ?>
                        <img class="evento__img" src="<?= e($ev['imagem']) ?>" alt="" loading="lazy">
                    <?php endif; ?>
                </li>
                <?php endforeach; ?>
            </ol>
            <?php else: ?>
            <div class="vazio revela">
                <p>Ainda não há saídas marcadas.</p>
                <p>Anunciamos primeiro no <a href="<?= e(config('grupo.instagram')) ?>" target="_blank" rel="noopener">Instagram</a> e no <a href="<?= e(config('grupo.facebook')) ?>" target="_blank" rel="noopener">Facebook</a>.</p>
            </div>
            <?php endif; ?>

            <?php if ($passados): ?>
            <div class="passados revela">
                <h3>Já aconteceu</h3>
                <ul>
                    <?php foreach ($passados as $ev): $t = strtotime($ev['data_inicio']); ?>
                        <li><span><?= date('d', $t) ?> <?= MESES_CURTOS[(int) date('n', $t)] ?> <?= date('Y', $t) ?></span> <?= e($ev['titulo']) ?></li>
                    <?php endforeach; ?>
                </ul>
            </div>
            <?php endif; ?>
        </div>
    </section>

    <?php if ($galeria): ?>
    <!-- GALERIA -->
    <section class="secao" id="galeria">
        <div class="contentor">
            <p class="km revela">Km 03 <span>Galeria</span></p>
            <h2 class="titulo revela">Da estrada</h2>
            <ul class="galeria galeria--<?= min(count($galeria), 5) ?>">
                <?php foreach ($galeria as $i => $foto): ?>
                <li class="revela" style="--i:<?= $i % 4 ?>">
                    <button type="button" class="galeria__foto" data-foto="<?= e($foto['imagem']) ?>" data-legenda="<?= e($foto['legenda']) ?>">
                        <?php $webp = preg_replace('/\.jpg$/', '.webp', $foto['imagem']); ?>
                        <?php if ($webp !== $foto['imagem'] && is_file(__DIR__ . '/' . $webp)): ?><picture><source type="image/webp" srcset="<?= e($webp) ?>"><?php endif; ?>
                        <img src="<?= e($foto['imagem']) ?>" alt="<?= e($foto['legenda'] ?: 'Fotografia da Brigada Noturna') ?>" loading="lazy" decoding="async">
                        <?php if ($webp !== $foto['imagem'] && is_file(__DIR__ . '/' . $webp)): ?></picture><?php endif; ?>
                        <?php if ($foto['legenda']): ?><span class="galeria__legenda"><?= e($foto['legenda']) ?></span><?php endif; ?>
                    </button>
                </li>
                <?php endforeach; ?>
            </ul>
        </div>
    </section>
    <?php endif; ?>

    <?php if ($produtos): ?>
    <!-- LOJA -->
    <section class="secao secao--escura" id="loja">
        <div class="contentor">
            <p class="km revela">Km 04 <span>Material oficial</span></p>
            <div class="loja__cabeca">
                <h2 class="titulo revela">Veste as cores</h2>
                <p class="loja__nota revela"><?= e($T['loja_nota']) ?></p>
            </div>
            <ul class="produtos">
                <?php foreach ($produtos as $i => $p): ?>
                <li class="produto revela" style="--i:<?= $i % 3 ?>">
                    <div class="produto__fotos<?= $p['imagem_verso'] ? ' produto__fotos--duas' : '' ?>">
                        <?php if ($p['imagem']): ?>
                            <?= imgProduto($p['imagem'], $p['nome'], 'produto__frente') ?>
                        <?php endif; ?>
                        <?php if ($p['imagem_verso']): ?>
                            <?= imgProduto($p['imagem_verso'], $p['nome'] . ', costas', 'produto__verso') ?>
                            <button type="button" class="produto__dica" data-virar aria-pressed="false">Ver costas</button>
                        <?php endif; ?>
                    </div>
                    <div class="produto__info">
                        <h3><?= e($p['nome']) ?></h3>
                        <?php if ($p['preco'] !== null): ?><p class="produto__preco"><?= number_format((float) $p['preco'], 2, ',', ' ') ?> €</p><?php endif; ?>
                        <?php if ($p['descricao']): ?><p class="produto__desc"><?= e($p['descricao']) ?></p><?php endif; ?>
                        <a class="produto__pedir" href="#duvidas" data-pedir="<?= e($p['nome']) ?>">Pedir informação <span aria-hidden="true">→</span></a>
                    </div>
                </li>
                <?php endforeach; ?>
            </ul>
        </div>
    </section>
    <?php endif; ?>

    <!-- LOCAL -->
    <section class="secao" id="local">
        <div class="contentor local">
            <div class="local__texto">
                <p class="km revela">Km 05 <span>Onde estamos</span></p>
                <h2 class="titulo revela"><?= e($T['local_titulo']) ?></h2>
                <p class="revela"><?= e($T['local_texto']) ?></p>
                <p class="local__morada revela"><?= e($T['local_morada']) ?></p>
                <a class="botao botao--contorno revela" href="<?= e($T['local_link']) ?>" target="_blank" rel="noopener">Abrir no Google Maps</a>
            </div>
            <div class="local__mapa revela" data-mapa="<?= e($T['local_mapa']) ?>">
                <picture>
                    <source type="image/webp" srcset="assets/img/hero-768.webp">
                    <img class="mapa__fundo" src="assets/img/hero-768.jpg" alt="" loading="lazy" decoding="async">
                </picture>
                <button type="button" class="mapa__botao" data-mapa-abrir>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>
                    Ver mapa interativo
                </button>
                <p class="mapa__nota">O mapa do Google só carrega quando tocas no botão.</p>
            </div>
        </div>
    </section>

    <!-- DÚVIDAS -->
    <section class="secao secao--escura" id="duvidas">
        <div class="contentor duvidas">
            <div>
                <p class="km revela">Km 06 <span>Dúvidas</span></p>
                <h2 class="titulo revela">Fala connosco</h2>
                <p class="revela duvidas__intro">Queres vir a um passeio, encomendar material ou saber mais sobre a concentração? Escreve-nos e respondemos para o teu email.</p>

                <?php if ($faq): ?>
                <div class="faq revela">
                    <h3>Perguntas frequentes</h3>
                    <?php foreach ($faq as $q): ?>
                    <details>
                        <summary><?= e($q['mensagem']) ?></summary>
                        <p><?= nl2br(e($q['resposta'])) ?></p>
                    </details>
                    <?php endforeach; ?>
                </div>
                <?php endif; ?>
            </div>

            <form class="formulario revela" method="post" action="api/contacto.php" data-formulario novalidate>
                <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
                <div class="armadilha" aria-hidden="true">
                    <label>Não preencher <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
                </div>
                <div class="campo">
                    <label for="f-nome">Nome</label>
                    <input id="f-nome" name="nome" type="text" autocomplete="name" required maxlength="100">
                </div>
                <div class="campo">
                    <label for="f-email">Email</label>
                    <input id="f-email" name="email" type="email" autocomplete="email" required maxlength="150" spellcheck="false">
                </div>
                <div class="campo">
                    <label for="f-mensagem">Mensagem</label>
                    <textarea id="f-mensagem" name="mensagem" rows="5" required maxlength="3000"></textarea>
                </div>
                <button class="botao" type="submit" data-enviar>Enviar mensagem</button>
                <p class="formulario__estado<?= $estadoContacto === 'erro' ? ' erro' : '' ?>" role="status" aria-live="polite" data-estado><?php
                    if ($estadoContacto === 'ok') echo 'Mensagem enviada. Vamos responder para o teu email.';
                    elseif ($estadoContacto === 'erro') echo 'Não foi possível enviar. Verifica os campos e tenta outra vez.';
                ?></p>
            </form>
        </div>
    </section>
</main>

<footer class="rodape">
    <div class="contentor rodape__dentro">
        <div class="rodape__marca">
            <picture><source type="image/webp" srcset="assets/img/logo-128.webp"><img src="assets/img/logo-128.png" alt="" width="64" height="64" loading="lazy" decoding="async"></picture>
            <div>
                <strong>Brigada Noturna</strong>
                <span>Grupo Motard · Guimarães</span>
            </div>
        </div>
        <ul class="rodape__links">
            <li><a href="<?= e(config('grupo.instagram')) ?>" target="_blank" rel="noopener">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" class="cheio"/></svg>Instagram</a></li>
            <li><a href="<?= e(config('grupo.facebook')) ?>" target="_blank" rel="noopener">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8z"/></svg>Facebook</a></li>
            <li><a href="mailto:<?= e(config('grupo.email')) ?>">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><?= e(config('grupo.email')) ?></a></li>
        </ul>
        <p class="rodape__copy">© <?= date('Y') ?> Brigada Noturna. Conduz com cuidado.</p>
    </div>
</footer>

<dialog class="visor" data-visor aria-label="Fotografia ampliada">
    <button type="button" class="visor__fechar" data-visor-fechar aria-label="Fechar">×</button>
    <img src="" alt="" data-visor-img>
    <p data-visor-legenda></p>
</dialog>

<script src="assets/vendor/gsap.min.js" defer></script>
<script src="assets/vendor/ScrollTrigger.min.js" defer></script>
<script src="assets/vendor/lenis.min.js" defer></script>
<script src="assets/js/site.js?v=6" defer></script>
</body>
</html>
