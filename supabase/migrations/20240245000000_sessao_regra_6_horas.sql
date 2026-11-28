-- ────────────────────────────────────────────────────────
-- Sessão aberta, regras novas (refina 20240233 a 20240236).
--
-- ABRIR: a sessão deixa de abrir sozinha quando "a metade dos jogadores está online". Agora, quando 2 ou mais jogadores estão online
-- na campanha (e o mestre também) e a sessão está fechada, o banco manda `ask_start` e o site pergunta ao mestre "a sessão começou?".
--   • "Sim": a sessão abre (como o botão Abrir sessão).
--   • "Ainda não": a pergunta só volta daqui a 30 minutos.
-- O horário marcado continua abrindo sozinho (com o mestre online) e o botão Abrir sessão continua valendo.
-- Em campanha com 1 jogador só, vale 1 jogador online (não existiria "2").
--
-- FECHAR: depois de aberta, a sessão NÃO fecha por 6 horas, haja quem houver online ('manual'). Passadas as 6 horas ela segue aberta
-- enquanto algum jogador estiver ativo ('together'). Sem nenhum jogador ativo, o banco manda `ask_end` ('leaving') e o mestre responde
-- "a sessão acabou?":
--   • "Sim, acabou": fecha (fechada por 6 horas, ou até o mestre abrir de novo).
--   • "Não, continua": segue aberta e a pergunta só volta daqui a 30 minutos.
-- Sem ninguém online (nem o mestre) há 10 minutos, depois das 6 horas, ela fecha sozinha.
--
-- O momento da abertura fica em campaign_session_live.opened_at (só estas funções escrevem nela).
-- ────────────────────────────────────────────────────────

-- ── 0. O que as migrations 20240233 a 20240236 criam: tudo "se não existir", então pode rodar com ou sem elas ──

alter table public.campaign_sessions
  add column if not exists session_time time,
  add column if not exists duration_min integer not null default 240;

alter table public.campaign_sessions drop constraint if exists campaign_sessions_duration_check;
alter table public.campaign_sessions
  add constraint campaign_sessions_duration_check check (duration_min between 30 and 1440);

alter table public.dice_rolls
  add column if not exists session_open boolean not null default false;

create table if not exists public.campaign_session_override (
  campaign_id uuid        primary key references public.campaigns(id) on delete cascade,
  mode        text        not null check (mode in ('open', 'closed')),
  set_by      uuid        references public.profiles(id) on delete set null,
  set_at      timestamptz not null default now(),
  expires_at  timestamptz not null
);

alter table public.campaign_session_override enable row level security;

create table if not exists public.campaign_session_live (
  campaign_id  uuid        primary key references public.campaigns(id) on delete cascade,
  last_open_at timestamptz,
  snooze_until timestamptz
);

alter table public.campaign_session_live enable row level security;

-- ── 1. Colunas novas ──

alter table public.campaign_session_live
  add column if not exists opened_at          timestamptz,
  add column if not exists last_active_at     timestamptz,
  add column if not exists start_snooze_until timestamptz;

-- Quem está online agora (mestre e jogadores), na janela de 2 minutos da batida de presença
create or replace function public._campaign_session_online(p_campaign uuid)
returns table (master_online boolean, players_total integer, players_online integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.campaign_presence p
      join public.campaign_members m on m.campaign_id = p.campaign_id and m.user_id = p.user_id
      where p.campaign_id = p_campaign and m.role = 'master' and p.last_seen_at > now() - interval '2 minutes'
    ),
    (select count(*)::integer from public.campaign_members m where m.campaign_id = p_campaign and m.role = 'player'),
    (
      select count(*)::integer
      from public.campaign_presence p
      join public.campaign_members m on m.campaign_id = p.campaign_id and m.user_id = p.user_id
      where p.campaign_id = p_campaign and m.role = 'player' and p.last_seen_at > now() - interval '2 minutes'
    );
$$;

revoke all on function public._campaign_session_online(uuid) from public;

-- Por que a sessão está aberta (null = fechada)
create or replace function public._campaign_session_reason(p_campaign uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_mode    text;
  v_master  boolean;
  v_online  integer;
  v_opened  timestamptz;
  v_active  timestamptz;
  v_snooze  timestamptz;
begin
  select o.mode into v_mode
  from public.campaign_session_override o
  where o.campaign_id = p_campaign and o.expires_at > now();
  if v_mode = 'closed' then return null; end if;
  -- abertura à mão feita antes destas regras (vale até o prazo dela)
  if v_mode = 'open' then return 'manual'; end if;

  select n.master_online, n.players_online into v_master, v_online from public._campaign_session_online(p_campaign) n;

  -- sessão marcada em andamento, com o mestre online: abre sozinha
  if v_master and exists (
    select 1
    from public.campaign_sessions s
    where s.campaign_id = p_campaign
      and s.status = 'planned'
      and s.session_date is not null
      and s.session_time is not null
      and now() >= ((s.session_date + s.session_time) at time zone 'America/Sao_Paulo') - interval '15 minutes'
      and now() <= ((s.session_date + s.session_time) at time zone 'America/Sao_Paulo') + make_interval(mins => s.duration_min)
  ) then
    return 'scheduled';
  end if;

  select l.opened_at, l.last_active_at, l.snooze_until into v_opened, v_active, v_snooze
  from public.campaign_session_live l where l.campaign_id = p_campaign;
  if v_opened is null then return null; end if;

  -- a regra das 6 horas: até lá a sessão não fecha por nada
  if v_opened > now() - interval '6 hours' then return 'manual'; end if;

  -- passou de 6 horas: aberta enquanto houver jogador ativo
  if v_online >= 1 then return 'together'; end if;
  -- o mestre disse "continua": segue aberta até o prazo da resposta
  if v_snooze is not null and v_snooze > now() then return 'manual'; end if;
  -- ninguém ativo: espera o mestre dizer se acabou; sem ninguém (nem o mestre) há 10 minutos, fecha
  if v_master or (v_active is not null and v_active > now() - interval '10 minutes') then return 'ending'; end if;
  return null;
end;
$$;

revoke all on function public._campaign_session_reason(uuid) from public;

-- Hora de perguntar ao mestre se a sessão acabou? 'leaving' (passou de 6 horas e não há mais ninguém ativo) ou null
create or replace function public._campaign_session_ask(p_campaign uuid, p_reason text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_snooze timestamptz;
begin
  if p_reason is distinct from 'ending' then return null; end if;
  select l.snooze_until into v_snooze from public.campaign_session_live l where l.campaign_id = p_campaign;
  if v_snooze is not null and v_snooze > now() then return null; end if;
  return 'leaving';
end;
$$;

revoke all on function public._campaign_session_ask(uuid, text) from public;

-- O estado da sessão, pra tela (só membros da campanha)
create or replace function public.campaign_session_status(campaign_id_input uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason         text;
  v_ask            text;
  v_ask_start      boolean := false;
  v_next           timestamptz;
  v_override       text;
  v_opened         timestamptz;
  v_start_snooze   timestamptz;
  v_master_online  boolean;
  v_players_total  integer;
  v_players_online integer;
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;
  if not public.is_campaign_member(campaign_id_input, auth.uid()) then
    raise exception 'Apenas membros da campanha podem ver o estado da sessão.';
  end if;

  select n.master_online, n.players_total, n.players_online
  into v_master_online, v_players_total, v_players_online
  from public._campaign_session_online(campaign_id_input) n;

  v_reason := public._campaign_session_reason(campaign_id_input);

  select l.opened_at, l.start_snooze_until into v_opened, v_start_snooze
  from public.campaign_session_live l where l.campaign_id = campaign_id_input;

  if v_reason is null then
    -- fechada: apaga a marca de abertura que sobrou (a próxima abertura conta as 6 horas de novo)
    if v_opened is not null then
      update public.campaign_session_live set opened_at = null where campaign_id = campaign_id_input;
    end if;
  else
    -- sessão marcada que começou sozinha: anota o começo (as 6 horas contam daqui)
    if v_opened is null and v_reason = 'scheduled' then
      insert into public.campaign_session_live (campaign_id, opened_at, last_active_at)
      values (campaign_id_input, now(), now())
      on conflict (campaign_id) do update set opened_at = now(), last_active_at = now();
    end if;
    -- lembra o último instante com alguém online, no máximo uma gravação a cada 30 segundos
    if v_master_online or v_players_online >= 1 then
      insert into public.campaign_session_live (campaign_id, last_active_at)
      values (campaign_id_input, now())
      on conflict (campaign_id) do update set last_active_at = now()
        where public.campaign_session_live.last_active_at is null or public.campaign_session_live.last_active_at < now() - interval '30 seconds';
    end if;
  end if;

  v_ask := public._campaign_session_ask(campaign_id_input, v_reason);

  select o.mode into v_override
  from public.campaign_session_override o
  where o.campaign_id = campaign_id_input and o.expires_at > now();

  -- a sessão está fechada, o mestre está online e há 2 ou mais jogadores online (1, se a campanha só tem 1): pergunta se começou
  if v_reason is null
     and v_override is distinct from 'closed'
     and v_master_online
     and v_players_total > 0
     and v_players_online >= least(2, v_players_total)
     and (v_start_snooze is null or v_start_snooze <= now()) then
    v_ask_start := true;
  end if;

  select min((s.session_date + s.session_time) at time zone 'America/Sao_Paulo') into v_next
  from public.campaign_sessions s
  where s.campaign_id = campaign_id_input
    and s.status = 'planned'
    and s.session_date is not null
    and s.session_time is not null
    and ((s.session_date + s.session_time) at time zone 'America/Sao_Paulo') - interval '15 minutes' > now();

  return jsonb_build_object(
    'open', v_reason is not null, 'reason', v_reason, 'next_at', v_next, 'override', v_override, 'ask_end', v_ask, 'ask_start', v_ask_start,
    'master_online', v_master_online, 'players_online', v_players_online, 'players_total', v_players_total
  );
end;
$$;

grant execute on function public.campaign_session_status(uuid) to authenticated;

-- O mestre abre, encerra, continua, adia a pergunta de abrir ou volta ao automático. Jogador nenhum chama isto com efeito.
create or replace function public.set_campaign_session(campaign_id_input uuid, action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;
  if not public.is_campaign_master(campaign_id_input, auth.uid()) then
    raise exception 'Só o mestre da campanha abre ou encerra a sessão.';
  end if;

  if action = 'open' then
    -- "a sessão começou": abre e começa a contar as 6 horas (tira um encerramento anterior)
    delete from public.campaign_session_override where campaign_id = campaign_id_input;
    insert into public.campaign_session_live (campaign_id, opened_at, last_active_at, snooze_until, start_snooze_until)
    values (campaign_id_input, now(), now(), null, null)
    on conflict (campaign_id) do update set opened_at = now(), last_active_at = now(), snooze_until = null, start_snooze_until = null;
  elsif action = 'close' then
    insert into public.campaign_session_override (campaign_id, mode, set_by, set_at, expires_at)
    values (campaign_id_input, 'closed', auth.uid(), now(), now() + interval '6 hours')
    on conflict (campaign_id) do update
      set mode = 'closed', set_by = auth.uid(), set_at = now(), expires_at = now() + interval '6 hours';
    update public.campaign_session_live set opened_at = null, snooze_until = null where campaign_id = campaign_id_input;
  elsif action = 'continue' then
    -- "não acabou": segue aberta e a pergunta só volta daqui a 30 minutos
    insert into public.campaign_session_live (campaign_id, last_active_at, snooze_until)
    values (campaign_id_input, now(), now() + interval '30 minutes')
    on conflict (campaign_id) do update set last_active_at = now(), snooze_until = now() + interval '30 minutes';
  elsif action = 'not_yet' then
    -- "a sessão ainda não começou": a pergunta de abrir só volta daqui a 30 minutos
    insert into public.campaign_session_live (campaign_id, start_snooze_until)
    values (campaign_id_input, now() + interval '30 minutes')
    on conflict (campaign_id) do update set start_snooze_until = now() + interval '30 minutes';
  elsif action = 'auto' then
    delete from public.campaign_session_override where campaign_id = campaign_id_input;
  else
    raise exception 'Ação inválida (use open, close, continue, not_yet ou auto).';
  end if;
end;
$$;

grant execute on function public.set_campaign_session(uuid, text) to authenticated;

-- ── Carimbo da rolagem e aviso de sessão aberta (as mesmas funções das migrations 20240233 e 20240235, apontando para as regras novas) ──

create or replace function public.set_roll_session_open()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.session_open := public._campaign_session_reason(new.campaign_id) is not null;
  return new;
end;
$$;

drop trigger if exists trg_dice_rolls_session_open on public.dice_rolls;
create trigger trg_dice_rolls_session_open
  before insert on public.dice_rolls
  for each row execute function public.set_roll_session_open();

create or replace function public.my_open_sessions()
returns table (campaign_id uuid, campaign_name text, role text, reason text)
language sql
stable
security definer
set search_path = public
as $$
  select t.campaign_id, t.campaign_name, t.role, t.reason
  from (
    select c.id as campaign_id, c.name as campaign_name, m.role::text as role, public._campaign_session_reason(c.id) as reason
    from public.campaign_members m
    join public.campaigns c on c.id = m.campaign_id
    where m.user_id = auth.uid()
  ) t
  where t.reason is not null;
$$;

revoke all on function public.my_open_sessions() from public;
grant execute on function public.my_open_sessions() to authenticated;
