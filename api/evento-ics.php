<?php
declare(strict_types=1);

require __DIR__ . '/../includes/bootstrap.php';

// Gera um ficheiro .ics para o visitante guardar o evento no calendário do telemóvel.
$id = (int) ($_GET['id'] ?? 0);
$st = db()->prepare('SELECT * FROM eventos WHERE id = ? AND visivel = 1');
$st->execute([$id]);
$ev = $st->fetch();
if (!$ev) {
    http_response_code(404);
    exit('Evento não encontrado.');
}

function icsTexto(string $t): string
{
    return str_replace(["\\", ";", ",", "\r\n", "\n"], ["\\\\", "\\;", "\\,", "\\n", "\\n"], $t);
}
function icsData(string $d): string
{
    return gmdate('Ymd\THis\Z', strtotime($d));
}

$fim = $ev['data_fim'] ?: date('Y-m-d H:i:s', strtotime($ev['data_inicio']) + 3 * 3600);
$linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Brigada Noturna//Site//PT', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:evento-' . $ev['id'] . '@brigadanoturna',
    'DTSTAMP:' . gmdate('Ymd\THis\Z'),
    'DTSTART:' . icsData($ev['data_inicio']),
    'DTEND:' . icsData($fim),
    'SUMMARY:' . icsTexto('Brigada Noturna: ' . $ev['titulo']),
    'LOCATION:' . icsTexto($ev['local']),
    'DESCRIPTION:' . icsTexto((string) $ev['descricao']),
    'END:VEVENT', 'END:VCALENDAR',
];

header('Content-Type: text/calendar; charset=utf-8');
header('Content-Disposition: attachment; filename="brigada-noturna-evento-' . $ev['id'] . '.ics"');
echo implode("\r\n", $linhas) . "\r\n";
