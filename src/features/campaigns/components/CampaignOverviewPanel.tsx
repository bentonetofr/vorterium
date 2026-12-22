import { type ReactNode, useEffect, useState } from 'react'
import { countdownLabel, daysUntil } from '../../sessions/utils/sessionCountdown'
import {
  getMasterOverview,
  getPlayerOverview,
  type OverviewMasterData,
  type OverviewPlayerData,
} from '../services/campaignOverviewService'
import { getCampaignSheets, getMySheet } from '../../sheets/services/sheetService'
import { getCampaignAltheriumSheets } from '../../sheets/altherium/services/altheriumSheetService'
import { getCampaignTdSheets } from '../../sheets/terraDevastada/services/tdSheetService'
import { getCampaignTdaSheets } from '../../sheets/terraDevastadaAdaptada/services/tdaSheetService'
import { getCampaignVtmSheets } from '../../sheets/vampiro/services/vampiroSheetService'
import { getCampaignDndSheets } from '../../sheets/dnd/services/dndSheetService'
import { getCampaignDhSheets } from '../../sheets/daggerheart/services/dhSheetService'
import { CONDITIONS as DND_CONDITIONS } from '../../sheets/dnd/catalog/conditions.data'
import {
  getInitiativeParticipants,
  getInitiativeState,
  subscribeToInitiative,
} from '../../initiative/services/initiativeService'
import { useCurrentCampaign } from '../CurrentCampaignContext'
import type { CampaignWithRole, InitiativeParticipant, InitiativeState } from '../../../shared/types'
import type { TabId, SessionSubTabId } from '../campaignSections'
import { AnimatedNumber } from '../../../shared/components/AnimatedNumber'
import './CampaignOverviewPanel.css'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { useScreenShare } from '../../mesa/screen/ScreenShareProvider'
import { Loader } from '../../../shared/components/Loader'

// ────────────────────────────────────────────────────────
// Props
// ────────────────────────────────────────────────────────

interface CampaignOverviewPanelProps {
  campaign:   CampaignWithRole
  onNavigate: (tab: TabId, sessionSubTab?: SessionSubTabId) => void
}

// ────────────────────────────────────────────────────────
// Utilitários
// ────────────────────────────────────────────────────────

/** Formata 'YYYY-MM-DD' sem desvio de timezone UTC → local. */
function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'short',
  })
}

function formatRelativeTime(iso: string): string {
  const diff    = Date.now() - new Date(iso).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 5)  return 'agora'
  if (seconds < 60) return `${seconds}s atrás`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}min atrás`
  const hours = Math.floor(minutes / 60)
  if (hours < 24)   return `${hours}h atrás`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

// ────────────────────────────────────────────────────────
// StatCard
// ────────────────────────────────────────────────────────

interface StatCardProps {
  icon:     string
  title:    string
  action:   { label: string; onClick: () => void; primary?: boolean }
  children: ReactNode
  className?: string
}

/** Um painel da Visão geral: título, conteúdo e uma ação. */
function StatCard({ icon, title, action, children, className = '' }: StatCardProps) {
  return (
    <section className={`ov-stat ${className}`}>
      <header className="ov-stat__header">
        <span className="ov-stat__icon" aria-hidden="true">{icon}</span>
        <h3 className="ov-stat__title">{title}</h3>
        <button className={`btn ${action.primary ? 'btn-primary' : 'btn-quiet'} btn-sm ov-stat__action`} onClick={action.onClick}>
          {action.label}
        </button>
      </header>
      <div className="ov-stat__body">{children}</div>
    </section>
  )
}

// ────────────────────────────────────────────────────────
// SessionTableCard — resumo da Sessão: transmissão da Mesa, combate (ao
// vivo, pelo Realtime da iniciativa), fichas na mesa e mensagens novas.
// ────────────────────────────────────────────────────────

interface SessionTableCardProps {
  campaign:   CampaignWithRole
  onNavigate: (tab: TabId, sessionSubTab?: SessionSubTabId) => void
}

/** Um personagem do grupo, montado das fichas que a Visão geral já carrega (nenhuma consulta a mais). */
interface PartyMember {
  id:     string
  name:   string
  sub:    string | null
  hp:     { cur: number; max: number; label: string } | null
  conds:  string[]
}

type SheetsSummary =
  | { kind: 'master'; count: number; party: PartyMember[] }
  | { kind: 'player'; name: string | null; exists: boolean; party: PartyMember[] }

const ALTH_RAIZ: Record<string, string> = { berserker: 'Berserker', runaskin: 'Runaskin', pilar: 'Pilar' }
const joinSub = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ') || null
const level = (n: number | null | undefined) => (n ? `Nível ${n}` : null)
const dndCondition = (key: string) => DND_CONDITIONS.find((c) => c.key === key)?.name ?? key

async function loadSheetsSummary(campaign: CampaignWithRole): Promise<SheetsSummary> {
  const isMaster = campaign.role === 'master'
  // RLS: o mestre recebe todas as fichas da campanha; o jogador só a dele. NPCs do mestre não entram no grupo.
  const sum = (count: number, name: string | null, all: PartyMember[], npc: boolean[]): SheetsSummary => {
    const party = all.filter((_, i) => !npc[i])
    return isMaster
      ? { kind: 'master', count, party }
      : { kind: 'player', exists: count > 0, name, party: party.slice(0, 1) }
  }
  if (campaign.system === 'altherium') {
    const sheets = await getCampaignAltheriumSheets(campaign.id)
    return sum(sheets.length, sheets[0]?.character_name ?? null, sheets.map((s) => ({
      id: s.id, name: s.character_name || 'Sem nome', sub: joinSub(s.raiz ? ALTH_RAIZ[s.raiz] ?? s.raiz : null, level(s.level)), hp: null, conds: [],
    })), sheets.map((s) => !!s.is_npc))
  }
  if (campaign.system === 'terra_devastada') {
    const sheets = await getCampaignTdSheets(campaign.id)
    return sum(sheets.length, sheets[0]?.character_name ?? null, sheets.map((s) => ({
      id: s.id, name: s.character_name || 'Sem nome', sub: s.concept || null, hp: null, conds: (s.conditions ?? []).map((c) => c.name),
    })), sheets.map((s) => !!s.is_npc))
  }
  if (campaign.system === 'terra_devastada_adaptada') {
    const sheets = await getCampaignTdaSheets(campaign.id)
    return sum(sheets.length, sheets[0]?.character_name ?? null, sheets.map((s) => ({
      id: s.id, name: s.character_name || 'Sem nome', sub: s.concept || null, hp: { cur: s.health, max: 6, label: 'Vida' }, conds: (s.conditions ?? []).map((c) => c.name),
    })), sheets.map((s) => !!s.is_npc))
  }
  if (campaign.system === 'vampiro') {
    const sheets = await getCampaignVtmSheets(campaign.id)
    return sum(sheets.length, sheets[0]?.character_name ?? null, sheets.map((s) => ({
      id: s.id, name: s.character_name || 'Sem nome', sub: s.clan || null, hp: null, conds: [],
    })), sheets.map((s) => !!s.is_npc))
  }
  if (campaign.system === 'dnd5e') {
    const sheets = await getCampaignDndSheets(campaign.id)
    return sum(sheets.length, sheets[0]?.character_name ?? null, sheets.map((s) => ({
      id: s.id, name: s.character_name || 'Sem nome',
      sub: s.class_name ? `${s.class_name}${s.level ? ` ${s.level}` : ''}` : level(s.level),
      hp: s.hp_max > 0 ? { cur: s.hp_current, max: s.hp_max, label: 'PV' } : null,
      conds: [...(s.conditions ?? []).map(dndCondition), ...(s.exhaustion ? [`Exaustão ${s.exhaustion}`] : [])],
    })), sheets.map((s) => !!s.is_npc))
  }
  if (campaign.system === 'daggerheart') {
    // a linha da ficha nasce quando o jogador abre a aba; só conta como criada depois que ele escolheu como montar, deu nome ou escolheu a classe
    const sheets = (await getCampaignDhSheets(campaign.id)).filter((s) => s.data.started || s.data.name.trim() !== '' || s.data.classKey !== null)
    return sum(sheets.length, sheets[0]?.data.name.trim() || null, sheets.map((s) => ({
      id: s.id, name: s.data.name.trim() || 'Sem nome', sub: level(s.data.level), hp: null,
      conds: s.data.hpMarked > 0 ? [`${s.data.hpMarked} PV marcado${s.data.hpMarked !== 1 ? 's' : ''}`] : [],
    })), sheets.map((s) => !!(s as { is_npc?: boolean }).is_npc))
  }
  const toMember = (s: { id: string; character_name: string | null; archetype: string | null; level: number; hp_current: number; hp_max: number }): PartyMember => ({
    id: s.id, name: s.character_name || 'Sem nome', sub: joinSub(s.archetype, level(s.level)),
    hp: s.hp_max > 0 ? { cur: s.hp_current, max: s.hp_max, label: 'PV' } : null, conds: [],
  })
  if (isMaster) {
    const sheets = await getCampaignSheets(campaign.id)
    return sum(sheets.length, null, sheets.map(toMember), sheets.map((s) => !!s.is_npc))
  }
  const mine = await getMySheet(campaign.id)
  return sum(mine ? 1 : 0, mine?.character_name ?? null, mine ? [toMember(mine)] : [], [false])
}

function SessionTableCard({ campaign, onNavigate, sheets }: SessionTableCardProps & { sheets: SheetsSummary | null }) {
  const { chatUnread } = useCurrentCampaign()
  const mesa = useMesaStream()
  const screen = useScreenShare()
  const [combat, setCombat]             = useState<InitiativeState | null>(null)
  const [participants, setParticipants] = useState<InitiativeParticipant[]>([])

  useEffect(() => {
    let cancelled = false
    const loadParticipants = () => {
      getInitiativeParticipants(campaign.id).then((p) => { if (!cancelled) setParticipants(p) }).catch(() => {})
    }
    getInitiativeState(campaign.id).then((s) => { if (!cancelled) setCombat(s) }).catch(() => {})
    loadParticipants()
    const unsubscribe = subscribeToInitiative(campaign.id, loadParticipants, setCombat)
    return () => { cancelled = true; unsubscribe() }
  }, [campaign])

  const currentTurn = combat?.current_turn_participant_id
    ? participants.find((p) => p.id === combat.current_turn_participant_id)?.name ?? null
    : null

  return (
    <StatCard
      icon="⚜"
      title="Sessão"
      className={`ov-stat--session${mesa.live || screen.live ? ' ov-stat--live' : ''}`}
      action={mesa.live
        ? { label: 'Abrir a Mesa', onClick: () => onNavigate('mesa-sessao', 'mesa'), primary: true }
        : screen.live
          ? { label: 'Ver a transmissão', onClick: () => onNavigate('mesa-sessao', 'mesa'), primary: true }
          : { label: 'Abrir sessão', onClick: () => onNavigate('mesa-sessao') }}
    >
      <div className="ov-stat__num ov-stat__num--sm">
        <span className={`ov-table-badge ${combat ? 'ov-table-badge--combat' : 'ov-table-badge--idle'}`}>
          {combat ? '⚔ Em combate' : 'Sem combate'}
        </span>
      </div>
      <div className="ov-stat__details">
        {mesa.live && (
          <span className="ov-stat__detail--live">
            Ao vivo na Mesa
          </span>
        )}
        {screen.live && (
          <span className="ov-stat__detail--live">
            {screen.stage.screenId ? 'Transmissão de tela ao vivo' : 'Arte na mesa'}
          </span>
        )}
        {combat && (
          <span>
            Rodada {combat.round_number}
            {currentTurn && <> · vez de <strong className="ov-stat__detail--name">{currentTurn}</strong></>}
          </span>
        )}
        {!combat && participants.length > 0 && (
          <span>{participants.length} na iniciativa</span>
        )}
        {sheets?.kind === 'master' && (
          <span>{sheets.count} ficha{sheets.count !== 1 ? 's' : ''} na mesa</span>
        )}
        {sheets?.kind === 'player' && (
          sheets.exists
            ? <span>Sua ficha: <strong className="ov-stat__detail--name">{sheets.name || 'Sem nome'}</strong></span>
            : <span className="ov-stat__detail--warn">Você ainda não criou sua ficha</span>
        )}
        {chatUnread > 0
          ? <span className="ov-stat__detail--warn">{chatUnread} mensage{chatUnread !== 1 ? 'ns novas' : 'm nova'} no chat</span>
          : <span>Chat em dia</span>}
      </div>
    </StatCard>
  )
}

// ────────────────────────────────────────────────────────
// PartyCard — "O grupo" (5.2 e 13.2 item 2): nome, classe/nível, PV e condições
// de cada personagem, com as fichas que a tela já carregou para o painel Sessão.
// ────────────────────────────────────────────────────────

function hpTone(cur: number, max: number): 'ok' | 'mid' | 'low' {
  const r = max > 0 ? cur / max : 0
  return r > 0.5 ? 'ok' : r > 0.25 ? 'mid' : 'low'
}

function PartyCard({ sheets, isMaster, onNavigate }: {
  sheets:     SheetsSummary
  isMaster:   boolean
  onNavigate: (tab: TabId, sessionSubTab?: SessionSubTabId) => void
}) {
  const party = sheets.party
  const title = isMaster ? 'O grupo' : 'Sua ficha'
  return (
    <section className="ov-stat ov-party-card" aria-label={title}>
      <header className="ov-stat__header">
        <span className="ov-stat__icon" aria-hidden="true">❖</span>
        <h3 className="ov-stat__title">{title}</h3>
        <button className="btn btn-quiet btn-sm ov-stat__action" onClick={() => onNavigate('mesa-sessao', 'ficha')}>
          {isMaster ? 'Abrir fichas' : 'Abrir ficha'}
        </button>
      </header>
      {party.length === 0 ? (
        <p className="ov-notes-card__empty">
          {isMaster ? 'Nenhuma ficha de jogador na mesa ainda.' : 'Você ainda não criou sua ficha.'}
        </p>
      ) : (
        <ul className={`ov-party${party.length === 1 ? ' ov-party--one' : ''}`}>
          {party.slice(0, 8).map((m) => {
            const tone = m.hp ? hpTone(m.hp.cur, m.hp.max) : null
            const pct = m.hp && m.hp.max > 0 ? Math.max(0, Math.min(100, Math.round((m.hp.cur / m.hp.max) * 100))) : 0
            return (
              <li key={m.id} className="ov-pc">
                <div className="ov-pc__top">
                  <span className="ov-pc__avatar" aria-hidden="true">{m.name.trim().charAt(0).toUpperCase() || '?'}</span>
                  <span className="ov-pc__id">
                    <b className="ov-pc__name">{m.name}</b>
                    {m.sub && <small className="ov-pc__sub">{m.sub}</small>}
                  </span>
                </div>
                {m.hp && (
                  <div className="ov-pc__hp">
                    <span className="ov-pc__hp-row"><span>{m.hp.label}</span><span className="num">{m.hp.cur}/{m.hp.max}</span></span>
                    <span className={`ov-pc__bar ov-pc__bar--${tone}`} role="img" aria-label={`${m.hp.label} ${m.hp.cur} de ${m.hp.max}`}>
                      <i style={{ width: `${pct}%` }} />
                    </span>
                  </div>
                )}
                <span className={`ov-pc__cond${m.conds.length ? ' ov-pc__cond--on' : ''}`}>
                  {m.conds.length ? m.conds.join(', ') : 'Sem condições'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {party.length > 8 && <p className="ov-stat__more">e mais {party.length - 8}</p>}
    </section>
  )
}

// ────────────────────────────────────────────────────────
// OverviewNotesCard
// ────────────────────────────────────────────────────────

interface OverviewNotesCardProps {
  notesTotal:  number
  latestNote:  { title: string; updated_at: string } | null
  onNavigate:  (tab: TabId, sessionSubTab?: SessionSubTabId) => void
}

function OverviewNotesCard({ notesTotal, latestNote, onNavigate }: OverviewNotesCardProps) {
  return (
    <section className="ov-stat ov-notes-card">
      <header className="ov-stat__header">
        <span className="ov-stat__icon" aria-hidden="true">◇</span>
        <h3 className="ov-stat__title">Notas</h3>
        <button className="btn btn-quiet btn-sm ov-stat__action" onClick={() => onNavigate('notas')}>
          Ver notas
        </button>
      </header>
      {notesTotal === 0 ? (
        <p className="ov-notes-card__empty">Nenhuma nota registrada ainda.</p>
      ) : (
        <div className="ov-notes-card__body">
          {latestNote && (
            <p className="ov-notes-card__latest">
              <span className="ov-notes-card__latest-title" title={latestNote.title}>{latestNote.title}</span>
              <span className="ov-notes-card__latest-time">{formatRelativeTime(latestNote.updated_at)}</span>
            </p>
          )}
          <span className="ov-notes-card__count">{notesTotal} nota{notesTotal !== 1 ? 's' : ''} na campanha</span>
        </div>
      )}
    </section>
  )
}

// ────────────────────────────────────────────────────────
// Componente principal
// ────────────────────────────────────────────────────────

export function CampaignOverviewPanel({
  campaign,
  onNavigate,
}: CampaignOverviewPanelProps) {
  const isMaster = campaign.role === 'master'

  // A descrição curta já aparece no topo (capa da campanha); a longa ganha o texto inteiro aqui, sem caixa extra.
  const longDescription = campaign.description && campaign.description.length > 180 ? campaign.description : null

  return (
    <div className="overview">
      {isMaster
        ? <MasterDashboard
            campaign={campaign}
            onNavigate={onNavigate}
            longDescription={longDescription}
          />
        : <PlayerDashboard
            campaign={campaign}
            onNavigate={onNavigate}
            longDescription={longDescription}
          />
      }
    </div>
  )
}

// ────────────────────────────────────────────────────────
// Vista do mestre
// ────────────────────────────────────────────────────────

function MasterDashboard({
  campaign,
  onNavigate,
  longDescription,
}: {
  campaign:   CampaignWithRole
  onNavigate: (tab: TabId, sessionSubTab?: SessionSubTabId) => void
  longDescription: string | null
}) {
  const campaignId = campaign.id
  const [data,    setData]    = useState<OverviewMasterData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  useEffect(() => {
    getMasterOverview(campaignId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar a visão geral.'))
      .finally(() => setLoading(false))
  }, [campaignId])

  if (loading) return <OverviewLoading />
  if (error)   return <OverviewError message={error} />
  if (!data)   return null

  return <OverviewBoard campaign={campaign} data={data} onNavigate={onNavigate} longDescription={longDescription} />
}

// ────────────────────────────────────────────────────────
// Vista do jogador
// ────────────────────────────────────────────────────────

function PlayerDashboard({
  campaign,
  onNavigate,
  longDescription,
}: {
  campaign:   CampaignWithRole
  onNavigate: (tab: TabId, sessionSubTab?: SessionSubTabId) => void
  longDescription: string | null
}) {
  const campaignId = campaign.id
  const [data,    setData]    = useState<OverviewPlayerData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  useEffect(() => {
    getPlayerOverview(campaignId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar a visão geral.'))
      .finally(() => setLoading(false))
  }, [campaignId])

  if (loading) return <OverviewLoading />
  if (error)   return <OverviewError message={error} />
  if (!data)   return null

  return <OverviewBoard campaign={campaign} data={data} onNavigate={onNavigate} longDescription={longDescription} />
}


// ────────────────────────────────────────────────────────
// Painel da campanha (mestre e jogador): faixa de números, O grupo + Episódios + Notas
// na coluna larga, Sessão + Membros (e a descrição longa) na estreita. Só dados já carregados.
// ────────────────────────────────────────────────────────

function OverviewBoard({ campaign, data, onNavigate, longDescription }: {
  campaign:        CampaignWithRole
  data:            OverviewMasterData | OverviewPlayerData
  onNavigate:      (tab: TabId, sessionSubTab?: SessionSubTabId) => void
  longDescription: string | null
}) {
  const isMaster = campaign.role === 'master'
  const master   = data.members.find((m) => m.role === 'master')
  const players  = data.members.filter((m) => m.role === 'player')
  const next     = data.nextPlannedSession
  const today    = next?.session_date ? daysUntil(next.session_date) === 0 : false
  // as mesmas fichas que o painel Sessão já buscava, agora lidas uma vez só aqui e mostradas também no "O grupo"
  const [sheets, setSheets] = useState<SheetsSummary | null>(null)
  useEffect(() => {
    let cancelled = false
    loadSheetsSummary(campaign).then((s) => { if (!cancelled) setSheets(s) }).catch(() => {})
    return () => { cancelled = true }
  }, [campaign])

  return (
    <div className="ov-dashboard">
      {/* ── Faixa de números (embaixo da capa) ── */}
      <dl className="ov-strip anim-stagger">
        <div className="ov-strip__item">
          <dt>Próxima sessão</dt>
          <dd>
            {next?.session_date
              ? <><span className={today ? 'ov-strip__today' : undefined}>{countdownLabel(next.session_date)}</span> <small>{formatDateShort(next.session_date)}</small></>
              : next ? 'Sem data' : 'Nenhuma marcada'}
          </dd>
        </div>
        <div className="ov-strip__item">
          <dt>Episódios</dt>
          <dd className="num"><AnimatedNumber value={data.sessionsTotal} /></dd>
        </div>
        <div className="ov-strip__item">
          <dt>Online agora</dt>
          <dd className="num">{data.onlineCount} <small>de {data.members.length}</small></dd>
        </div>
        <div className="ov-strip__item">
          <dt>Notas</dt>
          <dd className="num"><AnimatedNumber value={data.notesTotal} /></dd>
        </div>
      </dl>

      <div className="ov-grid">
        <div className="ov-main anim-stagger">
          {sheets && <PartyCard sheets={sheets} isMaster={isMaster} onNavigate={onNavigate} />}

          <StatCard
            icon="✦"
            title="Episódios"
            action={{ label: 'Ver episódios', onClick: () => onNavigate('sessoes') }}
          >
            {data.sessionsTotal === 0 ? (
              <p className="ov-stat__lead">Nenhum episódio registrado ainda.</p>
            ) : (
              <>
                {next ? (
                  <p className="ov-stat__lead">
                    <span className="ov-stat__kicker">Próximo</span>
                    <strong className="ov-stat__detail--name">{next.title}</strong>
                    {next.session_date && (
                      <span>
                        {formatDateShort(next.session_date)}
                        {' · '}
                        <strong className={`ov-stat__countdown${today ? ' ov-stat__countdown--today' : ''}`}>
                          {countdownLabel(next.session_date)}
                        </strong>
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="ov-stat__lead">Nenhum episódio planejado.</p>
                )}
                <div className="ov-stat__details">
                  <span>{data.sessionsTotal} no total</span>
                  {data.sessionsPlanned > 0 && <span>{data.sessionsPlanned} planejado{data.sessionsPlanned !== 1 ? 's' : ''}</span>}
                  {data.sessionsCompleted > 0 && <span>{data.sessionsCompleted} concluído{data.sessionsCompleted !== 1 ? 's' : ''}</span>}
                </div>
              </>
            )}
          </StatCard>

          <OverviewNotesCard
            notesTotal={data.notesTotal}
            latestNote={data.latestNote}
            onNavigate={onNavigate}
          />
        </div>

        <aside className="ov-side anim-stagger">
          <SessionTableCard campaign={campaign} onNavigate={onNavigate} sheets={sheets} />

          <StatCard
            icon="⚔"
            title="Membros"
            action={{ label: isMaster ? 'Gerenciar' : 'Ver membros', onClick: () => onNavigate('membros') }}
          >
            <p className="ov-stat__lead">
              {data.onlineCount > 0
                ? <span className="ov-stat__detail--online">{data.onlineCount} online agora</span>
                : <span>Ninguém online agora</span>}
            </p>
            <ul className="ov-members" aria-label="Membros da campanha">
              {[...(master ? [master] : []), ...players].slice(0, 8).map((m) => (
                <li key={m.id} className="ov-member">
                  <span className={`ov-member__avatar${m.role === 'master' ? ' ov-member__avatar--master' : ''}`} aria-hidden="true">
                    {m.profile.avatar_url
                      ? <img src={m.profile.avatar_url} alt="" loading="lazy" />
                      : (m.profile.display_name || '?').trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="ov-member__name">{m.profile.display_name}</span>
                  <span className="ov-member__role">{m.role === 'master' ? 'Mestre' : 'Jogador'}</span>
                </li>
              ))}
            </ul>
            {data.members.length > 8 && <p className="ov-stat__more">e mais {data.members.length - 8}</p>}
          </StatCard>

          {longDescription && (
            <section className="ov-about">
              <h3 className="section-label">Sobre a campanha</h3>
              <p className="ov-about__text">{longDescription}</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────
// Sub-componentes de estado
// ────────────────────────────────────────────────────────

function OverviewLoading() {
  return (
    <div className="overview-state">
      <Loader small />
    </div>
  )
}

function OverviewError({ message }: { message: string }) {
  return (
    <div className="overview-state overview-state--error" role="alert">
      {message}
    </div>
  )
}
