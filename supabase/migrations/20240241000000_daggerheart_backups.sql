-- ============================================================
-- Vorterium — DaggerHeart: backup da ficha do jogador
-- Migration: 20240241000000_daggerheart_backups.sql
-- Aplicar após: 20240240000000_daggerheart_medo_mestre.sql
--
--   • dh_sheet_backups: cópias da ficha (jsonb) guardadas na CONTA do jogador. Continuam existindo se a ficha for excluída
--     (ou até a campanha): o jogador pode usar o backup numa ficha futura, de qualquer campanha de DaggerHeart.
--   • Só o dono vê, cria e apaga os próprios backups (nem o mestre vê). No máximo 30 por conta.
-- ============================================================

create table if not exists public.dh_sheet_backups (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null default auth.uid() references public.profiles(id) on delete cascade,
  campaign_id    uuid        references public.campaigns(id) on delete set null,
  campaign_name  text,
  character_name text,
  label          text        not null default '',
  data           jsonb       not null,
  created_at     timestamptz not null default now()
);

create index if not exists dh_sheet_backups_user_idx on public.dh_sheet_backups (user_id, created_at desc);

alter table public.dh_sheet_backups drop constraint if exists dh_sheet_backups_data_size;
alter table public.dh_sheet_backups add constraint dh_sheet_backups_data_size check (pg_column_size(data) < 400000);

-- limite por conta (a tela mostra o aviso quando passa)
create or replace function public.dh_sheet_backups_limit()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.dh_sheet_backups where user_id = new.user_id) >= 30 then
    raise exception 'LIMITE_BACKUPS';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_dh_sheet_backups_limit on public.dh_sheet_backups;
create trigger trg_dh_sheet_backups_limit
  before insert on public.dh_sheet_backups
  for each row execute function public.dh_sheet_backups_limit();

alter table public.dh_sheet_backups enable row level security;

drop policy if exists "dh_backups_select" on public.dh_sheet_backups;
create policy "dh_backups_select" on public.dh_sheet_backups for select
  using (user_id = auth.uid());

drop policy if exists "dh_backups_insert" on public.dh_sheet_backups;
create policy "dh_backups_insert" on public.dh_sheet_backups for insert
  with check (user_id = auth.uid());

drop policy if exists "dh_backups_delete" on public.dh_sheet_backups;
create policy "dh_backups_delete" on public.dh_sheet_backups for delete
  using (user_id = auth.uid());
