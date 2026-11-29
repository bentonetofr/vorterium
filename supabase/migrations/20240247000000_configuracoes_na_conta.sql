-- ============================================================
-- Vorterium — Configurações do site guardadas na conta
-- Migration: 20240247000000_configuracoes_na_conta.sql
-- Aplicar após: 20240246000000_daggerheart_pedidos.sql
--
-- As configurações (volumes, tamanho do texto, acessibilidade, dados na tela) ficavam só no navegador (localStorage). No celular o
-- navegador apaga isso com facilidade (navegador de dentro do WhatsApp ou Instagram, aba privada, limpeza automática do Safari), e a
-- pessoa voltava e encontrava tudo no padrão. Agora ficam também no perfil, como o tema, e voltam em qualquer aparelho.
-- ============================================================

alter table public.profiles
  add column if not exists site_settings jsonb;

alter table public.profiles drop constraint if exists profiles_site_settings_shape;
alter table public.profiles add constraint profiles_site_settings_shape
  check (site_settings is null or (jsonb_typeof(site_settings) = 'object' and pg_column_size(site_settings) <= 4096));
