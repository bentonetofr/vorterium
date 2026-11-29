import { useCallback, useEffect, useState } from 'react'
import { listDhRequestAnswers, listOpenDhCheckRequests, subscribeToDhCheckRequests, type DhCheckRequest } from './dhCheckService'

// ────────────────────────────────────────────────────────
// Os pedidos de teste do mestre que esperam resposta desta pessoa: abertos, feitos para ela e ainda sem a rolagem de resposta
// (a rolagem com o id do pedido em roll_context.request_id). Chegam ao vivo; ao rolar, a ficha chama `answered` para tirar o pedido da lista.
// ────────────────────────────────────────────────────────

export function useMyDhRequests(campaignId: string, userId: string): { pending: DhCheckRequest[]; answered: (id: string) => void } {
  const [pending, setPending] = useState<DhCheckRequest[]>([])

  useEffect(() => {
    if (!userId) return
    let alive = true
    const consider = async (req: DhCheckRequest) => {
      if (req.status !== 'open' || !req.targets.includes(userId)) {
        setPending((q) => q.filter((r) => r.id !== req.id))
        return
      }
      const answers = await listDhRequestAnswers(campaignId, [req.id])
      if (!alive || answers.some((a) => a.user_id === userId)) return
      setPending((q) => (q.some((r) => r.id === req.id) ? q : [...q, req]))
    }
    void listOpenDhCheckRequests(campaignId).then((list) => list.forEach((r) => void consider(r)))
    const unsub = subscribeToDhCheckRequests(campaignId, (r) => void consider(r))
    return () => { alive = false; unsub() }
  }, [campaignId, userId])

  const answered = useCallback((id: string) => setPending((q) => q.filter((r) => r.id !== id)), [])
  return { pending, answered }
}
