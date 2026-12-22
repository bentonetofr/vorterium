import { useCallback, useEffect, useState } from 'react'
import {
  getOrCreateMyAltheriumSheet,
  getCampaignAltheriumSheets,
  subscribeToCampaignAltheriumSheets,
  getAltheriumDomains,
  setAltheriumDomainPoints,
  updateAltheriumSheet,
  uploadAltheriumPortrait,
  removeAltheriumPortrait,
  getAltheriumInventory,
  addAltheriumInventoryItem,
  addAltheriumCustomInventoryItem,
  updateAltheriumCustomInventoryItem,
  updateAltheriumInventoryItem,
  removeAltheriumInventoryItem,
  getAltheriumRunes,
  createAltheriumRune,
  updateAltheriumRune,
  deleteAltheriumRune,
  type AltheriumCustomItemInput,
  type AltheriumRuneInput,
  type AltheriumSheetUpdate,
} from '../services/altheriumSheetService'
import { AltheriumSheetForm } from './AltheriumSheetForm'
import { NpcSection } from '../../components/NpcSection'
import { raizLabel } from '../constants/altherium'
import { cardsMax } from '../utils/altheriumCalculations'
import { planEquipPiece, planTrimWorn, planUnequipPiece, type InventoryPatch } from '../utils/altheriumArmor'
import type { BodyZone } from './AltheriumBodyDiagram'
import type {
  AltheriumSheet,
  AltheriumDomainPoints,
  AltheriumInventoryItem,
  AltheriumRune,
  AltheriumSheetWithProfile,
} from '../../../../shared/types'
import { AltheriumSceneBar } from './AltheriumSceneBar'
import { QteSheetButton } from '../../../qte/QteSetup'
import '../../components/SheetPanel.css'
import './AltheriumSheet.css'
import { Loader } from '../../../../shared/components/Loader'
import { FloatingWindow } from '../../../../shared/components/floating/FloatingWindow'
import { FloatingProvider, useFloatingStore, useOpenIds } from '../../../../shared/components/floating/FloatingProvider'

interface AltheriumSheetPanelProps {
  campaignId: string
  userRole:   'master' | 'player'
}

export function AltheriumSheetPanel({ campaignId, userRole }: AltheriumSheetPanelProps) {
  return (
    <FloatingProvider scope={campaignId}>
    <section className="sheet-panel">
      <header className="sheet-panel__header qte-header-row">
        <div className="sheet-panel__title-row">
          <span className="sheet-panel__icon" aria-hidden="true">✦</span>
          <h3 className="sheet-panel__title">Ficha Altherium</h3>
        </div>
        {/* Cena a dois: o mestre organiza daqui, sem precisar abrir uma ficha. */}
        {userRole === 'master' && <QteSheetButton ownerId="" impulso={0} />}
      </header>

      <div className="sheet-panel__body">
        {userRole === 'master' && <AltheriumSceneBar campaignId={campaignId} />}
        {userRole === 'player'
          ? <PlayerAltheriumView campaignId={campaignId} />
          : <MasterAltheriumView campaignId={campaignId} />
        }
        <NpcSection<AltheriumSheet>
          table="altherium_character_sheets"
          campaignId={campaignId}
          userRole={userRole}
          floating
          summary={(s) => ({
            line:     `${s.raiz ? raizLabel(s.raiz) ?? '-' : 'Sem raiz'} · Nv ${s.level}`,
            portrait: s.portrait_url,
            bars: (
              <>
                <SummaryBar sigla="PV" tone="vitality" current={s.vitality_current} max={s.vitality_max} />
                <SummaryBar sigla="PE" tone="mystic" current={s.equilibrio_current} max={s.equilibrio_max} />
              </>
            ),
          })}
          renderSheet={(s, { readOnly, onUpdated }) => (
            <SheetEditor sheet={s} ownerName="NPC" readOnly={readOnly} onSheetUpdated={onUpdated} />
          )}
        />
      </div>
    </section>
    </FloatingProvider>
  )
}

// ────────────────────────────────────────────────────────
// Edição de uma ficha (compartilhada entre jogador e mestre)
// ────────────────────────────────────────────────────────

interface SheetEditorProps {
  sheet:      AltheriumSheet
  ownerName?: string
  /** NPC aberto por um jogador: mostra tudo e não salva nada. */
  readOnly?:  boolean
  onSheetUpdated: (sheet: AltheriumSheet) => void
}

export function SheetEditor({ sheet, ownerName, readOnly = false, onSheetUpdated }: SheetEditorProps) {
  const [domains, setDomains]         = useState<AltheriumDomainPoints[]>([])
  const [inventory, setInventory]     = useState<AltheriumInventoryItem[]>([])
  const [runes, setRunes]             = useState<AltheriumRune[]>([])
  const [saveError, setSaveError]     = useState<string | null>(null)
  const [portraitBusy, setPortraitBusy] = useState(false)

  const loadDomains = useCallback(() => {
    getAltheriumDomains(sheet.id).then(setDomains).catch(() => { /* domínios só não aparecem */ })
  }, [sheet.id])

  const loadInventory = useCallback(() => {
    getAltheriumInventory(sheet.id).then(setInventory).catch(() => { /* inventário só não aparece */ })
  }, [sheet.id])

  const loadRunes = useCallback(() => {
    getAltheriumRunes(sheet.id).then(setRunes).catch(() => { /* runas só não aparecem */ })
  }, [sheet.id])

  useEffect(() => { loadDomains() }, [loadDomains])
  useEffect(() => { loadInventory() }, [loadInventory])
  useEffect(() => { loadRunes() }, [loadRunes])

  // Salvamento automático do formulário: não trava a ficha enquanto salva
  // e relança o erro pro formulário marcar "Erro ao salvar".
  async function handleSave(data: AltheriumSheetUpdate) {
    if (readOnly) return
    setSaveError(null)
    try {
      onSheetUpdated(await updateAltheriumSheet(sheet.id, data))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar a ficha.')
      throw err
    }
  }

  async function handleDomainChange(domain: string, points: number, bonusDie = false, noAutoDisadvantage = false) {
    setSaveError(null)
    try {
      await setAltheriumDomainPoints(sheet.id, domain, points, bonusDie, noAutoDisadvantage)
      loadDomains()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar o domínio.')
    }
  }

  async function handlePortraitChange(file: File) {
    setSaveError(null)
    setPortraitBusy(true)
    try {
      onSheetUpdated(await uploadAltheriumPortrait(sheet.id, file))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível atualizar o retrato.')
    } finally {
      setPortraitBusy(false)
    }
  }

  async function handlePortraitRemove() {
    setSaveError(null)
    setPortraitBusy(true)
    try {
      onSheetUpdated(await removeAltheriumPortrait(sheet.id))
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível remover o retrato.')
    } finally {
      setPortraitBusy(false)
    }
  }

  async function handleInventoryAdd(itemType: AltheriumInventoryItem['item_type'], itemId: string) {
    setSaveError(null)
    try {
      await addAltheriumInventoryItem(sheet.id, itemType, itemId)
      loadInventory()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível adicionar o item.')
    }
  }

  // Criar/editar item personalizado deixam o erro subir: a janela mostra
  // a mensagem e continua aberta, sem perder o que foi digitado.
  async function handleInventoryAddCustom(input: AltheriumCustomItemInput) {
    await addAltheriumCustomInventoryItem(sheet.id, input)
    loadInventory()
  }

  async function handleInventoryUpdateCustom(item: AltheriumInventoryItem, input: AltheriumCustomItemInput) {
    await updateAltheriumCustomInventoryItem(item, input)
    loadInventory()
  }

  async function handleInventoryUpdateQuantity(id: string, quantity: number) {
    setSaveError(null)
    try {
      // Menos unidades que peças no corpo: as que sobram saem das partes.
      const row = inventory.find((i) => i.id === id)
      const trim = row ? planTrimWorn(row, quantity) : null
      await updateAltheriumInventoryItem(id, { quantity, ...(trim ?? {}) })
      loadInventory()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível atualizar o item.')
    }
  }

  async function handleInventoryRemove(id: string) {
    setSaveError(null)
    try {
      await removeAltheriumInventoryItem(id)
      loadInventory()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível remover o item.')
    }
  }

  /** Integridade e Reforços (Ofício e combate). Deixa o erro subir pra quem chamou mostrar. */
  async function handleInventoryPatch(id: string, patch: InventoryPatch) {
    await updateAltheriumInventoryItem(id, patch)
    loadInventory()
  }

  /** Item feito com receita: entra como personalizado, com os materiais guardados pra desmontar. */
  async function handleInventoryCraft(input: AltheriumCustomItemInput, materials: Record<string, number>) {
    await addAltheriumCustomInventoryItem(sheet.id, input, materials)
    loadInventory()
  }

  /**
   * Equipar/tirar. Armadura vai peça por peça numa parte do corpo (cada uma
   * com a própria Integridade); escudo é um liga/desliga que cobre tudo.
   */
  async function handleInventoryEquip(item: AltheriumInventoryItem, action: 'equip' | 'unequip', zone: BodyZone | null) {
    setSaveError(null)
    try {
      if (item.item_type === 'armadura') {
        if (!zone) return
        const plan = action === 'equip' ? planEquipPiece(inventory, item, zone) : planUnequipPiece(item, zone)
        if (typeof plan === 'string') { setSaveError(plan); return }
        for (const { id, patch } of plan) await updateAltheriumInventoryItem(id, patch)
      } else {
        await updateAltheriumInventoryItem(item.id, { equipped: action === 'equip', equipped_zone: null })
      }
      loadInventory()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível atualizar o equipamento.')
    }
  }

  // Criar/editar deixam o erro subir: o editor da runa mostra a mensagem
  // e continua aberto, sem perder o que foi digitado.
  async function handleRuneCreate(input: AltheriumRuneInput, image: File | null) {
    await createAltheriumRune(sheet.id, input, image)
    loadRunes()
  }

  async function handleRuneUpdate(rune: AltheriumRune, input: AltheriumRuneInput, image: File | null | undefined) {
    await updateAltheriumRune(rune, input, image)
    loadRunes()
  }

  async function handleRuneDelete(rune: AltheriumRune) {
    setSaveError(null)
    try {
      await deleteAltheriumRune(rune)
      loadRunes()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível excluir a runa.')
    }
  }

  return (
    <AltheriumSheetForm
      key={sheet.id}
      sheet={sheet}
      domains={domains}
      inventory={inventory}
      ownerName={ownerName}
      onSave={handleSave}
      onDomainChange={handleDomainChange}
      onPortraitChange={handlePortraitChange}
      onPortraitRemove={handlePortraitRemove}
      portraitBusy={portraitBusy}
      onInventoryAdd={handleInventoryAdd}
      onInventoryUpdateQuantity={handleInventoryUpdateQuantity}
      onInventoryRemove={handleInventoryRemove}
      onInventoryEquip={handleInventoryEquip}
      onInventoryAddCustom={handleInventoryAddCustom}
      onInventoryUpdateCustom={handleInventoryUpdateCustom}
      onInventoryPatch={handleInventoryPatch}
      onInventoryCraft={handleInventoryCraft}
      runes={runes}
      onRuneCreate={handleRuneCreate}
      onRuneUpdate={handleRuneUpdate}
      onRuneDelete={handleRuneDelete}
      saveError={saveError}
    />
  )
}

// ────────────────────────────────────────────────────────
// Jogador — própria ficha
// ────────────────────────────────────────────────────────

function PlayerAltheriumView({ campaignId }: { campaignId: string }) {
  const [sheet, setSheet]     = useState<AltheriumSheet | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const data = await getOrCreateMyAltheriumSheet(campaignId)
        if (cancelled) return
        setSheet(data)
        setError(null)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Não foi possível carregar a ficha.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [campaignId])

  // O mestre pode mexer na ficha pelo painel dele (Achados, Descanso, Fome...): a mudança chega ao vivo.
  const sheetId = sheet?.id
  useEffect(() => {
    if (!sheetId) return
    return subscribeToCampaignAltheriumSheets(
      campaignId,
      (updated) => { if (updated.id === sheetId) setSheet((prev) => (prev ? { ...prev, ...updated } : prev)) },
      () => { /* lista de fichas: não interessa aqui */ },
    )
  }, [campaignId, sheetId])

  if (loading) {
    return (
      <div className="sheet-loading">
        <Loader small />
      </div>
    )
  }

  if (error) return <div className="sheet-feedback sheet-feedback--error" role="alert">{error}</div>
  if (!sheet) return null

  return <SheetEditor sheet={sheet} onSheetUpdated={setSheet} />
}

// ────────────────────────────────────────────────────────
// Mestre — cards de resumo + a ficha de cada jogador em janelas flutuantes
// (arrastam, recolhem e minimizam; várias ao mesmo tempo), como na DaggerHeart
// ────────────────────────────────────────────────────────

const WIN = 'alt:'

function MasterAltheriumView({ campaignId }: { campaignId: string }) {
  const [sheets, setSheets]     = useState<AltheriumSheetWithProfile[]>([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const fw = useFloatingStore()
  const openIds = useOpenIds(WIN)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await getCampaignAltheriumSheets(campaignId)
      setSheets(data)
      setError(null)
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Não foi possível carregar as fichas.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [campaignId])

  useEffect(() => { load() }, [load])

  useEffect(() => subscribeToCampaignAltheriumSheets(
    campaignId,
    (updated) => setSheets((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))),
    () => { void load(true) },
  ), [campaignId, load])

  function handleSheetUpdated(updated: AltheriumSheet) {
    setSheets((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)))
  }

  // uma ficha que sumiu leva a janela junto (só depois de carregar, para não fechar o que foi lembrado)
  useEffect(() => {
    if (loading) return
    for (const wid of openIds) if (!sheets.some((s) => `${WIN}${s.id}` === wid)) fw.close(wid)
  }, [loading, sheets, openIds, fw])

  if (loading) {
    return (
      <div className="sheet-loading">
        <Loader small />
      </div>
    )
  }

  if (error) return <div className="sheet-feedback sheet-feedback--error" role="alert">{error}</div>

  if (sheets.length === 0) {
    return <p className="sheet-empty">Nenhum jogador criou ficha de Altherium ainda.</p>
  }

  return (
    <div className="sheets-list-wrapper">
      <div className="sheets-cards anim-stagger">
        {sheets.map((s) => {
          const raizName = s.raiz ? raizLabel(s.raiz) ?? '-' : 'Sem raiz'
          // profile vem null quando o dono não é mais membro da campanha
          // (RLS de profiles exige co-membro atual) — a ficha continua existindo.
          const ownerLabel = s.profile?.display_name ?? 'Jogador removido'
          return (
            <button
              key={s.id}
              className={`sheet-card ${openIds.includes(`${WIN}${s.id}`) ? 'sheet-card--active' : ''}`}
              onClick={() => fw.open(`${WIN}${s.id}`)}
              aria-pressed={openIds.includes(`${WIN}${s.id}`)}
            >
              <div className="sheet-card__top">
                <span className="sheet-card__avatar" aria-hidden={s.portrait_url ? undefined : true}>
                  {s.portrait_url
                    ? <img src={s.portrait_url} alt="" loading="lazy" />
                    : ownerLabel.charAt(0).toUpperCase()
                  }
                </span>
                <span className="sheet-card__player">{ownerLabel}</span>
              </div>

              <span className="sheet-card__char">
                {s.character_name
                  ? <><strong>{s.character_name}</strong>{` · ${raizName} · Nv ${s.level}`}</>
                  : `Sem nome · ${raizName} · Nv ${s.level}`
                }
              </span>

              <div className="sheet-card__bars">
                <SummaryBar sigla="PV" tone="vitality" current={s.vitality_current} max={s.vitality_max} />
                <SummaryBar sigla="PE" tone="mystic" current={s.equilibrio_current} max={s.equilibrio_max} />
                {s.raiz === 'berserker' && (
                  <SummaryBar sigla="FV" tone="resource" current={s.fv_current} max={s.fv_max} />
                )}
                {s.raiz === 'runaskin' && (
                  <SummaryBar sigla="PR" tone="resource" current={s.pr_current} max={s.pr_max} />
                )}
                {s.raiz === 'pilar' && (
                  <SummaryBar sigla="Cartas" tone="resource" current={s.cards_current} max={cardsMax(s)} />
                )}
              </div>
            </button>
          )
        })}
      </div>

      {openIds.map((wid) => {
        const live = sheets.find((x) => `${WIN}${x.id}` === wid)
        if (!live) return null
        return <PlayerWindow key={wid} winId={wid} live={live} onSheetUpdated={handleSheetUpdated} />
      })}
      {openIds.length === 0 && (
        <p className="sheet-empty sheet-empty--hint">
          Clique num jogador para abrir a ficha numa janela. Dá para arrastar, recolher e abrir várias ao mesmo tempo.
        </p>
      )}
    </div>
  )
}

/**
 * A ficha de um jogador numa janela do mestre. A janela guarda uma cópia tirada ao abrir: os cards acompanham o Realtime, mas o
 * editor só muda com os saves do próprio mestre. Se o jogador salvar nesse meio tempo, aparece um aviso pra recarregar em vez de
 * trocar a ficha por baixo das edições do mestre.
 */
function PlayerWindow({ winId, live, onSheetUpdated }: {
  winId: string; live: AltheriumSheetWithProfile; onSheetUpdated: (s: AltheriumSheet) => void
}) {
  const [snap, setSnap] = useState<AltheriumSheetWithProfile>(live)
  const outdated = Date.parse(live.updated_at) > Date.parse(snap.updated_at)
  const owner = live.profile?.display_name ?? 'Jogador removido'
  const name = live.character_name?.trim() || 'Sem nome'
  const raizName = live.raiz ? raizLabel(live.raiz) ?? '-' : 'Sem raiz'
  return (
    <FloatingWindow
      id={winId} title={name} subtitle={`${raizName} · Nv ${live.level} · ${owner}`}
      avatar={live.portrait_url ? <img src={live.portrait_url} alt="" /> : name.charAt(0).toUpperCase()}
      badge={`PV ${live.vitality_current}/${live.vitality_max}`}
      mini={<div className="alt-minibars"><span>PV {live.vitality_current}/{live.vitality_max}</span><span>PE {live.equilibrio_current}/{live.equilibrio_max}</span></div>}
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

// ────────────────────────────────────────────────────────
// Barrinha dos cards de resumo — só leitura, acompanha o Realtime.
// ────────────────────────────────────────────────────────

interface SummaryBarProps {
  sigla:   string
  tone:    'vitality' | 'mystic' | 'resource'
  current: number
  max:     number | null
}

function SummaryBar({ sigla, tone, current, max }: SummaryBarProps) {
  const pct = max && max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0
  return (
    <div className={`sheet-card__bar sheet-card__bar--${tone}`}>
      <div className="sheet-card__bar-top">
        <span className="sheet-card__bar-sigla">{sigla}</span>
        <span key={`${current}/${max}`} className="sheet-card__bar-values anim-bump">{current} / {max ?? '-'}</span>
      </div>
      <div className="sheet-card__bar-track">
        <div className="sheet-card__bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
