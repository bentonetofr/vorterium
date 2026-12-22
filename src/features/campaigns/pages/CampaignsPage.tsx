import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { getMyCampaigns, updateCampaignDetails } from '../services/campaignService'
import { formatRole, getCampaignStatusLabel, getCampaignStatusClass } from '../../../shared/utils/campaign'
import { getSystemLabel, getSystemStatus, STATUS_LABELS } from '../../../shared/constants/systems'
import type { CampaignWithRole } from '../../../shared/types'
import { DeleteCampaignModal } from '../components/DeleteCampaignModal'
import { CampaignsResume } from '../components/CampaignsResume'
import { FirstSteps } from '../components/FirstSteps'
import './CampaignPages.css'
import './CampaignHub.css'
import { Loader } from '../../../shared/components/Loader'
import { confirmDialog } from '../../../shared/components/dialogs'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { Menu, type MenuItem } from '../../../shared/components/Menu'
import type { ReactNode } from 'react'

export function CampaignsPage() {
  const { user } = useAuth()
  const [campaigns, setCampaigns] = useState<CampaignWithRole[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [busyId, setBusyId]        = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  // campanha que o mestre está excluindo (a janela pede pra escrever DELETAR (nome))
  const [deleting, setDeleting] = useState<CampaignWithRole | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const data = await getMyCampaigns()
        setCampaigns(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar campanhas.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const displayName =
    (user?.user_metadata?.display_name as string | undefined) ?? 'Usuário'

  const archived = campaigns.filter((c) => c.status === 'archived')
  const active   = campaigns.filter((c) => c.status !== 'archived')
  const asMaster = active.filter((c) => c.role === 'master')
  const asPlayer = active.filter((c) => c.role === 'player')

  /** Arquiva (some da lista principal e vai pra "Arquivadas") ou desarquiva uma campanha. Só o mestre. */
  async function setArchived(campaign: CampaignWithRole, archive: boolean) {
    const ok = archive
      ? await confirmDialog({
        title: 'Arquivar campanha',
        message: `"${campaign.name}" sai da lista e vai para "Arquivadas".\n\nNada é apagado e dá pra desarquivar quando quiser.`,
        confirmLabel: 'Arquivar',
      })
      : true
    if (!ok) return
    setBusyId(campaign.id)
    setActionError(null)
    try {
      const updated = await updateCampaignDetails(campaign.id, {
        name: campaign.name, description: campaign.description, status: archive ? 'archived' : 'active',
      })
      setCampaigns((list) => list.map((c) => (c.id === campaign.id ? { ...c, status: updated.status } : c)))
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível arquivar a campanha.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="page">
      <header className="page__header animate-fade-up">
        <div>
          <h2 className="page__title">
            Olá, {displayName}
          </h2>
          <p className="page__meta">
            Escolha uma campanha para continuar ou crie uma nova.
          </p>
        </div>
        <div className="campaigns-header-actions">
          <Link to="/campanhas/nova" className="btn btn-primary">
            + Criar campanha
          </Link>
          <button
            type="button"
            className={`btn btn-ghost campaigns-archived-btn${showArchived ? ' campaigns-archived-btn--on' : ''}`}
            aria-pressed={showArchived}
            onClick={() => setShowArchived((v) => !v)}
            title={showArchived ? 'Voltar às campanhas ativas' : 'Ver as campanhas arquivadas'}
          >
            <EnvelopeIcon /> Arquivadas{archived.length > 0 ? ` (${archived.length})` : ''}
          </button>
        </div>
      </header>

      {actionError && <div className="page__feedback page__feedback--error" role="alert">{actionError}</div>}

      {deleting && (
        <DeleteCampaignModal
          campaignId={deleting.id}
          campaignName={deleting.name}
          onClose={() => setDeleting(null)}
          onDeleted={() => { setCampaigns((list) => list.filter((c) => c.id !== deleting.id)); setDeleting(null) }}
        />
      )}

      {!loading && !error && showArchived && (
        <div className="campaigns-list animate-fade-up">
          <section>
            <h3 className="campaigns-section__title">
              <span className="campaigns-section__title-icon"><EnvelopeIcon /></span>
              Campanhas arquivadas
            </h3>
            {archived.length === 0 ? (
              <p className="page__empty-text">Nenhuma campanha arquivada. Pra arquivar uma, use o menu ⋯ dela na lista.</p>
            ) : (
              <div className="campaign-cards anim-stagger">
                {archived.map((c) => (
                  <CampaignLine key={c.id} campaign={c} archivedView busy={busyId === c.id} onToggleArchive={() => void setArchived(c, false)} onDelete={() => setDeleting(c)} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {loading && (
        <div className="page__loading animate-fade-in">
          <Loader />
        </div>
      )}

      {!loading && error && (
        <div className="page__feedback page__feedback--error" role="alert">{error}</div>
      )}

      {/* conta nova, sem campanha nenhuma (nem arquivada): o guia de primeiros passos */}
      {!loading && !error && !showArchived && campaigns.length === 0 && <FirstSteps />}

      {!loading && !error && !showArchived && active.length === 0 && campaigns.length > 0 && (
        <div className="page__empty animate-fade-up">
          <div className="page__empty-icon" aria-hidden="true">◈</div>
          <h3 className="page__empty-title">Nenhuma campanha ainda</h3>
          <p className="page__empty-text">Crie sua primeira campanha para começar a jogar.</p>
          <Link to="/campanhas/nova" className="btn btn-primary">
            Criar campanha
          </Link>
        </div>
      )}

      {!loading && !error && !showArchived && active.length > 0 && user && (
        <CampaignsResume userId={user.id} campaigns={active} />
      )}

      {!loading && !error && !showArchived && active.length > 0 && (
        <div className="campaigns-list animate-fade-up">
          {asMaster.length > 0 && (
            <section>
              <h3 className="campaigns-section__title">
                <span className="campaigns-section__title-icon">◈</span>
                Campanhas como mestre
              </h3>
              <div className="campaign-cards anim-stagger">
                {asMaster.map((c) => <CampaignLine key={c.id} campaign={c} busy={busyId === c.id} onToggleArchive={() => void setArchived(c, true)} onDelete={() => setDeleting(c)} />)}
              </div>
            </section>
          )}

          {asPlayer.length > 0 && (
            <section>
              <h3 className="campaigns-section__title">
                <span className="campaigns-section__title-icon">◈</span>
                Campanhas como jogador
              </h3>
              <div className="campaign-cards anim-stagger">
                {asPlayer.map((c) => <CampaignLine key={c.id} campaign={c} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function EnvelopeIcon({ open = false }: { open?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {open ? (
        <>
          <path d="M3 9.5 12 3l9 6.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
          <path d="m3 9.5 9 6 9-6" />
        </>
      ) : (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3.5 7 8.5 6 8.5-6" />
        </>
      )}
    </svg>
  )
}

/** Ações do mestre no menu "⋯" da campanha (arquivar ou desarquivar, excluir). */
function campaignMenuItems(campaign: CampaignWithRole, archivedView: boolean, onToggleArchive?: () => void, onDelete?: () => void): MenuItem[] {
  const items: MenuItem[] = []
  if (onToggleArchive) items.push({ id: 'arquivar', label: archivedView ? 'Desarquivar' : 'Arquivar', icon: <EnvelopeIcon open={archivedView} />, onSelect: onToggleArchive })
  if (onDelete) items.push({ id: 'excluir', label: `Excluir ${campaign.name}`, icon: <TrashIcon />, danger: true, onSelect: onDelete })
  return items
}

/** A campanha na lista: cartão com a capa em destaque no computador; linha no celular. O "⋯" (só o mestre) arquiva e exclui. */
function CampaignLine({ campaign, archivedView = false, busy = false, onToggleArchive, onDelete }: {
  campaign: CampaignWithRole; archivedView?: boolean; busy?: boolean; onToggleArchive?: () => void; onDelete?: () => void
}) {
  const isMaster = campaign.role === 'master'
  const phone = useMediaQuery('(max-width: 600px)')
  const items = isMaster && !busy ? campaignMenuItems(campaign, archivedView, onToggleArchive, onDelete) : []
  const menu = items.length > 0 && <Menu items={items} label={`Mais ações de ${campaign.name}`} />
  return phone
    ? <CampaignRow campaign={campaign} menu={menu} />
    : <CampaignCard campaign={campaign} menu={menu} />
}

function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12" />
      <path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
    </svg>
  )
}

/** Computador e tablet: a capa em destaque, com o nome sobre ela (véu escuro, letra clara). */
function CampaignCard({ campaign, menu }: { campaign: CampaignWithRole; menu: ReactNode }) {
  const sysStatus      = getSystemStatus(campaign.system)
  const sysStatusLabel = STATUS_LABELS[sysStatus]

  return (
    <article className="ccard">
      <Link to={`/campanhas/${campaign.id}`} className="ccard__cover-link">
        <span className="sr-only">Entrar em </span>
        <span
          className={`ccard__cover${campaign.cover_url ? '' : ' ccard__cover--empty'}`}
          style={campaign.cover_url ? { backgroundImage: `url(${campaign.cover_url})` } : undefined}
          aria-hidden="true"
        >
          {!campaign.cover_url && <span className="ccard__crest">◈</span>}
        </span>
        <span className="ccard__over">
          <span className="ccard__badges">
            <span className="ccard__badge">{getSystemLabel(campaign.system)}</span>
            {sysStatusLabel && <span className="ccard__badge">{sysStatusLabel}</span>}
          </span>
          <span className="ccard__name">{campaign.name}</span>
        </span>
      </Link>
      <div className="ccard__body">
        <p className="ccard__meta">
          <span className={`campaign-card-role campaign-card-role--${campaign.role}`}>{formatRole(campaign.role)}</span>
          <span className={`campaign-status ${getCampaignStatusClass(campaign.status)}`}>{getCampaignStatusLabel(campaign.status)}</span>
        </p>
        {campaign.description
          ? <p className="ccard__desc">{campaign.description}</p>
          : <p className="ccard__desc ccard__desc--empty">Sem descrição.</p>}
        <div className="ccard__actions">
          <Link to={`/campanhas/${campaign.id}`} className="btn btn-ghost ccard__enter">Entrar</Link>
          {menu}
        </div>
      </div>
    </article>
  )
}

/** Celular: uma linha por campanha (capa pequena, nome, sistema e papel, Abrir e o "⋯"). */
function CampaignRow({ campaign, menu }: { campaign: CampaignWithRole; menu: ReactNode }) {
  return (
    <article className="crow">
      <span
        className={`crow__cover${campaign.cover_url ? '' : ' crow__cover--empty'}`}
        style={campaign.cover_url ? { backgroundImage: `url(${campaign.cover_url})` } : undefined}
        aria-hidden="true"
      >
        {!campaign.cover_url && '◈'}
      </span>
      <span className="crow__main">
        <span className="crow__name">{campaign.name}</span>
        <span className="crow__meta">
          {getSystemLabel(campaign.system)} · {formatRole(campaign.role).toLowerCase()}
          {campaign.status !== 'active' && <> · {getCampaignStatusLabel(campaign.status).toLowerCase()}</>}
        </span>
      </span>
      <Link to={`/campanhas/${campaign.id}`} className="btn btn-ghost btn-sm crow__open">Abrir</Link>
      {menu}
    </article>
  )
}
