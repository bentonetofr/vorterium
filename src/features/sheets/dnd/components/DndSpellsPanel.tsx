import { useEffect, useMemo, useRef, useState } from 'react'
import { Select } from '../../../../shared/components/Select'
import type { DndCharacterSpell } from '../../../../shared/types'
import type { SpellEntry } from '../catalog/types'
import { SPELL_SCHOOL_LABEL, SPELL_SCHOOLS, spellLevelLabel } from '../catalog/spellUtils'
import { Pips } from './DndControls'
import { Bump } from './DndVisuals'
import { EditBox, EditField } from './DndCardTools'
import { SpellBlocks, ownSpellSubtitle, spellSubtitle } from './DndSpellDetails'
import './DndSpellsPanel.css'

// ────────────────────────────────────────────────────────
// "Magias do personagem" como lista e painel: à esquerda as magias por nível (uma linha cada, com a bolinha de preparada), à direita
// a magia escolhida inteira (tempo, alcance, duração, componentes, texto, anotações e os botões). Num espaço estreito (celular) mostra
// um de cada vez: a lista e, ao tocar numa magia, o painel por cima, com um botão para voltar.
// ────────────────────────────────────────────────────────

export type SpellPatch = Partial<Pick<DndCharacterSpell, 'name' | 'spell_level' | 'prepared' | 'concentration' | 'ritual' | 'description' | 'catalog_key' | 'school' | 'casting_time' | 'spell_range' | 'duration' | 'class_key'>>

const LEVEL_OPTIONS = Array.from({ length: 10 }, (_, level) => ({ value: String(level), label: level === 0 ? 'Truque' : `${level}º nível` }))
const SCHOOL_OPTIONS = [{ value: '', label: 'Sem escola' }, ...SPELL_SCHOOLS.map((k) => ({ value: SPELL_SCHOOL_LABEL[k], label: SPELL_SCHOOL_LABEL[k] }))]

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const SCHOOL_KEY: Record<string, string> = {
  abjuracao: 'abj', conjuracao: 'con', adivinhacao: 'div', encantamento: 'enc', evocacao: 'evo', ilusao: 'ilu', necromancia: 'nec', transmutacao: 'tra',
}
/** A cor da escola (faixa da lista e cabeçalho do painel); escola vazia ou escrita à mão fora da lista fica neutra. */
const schoolKey = (label: string) => SCHOOL_KEY[fold(label.trim())] ?? 'none'

const FILTERS = [
  { id: 'todas', label: 'Todas' },
  { id: 'preparadas', label: 'Preparadas' },
  { id: 'concentracao', label: 'Concentração' },
  { id: 'rituais', label: 'Rituais' },
] as const
type FilterId = (typeof FILTERS)[number]['id']

export interface SpellsPanelProps {
  /** Já em ordem: por nível e, dentro dele, por nome. */
  spells: DndCharacterSpell[]
  readOnly: boolean
  busy: string | null
  getCatalog: (key: string) => SpellEntry | undefined
  counts: { cantrips: number; cantripLimit: number; prepared: number; preparedLimit: number }
  /** Espaços de magia por nível (só mostra as bolinhas, sem gastar). */
  slots: Record<number, { max: number; available: number }>
  multiclass: boolean
  classLabel: (key: string) => string
  classOptions: { value: string; label: string }[]
  isNew: (id: string) => boolean
  onPatch: (s: DndCharacterSpell, patch: SpellPatch) => Promise<void>
  onRemove: (s: DndCharacterSpell, from: Element) => Promise<void>
  onOwnCopy: (s: DndCharacterSpell, cat: SpellEntry) => Promise<void>
  addName: string
  setAddName: (v: string) => void
  addLevel: string
  setAddLevel: (v: string) => void
  onAdd: () => Promise<void>
  onOpenBook: () => void
}

export function DndSpellsPanel(p: SpellsPanelProps) {
  const { spells, readOnly, busy, getCatalog, counts, slots } = p
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [view, setView] = useState<'list' | 'detail'>('list')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<FilterId>('todas')
  const [adding, setAdding] = useState(false)

  // uma magia nova (do livro ou escrita à mão) vira a escolhida: a pessoa vê onde ela caiu
  const known = useRef<Set<string> | null>(null)
  useEffect(() => {
    const ids = new Set(spells.map((s) => s.id))
    if (known.current) {
      const fresh = spells.find((s) => !known.current!.has(s.id))
      if (fresh) { setSelectedId(fresh.id); setEditing(null) }
    }
    known.current = ids
  }, [spells])

  const q = fold(query.trim())
  const shown = useMemo(() => spells.filter((s) => {
    if (q && !fold(s.name).includes(q)) return false
    if (filter === 'preparadas') return s.prepared && s.spell_level > 0
    if (filter === 'concentracao') return s.concentration
    if (filter === 'rituais') return s.ritual
    return true
  }), [spells, q, filter])
  const levels = Array.from({ length: 10 }, (_, n) => n).filter((n) => shown.some((s) => s.spell_level === n))
  const sel = spells.find((s) => s.id === selectedId) ?? shown[0] ?? spells[0] ?? null

  const pick = (id: string) => { setSelectedId(id); setEditing(null); setView('detail') }

  // o painel entra vindo de cima ou de baixo, conforme a magia escolhida esteja acima ou abaixo da anterior na lista
  const selIndex = sel ? spells.findIndex((s) => s.id === sel.id) : 0
  const lastIndex = useRef(selIndex)
  const dir = selIndex >= lastIndex.current ? 1 : -1
  useEffect(() => { lastIndex.current = selIndex }, [selIndex])

  // o destaque da magia escolhida: uma moldura que desliza de uma linha para a outra (acompanha também a lista quando ela se reorganiza)
  const listRef = useRef<HTMLDivElement>(null)
  const [ring, setRing] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [ringMoves, setRingMoves] = useState(false)
  const selId = sel?.id ?? null
  const selShown = !!sel && shown.some((s) => s.id === sel.id)
  useEffect(() => {
    const wrap = listRef.current
    if (!wrap) return
    const measure = () => {
      const li = selShown && selId ? wrap.querySelector<HTMLElement>(`[data-spell="${selId}"]`) : null
      if (!li || li.offsetParent === null) { setRing(null); return }
      const next = { x: li.offsetLeft, y: li.offsetTop, w: li.offsetWidth, h: li.offsetHeight }
      setRing((c) => (c && c.x === next.x && c.y === next.y && c.w === next.w && c.h === next.h ? c : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [selId, selShown, shown, view])
  // a primeira posição aparece já no lugar; só as seguintes deslizam
  useEffect(() => {
    if (!ring || ringMoves) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setRingMoves(true)))
    return () => cancelAnimationFrame(id)
  }, [ring, ringMoves])

  // abrir "+ Própria" leva o cursor para o nome
  const ownName = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!adding) return
    const id = window.setTimeout(() => ownName.current?.focus({ preventScroll: true }), 180)
    return () => window.clearTimeout(id)
  }, [adding])

  return (
    <section className="dsh-card dsh-wide dsp" data-view={view}>
      <div className="dsh-card__header">
        <h4 className="dsh-card__title">Magias do personagem</h4>
        <span className="dsh-card__badges">
          {counts.cantripLimit > 0 && <span className={`dsh-badge${counts.cantrips > counts.cantripLimit ? ' dsh-badge--bad' : ''}`}>Truques <Bump value={counts.cantrips} /> / {counts.cantripLimit}</span>}
          {counts.preparedLimit > 0 && <span className={`dsh-badge${counts.prepared > counts.preparedLimit ? ' dsh-badge--bad' : ''}`}>Preparadas <Bump value={counts.prepared} /> / {counts.preparedLimit}</span>}
        </span>
      </div>

      <div className="dsp-bar">
        <label className="dsp-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar magia" aria-label="Buscar entre as suas magias" maxLength={80} />
        </label>
        <div className="dsp-filters" role="group" aria-label="Mostrar">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={`dsp-filter${filter === f.id ? ' is-on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
        {!readOnly && (
          <div className="dsp-add">
            <button type="button" className={`dsp-btn${adding ? ' is-on' : ''}`} aria-expanded={adding} onClick={() => setAdding((a) => !a)}>+ Própria</button>
            <button type="button" className="dsp-btn dsp-btn--primary" aria-haspopup="dialog" onClick={p.onOpenBook}>+ Do livro de magias</button>
          </div>
        )}
      </div>

      {!readOnly && (
        <div className={`dsp-ownwrap${adding ? ' is-open' : ''}`}>
          <div className="dsp-ownwrap__in">
            <div className="dsh-newattack dsp-own">
              <label className="dsh-field dsh-field--tile"><span className="dsh-label">Magia própria</span>
                <input ref={ownName} type="text" className="dsh-focus__input" value={p.addName} maxLength={160} placeholder="Nome da magia"
                  onChange={(e) => p.setAddName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void p.onAdd() } }} /></label>
              <div className="dsh-field dsh-field--tile"><span className="dsh-label">Nível</span>
                <Select options={LEVEL_OPTIONS} value={p.addLevel} onChange={p.setAddLevel} aria-label="Nível da magia" /></div>
              <button type="button" className="dsh-newattack__add" onClick={() => void p.onAdd()} disabled={busy === 'new'}>+ Adicionar magia</button>
            </div>
          </div>
        </div>
      )}

      {spells.length === 0 ? (
        <div className="dsh-noattack">
          <strong>Nenhuma magia ainda</strong>
          <span>{readOnly ? 'Este personagem ainda não tem magias.' : 'Abra o livro de magias e clique em uma magia para trazê-la, ou escreva uma à mão.'}</span>
        </div>
      ) : (
        <div className="dsp-grid">
          <div className="dsp-listwrap" ref={listRef}>
            <span
              className={`dsp-ring${ring ? ' is-on' : ''}${ringMoves ? ' is-moving' : ''}`} aria-hidden="true"
              style={ring ? { transform: `translate(${ring.x}px, ${ring.y}px)`, width: ring.w, height: ring.h } : undefined}
            />
            {shown.length === 0 && <p className="dsp-none">Nenhuma magia combina com a busca.</p>}
            {levels.map((lv, gi) => {
              const group = shown.filter((s) => s.spell_level === lv)
              const slot = lv > 0 ? slots[lv] : undefined
              return (
                <div key={lv} className="dsp-group" style={{ ['--g' as string]: gi }}>
                  <h5 className="dsp-group__title">
                    <span>{lv === 0 ? 'Truques' : spellLevelLabel(lv)} <small>{group.length}</small></span>
                    {slot && slot.max > 0 && <Pips total={slot.max} filled={Math.min(slot.available, slot.max)} size="sm" label={`Espaços de ${lv}º nível disponíveis`} />}
                  </h5>
                  <ul className="dsp-list">
                    {group.map((s, ni) => {
                      const prep = s.prepared && s.spell_level > 0
                      const selected = sel?.id === s.id
                      const cat = s.catalog_key ? getCatalog(s.catalog_key) : undefined
                      const classChip = p.multiclass && s.class_key ? p.classLabel(s.class_key) : null
                      return (
                        <li key={s.id} data-spell={s.id} style={{ ['--n' as string]: ni }} className={`dsp-it dsp-s-${schoolKey(cat ? SPELL_SCHOOL_LABEL[cat.school] : s.school)}${selected ? ' is-sel' : ''}${prep ? ' is-prep' : ''}${p.isNew(s.id) ? ' is-new' : ''}`}>
                          <button type="button" className="dsp-it__main" aria-current={selected || undefined} onClick={() => pick(s.id)}>
                            <span className="dsp-it__name">{s.name}</span>
                            {s.concentration && <i className="dsp-badge" title="Exige concentração">C</i>}
                            {s.ritual && <i className="dsp-badge dsp-badge--r" title="Pode ser conjurada como ritual">R</i>}
                            {classChip && <small className="dsp-it__class" title="Classe a que a magia pertence">{classChip}</small>}
                          </button>
                          {s.spell_level > 0 && (readOnly
                            ? <span className={`dsp-mk${prep ? ' is-on' : ''}`} role="img" aria-label={prep ? 'Preparada' : 'Não preparada'} />
                            : (
                              <button type="button" className={`dsp-mk${prep ? ' is-on' : ''}`} aria-pressed={s.prepared} disabled={busy === s.id}
                                aria-label={`${s.name}: ${prep ? 'preparada' : 'não preparada'}`} title={prep ? 'Preparada (clique para desfazer)' : 'Marcar como preparada'}
                                onClick={() => void p.onPatch(s, { prepared: !s.prepared })} />
                            ))}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>

          {sel && (
            <SpellDetail
              key={sel.id} dir={dir} s={sel} cat={sel.catalog_key ? getCatalog(sel.catalog_key) : undefined} readOnly={readOnly} busy={busy === sel.id}
              editing={editing === sel.id} multiclass={p.multiclass} classLabel={p.classLabel} classOptions={p.classOptions}
              onBack={() => setView('list')} onEdit={() => setEditing(editing === sel.id ? null : sel.id)}
              onPatch={(patch) => p.onPatch(sel, patch)} onOwnCopy={(cat) => p.onOwnCopy(sel, cat)}
              // ao remover, é a linha da lista que fecha e some (o painel já troca para a magia seguinte)
              onRemove={async (btn) => { await p.onRemove(sel, listRef.current?.querySelector(`[data-spell="${sel.id}"]`) ?? btn); setView('list'); setEditing(null) }}
            />
          )}
        </div>
      )}
    </section>
  )
}

interface DetailProps {
  /** 1 = a magia veio de baixo na lista (o painel entra descendo), -1 = de cima. */
  dir: 1 | -1
  s: DndCharacterSpell
  cat?: SpellEntry
  readOnly: boolean
  busy: boolean
  editing: boolean
  multiclass: boolean
  classLabel: (key: string) => string
  classOptions: { value: string; label: string }[]
  onBack: () => void
  onEdit: () => void
  onPatch: (patch: SpellPatch) => Promise<void>
  onOwnCopy: (cat: SpellEntry) => Promise<void>
  onRemove: (from: Element) => Promise<void>
}

function SpellDetail({ dir, s, cat, readOnly, busy, editing, multiclass, classLabel, classOptions, onBack, onEdit, onPatch, onOwnCopy, onRemove }: DetailProps) {
  const school = cat ? SPELL_SCHOOL_LABEL[cat.school] : s.school
  const sub = [cat ? spellSubtitle(cat) : ownSpellSubtitle(s), s.concentration ? 'concentração' : ''].filter(Boolean).join(' · ')
  const tiles: [string, string][] = (cat
    ? [['Tempo', cat.castingTime], ['Alcance', cat.range], ['Duração', cat.duration], ['Componentes', [cat.components.v ? 'V' : '', cat.components.s ? 'S' : '', cat.components.m ? 'M' : ''].filter(Boolean).join(', ')]]
    : [['Tempo', s.casting_time], ['Alcance', s.spell_range], ['Duração', s.duration]]
  ).map(([k, v]): [string, string] => [k, v.trim()]).filter(([, v]) => v)
  const noteLines = s.description.split('\n').map((l) => l.trim()).filter(Boolean)
  const prep = s.prepared && s.spell_level > 0
  return (
    <article className={`dsp-detail dsp-s-${schoolKey(school)}`} style={{ ['--dir' as string]: dir }} data-leave aria-label={`Magia ${s.name}`}>
      <header className="dsp-detail__top">
        <button type="button" className="dsp-back" onClick={onBack}>← Voltar às magias</button>
        <div className="dsp-detail__id">
          <h4 className="dsp-detail__name">{s.name}</h4>
          <p className="dsp-detail__sub">{sub}{multiclass && s.class_key ? ` · ${classLabel(s.class_key)}` : ''}</p>
        </div>
        {s.spell_level > 0 && (
          <div className="dsp-prep">
            <span id={`dsp-prep-${s.id}`}>Preparada</span>
            {readOnly
              ? <b className={prep ? 'is-on' : ''}>{prep ? 'Sim' : 'Não'}</b>
              : <button type="button" role="switch" aria-checked={prep} aria-labelledby={`dsp-prep-${s.id}`} className={`dsp-sw${prep ? ' is-on' : ''}`} disabled={busy}
                  onClick={() => void onPatch({ prepared: !s.prepared })} />}
          </div>
        )}
      </header>

      {editing && !readOnly ? (
        <div className="dsp-detail__body">
          <EditBox onDone={onEdit}>
            <EditField label="Nome" value={s.name} required max={160} onSave={(name) => void onPatch({ name })} />
            <div className="dsh-field dsh-field--tile"><span className="dsh-label">Nível</span>
              <Select options={LEVEL_OPTIONS} value={String(s.spell_level)} disabled={busy} onChange={(v) => void onPatch({ spell_level: Number(v) })} aria-label={`Nível de ${s.name}`} /></div>
            {multiclass && (
              <div className="dsh-field dsh-field--tile"><span className="dsh-label">Classe da magia</span>
                <Select
                  options={s.class_key && !classOptions.some((o) => o.value === s.class_key) ? [...classOptions, { value: s.class_key, label: classLabel(s.class_key) }] : classOptions}
                  value={s.class_key ?? ''} disabled={busy} onChange={(v) => void onPatch({ class_key: v || null })} aria-label={`Classe de ${s.name}`} /></div>
            )}
            {!cat && (
              <>
                <div className="dsh-field dsh-field--tile"><span className="dsh-label">Escola</span>
                  <Select options={SCHOOL_OPTIONS.some((o) => o.value === s.school) ? SCHOOL_OPTIONS : [...SCHOOL_OPTIONS, { value: s.school, label: s.school }]} value={s.school} disabled={busy}
                    onChange={(v) => void onPatch({ school: v })} aria-label={`Escola de ${s.name}`} /></div>
                <EditField label="Tempo de conjuração" value={s.casting_time} max={80} placeholder="1 ação" onSave={(casting_time) => void onPatch({ casting_time })} />
                <EditField label="Alcance" value={s.spell_range} max={80} placeholder="18 metros" onSave={(spell_range) => void onPatch({ spell_range })} />
                <EditField label="Duração" value={s.duration} max={80} placeholder="Instantânea" onSave={(duration) => void onPatch({ duration })} />
                <div className="dsh-chiprow">
                  <button type="button" className={`dsh-flag dsh-flag--sm${s.concentration ? ' is-on' : ''}`} aria-pressed={s.concentration}
                    onClick={() => void onPatch({ concentration: !s.concentration })}>Concentração</button>
                  <button type="button" className={`dsh-flag dsh-flag--sm${s.ritual ? ' is-on' : ''}`} aria-pressed={s.ritual}
                    onClick={() => void onPatch({ ritual: !s.ritual })}>Ritual</button>
                </div>
              </>
            )}
            <EditField label={cat ? 'Suas anotações' : 'Texto da magia'} value={s.description} multiline rows={cat ? 3 : 6} max={8000}
              placeholder={cat ? 'Suas anotações sobre esta magia' : 'O texto da magia. Uma linha começando com "• " vira item de lista; linhas separadas viram parágrafos.'}
              onSave={(description) => void onPatch({ description })} />
            {cat && (
              <button type="button" className="dsh-link dsh-editbox__wide" disabled={busy} onClick={() => void onOwnCopy(cat)}
                title="Troca a magia do livro por uma cópia sua, com o texto nas notas para você editar tudo">
                Personalizar (virar cópia própria, para editar escola, alcance e o texto)
              </button>
            )}
          </EditBox>
        </div>
      ) : (
        <>
          {tiles.length > 0 && (
            <dl className="dsp-tiles" style={{ ['--dsp-cols' as string]: tiles.length }}>
              {tiles.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
          <div className="dsp-detail__body dsp-text">
            {cat ? (
              <>
                {cat.components.m && <p className="dsp-material"><strong>Material.</strong> {cat.components.m}</p>}
                <SpellBlocks lines={cat.text} />
                {cat.higher && <p><strong>Em níveis superiores.</strong> {cat.higher}</p>}
              </>
            ) : noteLines.length > 0
              ? <SpellBlocks lines={noteLines} />
              : <p className="dsp-empty">{readOnly ? 'Sem texto.' : 'Esta magia ainda não tem texto. Use Editar para escrevê-la.'}</p>}
            {cat && noteLines.length > 0 && (
              <div className="dsp-notes"><span className="dsh-label">Suas anotações</span>
                {noteLines.map((l, n) => <p key={n}>{l}</p>)}</div>
            )}
          </div>
        </>
      )}

      {!readOnly && (
        <footer className="dsp-detail__foot">
          <button type="button" className={`dsp-btn${editing ? ' is-on' : ''}`} aria-pressed={editing} onClick={onEdit}>{editing ? 'Concluir a edição' : 'Editar'}</button>
          <button type="button" className="dsp-btn dsp-btn--bad" disabled={busy} onClick={(e) => void onRemove(e.currentTarget)}>Remover da ficha</button>
        </footer>
      )}
    </article>
  )
}
