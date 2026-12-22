import { useId, useState, type ReactNode } from 'react'
import { Collapse } from './Collapse'

// ────────────────────────────────────────────────────────
// Bloco recolhível das fichas: uma linha-botão (título + contagem) que
// abre/fecha o conteúdo. Estado só de interface (useState); recolhido por
// padrão para consulta e catálogo, `defaultOpen` para o que se usa jogando.
// ────────────────────────────────────────────────────────

interface DisclosureProps {
  title:         ReactNode
  /** Texto curto à direita (ex.: "12 disponíveis"). */
  meta?:         ReactNode
  defaultOpen?:  boolean
  className?:    string
  children:      ReactNode
}

export function Disclosure({ title, meta, defaultOpen = false, className, children }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()
  return (
    <div className={`disclosure${open ? ' disclosure--open' : ''}${className ? ` ${className}` : ''}`}>
      <button
        type="button"
        className="disclosure__trigger"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="disclosure__title">{title}</span>
        {meta != null && <span className="disclosure__meta">{meta}</span>}
        <span className="disclosure__chevron" aria-hidden="true" />
      </button>
      <Collapse open={open}>
        <div id={bodyId} className="disclosure__body">{children}</div>
      </Collapse>
    </div>
  )
}
