<?php
declare(strict_types=1);

/**
 * Guarda uma imagem enviada pela app.
 * - aceita JPG, PNG e WEBP até 15 MB
 * - volta a gravar a imagem (remove dados escondidos e reduz para 1800px)
 * Devolve o caminho relativo (ex.: "uploads/galeria/2026-12-ab12cd.jpg").
 */
function guardarImagem(array $ficheiro, string $pasta): string
{
    if (($ficheiro['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $erros = [
            UPLOAD_ERR_INI_SIZE => 'A imagem é maior do que o servidor permite.',
            UPLOAD_ERR_FORM_SIZE => 'A imagem é demasiado grande.',
            UPLOAD_ERR_PARTIAL => 'A imagem só chegou em parte. Tenta outra vez.',
            UPLOAD_ERR_NO_FILE => 'Nenhuma imagem escolhida.',
        ];
        throw new RuntimeException($erros[$ficheiro['error'] ?? UPLOAD_ERR_NO_FILE] ?? 'Erro ao receber a imagem.');
    }
    if ($ficheiro['size'] > 15 * 1024 * 1024) {
        throw new RuntimeException('A imagem tem mais de 15 MB.');
    }

    $tipo = (new finfo(FILEINFO_MIME_TYPE))->file($ficheiro['tmp_name']);
    $extensoes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($extensoes[$tipo]) || @getimagesize($ficheiro['tmp_name']) === false) {
        throw new RuntimeException('Formato não suportado. Usa JPG, PNG ou WEBP.');
    }

    $pasta = preg_replace('/[^a-z]/', '', $pasta);
    $destinoPasta = RAIZ . '/uploads/' . $pasta;
    if (!is_dir($destinoPasta) && !mkdir($destinoPasta, 0755, true)) {
        throw new RuntimeException('Não foi possível criar a pasta de imagens.');
    }
    $nome = date('Y-m') . '-' . bin2hex(random_bytes(6));

    // Com a extensão GD: reduzir e voltar a gravar como JPG
    if (function_exists('imagecreatefromstring')) {
        $img = @imagecreatefromstring((string) file_get_contents($ficheiro['tmp_name']));
        if ($img === false) {
            throw new RuntimeException('Não foi possível ler a imagem.');
        }
        $img = corrigirOrientacao($img, $ficheiro['tmp_name'], $tipo);
        $img = reduzir($img, 1800);
        $final = imagecreatetruecolor(imagesx($img), imagesy($img));
        imagefill($final, 0, 0, imagecolorallocate($final, 20, 20, 22)); // fundo para PNG transparente
        imagecopy($final, $img, 0, 0, 0, 0, imagesx($img), imagesy($img));
        $relativo = "uploads/$pasta/$nome.jpg";
        imageinterlace($final, true);
        imagejpeg($final, RAIZ . '/' . $relativo, 82);
        imagedestroy($img);
        imagedestroy($final);
        return $relativo;
    }

    // Sem GD: guardar o ficheiro tal como veio (já validado)
    $relativo = "uploads/$pasta/$nome." . $extensoes[$tipo];
    if (!move_uploaded_file($ficheiro['tmp_name'], RAIZ . '/' . $relativo)) {
        throw new RuntimeException('Não foi possível guardar a imagem.');
    }
    return $relativo;
}

function reduzir(GdImage $img, int $maximo): GdImage
{
    $l = imagesx($img);
    $a = imagesy($img);
    if (max($l, $a) <= $maximo) {
        return $img;
    }
    $f = $maximo / max($l, $a);
    $nova = imagescale($img, (int) round($l * $f), (int) round($a * $f), IMG_BICUBIC);
    imagedestroy($img);
    return $nova;
}

function corrigirOrientacao(GdImage $img, string $caminho, string $tipo): GdImage
{
    if ($tipo !== 'image/jpeg' || !function_exists('exif_read_data')) {
        return $img;
    }
    $exif = @exif_read_data($caminho);
    $rotacao = [3 => 180, 6 => -90, 8 => 90][$exif['Orientation'] ?? 1] ?? 0;
    return $rotacao ? imagerotate($img, $rotacao, 0) : $img;
}

/** Apaga uma imagem, mas só se estiver dentro da pasta uploads/. */
function apagarImagem(?string $relativo): void
{
    if (!$relativo || !str_starts_with($relativo, 'uploads/') || str_contains($relativo, '..')) {
        return;
    }
    $caminho = RAIZ . '/' . $relativo;
    if (is_file($caminho)) {
        unlink($caminho);
    }
}
