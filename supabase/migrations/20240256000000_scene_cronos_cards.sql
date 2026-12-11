-- ============================================================
-- Vorterium — Cenas: cartão de evento da Cronos no quadro da cena
-- Migration: 20240256000000_scene_cronos_cards.sql
-- Aplicar após: 20240255000000_campaign_scenes.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Novo tipo de item do Quadro: 'cronos' (cartão ligado a um evento da Cronos).

alter table public.campaign_board_items
  drop constraint if exists campaign_board_items_kind;

alter table public.campaign_board_items
  add constraint campaign_board_items_kind check (kind in (
    'note', 'text', 'shape', 'image', 'file', 'frame', 'connector', 'drawing', 'timeline', 'component',
    'wiki', 'cena', 'cronos'
  ));
