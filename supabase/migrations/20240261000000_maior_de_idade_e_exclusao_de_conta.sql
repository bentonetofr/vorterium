-- ============================================================
-- Vorterium — Só maiores de 18 anos + excluir conta (apagar tudo ou anonimizar)
-- Migration: 20240261000000_maior_de_idade_e_exclusao_de_conta.sql
-- Aplicar após: 20240260000000_ferramentas_do_dono_guardadas.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- 1. profiles ganha adult_confirmed_at (quando a pessoa declarou ter 18 anos ou mais) e anonymized_at.
--    A data de nascimento NÃO é guardada: só é conferida na hora (minimização de dados, LGPD).
--    Conta que já existia fica sem a marca e vê a confirmação uma vez, no primeiro acesso.
-- 2. confirm_adult(data) grava a confirmação (recusa menores de 18).
-- 3. my_account_impact() mostra o que a exclusão afeta (campanhas que a pessoa mestra, jogadores nelas).
-- 4. my_storage_objects() lista os arquivos que a pessoa enviou (o app apaga pela API de arquivos).
-- 5. delete_my_account('apagar' | 'anonimizar'):
--      apagar     → apaga a conta e tudo o que depende dela (inclusive as campanhas que ela mestra, pra todos).
--      anonimizar → mantém campanhas e fichas, mas o perfil vira "Usuário removido", sem e-mail, foto nem login.
--    Dono do site e conta dev não excluem por aqui.
-- ============================================================

alter table public.profiles add column if not exists adult_confirmed_at timestamptz;
alter table public.profiles add column if not exists anonymized_at      timestamptz;

-- campos que só as funções do sistema mexem (bandeira local 'app.sistema', ligada só dentro delas)
create or replace function public.prevent_profile_structural_update()
returns trigger as $$
declare
  by_system boolean := coalesce(current_setting('app.sistema', true), '') = 'on';
begin
  if new.id <> old.id or new.created_at <> old.created_at then
    raise exception 'Campos estruturais do perfil não podem ser alterados.';
  end if;
  if not by_system and (
       new.email is distinct from old.email
    or new.adult_confirmed_at is distinct from old.adult_confirmed_at
    or new.anonymized_at      is distinct from old.anonymized_at
  ) then
    raise exception 'Campos estruturais do perfil não podem ser alterados.';
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

-- ── 2. Confirmar que tem 18 anos ou mais ────────────────

create or replace function public.confirm_adult(p_birth_date date default null)
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare
  uid  uuid := auth.uid();
  decl boolean;
begin
  if uid is null then raise exception 'Entre na sua conta primeiro.'; end if;

  if p_birth_date is not null then
    if p_birth_date < date '1900-01-01' or p_birth_date > current_date then
      raise exception 'Data de nascimento inválida.';
    end if;
    if age(current_date, p_birth_date) < interval '18 years' then
      raise exception 'O Vorterium é só para maiores de 18 anos.';
    end if;
  else
    -- cadastro por e-mail: o formulário já conferiu a data e guardou só a declaração
    select coalesce((u.raw_user_meta_data ->> 'adult_declared')::boolean, false) into decl from auth.users u where u.id = uid;
    if not coalesce(decl, false) then raise exception 'Informe sua data de nascimento.'; end if;
  end if;

  perform set_config('app.sistema', 'on', true);
  update public.profiles set adult_confirmed_at = coalesce(adult_confirmed_at, now()) where id = uid;
end;
$$;

revoke all on function public.confirm_adult(date) from public, anon;
grant execute on function public.confirm_adult(date) to authenticated;

-- ── 3. O que a exclusão afeta ───────────────────────────

create or replace function public.my_account_impact()
returns jsonb
language plpgsql security definer stable set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mastered int;
  with_players int;
  players int;
begin
  if uid is null then raise exception 'Entre na sua conta primeiro.'; end if;
  select count(*) into mastered from public.campaigns where master_id = uid;
  select count(*) into with_players from public.campaigns c
    where c.master_id = uid and exists (select 1 from public.campaign_members m where m.campaign_id = c.id and m.user_id <> uid);
  select count(distinct m.user_id) into players from public.campaign_members m
    join public.campaigns c on c.id = m.campaign_id
    where c.master_id = uid and m.user_id <> uid;
  return jsonb_build_object('campaigns_mastered', mastered, 'campaigns_with_players', with_players, 'players_affected', players);
end;
$$;

revoke all on function public.my_account_impact() from public, anon;
grant execute on function public.my_account_impact() to authenticated;

-- ── 4. Arquivos enviados pela pessoa ────────────────────

create or replace function public.my_storage_objects()
returns table (bucket_id text, name text)
language plpgsql security definer stable set search_path = public, storage
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id') then
    return query select o.bucket_id::text, o.name::text from storage.objects o where o.owner_id = uid::text;
  else
    return query execute 'select bucket_id::text, name::text from storage.objects where owner = $1' using uid;
  end if;
end;
$$;

revoke all on function public.my_storage_objects() from public, anon;
grant execute on function public.my_storage_objects() to authenticated;

-- ── 5. Excluir a conta ──────────────────────────────────

create or replace function public.delete_my_account(p_mode text)
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare
  uid  uuid := auth.uid();
  gone text;
  spec text[];
  pair text[];
begin
  if uid is null then raise exception 'Entre na sua conta primeiro.'; end if;
  if p_mode not in ('apagar', 'anonimizar') then raise exception 'Escolha apagar tudo ou anonimizar.'; end if;
  if exists (select 1 from public.app_owners where user_id = uid)
     or (to_regclass('public.app_developers') is not null and exists (select 1 from public.app_developers where user_id = uid)) then
    raise exception 'Esta conta é do próprio site e não pode ser excluída por aqui.';
  end if;

  if p_mode = 'apagar' then
    -- tudo o que depende da conta cai junto (perfil, fichas, rolagens, mensagens e as campanhas que ela mestra)
    delete from auth.users where id = uid;
    return;
  end if;

  -- anonimizar: some o que é só da pessoa; campanhas, fichas e mensagens ficam, agora de "Usuário removido"
  foreach spec slice 1 in array array[
    ['user_bestiary', 'owner_id'], ['dice_skin_unlocks', 'user_id'], ['campaign_chat_reads', 'user_id'],
    ['campaign_private_message_reads', 'user_id'], ['campaign_presence', 'user_id'], ['player_notebook_users', 'user_id'],
    ['vortable_npc_library', 'owner_id'], ['altherium_mestre_calls', 'user_id'], ['altherium_mestre_refusals', 'user_id'],
    ['dh_sheet_backups', 'user_id'], ['character_lore_files', 'user_id']
  ] loop
    if to_regclass('public.' || spec[1]) is not null then
      execute format('delete from public.%I where %I = $1', spec[1], spec[2]) using uid;
    end if;
  end loop;
  if to_regclass('public.site_feedback') is not null then
    update public.site_feedback set user_id = null where user_id = uid;
  end if;

  gone := 'removido-' || replace(uid::text, '-', '') || '@removido.invalid';
  perform set_config('app.sistema', 'on', true);
  update public.profiles
     set display_name = 'Usuário removido', email = gone, avatar_url = null, main_provider = null, anonymized_at = now()
   where id = uid;

  -- a conta não entra mais: sem senha, sem login do Google, sem sessão, bloqueada (data finita: 'infinity' derruba a leitura de usuários do Auth)
  delete from auth.identities where user_id = uid;
  delete from auth.sessions   where user_id = uid;
  update auth.users
     set email = gone, encrypted_password = null, phone = null,
         raw_user_meta_data = '{}'::jsonb, raw_app_meta_data = '{}'::jsonb,
         banned_until = now() + interval '100 years'
   where id = uid;
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
