import type { Appearance, ZoneNpc } from '../../../vendor/vortable/vortable'
import { loadEngine, VORTABLE_ASSETS } from '../services/vortableService'
import type { VortableNet } from '../net/VortableNet'
import { announceAdd, announceRemove, zoneStorage } from '../enemies/enemies'

// ────────────────────────────────────────────────────────
// Animais do Vortable: cavalos (6 pelagens), cachorros (4) e lobos gigantes (3). O mestre põe na cena pelo painel "Animais" do controle ao vivo;
// cada um vira um NPC fixo da zona (id `anim-<bicho>-<pelagem>-<código>`) com o corpo de animal no lugar do corpo humano
// (peças `tlou/body/cavalo`, `tlou/body/cachorro` e `tlou/body/lobo`, desenhadas em scripts/tlou_art). Dá pra controlar como um NPC.
// ────────────────────────────────────────────────────────

export type SpeciesId = 'cavalo' | 'cachorro' | 'lobo'

export interface Coat {
  id: string
  label: string
  /** Frase curta pro cartão. */
  blurb: string
}

export interface Species {
  id: SpeciesId
  label: string
  /** Id da peça de corpo no catálogo do personagem. */
  body: string
  role: string
  /** Escala do bicho (aparência.height): o lobo é gigante. */
  height?: number
  coats: Coat[]
  names: string[]
}

export const SPECIES: Species[] = [
  {
    id: 'cavalo', label: 'Cavalo', body: 'tlou/body/cavalo', role: 'Cavalo',
    coats: [
      { id: 'preto', label: 'Preto', blurb: 'Todo preto, brilhante.' },
      { id: 'malhado', label: 'Branco malhado', blurb: 'Branco com manchas laranja pelo corpo.' },
      { id: 'alazao', label: 'Alazão', blurb: 'Marrom meio alaranjado, crina escura.' },
      { id: 'palomino', label: 'Palomino', blurb: 'Dourado, de crina e rabo claros.' },
      { id: 'tordilho', label: 'Tordilho', blurb: 'Cinza rodado, de crina escura.' },
      { id: 'castanho', label: 'Castanho', blurb: 'Marrom-escuro, estrela na testa e meias brancas.' },
    ],
    names: ['Eclipse', 'Chama', 'Brasa', 'Sol', 'Neblina', 'Trovão', 'Relâmpago', 'Tempestade', 'Aurora', 'Sombra', 'Ferrugem', 'Vento', 'Lua', 'Centelha'],
  },
  {
    id: 'cachorro', label: 'Cachorro', body: 'tlou/body/cachorro', role: 'Cachorro',
    coats: [
      { id: 'classico', label: 'Clássico', blurb: 'Pastor alemão de sela preta e marrom.' },
      { id: 'preto', label: 'Preto', blurb: 'Pastor alemão preto.' },
      { id: 'sable', label: 'Sable', blurb: 'Pastor alemão marrom com o lombo escuro.' },
      { id: 'branco', label: 'Branco', blurb: 'Pastor alemão branco.' },
    ],
    names: ['Rex', 'Thor', 'Duque', 'Luna', 'Nina', 'Max', 'Bolt', 'Zeus', 'Mel', 'Trovão', 'Sombra', 'Fera', 'Apolo', 'Kira', 'Hugo', 'Bella', 'Rocky', 'Lobo'],
  },
  {
    id: 'lobo', label: 'Lobo gigante', body: 'tlou/body/lobo', role: 'Lobo gigante (2,5 m)', height: 1.9,
    coats: [
      { id: 'artico', label: 'Ártico', blurb: 'Branco farto, olhos de gelo, cicatriz no rosto e amuleto no peito.' },
      { id: 'cinzento', label: 'Cinzento', blurb: 'Lobo cinza, de olhos de gelo e cicatriz.' },
      { id: 'negro', label: 'Negro', blurb: 'Preto como a noite, olhos de gelo e cicatriz.' },
    ],
    names: ['Gelo', 'Presa', 'Fenrir', 'Geada', 'Neve', 'Garra', 'Inverno', 'Aurora', 'Uivo', 'Fantasma', 'Skoll', 'Hati', 'Lâmina', 'Nevasca'],
  },
]

export const speciesById = (id: string): Species | undefined => SPECIES.find((s) => s.id === id)

/** O NPC é um animal colocado pelo painel? (id `anim-<bicho>-<pelagem>-<código>`) */
export const isAnimalNpc = (id: string) => id.startsWith('anim-')

/** A aparência de um animal: o corpo dele e a cabeça vazia (que ocupa o lugar da cabeça humana). */
export async function animalAppearance(species: Species, coat: Coat): Promise<Appearance> {
  const engine = await loadEngine()
  const data = await engine.loadCharacterData(VORTABLE_ASSETS)
  const base = engine.defaultAppearance('male')
  const look = engine.normalizeAppearance(data, { ...base, slots: { body: { id: species.body, variant: coat.id }, head: { id: 'tlou/head/nenhuma' } }, ...(species.height ? { height: species.height } : {}) })
  // catálogo sem a arte do bicho (site desatualizado): o motor trocaria pelo corpo humano; melhor avisar
  if (look.slots.body?.id !== species.body) throw new Error(`Este site ainda não tem a arte de ${species.label.toLowerCase()} (catálogo de personagem desatualizado). Atualize o site e tente de novo.`)
  return look
}

export interface PlaceAnimalsOptions {
  campaignId: string
  worldId: string
  worldName: string
  zoneId: string
  species: Species
  coat: Coat
  count: number
  /** Perto de onde (px). null = no ponto de partida da zona. */
  anchor: { x: number; y: number } | null
  /** Quão espalhados (tiles). */
  spread: number
  /** O primeiro fica exatamente no ponto (solto com o mouse). */
  exact?: boolean
  /** Mostra o nome sobre a cabeça. */
  showName: boolean
  net: VortableNet | null
}

const code = () => Math.random().toString(36).slice(2, 7)
const rnd = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]

/** Põe os animais na zona (grava na zona e avisa os jogadores). Devolve os ids. */
export async function placeAnimals(o: PlaceAnimalsOptions): Promise<string[]> {
  const worlds = await zoneStorage(o)
  const zone = await worlds.load(o.zoneId)
  if (!zone) throw new Error('Não achei esta zona.')
  const appearance = await animalAppearance(o.species, o.coat)
  const base = o.anchor ?? zone.spawn
  const maxX = zone.width * 32 - 20
  const maxY = zone.height * 32 - 20
  const taken = new Set((zone.npcs ?? []).map((n) => n.name))
  const added: ZoneNpc[] = []
  for (let i = 0; i < o.count; i++) {
    const angle = Math.random() * Math.PI * 2
    const r = o.exact && i === 0 ? 0 : o.count === 1 && o.spread <= 1.5 && !o.exact ? 56 : (Math.max(o.spread, 1.5) * 32) * (0.45 + Math.random() * 0.55)
    // nome do bicho: um que ainda não está em uso (se acabarem os da lista, numera)
    const free = o.species.names.filter((n) => !taken.has(n))
    const name = free.length ? rnd(free) : `${o.species.label} ${taken.size + 1}`
    taken.add(name)
    added.push({
      id: `anim-${o.species.id}-${o.coat.id}-${code()}`,
      name,
      role: `${o.species.role} (${o.coat.label.toLowerCase()})`,
      appearance,
      x: Math.max(20, Math.min(maxX, Math.round(base.x + Math.cos(angle) * r))),
      y: Math.max(40, Math.min(maxY, Math.round(base.y + Math.sin(angle) * r))),
      dir: rnd(['down', 'left', 'right', 'up'] as const),
      ...(o.showName ? { showName: true } : {}),
    })
  }
  announceAdd(o.net, o.zoneId, added)      // aparece na hora; a gravação vem em seguida
  await worlds.save({ ...zone, npcs: [...(zone.npcs ?? []), ...added] })
  return added.map((n) => n.id)
}

/** Tira animais da zona (os ids dados; sem ids, todos os animais). */
export async function removeAnimals(o: { campaignId: string; worldId: string; worldName: string; zoneId: string; net: VortableNet | null; ids?: string[] }): Promise<number> {
  const worlds = await zoneStorage(o)
  const zone = await worlds.load(o.zoneId)
  if (!zone) throw new Error('Não achei esta zona.')
  const isTarget = (id: string) => (o.ids ? o.ids.includes(id) : isAnimalNpc(id))
  const kept = (zone.npcs ?? []).filter((n) => !isTarget(n.id))
  const gone = (zone.npcs ?? []).filter((n) => !kept.includes(n)).map((n) => n.id)
  // o animal que um NPC montava também sai (fica a pé), e quem ia na garupa dele desce junto
  const unmounted = new Set(kept.filter((n) => n.steed && isTarget(n.steed.id)).map((n) => n.id))
  const keep = kept.map((n) => {
    const stripSteed = unmounted.has(n.id)
    const stripRides = !!n.rides && unmounted.has(n.rides)
    if (!stripSteed && !stripRides) return n
    const { steed: _s, rides: _r, ...rest } = n
    void _s; void _r
    return { ...rest, ...(stripSteed || !n.steed ? {} : { steed: n.steed }), ...(stripRides || !n.rides ? {} : { rides: n.rides }) }
  })
  const changed = gone.length > 0 || unmounted.size > 0
  if (gone.length > 0) announceRemove(o.net, o.zoneId, gone)
  if (changed) await worlds.save({ ...zone, npcs: keep })
  return gone.length + unmounted.size
}
