<?php
declare(strict_types=1);

require __DIR__ . '/../includes/bootstrap.php';
require __DIR__ . '/../includes/email.php';

// Recebe uma dúvida do formulário do site.
// Responde em JSON quando chamado por JavaScript; senão volta à página.
$querJson = str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');

function responder(bool $ok, string $mensagem, int $codigo = 200): void
{
    global $querJson;
    if ($querJson) {
        http_response_code($codigo);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'mensagem' => $mensagem], JSON_UNESCAPED_UNICODE);
    } else {
        header('Location: ../index.php?contacto=' . ($ok ? 'ok' : 'erro') . '#duvidas', true, 303);
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(false, 'Pedido inválido.', 405);
}

if (!csrfValido($_POST['csrf'] ?? null)) {
    responder(false, 'A página expirou. Recarrega e tenta outra vez.', 400);
}

// Armadilha para robôs: campo escondido que as pessoas não preenchem
if (!empty($_POST['website'])) {
    responder(true, 'Mensagem enviada.');
}

$nome = trim((string) ($_POST['nome'] ?? ''));
$email = trim((string) ($_POST['email'] ?? ''));
$mensagem = trim((string) ($_POST['mensagem'] ?? ''));
$assuntos = ['Passeios', 'Concentração', 'Material oficial', 'Outro'];
$assunto = in_array($_POST['assunto'] ?? '', $assuntos, true) ? $_POST['assunto'] : '';

if ($nome === '' || $email === '' || $mensagem === '') {
    responder(false, 'Preenche o nome, o email e a mensagem.', 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    responder(false, 'Esse email não parece válido.', 422);
}
if (mb_strlen($nome) > 100 || mb_strlen($email) > 150 || mb_strlen($mensagem) > 3000) {
    responder(false, 'A mensagem é demasiado longa (máximo 3000 caracteres).', 422);
}

try {
    $ip = ipHash();
    $st = db()->prepare('SELECT COUNT(*) FROM duvidas WHERE ip_hash = ? AND criada_em > NOW() - INTERVAL 15 MINUTE');
    $st->execute([$ip]);
    if ((int) $st->fetchColumn() >= 3) {
        responder(false, 'Já enviaste várias mensagens. Espera uns minutos antes de enviar outra.', 429);
    }

    db()->prepare('INSERT INTO duvidas (nome, email, mensagem, ip_hash) VALUES (?, ?, ?, ?)')
        ->execute([$nome, $email, ($assunto ? "[$assunto] " : '') . $mensagem, $ip]);
} catch (Throwable $erro) {
    error_log('Contacto: ' . $erro->getMessage());
    responder(false, 'Não foi possível enviar agora. Tenta mais tarde.', 500);
}

// Aviso ao grupo (só se o email estiver configurado; a app mostra a dúvida de qualquer forma)
enviarEmail(
    'Brigada Noturna',
    (string) config('grupo.email'),
    'Nova dúvida no site: ' . mb_substr($nome, 0, 60),
    modeloEmail('<p><strong>' . e($nome) . '</strong> (' . e($email) . ') escreveu:</p><p>' . nl2br(e($mensagem)) . '</p><p>Responde na app do presidente.</p>'),
    $email
);

responder(true, 'Mensagem enviada. Vamos responder para o teu email.');
