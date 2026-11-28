-- ============================================================
-- Vorterium — DaggerHeart: imagem (retrato) da ficha
-- Migration: 20240242000000_daggerheart_imagem.sql
-- Aplicar após: 20240241000000_daggerheart_backups.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Cria o bucket dh-portraits, no mesmo molde do dnd-portraits e do altherium-portraits:
-- um arquivo por ficha, caminho "<id da ficha>/portrait". O endereço da imagem fica dentro da própria
-- ficha (dh_sheets.data -> portraitUrl), então a tabela não muda.
-- Quem envia, troca e remove: o dono da ficha ou o mestre da campanha. O bucket é público (a imagem aparece
-- pelo endereço, como os outros retratos), mas listar/apagar/enviar passa pelas regras abaixo.
-- ============================================================

insert into storage.buckets (id, name, public)
values ('dh-portraits', 'dh-portraits', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "dh-portraits: dono ou mestre pode visualizar" on storage.objects;
create policy "dh-portraits: dono ou mestre pode visualizar"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'dh-portraits'
    and exists (
      select 1 from public.dh_sheets s
      where s.id::text = split_part(name, '/', 1)
        and (s.user_id = auth.uid() or public.is_campaign_master(s.campaign_id, auth.uid()))
    )
  );

drop policy if exists "dh-portraits: dono ou mestre pode enviar" on storage.objects;
create policy "dh-portraits: dono ou mestre pode enviar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'dh-portraits'
    and exists (
      select 1 from public.dh_sheets s
      where s.id::text = split_part(name, '/', 1)
        and (s.user_id = auth.uid() or public.is_campaign_master(s.campaign_id, auth.uid()))
    )
  );

drop policy if exists "dh-portraits: dono ou mestre pode atualizar" on storage.objects;
create policy "dh-portraits: dono ou mestre pode atualizar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'dh-portraits'
    and exists (
      select 1 from public.dh_sheets s
      where s.id::text = split_part(name, '/', 1)
        and (s.user_id = auth.uid() or public.is_campaign_master(s.campaign_id, auth.uid()))
    )
  )
  with check (
    bucket_id = 'dh-portraits'
    and exists (
      select 1 from public.dh_sheets s
      where s.id::text = split_part(name, '/', 1)
        and (s.user_id = auth.uid() or public.is_campaign_master(s.campaign_id, auth.uid()))
    )
  );

drop policy if exists "dh-portraits: dono ou mestre pode remover" on storage.objects;
create policy "dh-portraits: dono ou mestre pode remover"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'dh-portraits'
    and exists (
      select 1 from public.dh_sheets s
      where s.id::text = split_part(name, '/', 1)
        and (s.user_id = auth.uid() or public.is_campaign_master(s.campaign_id, auth.uid()))
    )
  );
