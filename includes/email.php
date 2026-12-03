<?php
declare(strict_types=1);

require_once RAIZ . '/lib/PHPMailer/Exception.php';
require_once RAIZ . '/lib/PHPMailer/PHPMailer.php';
require_once RAIZ . '/lib/PHPMailer/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;

function emailConfigurado(): bool
{
    return config('smtp.utilizador') !== '' && config('smtp.password') !== '' && config('smtp.utilizador') !== null;
}

/**
 * Envia um email em HTML. Devolve true se correu bem.
 * Os erros ficam no log do servidor e nunca são mostrados ao visitante.
 */
function enviarEmail(string $paraNome, string $paraEmail, string $assunto, string $html, ?string $responderPara = null): bool
{
    if (!emailConfigurado()) {
        return false;
    }
    $mail = new PHPMailer(true);
    try {
        $mail->isSMTP();
        $mail->CharSet = 'UTF-8';
        $mail->Host = config('smtp.host');
        $mail->Port = (int) config('smtp.porta');
        $mail->SMTPAuth = true;
        $mail->Username = config('smtp.utilizador');
        $mail->Password = config('smtp.password');
        $mail->SMTPSecure = $mail->Port === 465 ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
        $mail->setFrom(config('smtp.utilizador'), config('smtp.remetente_nome', 'Brigada Noturna'));
        $mail->addAddress($paraEmail, $paraNome);
        if ($responderPara) {
            $mail->addReplyTo($responderPara);
        }
        $mail->isHTML(true);
        $mail->Subject = $assunto;
        $mail->Body = $html;
        $mail->AltBody = trim(html_entity_decode(strip_tags(str_replace(['<br>', '</p>'], "\n", $html))));
        return $mail->send();
    } catch (Throwable $erro) {
        error_log('Email falhou: ' . $mail->ErrorInfo);
        return false;
    }
}

function modeloEmail(string $conteudo): string
{
    return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1a1a">'
        . '<div style="border-top:4px solid #c8153c;padding:24px 0 8px"><strong style="font-size:18px">Brigada Noturna</strong>'
        . '<div style="color:#666;font-size:13px">Grupo Motard · Guimarães</div></div>'
        . '<div style="font-size:15px;line-height:1.6">' . $conteudo . '</div>'
        . '<p style="color:#888;font-size:12px;margin-top:32px">Recebeste este email porque contactaste a Brigada Noturna pelo site.</p></div>';
}
