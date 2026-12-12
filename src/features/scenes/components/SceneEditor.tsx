import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CampaignWithRole } from '../../../shared/types'
import { defaultCalendar, type CalendarConfig, type TimelineEvent } from '../../chronicle/chroniclePure'
import { getCalendar, listEvents } from '../../chronicle/chronicleService'
import { listWikiEntries, listWikiLinks } from '../../wiki/wikiService'
import type { WikiEntry, WikiLink } from '../../wiki/wikiPure'
import { countPaths, sceneWarnings, type SceneContent } from '../scenesModel'
import { SCENE_STATUSES, type SceneStatus } from '../scenesPure'
import { updateScene, type Scene } from '../scenesService'
import { StageSection } from './StageSection'
import { CastSection } from './CastSection'
import { StakesSection, SecretsSection, NotesSection } from './ListSections'
import { PathsSection } from './PathsSection'
import { ConsequencesSection } from './ConsequencesSection'
import { SceneWorkspace } from './SceneWorkspace'
import type { SceneWorld, SectionProps } from './sceneTypes'

// ────────────────────────────────────────────────────────
// A cena aberta: um documento com uma seção por espaço (Palco, Elenco, Em jogo,
// Segredos, Caminhos, Consequências, Anotações) e a Tela livre (o quadro). O
// site cruza tudo com a Wiki e a Cronos e avisa do que não bate. Salva sozinho.
// ────────────────────────────────────────────────────────

type TabId = 'palco' | 'elenco' | 'jogo' | 'segredos' | 'caminhos' | 'conseq' | 'notas' | 'tela'
type Saving = 'salvo' | 'salvando' | 'erro'

interface Props {
  campaign: CampaignWithRole
  scene:    Scene
  scenes:   Scene[]
  onBack:   () => void
  onOpen:   (id: string) => void
  /** A lista de cenas guarda a versão nova (conteúdo, situação). */
  onPatch:  (id: string, patch: Partial<Scene>) => void
  /** Só pra galeria de testes: mundo pronto (sem buscar no banco) e como gravar. */
  preview?: { world: SceneWorld; persist: (id: string, patch: Partial<Scene>) => Promise<void> }
}

export function SceneEditor({ campaign, scene, scenes, onBack, onOpen, onPatch, preview }: Props) {
  const [tab, setTab] = useState<TabId>('palco')
  const [content, setContent] = useState<SceneContent>(scene.content)
  const [saving, setSaving] = useState<Saving>('salvo')
  const [warnOpen, setWarnOpen] = useState(false)
  const [world, setWorld] = useState<SceneWorld | null>(preview?.world ?? null)
  const save = preview?.persist ?? updateScene
  const contentRef = useRef(content)
  const dirty = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    setSaving('salvando')
    try {
      await save(scene.id, { content: contentRef.current })
      onPatch(scene.id, { content: contentRef.current })
      setSaving(dirty.current ? 'salvando' : 'salvo')
    } catch {
      dirty.current = true
      setSaving('erro')
    }
  }, [scene.id, onPatch, save])

  const change = useCallback((next: SceneContent | ((c: SceneContent) => SceneContent)) => {
    const n = typeof next === 'function' ? next(contentRef.current) : next
    contentRef.current = n
    dirty.current = true
    setContent(n)
    setSaving('salvando')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 800)
  }, [flush])

  // Sair da cena (ou fechar a aba) não perde o que foi digitado por último.
  useEffect(() => {
    const onHide = () => { if (dirty.current) void flush() }
    window.addEventListener('pagehide', onHide)
    return () => { window.removeEventListener('pagehide', onHide); if (dirty.current) void flush() }
  }, [flush])

  const loadWorld = useCallback(async () => {
    if (preview) return
    const [entries, links, events, calendar] = await Promise.all([
      listWikiEntries(campaign.id).catch(() => [] as WikiEntry[]),
      listWikiLinks(campaign.id).catch(() => [] as WikiLink[]),
      listEvents(campaign.id).catch(() => [] as TimelineEvent[]),
      getCalendar(campaign.id).catch(() => defaultCalendar() as CalendarConfig),
    ])
    setWorld({ entries, links, events, calendar })
  }, [campaign.id, preview])

  useEffect(() => { void loadWorld() }, [loadWorld])

  const warnings = useMemo(() => (world ? sceneWarnings(content, world) : []), [content, world])
  const alerts = warnings.filter((w) => w.level === 'aviso').length

  function setStatus(status: SceneStatus) {
    onPatch(scene.id, { status })
    void save(scene.id, { status })
  }

  const tabs: { id: TabId; label: string; badge?: number }[] = [
    { id: 'palco', label: 'Palco' },
    { id: 'elenco', label: 'Elenco', badge: content.cast.length },
    { id: 'jogo', label: 'Em jogo', badge: content.stakes.length },
    { id: 'segredos', label: 'Segredos', badge: content.secrets.length },
    { id: 'caminhos', label: 'Caminhos', badge: countPaths(content.paths) },
    { id: 'conseq', label: 'Consequências' },
    { id: 'notas', label: 'Anotações' },
    { id: 'tela', label: 'Tela livre' },
  ]

  const props: SectionProps | null = world ? {
    campaignId: campaign.id, content, change, world, scenes, sceneId: scene.id, reloadWorld: loadWorld,
  } : null

  return (
    <section className="scene-editor">
      <header className="scene-editor__head">
        <div>
          <button type="button" className="board-header__back" onClick={() => { void flush(); onBack() }}>← Todas as cenas</button>
          <h3 className="scenes__title">{scene.title}</h3>
        </div>
        <div className="scene-editor__side">
          <span className={`scene-editor__saving scene-editor__saving--${saving}`} role="status">
            {saving === 'salvo' ? 'Salvo' : saving === 'salvando' ? 'Salvando…' : 'Não salvou. Tentando de novo ao mexer'}
          </span>
          <select value={scene.status} onChange={(e) => setStatus(e.target.value as SceneStatus)} aria-label="Situação da cena">
            {SCENE_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
      </header>

      {warnings.length > 0 && (
        <div className={`scene-warnings${alerts > 0 ? ' scene-warnings--alert' : ''}`}>
          <button type="button" onClick={() => setWarnOpen((v) => !v)} aria-expanded={warnOpen}>
            {alerts > 0 ? `${alerts} aviso${alerts === 1 ? '' : 's'}` : ''}{alerts > 0 && warnings.length > alerts ? ' e ' : ''}{warnings.length > alerts ? `${warnings.length - alerts} dica${warnings.length - alerts === 1 ? '' : 's'}` : ''} do site sobre esta cena
            <span aria-hidden="true">{warnOpen ? '▴' : '▾'}</span>
          </button>
          {warnOpen && <ul>{warnings.map((w) => <li key={w.id} className={`scene-warnings__${w.level}`}>{w.text}</li>)}</ul>}
        </div>
      )}

      <nav className="scene-tabs" role="tablist" aria-label="Espaços da cena">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.label}{t.badge ? <span className="scene-tabs__badge">{t.badge}</span> : null}
          </button>
        ))}
      </nav>

      {tab === 'tela' ? (
        <SceneWorkspace campaign={campaign} scene={scene} scenes={scenes} onBack={() => setTab('palco')} onOpen={onOpen} />
      ) : !props ? <p className="scene-hint">Carregando a Wiki e a Cronos…</p> : (
        <>
          {tab === 'palco' && <StageSection {...props} />}
          {tab === 'elenco' && <CastSection {...props} />}
          {tab === 'jogo' && <StakesSection {...props} />}
          {tab === 'segredos' && <SecretsSection {...props} />}
          {tab === 'caminhos' && <PathsSection {...props} />}
          {tab === 'conseq' && <ConsequencesSection {...props} />}
          {tab === 'notas' && <NotesSection {...props} />}
        </>
      )}
    </section>
  )
}
