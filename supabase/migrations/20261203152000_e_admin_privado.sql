-- e_admin() deixa de ser chamável sem sessão: as regras do público já não precisam dela.
drop policy "eventos: ver visíveis" on public.eventos;
create policy "eventos: público vê visíveis" on public.eventos for select to anon using (visivel);
create policy "eventos: sessão vê visíveis ou tudo (presidente)" on public.eventos for select to authenticated
  using (visivel or (select public.e_admin()));

drop policy "produtos: ver visíveis" on public.produtos;
create policy "produtos: público vê visíveis" on public.produtos for select to anon using (visivel);
create policy "produtos: sessão vê visíveis ou tudo (presidente)" on public.produtos for select to authenticated
  using (visivel or (select public.e_admin()));

drop policy "duvidas: público envia" on public.duvidas;
create policy "duvidas: público envia" on public.duvidas for insert to anon with check (true);
create policy "duvidas: sessão envia" on public.duvidas for insert to authenticated with check (true);

revoke execute on function public.e_admin() from anon;

-- As duas funções públicas são intencionais e só devolvem dados sem nada pessoal:
comment on function public.ha_presidente() is 'Pública de propósito: devolve só verdadeiro/falso (a app mostra "criar conta" na primeira vez).';
comment on function public.perguntas_frequentes() is 'Pública de propósito: devolve só pergunta e resposta das dúvidas marcadas para o site, sem nome nem email.';
