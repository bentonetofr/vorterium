import type { ReactNode } from 'react'
import { Loader } from '../../../shared/components/Loader'
import '../errors/errors.css'
import './StageNotice.css'

export type StageNoticeTone = 'wait' | 'info' | 'warn' | 'error'

interface StageNoticeProps {
  tone?: StageNoticeTone
  /** O que está acontecendo, numa frase curta. */
  title: string
  /** Explicação em português claro (o que houve e o que fazer). */
  children?: ReactNode
  /** Código VT-* (fica como detalhe, pequeno, pra o mestre achar na lista de erros). */
  code?: string
  /** Botões. */
  actions?: ReactNode
  /** Linha pequena embaixo. */
  hint?: ReactNode
}

const ICON: Record<Exclude<StageNoticeTone, 'wait'>, ReactNode> = {
  info: <path d="M12 8v.01M11 12h1v5h1" />,
  warn: <path d="M12 7v6M12 16.5v.01" />,
  error: <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" />,
}

/**
 * Aviso dentro do palco do Vortable (esperando, desconectado, erro...): um ícone, o que aconteceu em uma frase,
 * a explicação e os botões. Substitui as capas soltas com texto e botão empilhados.
 */
export function StageNoticeInline({ tone = 'info', title, children, code, actions, hint }: StageNoticeProps) {
  return (
    <div className={`vortable-stage__cover stage-notice stage-notice--${tone}`} role={tone === 'error' || tone === 'warn' ? 'alert' : 'status'}>
      <div className="stage-notice__card">
        <span className="stage-notice__icon" aria-hidden="true">
          {tone === 'wait'
            ? <Loader />
            : (
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9.5" />
                {ICON[tone]}
              </svg>
            )}
        </span>
        <h3 className="stage-notice__title">{title}</h3>
        {children && <p className="stage-notice__text">{children}</p>}
        {actions && <div className="stage-notice__actions">{actions}</div>}
        {hint && <small className="stage-notice__hint">{hint}</small>}
        {code && <code className="vt-code stage-notice__code" title="Código do aviso (o mestre acha na lista de erros)">{code}</code>}
      </div>
    </div>
  )
}

/** Mesma tela ocupando um palco inteiro (quando ainda não há jogo montado). */
export function StageNotice(props: StageNoticeProps) {
  return <div className="vortable-stage"><StageNoticeInline {...props} /></div>
}

/** Separa "VT-NET-001 · mensagem" (o jeito que `errorText` entrega) em código e texto. */
export function splitErrorText(text: string | null): { code?: string; message: string } {
  const m = /^(VT-[A-Z]+-\d{3}) · ([\s\S]*)$/.exec(text ?? '')
  return m ? { code: m[1], message: m[2] } : { message: text ?? '' }
}
