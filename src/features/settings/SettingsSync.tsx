import { useEffect } from 'react'
import { supabase } from '../../shared/lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { decideSync, parseRemote, toRemote } from './settingsAccount'
import { adoptSettings, getSettings, getSettingsAt, hasStoredSettings, subscribeSettings } from './settingsStore'

// ────────────────────────────────────────────────────────
// Mantém as configurações do site também na conta (profiles.site_settings, migration 20240247). Ao entrar, vale a cópia mais nova
// (a daqui ou a da conta); depois, cada mudança sobe sozinha poucos instantes depois, e na hora se a pessoa sai da tela (no celular o
// navegador pode matar a página sem aviso). Sem a migration ou sem rede, nada muda: as configurações continuam valendo neste aparelho.
// Não renderiza nada.
// ────────────────────────────────────────────────────────

const PUSH_DELAY_MS = 800

export function SettingsSync() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let alive = true
    // a hora da última mudança que a conta já tem (o que não subir daqui para a conta é o que falta)
    let synced = 0
    let timer = 0
    // só sobe depois de saber o que a conta tem (senão uma mudança logo ao abrir a página poderia apagar uma cópia mais nova de lá)
    let ready = false

    const push = async () => {
      window.clearTimeout(timer)
      const at = getSettingsAt()
      if (!ready || at <= synced) return
      const { error } = await supabase.from('profiles').update({ site_settings: toRemote(getSettings(), at) }).eq('id', userId)
      if (!error && alive) synced = Math.max(synced, at)
    }

    void (async () => {
      const { data, error } = await supabase.from('profiles').select('site_settings').eq('id', userId).maybeSingle()
      if (!alive) return
      // sem a migration (ou sem rede) a leitura falha: não sobe nada às cegas
      if (error) return
      const remote = parseRemote((data as { site_settings?: unknown } | null)?.site_settings)
      const action = decideSync({ at: getSettingsAt(), hasLocal: hasStoredSettings() }, remote)
      if (action === 'use-remote' && remote) { adoptSettings(remote.settings, remote.at); synced = remote.at }
      else if (remote) synced = remote.at
      ready = true
      if (action === 'push-local') {
        // configurações guardadas aqui antes desta função existir (sem hora): sobem com a hora de agora
        if (getSettingsAt() === 0) adoptSettings(getSettings(), Date.now())
        void push()
      } else if (getSettingsAt() > synced) void push()   // mudou algo enquanto a conta era lida
    })().catch(() => {})

    const off = subscribeSettings(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { void push().catch(() => {}) }, PUSH_DELAY_MS)
    })
    const flush = () => { if (document.visibilityState === 'hidden') void push().catch(() => {}) }
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)

    return () => {
      alive = false
      off()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
    }
  }, [userId])

  return null
}
