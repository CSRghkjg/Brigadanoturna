-- A área do presidente abre só com UMA palavra-passe (sem email).
-- Por trás continua a ser uma conta do Supabase Auth, com um identificador fixo,
-- e a base de dados não deixa existir mais nenhuma conta.

-- 1) Nunca pode existir mais de uma conta (bloqueia também registos pela API do Auth)
create function public.so_uma_conta()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'Já existe a conta do presidente.';
  end if;
  return new;
end;
$$;
revoke all on function public.so_uma_conta() from public, anon, authenticated;
create trigger so_uma_conta before insert on auth.users
  for each row execute function public.so_uma_conta();

-- 2) Primeira vez: define a palavra-passe única (só funciona enquanto não houver conta)
create function public.definir_palavra_passe(palavra_passe text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := gen_random_uuid();
  conta constant text := 'presidente@brigadanoturna.app';
begin
  lock table public.administradores in exclusive mode;
  if exists (select 1 from auth.users) or exists (select 1 from public.administradores) then
    raise exception 'A palavra-passe já foi definida.';
  end if;
  if length(coalesce(palavra_passe, '')) < 8 then
    raise exception 'Usa pelo menos 8 caracteres.';
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', conta,
    extensions.crypt(palavra_passe, extensions.gen_salt('bf')), now(),
    '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', now(), now());
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', conta, 'email_verified', true), 'email', now(), now());
  insert into public.administradores (user_id) values (uid);
  return true;
end;
$$;
revoke all on function public.definir_palavra_passe(text) from public;
grant execute on function public.definir_palavra_passe(text) to anon;
