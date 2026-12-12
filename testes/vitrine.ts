// Medição da vitrine de Meus dados (só no `npm run dev`): /testes/vitrine.html. Abre a lista com todos os conjuntos e mede as
// tarefas longas (travadas de mais de 50 ms) e quanto tempo até cada dado aparecer.
import { ALL_SKINS } from '../src/features/dice3d/skins'

const out = document.getElementById('out')!
const grid = document.getElementById('grid')!
const host = document.getElementById('host')!
const log = (s: string) => { out.textContent += s + '\n' }
let release: (() => void) | null = null

function makeGrid() {
  grid.innerHTML = ''
  const items: { id: string; el: HTMLElement }[] = []
  for (const s of ALL_SKINS.filter((k) => !k.hidden)) {
    const li = document.createElement('li')
    const ped = document.createElement('span')
    ped.className = 'ped'
    ped.innerHTML = `<span class="sw" style="background:${s.body};border-color:${s.trim};color:${s.ink}">20</span>`
    li.appendChild(ped)
    li.appendChild(Object.assign(document.createElement('small'), { textContent: s.name }))
    grid.appendChild(li)
    items.push({ id: s.id, el: ped })
  }
  return items
}

async function open() {
  close()
  const items = makeGrid()
  const tasks: number[] = []
  const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) tasks.push(Math.round(e.duration)) })
  po.observe({ entryTypes: ['longtask'] })
  const t0 = performance.now()
  const [m, mesh] = await Promise.all([import('../src/features/dice3d/DiceShowcase'), import('../src/features/dice3d/dieMesh')])
  const lease = m.leaseShowcase(host, 'teste', { atlas: mesh.SHOWCASE_ATLAS })
  release = lease.release
  await lease.showcase.show(items)
  const first = Math.round(performance.now() - t0)
  // espera todos entrarem (data-die) ou 15 s
  let firstDie = 0
  while (performance.now() - t0 < 15000) {
    const n = items.filter((i) => 'die' in i.el.dataset).length
    if (n > 0 && !firstDie) firstDie = Math.round(performance.now() - t0)
    if (n === items.length) break
    await new Promise((r) => setTimeout(r, 30))
  }
  const all = Math.round(performance.now() - t0)
  await new Promise((r) => setTimeout(r, 200))
  po.disconnect()
  const r = { conjuntos: items.length, ateMostrar: first, primeiroDado: firstDie, todos: all, travadas: tasks, maiorTravada: Math.max(0, ...tasks), somaTravadas: tasks.reduce((a, b) => a + b, 0) }
  ;(window as unknown as { __vitrine: unknown }).__vitrine = r
  log(JSON.stringify(r))
}

function close() {
  release?.(); release = null
  grid.innerHTML = ''
}

document.getElementById('open')!.onclick = () => void open()
document.getElementById('warm')!.onclick = async () => {
  const [m, mesh] = await Promise.all([import('../src/features/dice3d/DiceShowcase'), import('../src/features/dice3d/dieMesh')])
  m.warmShowcase('teste', ALL_SKINS.filter((k) => !k.hidden).map((k) => k.id), { atlas: mesh.SHOWCASE_ATLAS })
  log('preparando...')
}
document.getElementById('close')!.onclick = close
