import { useEffect, useRef } from 'react'
import { onPendingOpen, sheetListening, takePending } from '../../dnd/rolls/checkRequests'
import { requestSummary } from '../model/request'
import type { DhCheckRequest } from '../services/dhCheckService'
import './DhCheck.css'

// ────────────────────────────────────────────────────────
// No alto da ficha do jogador: os testes que o mestre pediu e ainda não foram rolados ("Agilidade · Dificuldade 12 · com vantagem"),
// cada um com o botão Rolar, que abre o teste já montado com os números desta ficha. Enquanto a ficha está aberta, o aviso solto na
// tela se cala (quem cuida é este quadro). Quem clicou "Rolar" no aviso chega aqui e o teste abre sozinho.
// ────────────────────────────────────────────────────────

interface Props {
  pending: DhCheckRequest[]
  onRoll:  (req: DhCheckRequest) => void
}

export function DhCheckBoard({ pending, onRoll }: Props) {
  const rollRef = useRef(onRoll)
  rollRef.current = onRoll
  const wanted = useRef<string | null>(null)

  // a ficha está aberta: o aviso global se cala
  useEffect(() => sheetListening(), [])

  // "Rolar" no aviso: abre o teste deste pedido assim que ele estiver na lista
  useEffect(() => { wanted.current = takePending(); return onPendingOpen((id) => { wanted.current = id }) }, [])
  useEffect(() => {
    const id = wanted.current
    if (!id) return
    const req = pending.find((r) => r.id === id)
    if (req) { wanted.current = null; rollRef.current(req) }
  }, [pending])

  if (pending.length === 0) return null
  return (
    <section className="dhq-board" role="alert" aria-label="Testes pedidos pelo mestre">
      {pending.map((r) => (
        <div key={r.id} className="dhq-board__item">
          <span className="dhq-board__kicker">O mestre pede um teste</span>
          <strong className="dhq-board__label">{r.label}<span>{requestSummary(r) ? ` · ${requestSummary(r)}` : ''}</span></strong>
          <button type="button" className="dhq-btn dhq-btn--primary" onClick={() => onRoll(r)}>Rolar</button>
        </div>
      ))}
    </section>
  )
}
