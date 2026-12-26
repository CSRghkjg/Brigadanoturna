-- 1) Resumo dos álbuns: o site mostra os cartões com 1 pedido pequeno, em vez de
--    descarregar a lista de todas as fotos. As fotos de cada álbum só se pedem ao abri-lo.
--    SECURITY INVOKER: continuam a valer as regras RLS (só eventos visíveis).
create or replace function public.albuns()
returns table (evento_id bigint, n bigint, fotos jsonb, legenda text)
language sql stable security invoker set search_path = ''
as $$
  select e.id, c.n,
    (select jsonb_agg(f.imagem) from (
       select g.imagem from public.galeria g where g.evento_id = e.id order by g.ordem, g.id limit 2) f),
    (select g.legenda from public.galeria g
      where g.evento_id = e.id and g.legenda <> '' order by g.ordem, g.id limit 1)
  from public.eventos e
  cross join lateral (select count(*) as n from public.galeria g where g.evento_id = e.id) c
  where e.visivel and c.n > 0
$$;
revoke all on function public.albuns() from public;
grant execute on function public.albuns() to anon, authenticated;

-- 2) A conta do presidente já existe: definir a primeira palavra-passe deixa de estar aberto ao público.
--    (Para configurar tudo de novo: grant execute on function public.definir_palavra_passe(text) to anon;)
revoke execute on function public.definir_palavra_passe(text) from public, anon, authenticated;

-- 3) Só as permissões que o site e a app usam mesmo.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- 4) Limite de mensagens: usar o IP verdadeiro (posto pela Cloudflare) e não o primeiro
--    valor de x-forwarded-for, que quem envia pode inventar.
create or replace function public.antes_de_nova_duvida()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  cabecalhos json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(nullif(cabecalhos ->> 'cf-connecting-ip', ''), nullif(trim(split_part(cabecalhos ->> 'x-forwarded-for', ',', 1)), ''), '');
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

notify pgrst, 'reload schema';
