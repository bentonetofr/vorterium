// Wiki do mundo com um banco de mentira na memória (só no `npm run dev`): /testes/wiki.html
//   ?calendario=1 / ?cronos=1 → abas Calendário e Cronos
//   ?grafo=1    → mostra a aba Grafo em vez da Wiki
//   ?genealogia=1 → aba Genealogia (com uma família de exemplo, datas no Cronos)
//   ?jogador=1  → vê como jogador (só o que está visível, sem segredos)   ?vazio=1 → mundo sem entradas
//   ?semlinhas=1 → Cronos sem nenhuma linha do tempo (eventos soltos do Calendário)
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import { supabase } from '../src/shared/lib/supabase'
import { WikiPanel } from '../src/features/wiki/components/WikiPanel'
import { GraphPanel } from '../src/features/wiki/components/GraphPanel'
import { CalendarPanel } from '../src/features/chronicle/components/CalendarPanel'
import { CronosPanel } from '../src/features/chronicle/components/CronosPanel'
import { GenealogyPanel } from '../src/features/genealogy/components/GenealogyPanel'
import { DialogHost } from '../src/shared/components/dialogs'
import type { CampaignWithRole } from '../src/shared/types'

const q = new URLSearchParams(location.search)
const player = q.get('jogador') === '1'
const CID = 'camp-1'
const now = Date.now()
const ago = (h: number) => new Date(now - h * 3600_000).toISOString()

type Row = Record<string, any>

// Retratos de exemplo (SVG simples, só pra ver o layout com imagem).
function art(h: number, kind: 'person' | 'place' = 'person'): string {
  const svg = kind === 'person'
    ? `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 500'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='hsl(${h},35%,38%)'/><stop offset='1' stop-color='hsl(${h},40%,14%)'/></linearGradient></defs><rect width='400' height='500' fill='url(#g)'/><circle cx='200' cy='190' r='78' fill='hsl(${h},25%,72%)'/><path d='M60 500c0-110 62-170 140-170s140 60 140 170z' fill='hsl(${h},30%,24%)'/><path d='M118 175c0-70 38-100 82-100s82 30 82 100c-20-40-50-55-82-55s-62 15-82 55z' fill='hsl(${h},20%,30%)'/></svg>`
    : `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 500'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='hsl(${h},45%,55%)'/><stop offset='0.6' stop-color='hsl(${h},40%,30%)'/><stop offset='1' stop-color='hsl(${h},45%,12%)'/></linearGradient></defs><rect width='400' height='500' fill='url(#g)'/><path d='M0 330l60-60 50 40 70-90 60 70 50-40 110 80v170H0z' fill='hsl(${h},30%,18%)'/><rect x='170' y='250' width='16' height='90' fill='hsl(${h},20%,70%)'/><path d='M150 250h56l-28-40z' fill='hsl(${h},60%,70%)'/></svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}
const covers: Record<string, string> = { a: art(205, 'place'), b: art(32), c: art(275), d: art(165), e: art(330), i: art(95, 'place') }
/** Ids de verdade (uuid), como no banco: o editor só aceita menções com id assim. */
const U = (c: string) => `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`
const e = (id: string, kind: string, title: string, summary: string, body: string, over: Row = {}): Row => ({
  id: U(id), campaign_id: CID, kind, title, summary, body, cover_url: null, tags: [], facts: [], published: true, created_at: ago(100), updated_at: ago(5), ...over,
})

const db: Record<string, Row[]> = {
  campaign_wiki_entries: q.get('vazio') ? [] : [
    e('a', 'local', 'Porto de Alvorada', 'A cidade-porto que nunca dorme.',
      '# História\n\nFundada pelos primeiros navegadores de @[Povo do Sal], Alvorada vive do comércio e do medo.\n\n## Quem manda\n\n- A **Guilda dos Corvos** controla as docas\n- @[Capitã Ysolde] guarda o farol\n\n> "Quem chega de dia, parte de noite."',
      { cover_url: covers.a, tags: ['Costa', 'Comércio'], facts: [{ label: 'Região', value: 'Costa Norte' }, { label: 'População', value: 'cerca de 12 mil' }, { label: 'Clima', value: 'Úmido e ventoso' }], updated_at: ago(1) }),
    e('b', 'personagem', 'Capitã Ysolde', 'Guardiã do farol e ex-pirata.', 'Ysolde **nunca** conta como perdeu o olho esquerdo. Responde só a @[Guilda dos Corvos] quando precisa.', { cover_url: covers.b, tags: ['Costa'], facts: [{ label: 'Idade', value: '47 anos' }, { label: 'Ocupação', value: 'Guardiã do farol' }], updated_at: ago(2) }),
    e('c', 'organizacao', 'Guilda dos Corvos', 'Contrabandistas com contratos legais.', 'Uma rede de mercadores que paga o conselho de Alvorada para fingir que não vê.', { cover_url: covers.c, tags: ['Comércio', 'Crime'], facts: [{ label: 'Líder', value: 'Mestre Tarn' }], updated_at: ago(8) }),
    e('d', 'povo', 'Povo do Sal', 'Navegadores de pele curtida e pouca paciência.', 'Vivem nas ilhas ao largo e descendem das primeiras frotas.', { cover_url: covers.d, tags: ['Costa'], updated_at: ago(30) }),
    e('e', 'divindade', 'Maren, Senhora das Marés', 'Deusa dos que partem.', 'Cultuada em todo o litoral. Seus templos ficam sempre abaixo da linha da maré alta.', { cover_url: covers.e, published: false, updated_at: ago(50) }),
    e('f', 'evento', 'A Noite dos Sinos', 'O ataque que ninguém admite ter visto.', 'Há vinte anos, todos os sinos tocaram ao mesmo tempo.', { tags: ['Segredo'], published: false, updated_at: ago(70) }),
    e('g', 'item', 'Lanterna de Ysolde', '', 'Uma lanterna que nunca apaga. Foi de @[Capitã Ysolde] e agora está com @[Sumido].', { updated_at: ago(90) }),
    e('h', 'criatura', 'Leviatã de Brumas', 'Dorme sob o recife.', 'Visto apenas por quem já estava perdido.', { published: false, tags: ['Segredo'], updated_at: ago(95) }),
    e('j', 'local', 'Torre dos Ventos', 'Observatório no alto das falésias.', 'Onde Orlan estuda o clima.', { cover_url: null, updated_at: ago(130) }),
    e('k', 'personagem', 'Mago Orlan', 'Cartógrafo de tempestades.', 'Vive sozinho na torre.', { updated_at: ago(131) }),
    e('l', 'conceito', 'Magia de sal', '', '', { updated_at: ago(140) }),
    e('i', 'sessao', 'Sessão 1: a chegada', 'O grupo chega a Alvorada.', 'Os personagens desembarcam em @[Porto de Alvorada] e **ouvem os sinos**. Algo se mexe: @[Leviatã de Brumas].', { updated_at: ago(120) }),
  ],
  campaign_wiki_secrets: [
    { entry_id: U('b'), campaign_id: CID, body: 'Ysolde na verdade **vendeu** o grupo anterior à @[Guilda dos Corvos].\n\nSe pressionada, foge de barco.', updated_at: ago(2) },
    { entry_id: U('f'), campaign_id: CID, body: 'Foi o Leviatã.', updated_at: ago(70) },
  ],
  campaign_wiki_links: [
    { id: 'l6', campaign_id: CID, from_id: U('k'), to_id: U('j'), relation: 'localizado', created_at: ago(3) },
    { id: 'l1', campaign_id: CID, from_id: U('b'), to_id: U('a'), relation: 'localizado', created_at: ago(3) },
    { id: 'l2', campaign_id: CID, from_id: U('c'), to_id: U('a'), relation: 'localizado', created_at: ago(3) },
    { id: 'l3', campaign_id: CID, from_id: U('b'), to_id: U('c'), relation: 'serve', created_at: ago(3) },
    { id: 'l4', campaign_id: CID, from_id: U('b'), to_id: U('d'), relation: 'membro', created_at: ago(3) },
    { id: 'l5', campaign_id: CID, from_id: U('e'), to_id: U('d'), relation: 'cultua', created_at: ago(3) },
  ],
}

// ── banco de mentira ──
function builder(table: string) {
  const rows = db[table] ?? (db[table] = [])
  let op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  let payload: any
  const filters: ((r: Row) => boolean)[] = []
  let single = false
  const pub = (id: string) => db.campaign_wiki_entries.find((x) => x.id === id)?.published === true
  const visible = (r: Row) => !player || (table === 'campaign_calendars' ? true : table === 'campaign_timeline_events' ? r.published && (!r.timeline_id || db.campaign_timelines.find((t) => t.id === r.timeline_id)?.published !== false) : table === 'campaign_timelines' ? r.published : table === 'campaign_wiki_entries' ? r.published : table === 'campaign_wiki_links' ? pub(r.from_id) && pub(r.to_id) : false)
  const run = () => {
    if (op === 'insert') {
      const row = { id: crypto.randomUUID(), kind: 'personagem', summary: '', body: '', tags: [], facts: [], published: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...payload }
      rows.unshift(row)
      return { data: row, error: null }
    }
    if (op === 'upsert') {
      const i = rows.findIndex((r) => (payload.entry_id ? r.entry_id === payload.entry_id : r.campaign_id === payload.campaign_id))
      if (i >= 0) rows[i] = { ...rows[i], ...payload }; else rows.push(payload)
      return { data: payload, error: null }
    }
    const hit = rows.filter((r) => visible(r) && filters.every((f) => f(r)))
    if (op === 'update') {
      if (typeof payload.cover_url === 'string' && payload.cover_url.startsWith('fakecover://')) payload = { ...payload, cover_url: stored[payload.cover_url.slice(12).split('?')[0]] }
      hit.forEach((r) => Object.assign(r, payload, { updated_at: new Date().toISOString() }))
      return { data: single ? hit[0] ?? null : hit, error: null }
    }
    if (op === 'delete') {
      hit.forEach((r) => rows.splice(rows.indexOf(r), 1))
      if (table === 'campaign_wiki_entries') db.campaign_wiki_links = db.campaign_wiki_links.filter((l) => hit.every((h) => h.id !== l.from_id && h.id !== l.to_id))
      return { data: null, error: null }
    }
    return { data: single ? hit[0] ?? null : hit, error: null }
  }
  const b: any = {
    select: () => b,
    insert: (p: Row) => { op = 'insert'; payload = p; return b },
    update: (p: Row) => { op = 'update'; payload = p; return b },
    upsert: (p: Row) => { op = 'upsert'; payload = p; return b },
    delete: () => { op = 'delete'; return b },
    eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return b },
    is: (c: string, v: unknown) => { filters.push((r) => (r[c] ?? null) === v); return b },
    in: (c: string, v: unknown[]) => { filters.push((r) => v.includes(r[c])); return b },
    order: () => b, limit: () => b,
    single: () => { single = true; return b },
    maybeSingle: () => { single = true; return b },
    then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => new Promise((ok) => setTimeout(() => ok(run()), 120)).then(res, rej),
  }
  return b
}
const stored: Record<string, string> = {}
;(supabase as any).from = builder
;(supabase as any).storage = {
  from: () => ({
    upload: async (path: string, blob: Blob) => { stored[path] = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(blob) }); return { error: null } },
    getPublicUrl: (path: string) => ({ data: { publicUrl: `fakecover://${path}` } }),
    remove: async () => ({ error: null }),
  }),
}

const ev = (id: string, title: string, year: number, month: number | null, day: number | null, over: Row = {}): Row => ({
  id: `ev-${id}`, campaign_id: CID, title, summary: '', body: '', category: 'historia', year, month, day, end_year: null, end_month: null, end_day: null,
  wiki_entry_id: null, published: true, timeline_id: q.get('semlinhas') ? null : 'tl-1', created_at: ago(50), updated_at: ago(50), ...over,
})
db.campaign_timelines = q.get('semlinhas') ? [] : [
  { id: 'tl-1', campaign_id: CID, name: 'História do mundo', published: true, position: 0 },
  { id: 'tl-2', campaign_id: CID, name: 'Os vilões', published: false, position: 1 },
]
db.campaign_calendars = [{ campaign_id: CID, config: {
  name: 'Calendário de Alvorada', yearSuffix: 'd.A.', startWeekday: 2, today: { year: 1042, month: 5, day: 12 },
  weekdays: ['Solis', 'Lunis', 'Martis', 'Mercis', 'Jovis', 'Venis', 'Saturnis'],
  months: ['Primeira Lua', 'Geada', 'Degelo', 'Semeadura', 'Florada', 'Sol Alto', 'Ceifa', 'Colheita', 'Névoa', 'Queda', 'Sombra', 'Solstício'].map((name) => ({ name, days: 30 })),
} }]
db.campaign_timeline_events = [
  ev('1', 'A Queda do Rei', 1000, 3, 14, { category: 'politica', summary: 'O último rei de Alvorada morre sem herdeiros.', wiki_entry_id: U('a'), body: '<p>O conselho assumiu o poder e <span data-ref="' + U('c') + '">Guilda dos Corvos</span> pagou por isso.</p>' }),
  ev('2', 'A Grande Guerra das Marés', 1021, 2, null, { category: 'guerra', end_year: 1025, end_month: 9, end_day: 3, summary: 'Quatro anos de frota contra frota.' }),
  ev('3', 'Noite dos Sinos', 1022, null, null, { category: 'magia', published: false, summary: 'Todos os sinos tocaram ao mesmo tempo.' }),
  ev('4', 'Nascimento de Ysolde', 995, 8, 2, { category: 'nascimento' }),
  ev('5', 'Os personagens desembarcam', 1042, 5, 3, { category: 'sessao', summary: 'Sessão 1.' }),
  ev('6', 'Festival das Marés', 1042, 5, 12, { category: 'festival', summary: 'Hoje, no porto.' }),
  ev('7', 'Eclipse esperado', 1042, 5, 12, { category: 'natureza', published: false }),
  ev('8', 'Coroação do novo regente', 1042, 9, 1, { category: 'politica', summary: 'Ainda por vir.' }),
  ev('9', 'Colheita das Neblinas', 1043, null, null, { category: 'natureza' }),
  ev('10', 'O Corvo Mestre assume a Guilda', 1030, 4, 1, { category: 'politica', timeline_id: q.get('semlinhas') ? null : 'tl-2' }),
  ev('11', 'Primeiro assalto às docas', 1038, 6, 10, { category: 'guerra', timeline_id: q.get('semlinhas') ? null : 'tl-2' }),
]
if (q.get('genealogia')) {
  const people: [string, string, number | null][] = [
    ['1', 'Aldric Kaldren', 20], ['2', 'Seraphine Voss', 330], ['3', 'Thalya I Kaldren', 40], ['4', 'Zalvros III Kaldren', 205],
    ['5', 'Rhavor Tharion', 95], ['6', 'Mira Crownswell', 300], ['7', 'Alistar Crownswell', 165], ['8', 'Godric Tharion', 32],
    ['9', 'Asmund Tharion', null], ['0', 'Phenelope Eldryn', 275],
  ]
  db.campaign_wiki_entries.push(...people.map(([id, title, hue]) => e(id, 'personagem', title, `Da casa ${title.split(' ').pop()}.`, '', { cover_url: hue === null ? null : art(hue) })))
  const L = (n: number, a: string, b: string, relation: string) => ({ id: `gl${n}`, campaign_id: CID, from_id: U(a), to_id: U(b), relation, created_at: ago(2) })
  db.campaign_wiki_links.push(
    L(1, '1', '2', 'conjuge'), L(2, '1', '3', 'pai-mae'), L(3, '2', '3', 'pai-mae'), L(4, '1', '4', 'pai-mae'), L(5, '2', '4', 'pai-mae'),
    L(6, '3', '5', 'conjuge'), L(7, '3', '8', 'pai-mae'), L(8, '5', '8', 'pai-mae'), L(9, '3', '9', 'pai-mae'), L(10, '5', '9', 'pai-mae'),
    L(11, '4', '6', 'conjuge'), L(12, '4', '7', 'pai-mae'), L(13, '6', '7', 'pai-mae'), L(14, 'b', '8', 'padrinho'), L(15, '3', '4', 'irmao'),
    L(16, 'e', 'k', 'pai-mae'), L(17, '0', '9', 'avo'),
  )
  const life = (id: string, born: number, died?: number) => {
    db.campaign_timeline_events.push(ev(`n${id}`, 'Nascimento', born, 3, 1, { category: 'nascimento', wiki_entry_id: U(id) }))
    if (died) db.campaign_timeline_events.push(ev(`m${id}`, 'Morte', died, 6, 9, { category: 'morte', wiki_entry_id: U(id) }))
  }
  life('1', 940, 1012); life('2', 945, 1030); life('3', 968); life('4', 971, 1040); life('5', 965, 1020); life('6', 975)
  life('7', 998); life('8', 995); life('9', 1001)
}
const campaign = { id: CID, name: 'Teste', role: player ? 'player' : 'master', system: 'altherium' } as unknown as CampaignWithRole
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <div style={{ width: '100%', maxWidth: 1180, margin: '0 auto', padding: 24 }}>
      <DialogHost />
      {q.get('cronos') === '1' ? <CronosPanel campaign={campaign} /> : q.get('calendario') === '1' ? <CalendarPanel campaign={campaign} /> : q.get('grafo') === '1' ? <GraphPanel campaign={campaign} /> : q.get('genealogia') === '1' ? <GenealogyPanel campaign={campaign} /> : <WikiPanel campaign={campaign} />}
    </div>
  </BrowserRouter>,
)
