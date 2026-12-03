-- Cada foto da galeria pertence a um evento criado na app.
-- A foto de exemplo (sem evento) sai da galeria; continua a ser a imagem de topo do site.
delete from public.galeria where imagem like 'assets/%';

alter table public.galeria
  add column evento_id bigint not null references public.eventos (id) on delete cascade;
create index galeria_evento on public.galeria (evento_id, ordem, id desc);

-- O público só vê fotos de eventos visíveis; o presidente vê todas
drop policy "galeria: ver" on public.galeria;
create policy "galeria: público vê fotos de eventos visíveis" on public.galeria for select to anon
  using (exists (select 1 from public.eventos e where e.id = evento_id and e.visivel));
create policy "galeria: sessão vê fotos visíveis ou tudo (presidente)" on public.galeria for select to authenticated
  using (exists (select 1 from public.eventos e where e.id = evento_id and e.visivel) or (select public.e_admin()));
