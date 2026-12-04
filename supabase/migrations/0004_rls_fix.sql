-- Correção: em projetos novos do Supabase, funções "security definer" não ignoram o RLS.
-- 1) Regras do dono passam a checar a barbearia direto (sem função intermediária).
-- 2) As funções públicas (agendar, ver horários) podem ler/gravar como postgres.
-- 3) Upload de imagem precisa de permissão de leitura na pasta da barbearia.
do $$ declare t text; begin
  foreach t in array array['services','professionals','customers','bookings','promotions','ads','blocks'] loop
    execute format('drop policy if exists %1$s_owner on public.%1$s', t);
    execute format('create policy %1$s_owner on public.%1$s for all to authenticated
      using (shop_id in (select id from public.shops where owner_id = auth.uid()))
      with check (shop_id in (select id from public.shops where owner_id = auth.uid()))', t);
    execute format('drop policy if exists %1$s_definer on public.%1$s', t);
    execute format('create policy %1$s_definer on public.%1$s for all to postgres using (true) with check (true)', t);
  end loop;
end $$;
drop policy if exists shops_definer on public.shops;
create policy shops_definer on public.shops for all to postgres using (true) with check (true);

drop policy if exists media_owner_sel on storage.objects;
create policy media_owner_sel on storage.objects for select to authenticated
  using (bucket_id = 'media' and exists (select 1 from public.shops where id::text = (storage.foldername(name))[1] and owner_id = auth.uid()));
