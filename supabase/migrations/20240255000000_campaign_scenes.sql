-- ============================================================
-- Vorterium — Cenas: o montador de cenas do mestre
-- Migration: 20240255000000_campaign_scenes.sql
-- Aplicar após: 20240254000000_vortable_salas.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Uma cena é uma tela infinita (a mesma do Quadro), só do mestre, que nasce com
-- sete espaços e aceita cartões vivos da Wiki e cartões que levam a outras cenas.
--
--  • campaign_scenes: a lista de cenas da campanha (título, situação, ordem).
--    Só os mestres da campanha leem e gravam.
--  • Os itens de cada cena ficam em campaign_board_items com board = 'cena:<id>'.
--    As regras do Quadro já fecham tudo que não é 'geral' para os mestres.
--  • Dois tipos novos de item: 'wiki' (cartão ligado a uma entrada da Wiki) e
--    'cena' (cartão que leva a outra cena).
--  • Apagar a cena apaga os itens dela.

create table if not exists public.campaign_scenes (
  id          uuid        primary key default gen_random_uuid(),
  campaign_id uuid        not null references public.campaigns(id) on delete cascade,
  title       text        not null default 'Cena nova' check (char_length(title) between 1 and 120),
  status      text        not null default 'rascunho' check (status in ('rascunho', 'pronta', 'jogada')),
  position    integer     not null default 0,
  -- Os sete espaços já foram criados na tela da cena (acontece uma vez só).
  seeded      boolean     not null default false,
  created_by  uuid        references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_campaign_scenes_campaign
  on public.campaign_scenes (campaign_id, position);

alter table public.campaign_scenes enable row level security;

drop policy if exists "cenas: mestre le" on public.campaign_scenes;
create policy "cenas: mestre le"
  on public.campaign_scenes for select
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "cenas: mestre cria" on public.campaign_scenes;
create policy "cenas: mestre cria"
  on public.campaign_scenes for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "cenas: mestre edita" on public.campaign_scenes;
create policy "cenas: mestre edita"
  on public.campaign_scenes for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "cenas: mestre apaga" on public.campaign_scenes;
create policy "cenas: mestre apaga"
  on public.campaign_scenes for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));

-- Quem criou e as horas são sempre os verdadeiros; a campanha não muda depois.
create or replace function public.campaign_scenes_guard()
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
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists campaign_scenes_guard on public.campaign_scenes;
create trigger campaign_scenes_guard
  before insert or update on public.campaign_scenes
  for each row execute function public.campaign_scenes_guard();

-- Apagar a cena leva os itens dela junto.
create or replace function public.campaign_scenes_cleanup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.campaign_board_items
   where campaign_id = old.campaign_id
     and board = 'cena:' || old.id::text;
  return old;
end;
$$;

drop trigger if exists campaign_scenes_cleanup on public.campaign_scenes;
create trigger campaign_scenes_cleanup
  after delete on public.campaign_scenes
  for each row execute function public.campaign_scenes_cleanup();

-- ── Quadro: o board agora também pode ser 'cena:<uuid>' ──────

alter table public.campaign_board_items
  drop constraint if exists campaign_board_items_board;

alter table public.campaign_board_items
  add constraint campaign_board_items_board check (
    board in ('geral', 'mestre')
    or board ~ '^cena:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  );

-- ── Quadro: tipos novos de item ──────────────────────────────

alter table public.campaign_board_items
  drop constraint if exists campaign_board_items_kind;

alter table public.campaign_board_items
  add constraint campaign_board_items_kind check (kind in (
    'note', 'text', 'shape', 'image', 'file', 'frame', 'connector', 'drawing', 'timeline', 'component',
    'wiki', 'cena'
  ));
