# Brigada Noturna: site + app do presidente

Duas partes que partilham a mesma base de dados:

| Parte | Endereço | Para quem |
|---|---|---|
| **Site informativo** | `/` | Toda a gente. Não tem contas nem login. |
| **App do presidente** | `/app/` | Só o presidente (uma palavra-passe). Funciona no telemóvel e no PC e pode ser instalada como app. |

**No site:** apresentação do grupo, próximos eventos (com "guardar no calendário"), galeria, loja ilustrativa (sem vendas, só "pedir informação"), mapa de São Torcato e formulário de dúvidas com perguntas frequentes.

**Na app:** responder às dúvidas (a resposta chega por email a quem perguntou e pode ficar no site como pergunta frequente), criar/editar/esconder eventos com cartaz, carregar fotos para a galeria e gerir os produtos da loja.

---

## 1. Experimentar no computador (XAMPP)

1. Copia a pasta `brigada-noturna` para `C:\xampp\htdocs\`.
2. Abre o XAMPP e liga o **Apache** e o **MySQL**.
3. Vai a <http://localhost/phpmyadmin>, separador **Importar**, escolhe `database/schema.sql` e carrega em **Importar**.
4. Abre <http://localhost/brigada-noturna/>: é o site.
5. Abre <http://localhost/brigada-noturna/app/>: a primeira vez pede para **criar a palavra-passe do presidente**.

> Sem `config.php`, o site usa as definições de `config.example.php` (XAMPP: utilizador `root`, sem palavra-passe).

## 2. Pôr online

Serve qualquer alojamento com **PHP 8.1+ e MySQL/MariaDB** (o mais barato chega).

1. Cria a base de dados no painel do alojamento e importa `database/schema.sql` no phpMyAdmin.
   Se o alojamento der outro nome à base de dados, apaga as duas linhas `CREATE DATABASE` e `USE` do ficheiro antes de importar.
2. Copia `config.example.php` para **`config.php`** e preenche os dados da base de dados que o alojamento te deu.
3. Envia todos os ficheiros por FTP (ou pelo gestor de ficheiros do painel).
4. Ativa o **HTTPS** (quase todos os alojamentos têm Let's Encrypt grátis). A app precisa de HTTPS para ser instalada no telemóvel.
5. **Logo a seguir**, abre `https://o-teu-site/app/` e cria a palavra-passe do presidente. Enquanto não for criada, quem abrir a app primeiro pode criá-la.

## 2.1 Passo a passo no dominios.pt (cPanel)

1. **cPanel → Bases de dados MySQL**: cria uma base de dados e um utilizador, e dá ao utilizador **todos os privilégios** nessa base de dados. Aponta os nomes completos (têm um prefixo, ex.: `conta_brigada`).
2. **cPanel → phpMyAdmin**: escolhe essa base de dados à esquerda → **Importar** → `database/schema-alojamento.sql`.
3. **Ficheiros**: no GitHub, *Code → Download ZIP*. No cPanel, **Gestor de Ficheiros → public_html → Carregar** o ZIP → **Extrair** → move o conteúdo da pasta extraída para `public_html`.
4. Em `public_html`, copia `config.example.php` para **`config.php`** e preenche `db.nome`, `db.utilizador` e `db.password` (o host fica `localhost`).
5. **cPanel → Selecionar versão do PHP**: escolhe **8.1 ou mais recente** (extensões `pdo_mysql`, `gd`, `fileinfo`, `mbstring` ligadas).
6. **cPanel → Estado SSL/TLS → Executar AutoSSL** (HTTPS grátis). O site passa a abrir sempre em `https://`.
7. Abre logo `https://o-teu-dominio/app/` e **cria a palavra-passe do presidente**.

Para atualizar mais tarde: repete o passo 3 (o `config.php` e as fotos carregadas não são apagados).

## 3. Instalar a app no telemóvel do presidente

- **Android (Chrome):** abrir `https://o-teu-site/app/` → menu ⋮ → **Instalar app** / **Adicionar ao ecrã principal**.
- **iPhone (Safari):** abrir o endereço → botão Partilhar → **Adicionar ao ecrã principal**.
- **PC (Chrome ou Edge):** ícone de instalar na barra de endereço.

A sessão fica iniciada durante 30 dias.

## 4. Emails automáticos (opcional, recomendado)

Sem configuração, quando o presidente responde a app abre o programa de email do telemóvel com a resposta já escrita (ele só carrega em Enviar).
Para a resposta seguir sozinha:

1. Na conta Google do grupo, ativa a verificação em 2 passos.
2. Cria uma **palavra-passe de aplicação** em <https://myaccount.google.com/apppasswords>.
3. Em `config.php`, preenche `smtp.utilizador` (o email) e `smtp.password` (a palavra-passe de aplicação).

Com isto, o grupo também recebe um email sempre que chega uma dúvida nova.

> ⚠️ Nunca ponhas palavras-passe nos outros ficheiros nem partilhes o `config.php`.

## 5. Mudar textos e contactos

- **Textos fixos do site** (slogan, "Quem somos", nota da loja, local): `includes/conteudo.php`.
- **Email, Facebook e Instagram:** `config.php`, secção `grupo`.
- **Eventos, fotos, produtos e perguntas frequentes:** na app, sem mexer em código.

## Estrutura

```
index.php            Site (uma página com todas as secções)
api/contacto.php     Recebe as dúvidas do formulário
api/evento-ics.php   "Guardar no calendário"
app/                 App do presidente (index.html, app.js, app.css, api.php, sw.js)
includes/            Ligação à base de dados, textos, emails, imagens
assets/              CSS, JS e imagens do site
uploads/             Fotos carregadas pela app
database/schema.sql  Tabelas e dados iniciais
lib/PHPMailer/       Biblioteca de envio de email
```

## Segurança (o que já está tratado)

- Consultas à base de dados sempre com *prepared statements* (PDO).
- Tudo o que é mostrado passa por `htmlspecialchars` (função `e()`).
- Palavra-passe guardada com `password_hash` e bloqueio após 5 tentativas erradas em 15 minutos.
- Proteção CSRF no formulário e em todas as ações da app.
- Formulário com armadilha anti-robôs e limite de 3 mensagens por 15 minutos.
- As fotos carregadas são validadas, reduzidas e gravadas de novo como JPG. A pasta `uploads/` não executa código.
- `config.php`, `includes/`, `lib/` e `database/` estão bloqueados ao público (`.htaccess`).
- Os erros técnicos vão para o log do servidor e nunca aparecem aos visitantes.
