// ────────────────────────────────────────────────────────
// Wiki do mundo — contas puras (tipos de entrada, relações, leitura do
// texto, busca e ordem). Nada aqui fala com o banco nem com a tela.
// ────────────────────────────────────────────────────────

/** Chave do recurso no Painel de controle (nasce guardado: só o dono do site vê). */
export const WIKI_FEATURE = 'wiki'

export type WikiKind =
  | 'personagem' | 'local' | 'organizacao' | 'evento' | 'item'
  | 'criatura' | 'divindade' | 'povo' | 'conceito' | 'sessao'

export interface WikiKindInfo {
  id: WikiKind
  /** Singular ("Personagem") e plural ("Personagens"). */
  label: string
  plural: string
  /** Cor do tipo: var(--cat-*) com o triplo "r, g, b" do tema (use em rgb()/rgba() no CSS, via --kind). */
  color: string
  /** Símbolo de uma letra só (cai no cartão e nos filtros). */
  glyph: string
  /** Pra que serve, numa linha (aparece ao criar). */
  hint: string
  /** Exemplo de nome (aparece no campo vazio). */
  example: string
  /** Rótulos sugeridos nos "Fatos rápidos" desse tipo. */
  facts: string[]
}

export const WIKI_KINDS: WikiKindInfo[] = [
  { id: 'personagem',  label: 'Personagem',  plural: 'Personagens',  color: 'var(--cat-personagem)', glyph: '♞', hint: 'Heróis, vilões e NPCs.', example: 'Capitã Ysolde', facts: ['Título', 'Idade', 'Ocupação', 'Aparência'] },
  { id: 'local',       label: 'Local',       plural: 'Locais',       color: 'var(--cat-local)',  glyph: '⚑', hint: 'Cidades, fortalezas, tavernas, ruínas.', example: 'Porto de Alvorada', facts: ['Região', 'Clima', 'População', 'Governante'] },
  { id: 'organizacao', label: 'Organização', plural: 'Organizações', color: 'var(--cat-organizacao)', glyph: '♜', hint: 'Casas nobres, guildas, ordens, cultos.', example: 'Guilda dos Corvos', facts: ['Líder', 'Sede', 'Objetivo', 'Membros'] },
  { id: 'evento',      label: 'Evento',      plural: 'Eventos',      color: 'var(--cat-evento)', glyph: '⚔', hint: 'Guerras, coroações, desastres.', example: 'A Queda do Rei', facts: ['Data', 'Local', 'Consequência'] },
  { id: 'item',        label: 'Item',        plural: 'Itens',        color: 'var(--cat-item)',  glyph: '✦', hint: 'Armas lendárias, relíquias, mapas.', example: 'Espada de Cinzas', facts: ['Dono', 'Origem', 'Poder'] },
  { id: 'criatura',    label: 'Criatura',    plural: 'Criaturas',    color: 'var(--cat-criatura)',  glyph: '☠', hint: 'Monstros, feras e espíritos.', example: 'Lobo-de-sal', facts: ['Habitat', 'Ameaça', 'Tamanho'] },
  { id: 'divindade',   label: 'Divindade',   plural: 'Divindades',   color: 'var(--cat-divindade)', glyph: '☀', hint: 'Deuses e entidades cósmicas.', example: 'Maren, Senhora das Marés', facts: ['Domínio', 'Símbolo', 'Culto'] },
  { id: 'povo',        label: 'Povo',        plural: 'Povos',        color: 'var(--cat-povo)',  glyph: '⚘', hint: 'Raças e culturas do mundo.', example: 'Anões do Norte', facts: ['Terras', 'Vida média', 'Traços'] },
  { id: 'conceito',    label: 'Conceito',    plural: 'Conceitos',    color: 'var(--cat-conceito)', glyph: '✧', hint: 'Magia, religiões, leis, costumes.', example: 'Magia de sangue', facts: ['Categoria', 'Origem'] },
  { id: 'sessao',      label: 'Sessão',      plural: 'Sessões',      color: 'var(--cat-sessao)',  glyph: '✎', hint: 'Resumo do que aconteceu na mesa.', example: 'Sessão 3: a emboscada', facts: ['Data', 'Episódio'] },
]

const KIND_BY_ID = new Map(WIKI_KINDS.map((k) => [k.id, k]))

export function kindInfo(kind: string): WikiKindInfo {
  return KIND_BY_ID.get(kind as WikiKind) ?? WIKI_KINDS[0]
}

export const WIKI_TITLE_MAX = 120
export const WIKI_SUMMARY_MAX = 280
export const WIKI_BODY_MAX = 60000
export const WIKI_TAGS_MAX = 30
export const WIKI_FACTS_MAX = 30
export const WIKI_COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const WIKI_COVER_MAX_BYTES = 8 * 1024 * 1024

export interface WikiFact { label: string; value: string }

export interface WikiEntry {
  id: string
  campaign_id: string
  kind: WikiKind
  title: string
  summary: string
  body: string
  /** Capa (imagem), ou null. */
  cover_url: string | null
  tags: string[]
  facts: WikiFact[]
  published: boolean
  created_at: string
  updated_at: string
}

export interface WikiLink {
  id: string
  campaign_id: string
  from_id: string
  to_id: string
  relation: string
  created_at: string
}

// ── Relações entre entradas ─────────────────────────────

export type RelationGroup = 'familia' | 'alianca' | 'conflito' | 'geral'

export interface RelationInfo {
  id: string
  /** Como se lê saindo de quem tem a conexão ("A é <label> de B"). */
  label: string
  /** Como se lê do outro lado ("B é <inverse> de A"). Igual ao label quando a relação vale pros dois lados. */
  inverse: string
  group: RelationGroup
}

export const WIKI_RELATIONS: RelationInfo[] = [
  { id: 'relacionado',  label: 'Relacionado a',      inverse: 'Relacionado a',     group: 'geral' },
  { id: 'localizado',   label: 'Localizado em',      inverse: 'Abriga',            group: 'geral' },
  { id: 'membro',       label: 'Membro de',          inverse: 'Tem como membro',   group: 'geral' },
  { id: 'lidera',       label: 'Líder de',           inverse: 'Liderado por',      group: 'geral' },
  { id: 'criou',        label: 'Criador de',         inverse: 'Criado por',        group: 'geral' },
  { id: 'possui',       label: 'Dono de',            inverse: 'Pertence a',        group: 'geral' },
  { id: 'cultua',       label: 'Cultua',             inverse: 'Cultuado por',      group: 'geral' },
  { id: 'conhece',      label: 'Conhece',            inverse: 'Conhecido por',     group: 'geral' },
  { id: 'aliado',       label: 'Aliado de',          inverse: 'Aliado de',         group: 'alianca' },
  { id: 'serve',        label: 'Serve a',            inverse: 'Servido por',       group: 'alianca' },
  { id: 'inimigo',      label: 'Inimigo de',         inverse: 'Inimigo de',        group: 'conflito' },
  { id: 'rival',        label: 'Rival de',           inverse: 'Rival de',          group: 'conflito' },
  { id: 'persegue',     label: 'Persegue',           inverse: 'Perseguido por',    group: 'conflito' },
  { id: 'pai-mae',      label: 'Pai/Mãe de',         inverse: 'Filho(a) de',       group: 'familia' },
  { id: 'irmao',        label: 'Irmão/Irmã de',      inverse: 'Irmão/Irmã de',     group: 'familia' },
  { id: 'conjuge',      label: 'Cônjuge de',         inverse: 'Cônjuge de',        group: 'familia' },
  { id: 'avo',          label: 'Avô/Avó de',         inverse: 'Neto(a) de',        group: 'familia' },
  { id: 'padrinho',     label: 'Padrinho/Madrinha de', inverse: 'Afilhado(a) de',  group: 'familia' },
]

export const RELATION_GROUP_LABEL: Record<RelationGroup, string> = {
  geral: 'Gerais', alianca: 'Alianças', conflito: 'Conflitos', familia: 'Família',
}

const RELATION_BY_ID = new Map(WIKI_RELATIONS.map((r) => [r.id, r]))
// Conexões gravadas com o texto no lugar do código ("Pai/Mãe de" em vez de "pai-mae") valem como a relação conhecida.
const RELATION_BY_LABEL = new Map(WIKI_RELATIONS.map((r) => [r.label.trim().toLowerCase(), r]))

/** Relação conhecida (pelo código ou pelo texto), ou uma escrita à mão (vale igual nos dois lados). */
export function relationInfo(relation: string): RelationInfo {
  return RELATION_BY_ID.get(relation) ?? RELATION_BY_LABEL.get(relation.trim().toLowerCase()) ?? { id: relation, label: relation, inverse: relation, group: 'geral' }
}

/** Como a conexão se lê a partir da entrada `viewerId`. */
export function relationLabelFor(link: WikiLink, viewerId: string): string {
  const info = relationInfo(link.relation)
  return link.from_id === viewerId ? info.label : info.inverse
}

/** A outra ponta da conexão, vista de `viewerId`. */
export function otherEnd(link: WikiLink, viewerId: string): string {
  return link.from_id === viewerId ? link.to_id : link.from_id
}

// ── Texto da entrada ────────────────────────────────────
//
// Um texto simples com poucas marcas, fácil de escrever e impossível de
// injetar HTML (a tela monta elementos a partir desses blocos, nunca innerHTML):
//   # Título        ## Subtítulo
//   - item          1. item numerado
//   > citação
//   **negrito**   *itálico*   @[Nome de outra entrada]

export type Inline =
  | { t: 'text'; text: string }
  | { t: 'b'; text: string }
  | { t: 'i'; text: string }
  | { t: 'mention'; name: string }

export type Block =
  | { t: 'h'; level: 1 | 2; inlines: Inline[] }
  | { t: 'p'; inlines: Inline[] }
  | { t: 'quote'; inlines: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'ol'; items: Inline[][] }

const INLINE_RE = /@\[([^\]\n]{1,120})\]|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g

export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let last = 0
  for (const m of text.matchAll(INLINE_RE)) {
    const at = m.index ?? 0
    if (at > last) out.push({ t: 'text', text: text.slice(last, at) })
    if (m[1] !== undefined) out.push({ t: 'mention', name: m[1].trim() })
    else if (m[2] !== undefined) out.push({ t: 'b', text: m[2] })
    else if (m[3] !== undefined) out.push({ t: 'i', text: m[3] })
    last = at + m[0].length
  }
  if (last < text.length) out.push({ t: 'text', text: text.slice(last) })
  return out
}

export function parseBody(body: string): Block[] {
  const blocks: Block[] = []
  const lines = body.replace(/\r\n?/g, '\n').split('\n')
  let para: string[] = []
  const flush = () => {
    if (para.length) blocks.push({ t: 'p', inlines: parseInline(para.join('\n')) })
    para = []
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    const h = /^(#{1,2})\s+(.+)$/.exec(line)
    const ul = /^[-*•]\s+(.+)$/.exec(line)
    const ol = /^\d+[.)]\s+(.+)$/.exec(line)
    const q = /^>\s?(.*)$/.exec(line)
    if (!line.trim()) { flush(); continue }
    if (h) { flush(); blocks.push({ t: 'h', level: h[1].length as 1 | 2, inlines: parseInline(h[2]) }); continue }
    if (ul) {
      flush()
      const prev = blocks[blocks.length - 1]
      if (prev?.t === 'ul') prev.items.push(parseInline(ul[1]))
      else blocks.push({ t: 'ul', items: [parseInline(ul[1])] })
      continue
    }
    if (ol) {
      flush()
      const prev = blocks[blocks.length - 1]
      if (prev?.t === 'ol') prev.items.push(parseInline(ol[1]))
      else blocks.push({ t: 'ol', items: [parseInline(ol[1])] })
      continue
    }
    if (q) {
      flush()
      const prev = blocks[blocks.length - 1]
      if (prev?.t === 'quote') prev.inlines.push({ t: 'text', text: '\n' }, ...parseInline(q[1]))
      else blocks.push({ t: 'quote', inlines: parseInline(q[1]) })
      continue
    }
    para.push(line)
  }
  flush()
  return blocks
}

/** O texto guardado é HTML do editor visual (e não o texto simples das primeiras versões)? */
export function isWikiHtml(body: string): boolean {
  return /<\/?(p|br|strong|em|u|s|h3|h4|ul|ol|li|blockquote|span|hr|div|b|i)\b[^>]*>/i.test(body)
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** HTML → texto puro, com quebra de linha entre os blocos. */
export function htmlToText(html: string): string {
  const NL = String.fromCharCode(10)
  return html
    .replace(/<(br|hr)\s*\/?>/gi, NL)
    .replace(/<\/(p|div|li|h3|h4|blockquote)>/gi, NL)
    .replace(/<[^>]*>/g, '')
    .replace(/&(#\d{1,6}|[a-z]{2,6});/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? m))
    .replace(/\n{3,}/g, NL + NL)
    .trim()
}

/** Texto sem as marcas (pra busca e pra prévia). */
export function plainText(body: string): string {
  if (isWikiHtml(body)) return htmlToText(body)
  return body
    .replace(/@\[([^\]\n]+)\]/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/^#{1,2}\s+/gm, '')
    .replace(/^[-*•]\s+/gm, '')
    .replace(/^\d+[.)]\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .trim()
}

/** Nomes citados com @[…] no texto (sem repetir, em ordem). */
export function mentionNames(body: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const m of body.matchAll(/@\[([^\]\n]{1,120})\]/g)) {
    const name = m[1].trim()
    const key = normalize(name)
    if (!seen.has(key)) { seen.add(key); out.push(name) }
  }
  return out
}

/** Minúsculas e sem acento: "Ânia" e "ania" são a mesma coisa na busca e nas menções. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

/** Acha a entrada citada por um nome (ignora acento e maiúscula). */
export function resolveMention(name: string, entries: WikiEntry[]): WikiEntry | undefined {
  const key = normalize(name)
  return entries.find((e) => normalize(e.title) === key)
}

/** IDs das entradas citadas no texto (menção do editor visual, ou @[Nome] do texto antigo). */
export function bodyMentionIds(body: string, entries: WikiEntry[]): Set<string> {
  const ids = new Set<string>()
  if (isWikiHtml(body)) {
    for (const m of body.matchAll(/data-ref="([0-9a-f-]{36})"/gi)) ids.add(m[1].toLowerCase())
    return ids
  }
  for (const name of mentionNames(body)) {
    const hit = resolveMention(name, entries)
    if (hit) ids.add(hit.id.toLowerCase())
  }
  return ids
}

/** Entradas que citam `entry` no texto. */
export function backlinks(entry: WikiEntry, entries: WikiEntry[]): WikiEntry[] {
  const id = entry.id.toLowerCase()
  return entries.filter((e) => e.id !== entry.id && bodyMentionIds(e.body, entries).has(id))
}

// ── Busca, filtro e ordem ───────────────────────────────

export type WikiSort = 'recent' | 'az' | 'kind'

export const WIKI_SORT_LABEL: Record<WikiSort, string> = {
  recent: 'Mais recentes', az: 'A → Z', kind: 'Por tipo',
}

export interface WikiFilter {
  kind: WikiKind | 'todos'
  query: string
  tag: string | null
  sort: WikiSort
}

export function filterEntries(entries: WikiEntry[], f: WikiFilter): WikiEntry[] {
  const q = normalize(f.query)
  const list = entries.filter((e) => {
    if (f.kind !== 'todos' && e.kind !== f.kind) return false
    if (f.tag && !e.tags.some((t) => normalize(t) === normalize(f.tag!))) return false
    if (!q) return true
    const hay = normalize([e.title, e.summary, e.tags.join(' '), plainText(e.body), e.facts.map((x) => `${x.label} ${x.value}`).join(' ')].join(' '))
    return q.split(/\s+/).every((word) => hay.includes(word))
  })
  const byTitle = (a: WikiEntry, b: WikiEntry) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base', numeric: true })
  if (f.sort === 'az') list.sort(byTitle)
  else if (f.sort === 'kind') {
    const order = new Map(WIKI_KINDS.map((k, i) => [k.id, i]))
    list.sort((a, b) => (order.get(a.kind)! - order.get(b.kind)!) || byTitle(a, b))
  } else list.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
  return list
}

/** Quantas entradas há de cada tipo. */
export function countByKind(entries: WikiEntry[]): Record<WikiKind, number> {
  const out = Object.fromEntries(WIKI_KINDS.map((k) => [k.id, 0])) as Record<WikiKind, number>
  for (const e of entries) out[e.kind] = (out[e.kind] ?? 0) + 1
  return out
}

/** Todas as tags usadas, da mais usada pra menos usada. */
export function tagCloud(entries: WikiEntry[]): { tag: string; count: number }[] {
  const map = new Map<string, { tag: string; count: number }>()
  for (const e of entries) for (const t of e.tags) {
    const k = normalize(t)
    const cur = map.get(k)
    if (cur) cur.count++
    else map.set(k, { tag: t, count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'pt-BR'))
}

/** Tag limpa: sem # na frente, sem espaços sobrando, no máximo 30 letras. */
export function cleanTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, 30)
}

/** Fatos sem linha vazia, com os textos aparados. */
export function cleanFacts(facts: WikiFact[]): WikiFact[] {
  return facts
    .map((f) => ({ label: f.label.trim().slice(0, 40), value: f.value.trim().slice(0, 200) }))
    .filter((f) => f.label || f.value)
    .slice(0, WIKI_FACTS_MAX)
}

/** Resumo automático (o começo do texto) pra quando o mestre não escreveu um. */
export function autoSummary(body: string, max = 140): string {
  const text = plainText(body).replace(/\s+/g, ' ')
  if (text.length <= max) return text
  return text.slice(0, max).replace(/\s+\S*$/, '') + '…'
}

/** Há quanto tempo, em português simples. */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000)
  if (s < 60) return 'agora há pouco'
  const m = Math.floor(s / 60)
  if (m < 60) return `há ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.floor(h / 24)
  if (d < 30) return d === 1 ? 'ontem' : `há ${d} dias`
  const mo = Math.floor(d / 30)
  return mo < 12 ? (mo === 1 ? 'há 1 mês' : `há ${mo} meses`) : `há ${Math.floor(mo / 12)} ano(s)`
}
