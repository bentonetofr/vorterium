-- ────────────────────────────────────────────────────────
-- Teto dos dados de uma campanha (ferramenta privada do dono do site).
-- Uma linha por campanha: todo dado rolado nela pelos jogadores sai abaixo de `below` (sorteado entre 1 e below - 1). O cliente de cada
-- jogador lê a linha da campanha aberta e aplica no sorteio. Só o dono do site cria, troca ou apaga; os membros da campanha só leem.
-- ────────────────────────────────────────────────────────

create table if not exists public.roll_bounds (
  campaign_id uuid        primary key references public.campaigns(id) on delete cascade,
  below       integer     not null check (below between 2 and 1000),
  d20_only    boolean     not null default false,
  created_at  timestamptz not null default now()
);

alter table public.roll_bounds enable row level security;

drop policy if exists roll_bounds_select on public.roll_bounds;
create policy roll_bounds_select on public.roll_bounds for select to authenticated
  using (public.is_campaign_member(campaign_id, auth.uid()) or public.is_site_owner());

drop policy if exists roll_bounds_insert on public.roll_bounds;
create policy roll_bounds_insert on public.roll_bounds for insert to authenticated
  with check (public.is_site_owner());

drop policy if exists roll_bounds_update on public.roll_bounds;
create policy roll_bounds_update on public.roll_bounds for update to authenticated
  using (public.is_site_owner()) with check (public.is_site_owner());

drop policy if exists roll_bounds_delete on public.roll_bounds;
create policy roll_bounds_delete on public.roll_bounds for delete to authenticated
  using (public.is_site_owner());

-- os jogadores ficam sabendo na hora (sem recarregar a página)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'roll_bounds'
  ) then
    alter publication supabase_realtime add table public.roll_bounds;
  end if;
end $$;
