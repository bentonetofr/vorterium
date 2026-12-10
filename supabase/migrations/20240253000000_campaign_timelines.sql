-- ============================================================
-- Vorterium — várias linhas do tempo por campanha (Cronos horizontal)
-- Migration: 20240253000000_campaign_timelines.sql
-- Aplicar após: 20240252000000_campaign_chronicle.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
--
--   campaign_timelines   cada campanha pode ter várias linhas do tempo
--                        ("História do mundo", "Os vilões"…). O mestre escreve;
--                        o jogador só vê as que estão visíveis.
--   campaign_timeline_events ganha a coluna timeline_id (a qual linha o evento
--                        pertence). Eventos que já existiam vão para uma linha
--                        "Linha do tempo" criada aqui.
-- ============================================================

-- ── 1. Linhas do tempo ────────────────────────────────────
create table if not exists public.campaign_timelines (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references public.campaigns(id) on delete cascade,
  name         text not null,
  published    boolean not null default true,
  position     integer not null default 0,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint campaign_timelines_name_len check (char_length(btrim(name)) between 1 and 60)
);

create index if not exists campaign_timelines_campaign_idx
  on public.campaign_timelines (campaign_id, position, created_at);

create or replace function public.campaign_timelines_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
    if (select count(*) from public.campaign_timelines where campaign_id = new.campaign_id) >= 30 then
      raise exception 'A campanha chegou ao limite de 30 linhas do tempo.' using errcode = '54000';
    end if;
  else
    new.campaign_id := old.campaign_id;
    new.created_by  := old.created_by;
    new.created_at  := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists campaign_timelines_guard on public.campaign_timelines;
create trigger campaign_timelines_guard
  before insert or update on public.campaign_timelines
  for each row execute function public.campaign_timelines_guard();

alter table public.campaign_timelines enable row level security;

drop policy if exists "linhas do tempo: mestre ve tudo, jogador ve as visiveis" on public.campaign_timelines;
create policy "linhas do tempo: mestre ve tudo, jogador ve as visiveis"
  on public.campaign_timelines for select
  to authenticated
  using (
    public.is_campaign_master(campaign_id, auth.uid())
    or (published and public.is_campaign_member(campaign_id, auth.uid()))
  );

drop policy if exists "linhas do tempo: mestre cria" on public.campaign_timelines;
create policy "linhas do tempo: mestre cria"
  on public.campaign_timelines for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "linhas do tempo: mestre edita" on public.campaign_timelines;
create policy "linhas do tempo: mestre edita"
  on public.campaign_timelines for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "linhas do tempo: mestre apaga" on public.campaign_timelines;
create policy "linhas do tempo: mestre apaga"
  on public.campaign_timelines for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));


-- ── 2. Eventos passam a ter linha do tempo ────────────────
alter table public.campaign_timeline_events
  add column if not exists timeline_id uuid references public.campaign_timelines(id) on delete cascade;

create index if not exists campaign_timeline_events_timeline_idx
  on public.campaign_timeline_events (timeline_id);

-- Os eventos que já existiam vão para uma linha "Linha do tempo" (uma por campanha).
insert into public.campaign_timelines (campaign_id, name, published, position)
select distinct e.campaign_id, 'Linha do tempo', true, 0
from public.campaign_timeline_events e
where e.timeline_id is null
  and not exists (select 1 from public.campaign_timelines t where t.campaign_id = e.campaign_id);

update public.campaign_timeline_events e
set timeline_id = (
  select t.id from public.campaign_timelines t
  where t.campaign_id = e.campaign_id
  order by t.position, t.created_at
  limit 1
)
where e.timeline_id is null;

-- A linha escolhida tem que ser da mesma campanha (e a entrada da Wiki também).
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
  if new.timeline_id is not null and not exists (
    select 1 from public.campaign_timelines t
    where t.id = new.timeline_id and t.campaign_id = new.campaign_id
  ) then
    raise exception 'A linha do tempo precisa ser da mesma campanha.';
  end if;
  return new;
end;
$$;

-- O jogador só lê eventos visíveis de linhas visíveis.
drop policy if exists "cronos: mestre ve tudo, jogador ve o visivel" on public.campaign_timeline_events;
create policy "cronos: mestre ve tudo, jogador ve o visivel"
  on public.campaign_timeline_events for select
  to authenticated
  using (
    public.is_campaign_master(campaign_id, auth.uid())
    or (
      published
      and public.is_campaign_member(campaign_id, auth.uid())
      and (
        timeline_id is null
        or exists (select 1 from public.campaign_timelines t where t.id = timeline_id and t.published)
      )
    )
  );

-- Recurso guardado no Painel de controle: continua sendo o 'cronos'.
