import { FormEvent, useState } from 'react'
import { supabase } from '../../shared/lib/supabase'
import { deleteMyAccount, getAccountImpact, removeMyFiles, type AccountImpact, type DeleteMode } from './accountService'

const PHRASE = 'EXCLUIR'

/** Excluir a conta: apagar tudo, ou anonimizar (mantém campanhas e fichas, mas sem nome, e-mail, foto nem login). */
export function DeleteAccountSection() {
  const [open, setOpen] = useState(false)
  const [impact, setImpact] = useState<AccountImpact | null>(null)
  const [mode, setMode] = useState<DeleteMode>('anonimizar')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function show() {
    setOpen(true); setError(null)
    try { setImpact(await getAccountImpact()) }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível ver o que a exclusão afeta.') }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (typed.trim() !== PHRASE || busy) return
    setBusy(true); setError(null)
    try {
      await removeMyFiles(mode)
      await deleteMyAccount(mode)
      await supabase.auth.signOut().catch(() => undefined)
      window.location.assign('/login')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir a conta.')
      setBusy(false)
    }
  }

  const mastered = impact?.campaigns_mastered ?? 0
  const withPlayers = impact?.campaigns_with_players ?? 0
  const players = impact?.players_affected ?? 0

  if (!open) {
    return (
      <div className="del-account">
        <h3 className="profile-card__title">Excluir conta</h3>
        <p className="profile-settings-hint">Você pode apagar tudo ou só anonimizar a conta. Antes de decidir, veja o que cada opção faz.</p>
        <button type="button" className="btn btn-ghost" onClick={() => void show()}>Excluir minha conta…</button>
      </div>
    )
  }

  return (
    <form className="del-account" onSubmit={submit} noValidate>
      <h3 className="profile-card__title">Excluir conta</h3>

      <label className={`del-account__opt${mode === 'anonimizar' ? ' is-on' : ''}`}>
        <input type="radio" name="del-mode" checked={mode === 'anonimizar'} onChange={() => setMode('anonimizar')} disabled={busy} />
        <span>
          <b>Anonimizar</b>
          <small>Suas campanhas, fichas e mensagens continuam para quem joga com você, mas o seu nome vira “Usuário removido”. Seu e-mail, sua foto e o seu login somem, e a conta não entra mais.{mastered > 0 ? ' Se você é mestre, a campanha fica sem mestre: passe a mesa a outra pessoa antes, se puder.' : ''}</small>
        </span>
      </label>

      <label className={`del-account__opt${mode === 'apagar' ? ' is-on' : ''}`}>
        <input type="radio" name="del-mode" checked={mode === 'apagar'} onChange={() => setMode('apagar')} disabled={busy} />
        <span>
          <b>Apagar tudo</b>
          <small>Apaga a conta e tudo o que você criou: fichas, rolagens, mensagens e as imagens que enviou. Não tem volta.</small>
        </span>
      </label>

      {mode === 'apagar' && mastered > 0 && (
        <p className="profile-msg profile-msg--error" role="alert">
          Você é mestre de {mastered} {mastered === 1 ? 'campanha' : 'campanhas'}. Ao apagar tudo, {mastered === 1 ? 'ela é apagada' : 'elas são apagadas'} para todo mundo
          {withPlayers > 0 ? `, e ${players} ${players === 1 ? 'jogador perde' : 'jogadores perdem'} o acesso (${withPlayers} ${withPlayers === 1 ? 'mesa com gente dentro' : 'mesas com gente dentro'})` : ''}.
          Se quiser que a mesa continue, escolha anonimizar.
        </p>
      )}

      <div className="auth-field">
        <label className="label" htmlFor="del-phrase">Para confirmar, escreva {PHRASE}</label>
        <input id="del-phrase" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" disabled={busy} />
      </div>

      {error && <p className="profile-msg profile-msg--error" role="alert">{error}</p>}

      <div className="profile-form__actions">
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setTyped('') }} disabled={busy}>Cancelar</button>
        <button type="submit" className="btn btn-danger" disabled={busy || typed.trim() !== PHRASE || (impact === null && !error)}>
          {busy ? 'Excluindo…' : mode === 'apagar' ? 'Apagar tudo' : 'Anonimizar minha conta'}
        </button>
      </div>
    </form>
  )
}
