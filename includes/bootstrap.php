<?php
declare(strict_types=1);

// Nunca mostrar erros técnicos aos visitantes (ficam no log do servidor)
ini_set('display_errors', '0');
error_reporting(E_ALL);

define('RAIZ', dirname(__DIR__));

$ficheiroConfig = RAIZ . '/config.php';
if (!is_file($ficheiroConfig)) {
    $ficheiroConfig = RAIZ . '/config.example.php';
}
$CONFIG = require $ficheiroConfig;
date_default_timezone_set($CONFIG['fuso'] ?? 'Europe/Lisbon');

function config(string $caminho, $omissao = null)
{
    global $CONFIG;
    $valor = $CONFIG;
    foreach (explode('.', $caminho) as $parte) {
        if (!is_array($valor) || !array_key_exists($parte, $valor)) {
            return $omissao;
        }
        $valor = $valor[$parte];
    }
    return $valor;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', config('db.host'), config('db.nome'));
        $pdo = new PDO($dsn, config('db.utilizador'), config('db.password'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '" . (new DateTime())->format('P') . "'");
    }
    return $pdo;
}

/** Escapa texto para HTML. Usar SEMPRE ao mostrar dados. */
function e(?string $texto): string
{
    return htmlspecialchars((string) $texto, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function iniciarSessao(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_name('bn_sessao');
    session_start();
}

/** Token anti-CSRF guardado na sessão. */
function tokenCsrf(): string
{
    iniciarSessao();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrfValido(?string $token): bool
{
    iniciarSessao();
    return is_string($token) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}

function ipHash(): string
{
    return hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|bn');
}

const MESES_CURTOS = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MESES = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

function dataLonga(string $data): string
{
    $t = strtotime($data);
    return DIAS_SEMANA[(int) date('w', $t)] . ', ' . date('j', $t) . ' de ' . MESES[(int) date('n', $t)] . ' de ' . date('Y', $t);
}
