import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useCurrentCampaign } from '../campaigns/CurrentCampaignContext'
import { listCampaigns, type DevCampaign } from '../dev/services/devService'
import { supabase } from '../../shared/lib/supabase'
import { getSystemLabel } from '../../shared/constants/systems'
import { setGhostEnabled, useGhostEnabled } from './ghost'

// ────────────────────────────────────────────────────────
// Aba Fantasma do painel do dono: o interruptor do modo fantasma (ghost.ts) e a lista de TODAS as campanhas do site pra entrar
// escondido. Quem está dentro como fantasma só lê (menos o ajuste dos dados, aba Jogadores) e não aparece pra ninguém.
// ────────────────────────────────────────────────────────

export function OwnerGhostTab() {
  const ghost = useGhostEnabled()
  const navigate = useNavigate()
  const { campaign } = useCurrentCampaign()
  const myId = useAuth().user?.id
  const [list, setList] = useState<DevCampaign[] | null>(null)
  const [mine, setMine] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  // com o fantasma ligado, lê todas as campanhas (a migration 20240243 libera a leitura só pro dono)
  useEffect(() => {
    if (!ghost) return
    let alive = true
    setError(null)
    void Promise.all([
      listCampaigns(),
      myId ? supabase.from('campaign_members').select('campaign_id').eq('user_id', myId) : Promise.resolve({ data: [] as { campaign_id: string }[] }),
    ])
      .then(([all, mem]) => {
        if (!alive) return
        setList(all)
        setMine(new Set(((mem.data ?? []) as { campaign_id: string }[]).map((m) => m.campaign_id)))
      })
      .catch(() => { if (alive) setError('Não deu pra listar as campanhas. A migration 20240243 já rodou?') })
    return () => { alive = false }
  }, [ghost, myId])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (list ?? []).filter((c) => !q || c.name.toLowerCase().includes(q) || (c.master?.display_name ?? '').toLowerCase().includes(q))
  }, [list, query])

  function toggle(next: boolean) {
    setGhostEnabled(next)
    // desligou com uma campanha alheia aberta: sai dela (senão ficaria olhando uma campanha que o interruptor já não permite)
    if (!next && campaign?.ghost) navigate('/campanhas')
  }

  return (
    <div className="owner-ghost">
      <label className="owner-panel__check owner-ghost__switch">
        <input type="checkbox" checked={ghost} onChange={(e) => toggle(e.target.checked)} />
        <span><b>Entrar escondido em todas as campanhas</b></span>
      </label>
      <p className="owner-panel__hint owner-ghost__hint">
        Você abre qualquer campanha do site, ao vivo, sem ser membro: não aparece na lista de membros nem como online, e não manda nada.
        Só lê, não cria ficha nem altera nada. Os dados dos outros jogadores você ainda ajusta (aba Jogadores).
      </p>

      {!ghost && <p className="owner-panel__empty">Desligado. As campanhas de que você é membro continuam normais.</p>}

      {ghost && (
        <>
          <input
            type="search" className="input owner-ghost__search" placeholder="Buscar campanha ou mestre" aria-label="Buscar campanha"
            value={query} onChange={(e) => setQuery(e.target.value)} data-observer-free
          />
          {error && <p className="owner-panel__empty owner-panel__empty--err" role="alert">{error}</p>}
          {!list && !error && <p className="owner-panel__empty">Lendo as campanhas…</p>}
          {list && shown.length === 0 && <p className="owner-panel__empty">Nenhuma campanha encontrada.</p>}
          <ul className="owner-ghost__list">
            {shown.map((c) => (
              <li key={c.id}>
                <button
                  type="button" className={`owner-ghost__item${campaign?.id === c.id ? ' owner-ghost__item--here' : ''}`}
                  onClick={() => navigate(`/campanhas/${c.id}`)}
                >
                  <span className="owner-ghost__name">{c.name}{mine.has(c.id) && <em className="owner-player__tag">sua</em>}</span>
                  <span className="owner-ghost__meta">{getSystemLabel(c.system)}{c.master?.display_name ? ` · mestre ${c.master.display_name}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
