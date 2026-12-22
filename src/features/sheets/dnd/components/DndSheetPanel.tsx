import { useCallback, useEffect, useRef, useState } from 'react'
import { useFeature } from '../../../control/siteFeatures'
import { NpcSection } from '../../components/NpcSection'
import { Loader } from '../../../../shared/components/Loader'
import { FloatingWindow } from '../../../../shared/components/floating/FloatingWindow'
import { FloatingProvider, useFloatingStore, useOpenIds } from '../../../../shared/components/floating/FloatingProvider'
import type { DndCharacterClass, DndCharacterSheet, DndCharacterSheetUpdateInput } from '../../../../shared/types'
import { getClass, getRace, getSubrace } from '../catalog'
import { DND_FEATURE } from '../constants/dnd'
import { DndCheckRequestCard } from '../rolls/DndCheckRequestCard'
import { classLine } from '../model/sheetModel'
import { classNamesOf } from '../model/sheetForm'
import { formatMeters } from '../model/format'
import {
  ensureMyDndSheet, getCampaignDndSheets, listDndClassesForSheets, subscribeToCampaignDndSheets, subscribeToDndClasses,
  updateDndSheet, type DndSheetWithProfile,
} from '../services/dndSheetService'
import { removeDndPortrait, uploadDndPortrait } from '../services/dndPortraitService'
import { DndSheetForm } from './DndSheetForm'
import '../../components/SheetPanel.css'
import './DndSheet.css'
import './DndCards.css'

// ────────────────────────────────────────────────────────
// Ficha de D&D 5e na campanha: o jogador vê e edita a sua; o mestre vê os
// cards da mesa (ao vivo) e abre a ficha de cada um; NPCs do mestre na seção
// de baixo. As fichas dos outros (jogadores e NPCs) abrem em janelas flutuantes
// que arrastam, recolhem e minimizam (várias ao mesmo tempo), como na ficha de
// DaggerHeart, em vez de esticar a página. A do próprio jogador fica na página.
// ────────────────────────────────────────────────────────

interface DndSheetPanelProps {
  campaignId: string
  userRole:   'master' | 'player'
}

export function DndSheetPanel({ campaignId, userRole }: DndSheetPanelProps) {
  // Guardado no Painel de controle: só o dono do site e as contas liberadas por
  // e-mail usam a ficha (o banco também só deixa eles, dnd_open() nas migrations
  // 20240203000000 e 20240209000000).
  const feature = useFeature(DND_FEATURE)
  return (
    <FloatingProvider scope={campaignId}>
    <section className="sheet-panel dsc">
      <header className="sheet-panel__header">
        <div className="sheet-panel__title-row">
          <span className="sheet-panel__icon" aria-hidden="true">⚔</span>
          <h3 className="sheet-panel__title">Ficha D&amp;D 5e</h3>
        </div>
      </header>
      <div className="sheet-panel__body">
        {!feature.visible
          ? <p className="sheet-empty">A ficha de D&amp;D ainda não foi liberada. Volte em breve.</p>
          : userRole === 'player' ? <PlayerView campaignId={campaignId} /> : <MasterView campaignId={campaignId} />}
        {feature.visible && (
          <NpcSection<DndCharacterSheet>
            table="dnd_character_sheets"
            campaignId={campaignId}
            userRole={userRole}
            floating
            summary={(s) => ({
              line:     [getClass(s.class_key ?? '')?.name ?? s.class_name, `nível ${s.level}`].filter(Boolean).join(' · '),
              portrait: s.portrait_url,
              bars:     <CardStats sheet={s} />,
            })}
            renderSheet={(s, { readOnly, onUpdated }) => (
              <SheetEditor sheet={s} ownerName="NPC" readOnly={readOnly} isNpc onSheetUpdated={onUpdated} />
            )}
          />
        )}
      </div>
    </section>
    </FloatingProvider>
  )
}

// ── Edição (jogador e mestre) ───────────────────────────

interface SheetEditorProps {
  sheet:          DndCharacterSheet
  ownerName?:     string
  readOnly?:      boolean
  isNpc?:         boolean
  onSheetUpdated: (sheet: DndCharacterSheet) => void
}

function SheetEditor({ sheet, ownerName, readOnly = false, isNpc = false, onSheetUpdated }: SheetEditorProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const [portraitBusy, setPortraitBusy] = useState(false)

  async function handleSave(data: DndCharacterSheetUpdateInput) {
    if (readOnly) return
    setSaveError(null)
    try {
      onSheetUpdated(await updateDndSheet(sheet.id, data, sheet.campaign_id, data.character_name))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar a ficha.')
      throw err
    }
  }

  async function portrait(run: () => Promise<DndCharacterSheet>): Promise<void> {
    setSaveError(null)
    setPortraitBusy(true)
    try { onSheetUpdated(await run()) } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível atualizar o retrato.')
    } finally { setPortraitBusy(false) }
  }

  return (
    <DndSheetForm
      key={sheet.id} sheet={sheet} ownerName={ownerName} readOnly={readOnly} isNpc={isNpc}
      onSave={handleSave} saveError={saveError} portraitBusy={portraitBusy}
      onPortraitChange={(file) => portrait(() => uploadDndPortrait(sheet.id, file))}
      onPortraitRemove={() => void portrait(() => removeDndPortrait(sheet.id))}
    />
  )
}

// ── Jogador: a própria ficha ────────────────────────────

function PlayerView({ campaignId }: { campaignId: string }) {
  const [sheet, setSheet]     = useState<DndCharacterSheet | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    ensureMyDndSheet(campaignId)
      .then((data) => { if (!cancelled) { setSheet(data); setError(null) } })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Não foi possível carregar a ficha.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [campaignId])

  if (loading) return <div className="sheet-loading"><Loader small /></div>
  if (error) return <div className="sheet-feedback sheet-feedback--error" role="alert">{error}</div>
  if (!sheet) return null
  return <SheetEditor sheet={sheet} onSheetUpdated={setSheet} />
}

// ── Mestre: cards da mesa + ficha aberta ────────────────

const WIN = 'dnd:'

function MasterView({ campaignId }: { campaignId: string }) {
  const [sheets, setSheets]   = useState<DndSheetWithProfile[]>([])
  const [classes, setClasses] = useState<DndCharacterClass[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const fw = useFloatingStore()
  const openIds = useOpenIds(WIN)

  const loadClasses = useCallback(async (ids: string[]) => {
    setClasses(await listDndClassesForSheets(ids))
  }, [])

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const list = await getCampaignDndSheets(campaignId)
      setSheets(list)
      setError(null)
      void loadClasses(list.map((s) => s.id))
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Não foi possível carregar as fichas.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [campaignId, loadClasses])

  useEffect(() => { void load() }, [load])

  useEffect(() => subscribeToCampaignDndSheets(
    campaignId,
    (updated) => setSheets((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))),
    () => { void load(true) },
  ), [campaignId, load])

  // classe e nível mudam em outra tabela: recarrega as linhas de classe quando algo muda
  const sheetIds = useRef<string[]>([])
  sheetIds.current = sheets.map((s) => s.id)
  useEffect(() => subscribeToDndClasses(() => { void loadClasses(sheetIds.current) }), [loadClasses])

  function handleSheetUpdated(updated: DndCharacterSheet) {
    setSheets((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)))
  }

  // uma ficha que sumiu leva a janela junto (só depois de carregar, para não fechar o que foi lembrado)
  useEffect(() => {
    if (loading) return
    for (const wid of openIds) if (!sheets.some((s) => `${WIN}${s.id}` === wid)) fw.close(wid)
  }, [loading, sheets, openIds, fw])

  if (loading) return <div className="sheet-loading"><Loader small /></div>
  if (error) return <div className="sheet-feedback sheet-feedback--error" role="alert">{error}</div>
  if (sheets.length === 0) return <p className="sheet-empty">Nenhum jogador criou ficha de D&amp;D ainda.</p>

  return (
    <div className="sheets-list-wrapper">
      <DndCheckRequestCard
        campaignId={campaignId}
        players={sheets.filter((s) => !s.is_npc).map((s) => ({ userId: s.user_id, name: s.character_name?.trim() || s.profile?.display_name || 'Jogador' }))}
      />
      <div className="sheets-cards anim-stagger">
        {sheets.map((s) => (
          <DndPlayerCard
            key={s.id} sheet={s} ownerLabel={s.profile?.display_name ?? 'Jogador removido'}
            rows={classes.filter((c) => c.sheet_id === s.id)}
            active={openIds.includes(`${WIN}${s.id}`)} onOpen={() => fw.open(`${WIN}${s.id}`)}
          />
        ))}
      </div>

      {openIds.map((wid) => {
        const live = sheets.find((x) => `${WIN}${x.id}` === wid)
        if (!live) return null
        return (
          <PlayerWindow
            key={wid} winId={wid} live={live}
            rows={classes.filter((c) => c.sheet_id === live.id)}
            onSheetUpdated={handleSheetUpdated}
          />
        )
      })}
      {openIds.length === 0 && <p className="sheet-empty sheet-empty--hint">Clique num jogador para abrir a ficha numa janela. Dá para arrastar, recolher e abrir várias ao mesmo tempo.</p>}
    </div>
  )
}

/**
 * A ficha de um jogador numa janela do mestre. A janela guarda uma cópia tirada ao abrir: os cards seguem o Realtime, mas o
 * editor só muda com os saves do próprio mestre. Se o jogador salvar nesse meio tempo, aparece o aviso para recarregar em
 * vez de trocar a ficha por baixo das edições do mestre.
 */
function PlayerWindow({ winId, live, rows, onSheetUpdated }: {
  winId: string; live: DndSheetWithProfile; rows: DndCharacterClass[]; onSheetUpdated: (s: DndCharacterSheet) => void
}) {
  const [snap, setSnap] = useState<DndSheetWithProfile>(live)
  const outdated = Date.parse(live.updated_at) > Date.parse(snap.updated_at)
  const owner = live.profile?.display_name ?? 'Jogador removido'
  const name = live.character_name?.trim() || 'Sem nome'
  const cls = classLine(rows, live.class_name, classNamesOf(live.choices))
  const hp = Math.max(0, Math.min(Math.max(1, live.hp_max), live.hp_current))
  return (
    <FloatingWindow
      id={winId} title={name} subtitle={`${cls === 'Sem classe' ? 'Sem classe' : cls} · Nível ${live.level} · ${owner}`}
      avatar={live.portrait_url ? <img src={live.portrait_url} alt="" /> : name.charAt(0).toUpperCase()}
      badge={`PV ${hp}/${Math.max(1, live.hp_max)}`}
      mini={<div className="dsc-minibars"><span>PV {hp}/{Math.max(1, live.hp_max)}</span><span>CA {live.armor_class}</span><span>Nível {live.level}</span></div>}
    >
      {outdated && (
        <div className="sheet-outdated" role="status">
          <span>O jogador atualizou a ficha. Recarregar?</span>
          <button type="button" className="btn btn-ghost sheet-outdated__btn" onClick={() => setSnap(live)}>Recarregar</button>
        </div>
      )}
      <SheetEditor
        sheet={snap} ownerName={owner}
        onSheetUpdated={(u) => { setSnap((p) => ({ ...p, ...u })); onSheetUpdated(u) }}
      />
    </FloatingWindow>
  )
}

// ── Peças dos cards ─────────────────────────────────────

/** O card de um jogador na mesa do mestre: retrato, personagem, raça e classe, jogador, nível, PV e números da mesa. */
export function DndPlayerCard({ sheet: s, ownerLabel, rows, active, onOpen }: {
  sheet: DndCharacterSheet; ownerLabel: string; rows: DndCharacterClass[]; active: boolean; onOpen: () => void
}) {
  const race = s.race_key ? getRace(s.race_key) : undefined
  const subrace = s.race_key && s.subrace_key ? getSubrace(s.race_key, s.subrace_key) : undefined
  const cls = classLine(rows, s.class_name, classNamesOf(s.choices))
  const name = s.character_name?.trim()
  return (
    <button type="button" className={`sheet-card dsc-card ${active ? 'sheet-card--active' : ''}`} onClick={onOpen} aria-pressed={active}>
      <span className="dsc-card__face" aria-hidden={s.portrait_url ? undefined : true}>
        {s.portrait_url ? <img src={s.portrait_url} alt="" loading="lazy" /> : (name || ownerLabel).charAt(0).toUpperCase()}
      </span>
      <span className="dsc-card__id">
        <span className={`dsc-card__name${name ? '' : ' dsc-card__name--empty'}`} title={name || undefined}>{name || 'Sem nome'}</span>
        <span className="dsc-card__line">{[subrace?.name ?? race?.name ?? s.race, cls === 'Sem classe' ? null : cls].filter(Boolean).join(' · ') || 'sem raça e classe'}</span>
        <span className="dsc-card__player" title={`Jogador: ${ownerLabel}`}>{ownerLabel}</span>
      </span>
      <span className="dsc-card__level" title={`Nível ${s.level}`}><b>{s.level}</b><small>nível</small></span>
      <div className="sheet-card__bars"><CardStats sheet={s} /></div>
    </button>
  )
}

/** PV, CA, iniciativa e deslocamento (as colunas calculadas que a ficha grava) e as condições. */
function CardStats({ sheet: s }: { sheet: DndCharacterSheet }) {
  const max = Math.max(1, s.hp_max)
  const hp = Math.max(0, Math.min(max, s.hp_current))
  const pct = (hp / max) * 100
  const conditions = s.conditions ?? []
  return (
    <>
      <div className="sheet-card__bar sheet-card__bar--vitality" data-tier={hp === 0 ? 'down' : pct <= 25 ? 'low' : pct <= 50 ? 'hurt' : 'ok'}>
        <div className="sheet-card__bar-top">
          <span className="sheet-card__bar-sigla">PV{s.hp_temp ? ` · +${s.hp_temp} temp.` : ''}</span>
          <span key={`${hp}/${max}`} className="sheet-card__bar-values anim-bump">{hp} / {max}</span>
        </div>
        <div className="sheet-card__bar-track"><div className="sheet-card__bar-fill" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="dsc-stats">
        <span className="dsc-stat" title="Classe de Armadura"><b>{s.armor_class}</b><small>CA</small></span>
        <span className="dsc-stat" title="Iniciativa"><b>{s.initiative_bonus >= 0 ? '+' : ''}{s.initiative_bonus}</b><small>Iniciativa</small></span>
        <span className="dsc-stat" title="Deslocamento"><b>{formatMeters(s.speed).replace(/ m$/, '')}<i>m</i></b><small>Desloc.</small></span>
      </div>
      {(s.concentrating_on || conditions.length > 0 || (s.exhaustion ?? 0) > 0 || s.hp_current === 0) && (
        <div className="dsc-tags">
          {s.concentrating_on && <span className="dsc-tag dsc-tag--accent" title={`Concentrando em ${s.concentrating_on}`}>Concentrando</span>}
          {conditions.length > 0 && <span className="dsc-tag dsc-tag--bad" title={`${conditions.length} condição(ões)`}>{conditions.length} cond.</span>}
          {(s.exhaustion ?? 0) > 0 && <span className="dsc-tag dsc-tag--bad">Exaustão {s.exhaustion}</span>}
          {s.hp_current === 0 && <span className="dsc-tag dsc-tag--bad">Caído</span>}
        </div>
      )}
    </>
  )
}
