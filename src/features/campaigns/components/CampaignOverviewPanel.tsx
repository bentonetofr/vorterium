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

type SheetsSummary = { kind: 'master'; count: number } | { kind: 'player'; name: string | null; exists: boolean }

async function loadSheetsSummary(campaign: CampaignWithRole): Promise<SheetsSummary> {
  const isMaster = campaign.role === 'master'
  if (campaign.system === 'altherium') {
    // RLS: o mestre recebe todas as fichas da campanha; o jogador só a dele.
    const sheets = await getCampaignAltheriumSheets(campaign.id)
    return isMaster
      ? { kind: 'master', count: sheets.length }
      : { kind: 'player', exists: sheets.length > 0, name: sheets[0]?.character_name ?? null }
  }
  if (campaign.system === 'terra_devastada') {
    const sheets = await getCampaignTdSheets(campaign.id)
    return isMaster
      ? { kind: 'master', count: sheets.length }
      : { kind: 'player', exists: sheets.length > 0, name: sheets[0]?.character_name ?? null }
  }
  if (campaign.system === 'terra_devastada_adaptada') {
    const sheets = await getCampaignTdaSheets(campaign.id)
    return isMaster
      ? { kind: 'master', count: sheets.length }
      : { kind: 'player', exists: sheets.length > 0, name: sheets[0]?.character_name ?? null }
  }
  if (campaign.system === 'vampiro') {
    const sheets = await getCampaignVtmSheets(campaign.id)
    return isMaster
      ? { kind: 'master', count: sheets.length }
      : { kind: 'player', exists: sheets.length > 0, name: sheets[0]?.character_name ?? null }
  }
  if (campaign.system === 'dnd5e') {
    const sheets = await getCampaignDndSheets(campaign.id)
    return isMaster
      ? { kind: 'master', count: sheets.length }
      : { kind: 'player', exists: sheets.length > 0, name: sheets[0]?.character_name ?? null }
  }
  if (campaign.system === 'daggerheart') {
    // a linha da ficha nasce quando o jogador abre a aba; só conta como criada depois que ele escolheu como montar, deu nome ou escolheu a classe
    const sheets = (await getCampaignDhSheets(campaign.id)).filter((s) => s.data.started || s.data.name.trim() !== '' || s.data.classKey !== null)
    return isMaster
      ? { kind: 'master', count: sheets.length }
      : { kind: 'player', exists: sheets.length > 0, name: sheets[0]?.data.name.trim() || null }
  }
  if (isMaster) return { kind: 'master', count: (await getCampaignSheets(campaign.id)).length }
  const mine = await getMySheet(campaign.id)
  return { kind: 'player', exists: !!mine, name: mine?.character_name ?? null }
}

function SessionTableCard({ campaign, onNavigate }: SessionTableCardProps) {
  const { chatUnread } = useCurrentCampaign()
  const mesa = useMesaStream()
  const screen = useScreenShare()
  const [combat, setCombat]             = useState<InitiativeState | null>(null)
  const [participants, setParticipants] = useState<InitiativeParticipant[]>([])
  const [sheets, setSheets]             = useState<SheetsSummary | null>(null)

  useEffect(() => {
    let cancelled = false
    const loadParticipants = () => {
      getInitiativeParticipants(campaign.id).then((p) => { if (!cancelled) setParticipants(p) }).catch(() => {})
    }
    getInitiativeState(campaign.id).then((s) => { if (!cancelled) setCombat(s) }).catch(() => {})
    loadParticipants()
    loadSheetsSummary(campaign).then((s) => { if (!cancelled) setSheets(s) }).catch(() => {})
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
// Painel da campanha (mestre e jogador): faixa de números, Sessão + Episódios + Notas
// na coluna larga, Membros (e a descrição longa) na estreita. Só dados já carregados.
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
          <SessionTableCard campaign={campaign} onNavigate={onNavigate} />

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
