import { useEffect, useRef, useState } from 'react'
import type { DndCharacterInventoryItem } from '../../../../shared/types'
import { SHIELD, WEAPONS, getArmor } from '../catalog'
import { formatKg } from '../model/format'
import { itemTitle } from '../model/sheetModel'
import { INVENTORY_GROUP_LABEL, INVENTORY_GROUP_ORDER, filterInventory, inventoryGroup, moveItemTo, type InventoryGroup } from '../model/organize'
import { NumberField } from './DndControls'
import { EditBox, EditField } from './DndCardTools'
import './DndInventoryPanel.css'

// ────────────────────────────────────────────────────────
// Aba Inventário: "Equipado" (armadura, escudo e armas na mão) à esquerda e
// "Na mochila" (o resto, em grupos por tipo) à direita. O tipo do item é
// marcado por uma faixa colorida, sem ícones. Quem guarda no banco é a aba
// (DndInventarioTab); aqui só se desenha e se chama de volta.
// ────────────────────────────────────────────────────────

type Item = DndCharacterInventoryItem

export interface ItemPatch { name?: string; weight?: number; notes?: string }

export interface InventoryPanelProps {
  items:        readonly Item[]
  readOnly:     boolean
  busy:         string | null
  isNew:        (id: string) => boolean
  armorClass:   number
  onEquip:      (item: Item, equipped: boolean) => void | Promise<void>
  onQuantity:   (item: Item, quantity: number) => void | Promise<void>
  onPatch:      (item: Item, patch: ItemPatch) => void | Promise<void>
  /** Recebe o botão clicado: a linha sai animada a partir dele. */
  onRemove:     (item: Item, from: Element) => void | Promise<void>
  /** A lista inteira na ordem nova (a aba grava só o que mudou). */
  onOrder:      (next: Item[]) => void
  addName:      string
  setAddName:   (v: string) => void
  addNotes:     string
  setAddNotes:  (v: string) => void
  onAdd:        () => void | Promise<void>
  onOpenBook:   () => void
}

const NOTES_MAX = 4000

/** A etiqueta curta (CA 16, 1d8 cortante...) fica nas notas, separada por " · ". */
function noteTags(notes: string): string[] {
  if (!notes || notes.length > 90 || notes.includes('\n')) return []
  return notes.split(' · ').map((t) => t.trim()).filter(Boolean)
}

const isWeapon = (i: Item) => !!i.catalog_entry_key && WEAPONS.some((w) => w.key === i.catalog_entry_key)
const isShield = (i: Item) => i.catalog_entry_key === SHIELD.key
const isArmor = (i: Item) => !!i.catalog_entry_key && !!getArmor(i.catalog_entry_key)
const canEquip = (i: Item) => isArmor(i) || isShield(i) || isWeapon(i)
const nameOf = (i: Item) => i.name.trim() || itemTitle(i.name, i.catalog_entry_key)

export function DndInventoryPanel(p: InventoryPanelProps) {
  const { items, readOnly, busy } = p
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const equipped = items.filter((i) => i.equipped)
  const armor = equipped.find(isArmor)
  const shield = equipped.find(isShield)
  const weapons = equipped.filter(isWeapon)
  const bag = items.filter((i) => !i.equipped)
  const shown = filterInventory(bag, query, '')
  const showSearch = bag.length > 6

  // abrir "+ Item próprio" leva o cursor para o nome
  const nameRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!adding) return
    const id = window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 180)
    return () => window.clearTimeout(id)
  }, [adding])

  const toggleOpen = (id: string) => { setOpenId((cur) => (cur === id ? null : id)); setEditing(null) }

  /** Sobe ou desce o item entre os do mesmo tipo que estão na mochila. */
  const moveInGroup = (item: Item, delta: -1 | 1) => {
    const g = inventoryGroup(item)
    const mates = bag.filter((i) => inventoryGroup(i) === g)
    const neighbor = mates[mates.findIndex((i) => i.id === item.id) + delta]
    if (!neighbor) return
    p.onOrder(moveItemTo(items, item.id, items.findIndex((i) => i.id === neighbor.id)))
  }

  const acParts = [armor && `${nameOf(armor)} ${getArmor(armor.catalog_entry_key ?? '')?.baseAc ?? ''}`.trim(), shield && `Escudo +${SHIELD.acBonus}`].filter(Boolean)

  const slot = (label: string, item: Item | undefined, emptyText: string) => (
    <>
      <div className="dip-slotlab">{label}</div>
      {item ? (
        <div className={`dip-slot g-${inventoryGroup(item)}`} data-item={item.id}>
          <button type="button" className="dip-slot__main" onClick={() => toggleOpen(item.id)} aria-expanded={openId === item.id}>
            <span className="dip-slot__name">{nameOf(item)}</span>
            <small>{slotSub(item)}</small>
          </button>
          {!readOnly && <button type="button" className="dip-btn dip-btn--sm" disabled={busy === item.id} onClick={() => void p.onEquip(item, false)}>Tirar</button>}
        </div>
      ) : (
        <div className="dip-slot is-empty"><span className="dip-slot__name">Vazio</span><small>{emptyText}</small></div>
      )}
      {item && openId === item.id && <Detail {...detailProps(item)} />}
    </>
  )

  function slotSub(i: Item): string {
    const a = getArmor(i.catalog_entry_key ?? '')
    if (a) return `CA ${a.baseAc}`
    if (isShield(i)) return `+${SHIELD.acBonus} na CA`
    const w = WEAPONS.find((x) => x.key === i.catalog_entry_key)
    if (w?.damage) return `${w.damage}${w.damageType ? ` ${w.damageType}` : ''}`
    return noteTags(i.notes).slice(0, 2).join(' · ') || INVENTORY_GROUP_LABEL[inventoryGroup(i)]
  }

  function detailProps(i: Item) {
    return { item: i, readOnly, busy: busy === i.id, editing: editing === i.id, moveInGroup, inBag: !i.equipped,
      onEdit: () => setEditing((e) => (e === i.id ? null : i.id)), onPatch: (patch: ItemPatch) => p.onPatch(i, patch),
      onQuantity: (n: number) => p.onQuantity(i, n), onRemove: (from: Element) => { void Promise.resolve(p.onRemove(i, from)); setOpenId(null); setEditing(null) } }
  }

  return (
    <section className="dsh-card dsh-wide dip">
      <div className="dip-grid">
        <div className="dip-eq">
          <div className="dsh-card__header"><h4 className="dsh-card__title">Equipado</h4></div>
          <div className="dip-ca">
            <span className="dip-ca__shield" aria-hidden="true">{p.armorClass}</span>
            <div>
              <span className="dip-ca__lab">Classe de armadura</span>
              <span className="dip-ca__sub">{acParts.length ? acParts.join(' + ') : 'Sem armadura nem escudo'}</span>
            </div>
          </div>
          {slot('Armadura', armor, 'Equipe uma armadura da mochila')}
          {slot('Escudo', shield, 'Equipe um escudo da mochila')}
          <div className="dip-slotlab">Armas</div>
          {weapons.map((w) => (
            <div key={w.id} data-item={w.id}>
              <div className={`dip-slot g-weapon`}>
                <button type="button" className="dip-slot__main" onClick={() => toggleOpen(w.id)} aria-expanded={openId === w.id}>
                  <span className="dip-slot__name">{nameOf(w)}</span>
                  <small>{slotSub(w)}</small>
                </button>
                {!readOnly && <button type="button" className="dip-btn dip-btn--sm" disabled={busy === w.id} onClick={() => void p.onEquip(w, false)}>Tirar</button>}
              </div>
              {openId === w.id && <Detail {...detailProps(w)} />}
            </div>
          ))}
          {weapons.length < 2 && <div className="dip-slot is-empty"><span className="dip-slot__name">Vazio</span><small>Equipe uma arma da mochila</small></div>}
        </div>

        <div className="dip-bag">
          <div className="dsh-card__header">
            <h4 className="dsh-card__title">Na mochila</h4>
            <span className="dsh-badge">{bag.length}</span>
          </div>
          <div className="dip-bar">
            {showSearch && (
              <label className="dip-search">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Procurar item" aria-label="Procurar item" maxLength={80} />
              </label>
            )}
            {!readOnly && (
              <div className="dip-add">
                {bag.length > 1 && <button type="button" className="dip-btn" disabled={busy === 'order'} title="Põe os itens em ordem alfabética e guarda essa ordem" onClick={() => p.onOrder([...items].sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'pt-BR', { sensitivity: 'base' })))}>A–Z</button>}
                <button type="button" className={`dip-btn${adding ? ' is-on' : ''}`} aria-expanded={adding} onClick={() => setAdding((a) => !a)}>+ Item próprio</button>
                <button type="button" className="dip-btn dip-btn--primary" aria-haspopup="dialog" onClick={p.onOpenBook}>+ Do livro de itens</button>
              </div>
            )}
          </div>

          {!readOnly && (
            <div className={`dip-addwrap${adding ? ' is-open' : ''}`}>
              <div className="dip-addwrap__in">
                <div className="dsh-newattack dip-own">
                  <label className="dsh-field dsh-field--tile dsh-newattack__wide"><span className="dsh-label">Item próprio</span>
                    <input ref={nameRef} type="text" className="dsh-focus__input" value={p.addName} maxLength={160} placeholder="Nome do item"
                      onChange={(e) => p.setAddName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void p.onAdd() } }} /></label>
                  <label className="dsh-field dsh-field--tile dsh-newattack__wide"><span className="dsh-label">Descrição (opcional)</span>
                    <textarea className="dsh-input dsh-textarea dsh-textarea--sm" rows={2} value={p.addNotes} maxLength={NOTES_MAX} placeholder="O que o item faz, propriedades, dano, raridade..."
                      onChange={(e) => p.setAddNotes(e.target.value)} /></label>
                  <button type="button" className="dsh-newattack__add" onClick={() => void p.onAdd()} disabled={busy === 'new'}>+ Adicionar item</button>
                </div>
              </div>
            </div>
          )}

          {items.length === 0 && (
            <div className="dsh-noattack">
              <strong>Nenhum item ainda</strong>
              <span>{readOnly ? 'Este personagem ainda não tem itens.' : 'Abra o livro de itens e escolha um, ou escreva o nome de um item próprio.'}</span>
            </div>
          )}
          {items.length > 0 && bag.length === 0 && <p className="dip-none">A mochila está vazia: tudo está equipado.</p>}
          {bag.length > 0 && shown.length === 0 && <p className="dip-none">Nenhum item combina com a busca.</p>}

          {INVENTORY_GROUP_ORDER.map((g: InventoryGroup, gi) => {
            const list = shown.filter((i) => inventoryGroup(i) === g)
            if (list.length === 0) return null
            const total = list.reduce((s, i) => s + i.quantity * i.weight, 0)
            return (
              <div key={g} className={`dip-group g-${g}`} style={{ ['--g' as string]: gi }}>
                <h5 className="dip-group__title"><span>{INVENTORY_GROUP_LABEL[g]}</span><small>{list.length} · {formatKg(total)}</small></h5>
                <ul className="dip-list">
                  {list.map((i, ni) => {
                    const open = openId === i.id
                    const tags = noteTags(i.notes)
                    const armorData = getArmor(i.catalog_entry_key ?? '')
                    return (
                      <li key={i.id} data-item={i.id} style={{ ['--n' as string]: ni }} className={`dip-row${open ? ' is-open' : ''}${p.isNew(i.id) ? ' is-new' : ''}`}>
                        <div className="dip-row__line">
                          <button type="button" className="dip-row__name" aria-expanded={open} onClick={() => toggleOpen(i.id)}>
                            <span>{nameOf(i)}</span>
                            {armorData && <em className="dip-tag">CA {armorData.baseAc}</em>}
                            {isShield(i) && <em className="dip-tag">+{SHIELD.acBonus}</em>}
                          </button>
                          {readOnly
                            ? <span className="dip-qty">×{i.quantity}</span>
                            : (
                              <span className="dip-step" role="group" aria-label={`Quantidade de ${nameOf(i)}`}>
                                <button type="button" aria-label={`Menos um ${nameOf(i)}`} disabled={busy === i.id || i.quantity <= 1} onClick={() => void p.onQuantity(i, i.quantity - 1)}>−</button>
                                <b>{i.quantity}</b>
                                <button type="button" aria-label={`Mais um ${nameOf(i)}`} disabled={busy === i.id || i.quantity >= 9999} onClick={() => void p.onQuantity(i, i.quantity + 1)}>+</button>
                              </span>
                            )}
                          <span className="dip-kg">{formatKg(i.quantity * i.weight)}</span>
                          {!readOnly && canEquip(i)
                            ? <button type="button" className="dip-btn dip-btn--sm" disabled={busy === i.id} title="Armaduras e escudos equipados mudam a CA" onClick={() => void p.onEquip(i, true)}>Equipar</button>
                            : <span className="dip-btn-gap" />}
                        </div>
                        {open && !(tags.length === 0 && !i.notes && readOnly) && <Detail {...detailProps(i)} tags={tags} />}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

interface DetailProps {
  item:         Item
  readOnly:     boolean
  busy:         boolean
  editing:      boolean
  inBag:        boolean
  tags?:        string[]
  moveInGroup:  (item: Item, delta: -1 | 1) => void
  onEdit:       () => void
  onPatch:      (patch: ItemPatch) => void | Promise<void>
  onQuantity:   (n: number) => void | Promise<void>
  onRemove:     (from: Element) => void
}

/** O que abre embaixo de um item: a descrição, e (fora do modo leitura) editar, subir, descer e tirar da ficha. */
function Detail({ item, readOnly, busy, editing, inBag, tags, moveInGroup, onEdit, onPatch, onQuantity, onRemove }: DetailProps) {
  const t = tags ?? noteTags(item.notes)
  const lines = item.notes.split('\n').filter((l) => l.trim())
  return (
    <div className="dip-more">
      {t.length > 0
        ? <div className="dip-tags">{item.notes.split(' · ').map((n) => <span key={n}>{n}</span>)}</div>
        : lines.length > 0 ? <div className="dip-desc">{lines.map((l, n) => <p key={n}>{l}</p>)}</div> : <p className="dip-empty">Sem descrição.</p>}
      {!readOnly && (
        <div className="dip-more__tools">
          <button type="button" className={`dip-btn dip-btn--sm${editing ? ' is-on' : ''}`} aria-pressed={editing} onClick={onEdit}>{editing ? 'Concluir' : 'Editar'}</button>
          {inBag && <button type="button" className="dip-btn dip-btn--sm" aria-label={`Subir ${nameOf(item)}`} disabled={busy} onClick={() => moveInGroup(item, -1)}>▲</button>}
          {inBag && <button type="button" className="dip-btn dip-btn--sm" aria-label={`Descer ${nameOf(item)}`} disabled={busy} onClick={() => moveInGroup(item, 1)}>▼</button>}
          <button type="button" className="dip-btn dip-btn--sm dip-btn--bad" disabled={busy} aria-label={`Excluir ${nameOf(item)}`} onClick={(e) => onRemove(e.currentTarget)}>Remover da ficha</button>
        </div>
      )}
      {editing && !readOnly && (
        <EditBox onDone={onEdit}>
          <EditField label="Nome" value={item.name} required max={160} wide onSave={(name) => void onPatch({ name })} />
          <label className="dsh-field dsh-field--tile"><span className="dsh-label">Quantidade</span>
            <NumberField value={item.quantity} min={1} max={9999} label={`Quantidade de ${item.name}`} disabled={busy} onChange={(n) => void onQuantity(n)} className="dsh-num--field" /></label>
          <label className="dsh-field dsh-field--tile"><span className="dsh-label">Peso (kg, cada)</span>
            <NumberField value={item.weight} min={0} max={99999} step={0.1} label={`Peso de ${item.name}`} disabled={busy} onChange={(n) => void onPatch({ weight: n })} className="dsh-num--field" /></label>
          <EditField label="Descrição" value={item.notes} multiline rows={3} max={NOTES_MAX}
            placeholder="O que faz, propriedades, dano, raridade... Use ' · ' para separar em etiquetas curtas." onSave={(notes) => void onPatch({ notes })} />
        </EditBox>
      )}
    </div>
  )
}
