-- Segurança: a conta do presidente usava o endereço técnico presidente@brigadanoturna.app,
-- mas o domínio brigadanoturna.app não está registado. Quem o registasse podia pedir
-- "recuperar palavra-passe" para esse endereço e ficar com a conta.
-- Passa a usar o domínio da associação (brigadanoturna.pt), que só vocês controlam.
-- A palavra-passe não muda.

update auth.users
   set email = 'presidente@brigadanoturna.pt', updated_at = now()
 where email = 'presidente@brigadanoturna.app';

update auth.identities
   set identity_data = identity_data || jsonb_build_object('email', 'presidente@brigadanoturna.pt'),
       updated_at = now()
 where provider = 'email' and identity_data ->> 'email' = 'presidente@brigadanoturna.app';

-- A função da primeira configuração passa também a usar o novo endereço
create or replace function public.definir_palavra_passe(palavra_passe text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := gen_random_uuid();
  conta constant text := 'presidente@brigadanoturna.pt';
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

