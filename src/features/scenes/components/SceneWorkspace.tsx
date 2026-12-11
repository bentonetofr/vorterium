import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import { BoardCanvas } from '../../board/components/BoardPanel'
import { BoardCardsContext, type BoardCards, type CardAdder, type CardDrop, type SceneBridge } from '../../board/boardCards'
import { listBoardItems, saveBoardItems, sceneBoardId, type BoardItem } from '../../board/services/boardService'
import { listWikiEntries, listWikiLinks } from '../../wiki/wikiService'
import type { WikiEntry, WikiLink } from '../../wiki/wikiPure'
import { defaultCalendar, eventStart, formatShort, type CalendarConfig, type TimelineEvent } from '../../chronicle/chroniclePure'
import { getCalendar, listEvents } from '../../chronicle/chronicleService'
import { buildSceneFrames, statusLabel } from '../scenesPure'
import { updateScene, type Scene } from '../scenesService'
import { SceneSidePanel } from './SceneSidePanel'

// ────────────────────────────────────────────────────────
// Uma cena aberta: o motor do Quadro (tela infinita só do mestre) com o painel
// da Wiki e das outras cenas ao lado. Na primeira vez que a cena abre, ela
// nasce com os sete espaços.
// ────────────────────────────────────────────────────────

interface Props {
  campaign: CampaignWithRole
  scene:    Scene
  scenes:   Scene[]
  onBack:   () => void
  onOpen:   (id: string) => void
  /** A cena ficou "semeada" (os sete espaços já foram criados). */
  onSeeded: (id: string) => void
}

export function SceneWorkspace({ campaign, scene, scenes, onBack, onOpen, onSeeded }: Props) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [ready, setReady] = useState(scene.seeded)
  const [error, setError] = useState<string | null>(null)
  const [entries, setEntries] = useState<WikiEntry[] | null>(null)
  const [links, setLinks] = useState<WikiLink[]>([])
  const [full, setFull] = useState(false)
  const [events, setEvents] = useState<TimelineEvent[]>([])
  const [calendar, setCalendar] = useState<CalendarConfig>(() => defaultCalendar())
  const adder = useRef<CardAdder | null>(null)
  const itemsGetter = useRef<(() => BoardItem[]) | null>(null)
  const seeding = useRef(false)

  // Os sete espaços: só quando a cena ainda não foi montada (uma vez só).
  useEffect(() => {
    if (scene.seeded || seeding.current) return
    seeding.current = true
    void (async () => {
      try {
        const existing = await listBoardItems(campaign.id, sceneBoardId(scene.id))
        if (existing.length === 0) await saveBoardItems(buildSceneFrames(campaign.id, scene.id, user!.id))
        await updateScene(scene.id, { seeded: true })
        onSeeded(scene.id)
        setReady(true)
      } catch (e) {
        seeding.current = false
        setError(e instanceof Error ? e.message : 'Não foi possível preparar a cena.')
      }
    })()
  }, [campaign.id, scene.id, scene.seeded, user, onSeeded])

  useEffect(() => {
    let alive = true
    void Promise.all([listWikiEntries(campaign.id), listWikiLinks(campaign.id).catch(() => [] as WikiLink[])])
      .then(([e, l]) => { if (alive) { setEntries(e); setLinks(l) } })
      .catch(() => { if (alive) setEntries([]) })
    return () => { alive = false }
  }, [campaign.id])

  // Cronos: eventos e o calendário do mundo (pra escrever a data nos cartões). Sem a Cronos, a lista fica vazia.
  useEffect(() => {
    let alive = true
    void Promise.all([listEvents(campaign.id).catch(() => [] as TimelineEvent[]), getCalendar(campaign.id).catch(() => defaultCalendar())])
      .then(([ev, cal]) => { if (alive) { setEvents(ev); setCalendar(cal) } })
    return () => { alive = false }
  }, [campaign.id])

  const cards = useMemo<BoardCards>(() => ({
    wiki: entries ? new Map(entries.map((e) => [e.id, { title: e.title, kind: e.kind, summary: e.summary, cover_url: e.cover_url }])) : null,
    scenes: new Map(scenes.map((s) => [s.id, { title: s.title, status: s.status }])),
    events: new Map(events.map((e) => [e.id, { title: e.title, category: e.category, summary: e.summary, when: formatShort(calendar, eventStart(e)) }])),
  }), [entries, scenes, events, calendar])

  const onOpenCard = useCallback((item: BoardItem) => {
    if (item.kind === 'cena' && item.data.sceneId) onOpen(item.data.sceneId)
    else if (item.kind === 'cronos') navigate(`/campanhas/${campaign.id}/cronos`)
    else if (item.kind === 'wiki' && item.data.wikiId) navigate(`/campanhas/${campaign.id}/wiki?e=${item.data.wikiId}`)
  }, [campaign.id, navigate, onOpen])

  const bridge = useMemo<SceneBridge>(() => ({
    title: scene.title,
    subtitle: `${statusLabel(scene.status)} · só os mestres veem. Arraste cartões da Wiki pra cá; dois cliques no nome abrem a entrada.`,
    onBack,
    adder,
    getItems: itemsGetter,
    onOpenCard,
  }), [scene.title, scene.status, onBack, onOpenCard])

  // Vários cartões de uma vez (a entrada e os ligados): o quadro os põe em grade no centro da tela.
  const addCards = useCallback((list: CardDrop[]) => { adder.current?.(list) }, [])

  if (error) return <p className="board-state board-state--error" role="alert">{error}</p>
  if (!ready) return <Loader />

  return (
    <BoardCardsContext.Provider value={cards}>
      <div className="scene-work">
        <SceneSidePanel
          entries={entries ?? []} links={links} scenes={scenes} currentId={scene.id} campaignId={campaign.id}
          events={events} calendar={calendar} getItems={() => itemsGetter.current?.() ?? []}
          onNewEvent={(e) => setEvents((l) => [...l, e])} onNewEntry={(e) => setEntries((l) => [...(l ?? []), e])}
          onAdd={addCards}
        />
        <BoardCanvas key={scene.id} campaign={campaign} board={sceneBoardId(scene.id)} tabs={null} full={full} setFull={setFull} enter={null} scene={bridge} />
      </div>
    </BoardCardsContext.Provider>
  )
}
