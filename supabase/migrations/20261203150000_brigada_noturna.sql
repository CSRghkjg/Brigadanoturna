-- Brigada Noturna: base de dados no Supabase
-- Site público (só lê o que é visível e envia dúvidas) + app do presidente (gere tudo).
-- As permissões estão nas regras RLS: a chave pública do site não dá para mais nada.

-- =====================================================================
-- Tabelas
-- =====================================================================
create table public.eventos (
  id bigint generated always as identity primary key,
  titulo text not null check (char_length(titulo) between 1 and 120),
  data_inicio timestamptz not null,
  data_fim timestamptz,
  local text not null check (char_length(local) between 1 and 160),
  descricao text check (char_length(descricao) <= 3000),
  so_mota boolean not null default false,          -- true = passeio (só quem vem de mota)
  imagem text,
  visivel boolean not null default true,
  criado_em timestamptz not null default now(),
  check (data_fim is null or data_fim >= data_inicio)
);
create index eventos_visivel_data on public.eventos (visivel, data_inicio);

create table public.duvidas (
  id bigint generated always as identity primary key,
  nome text not null check (char_length(nome) between 1 and 100),
  email text not null check (char_length(email) <= 150 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  mensagem text not null check (char_length(mensagem) between 1 and 3000),
  estado text not null default 'nova' check (estado in ('nova', 'respondida', 'arquivada')),
  resposta text check (char_length(resposta) <= 5000),
  respondida_em timestamptz,
  publicar_faq boolean not null default false,     -- mostrar no site como pergunta frequente
  ip_hash text,                                    -- só para limitar spam
  criada_em timestamptz not null default now()
);
create index duvidas_estado on public.duvidas (estado, criada_em desc);
create index duvidas_ip on public.duvidas (ip_hash, criada_em);

create table public.galeria (
  id bigint generated always as identity primary key,
  imagem text not null,
  legenda text check (char_length(legenda) <= 160),
  ordem integer not null default 0,
  criada_em timestamptz not null default now()
);

create table public.produtos (
  id bigint generated always as identity primary key,
  nome text not null check (char_length(nome) between 1 and 100),
  descricao text check (char_length(descricao) <= 2000),
  preco numeric(6, 2) check (preco between 0 and 9999),
  imagem text,
  imagem_verso text,
  visivel boolean not null default true,
  ordem integer not null default 0
);

-- Quem é o presidente (conta do Supabase Auth com direito a gerir o site)
create table public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

-- =====================================================================
-- Funções
-- =====================================================================
-- A pessoa com sessão iniciada é o presidente?
create function public.e_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.administradores where user_id = (select auth.uid()));
$$;

-- Já existe presidente? (a app usa isto para mostrar "criar conta" só na primeira vez)
create function public.ha_presidente()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.administradores);
$$;

-- A primeira conta que chamar isto torna-se presidente; depois fica fechado.
create function public.reivindicar_presidencia()
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão em falta.';
  end if;
  lock table public.administradores in exclusive mode;
  if exists (select 1 from public.administradores) then
    return exists (select 1 from public.administradores where user_id = (select auth.uid()));
  end if;
  insert into public.administradores (user_id) values ((select auth.uid()));
  return true;
end;
$$;

-- Perguntas frequentes para o site (sem nomes nem emails)
create function public.perguntas_frequentes()
returns table (pergunta text, resposta text)
language sql stable security definer set search_path = ''
as $$
  select d.mensagem, d.resposta
  from public.duvidas d
  where d.publicar_faq and d.estado = 'respondida' and d.resposta is not null
  order by d.respondida_em desc nulls last
  limit 10;
$$;

-- Ao receber uma dúvida do site: limpa campos que o público não pode definir e trava spam
create function public.antes_de_nova_duvida()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  cabecalhos json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(split_part(cabecalhos ->> 'x-forwarded-for', ',', 1), cabecalhos ->> 'cf-connecting-ip', '');
begin
  if public.e_admin() then
    return new;
  end if;
  new.estado := 'nova';
  new.resposta := null;
  new.respondida_em := null;
  new.publicar_faq := false;
  new.criada_em := now();
  new.ip_hash := md5(ip || '|brigada-noturna');
  if (select count(*) from public.duvidas
      where ip_hash = new.ip_hash and criada_em > now() - interval '15 minutes') >= 3 then
    raise exception 'Já enviaste várias mensagens. Espera uns minutos antes de enviar outra.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger duvidas_antes_inserir
  before insert on public.duvidas
  for each row execute function public.antes_de_nova_duvida();

revoke all on function public.e_admin() from public;
revoke all on function public.ha_presidente() from public;
revoke all on function public.reivindicar_presidencia() from public;
revoke all on function public.perguntas_frequentes() from public;
revoke all on function public.antes_de_nova_duvida() from public;
grant execute on function public.e_admin() to anon, authenticated;
grant execute on function public.ha_presidente() to anon, authenticated;
grant execute on function public.reivindicar_presidencia() to authenticated;
grant execute on function public.perguntas_frequentes() to anon, authenticated;

-- =====================================================================
-- Regras de acesso (RLS)
-- =====================================================================
alter table public.eventos enable row level security;
alter table public.duvidas enable row level security;
alter table public.galeria enable row level security;
alter table public.produtos enable row level security;
alter table public.administradores enable row level security;

-- Eventos: o público vê os visíveis; o presidente vê e muda tudo
create policy "eventos: ver visíveis" on public.eventos for select to anon, authenticated
  using (visivel or (select public.e_admin()));
create policy "eventos: presidente cria" on public.eventos for insert to authenticated
  with check ((select public.e_admin()));
create policy "eventos: presidente altera" on public.eventos for update to authenticated
  using ((select public.e_admin())) with check ((select public.e_admin()));
create policy "eventos: presidente apaga" on public.eventos for delete to authenticated
  using ((select public.e_admin()));

-- Produtos: igual aos eventos
create policy "produtos: ver visíveis" on public.produtos for select to anon, authenticated
  using (visivel or (select public.e_admin()));
create policy "produtos: presidente cria" on public.produtos for insert to authenticated
  with check ((select public.e_admin()));
create policy "produtos: presidente altera" on public.produtos for update to authenticated
  using ((select public.e_admin())) with check ((select public.e_admin()));
create policy "produtos: presidente apaga" on public.produtos for delete to authenticated
  using ((select public.e_admin()));

-- Galeria: toda pública; só o presidente muda
create policy "galeria: ver" on public.galeria for select to anon, authenticated using (true);
create policy "galeria: presidente cria" on public.galeria for insert to authenticated
  with check ((select public.e_admin()));
create policy "galeria: presidente altera" on public.galeria for update to authenticated
  using ((select public.e_admin())) with check ((select public.e_admin()));
create policy "galeria: presidente apaga" on public.galeria for delete to authenticated
  using ((select public.e_admin()));

-- Dúvidas: o público só pode ENVIAR (nunca ler); o presidente lê, responde e apaga
create policy "duvidas: público envia" on public.duvidas for insert to anon, authenticated
  with check (true);
create policy "duvidas: presidente lê" on public.duvidas for select to authenticated
  using ((select public.e_admin()));
create policy "duvidas: presidente responde" on public.duvidas for update to authenticated
  using ((select public.e_admin())) with check ((select public.e_admin()));
create policy "duvidas: presidente apaga" on public.duvidas for delete to authenticated
  using ((select public.e_admin()));

-- Administradores: cada um só vê a própria linha; escrever só pela função
create policy "administradores: ver a própria" on public.administradores for select to authenticated
  using (user_id = (select auth.uid()));

-- O público só pode inserir estas colunas nas dúvidas (o resto é posto pelo trigger)
revoke insert on public.duvidas from anon;
grant insert (nome, email, mensagem) on public.duvidas to anon;

-- =====================================================================
-- Fotos (Supabase Storage): leitura pública, escrita só do presidente
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', true, 15728640, array['image/jpeg', 'image/png', 'image/webp']);

create policy "imagens: presidente carrega" on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens' and (select public.e_admin()));
create policy "imagens: presidente altera" on storage.objects for update to authenticated
  using (bucket_id = 'imagens' and (select public.e_admin()));
create policy "imagens: presidente apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'imagens' and (select public.e_admin()));

-- =====================================================================
-- Dados iniciais (eventos reais do Facebook do grupo e da Revista Motos)
-- =====================================================================
insert into public.eventos (titulo, data_inicio, data_fim, local, descricao, so_mota) values
  ('Festa da Francesinha', '2019-05-01 12:00 Europe/Lisbon', null, 'Guimarães',
   'Convívio do grupo à volta de uma francesinha. Aberto a todos.', false),
  ('VII Concentração Motard', '2019-08-02 18:00 Europe/Lisbon', '2019-08-04 11:00 Europe/Lisbon', 'Lago de São Torcato, Guimarães',
   'Três dias de concentração junto ao Lago de São Torcato. Entrada livre.', false),
  ('Passeio da Liberdade', '2022-04-25 10:00 Europe/Lisbon', null, 'Guimarães',
   'Passeio do 25 de Abril. Só para quem vem de mota.', true),
  ('VIII Concentração Motard', '2022-08-05 18:00 Europe/Lisbon', '2022-08-07 11:00 Europe/Lisbon', 'São Torcato, Guimarães',
   'A concentração voltou depois de cancelada em 2020. Entrada livre.', false),
  ('IX Concentração Motard', '2023-08-04 18:00 Europe/Lisbon', '2023-08-06 11:00 Europe/Lisbon', 'Lago de São Torcato, Guimarães',
   'Três dias de concentração junto ao Lago de São Torcato. Entrada livre.', false),
  ('X Concentração Motard', '2024-08-02 18:00 Europe/Lisbon', '2024-08-04 11:00 Europe/Lisbon', 'Lago de São Torcato, Guimarães',
   'A décima edição: três dias de atividades a partir de sexta às 18:00, sempre com entrada livre e possibilidade de acampar.', false),
  ('XI Concentração Motard', '2025-08-01 18:00 Europe/Lisbon', '2025-08-03 11:00 Europe/Lisbon', 'São Torcato, Guimarães',
   'Três dias de concentração em São Torcato, de sexta às 18:00 a domingo de manhã. Entrada livre.', false),
  ('XII Concentração Motard', '2026-07-31 18:00 Europe/Lisbon', '2026-08-02 11:00 Europe/Lisbon', 'São Torcato, Guimarães',
   'Três dias de concentração em São Torcato. Entrada livre e possibilidade de acampar.', false),
  ('XIII Concentração Motard', '2027-07-30 18:00 Europe/Lisbon', '2027-08-01 11:00 Europe/Lisbon', 'Lago de São Torcato, Guimarães',
   'Data provável, igual às edições anteriores (fim de semana entre o fim de julho e o início de agosto). Confirma nas redes sociais antes de vir. Entrada livre, aberta a todos, com ou sem mota. Há possibilidade de acampar.', false);

insert into public.produtos (nome, descricao, preco, imagem, imagem_verso, ordem) values
  ('Camisola Oficial', 'Camisola preta com o emblema ao peito e emblema grande nas costas. Tamanhos S a XXL.', null,
   'assets/img/loja/t-shirt-preta.jpg', 'assets/img/loja/t-shirt-preta-back.jpg', 1),
  ('Boné Trucker Verde', 'Boné trucker com rede e o símbolo BN bordado.', null, 'assets/img/loja/trucker-verde.jpg', null, 2),
  ('Boné Trucker Cinza', 'Boné trucker com rede e o símbolo BN bordado.', null, 'assets/img/loja/trucker-cinza.jpg', null, 3),
  ('Boné Trucker Rosa', 'Boné trucker com rede e o símbolo BN bordado.', null, 'assets/img/loja/trucker-rosa.jpg', null, 4),
  ('Boné Classic Bege', 'Boné clássico de algodão com o símbolo BN bordado.', null, 'assets/img/loja/classic-bege.jpg', null, 5),
  ('Boné Classic Preto', 'Boné clássico de algodão com o símbolo BN bordado.', null, 'assets/img/loja/classic-preto.jpg', null, 6);

insert into public.galeria (imagem, legenda, ordem) values
  ('assets/img/hero-1280.jpg', 'Concentração no Parque de São Torcato', 1);
