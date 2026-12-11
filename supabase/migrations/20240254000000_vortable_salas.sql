-- ============================================================
-- Vorterium — Vortable: a SALA da sessão (sobrevive ao mestre)
-- Migration: 20240254000000_vortable_salas.sql
-- Aplicar após: 20240253000000_campaign_timelines.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Uma linha por campanha que diz se a sessão do Vortable está aberta, quem a abriu, o que
-- está em cena e a última vez que o mestre deu sinal de vida.
--
-- Por que existe: antes, a sala só vivia na memória do navegador do mestre. Se ele recarregava
-- a página, trocava de aparelho ou fechava o navegador, os jogadores achavam que a sessão
-- tinha acabado. Agora a sala é lida daqui: quem entra (ou recarrega) com o mestre fora
-- continua na sala, e o mestre que volta, de qualquer aparelho, retoma de onde parou.
-- A linha só vira "fechada" quando o mestre ENCERRA a sessão de propósito.
--
--   quem lê:      qualquer membro da campanha
--   quem grava:   só o mestre da campanha (a gravação é do navegador dele)
--   segurança:    quem gravou e a hora do servidor são sempre os verdadeiros (trigger)
--
-- Sem esta migration o Vortable continua funcionando: a sala fica guardada só no navegador do
-- mestre e na memória dos jogadores (aviso VT-SALA-014 no registro de erros do mestre).
-- ============================================================

create table if not exists public.vortable_salas (
  campaign_id     uuid        primary key references public.campaigns(id) on delete cascade,
  -- id da sessão aberta (a "época" da sala); null = a sessão está fechada
  live_id         text        check (live_id is null or char_length(live_id) <= 40),
  master_id       uuid        references public.profiles(id) on delete set null,
  opened_at       timestamptz,
  closed_at       timestamptz,
  -- última vez que o mestre deu sinal de vida (o servidor decide; o cliente não consegue falsificar)
  master_seen_at  timestamptz not null default now(),
  -- o que está em cena: mundo aberto, cena, documento na mesa, regras dos espectadores
  stage           jsonb       not null default '{}'::jsonb check (pg_column_size(stage) <= 8192),
  updated_at      timestamptz not null default now()
);

create index if not exists vortable_salas_open on public.vortable_salas (master_seen_at desc) where live_id is not null;


-- ── Regras que a policy sozinha não cobre ─────────────────

create or replace function public.vortable_salas_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- quem gravou é sempre a conta logada, e as horas são as do servidor
  new.master_id      := auth.uid();
  new.master_seen_at := now();
  new.updated_at     := now();
  return new;
end;
$$;

drop trigger if exists vortable_salas_guard on public.vortable_salas;
create trigger vortable_salas_guard
  before insert or update on public.vortable_salas
  for each row execute function public.vortable_salas_guard();


-- ── Policies ──────────────────────────────────────────────

alter table public.vortable_salas enable row level security;

drop policy if exists "vortable_salas: membro le" on public.vortable_salas;
create policy "vortable_salas: membro le"
  on public.vortable_salas for select
  to authenticated
  using (public.is_campaign_member(campaign_id, auth.uid()));

drop policy if exists "vortable_salas: mestre cria" on public.vortable_salas;
create policy "vortable_salas: mestre cria"
  on public.vortable_salas for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "vortable_salas: mestre atualiza" on public.vortable_salas;
create policy "vortable_salas: mestre atualiza"
  on public.vortable_salas for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "vortable_salas: mestre apaga" on public.vortable_salas;
create policy "vortable_salas: mestre apaga"
  on public.vortable_salas for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));
