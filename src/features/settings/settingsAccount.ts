import { parseSettings, type Settings } from './settingsStore'

// ────────────────────────────────────────────────────────
// As configurações do site na conta (profiles.site_settings, migration 20240247). O navegador do celular apaga o localStorage com
// facilidade (navegador de dentro de outro app, aba privada, limpeza automática), então a cópia da conta é a que não se perde.
// Cada cópia leva a hora da última mudança (`at`): ao entrar, vale a mais nova. Sem React nem rede aqui: roda nos testes.
// ────────────────────────────────────────────────────────

/** O que fica guardado na conta. */
export interface RemoteSettings { v: 1; at: number; settings: Settings }

/** Lê o que veio da conta, aceitando qualquer lixo (null = nada utilizável). */
export function parseRemote(raw: unknown): RemoteSettings | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.v !== 1 || typeof o.at !== 'number' || !Number.isFinite(o.at) || o.at <= 0 || !o.settings || typeof o.settings !== 'object') return null
  return { v: 1, at: o.at, settings: parseSettings(JSON.stringify(o.settings)) }
}

export function toRemote(settings: Settings, at: number): RemoteSettings {
  return { v: 1, at, settings }
}

export type SyncAction = 'use-remote' | 'push-local' | 'none'

/**
 * O que fazer ao entrar na conta. `localAt` é a hora da última mudança feita neste aparelho (0 = nunca mudou aqui) e `hasLocal`, se
 * há configurações guardadas aqui. A cópia mais nova vence; sem cópia na conta, sobe a daqui (se houver).
 */
export function decideSync(local: { at: number; hasLocal: boolean }, remote: RemoteSettings | null): SyncAction {
  if (!remote) return local.hasLocal ? 'push-local' : 'none'
  if (remote.at > local.at) return 'use-remote'
  if (local.at > remote.at) return 'push-local'
  return 'none'
}
