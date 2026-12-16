// Medição da "rajada de dados" (só no `npm run dev`): /testes/rajada-dados.html.
// Compara, no seu aparelho, o que o site faz hoje quando vários jogadores rolam ao mesmo tempo (um palco 3D novo para cada rolagem
// vista) com reaproveitar um palco só. Os números saem em window.__rajada e na tela.
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens

const N = 5
const out: string[] = []
const log = (s: string) => { out.push(s); render() }
function render() { const el = document.getElementById('root'); if (el) el.innerHTML = `<pre style="padding:16px;white-space:pre-wrap">${out.join('\n')}</pre><button id="go" style="margin:16px;padding:8px 16px">Rodar a medição</button>`; document.getElementById('go')?.addEventListener('click', () => void run()) }
render()

async function longTasks<T>(fn: () => Promise<T>): Promise<{ r: T; tasks: number[]; total: number }> {
  const tasks: number[] = []
  const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) tasks.push(Math.round(e.duration)) })
  try { po.observe({ entryTypes: ['longtask'] }) } catch { /* sem suporte */ }
  const t0 = performance.now()
  const r = await fn()
  const total = Math.round(performance.now() - t0)
  await new Promise((res) => setTimeout(res, 50))
  po.disconnect()
  return { r, tasks, total }
}

async function run() {
  out.length = 0
  const { DiceStage } = await import('../src/features/dice3d/DiceStage')
  const { simulateThrow } = await import('../src/features/dice3d/simulate')
  const { DEFAULT_SKIN } = await import('../src/features/dice3d/skins')
  const mkHost = () => { const h = document.createElement('div'); h.style.cssText = 'position:relative;width:480px;height:320px;margin:8px'; document.body.appendChild(h); return h }

  const sim = performance.now()
  for (let i = 0; i < 10; i++) simulateThrow(['d20'], { arena: { halfW: 4, halfD: 3 }, style: 'stage', seed: i + 1 })
  log(`simulateThrow (física, 1 d20): ${Math.round((performance.now() - sim) / 10)} ms cada`)

  // 1) como é hoje: um palco novo para cada rolagem vista
  const a = await longTasks(async () => {
    const per: number[] = []
    for (let i = 0; i < N; i++) {
      const t = performance.now()
      const host = mkHost()
      const stage = new DiceStage(host, 'stage')
      const created = Math.round(performance.now() - t)
      await stage.roll([{ kind: 'd20', value: 1 + ((i * 7) % 20), skin: DEFAULT_SKIN }], { skin: DEFAULT_SKIN, sound: false, speed: 8 })
      stage.dispose(); host.remove()
      per.push(created)
    }
    return per
  })
  log(`HOJE (${N} palcos, um por rolagem): ${a.total} ms no total; criar o palco: ${a.r.join(', ')} ms; tarefas longas (>50ms): ${a.tasks.length} → ${a.tasks.join(', ')}`)

  // 2) um palco só, reaproveitado
  const b = await longTasks(async () => {
    const host = mkHost()
    const t = performance.now()
    const stage = new DiceStage(host, 'stage')
    const created = Math.round(performance.now() - t)
    for (let i = 0; i < N; i++) await stage.roll([{ kind: 'd20', value: 1 + ((i * 7) % 20), skin: DEFAULT_SKIN }], { skin: DEFAULT_SKIN, sound: false, speed: 8 })
    stage.dispose(); host.remove()
    return created
  })
  log(`UM PALCO REAPROVEITADO (${N} rolagens): ${b.total} ms no total; criar o palco: ${b.r} ms; tarefas longas: ${b.tasks.length} → ${b.tasks.join(', ')}`)

  // 2b) como o site faz agora: cada painel pega o palco do reaproveitamento (stagePool) e o devolve ao fechar
  const { leaseStage, disposeParkedStages } = await import('../src/features/dice3d/stagePool')
  const b2 = await longTasks(async () => {
    const created: number[] = []
    for (let i = 0; i < N; i++) {
      const t = performance.now()
      const host = mkHost()
      const lease = leaseStage(host, 'stage')
      created.push(Math.round(performance.now() - t))
      await lease.stage.roll([{ kind: 'd20', value: 1 + ((i * 7) % 20), skin: DEFAULT_SKIN }], { skin: DEFAULT_SKIN, sound: false, speed: 8 })
      lease.release(); host.remove()
    }
    return created
  })
  disposeParkedStages()
  log(`COMO O SITE FAZ AGORA (${N} painéis pegando o palco do reaproveitamento): ${b2.total} ms no total; pegar o palco: ${b2.r.join(', ')} ms; tarefas longas: ${b2.tasks.length} → ${b2.tasks.join(', ')}`)

  // 3) todos juntos no mesmo palco, cada um na sua faixa
  const c = await longTasks(async () => {
    const host = mkHost()
    const stage = new DiceStage(host, 'wide')
    const hs = await Promise.all(Array.from({ length: N }, (_, i) => stage.addThrow([{ kind: 'd20', value: 1 + ((i * 7) % 20), skin: DEFAULT_SKIN }], { skin: DEFAULT_SKIN, sound: false, speed: 3, lane: { index: i, count: N } })))
    await Promise.all(hs.map((h) => h.done))
    stage.dispose(); host.remove()
    return N
  })
  log(`TODOS JUNTOS NO MESMO PALCO (${N} d20 de uma vez): ${c.total} ms no total; tarefas longas: ${c.tasks.length} → ${c.tasks.join(', ')}`)
  ;(window as unknown as { __rajada: string[] }).__rajada = [...out]
}
