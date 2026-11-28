-- ────────────────────────────────────────────────────────
-- Ajuste do próximo dado (roll_nudges, migration 20240230): modos de Dualidade do DaggerHeart.
-- Além de máximo, mínimo e número, o ajuste pode escolher o resultado do próximo teste de Dualidade do jogador:
-- esperança, medo, crítico ou falha. Só muda o que a coluna `mode` aceita.
-- ────────────────────────────────────────────────────────

alter table public.roll_nudges drop constraint if exists roll_nudges_mode_check;
alter table public.roll_nudges add constraint roll_nudges_mode_check
  check (mode in ('max', 'min', 'fixed', 'esperanca', 'medo', 'critico', 'falha'));
