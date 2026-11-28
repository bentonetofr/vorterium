import { useEffect, useRef } from 'react'
import { confirmDialog } from '../../../shared/components/dialogs'
import { endPromptCopy, setCampaignSession, startPromptCopy, useLiveSession } from '../services/liveSession'

// ────────────────────────────────────────────────────────
// As duas perguntas ao mestre sobre a sessão (só ele vê):
//  • "A sessão começou?": quando 2 ou mais jogadores estão online com ele e a sessão está fechada (o banco manda ask_start). "Sim" abre a
//    sessão; "Ainda não" (ou fechar a janela sem escolher) adia a pergunta por 30 minutos.
//  • "A sessão acabou?": só depois de 6 horas de sessão aberta e quando não há mais ninguém ativo (o banco manda ask_end). "Sim" encerra;
//    "Não" segue aberta e a pergunta só volta depois de 30 minutos. Fechar a janela sem escolher conta como "não" (o mais seguro).
// ────────────────────────────────────────────────────────

export function SessionEndPrompt({ campaignId }: { campaignId: string }) {
  const s = useLiveSession(campaignId)
  const asking = useRef(false)

  useEffect(() => {
    if (asking.current) return
    // a pergunta de começar vem primeiro (sessão fechada); a de acabar só existe com a sessão aberta, então nunca as duas juntas
    const start = s.askStart
    const end = !start && s.askEnd !== null
    if (!start && !end) return
    asking.current = true
    const copy = start ? startPromptCopy(s.playersOnline) : endPromptCopy('leaving')
    void confirmDialog({ title: copy.title, message: copy.message, confirmLabel: copy.yes, cancelLabel: copy.no })
      .then((sim) => setCampaignSession(campaignId, start ? (sim ? 'open' : 'not_yet') : (sim ? 'close' : 'continue')))
      .catch(() => { /* sem resposta do banco: a pergunta volta no próximo estado */ })
      .finally(() => { asking.current = false })
  }, [s.askStart, s.askEnd, s.playersOnline, campaignId])

  return null
}
