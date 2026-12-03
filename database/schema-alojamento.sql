-- Brigada Noturna — base de dados (versão para ALOJAMENTO, ex.: dominios.pt / cPanel)
-- 1. Cria a base de dados e o utilizador no cPanel ("Bases de dados MySQL").
-- 2. Abre o phpMyAdmin, escolhe ESSA base de dados à esquerda e usa "Importar" com este ficheiro.
-- (Este ficheiro não cria a base de dados: num alojamento partilhado isso faz-se no cPanel.)

SET NAMES utf8mb4;


-- Definições (guarda a palavra-passe da app do presidente, em hash)
CREATE TABLE IF NOT EXISTS definicoes (
  chave VARCHAR(50) PRIMARY KEY,
  valor TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Eventos mostrados no site
CREATE TABLE IF NOT EXISTS eventos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(120) NOT NULL,
  data_inicio DATETIME NOT NULL,
  data_fim DATETIME NULL,
  local VARCHAR(160) NOT NULL,
  descricao TEXT NULL,
  so_mota TINYINT(1) NOT NULL DEFAULT 0,  -- 1 = passeio (só participa quem vem de mota); 0 = aberto a todos
  imagem VARCHAR(200) NULL,
  visivel TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (visivel, data_inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dúvidas enviadas pelo formulário do site
CREATE TABLE IF NOT EXISTS duvidas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  mensagem TEXT NOT NULL,
  estado ENUM('nova','respondida','arquivada') NOT NULL DEFAULT 'nova',
  resposta TEXT NULL,
  respondida_em DATETIME NULL,
  publicar_faq TINYINT(1) NOT NULL DEFAULT 0,  -- mostrar no site como pergunta frequente
  ip_hash CHAR(64) NULL,                        -- só para limitar spam, nunca é mostrado
  criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (estado), INDEX (ip_hash, criada_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Galeria de fotos
CREATE TABLE IF NOT EXISTS galeria (
  id INT AUTO_INCREMENT PRIMARY KEY,
  imagem VARCHAR(200) NOT NULL,
  legenda VARCHAR(160) NULL,
  ordem INT NOT NULL DEFAULT 0,
  criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Loja ilustrativa (sem vendas online)
CREATE TABLE IF NOT EXISTS produtos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  descricao TEXT NULL,
  preco DECIMAL(6,2) NULL,          -- opcional, só informativo
  imagem VARCHAR(200) NULL,
  imagem_verso VARCHAR(200) NULL,   -- opcional (ex.: costas da camisola)
  visivel TINYINT(1) NOT NULL DEFAULT 1,
  ordem INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tentativas de login na app (proteção contra adivinhar a palavra-passe)
CREATE TABLE IF NOT EXISTS tentativas_login (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ip_hash CHAR(64) NOT NULL,
  criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (ip_hash, criada_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==================== DADOS INICIAIS (da PAP) ====================

-- Eventos reais publicados na página de Facebook do grupo (facebook.com/brigada.noturna/events)
-- e na imprensa (revistamotos.pt). As horas das concentrações seguem o habitual:
-- sexta a partir das 18:00 até domingo de manhã.
INSERT INTO eventos (titulo, data_inicio, data_fim, local, descricao, so_mota) VALUES
  ('Festa da Francesinha', '2019-05-01 12:00:00', NULL, 'Guimarães',
   'Convívio do grupo à volta de uma francesinha. Aberto a todos.', 0),
  ('VII Concentração Motard', '2019-08-02 18:00:00', '2019-08-04 11:00:00', 'Lago de São Torcato, Guimarães',
   'Três dias de concentração junto ao Lago de São Torcato. Entrada livre.', 0),
  ('Passeio da Liberdade', '2022-04-25 10:00:00', NULL, 'Guimarães',
   'Passeio do 25 de Abril. Só para quem vem de mota.', 1),
  ('VIII Concentração Motard', '2022-08-05 18:00:00', '2022-08-07 11:00:00', 'São Torcato, Guimarães',
   'A concentração voltou depois de cancelada em 2020. Entrada livre.', 0),
  ('IX Concentração Motard', '2023-08-04 18:00:00', '2023-08-06 11:00:00', 'Lago de São Torcato, Guimarães',
   'Três dias de concentração junto ao Lago de São Torcato. Entrada livre.', 0),
  ('X Concentração Motard', '2024-08-02 18:00:00', '2024-08-04 11:00:00', 'Lago de São Torcato, Guimarães',
   'A décima edição: três dias de atividades a partir de sexta às 18:00, sempre com entrada livre e possibilidade de acampar.', 0),
  ('XI Concentração Motard', '2025-08-01 18:00:00', '2025-08-03 11:00:00', 'São Torcato, Guimarães',
   'Três dias de concentração em São Torcato, de sexta às 18:00 a domingo de manhã. Entrada livre.', 0),
  ('XII Concentração Motard', '2026-07-31 18:00:00', '2026-08-02 11:00:00', 'São Torcato, Guimarães',
   'Três dias de concentração em São Torcato. Entrada livre e possibilidade de acampar.', 0),
  ('XIII Concentração Motard', '2027-07-30 18:00:00', '2027-08-01 11:00:00', 'Lago de São Torcato, Guimarães',
   'Data provável, igual às edições anteriores (fim de semana entre o fim de julho e o início de agosto). Confirma nas redes sociais antes de vir. Entrada livre, aberta a todos, com ou sem mota. Há possibilidade de acampar.', 0);

INSERT INTO produtos (nome, descricao, preco, imagem, imagem_verso, ordem) VALUES
  ('Camisola Oficial', 'Camisola preta com o emblema ao peito e emblema grande nas costas. Tamanhos S a XXL.', NULL,
   'assets/img/loja/t-shirt-preta.jpg', 'assets/img/loja/t-shirt-preta-back.jpg', 1),
  ('Boné Trucker Verde', 'Boné trucker com rede e o símbolo BN bordado.', NULL, 'assets/img/loja/trucker-verde.jpg', NULL, 2),
  ('Boné Trucker Cinza', 'Boné trucker com rede e o símbolo BN bordado.', NULL, 'assets/img/loja/trucker-cinza.jpg', NULL, 3),
  ('Boné Trucker Rosa', 'Boné trucker com rede e o símbolo BN bordado.', NULL, 'assets/img/loja/trucker-rosa.jpg', NULL, 4),
  ('Boné Classic Bege', 'Boné clássico de algodão com o símbolo BN bordado.', NULL, 'assets/img/loja/classic-bege.jpg', NULL, 5),
  ('Boné Classic Preto', 'Boné clássico de algodão com o símbolo BN bordado.', NULL, 'assets/img/loja/classic-preto.jpg', NULL, 6);

INSERT INTO galeria (imagem, legenda, ordem) VALUES
  ('assets/img/hero-1280.jpg', 'Concentração no Parque de São Torcato', 1);
