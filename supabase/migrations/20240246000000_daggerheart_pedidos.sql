-- ============================================================
-- Vorterium — DaggerHeart: pedido de teste do mestre
-- Migration: 20240246000000_daggerheart_pedidos.sql
-- Aplicar após: 20240245000000_sessao_regra_6_horas.sql
--
-- O mestre pede um teste ("Agilidade, Dificuldade 12") a um ou mais jogadores, e o pedido aparece na tela deles com o teste
-- montado. Com a Dificuldade oculta, ela fica só em dh_check_request_dc (que só o mestre lê) e o jogador a recebe por
-- dh_check_reveal() depois de rolar. A resposta é a própria rolagem de Dualidade (dice_rolls), com o id do pedido em
-- roll_context.request_id. Mesmo molde dos pedidos do D&D (migration 20240210).
-- ============================================================


-- ── 1. Pedido ───────────────────────────────────────────────

create table if not exists public.dh_check_requests (
  id          uuid         primary key default gen_random_uuid(),
  campaign_id uuid         not null references public.campaigns(id) on delete cascade,
  master_id   uuid         not null default auth.uid() references public.profiles(id) on delete cascade,
  targets     uuid[]       not null,
  -- o atributo do teste (ou conjuracao); nulo = só os Dados de Dualidade
  trait       text,
  label       text         not null,
  dc          integer,
  dc_hidden   boolean      not null default false,
  advantage   text,
  reaction    boolean      not null default false,
  status      text         not null default 'open',
  created_at  timestamptz  not null default now(),
  closed_at   timestamptz,
  constraint dh_check_requests_targets check (cardinality(targets) between 1 and 20),
  constraint dh_check_requests_trait check (trait is null or trait in ('agility', 'strength', 'finesse', 'instinct', 'presence', 'knowledge', 'conjuracao')),
  constraint dh_check_requests_label check (length(btrim(label)) between 1 and 80),
  constraint dh_check_requests_dc check (dc is null or dc between 1 and 40),
  -- Dificuldade oculta não fica nesta tabela (o jogador lê esta linha)
  constraint dh_check_requests_hidden_dc check (not dc_hidden or dc is null),
  constraint dh_check_requests_advantage check (advantage is null or advantage in ('vantagem', 'desvantagem')),
  constraint dh_check_requests_status check (status in ('open', 'closed'))
);

create index if not exists idx_dh_check_requests_campaign on public.dh_check_requests(campaign_id, created_at desc);

create table if not exists public.dh_check_request_dc (
  request_id uuid    primary key references public.dh_check_requests(id) on delete cascade,
  dc         integer not null check (dc between 1 and 40)
);

alter table public.dh_check_requests   enable row level security;
alter table public.dh_check_request_dc enable row level security;


-- ── 2. Regras do pedido ─────────────────────────────────────
-- Só em campanha de DaggerHeart, criado pelo mestre para membros da campanha; depois de criado, só a situação muda.

create or replace function public.dh_check_request_guard()
returns trigger as $$
declare v_target uuid;
begin
  if not exists (select 1 from public.campaigns where id = new.campaign_id and system = 'daggerheart') then
    raise exception 'Pedido de teste do DaggerHeart só em campanha de DaggerHeart.';
  end if;
  if tg_op = 'UPDATE' then
    if new.campaign_id <> old.campaign_id or new.master_id <> old.master_id or new.targets <> old.targets
       or new.trait is distinct from old.trait or new.label <> old.label
       or new.dc is distinct from old.dc or new.dc_hidden <> old.dc_hidden
       or new.advantage is distinct from old.advantage or new.reaction <> old.reaction
       or new.created_at <> old.created_at then
      raise exception 'Do pedido de teste só muda a situação.';
    end if;
    if new.status = 'closed' and old.status = 'open' then new.closed_at := now(); end if;
    return new;
  end if;
  foreach v_target in array new.targets loop
    if not public.is_campaign_member(new.campaign_id, v_target) then
      raise exception 'Todo jogador do pedido precisa ser da campanha.';
    end if;
  end loop;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists dh_check_request_guard on public.dh_check_requests;
create trigger dh_check_request_guard
  before insert or update on public.dh_check_requests
  for each row execute function public.dh_check_request_guard();


-- ── 3. Quem lê e quem escreve ───────────────────────────────

drop policy if exists "dh_check_requests: mestre e alvos veem" on public.dh_check_requests;
create policy "dh_check_requests: mestre e alvos veem" on public.dh_check_requests
  for select to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()) or auth.uid() = any(targets));

drop policy if exists "dh_check_requests: mestre cria" on public.dh_check_requests;
create policy "dh_check_requests: mestre cria" on public.dh_check_requests
  for insert to authenticated
  with check (master_id = auth.uid() and public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "dh_check_requests: mestre fecha" on public.dh_check_requests;
create policy "dh_check_requests: mestre fecha" on public.dh_check_requests
  for update to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "dh_check_requests: mestre apaga" on public.dh_check_requests;
create policy "dh_check_requests: mestre apaga" on public.dh_check_requests
  for delete to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));

-- A Dificuldade oculta: só o mestre da campanha lê e grava.
drop policy if exists "dh_check_request_dc: so o mestre" on public.dh_check_request_dc;
create policy "dh_check_request_dc: so o mestre" on public.dh_check_request_dc
  for all to authenticated
  using (exists (select 1 from public.dh_check_requests r where r.id = request_id and public.is_campaign_master(r.campaign_id, auth.uid())))
  with check (exists (select 1 from public.dh_check_requests r where r.id = request_id and r.dc_hidden and public.is_campaign_master(r.campaign_id, auth.uid())));

grant select, insert, update, delete on public.dh_check_requests   to authenticated;
grant select, insert, update, delete on public.dh_check_request_dc to authenticated;

-- Painel do desenvolvedor lê tudo (como nas outras tabelas).
drop policy if exists "dev: le tudo" on public.dh_check_requests;
create policy "dev: le tudo" on public.dh_check_requests
  for select to authenticated using (public.is_developer());


-- ── 4. A Dificuldade de um pedido ───────────────────────────
-- Aberta para todos os alvos; oculta, só para o mestre ou para quem já respondeu (rolou com o id do pedido).

create or replace function public.dh_check_reveal(p_request uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select case
    when not r.dc_hidden then r.dc
    when public.is_campaign_master(r.campaign_id, auth.uid())
      or exists (select 1 from public.dice_rolls d
                 where d.campaign_id = r.campaign_id and d.user_id = auth.uid()
                   and d.roll_context->>'request_id' = r.id::text)
      then (select dc from public.dh_check_request_dc where request_id = r.id)
    else null
  end
  from public.dh_check_requests r
  where r.id = p_request
    and (public.is_campaign_master(r.campaign_id, auth.uid()) or auth.uid() = any(r.targets));
$$;
revoke all on function public.dh_check_reveal(uuid) from public, anon;
grant execute on function public.dh_check_reveal(uuid) to authenticated;


-- ── 5. Tempo real: o pedido aparece na tela do jogador quando o mestre pede ──

do $$
begin
  alter publication supabase_realtime add table public.dh_check_requests;
exception when duplicate_object then null; when undefined_object then null;
end $$;
