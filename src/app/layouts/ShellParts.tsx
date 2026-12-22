import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { NavIcon } from '../../shared/components/NavIcon'
import { Menu } from '../../shared/components/Menu'
import { SITE_NAV, TOOL_NAV } from '../navigation'

// ────────────────────────────────────────────────────────
// Peças de apresentação da casca (computador): o trilho de ícones das páginas
// gerais e o cabeçalho do menu da campanha. Só desenham o que recebem; quem
// decide o estado é o PrivateLayout (e a prévia testes/casca.tsx usa as
// mesmas peças, pra mostrar a casca de verdade).
// ────────────────────────────────────────────────────────

const RAIL_MAIN = [
  { to: '/campanhas',     label: 'Campanhas' },
  { to: '/minhas-fichas', label: 'Minhas fichas' },
  { to: '/atividade',     label: 'Atividade' },
]

/** Marca do trilho: o losango do Vorterium (o mesmo desenho das telas de exemplo). */
function RailMark() {
  return (
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      <path d="M20 2.5 37.5 20 20 37.5 2.5 20Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M20 11.5 28.5 20 20 28.5 11.5 20Z" fill="currentColor" />
    </svg>
  )
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
}

interface RailLinkProps { to: string; label: string; dot?: boolean; state?: unknown; end?: boolean }

function RailLink({ to, label, dot, state, end }: RailLinkProps) {
  return (
    <NavLink to={to} end={end} state={state} aria-label={label} className={({ isActive }) => `rail__btn${isActive ? ' rail__btn--active' : ''}`}>
      <NavIcon to={to} size={20} />
      {dot && <span className="rail__dot" aria-hidden="true" />}
      <span className="rail__tip" aria-hidden="true">{label}</span>
    </NavLink>
  )
}

export interface SiteRailProps {
  unseenNews: boolean
  /** Onde a pessoa está (vai junto no link do feedback). */
  feedbackFrom?: string
  /** Campanha aberta: um botão com a capa abre e recolhe o menu da campanha. */
  campaign?: { name: string; cover_url: string | null } | null
  campnavOpen?: boolean
  onToggleCampnav?: () => void
  onSearch: () => void
  /** Sino, engrenagem e avatar vêm prontos de quem usa (cada um com o seu comportamento). */
  bell?: ReactNode
  settings?: ReactNode
  avatar: ReactNode
  onSignOut: () => void
}

/** Trilho fino de ícones, sempre à esquerda no computador. */
export function SiteRail({ unseenNews, feedbackFrom, campaign, campnavOpen, onToggleCampnav, onSearch, bell, settings, avatar, onSignOut }: SiteRailProps) {
  const navigate = useNavigate()
  return (
    <div className="rail">
      <Link to="/campanhas" className="rail__mark" aria-label="Vorterium: campanhas">
        <RailMark />
      </Link>
      <nav className="rail__nav" aria-label="Navegação principal">
        {campaign && onToggleCampnav && (
          <button
            type="button"
            className={`rail__btn rail__btn--campaign${campnavOpen ? ' rail__btn--active' : ''}`}
            onClick={onToggleCampnav}
            aria-expanded={!!campnavOpen}
            aria-controls="campnav"
            aria-label={campnavOpen ? `Recolher o menu de ${campaign.name}` : `Abrir o menu de ${campaign.name}`}
          >
            <span
              className={`rail__cover${campaign.cover_url ? '' : ' rail__cover--empty'}`}
              style={campaign.cover_url ? { backgroundImage: `url(${campaign.cover_url})` } : undefined}
              aria-hidden="true"
            >
              {!campaign.cover_url && campaign.name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="rail__tip" aria-hidden="true">{campnavOpen ? 'Recolher o menu' : campaign.name}</span>
          </button>
        )}
        {RAIL_MAIN.map((i) => <RailLink key={i.to} to={i.to} label={i.label} />)}
        <span className="rail__sep" aria-hidden="true" />
        {TOOL_NAV.map((i) => <RailLink key={i.to} to={i.to} label={i.label} />)}
        <span className="rail__sep" aria-hidden="true" />
        {SITE_NAV.map((i) => (
          <RailLink
            key={i.to}
            to={i.to}
            label={i.label}
            dot={i.to === '/novidades' && unseenNews}
            state={i.to === '/feedback' ? { from: feedbackFrom } : undefined}
          />
        ))}
      </nav>
      <div className="rail__foot">
        <button type="button" className="rail__btn" onClick={onSearch} aria-label="Buscar no Vorterium (Ctrl+K)">
          <SearchIcon />
          <span className="rail__tip" aria-hidden="true">Buscar · Ctrl K</span>
        </button>
        {bell}
        {settings}
        {avatar}
        <Menu
          label="Conta e links"
          triggerClassName="rail__btn rail__more"
          align="start"
          items={[
            { id: 'perfil', label: 'Perfil', onSelect: () => navigate('/perfil') },
            { id: 'sobre', label: 'Sobre', onSelect: () => navigate('/sobre') },
            { id: 'termos', label: 'Termos', onSelect: () => navigate('/termos') },
            { id: 'privacidade', label: 'Privacidade', onSelect: () => navigate('/privacidade') },
            { id: 'creditos', label: 'Créditos', onSelect: () => navigate('/creditos') },
            { id: 'sair', label: 'Sair da conta', danger: true, onSelect: onSignOut },
          ]}
        />
      </div>
    </div>
  )
}

export interface CampaignNavHeadProps {
  name: string
  cover_url: string | null
  system: string
  role: string
  onCollapse?: () => void
}

/** Topo do menu da campanha: a capa, o nome e "sistema · papel". */
export function CampaignNavHead({ name, cover_url, system, role, onCollapse }: CampaignNavHeadProps) {
  return (
    <div className="campnav__head">
      <span
        className={`campnav__cover${cover_url ? '' : ' campnav__cover--empty'}`}
        style={cover_url ? { backgroundImage: `url(${cover_url})` } : undefined}
        aria-hidden="true"
      >
        {!cover_url && '◈'}
      </span>
      <span className="campnav__titles">
        <span className="campnav__name">{name}</span>
        <span className="campnav__meta">{system} · {role}</span>
      </span>
      {onCollapse && (
        <button type="button" className="campnav__collapse btn btn-quiet btn-icon btn-sm" onClick={onCollapse} aria-label="Recolher o menu da campanha" title="Recolher o menu">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
        </button>
      )}
    </div>
  )
}
