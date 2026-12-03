-- Permissões das tabelas (este projeto não dá permissões automáticas a tabelas novas).
-- As regras RLS continuam a decidir QUE linhas cada um pode ver ou mudar.
grant select on public.eventos, public.produtos, public.galeria to anon, authenticated;
grant insert, update, delete on public.eventos, public.produtos, public.galeria to authenticated;
grant select, insert, update, delete on public.duvidas to authenticated;
grant select on public.administradores to authenticated;
-- o público só pode escrever nome, email e mensagem nas dúvidas (o resto é posto pelo trigger)
grant insert (nome, email, mensagem) on public.duvidas to anon;

-- Anti-spam mais robusto: além do endereço de internet, limita por email e no total
create or replace function public.antes_de_nova_duvida()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  cabecalhos json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(nullif(split_part(cabecalhos ->> 'x-forwarded-for', ',', 1), ''), cabecalhos ->> 'cf-connecting-ip', '');
begin
  if public.e_admin() then
    return new;
  end if;
  new.estado := 'nova';
  new.resposta := null;
  new.respondida_em := null;
  new.publicar_faq := false;
  new.criada_em := now();
  new.email := lower(trim(new.email));
  new.ip_hash := md5(ip || '|brigada-noturna');
  if (select count(*) from public.duvidas
      where (ip_hash = new.ip_hash or email = new.email)
        and criada_em > now() - interval '15 minutes') >= 3 then
    raise exception 'Já enviaste várias mensagens. Espera uns minutos antes de enviar outra.'
      using errcode = 'P0001';
  end if;
  if (select count(*) from public.duvidas where criada_em > now() - interval '15 minutes') >= 30 then
    raise exception 'Estamos a receber muitas mensagens neste momento. Tenta daqui a pouco.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.antes_de_nova_duvida() from public;
create index if not exists duvidas_email on public.duvidas (email, criada_em);
