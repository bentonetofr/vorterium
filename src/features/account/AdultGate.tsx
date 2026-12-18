import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { AppLogo } from '../../shared/components/AppLogo'
import { Loader } from '../../shared/components/Loader'
import { birthProblem } from './age'
import { confirmAdult, getAdultStatus } from './accountService'
import '../auth/pages/AuthPages.css'

/**
 * Só maiores de 18 anos usam o Vorterium. Quem ainda não confirmou (conta do Google, ou conta de antes desta regra)
 * vê esta tela uma vez. Quem se cadastrou por e-mail já declarou no formulário: a confirmação é gravada sozinha.
 * Se não der pra saber (rede, banco antigo), o site abre: a trava não pode derrubar a mesa de ninguém.
 */
export function AdultGate({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const userId = user?.id
  const declared = Boolean(user?.user_metadata?.adult_declared)
  const [state, setState] = useState<'loading' | 'ok' | 'ask'>('loading')
  const [birth, setBirth] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!userId) return
    let dead = false
    setState('loading')
    void (async () => {
      const done = await getAdultStatus(userId)
      if (dead) return
      if (done === null || done) { setState('ok'); return }
      if (declared) {
        try { await confirmAdult(); if (!dead) setState('ok'); return } catch { /* cai na pergunta */ }
      }
      if (!dead) setState('ask')
    })()
    return () => { dead = true }
  }, [userId, declared])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = birthProblem(birth)
    if (problem) { setError(problem); return }
    setBusy(true); setError(null)
    try { await confirmAdult(birth); setState('ok') }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível confirmar sua idade.') }
    finally { setBusy(false) }
  }

  if (state === 'ok') return <>{children}</>
  if (state === 'loading') {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-base)' }}><Loader /></div>
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: 'var(--space-5)', background: 'var(--bg-base)' }}>
      <div className="auth-card animate-fade-up">
        <header className="auth-card__header">
          <AppLogo size="md" />
          <h1 className="auth-card__title">Confirme sua idade</h1>
          <p className="auth-card__subtitle">O Vorterium é só para maiores de 18 anos.</p>
        </header>
        {error && <div className="auth-feedback auth-feedback--error" role="alert">{error}</div>}
        <form className="auth-card__form" onSubmit={submit} noValidate>
          <div className="auth-field">
            <label className="label" htmlFor="adult-birth">Data de nascimento</label>
            <input id="adult-birth" type="date" className="input" autoComplete="bday"
              max={new Date().toISOString().slice(0, 10)} value={birth} onChange={(e) => setBirth(e.target.value)} disabled={busy} required />
            <p className="auth-hint">Usamos a data só para conferir a idade e não a guardamos. Guardamos apenas que você confirmou.</p>
          </div>
          <button type="submit" className="btn btn-primary w-full auth-card__submit" disabled={busy}>
            {busy ? <><span className="spinner spinner--sm" /> Conferindo...</> : 'Confirmar e continuar'}
          </button>
        </form>
        <footer className="auth-card__footer">
          <button type="button" className="btn btn-ghost" onClick={() => void signOut()} disabled={busy}>Sair</button>
        </footer>
      </div>
    </div>
  )
}
