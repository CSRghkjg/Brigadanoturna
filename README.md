# Brigada Noturna: site + app do presidente

Site do grupo motard Brigada Noturna (Aldão, Guimarães) e a app com que o presidente o gere.
Os dados (eventos, dúvidas, galeria e loja) estão no **Supabase**; o site e a app são só ficheiros
(HTML, CSS e JavaScript), por isso funcionam em **qualquer alojamento**: dominios.pt, Vercel,
Netlify ou GitHub Pages. Não há PHP nem MySQL.

| Parte | Endereço | Para quem |
|---|---|---|
| **Site** | `/` | Toda a gente. Sem contas. |
| **App do presidente** | `/app/` | Só o presidente (email + palavra-passe). Instala-se no telemóvel e no PC. |

## O que está no Supabase

- **Tabelas**: `eventos`, `duvidas`, `galeria`, `produtos` e `administradores` (quem é o presidente).
- **Regras de acesso (RLS)**: o público só **vê** o que está visível e **envia** dúvidas; nunca lê os emails de quem escreveu. Só o presidente cria, altera e apaga.
- **Anti-spam** nas dúvidas: no máximo 3 mensagens em 15 minutos pelo mesmo endereço de internet ou email, e 30 no total.
- **Galeria**: cada foto pertence a um evento (escolhe-se o evento ao carregar). No site há filtros por evento; se o evento for apagado, as fotos dele também saem.
- **Fotos** carregadas na app: vão para a **Cloudinary** (conta `bt23gvr4`, pasta `brigada-noturna/`), que as serve no formato e tamanho certos para cada ecrã. Cada envio leva uma autorização de `/api/fotos`, que só a dá ao presidente; apagar na app apaga também na Cloudinary. Precisa de `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET` no Vercel (Settings → Environment Variables), de uma chave com a função **Master Admin**; depois de as mudar é preciso publicar de novo. Se a Cloudinary falhar, as fotos ficam no Supabase Storage, pasta `imagens` (leitura pública, escrita só do presidente).
- **Entrada na app**: só uma **palavra-passe única** (sem email). Por trás é uma conta do Supabase Auth com identificador fixo; a base de dados não deixa existir uma segunda conta.
- Tudo isto está escrito em `supabase/migrations/` (para recriar o projeto, basta aplicar esses ficheiros por ordem).

A ligação está em `assets/js/config.js`: o endereço do projeto e a chave **publishable**, que é pública
por natureza. **Nunca** pôr ali a chave *secret* nem a *service_role*.

## Pôr online

### No dominios.pt (cPanel)
1. No GitHub: *Code → Download ZIP*.
2. No cPanel: **Gestor de Ficheiros → public_html → Carregar** o ZIP → **Extrair** → passar o conteúdo da pasta para `public_html`.
3. **Estado SSL/TLS → Executar AutoSSL** (HTTPS grátis). O `.htaccess` passa a abrir sempre em `https://`.

Não é preciso base de dados no cPanel nem versão de PHP: está tudo no Supabase.

### Na Vercel ou Netlify
Importar este repositório do GitHub; não há passo de *build* (é um site estático). Cada alteração no GitHub atualiza o site sozinha.

### Depois de pôr online (no Supabase)
1. **Authentication → URL Configuration → Site URL**: o endereço do site com `/app/` (ex.: `https://o-teu-dominio/app/`). É para lá que vão os links de confirmação e de "nova palavra-passe".
2. Abrir **`https://o-teu-dominio/app/`** e **escolher a palavra-passe** (só aparece na primeira vez). A partir daí, a app só pede essa palavra-passe.
3. (Opcional) **Authentication → Sign In / Providers → desligar "Allow new users to sign up"**. A base de dados já recusa uma segunda conta; isto é só uma camada extra.
4. Para mudar a palavra-passe: na app, **Definições → Mudar palavra-passe**. Se a esqueceres: no Supabase, **SQL Editor** → `update auth.users set encrypted_password = extensions.crypt('NOVA-PALAVRA-PASSE', extensions.gen_salt('bf'));`

## Instalar a app no telemóvel do presidente
- **Android (Chrome):** abrir `/app/` → menu ⋮ → **Instalar app**.
- **iPhone (Safari):** abrir `/app/` → **Partilhar** → **Adicionar ao ecrã principal**.
- **PC (Chrome ou Edge):** ícone de instalar na barra de endereço.

## Responder às dúvidas
Na app, ao responder, abre-se o programa de email do telemóvel/PC com a resposta já escrita: só falta carregar em Enviar.
Se a resposta for marcada "Mostrar no site", aparece nas perguntas frequentes (sem nome nem email).

## Mudar textos
- Textos fixos (slogan, "Quem somos", local…): diretamente em `index.html`.
- Email e redes sociais: `assets/js/config.js` e o rodapé de `index.html`.
- Eventos, fotos, produtos e perguntas frequentes: na app, sem mexer em código.

## Estrutura
```
index.html               Site (uma página)
assets/js/config.js      Ligação ao Supabase (chave pública)
assets/js/dados.js       Vai buscar eventos, galeria, loja e perguntas; envia dúvidas
assets/js/site.js        Animações, menu, scroll suave
app/                     App do presidente (index.html, app.js, supabase-api.js, sw.js…)
assets/vendor/           GSAP, Lenis e supabase-js (guardados no projeto)
supabase/migrations/     Base de dados, regras de acesso e dados iniciais
```

## Experimentar no computador
Qualquer servidor de ficheiros serve, por exemplo: `python3 -m http.server 8000` nesta pasta e abrir `http://localhost:8000`.

## SEO (Google e pesquisa com IA)
- `index.html`: título, descrição, endereço oficial (*canonical*), imagem de partilha (`assets/img/partilha.jpg`, 1200×630) e dados estruturados do grupo.
- `assets/js/dados.js`: acrescenta os dados estruturados dos próximos eventos e das perguntas frequentes.
- `robots.txt`, `sitemap.xml`, `llms.txt` e `404.html` na raiz. A app (`/app/`) não aparece no Google.
- **Se o site passar para um domínio próprio**, trocar `https://www.brigadanoturna.pt/` pelo novo endereço em `index.html`, `robots.txt`, `sitemap.xml` e `llms.txt`.

## RGPD e cookies

- Páginas legais: `/privacidade/`, `/cookies/` e `/termos/` (data de atualização no topo de cada uma).
- Aviso de cookies: `assets/js/consentimento.js`. A única coisa opcional é o mapa do Google; a escolha fica 12 meses em `localStorage` (`bn-consentimento`). O rodapé tem "Definições de cookies" para mudar de ideias.
- As fontes estão alojadas no site (`assets/fonts/`, `assets/css/fontes.css`), sem pedidos à Google.
- A app do presidente apaga sozinha as mensagens do formulário com mais de 12 meses (as publicadas nas FAQ ficam anónimas).
