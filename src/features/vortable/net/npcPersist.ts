import type { ZoneData } from '../../../vendor/vortable/vortable'
import type { NpcMoveMsg } from './VortableNet'
import { createWorldStorage } from '../services/vortableService'
import { vtError } from '../errors/vtErrors'
import { errText } from './protocol'

// ────────────────────────────────────────────────────────
// Grava na zona o ponto do animal que um jogador largou (ou que ficou sem cavaleiro). Quem escreve no banco é sempre o
// navegador do MESTRE (as regras do banco só deixam ele); antes isso só acontecia com a barra do controle ao vivo aberta.
// Funciona com a página do Vortable aberta (editor, controle ao vivo ou câmera): precisa de um mundo ativo. Sem ele (ou com o
// mestre fora da página) nada é gravado, e o `saved` não é marcado, então o motor do mestre ainda tenta gravar como antes.
// Não avisa "zona salva" (isso faria todo mundo recarregar a zona).
// ────────────────────────────────────────────────────────

export type NpcMoveInput = NpcMoveMsg

interface Options {
  campaignId: string
  /** O mundo aberto agora (null = não sabemos: não grava). */
  world: () => { id: string; name: string } | null
}

type NpcOf = NonNullable<ZoneData['npcs']>[number]

/** Juntar os movimentos de um mesmo animal (andar de cavalo manda vários) antes de gravar. */
const SETTLE_MS = 800

export function createNpcPersister(o: Options) {
  let queue: Promise<void> = Promise.resolve()
  const pending = new Map<string, { m: NpcMoveInput; timer: ReturnType<typeof setTimeout> }>()

  async function write(m: NpcMoveInput) {
    const w = o.world()
    if (!w) return
    const worlds = await createWorldStorage(o.campaignId, w.id, w.name)
    if (m.from && m.from !== m.zone) {
      // o animal saiu de uma zona e foi parar em outra (levado por uma saída): tira de lá e põe aqui
      const [a, b] = await Promise.all([worlds.load(m.from), worlds.load(m.zone)])
      const npc = a?.npcs?.find((n) => n.id === m.id)
      if (!a || !b || !npc) return
      a.npcs = (a.npcs ?? []).filter((n) => n.id !== m.id)
      if (!a.npcs.length) delete a.npcs
      b.npcs = [...(b.npcs ?? []).filter((n) => n.id !== m.id), { ...npc, x: m.x, y: m.y, dir: m.dir as NpcOf['dir'] }]
      await worlds.save(b)
      await worlds.save(a)
      return
    }
    const z = await worlds.load(m.zone)
    if (!z) return
    const n = (z.npcs ?? []).find((x) => x.id === m.id)
    if (!n) return
    n.x = m.x; n.y = m.y; n.dir = m.dir as NpcOf['dir']
    await worlds.save(z)
  }

  const enqueue = (m: NpcMoveInput) => {
    queue = queue.then(() => write(m)).catch((err) => { vtError('VT-BANCO-010', { detail: errText(err) }) })
  }

  return {
    /** Há mundo ativo: o mestre assume a gravação (o motor não precisa). */
    ready: () => o.world() !== null,
    persist(m: NpcMoveInput) {
      if (m.from && m.from !== m.zone) { enqueue(m); return } // troca de zona não espera
      const key = `${m.zone}|${m.id}`
      const old = pending.get(key)
      if (old) clearTimeout(old.timer)
      pending.set(key, { m, timer: setTimeout(() => { pending.delete(key); enqueue(m) }, SETTLE_MS) })
    },
    /** A página fechou: grava o que ainda estava esperando. */
    flush() {
      for (const [key, p] of pending) { clearTimeout(p.timer); pending.delete(key); enqueue(p.m) }
    },
  }
}
