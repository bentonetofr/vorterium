-- ============================================================
-- Vorterium — Aviso para a mesa quando alguém ganha um dado da coleção
-- Migration: 20240248000000_dice_unlock_announce.sql
-- Aplicar após: 20240247000000_configuracoes_na_conta.sql
-- ============================================================
--
-- Quando uma conta ganha um conjunto de dados (unlock_dice_skin), o site chama
-- esta função com a campanha em que a rolagem aconteceu. Ela grava uma
-- atividade "dice_unlocked" ali: todos os membros veem na aba Atividade, no sino
-- e, ao vivo, num aviso na tela ("Fulano ganhou o dado X"), com o que ele fez
-- pra ganhar.
--
-- Só anuncia quem de fato tem o conjunto (dice_skin_unlocks), só numa campanha
-- de que é membro, e só uma vez por conjunto em cada campanha. O nome vem do
-- perfil: ninguém anuncia em nome de outra pessoa.
-- Sem esta migration o site continua funcionando: o dado é ganho do mesmo jeito,
-- só não há aviso para os outros.
-- ============================================================

-- ── 1. Tipo novo de atividade (mantém todos os anteriores) ──

alter table public.campaign_activity
  drop constraint if exists campaign_activity_type_valid;

alter table public.campaign_activity
  add constraint campaign_activity_type_valid
    check (type in (
      'campaign_created',   'campaign_updated',
      'member_joined',      'member_left',        'member_removed',
      'invite_created',     'invite_deactivated',
      'session_created',    'session_updated',    'session_deleted',
      'sheet_updated',      'dice_rolled',
      'note_created',       'note_updated',       'note_deleted',
      'triumph_used',       'sheet_changed',
      'dice_unlocked'
    ));


-- ── 2. Anunciar o dado novo à campanha ───────────────────

create or replace function public.announce_dice_unlock(
  p_campaign   uuid,
  p_skin       text,
  p_skin_name  text,
  p_did        text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_ach  text;
  v_who  text;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  -- só em campanha de que é membro
  if not public.is_campaign_member(p_campaign, v_uid) then
    return false;
  end if;

  -- só quem tem o conjunto
  select achievement_id into v_ach
    from public.dice_skin_unlocks
   where user_id = v_uid and skin_id = p_skin;
  if not found then
    return false;
  end if;

  -- uma vez por conjunto em cada campanha
  if exists (
    select 1 from public.campaign_activity
     where campaign_id = p_campaign
       and actor_id    = v_uid
       and type        = 'dice_unlocked'
       and metadata->>'skin' = p_skin
  ) then
    return false;
  end if;

  select display_name into v_who from public.profiles where id = v_uid;
  v_who := coalesce(nullif(btrim(v_who), ''), 'Alguém');

  insert into public.campaign_activity (campaign_id, actor_id, type, message, metadata)
  values (
    p_campaign,
    v_uid,
    'dice_unlocked',
    format('%s ganhou o dado %s%s',
      v_who,
      left(coalesce(p_skin_name, ''), 60),
      case when coalesce(btrim(p_did), '') <> '' then ': ' || left(btrim(p_did), 160) else '.' end),
    jsonb_build_object('skin', p_skin, 'achievement', v_ach, 'who', v_who)
  );

  return true;
end;
$$;

revoke all on function public.announce_dice_unlock(uuid, text, text, text) from public;
grant execute on function public.announce_dice_unlock(uuid, text, text, text) to authenticated;
