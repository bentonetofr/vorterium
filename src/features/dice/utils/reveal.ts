import { REVEAL_DELAY_MS } from '../../dice3d/timing'

// ────────────────────────────────────────────────────────
// Adia o que os OUTROS jogadores veem de uma rolagem (aviso no sino, painel de quem rolou, lista do mestre, atividade) até o dado de
// quem rolou parar (ver dice3d/timing.ts). `later` agenda; `cancelAll` desliga tudo o que ainda não saiu (ao sair da tela).
// ────────────────────────────────────────────────────────

export interface RevealScope {
  later: (fn: () => void) => void
  cancelAll: () => void
}

export function createRevealScope(delayMs: number = REVEAL_DELAY_MS): RevealScope {
  const timers = new Set<ReturnType<typeof setTimeout>>()
  return {
    later: (fn) => {
      const t = setTimeout(() => { timers.delete(t); fn() }, delayMs)
      timers.add(t)
    },
    cancelAll: () => { for (const t of timers) clearTimeout(t); timers.clear() },
  }
}
