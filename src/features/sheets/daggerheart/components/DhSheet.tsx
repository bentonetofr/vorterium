import { useState } from 'react'
import { TabIndicator, useStableTabPanels, useTabDirection } from '../../../../shared/components/TabIndicator'
import { armorScore, currentClass, evasion, hopeSlots, hpSlots, stressSlots } from '../model/derive'
import { emptySheet } from '../model/defaults'
import type { DhSheetData } from '../model/types'
import type { DhSheet as DhSheetRecord } from '../services/dhSheetService'
import { useDhSheet } from '../services/useDhSheet'
import { DhCardsTab } from './DhCardsTab'
import { DhNarrativeForm } from './DhNarrativeForm'
import { DhQuickForm } from './DhQuickForm'
import type { QuickAnswers } from '../model/quick'
import { DhStartChoice } from './DhStartChoice'
import { DhExtraTab, hasBeastform, hasCompanion } from './DhExtraTab'
import { DhLevelDialog } from './DhLevelTab'
import { DhPersonTab, Notes } from './DhPersonTab'
import { DhRestTab } from './DhRestTab'
import { DhSheetMain } from './DhSheetMain'
import { DhSheetManage } from './DhSheetManage'

// ────────────────────────────────────────────────────────
// A ficha aberta: sem classe ainda, o assistente de criação; com ela, as abas (Ficha no desenho do livro, Cartas,
// Personagem, Descanso, Extras da classe e Anotações). Tudo salva sozinho.
// ────────────────────────────────────────────────────────

interface Props {
  sheet: DhSheetRecord
  canEdit: boolean
  playerName?: string
  /** Só na ficha do próprio jogador (nunca do mestre): excluir, refazer e backup da ficha. */
  manage?: { campaignName: string; onDeleted: () => void }
}

type Tab = 'ficha' | 'cartas' | 'personagem' | 'descanso' | 'extras' | 'notas'

export function DhSheet({ sheet, canEdit, playerName, manage }: Props) {
  const { data, update, status, error } = useDhSheet(sheet)
  const [tab, setTab] = useState<Tab>('ficha')
  const [quick, setQuick] = useState(false)
  const [narrative, setNarrative] = useState(false)
  const [choosing, setChoosing] = useState(false)
  /** A janela de subir de nível (o botão no fim da barra de abas). */
  const [levelOpen, setLevelOpen] = useState(false)
  /** A janela de gerenciar a ficha: o menu (excluir, refazer, backup) ou direto nos backups. */
  const [manageOpen, setManageOpen] = useState<null | 'menu' | 'backups' | 'copypaste'>(null)
  /** Respostas montadas pela narrativa, entregues ao formulário rápido para conferir ou ajustar. */
  const [fromNarrative, setFromNarrative] = useState<{ answers: QuickAnswers; startAt: 'classe' | 'resumo' } | null>(null)
  const started = data.started || !!data.classKey
  /** Quem abre a ficha em branco escolhe como montar; o mestre olhando a ficha de um jogador não. */
  const mine = canEdit && (!playerName || playerName === 'NPC')
  const extras = hasBeastform(data) || hasCompanion(data)
  const tabs: { id: Tab; label: string }[] = [
    { id: 'ficha', label: 'Ficha' },
    { id: 'cartas', label: 'Cartas' },
    { id: 'personagem', label: 'Personagem' },
    { id: 'descanso', label: 'Descanso' },
    ...(extras ? [{ id: 'extras' as Tab, label: hasBeastform(data) ? 'Forma de Fera' : 'Companheiro' }] : []),
    { id: 'notas', label: 'Anotações' },
  ]
  const ids = tabs.map((t) => t.id)
  const tabDir = useTabDirection(ids, tab)
  const { tabsRef, selectTab, panelsStyle } = useStableTabPanels(setTab)
  const target = { campaignId: sheet.campaign_id, sheetId: sheet.id, character: data.name.trim() || currentClass(data)?.name || 'Personagem' }

  /** Zera a ficha e volta às três formas de criar. */
  function restartSheet() {
    update(() => emptySheet())
    setTab('ficha')
    setQuick(false); setNarrative(false); setFromNarrative(null)
    setChoosing(true)
  }
  const manageDialog = manage && canEdit && manageOpen && (
    <DhSheetManage
      data={data} sheet={sheet} campaignName={manage.campaignName} startAt={manageOpen}
      onClose={() => setManageOpen(null)} onRestart={restartSheet} onRestore={(d) => { update(() => d); setTab('ficha') }} onDeleted={manage.onDeleted}
    />
  )

  if (!started) {
    if (!mine) return <p className="sheet-empty">{playerName ?? 'O jogador'} ainda não montou o personagem.</p>
    return (
      <>
        {!quick && !narrative && !fromNarrative && !choosing && (
          <div className="sheet-empty">
            <p>Escolha como montar a ficha.</p>
            <button type="button" className="btn-primary" onClick={() => setChoosing(true)}>Criar ficha</button>
            {manage && <button type="button" className="btn" onClick={() => setManageOpen('backups')}>Usar um backup</button>}
            {manage && <button type="button" className="btn" onClick={() => setManageOpen('copypaste')}>Colar uma ficha</button>}
          </div>
        )}
        {manageDialog}
        {choosing && (
          <DhStartChoice
            onManual={() => { update((d) => ({ ...d, started: true })); setChoosing(false) }}
            onQuick={() => { setQuick(true); setChoosing(false) }}
            onNarrative={() => { setNarrative(true); setChoosing(false) }}
            onClose={() => setChoosing(false)}
          />
        )}
        {quick && <DhQuickForm onCancel={() => setQuick(false)} onDone={(d: DhSheetData) => { update(() => d); setQuick(false) }} />}
        {narrative && <DhNarrativeForm onCancel={() => setNarrative(false)} onDone={(answers, startAt) => { setFromNarrative({ answers, startAt }); setNarrative(false) }} />}
        {fromNarrative && <DhQuickForm initial={fromNarrative.answers} startAt={fromNarrative.startAt} onCancel={() => { setFromNarrative(null); setNarrative(true) }} onDone={(d: DhSheetData) => { update(() => d); setFromNarrative(null) }} />}
      </>
    )
  }

  return (
    <div className="dh-sheet" data-tabdir={tabDir}>
      <div className="dh-status" aria-live="polite">
        {playerName && <span>Ficha de {playerName}</span>}
        <span className={`dh-status__dot dh-status__dot--${status}`}>{status === 'salvando' ? 'Salvando…' : status === 'erro' ? 'Erro ao salvar' : 'Salvo'}</span>
      </div>
      {error && <p className="sheet-feedback sheet-feedback--error" role="alert">{error}</p>}

      <div className="dh-hud" aria-label="Resumo do personagem">
        <span><i>Vida</i><b key={hpSlots(data) - data.hpMarked} className={`dh-num${data.hpMarked >= hpSlots(data) ? ' is-bad' : ''}`}>{hpSlots(data) - data.hpMarked}<small>/{hpSlots(data)}</small></b></span>
        <span><i>Fadiga</i><b key={stressSlots(data) - data.stressMarked} className={`dh-num${data.stressMarked >= stressSlots(data) ? ' is-bad' : ''}`}>{stressSlots(data) - data.stressMarked}<small>/{stressSlots(data)}</small></b></span>
        <span><i>Esperança</i><b key={data.hope} className="dh-num">{data.hope}<small>/{hopeSlots(data)}</small></b></span>
        <span><i>Armadura</i><b key={Math.max(0, armorScore(data) - data.armorMarked)} className="dh-num">{Math.max(0, armorScore(data) - data.armorMarked)}<small>/{armorScore(data)}</small></b></span>
        <span><i>Evasão</i><b key={evasion(data)} className="dh-num">{evasion(data)}</b></span>
      </div>

      <nav ref={tabsRef} className="campaign-tabs dh-tabs" role="tablist" aria-label="Seções da ficha">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`campaign-tab ${tab === t.id ? 'campaign-tab--active' : ''}`} onClick={() => selectTab(t.id)}>
            <span className="campaign-tab__label">{t.label}</span>
          </button>
        ))}
        {canEdit && (
          <button type="button" className="campaign-tab dh-tabs__level" onClick={() => setLevelOpen(true)} title="Subir de nível: abre uma janela com as escolhas do novo nível">
            <svg className="dh-tabs__levelicon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M10 2.6 16.4 9H12v4.2H8V9H3.6z" fill="currentColor" />
              <path d="M5.5 16.4h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="campaign-tab__label">Subir de nível</span>
          </button>
        )}
        {manage && canEdit && (
          <button type="button" className="campaign-tab dh-tabs__manage" onClick={() => setManageOpen('menu')} title="Backup, refazer ou excluir a ficha">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M3.5 6h13M3.5 10h13M3.5 14h13" /><circle cx="7" cy="6" r="1.6" fill="currentColor" /><circle cx="13" cy="10" r="1.6" fill="currentColor" /><circle cx="8.5" cy="14" r="1.6" fill="currentColor" />
            </svg>
            <span className="campaign-tab__label">Gerenciar ficha</span>
          </button>
        )}
        <TabIndicator activeKey={tab} />
      </nav>
      {manageDialog}
      {levelOpen && <DhLevelDialog data={data} update={update} canEdit={canEdit} onClose={() => setLevelOpen(false)} />}

      <div style={panelsStyle}>
        {tab === 'ficha' && <div className="anim-tab-panel"><DhSheetMain data={data} update={update} target={target} canEdit={canEdit} onOpenTab={(t) => selectTab(t as typeof tab)} /></div>}
        {tab === 'cartas' && <div className="anim-tab-panel"><DhCardsTab data={data} update={update} canEdit={canEdit} /></div>}
        {tab === 'personagem' && <div className="anim-tab-panel"><DhPersonTab data={data} update={update} canEdit={canEdit} /></div>}
        {tab === 'descanso' && <div className="anim-tab-panel"><DhRestTab data={data} update={update} canEdit={canEdit} /></div>}
        {tab === 'extras' && <div className="anim-tab-panel"><DhExtraTab data={data} update={update} canEdit={canEdit} /></div>}
        {tab === 'notas' && <div className="anim-tab-panel"><Notes data={data} update={update} canEdit={canEdit} /></div>}
      </div>
    </div>
  )
}
