-- ============================================================
-- Vorterium — Acessos privados do dono saem do ar (guardados, nada é apagado)
-- Migration: 20240260000000_ferramentas_do_dono_guardadas.sql
-- Aplicar após: 20240259000000_dnd_guardado.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Pro lançamento público ninguém tem leitura ampla das campanhas dos outros.
--   1. Tira a policy "dono: le tudo" de TODA tabela do app e dos arquivos (migration 20240243).
--   2. Move roll_nudges e roll_bounds pro schema "guardado": o app (API pública) não enxerga mais, mas as linhas e as
--      regras ficam salvas. Nada é apagado.
-- Rodar JUNTO com a 20240259, na hora de publicar. Pra desfazer: mover as tabelas de volta e rodar de novo a 20240243.
-- ============================================================

do $$
declare
  t record;
begin
  for t in
    select c.relname
    from   pg_class c
    join   pg_namespace n on n.oid = c.relnamespace
    where  n.nspname = 'public'
      and  c.relkind = 'r'
  loop
    execute format('drop policy if exists "dono: le tudo" on public.%I', t.relname);
  end loop;
end;
$$;

drop policy if exists "dono: le todos os arquivos" on storage.objects;

create schema if not exists guardado;
revoke all on schema guardado from public, anon, authenticated;

-- sai da publicação de tempo real antes de mudar de schema
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'roll_nudges') then
    alter publication supabase_realtime drop table public.roll_nudges;
  end if;
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'roll_bounds') then
    alter publication supabase_realtime drop table public.roll_bounds;
  end if;
end;
$$;

alter table if exists public.roll_nudges set schema guardado;
alter table if exists public.roll_bounds set schema guardado;
