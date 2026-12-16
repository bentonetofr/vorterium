-- ============================================================
-- Vorterium — D&D 5e guardado de novo (versão de lançamento público)
-- Migration: 20240259000000_dnd_guardado.sql
-- Aplicar após: 20240258000000_roll_bounds.sql
-- ============================================================
--
-- O D&D 5e foi aberto pro site de vez no patch 2.0 (migration 20240212).
-- Antes de abrir o site ao público, ele volta a ser um recurso GUARDADO:
-- só o dono do site e as contas liberadas pelo e-mail criam campanha de
-- D&D e usam as fichas. O restante do site segue igual pra todo mundo.
--
-- O que esta migration faz:
--   1. Libera o D&D (site_feature_access) pra TODAS as contas que existem
--      agora. É o círculo atual de amigos: ninguém perde o que já usa, nem
--      como jogador nem como mestre. Contas criadas DEPOIS não ganham acesso.
--   2. dnd_open() volta à regra original (recurso ligado, dono ou e-mail
--      liberado). As políticas das tabelas do D&D já chamam dnd_open().
--   3. Marca o recurso 'dnd5e' como desligado no Painel de controle.
--   4. create_campaign passa a barrar também a criação de campanha de D&D
--      por quem não tem acesso (e passa a respeitar o e-mail liberado nos
--      outros sistemas guardados, como a migration 20240209 já descrevia).
--
-- ORDEM PRA PUBLICAR (importante): rode esta migration ANTES de publicar o
-- código novo. Com o código antigo no ar ela não muda nada pra ninguém, porque
-- todas as contas atuais ficam liberadas.
--
-- Como liberar mais uma pessoa depois (SQL Editor):
--   insert into public.site_feature_access (feature, email)
--   values ('dnd5e', 'fulano@exemplo.com') on conflict do nothing;
-- Como tirar:
--   delete from public.site_feature_access
--   where feature = 'dnd5e' and email = 'fulano@exemplo.com';
-- Como abrir o D&D pra todo mundo de novo: ligue o recurso no Painel de
-- controle, ou rode:
--   update public.site_features set enabled = true where key = 'dnd5e';
-- ============================================================

-- 1. Libera o D&D pras contas que existem agora ───────────────
insert into public.site_feature_access (feature, email)
select 'dnd5e', lower(btrim(u.email))
from auth.users u
where u.email is not null
  and lower(btrim(u.email)) like '%_@_%'
on conflict do nothing;


-- 2. dnd_open() volta a olhar o painel, o dono e a lista de e-mails ──
create or replace function public.dnd_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.site_features where key = 'dnd5e' and enabled)
      or public.is_site_owner()
      or public.feature_tester('dnd5e');
$$;

revoke all on function public.dnd_open() from public, anon;
grant execute on function public.dnd_open() to authenticated;


-- 3. Recurso guardado no Painel de controle ───────────────────
insert into public.site_features (key, enabled)
values ('dnd5e', false)
on conflict (key) do update set enabled = false, updated_at = now();


-- 4. create_campaign: sistemas guardados só pro dono, recurso ligado ou e-mail liberado
create or replace function public.create_campaign(
  campaign_name        text,
  campaign_system      text default 'dnd5e',
  campaign_description text default null
)
returns public.campaigns as $$
declare
  v_campaign public.campaigns;
  v_user_id  uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if trim(campaign_name) = '' then
    raise exception 'O nome da campanha não pode ser vazio.';
  end if;

  if char_length(trim(campaign_name)) > 120 then
    raise exception 'Nome da campanha muito longo (máximo 120 caracteres).';
  end if;

  if campaign_system not in (
    'dnd5e', 'altherium', 'terra_devastada',
    'vampiro', 'terra_devastada_adaptada', 'daggerheart'
  ) then
    raise exception 'Sistema de campanha inválido: %', campaign_system;
  end if;

  -- Sistemas guardados: só o dono do site, quem tem o e-mail liberado
  -- (site_feature_access) ou qualquer um se o recurso estiver ligado no painel.
  if campaign_system in ('dnd5e', 'vampiro', 'terra_devastada_adaptada', 'daggerheart')
     and not public.is_site_owner()
     and not public.feature_tester(campaign_system)
  then
    if not exists (
      select 1 from public.site_features
      where key = campaign_system and enabled = true
    ) then
      raise exception 'Este sistema ainda não está disponível publicamente.';
    end if;
  end if;

  insert into public.campaigns (name, system, description, master_id)
  values (
    trim(campaign_name),
    campaign_system,
    nullif(trim(coalesce(campaign_description, '')), ''),
    v_user_id
  )
  returning * into v_campaign;

  insert into public.campaign_members (campaign_id, user_id, role)
  values (v_campaign.id, v_user_id, 'master');

  return v_campaign;
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function public.create_campaign(text, text, text) from public;
grant execute on function public.create_campaign(text, text, text) to authenticated;
