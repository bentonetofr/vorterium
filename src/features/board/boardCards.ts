import { createContext, type MutableRefObject } from 'react'
import type { BoardData, BoardItem } from './services/boardService'
import type { Point } from './boardGeometry'

// ────────────────────────────────────────────────────────
// Cartões vivos do Quadro (Wiki e Cenas). O cartão guarda só a ligação (wikiId /
// sceneId); quem desenha precisa saber o que mostrar, e isso vem do contexto
// abaixo, preenchido pela página da cena. Sem provedor (Quadro comum), os dois
// mapas são null: o cartão mostra "carregando".
// ────────────────────────────────────────────────────────

export interface CardWikiEntry {
  title:     string
  kind:      string
  summary:   string
  cover_url: string | null
}

export interface CardScene {
  title:  string
  status: string
}

/** Evento da Cronos como o cartão mostra (a data já vem escrita no calendário do mundo). */
export interface CardEvent {
  title:    string
  category: string
  /** "12 Geada 1042". */
  when:     string
  summary:  string
}

export interface BoardCards {
  wiki:   Map<string, CardWikiEntry> | null
  scenes: Map<string, CardScene> | null
  events: Map<string, CardEvent> | null
}

export const BoardCardsContext = createContext<BoardCards>({ wiki: null, scenes: null, events: null })

/** Cartão que o painel lateral da cena põe no quadro (clique ou arrasto). */
export interface CardDrop {
  kind: 'wiki' | 'cena' | 'cronos'
  data: BoardData
}

export const CARD_MIME = 'application/x-vorterium-card'

/** O quadro preenche isto pra o painel poder pôr um cartão no centro da tela dele. */
export type CardAdder = (cards: CardDrop[], at?: Point) => void

/** Ligação entre a página da cena e o quadro. */
export interface SceneBridge {
  title:      string
  subtitle?:  string
  onBack:     () => void
  /** Texto do botão de voltar (padrão: "← Todas as cenas"). */
  backLabel?: string
  adder:      MutableRefObject<CardAdder | null>
  /** O quadro preenche: os itens da cena agora (o painel lê as anotações das Consequências). */
  getItems:   MutableRefObject<(() => BoardItem[]) | null>
  /** Dois cliques num cartão da Wiki (no nome) ou de cena: abrir o que ele aponta. */
  onOpenCard: (item: BoardItem) => void
}
