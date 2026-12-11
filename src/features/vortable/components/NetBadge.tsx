import { useEffect, useRef, useState } from 'react'
import './NetBadge.css'

/** Estado da ligação, em palavras que a interface entende (não depende do tipo interno da rede). */
export type NetBadgeLink = 'online' | 'connecting' | 'off'

export interface NetBadgePeer {
  id: string
  name: string
  online: boolean
  via: 'direto' | 'reserva'
  /** Ida e volta das mensagens em ms; null = ainda sem medida. */
  rtt: number | null
  /** Quem só assiste. */
  spectator?: boolean
  /** Sem ligação desde quando (ms, relógio do navegador); só vale quando `online` é false. */
  since?: number
}

interface NetBadgeProps {
  role: 'master' | 'player'
  status: NetBadgeLink
  /** Jogador: por onde está ligado ao mestre. */
  transport?: 'direto' | 'reserva' | null
  /** Jogador: latência até o mestre. */
  rtt?: number | null
  /** Jogador: o mestre saiu ou caiu (a sala continua aberta; ele volta sozinho). */
  masterAway?: boolean
  /** Jogador: número da tentativa de entrar (0 ou 1 = primeira; 2 em diante = está reconectando). */
  attempt?: number
  /** Mestre: todos que já entraram na sessão (online ou não). */
  peers?: NetBadgePeer[]
}

type Quality = 'good' | 'ok' | 'slow' | 'none'

/** Quão boa está a ligação, pela latência. */
export function netQuality(rtt: number | null | undefined): Quality {
  if (rtt == null) return 'none'
  if (rtt < 150) return 'good'
  if (rtt < 400) return 'ok'
  return 'slow'
}

const QUALITY_TEXT: Record<Quality, string> = {
  good: 'ligação boa',
  ok: 'ligação razoável',
  slow: 'ligação lenta',
  none: 'ainda medindo',
}

/** O que a pessoa vê no selo e o que cada estado significa, em português claro. */
/** "12 s", "3 min", "1 h": há quanto tempo (para o texto "sem conexão há ..."). */
export function formatAgo(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.floor(s / 60)} min`
  return `${Math.floor(s / 3600)} h`
}

export function describeNet(p: Pick<NetBadgeProps, 'role' | 'status' | 'transport' | 'rtt' | 'masterAway' | 'peers' | 'attempt'>) {
  if (p.role === 'master') {
    const on = (p.peers ?? []).filter((x) => x.online).length
    const total = (p.peers ?? []).length
    return {
      tone: on > 0 ? 'online' : 'idle',
      label: on === 0 ? 'Ninguém online' : on === 1 ? '1 online' : `${on} online`,
      detail: total > on ? `${total - on} sem conexão` : null,
      help: 'Quem está conectado agora e por onde cada pessoa entrou. "Direto" é o melhor caminho; "pela reserva" passa pelo servidor e pode ficar um pouco mais lento.',
    } as const
  }
  if (p.status === 'online') {
    const slow = netQuality(p.rtt) === 'slow'
    return {
      tone: slow ? 'connecting' : 'online',
      label: slow ? 'Conexão lenta' : 'Conectado',
      detail: [p.transport === 'reserva' ? 'pela reserva' : null, p.rtt != null ? `${p.rtt} ms` : null].filter(Boolean).join(' · ') || null,
      help: p.transport === 'reserva'
        ? 'Sua rede não deixou abrir a ligação direta com o mestre, então o jogo passa pelo servidor. Funciona, só pode ficar um pouco mais lento.'
        : slow
          ? 'As mensagens estão demorando para ir e voltar. Feche downloads e vídeos ou chegue mais perto do roteador.'
          : 'Ligação direta com o mestre.',
    } as const
  }
  if (p.masterAway) {
    return { tone: 'away', label: 'Esperando o mestre', detail: 'a sala continua aberta', help: 'O mestre saiu por um instante (recarregando a página ou sem internet). A sala continua aberta e você volta ao jogo sozinho quando ele voltar: não precisa recarregar nem sair.' } as const
  }
  if (p.status === 'connecting') {
    const n = p.attempt ?? 0
    return n >= 2
      ? { tone: 'connecting', label: 'Reconectando…', detail: `tentativa ${n}`, help: 'A ligação caiu e o Vortable está tentando de novo sozinho. Se passar de 1 minuto, confira a internet ou recarregue a página.' } as const
      : { tone: 'connecting', label: 'Conectando…', detail: null, help: 'Abrindo a ligação com o mestre. Costuma levar poucos segundos.' } as const
  }
  return { tone: 'off', label: 'Sem conexão', detail: null, help: 'Você não está ligado ao mestre. Confira a internet; o Vortable tenta de novo sozinho.' } as const
}

/**
 * Selo de conexão da barra do Vortable: um ponto colorido e uma frase curta; clicar abre o que cada estado
 * quer dizer e, para o mestre, quem está online (por onde cada um entrou e a latência).
 */
export function NetBadge(props: NetBadgeProps) {
  const [open, setOpen] = useState(false)
  // relógio de 1 s só enquanto o detalhe está aberto (para o "sem conexão há 12 s" andar)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!open) return
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [open])
  const root = useRef<HTMLSpanElement>(null)
  const info = describeNet(props)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open])

  const peers = props.peers ?? []
  return (
    <span className="netbadge" ref={root}>
      <button
        type="button"
        className={`netbadge__btn netbadge__btn--${info.tone}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Conexão: ${info.label}${info.detail ? `, ${info.detail}` : ''}`}
      >
        <span className="netbadge__dot" aria-hidden="true" />
        <span className="netbadge__label">{info.label}</span>
        {info.detail && <span className="netbadge__detail">{info.detail}</span>}
      </button>
      {open && (
        <div className="netbadge__pop" role="dialog" aria-label="Estado da conexão">
          <p className="netbadge__help">{info.help}</p>
          {props.role === 'master' && (
            peers.length === 0
              ? <p className="netbadge__empty">Ninguém entrou ainda. Quando os jogadores abrirem o Vortable, eles aparecem aqui.</p>
              : (
                <ul className="netbadge__list">
                  {[...peers].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)).map((p) => {
                    const q = p.online ? netQuality(p.rtt) : 'none'
                    return (
                      <li key={p.id} className={`netbadge__row${p.online ? '' : ' netbadge__row--off'}`}>
                        <span className={`netbadge__dot netbadge__dot--${p.online ? q : 'off'}`} aria-hidden="true" />
                        <span className="netbadge__name">{p.name}</span>
                        <small>
                          {!p.online
                            ? (p.since != null ? `sem conexão há ${formatAgo(now - p.since)}` : 'sem conexão')
                            : [p.spectator ? 'assistindo' : null, p.via === 'reserva' ? 'pela reserva' : 'direto', p.rtt != null ? `${p.rtt} ms` : QUALITY_TEXT.none].filter(Boolean).join(' · ')}
                        </small>
                      </li>
                    )
                  })}
                </ul>
              )
          )}
        </div>
      )}
    </span>
  )
}
