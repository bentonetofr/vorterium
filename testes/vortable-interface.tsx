// Galeria da interface do Vortable, com dados de mentira (só no `npm run dev`): /testes/vortable-interface.html
//   ?tema=claro   tema claro      ?secao=rede|editor|live|avisos|toque|porta|erros   mostra uma seção só
// Mostra os componentes de apresentação de verdade (NetBadge, StageNotice, EditorBar, ModeButton, TouchControls,
// DoorPrompt, VtErrorPopups); as barras do controle ao vivo e do espectador são markup estático com as mesmas classes.
import { useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import '../src/features/vortable/components/VortableMesa.css'
import '../src/features/vortable/components/VortablePage.css'
import '../src/features/vortable/components/SceneBar.css'
import '../src/features/vortable/components/LiveControl.css'
import '../src/features/vortable/components/SpectatorStage.css'
import '../src/features/vortable/enemies/enemies.css'
import { NetBadge, type NetBadgePeer } from '../src/features/vortable/components/NetBadge'
import { StageNoticeInline } from '../src/features/vortable/components/StageNotice'
import { EditorBar, type EditorBarHandle } from '../src/features/vortable/components/EditorBar'
import { ModeButton } from '../src/features/vortable/components/ModeButton'
import { TouchControls } from '../src/features/vortable/components/TouchControls'
import { DoorPrompt } from '../src/features/vortable/components/DoorPrompt'
import { VtErrorPopups } from '../src/features/vortable/errors/VtErrorPopups'
import { vtError } from '../src/features/vortable/errors/vtErrors'
import { loadEngine } from '../src/features/vortable/services/vortableService'

const params = new URLSearchParams(location.search)
if (params.get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')
const only = params.get('secao')

const PEERS: NetBadgePeer[] = [
  { id: 'p1', name: 'Aline', online: true, via: 'direto', rtt: 38 },
  { id: 'p2', name: 'Bruno (no 4G)', online: true, via: 'reserva', rtt: 240 },
  { id: 'p3', name: 'Carla', online: true, via: 'direto', rtt: 520 },
  { id: 'p4', name: 'Davi', online: false, via: 'direto', rtt: null, since: Date.now() - 12_000 },
  { id: 'p5', name: 'Elisa', online: true, via: 'direto', rtt: 60, spectator: true },
]

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  if (only && only !== id) return null
  return (
    <section style={{ margin: '0 0 28px' }}>
      <h2 style={{ margin: '0 0 10px', font: '600 12px var(--font-label)', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>{title}</h2>
      {children}
    </section>
  )
}

const Box = ({ h = 300, children }: { h?: number; children: ReactNode }) => (
  <div className="vortable-stage" style={{ height: h, marginBottom: 10 }}>{children}</div>
)

function Bar({ children }: { children: ReactNode }) {
  return <header className="vortable-page__bar" style={{ marginBottom: 10, border: '1px solid var(--border-base)', flexWrap: 'wrap' }}>{children}</header>
}

function Gallery() {
  const [editor, setEditor] = useState<EditorBarHandle | null>(null)
  const [mode, setMode] = useState<'editar' | 'controle'>('editar')
  const [open, setOpen] = useState<string | null>('jogadores')
  const [doors, setDoors] = useState(params.get('secao') === 'porta' || !only ? [
    { peerId: 'p1', id: '1', name: 'Aline', from: 'z1', fromName: 'Taverna', to: 'z2', toName: 'Mercado', via: 'Porta dos fundos' },
  ] : [])

  useEffect(() => {
    void loadEngine().then((engine) => {
      const state = { name: 'Taverna do Porto', panel: true, canUndo: true, canRedo: false, dirty: true, testing: false, character: true }
      const noop = () => {}
      const controls = {
        state: () => state, subscribe: () => noop,
        togglePanel: noop, setName: noop, newZone: noop, open: noop, world: noop, exportZone: noop, importZone: noop,
        undo: noop, redo: noop, character: noop, save: noop, test: noop,
      } as unknown as EditorBarHandle['controls']
      setEditor({ controls, icons: engine.EDITOR_ICONS as Record<string, string> })
    }).catch(() => {})
    if (!only || only === 'erros') {
      vtError('VT-NET-002', { record: false, key: 'demo-net' })
      vtError('VT-NET-003', { record: false })
    }
  }, [])

  const tool = (id: string, label: string, badge?: number) => (
    <button key={id} type="button" className={`live-tool${open === id ? ' live-tool--open' : ''}`} onClick={() => setOpen(open === id ? null : id)} aria-label={label} title={label}>
      <span className="live-tool__text">{label}</span>
      {badge != null && <span className="live-tool__badge">{badge}</span>}
    </button>
  )

  return (
    <div style={{ padding: 16, maxWidth: 1100, width: '100%', margin: '0 auto' }}>
      <Section id="rede" title="Conexão (barra do topo): mestre e jogador, cada estado">
        <Bar><button className="btn btn-ghost" title="Sai desta tela. A sessão continua aberta para os jogadores">← Sair</button><span className="vortable-page__title">A Coroa de Cinzas</span><span className="vortable-page__sep" /><button className="btn btn-danger" title="Fecha a sala para todos">Encerrar sessão</button><NetBadge role="master" status="online" peers={PEERS} /></Bar>
        <Bar><NetBadge role="master" status="online" peers={[]} /><NetBadge role="master" status="online" peers={[PEERS[3]]} /></Bar>
        <Bar>
          <NetBadge role="player" status="online" transport="direto" rtt={42} />
          <NetBadge role="player" status="online" transport="reserva" rtt={180} />
          <NetBadge role="player" status="online" transport="direto" rtt={640} />
          <NetBadge role="player" status="connecting" attempt={1} />
          <NetBadge role="player" status="connecting" attempt={3} />
          <NetBadge role="player" status="connecting" masterAway />
          <NetBadge role="player" status="off" />
        </Bar>
      </Section>

      <Section id="editor" title="Faixa do editor (mestre): botão de modo, editor, cena">
        <div className="vortable-master__top" style={{ marginBottom: 10 }}>
          <ModeButton mode={mode} onClick={() => setMode(mode === 'editar' ? 'controle' : 'editar')} />
          {editor && <EditorBar editor={editor} />}
          <div className="scene-bar" role="group" aria-label="Cena dos jogadores">
            <span className="scene-bar__label"><span className="scene-bar__dot scene-bar__dot--live" aria-hidden="true" />Cena</span>
            <button type="button" className="scene-btn scene-btn--on">Ao vivo</button>
            <button type="button" className="scene-btn">Pausa</button>
          </div>
        </div>
      </Section>

      <Section id="live" title="Controle ao vivo: barra de ferramentas e painel (markup estático)">
        <div className="live" style={{ height: 420, display: 'block', position: 'relative' }}>
          <div className="live__view" style={{ height: '100%' }}><div className="vortable-stage" style={{ height: '100%' }} /></div>
          <div className="live__menu">
            <div className="live__bar" role="toolbar" aria-label="Controle ao vivo">
              {tool('zonas', 'Zonas')}{tool('jogadores', 'Jogadores', 4)}{tool('conversa', 'Conversa')}{tool('npcs', 'NPCs')}{tool('seguir', 'Seguir')}{tool('gerador', 'Gerador', 3)}{tool('inimigos', 'Inimigos')}{tool('animais', 'Animais', 2)}{tool('espectadores', 'Espectadores')}
              <span className="live__bar-sep" aria-hidden="true" />
              <button type="button" className="live-tool live-tool--wide"><span className="live-tool__text">Todas as zonas</span></button>
              <span className="live__bar-sep" aria-hidden="true" />
              {tool('hora', 'Hora')}{tool('tempo', 'Tempo')}{tool('vento', 'Vento')}{tool('sons', 'Sons')}
            </div>
            {open && (
              <div className="live__pop" role="dialog">
                <section className="live__block">
                  <div className="live__grouphead"><h4>{open}</h4><span className="live__row"><button className="btn btn-ghost">Gerenciar</button></span></div>
                  <div className="live__chips"><button className="live__chip live__chip--on">Taverna<span className="live__count">2</span></button><button className="live__chip">Mercado</button><button className="live__chip">Porto</button></div>
                  <ul className="live__players">
                    <li><button className="live__player live__player--on"><span>Aline</span><small>aqui</small></button></li>
                    <li><button className="live__player"><span>Bruno</span><small>Mercado</small></button></li>
                  </ul>
                  <div className="live__segmented"><button className="live__seg live__seg--on">Colocar</button><button className="live__seg">Na zona</button></div>
                  <label className="live__switchrow"><input type="checkbox" className="live__switch" defaultChecked />Permitir espectadores</label>
                </section>
              </div>
            )}
          </div>
        </div>
      </Section>

      <Section id="avisos" title="Telas de aviso no palco (jogador)">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 10 }}>
          <Box><StageNoticeInline tone="warn" title="O mestre tirou você da sessão" code="VT-SALA-006" actions={<button className="btn btn-primary">Entrar de novo</button>}>Você saiu do jogo por decisão do mestre. Se foi engano, converse com ele e entre de novo.</StageNoticeInline></Box>
          <Box><StageNoticeInline tone="info" title="Vortable aberto em outro lugar" code="VT-SALA-007" actions={<button className="btn btn-primary">Jogar por aqui</button>}>A sua conta abriu o Vortable em outra aba ou aparelho. Só um lugar por vez pode jogar: escolha qual fica.</StageNoticeInline></Box>
          <Box><StageNoticeInline tone="error" title="Não foi possível abrir o Vortable" code="VT-MOTOR-002" actions={<button className="btn btn-ghost">Tentar de novo</button>}>Não foi possível abrir o Vortable (erro de gráficos).</StageNoticeInline></Box>
          <Box><StageNoticeInline tone="info" title="O mestre encerrou a sessão" code="VT-SALA-013" actions={<button className="btn btn-primary">Voltar à Mesa</button>}>Obrigado por jogar. Quando ele iniciar a próxima sessão, o botão de entrar volta a aparecer e você pode voltar ao mapa.</StageNoticeInline></Box>
          <Box><div className="vt-away" role="status"><span className="vt-away__dot" /><span><strong>O mestre saiu por um instante.</strong> A sala continua aberta e você volta ao jogo sozinho quando ele voltar.</span></div></Box>
          <Box><StageNoticeInline tone="wait" title="O mestre ainda não abriu um mundo">Assim que ele abrir, você entra sozinho.</StageNoticeInline></Box>
        </div>
        <div className="vortable-stage" style={{ height: 160 }}><div className="vortable-page__wait" style={{ position: 'absolute', inset: 0 }}><h3>Aguardando o mestre liberar o Vortable</h3><p>A sessão ainda não começou.</p></div></div>
      </Section>

      <Section id="toque" title="Controles de toque (celular e tablet)">
        <div className="vortable-stage" style={{ height: 'min(60vh, 340px)' }}><TouchControls onZoom={() => {}} interact onToggle={() => {}} /></div>
      </Section>

      <Section id="espectador" title="Espectador (barra de cima e reações, markup estático)">
        <div className="vortable-stage spectator" style={{ height: 240 }}>
          <div className="spectator__bar">
            <div className="spectator__row"><span className="spectator__tag">Assistindo</span><span className="spectator__zone">Taverna do Porto</span><span className="spectator__spacer" /><button className="btn btn-primary spectator__play">Entrar em jogo</button></div>
            <div className="spectator__row"><div className="spectator__chips"><button className="spectator__chip spectator__chip--on">Seguir jogador</button><button className="spectator__chip">Câmera do mestre</button><button className="spectator__chip">Câmera livre</button></div></div>
            <div className="spectator__row spectator__row--players"><button className="spectator__arrow">‹</button><span className="spectator__following">Aline</span><button className="spectator__arrow">›</button></div>
          </div>
          <div className="spectator__react">{['👏', '😮', '😂', '🔥', '🎉'].map((e) => <button key={e} className="spectator__emoji">{e}</button>)}</div>
        </div>
      </Section>

      {(!only || only === 'porta') && <DoorPrompt requests={doors} onAnswer={() => setDoors([])} />}
      {(!only || only === 'erros') && <VtErrorPopups />}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Gallery />)
