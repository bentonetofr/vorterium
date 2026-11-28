import { useSyncExternalStore } from 'react'

// ────────────────────────────────────────────────────────
// Modo fantasma do dono (aba Fantasma do botão de trapaças). Ligado, a conta do dono abre qualquer campanha de que NÃO é membro como
// observadora escondida: ninguém a vê (não está na lista de membros, não fica online, não manda nada), ela só lê, e a única coisa
// que pode mexer é o ajuste do próximo dado dos jogadores (rollNudge.ts). Isto aqui é só o interruptor guardado no aparelho;
// quem barra a escrita é shared/lib/observer.ts e quem libera a leitura é a migration 20240243 (só vale pra conta do dono).
// Campanhas de que o dono é membro continuam normais, como sempre.
// ────────────────────────────────────────────────────────

const KEY = 'owner-ghost'

function load(): boolean {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

let on = load()
const listeners = new Set<() => void>()

export const isGhostEnabled = (): boolean => on

export function setGhostEnabled(next: boolean): void {
  if (next === on) return
  on = next
  try { localStorage.setItem(KEY, next ? '1' : '0') } catch { /* guardar é extra */ }
  listeners.forEach((l) => l())
}

export function useGhostEnabled(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => on, () => false)
}

/** Só pros testes. */
export function resetGhost(): void {
  on = false
  listeners.forEach((l) => l())
}
