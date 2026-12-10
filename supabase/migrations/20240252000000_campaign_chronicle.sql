-- ============================================================
-- Vorterium — Calendário e Cronos (linha do tempo) por campanha
-- Migration: 20240252000000_campaign_chronicle.sql
-- Aplicar após: 20240251000000_campaign_wiki.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
--
--   campaign_calendars        o calendário do mundo (meses, dias da semana,
--                             nome do ano) e a data de "hoje". Uma linha por
--                             campanha. O mestre escreve; todos da campanha leem.
--   campaign_timeline_events  os eventos do Cronos e do Calendário. O jogador só
--                             lê os que o mestre deixou visíveis.
-- ============================================================

-- ── 1. Calendário ─────────────────────────────────────────
create table if not exists public.campaign_calendars (
  campaign_id  uuid primary key references public.campaigns(id) on delete cascade,
  config       jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now(),
  constraint campaign_calendars_config_object check (jsonb_typeof(config) = 'object'),
  constraint campaign_calendars_config_size   check (pg_column_size(config) <= 20000)
);

drop trigger if exists campaign_calendars_updated on public.campaign_calendars;
create trigger campaign_calendars_updated
  before update on public.campaign_calendars
  for each row execute function public.set_updated_at();

alter table public.campaign_calendars enable row level security;

drop policy if exists "calendario: membros leem" on public.campaign_calendars;
create policy "calendario: membros leem"
  on public.campaign_calendars for select
  to authenticated
  using (
    public.is_campaign_master(campaign_id, auth.uid())
    or public.is_campaign_member(campaign_id, auth.uid())
  );

drop policy if exists "calendario: mestre cria" on public.campaign_calendars;
create policy "calendario: mestre cria"
  on public.campaign_calendars for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "calendario: mestre edita" on public.campaign_calendars;
create policy "calendario: mestre edita"
  on public.campaign_calendars for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "calendario: mestre apaga" on public.campaign_calendars;
create policy "calendario: mestre apaga"
  on public.campaign_calendars for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));


-- ── 2. Eventos ────────────────────────────────────────────
create table if not exists public.campaign_timeline_events (
  id             uuid primary key default gen_random_uuid(),
  campaign_id    uuid not null references public.campaigns(id) on delete cascade,
  title          text not null,
  summary        text not null default '',
  body           text not null default '',
  category       text not null default 'historia',
  year           integer not null,
  month          smallint,
  day            smallint,
  end_year       integer,
  end_month      smallint,
  end_day        smallint,
  wiki_entry_id  uuid references public.campaign_wiki_entries(id) on delete set null,
  published      boolean not null default false,
  created_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint campaign_timeline_events_title_len    check (char_length(btrim(title)) between 1 and 120),
  constraint campaign_timeline_events_summary_len  check (char_length(summary) <= 280),
  constraint campaign_timeline_events_body_len     check (char_length(body) <= 60000),
  constraint campaign_timeline_events_category_len check (char_length(category) between 1 and 30),
  constraint campaign_timeline_events_year_range   check (year between -1000000 and 1000000),
  constraint campaign_timeline_events_month_range  check (month is null or month between 1 and 24),
  constraint campaign_timeline_events_day_range    check (day is null or day between 1 and 100),
  constraint campaign_timeline_events_day_needs_month check (day is null or month is not null),
  constraint campaign_timeline_events_end_year_range  check (end_year is null or end_year between -1000000 and 1000000),
  constraint campaign_timeline_events_end_month_range check (end_month is null or end_month between 1 and 24),
  constraint campaign_timeline_events_end_day_range   check (end_day is null or end_day between 1 and 100),
  constraint campaign_timeline_events_end_day_needs_month check (end_day is null or end_month is not null),
  constraint campaign_timeline_events_end_needs_year  check ((end_month is null and end_day is null) or end_year is not null)
);

create index if not exists campaign_timeline_events_campaign_idx
  on public.campaign_timeline_events (campaign_id, year, month, day);

drop trigger if exists campaign_timeline_events_updated on public.campaign_timeline_events;
create trigger campaign_timeline_events_updated
  before update on public.campaign_timeline_events
  for each row execute function public.set_updated_at();

-- Quem criou fica sendo quem estava logado; a campanha nunca muda; a entrada da
-- Wiki ligada tem que ser da mesma campanha.
create or replace function public.campaign_timeline_events_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.campaign_id := old.campaign_id;
    new.created_by  := old.created_by;
    new.created_at  := old.created_at;
  end if;
  if new.wiki_entry_id is not null and not exists (
    select 1 from public.campaign_wiki_entries w
    where w.id = new.wiki_entry_id and w.campaign_id = new.campaign_id
  ) then
    raise exception 'A entrada da Wiki precisa ser da mesma campanha.';
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_timeline_events_guard on public.campaign_timeline_events;
create trigger campaign_timeline_events_guard
  before insert or update on public.campaign_timeline_events
  for each row execute function public.campaign_timeline_events_guard();

-- Limite de eventos por campanha.
create or replace function public.campaign_timeline_events_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.campaign_timeline_events where campaign_id = new.campaign_id) > 3000 then
    raise exception 'O Cronos chegou ao limite de 3000 eventos.' using errcode = '54000';
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_timeline_events_limit on public.campaign_timeline_events;
create trigger campaign_timeline_events_limit
  after insert on public.campaign_timeline_events
  for each row execute function public.campaign_timeline_events_limit();

alter table public.campaign_timeline_events enable row level security;

drop policy if exists "cronos: mestre ve tudo, jogador ve o visivel" on public.campaign_timeline_events;
create policy "cronos: mestre ve tudo, jogador ve o visivel"
  on public.campaign_timeline_events for select
  to authenticated
  using (
    public.is_campaign_master(campaign_id, auth.uid())
    or (published and public.is_campaign_member(campaign_id, auth.uid()))
  );

drop policy if exists "cronos: mestre cria" on public.campaign_timeline_events;
create policy "cronos: mestre cria"
  on public.campaign_timeline_events for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "cronos: mestre edita" on public.campaign_timeline_events;
create policy "cronos: mestre edita"
  on public.campaign_timeline_events for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "cronos: mestre apaga" on public.campaign_timeline_events;
create policy "cronos: mestre apaga"
  on public.campaign_timeline_events for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));

-- Recursos guardados no Painel de controle: sem linha em site_features, os
-- recursos 'calendario' e 'cronos' nascem guardados (só o dono vê).
