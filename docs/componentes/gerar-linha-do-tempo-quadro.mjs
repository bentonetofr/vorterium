// Gera a linha do tempo do Altherium como itens NATIVOS do Quadro (post-its, molduras, textos, setas e a
// Linha do tempo), para soltar no quadro e mexer com as ferramentas de lá.
//
// Os dados vêm do HTML ao lado (altherium-linha-do-tempo.html): LANES, ARCS, EPS e NOTES.
//   node docs/componentes/gerar-linha-do-tempo-quadro.mjs
// Saída: docs/componentes/altherium-linha-do-tempo.quadro.json (o quadro aceita o arquivo solto em cima dele).
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import vm from 'node:vm'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = dirname(fileURLToPath(import.meta.url))
const html = readFileSync(join(dir, 'altherium-linha-do-tempo.html'), 'utf8')
const script = html.slice(html.indexOf('<script>') + 8, html.indexOf("var $ = function"))
const ctx = {}
vm.createContext(ctx)
vm.runInContext(script + '\nthis.D = { LANES, ARCS, EPS, NOTES }', ctx)
const { LANES, ARCS, EPS, NOTES } = ctx.D

const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')

// ── Medidas ─────────────────────────────────────────────
const X0 = 360          // onde começa a coluna do ep. 1
const COLW = 420        // largura de uma coluna (cartão + vão)
const CARD_W = 340
const CARD_H = 200
const NOTE_COLOR = { g: '#c3a6f0', j: '#9bd8a4', t: '#f5a962' }
const LANE_ORDER = ['g', 'j', 't']
const MUTED = '#94a3b8'
const WARN = '#ffc174'

/** Altura aproximada de um texto solto (o quadro mede de verdade e corrige ao abrir). */
function textH(text, size, w) {
  const perLine = Math.max(8, Math.floor(w / (size * 0.49)))
  const lines = text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine)), 0)
  return Math.ceil(lines * size * 1.32) + 4
}

let z = 1
const items = []
function add(kind, x, y, w, h, data, extra = {}) {
  const it = {
    id: randomUUID(), campaign_id: '', board: 'geral', kind,
    x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), z: kind === 'frame' ? 0 : z++,
    data, locked: false, created_by: null, updated_by: null, updated_at: new Date().toISOString(), ...extra,
  }
  items.push(it)
  return it
}
const text = (x, y, w, t, size = 18, color = 'ink', extra = {}) =>
  add('text', x, y, w, textH(t, size, w), { text: t, color, size, ...extra })

const colX = (n) => X0 + (n - 1) * COLW
const laneOf = (ep) => (ep.lanes.length > 1 ? 'j' : ep.lanes[0])
const arcOf = (n) => ARCS.find((a) => n >= a.from && n <= a.to)

// ── Alturas das faixas (a maior coluna de cada uma) ─────
function detail(ep) {
  const events = '• ' + ep.ev.join('\n• ')
  const where = ep.places.length ? 'Locais: ' + ep.places.join(' · ') : ''
  const who = ep.who.length ? 'Quem: ' + ep.who.join(', ') : ''
  const flags = (ep.notes ?? []).map((n) => plain(n[1])).join('\n')
  return { events: ep.ev.length ? events : '', where, who, flags }
}
function detailH(ep) {
  const d = detail(ep)
  let h = CARD_H + 16
  if (d.events) h += textH(d.events, 15, CARD_W) + 12
  if (d.where) h += textH(d.where, 13, CARD_W) + 6
  if (d.who) h += textH(d.who, 13, CARD_W) + 6
  if (d.flags) h += textH(d.flags, 13, CARD_W) + 6
  return h
}
const LANE_STEP = 130   // degrau de cada faixa: o cartão desce um pouco conforme quem o viveu
const laneIdx = (ep) => LANE_ORDER.indexOf(laneOf(ep))
const lastCol = colX(EPS.length) + CARD_W
const FRAME_TOP = 720
const CARDS_TOP = FRAME_TOP + 210
const FRAME_BOTTOM = CARDS_TOP + Math.max(...EPS.map((e) => laneIdx(e) * LANE_STEP + detailH(e))) + 60

// ── Cabeçalho ───────────────────────────────────────────
text(X0, 0, 1800, 'ALTHERIUM', 96, '#ffc174', { bold: true })
text(X0, 118, 2600, 'Linha do tempo da campanha · episódios 1 a 22 · notas da Bruna', 28, MUTED)
text(X0, 170, 2600, 'Cada post-it é um episódio, um pouco mais abaixo conforme a faixa de quem o viveu (Garotas, Juntos, Tropa). Os textos embaixo contam o que aconteceu. As setas seguem a ordem da história. Tudo aqui se mexe, edita e apaga como qualquer coisa do quadro.', 18, MUTED)

// Faixa de visão geral: a ferramenta Linha do tempo do próprio quadro, um ponto por arco.
add('timeline', X0, 270, 3600, 260, {
  color: '#ffc174',
  events: ARCS.map((a) => ({ id: randomUUID(), when: `eps. ${a.from}–${a.to}`, title: a.name })),
})

// ── Molduras dos arcos e legenda das faixas ─────────────
for (const arc of ARCS) {
  const w = colX(arc.to) + CARD_W - colX(arc.from) + 60
  const x = colX(arc.from) - 30
  add('frame', x, FRAME_TOP, w, FRAME_BOTTOM - FRAME_TOP, { title: `${arc.name} · ${arc.from}–${arc.to}`, color: arc.color })
  text(x + 30, FRAME_TOP + 26, Math.min(w - 60, 1300), arc.text, 20, 'ink')
}
LANE_ORDER.forEach((l, i) => {
  const y = CARDS_TOP + i * LANE_STEP
  text(30, y + 20, 290, LANES[l].name, 40, LANES[l].color, { bold: true })
  text(30, y + 72, 290, LANES[l].sub, 17, MUTED)
})

// ── Episódios ───────────────────────────────────────────
const card = {}
for (const ep of EPS) {
  const l = laneOf(ep)
  const x = colX(ep.n), y = CARDS_TOP + laneIdx(ep) * LANE_STEP
  const head = `EP. ${ep.n}\n${ep.t}` + (ep.date ? `\n${ep.date}` : '')
  card[ep.n] = add('note', x, y, CARD_W, CARD_H, { text: head, color: NOTE_COLOR[l], bold: true })
  let cy = y + CARD_H + 16
  const d = detail(ep)
  if (d.events) { const t = text(x, cy, CARD_W, d.events, 15); cy += t.h + 12 }
  if (d.where) { const t = text(x, cy, CARD_W, d.where, 13, MUTED); cy += t.h + 6 }
  if (d.who) { const t = text(x, cy, CARD_W, d.who, 13, MUTED); cy += t.h + 6 }
  if (d.flags) text(x, cy, CARD_W, d.flags, 13, WARN)
}

// ── Setas na ordem da história ──────────────────────────
for (let n = 1; n < EPS.length; n++) {
  const a = EPS[n - 1], b = EPS[n]
  const changed = laneOf(a) !== laneOf(b)
  add('connector', 0, 0, 0, 0, {
    from: { id: card[a.n].id }, to: { id: card[b.n].id },
    arrow: 'end', elbow: true, color: NOTE_COLOR[laneOf(b)], dashed: changed,
  })
}

// ── Notas e dúvidas ─────────────────────────────────────
const NOTES_TOP = FRAME_BOTTOM + 170
const blocks = [
  ['Achados', NOTES.achados.map((s) => '• ' + plain(s)).join('\n\n')],
  ['Contradições', NOTES.contradicoes.map((s) => '• ' + plain(s)).join('\n\n')],
  ['Lacunas', NOTES.lacunas.map((s) => '• ' + plain(s)).join('\n\n')],
  ['Suposições', NOTES.suposicoes.map((s) => '• ' + plain(s)).join('\n\n')],
  ['Nomes que variam', NOTES.nomes.map((s) => '• ' + s).join('\n')],
]
const BW = 1000
let tallest = 0
blocks.forEach(([title, body], i) => {
  const x = X0 + i * (BW + 60)
  text(x, NOTES_TOP + 30, BW, title, 36, '#ffc174', { bold: true })
  const t = text(x, NOTES_TOP + 90, BW, body, 18)
  tallest = Math.max(tallest, t.h)
})
add('frame', X0 - 30, NOTES_TOP, blocks.length * (BW + 60) + 0, tallest + 150, { title: 'Notas e dúvidas', color: '#ffc857' })

writeFileSync(join(dir, 'altherium-linha-do-tempo.quadro.json'), JSON.stringify({ vorterium: 'quadro', versao: 1, itens: items }))
console.log(`${items.length} itens · ${Math.round(lastCol)} de largura`)
