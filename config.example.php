<?php
/*
 * Copia este ficheiro para "config.php" e preenche os teus dados.
 * O config.php nunca deve ser partilhado (tem palavras-passe).
 */
return [
    // Base de dados (no XAMPP normalmente é root sem palavra-passe)
    'db' => [
        'host' => 'localhost',
        'nome' => 'brigada_noturna',
        'utilizador' => 'root',
        'password' => '',
    ],

    // Contactos mostrados no site
    'grupo' => [
        'email' => 'brigadanoturnapap@gmail.com',
        'facebook' => 'https://www.facebook.com/brigada.noturna/',
        'instagram' => 'https://www.instagram.com/brigadanoturna/',
    ],

    // Envio de emails (respostas às dúvidas). Se ficar vazio, a app abre o
    // programa de email do telemóvel/PC com a resposta já escrita.
    // Gmail: usar uma "palavra-passe de aplicação" (myaccount.google.com/apppasswords).
    'smtp' => [
        'host' => 'smtp.gmail.com',
        'porta' => 465,
        'utilizador' => '',   // ex.: brigadanoturnapap@gmail.com
        'password' => '',     // palavra-passe de aplicação, NÃO a palavra-passe normal
        'remetente_nome' => 'Brigada Noturna',
    ],

    // Fuso horário do grupo
    'fuso' => 'Europe/Lisbon',
];
