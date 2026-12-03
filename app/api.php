<?php
declare(strict_types=1);

/*
 * API da app do presidente.
 * Todos os pedidos são POST com o campo "acao". As respostas são JSON.
 * Exceto "estado", "configurar" e "entrar", todas as ações exigem sessão iniciada
 * e o cabeçalho X-CSRF com o token da sessão.
 */

ini_set('session.gc_maxlifetime', (string) (60 * 60 * 24 * 30));
require __DIR__ . '/../includes/bootstrap.php';
require __DIR__ . '/../includes/imagens.php';
require __DIR__ . '/../includes/email.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function ok(array $dados = []): never
{
    echo json_encode(['ok' => true] + $dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function falha(string $mensagem, int $codigo = 400): never
{
    http_response_code($codigo);
    echo json_encode(['ok' => false, 'mensagem' => $mensagem], JSON_UNESCAPED_UNICODE);
    exit;
}
function campo(string $nome, string $omissao = ''): string
{
    return trim((string) ($_POST[$nome] ?? $omissao));
}
function id(): int
{
    return (int) ($_POST['id'] ?? 0);
}
function definicao(string $chave): ?string
{
    $st = db()->prepare('SELECT valor FROM definicoes WHERE chave = ?');
    $st->execute([$chave]);
    $v = $st->fetchColumn();
    return $v === false ? null : (string) $v;
}
function guardarDefinicao(string $chave, string $valor): void
{
    db()->prepare('INSERT INTO definicoes (chave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)')
        ->execute([$chave, $valor]);
}
function entrarSessao(): void
{
    session_regenerate_id(true);
    $_SESSION['presidente'] = true;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}
function dataHora(string $data, string $hora): string
{
    $d = DateTime::createFromFormat('Y-m-d H:i', "$data $hora");
    if (!$d) {
        falha('Data ou hora inválida.', 422);
    }
    return $d->format('Y-m-d H:i:00');
}
function ficheiroEnviado(string $nome): ?array
{
    return isset($_FILES[$nome]) && ($_FILES[$nome]['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE ? $_FILES[$nome] : null;
}

// Sessão longa: o presidente não tem de entrar todos os dias (30 dias)
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24 * 30,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_name('bn_app');
    session_start();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    falha('Pedido inválido.', 405);
}
$acao = campo('acao');

try {
    $configurado = definicao('password_hash') !== null;
    $autenticado = !empty($_SESSION['presidente']);

    // ---------- Ações públicas ----------
    if ($acao === 'estado') {
        ok([
            'configurado' => $configurado,
            'autenticado' => $autenticado,
            'csrf' => $autenticado ? $_SESSION['csrf'] : null,
            'email' => emailConfigurado(),
        ]);
    }

    if ($acao === 'configurar') {
        if ($configurado) {
            falha('A palavra-passe já foi criada.', 409);
        }
        $pw = (string) ($_POST['password'] ?? '');
        if (mb_strlen($pw) < 8) {
            falha('A palavra-passe tem de ter pelo menos 8 caracteres.', 422);
        }
        guardarDefinicao('password_hash', password_hash($pw, PASSWORD_DEFAULT));
        entrarSessao();
        ok(['csrf' => $_SESSION['csrf']]);
    }

    if ($acao === 'entrar') {
        $ip = ipHash();
        db()->exec("DELETE FROM tentativas_login WHERE criada_em < NOW() - INTERVAL 1 DAY");
        $st = db()->prepare('SELECT COUNT(*) FROM tentativas_login WHERE ip_hash = ? AND criada_em > NOW() - INTERVAL 15 MINUTE');
        $st->execute([$ip]);
        if ((int) $st->fetchColumn() >= 5) {
            falha('Demasiadas tentativas. Espera 15 minutos.', 429);
        }
        $hash = definicao('password_hash');
        if (!$hash || !password_verify((string) ($_POST['password'] ?? ''), $hash)) {
            db()->prepare('INSERT INTO tentativas_login (ip_hash) VALUES (?)')->execute([$ip]);
            falha('Palavra-passe errada.', 401);
        }
        if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
            guardarDefinicao('password_hash', password_hash((string) $_POST['password'], PASSWORD_DEFAULT));
        }
        db()->prepare('DELETE FROM tentativas_login WHERE ip_hash = ?')->execute([$ip]);
        entrarSessao();
        ok(['csrf' => $_SESSION['csrf']]);
    }

    // ---------- A partir daqui: só o presidente ----------
    if (!$autenticado) {
        falha('Sessão terminada. Entra outra vez.', 401);
    }
    if (!hash_equals($_SESSION['csrf'] ?? '', $_SERVER['HTTP_X_CSRF'] ?? '')) {
        falha('Pedido recusado. Recarrega a app.', 403);
    }

    switch ($acao) {
        case 'sair':
            $_SESSION = [];
            session_destroy();
            ok();

        case 'alterar_password':
            if (!password_verify((string) ($_POST['atual'] ?? ''), (string) definicao('password_hash'))) {
                falha('A palavra-passe atual está errada.', 422);
            }
            $nova = (string) ($_POST['nova'] ?? '');
            if (mb_strlen($nova) < 8) {
                falha('A nova palavra-passe tem de ter pelo menos 8 caracteres.', 422);
            }
            guardarDefinicao('password_hash', password_hash($nova, PASSWORD_DEFAULT));
            ok();

        case 'resumo':
            ok([
                'novas' => (int) db()->query("SELECT COUNT(*) FROM duvidas WHERE estado = 'nova'")->fetchColumn(),
                'eventos' => (int) db()->query("SELECT COUNT(*) FROM eventos WHERE data_inicio >= NOW()")->fetchColumn(),
            ]);

        // ----- Dúvidas -----
        case 'duvidas':
            $estado = in_array(campo('estado'), ['nova', 'respondida', 'arquivada'], true) ? campo('estado') : 'nova';
            $st = db()->prepare('SELECT id, nome, email, mensagem, estado, resposta, respondida_em, publicar_faq, criada_em FROM duvidas WHERE estado = ? ORDER BY criada_em DESC LIMIT 200');
            $st->execute([$estado]);
            ok(['itens' => $st->fetchAll()]);

        case 'duvida_responder':
            $resposta = campo('resposta');
            if ($resposta === '') {
                falha('Escreve a resposta.', 422);
            }
            $st = db()->prepare('SELECT * FROM duvidas WHERE id = ?');
            $st->execute([id()]);
            $d = $st->fetch();
            if (!$d) {
                falha('Dúvida não encontrada.', 404);
            }
            db()->prepare("UPDATE duvidas SET resposta = ?, estado = 'respondida', respondida_em = NOW(), publicar_faq = ? WHERE id = ?")
                ->execute([$resposta, campo('publicar_faq') === '1' ? 1 : 0, $d['id']]);

            $assunto = 'Re: a tua mensagem à Brigada Noturna';
            $enviado = enviarEmail(
                $d['nome'],
                $d['email'],
                $assunto,
                modeloEmail('<p>Olá ' . e($d['nome']) . ',</p><p>' . nl2br(e($resposta)) . '</p>'
                    . '<p style="color:#666;border-left:3px solid #ddd;padding-left:12px;margin-top:24px">' . nl2br(e($d['mensagem'])) . '</p>'),
                (string) config('grupo.email')
            );
            $corpo = "Olá {$d['nome']},\n\n$resposta\n\n—\nBrigada Noturna\n\n> " . str_replace("\n", "\n> ", $d['mensagem']);
            ok([
                'enviado' => $enviado,
                'mailto' => 'mailto:' . rawurlencode($d['email']) . '?subject=' . rawurlencode($assunto) . '&body=' . rawurlencode($corpo),
            ]);

        case 'duvida_estado':
            $estado = campo('estado');
            if (!in_array($estado, ['nova', 'respondida', 'arquivada'], true)) {
                falha('Estado inválido.');
            }
            db()->prepare('UPDATE duvidas SET estado = ? WHERE id = ?')->execute([$estado, id()]);
            ok();

        case 'duvida_faq':
            db()->prepare('UPDATE duvidas SET publicar_faq = ? WHERE id = ?')->execute([campo('publicar') === '1' ? 1 : 0, id()]);
            ok();

        case 'duvida_apagar':
            db()->prepare('DELETE FROM duvidas WHERE id = ?')->execute([id()]);
            ok();

        // ----- Eventos -----
        case 'eventos':
            ok(['itens' => db()->query('SELECT * FROM eventos ORDER BY data_inicio DESC')->fetchAll()]);

        case 'evento_guardar':
            $titulo = campo('titulo');
            $local = campo('local');
            if ($titulo === '' || $local === '' || campo('data') === '' || campo('hora') === '') {
                falha('Preenche o nome, a data, a hora e o local.', 422);
            }
            $inicio = dataHora(campo('data'), campo('hora'));
            $fim = campo('data_fim') !== '' ? dataHora(campo('data_fim'), campo('hora_fim', '23:59')) : null;
            if ($fim && $fim < $inicio) {
                falha('O fim não pode ser antes do início.', 422);
            }
            $dados = [mb_substr($titulo, 0, 120), $inicio, $fim, mb_substr($local, 0, 160), campo('descricao'), campo('visivel') === '1' ? 1 : 0, campo('so_mota') === '1' ? 1 : 0];

            $atual = null;
            if (id()) {
                $st = db()->prepare('SELECT imagem FROM eventos WHERE id = ?');
                $st->execute([id()]);
                $atual = $st->fetch();
                if (!$atual) {
                    falha('Evento não encontrado.', 404);
                }
            }
            $imagem = $atual['imagem'] ?? null;
            if ($f = ficheiroEnviado('imagem')) {
                $nova = guardarImagem($f, 'eventos');
                apagarImagem($imagem);
                $imagem = $nova;
            } elseif (campo('remover_imagem') === '1') {
                apagarImagem($imagem);
                $imagem = null;
            }
            $dados[] = $imagem;

            if (id()) {
                $dados[] = id();
                db()->prepare('UPDATE eventos SET titulo=?, data_inicio=?, data_fim=?, local=?, descricao=?, visivel=?, so_mota=?, imagem=? WHERE id=?')->execute($dados);
            } else {
                db()->prepare('INSERT INTO eventos (titulo, data_inicio, data_fim, local, descricao, visivel, so_mota, imagem) VALUES (?,?,?,?,?,?,?,?)')->execute($dados);
            }
            ok();

        case 'evento_visivel':
            db()->prepare('UPDATE eventos SET visivel = ? WHERE id = ?')->execute([campo('visivel') === '1' ? 1 : 0, id()]);
            ok();

        case 'evento_apagar':
            $st = db()->prepare('SELECT imagem FROM eventos WHERE id = ?');
            $st->execute([id()]);
            apagarImagem($st->fetchColumn() ?: null);
            db()->prepare('DELETE FROM eventos WHERE id = ?')->execute([id()]);
            ok();

        // ----- Galeria -----
        case 'galeria':
            ok(['itens' => db()->query('SELECT * FROM galeria ORDER BY ordem, id DESC')->fetchAll()]);

        case 'galeria_adicionar':
            $fotos = $_FILES['fotos'] ?? null;
            if (!$fotos || !is_array($fotos['name'])) {
                falha('Escolhe pelo menos uma foto.', 422);
            }
            $adicionadas = 0;
            $erros = [];
            $st = db()->prepare('INSERT INTO galeria (imagem, legenda, ordem) VALUES (?, ?, 0)');
            foreach ($fotos['name'] as $i => $nome) {
                try {
                    $caminho = guardarImagem([
                        'name' => $nome, 'tmp_name' => $fotos['tmp_name'][$i], 'error' => $fotos['error'][$i], 'size' => $fotos['size'][$i],
                    ], 'galeria');
                    $st->execute([$caminho, campo('legenda') ?: null]);
                    $adicionadas++;
                } catch (RuntimeException $erro) {
                    $erros[] = $nome . ': ' . $erro->getMessage();
                }
            }
            if ($adicionadas === 0) {
                falha($erros[0] ?? 'Nenhuma foto foi guardada.', 422);
            }
            ok(['adicionadas' => $adicionadas, 'erros' => $erros]);

        case 'galeria_legenda':
            db()->prepare('UPDATE galeria SET legenda = ? WHERE id = ?')->execute([mb_substr(campo('legenda'), 0, 160) ?: null, id()]);
            ok();

        case 'galeria_apagar':
            $st = db()->prepare('SELECT imagem FROM galeria WHERE id = ?');
            $st->execute([id()]);
            apagarImagem($st->fetchColumn() ?: null);
            db()->prepare('DELETE FROM galeria WHERE id = ?')->execute([id()]);
            ok();

        // ----- Loja -----
        case 'produtos':
            ok(['itens' => db()->query('SELECT * FROM produtos ORDER BY ordem, id')->fetchAll()]);

        case 'produto_guardar':
            $nome = campo('nome');
            if ($nome === '') {
                falha('Escreve o nome do produto.', 422);
            }
            $preco = campo('preco') === '' ? null : (float) str_replace(',', '.', campo('preco'));
            if ($preco !== null && ($preco < 0 || $preco > 9999)) {
                falha('Preço inválido.', 422);
            }
            $atual = ['imagem' => null, 'imagem_verso' => null];
            if (id()) {
                $st = db()->prepare('SELECT imagem, imagem_verso FROM produtos WHERE id = ?');
                $st->execute([id()]);
                $atual = $st->fetch() ?: falha('Produto não encontrado.', 404);
            }
            foreach (['imagem', 'imagem_verso'] as $c) {
                if ($f = ficheiroEnviado($c)) {
                    $novo = guardarImagem($f, 'loja');
                    apagarImagem($atual[$c]);
                    $atual[$c] = $novo;
                } elseif (campo('remover_' . $c) === '1') {
                    apagarImagem($atual[$c]);
                    $atual[$c] = null;
                }
            }
            $dados = [mb_substr($nome, 0, 100), campo('descricao') ?: null, $preco, $atual['imagem'], $atual['imagem_verso'], campo('visivel') === '1' ? 1 : 0];
            if (id()) {
                $dados[] = id();
                db()->prepare('UPDATE produtos SET nome=?, descricao=?, preco=?, imagem=?, imagem_verso=?, visivel=? WHERE id=?')->execute($dados);
            } else {
                $ordem = (int) db()->query('SELECT COALESCE(MAX(ordem), 0) + 1 FROM produtos')->fetchColumn();
                $dados[] = $ordem;
                db()->prepare('INSERT INTO produtos (nome, descricao, preco, imagem, imagem_verso, visivel, ordem) VALUES (?,?,?,?,?,?,?)')->execute($dados);
            }
            ok();

        case 'produto_visivel':
            db()->prepare('UPDATE produtos SET visivel = ? WHERE id = ?')->execute([campo('visivel') === '1' ? 1 : 0, id()]);
            ok();

        case 'produto_mover':
            $lista = db()->query('SELECT id FROM produtos ORDER BY ordem, id')->fetchAll(PDO::FETCH_COLUMN);
            $pos = array_search(id(), array_map('intval', $lista), true);
            $alvo = $pos === false ? false : $pos + (campo('direcao') === 'cima' ? -1 : 1);
            if ($pos !== false && isset($lista[$alvo])) {
                [$lista[$pos], $lista[$alvo]] = [$lista[$alvo], $lista[$pos]];
                $st = db()->prepare('UPDATE produtos SET ordem = ? WHERE id = ?');
                foreach ($lista as $i => $pid) {
                    $st->execute([$i + 1, $pid]);
                }
            }
            ok();

        case 'produto_apagar':
            $st = db()->prepare('SELECT imagem, imagem_verso FROM produtos WHERE id = ?');
            $st->execute([id()]);
            if ($p = $st->fetch()) {
                apagarImagem($p['imagem']);
                apagarImagem($p['imagem_verso']);
            }
            db()->prepare('DELETE FROM produtos WHERE id = ?')->execute([id()]);
            ok();
    }

    falha('Ação desconhecida.', 404);
} catch (RuntimeException $erro) {
    falha($erro->getMessage(), 422);
} catch (Throwable $erro) {
    error_log('App: ' . $erro->getMessage());
    falha('Ocorreu um erro no servidor. Tenta outra vez.', 500);
}
