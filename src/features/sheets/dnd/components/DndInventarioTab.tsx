import { useState } from 'react'
import { Presence } from '../../../../shared/components/Presence'
import type { DndCharacterInventoryItem } from '../../../../shared/types'
import { SHIELD, getArmor } from '../catalog'
import { type BookItem } from '../catalog/itemBook'
import { coinsInGold, formatKg, inventoryWeightKg } from '../model/format'
import { INVENTORY_GROUP_LABEL, INVENTORY_GROUP_ORDER, inventoryGroup, orderChanges, withOrder } from '../model/organize'
import { createDndInventoryItem, deleteDndInventoryItem, reorderDndInventory, updateDndInventoryItem } from '../services/dndSheetService'
import { DerivedField, NumberField } from './DndControls'
import { DndItemBrowser } from './DndItemBrowser'
import { DndInventoryPanel, type ItemPatch } from './DndInventoryPanel'
import { Bump, StatusPill } from './DndVisuals'
import type { SheetCtx } from './sheetContext'
import { leaveThen, useFreshKeys } from './motion'
import './DndInventoryPanel.css'

// ────────────────────────────────────────────────────────
// Aba Inventário: moedas e carga em cima; embaixo "Equipado" e "Na mochila"
// (DndInventoryPanel). Itens do catálogo e próprios (quantidade, peso,
// equipado). Armadura e escudo equipados mudam a CA sozinhos (uma armadura
// por vez). Pesos em kg, como no livro brasileiro.
// ────────────────────────────────────────────────────────

/** Tamanho máximo da descrição de um item. */
const NOTES_MAX = 4000

export function DndInventarioTab({ ctx }: { ctx: SheetCtx }) {
  const { form, set, derived, data, sheet, readOnly, report, prof } = ctx
  const [customName, setCustomName] = useState('')
  const [customNotes, setCustomNotes] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [bookOpen, setBookOpen] = useState(false)

  const items = data.details.inventory
  const capacity = derived.carryCapacity
  // peso carregado: a soma dos itens, ou o digitado (Automatizar > Peso carregado em manual)
  const manualCarried = form.carried_kg !== null
  const carried = form.carried_kg ?? inventoryWeightKg(items)
  const over = carried > capacity
  const owned = new Map<string, number>()
  for (const i of items) if (i.catalog_entry_key) owned.set(i.catalog_entry_key, (owned.get(i.catalog_entry_key) ?? 0) + i.quantity)

  async function run(key: string, job: () => Promise<void>) {
    setBusy(key)
    report(null)
    try { await job() } catch (err) { report(err instanceof Error ? err.message : 'Algo deu errado. Tente de novo.') } finally { setBusy(null) }
  }

  const replace = (saved: DndCharacterInventoryItem) => data.setDetails((d) => ({ ...d, inventory: d.inventory.map((i) => (i.id === saved.id ? saved : i)) }))

  const addItem = () => run('new', async () => {
    const name = customName.trim()
    if (!name) { report('Escreva o nome do item, ou abra o livro de itens para escolher um do catálogo.'); return }
    const saved = await createDndInventoryItem(sheet.id, {
      name, quantity: 1, weight: 0, equipped: false, notes: customNotes.trim().slice(0, NOTES_MAX), catalog_entry_key: null, sort_order: items.length,
    })
    data.setDetails((d) => ({ ...d, inventory: [...d.inventory, saved] }))
    setCustomName('')
    setCustomNotes('')
  })

  /** Do livro: item novo entra com 1; se já tem, soma 1 na quantidade. */
  const addFromBook = (it: BookItem) => run(it.key, async () => {
    const existing = items.find((i) => i.catalog_entry_key === it.key)
    if (existing) { replace(await updateDndInventoryItem(existing.id, { quantity: Math.min(9999, existing.quantity + 1) })); return }
    const saved = await createDndInventoryItem(sheet.id, {
      name: it.name, quantity: 1, weight: it.weight, equipped: false, notes: it.note, catalog_entry_key: it.key, sort_order: items.length,
    })
    data.setDetails((d) => ({ ...d, inventory: [...d.inventory, saved] }))
  })

  const setEquipped = (item: DndCharacterInventoryItem, equipped: boolean) => run(item.id, async () => {
    // uma armadura (e um escudo) por vez: ao vestir uma, as outras do mesmo tipo saem
    if (equipped && item.catalog_entry_key) {
      const isShield = item.catalog_entry_key === SHIELD.key
      const isArmor = !!getArmor(item.catalog_entry_key)
      if (isShield || isArmor) {
        const others = items.filter((i) => i.id !== item.id && i.equipped && i.catalog_entry_key
          && (isShield ? i.catalog_entry_key === SHIELD.key : !!getArmor(i.catalog_entry_key)))
        for (const o of others) replace(await updateDndInventoryItem(o.id, { equipped: false }))
      }
    }
    replace(await updateDndInventoryItem(item.id, { equipped }))
  })

  const setQuantity = (item: DndCharacterInventoryItem, quantity: number) => run(item.id, async () => { replace(await updateDndInventoryItem(item.id, { quantity })) })

  const patchItem = (item: DndCharacterInventoryItem, patch: ItemPatch) => run(item.id, async () => {
    const clean: ItemPatch = { ...patch }
    if (clean.notes !== undefined) clean.notes = clean.notes.trim().slice(0, NOTES_MAX)
    replace(await updateDndInventoryItem(item.id, clean))
  })

  const removeItem = (item: DndCharacterInventoryItem, from: Element) => run(item.id, () => leaveThen(from, () => deleteDndInventoryItem(item.id),
    () => data.setDetails((d) => ({ ...d, inventory: d.inventory.filter((i) => i.id !== item.id) }))))
  const isNew = useFreshKeys(items.map((i) => i.id))

  /** Põe a lista na ordem nova na tela na hora e grava só o que mudou de posição. */
  const applyOrder = (next: DndCharacterInventoryItem[]) => {
    const changes = orderChanges(next)
    if (changes.length === 0) return
    data.setDetails((d) => ({ ...d, inventory: withOrder(next) }))
    void run('order', () => reorderDndInventory(changes))
  }

  // a barra de carga em fatias por tipo (com o peso digitado à mão, não dá para dividir: uma barra só)
  const byGroup = INVENTORY_GROUP_ORDER
    .map((g) => ({ g, kg: items.filter((i) => inventoryGroup(i) === g).reduce((s, i) => s + i.quantity * i.weight, 0) }))
    .filter((x) => x.kg > 0)
  const scale = Math.max(capacity, carried, 1)

  return (
    <div className="dsh-tab dsh-cols dsh-cols--even anim-tab-panel">
      <section className="dsh-card dsh-wide dip-top">
        <div className="dip-top__col">
          <div className="dsh-card__header">
            <h4 className="dsh-card__title">Moedas</h4>
            <span className="dsh-badge" title="Tudo convertido em peças de ouro">≈ <Bump value={coinsInGold({ cp: form.coin_cp, sp: form.coin_sp, ep: form.coin_ep, gp: form.coin_gp, pp: form.coin_pp }).toLocaleString('pt-BR')} /> po</span>
          </div>
          <div className="dsh-coins">
            {([['coin_cp', 'Cobre', 'pc', 'cp'], ['coin_sp', 'Prata', 'pp', 'sp'], ['coin_ep', 'Electro', 'pe', 'ep'], ['coin_gp', 'Ouro', 'po', 'gp'], ['coin_pp', 'Platina', 'pl', 'pt']] as const).map(([k, label, abbr, metal]) => (
              <label key={k} className={`dsh-coin dsh-coin--${metal}`} title={`${label} (${abbr})`}>
                <span className="dsh-coin__disc" aria-hidden="true">{abbr}</span>
                <span className="dsh-coin__label">{label}</span>
                <NumberField value={form[k]} onChange={(n) => set(k, n)} min={0} max={99999999} label={`${label} (${abbr})`} disabled={readOnly} className="dsh-coin__num" />
              </label>
            ))}
          </div>
        </div>

        <div className="dip-top__col">
          <div className="dsh-card__header">
            <h4 className="dsh-card__title">Carga</h4>
            <span className={`dsh-badge${over ? ' dsh-badge--bad' : ''}`}>{formatKg(carried)} / {formatKg(capacity)}</span>
          </div>
          <div className={`dip-bar-load${over ? ' is-over' : ''}${manualCarried ? ' is-single' : ''}`} role="progressbar" aria-label="Carga" aria-valuemin={0} aria-valuemax={Math.round(capacity)} aria-valuenow={Math.round(carried)}>
            {manualCarried
              ? <span style={{ width: `${Math.min(100, (carried / scale) * 100)}%` }} />
              : byGroup.map(({ g, kg }) => <span key={g} className={`g-${g}`} style={{ width: `${(kg / scale) * 100}%` }} />)}
          </div>
          {!manualCarried && byGroup.length > 0 && (
            <div className="dip-legend">
              {byGroup.map(({ g, kg }) => <span key={g} className={`g-${g}`}><i />{INVENTORY_GROUP_LABEL[g]} <b>{formatKg(kg)}</b></span>)}
            </div>
          )}
          <div className="dip-load-tiles">
            <div className={`dsh-loadtile${over ? ' is-over' : ''}`}>
              <span className="dsh-loadtile__label">Carregando</span>
              <span className="dsh-loadtile__value">{manualCarried && !readOnly
                ? <NumberField value={carried} min={0} max={99999} step={0.1} label="Peso carregado em kg" onChange={(n) => set('carried_kg', n)} className="dsh-loadtile__input" />
                : <Bump value={formatKg(carried)} />}</span>
            </div>
            <div className="dsh-loadtile" title="Força × 7,5 kg">
              <span className="dsh-loadtile__label">Capacidade</span>
              <span className="dsh-loadtile__value">
                <DerivedField ctx={ctx} field="carry_capacity" value={capacity} label="Capacidade de carga em kg" suffix=" kg" min={0} max={9999} step={0.5} className="dsh-derived--inline" />
              </span>
            </div>
            <div className={`dsh-loadtile${over ? ' is-over' : ''}`}>
              <span className="dsh-loadtile__label">{over ? 'Excesso' : 'Livre'}</span>
              <span className="dsh-loadtile__value">{formatKg(Math.abs(capacity - carried))}</span>
            </div>
          </div>
          {over && <StatusPill tone="bad" title="A mesa decide a penalidade">Sobrecarregado</StatusPill>}
        </div>
      </section>

      <DndInventoryPanel
        items={items} readOnly={readOnly} busy={busy} isNew={isNew} armorClass={derived.armorClass}
        onEquip={setEquipped} onQuantity={setQuantity} onPatch={patchItem} onRemove={removeItem} onOrder={applyOrder}
        addName={customName} setAddName={setCustomName} addNotes={customNotes} setAddNotes={setCustomNotes} onAdd={addItem}
        onOpenBook={() => setBookOpen(true)}
      />

      {!readOnly && (
        <Presence show={bookOpen}>{() => (
          <DndItemBrowser owned={owned} prof={{ weapons: prof.weapons, armor: prof.armor }} readOnly={readOnly} busy={busy}
            onAdd={(it) => void addFromBook(it)} onClose={() => setBookOpen(false)} />
        )}</Presence>
      )}
    </div>
  )
}
