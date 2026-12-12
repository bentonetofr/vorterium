import type { CalendarConfig, TimelineEvent } from '../../chronicle/chroniclePure'
import type { WikiEntry, WikiLink } from '../../wiki/wikiPure'
import type { SceneContent } from '../scenesModel'
import type { Scene } from '../scenesService'

/** O que as seções do editor sabem do mundo (Wiki, Cronos, calendário). */
export interface SceneWorld {
  entries:  WikiEntry[]
  links:    WikiLink[]
  events:   TimelineEvent[]
  calendar: CalendarConfig
}

export interface SectionProps {
  campaignId: string
  content:    SceneContent
  /** Troca o conteúdo da cena (salva sozinho). */
  change:     (next: SceneContent | ((c: SceneContent) => SceneContent)) => void
  world:      SceneWorld
  scenes:     Scene[]
  sceneId:    string
  /** Recarrega Wiki, Cronos e calendário (depois que um efeito mexeu no mundo). */
  reloadWorld: () => Promise<void>
}
