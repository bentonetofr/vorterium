-- ============================================================
-- Vorterium — Cenas: o conteúdo estruturado da cena
-- Migration: 20240257000000_scene_content.sql
-- Aplicar após: 20240256000000_scene_cronos_cards.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- A cena deixa de ser só um quadro e vira um documento: palco (local, data, clima),
-- elenco (com o que cada um quer, esconde e faz sob pressão), o que está em jogo,
-- segredos, caminhos em árvore (com os efeitos de cada um) e anotações.
-- Tudo isso mora numa coluna jsonb na própria linha da cena (só o mestre lê e grava,
-- pelas regras que a tabela já tem).

alter table public.campaign_scenes
  add column if not exists content jsonb not null default '{}'::jsonb;

do $$
begin
  alter table public.campaign_scenes
    add constraint campaign_scenes_content_size
    check (jsonb_typeof(content) = 'object' and pg_column_size(content) <= 262144);
exception when duplicate_object then null;
end;
$$;
