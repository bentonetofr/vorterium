import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Select } from '../../../../shared/components/Select'
import { Disclosure } from '../../../../shared/components/Disclosure'
import type { DndCharacterFeature, DndCharacterResource, DndFeatureSource, DndRecharge } from '../../../../shared/types'
import { DND_TEXT_LIMITS } from '../model/sheetForm'
import { homebrewKeyFromName } from '../catalog/homebrewKey'
import { CLASS_OPTIONS, CLASS_OPTION_LABEL, classOptionFeatureKey, type ClassOptionEntry, type ClassOptionKind } from '../catalog/classOptions'
import { AUTO_RESOURCE_KEYS } from '../model/classResources'
import { availableFeatures, classOptionAllowance, findCatalogFeature, missingFeatures } from '../model/features'
import { FEATURE_SOURCE_LABEL, OWN_FEATURE_SOURCES, groupFeatures, sortFeatures } from '../model/organize'
import { createDndFeature, removeDndFeature, removeDndResource, saveDndResource, setDndResourceCurrent, updateDndFeature } from '../services/dndResourceService'
import { NumberField, Pips } from './DndControls'
import { Bump } from './DndVisuals'
import type { SheetCtx } from './sheetContext'
import { leaveThen, useFreshKeys } from './motion'
import { CardTools, EditBox, EditField } from './DndCardTools'
import './DndFeaturesPanel.css'

// ────────────────────────────────────────────────────────
// Aba Características em duas partes:
//  • "Para usar": o que gasta e recarrega (recursos da classe e características
//    com usos: Fúria, Ki, Inspiração de Bardo...), em cartões com bolinhas.
//  • "Sempre ativas": as características sem usos, em grupos por origem (raça,
//    classe, subclasse, talento...), com o texto abrindo no toque.
// O botão "Trazer do catálogo" adiciona o que o catálogo do SRD dá ao
// personagem pelo nível; cada característica tem usos e anotações próprios.
// ────────────────────────────────────────────────────────

const RECHARGE_OPTIONS: { value: DndRecharge; label: string }[] = [
  { value: 'short', label: 'Descanso curto' }, { value: 'long', label: 'Descanso longo' },
  { value: 'dawn', label: 'Amanhecer' }, { value: 'manual', label: 'Manual' },
]
const RECHARGE_LABEL = Object.fromEntries(RECHARGE_OPTIONS.map((r) => [r.value, r.label])) as Record<DndRecharge, string>
/** Siglas dos botões de recarga: DC (descanso curto), DL (descanso longo), AM (amanhecer). */
const RECHARGE_SHORT: Record<DndRecharge, string> = { short: 'DC', long: 'DL', dawn: 'AM', manual: 'Manual' }

const SOURCE_LABEL = FEATURE_SOURCE_LABEL
/** Opções do seletor de origem de uma característica própria. */
const ORIGIN_OPTIONS = OWN_FEATURE_SOURCES.map((value) => ({ value, label: value === 'manual' ? 'Própria (sem origem)' : SOURCE_LABEL[value] }))

const NOTES = [
  { key: 'notes_racial', title: 'Traços raciais', hint: 'Visão no escuro, resistências, idiomas e o que mais a raça dá.' },
  { key: 'notes_background', title: 'Traços de antecedente', hint: 'A característica do antecedente, contatos e favores.' },
  { key: 'notes_class', title: 'Características de classe', hint: 'Anotações sobre as características das classes e subclasses.' },
] as const

export function DndCaracteristicasTab({ ctx }: { ctx: SheetCtx }) {
  const { data, sheet, form, set, readOnly, report } = ctx
  const [busy, setBusy] = useState<string | null>(null)
  const [resLabel, setResLabel] = useState('')
  const [resMax, setResMax] = useState(1)
  const [resRecharge, setResRecharge] = useState<DndRecharge>('long')
  const [featName, setFeatName] = useState('')
  const [featSource, setFeatSource] = useState<DndFeatureSource>('manual')
  const [featNotes, setFeatNotes] = useState('')
  const [featLevel, setFeatLevel] = useState(0)
  const [featUses, setFeatUses] = useState(0)
  const [query, setQuery] = useState('')
  const [addingRes, setAddingRes] = useState(false)
  const [addingFeat, setAddingFeat] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [pick, setPick] = useState<Record<ClassOptionKind, string>>({ metamagic: '', invocation: '' })

  const resources = data.resources.filter((r) => r.source !== 'spell_slots').sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label, 'pt-BR'))
  const features = sortFeatures(data.features)
  const missing = missingFeatures(
    availableFeatures(data.classes, form.race_key || null, form.subrace_key || null, form.background_key || null),
    data.features,
  )

  /** Texto de uma característica: o resumo do livro (se for do catálogo) e as anotações da pessoa. */
  const view = (f: DndCharacterFeature) => {
    const cat = f.feature_key ? findCatalogFeature(f.source, f.feature_key) : undefined
    const lead = cat?.summary ?? ''
    const notes = f.notes.split('\n').filter((l) => l.trim())
    return { cat, lead, notes, preview: lead || notes[0] || '' }
  }
  const q = fold(query)
  const matches = (f: DndCharacterFeature) => !q || fold(f.name).includes(q) || fold(f.notes).includes(q) || fold(view(f).lead).includes(q)
  const shown = features.filter(matches)
  const usable = shown.filter((f) => f.uses_max != null)
  const passive = shown.filter((f) => f.uses_max == null)
  const groups = groupFeatures(passive)
  const showSearch = features.length > 8

  async function run(key: string, job: () => Promise<void>) {
    setBusy(key)
    report(null)
    try { await job() } catch (err) { report(err instanceof Error ? err.message : 'Algo deu errado. Tente de novo.') } finally { setBusy(null) }
  }

  const replaceResource = (saved: DndCharacterResource) => data.setResources((rs) => rs.map((r) => (r.id === saved.id ? saved : r)))
  const replaceFeature = (saved: DndCharacterFeature) => data.setFeatures((fs) => fs.map((f) => (f.id === saved.id ? saved : f)))

  const addResource = () => run('res', async () => {
    const label = resLabel.trim()
    if (!label) { report('Escreva o nome do recurso.'); return }
    let key = homebrewKeyFromName(label)
    const taken = new Set(data.resources.map((r) => r.key))
    for (let n = 2; taken.has(key); n++) key = `${homebrewKeyFromName(label).slice(0, 55)}_${n}`
    const saved = await saveDndResource(sheet.id, { key, label: label.slice(0, 80), current_value: resMax, max_value: resMax, recharge: resRecharge, source: 'manual', sort_order: resources.length + 30 })
    data.setResources((rs) => [...rs, saved])
    setResLabel('')
  })

  const [editing, setEditing] = useState<string | null>(null)
  const patchResource = (r: DndCharacterResource, patch: { max_value?: number; recharge?: DndRecharge; label?: string }) => run(r.id, async () => {
    const max = patch.max_value ?? r.max_value
    const saved = await saveDndResource(sheet.id, { key: r.key, label: patch.label ?? r.label, max_value: max, current_value: Math.min(r.current_value, max), recharge: patch.recharge ?? r.recharge, source: r.source })
    replaceResource(saved)
  })

  const setCurrent = (r: DndCharacterResource, value: number) => run(r.id, async () => { replaceResource(await setDndResourceCurrent(r, value)) })

  const removeResource = (r: DndCharacterResource, from: Element) => run(r.id, () => leaveThen(from, () => removeDndResource(r.id),
    () => data.setResources((rs) => rs.filter((x) => x.id !== r.id))))
  const isNewResource = useFreshKeys(data.resources.map((r) => r.id))
  const isNewFeature = useFreshKeys(data.features.map((f) => f.id))

  const importFeatures = () => run('import', async () => {
    const created: DndCharacterFeature[] = []
    for (const f of missing) {
      created.push(await createDndFeature(sheet.id, { source: f.source, feature_key: f.key, name: f.name, level: f.level, sort_order: data.features.length + created.length }))
    }
    data.setFeatures((fs) => [...fs, ...created])
  })

  const optionKinds = (['metamagic', 'invocation'] as ClassOptionKind[]).filter((k) => classOptionAllowance(k, data.classes) > 0)

  const addOption = (o: ClassOptionEntry) => run(`opt-${o.kind}`, async () => {
    const saved = await createDndFeature(sheet.id, { source: 'class', feature_key: classOptionFeatureKey(o), name: o.name, level: o.minLevel ?? null, sort_order: data.features.length })
    data.setFeatures((fs) => [...fs, saved])
    setPick((p) => ({ ...p, [o.kind]: '' }))
  })

  const addFeature = () => run('feat', async () => {
    const name = featName.trim()
    if (!name) { report('Escreva o nome da característica.'); return }
    const saved = await createDndFeature(sheet.id, {
      source: featSource, name: name.slice(0, 120), sort_order: data.features.length,
      level: featLevel > 0 ? featLevel : null, notes: featNotes.trim().slice(0, 2000),
      ...(featUses > 0 ? { uses_max: featUses, uses_current: featUses, recharge: 'long' as const } : {}),
    })
    data.setFeatures((fs) => [...fs, saved])
    setFeatName('')
    setFeatNotes('')
    setFeatLevel(0)
    setFeatUses(0)
  })

  const patchFeature = (f: DndCharacterFeature, patch: Partial<Pick<DndCharacterFeature, 'name' | 'source' | 'level' | 'notes' | 'uses_current' | 'uses_max' | 'recharge' | 'feature_key'>>) =>
    run(f.id, async () => { replaceFeature(await updateDndFeature(f.id, patch)) })

  const removeFeature = (f: DndCharacterFeature, from: Element) => run(f.id, () => leaveThen(from, () => removeDndFeature(f.id),
    () => data.setFeatures((fs) => fs.filter((x) => x.id !== f.id))))

  // abrir um formulário leva o cursor para o nome
  const resNameRef = useRef<HTMLInputElement>(null)
  const featNameRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!addingRes) return
    const id = window.setTimeout(() => resNameRef.current?.focus({ preventScroll: true }), 180)
    return () => window.clearTimeout(id)
  }, [addingRes])
  useEffect(() => {
    if (!addingFeat) return
    const id = window.setTimeout(() => featNameRef.current?.focus({ preventScroll: true }), 180)
    return () => window.clearTimeout(id)
  }, [addingFeat])

  const toggleOpen = (id: string) => { setOpenId((cur) => (cur === id ? null : id)); setEditing(null) }

  /** Os usos de uma característica: bolinhas (até 12) ou um número. */
  const usesOf = (f: DndCharacterFeature) => {
    const max = f.uses_max ?? 0
    const left = Math.min(f.uses_current ?? 0, max)
    const locked = readOnly || busy === f.id
    return { max, left, locked }
  }

  /** O texto aberto de uma característica e, fora do modo leitura, Editar e Remover. */
  const featureBody = (f: DndCharacterFeature): ReactNode => {
    const v = view(f)
    return (
      <div className="dfp-body">
        {v.lead && <p>{v.lead}</p>}
        {v.notes.map((l, n) => <p key={n}>{l}</p>)}
        {!v.lead && v.notes.length === 0 && <p className="dfp-empty">Sem descrição. Use Editar para escrever o que esta característica faz.</p>}
        {v.cat?.origin && <p className="dfp-faint">Origem: {v.cat.origin}{v.cat.original ? ` · ${v.cat.original}` : ''}</p>}
        {!readOnly && (
          <div className="dfp-tools">
            <button type="button" className={`dfp-btn dfp-btn--sm${editing === f.id ? ' is-on' : ''}`} aria-pressed={editing === f.id}
              aria-label={editing === f.id ? `Concluir a edição de ${f.name}` : `Editar ${f.name}`} onClick={() => setEditing(editing === f.id ? null : f.id)}>{editing === f.id ? 'Concluir' : 'Editar'}</button>
            <button type="button" className="dfp-btn dfp-btn--sm dfp-btn--bad" disabled={busy === f.id} aria-label={`Excluir ${f.name}`}
              onClick={(e) => void removeFeature(f, e.currentTarget)}>Remover da ficha</button>
          </div>
        )}
      </div>
    )
  }

  const featureEdit = (f: DndCharacterFeature): ReactNode => {
    const { cat } = view(f)
    const hasUses = f.uses_max != null
    return (
      <EditBox onDone={() => setEditing(null)}>
        <EditField label="Nome" value={f.name} required wide onSave={(name) => void patchFeature(f, { name })} />
        {!f.feature_key && (
          <div className="dsh-field dsh-field--tile dsh-editbox__wide" title="Em que grupo da lista ela aparece"><span className="dsh-label">Origem</span>
            <Select options={ORIGIN_OPTIONS} value={f.source} onChange={(v) => { if (v !== f.source) void patchFeature(f, { source: v as DndFeatureSource }) }} aria-label={`Origem de ${f.name}`} />
          </div>
        )}
        <label className="dsh-field dsh-field--tile" title="Nível em que o personagem ganhou (0 = sem nível)"><span className="dsh-label">Nível</span>
          <NumberField value={f.level ?? 0} min={0} max={20} label={`Nível de ${f.name}`} disabled={busy === f.id} className="dsh-num--field"
            onChange={(n) => void patchFeature(f, { level: n === 0 ? null : n })} /></label>
        <label className="dsh-field dsh-field--tile" title="Quantas vezes pode usar entre as recargas (0 = sem limite)"><span className="dsh-label">Usos</span>
          <NumberField value={f.uses_max ?? 0} min={0} max={99} label={`Usos de ${f.name}`} disabled={busy === f.id} className="dsh-num--field"
            onChange={(n) => void patchFeature(f, n === 0 ? { uses_max: null, uses_current: null, recharge: null } : { uses_max: n, uses_current: Math.min(f.uses_current ?? n, n), recharge: f.recharge ?? 'long' })} /></label>
        {hasUses && (
          <div className="dsh-field dsh-field--tile dsh-editbox__wide"><span className="dsh-label">Recarga</span>
            <div className="dsh-seg" role="group" aria-label={`Recarga de ${f.name}`}>
              {RECHARGE_OPTIONS.map((o) => (
                <button key={o.value} type="button" className={`dsh-seg__btn${(f.recharge ?? 'long') === o.value ? ' is-on' : ''}`} aria-pressed={(f.recharge ?? 'long') === o.value}
                  title={o.label} disabled={busy === f.id} onClick={() => { if ((f.recharge ?? 'long') !== o.value) void patchFeature(f, { recharge: o.value }) }}>{RECHARGE_SHORT[o.value]}</button>
              ))}
            </div></div>
        )}
        <EditField label={cat ? 'Anotações' : 'Descrição'} value={f.notes} multiline rows={3} max={2000}
          placeholder={cat ? 'Anotações sobre esta característica' : 'O que esta característica faz'} onSave={(notes) => void patchFeature(f, { notes })} />
        {cat && (
          <button type="button" className="dsh-link dsh-editbox__wide" disabled={busy === f.id}
            title="Troca o texto do livro por uma cópia sua, na descrição, para editar"
            onClick={() => void patchFeature(f, { feature_key: null, notes: [cat.summary, f.notes].filter((x) => x.trim()).join('\n\n').slice(0, 2000) })}>
            Personalizar o texto (virar característica própria)
          </button>
        )}
      </EditBox>
    )
  }

  const useCount = resources.length + usable.length

  const filledNotes = NOTES.filter((n) => form[n.key].trim().length > 0).length

  return (
    <div className="dsh-tab dsh-cols anim-tab-panel">
      <section className="dsh-card dsh-wide dfp">
        <div className="dsh-card__header">
          <h4 className="dsh-card__title">Para usar</h4>
          {useCount > 0 && <span className="dsh-badge">{useCount}</span>}
          {!readOnly && <button type="button" className={`dfp-btn dfp-btn--head${addingRes ? ' is-on' : ''}`} aria-expanded={addingRes} onClick={() => setAddingRes((a) => !a)}>+ Recurso</button>}
        </div>
        <p className="dfp-lead">O que gasta e recarrega: Fúria, Ki, Inspiração de Bardo... Toque numa bolinha, ou em Gastar um uso.</p>

        {!readOnly && (
          <div className={`dfp-addwrap${addingRes ? ' is-open' : ''}`}>
            <div className="dfp-addwrap__in">
              <div className="dsh-newattack dfp-own">
                <label className="dsh-field dsh-field--tile dsh-newattack__wide"><span className="dsh-label">Novo recurso</span>
                  <input ref={resNameRef} type="text" className="dsh-focus__input" value={resLabel} maxLength={80} placeholder="Nome do recurso (ex.: Fúria)"
                    onChange={(e) => setResLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addResource() } }} /></label>
                <label className="dsh-field dsh-field--tile"><span className="dsh-label">Total</span>
                  <NumberField value={resMax} onChange={setResMax} min={1} max={999} label="Máximo" className="dsh-num--field" /></label>
                <div className="dsh-field dsh-field--tile"><span className="dsh-label">Recarga</span>
                  <div className="dsh-seg" role="group" aria-label="Recarga">
                    {RECHARGE_OPTIONS.map((o) => (
                      <button key={o.value} type="button" className={`dsh-seg__btn${resRecharge === o.value ? ' is-on' : ''}`} aria-pressed={resRecharge === o.value}
                        title={o.label} onClick={() => setResRecharge(o.value)}>{RECHARGE_SHORT[o.value]}</button>
                    ))}
                  </div></div>
                <button type="button" className="dsh-newattack__add" onClick={() => void addResource()} disabled={busy === 'res'}>+ Adicionar recurso</button>
              </div>
            </div>
          </div>
        )}

        {useCount === 0 && (
          <div className="dsh-noattack">
            <strong>Nada para usar ainda</strong>
            <span>Fúria, Ki, Inspiração de Bardo e outros que a classe dá aparecem sozinhos. Para criar um seu, use + Recurso.</span>
          </div>
        )}
        {useCount > 0 && (
          <ul className="dfp-use">
            {resources.map((r, i) => {
              const auto = AUTO_RESOURCE_KEYS.has(r.key) && !form.manual_modes.includes('class_resources')
              const left = Math.min(r.current_value, r.max_value)
              const locked = readOnly || busy === r.id
              const open = editing === r.id && !readOnly && !auto
              return (
                <li key={r.id} style={{ ['--n' as string]: i }} className={`dfp-uc dfp-o-resource${r.max_value > 0 && left === 0 ? ' is-empty' : ''}${isNewResource(r.id) ? ' is-new' : ''}${open ? ' is-open' : ''}`}>
                  <div className="dfp-uc__top">
                    <span className="dfp-tag">Recurso</span>
                    <span className="dfp-cc" title={RECHARGE_LABEL[r.recharge]}>{RECHARGE_LABEL[r.recharge]}</span>
                    {!readOnly && !auto && (
                      <CardTools name={r.label} editing={editing === r.id} onEdit={() => setEditing(editing === r.id ? null : r.id)}
                        onDelete={(from) => void removeResource(r, from)} busy={busy === r.id} />
                    )}
                  </div>
                  <strong className="dfp-uc__name">{r.label}</strong>
                  <div className="dfp-uc__use">
                    {r.max_value > 0 && r.max_value <= 12
                      ? <Pips total={r.max_value} filled={left} label={`${r.label} restantes`} onChange={locked ? undefined : (n) => void setCurrent(r, n)} />
                      : <NumberField value={left} min={0} max={r.max_value} label={`${r.label} restantes`} disabled={locked} onChange={(n) => void setCurrent(r, n)} className="dsh-restile__num" />}
                  </div>
                  {auto && <span className="dfp-faint" title="O total vem das tabelas do livro. Para editar, ponha os recursos em manual no botão Automatizar.">Total automático</span>}
                  {open ? (
                    <EditBox onDone={() => setEditing(null)}>
                      <EditField label="Nome" value={r.label} required max={80} wide onSave={(label) => void patchResource(r, { label })} />
                      <label className="dsh-field dsh-field--tile"><span className="dsh-label">Total</span>
                        <NumberField value={r.max_value} min={0} max={999} label={`Total de ${r.label}`} disabled={busy === r.id} onChange={(n) => void patchResource(r, { max_value: n })} className="dsh-num--field" /></label>
                      <div className="dsh-field dsh-field--tile"><span className="dsh-label">Recarga</span>
                        <div className="dsh-seg" role="group" aria-label={`Recarga de ${r.label}`}>
                          {RECHARGE_OPTIONS.map((o) => (
                            <button key={o.value} type="button" className={`dsh-seg__btn${r.recharge === o.value ? ' is-on' : ''}`} aria-pressed={r.recharge === o.value}
                              title={o.label} disabled={busy === r.id} onClick={() => { if (r.recharge !== o.value) void patchResource(r, { recharge: o.value }) }}>{RECHARGE_SHORT[o.value]}</button>
                          ))}
                        </div></div>
                    </EditBox>
                  ) : (
                    <div className="dfp-uc__foot">
                      <span className="dfp-count" title="Restante / total"><strong><Bump value={left} /></strong> / {r.max_value}</span>
                      {!readOnly && <button type="button" className="dfp-btn dfp-btn--sm" disabled={locked || left <= 0} onClick={() => void setCurrent(r, left - 1)}>Gastar um uso</button>}
                    </div>
                  )}
                </li>
              )
            })}
            {usable.map((f, i) => {
              const { max, left, locked } = usesOf(f)
              const v = view(f)
              const open = openId === f.id
              return (
                <li key={f.id} style={{ ['--n' as string]: resources.length + i }} className={`dfp-uc dfp-o-${f.source}${max > 0 && left === 0 ? ' is-empty' : ''}${isNewFeature(f.id) ? ' is-new' : ''}${open ? ' is-open' : ''}`}>
                  <div className="dfp-uc__top">
                    <span className="dfp-tag">{SOURCE_LABEL[f.source]}</span>
                    <span className="dfp-cc" title="Quando recarrega">{RECHARGE_LABEL[f.recharge ?? 'long']}</span>
                  </div>
                  <button type="button" className="dfp-uc__name dfp-uc__name--btn" aria-expanded={open} onClick={() => toggleOpen(f.id)}>
                    <span>{f.name}</span>
                    {f.level != null && f.level > 1 && <em className="dfp-cc">nível {f.level}</em>}
                  </button>
                  <div className="dfp-uc__use">
                    {max > 0 && max <= 12
                      ? <Pips total={max} filled={left} label={`Usos disponíveis de ${f.name}`} onChange={locked ? undefined : (n) => void patchFeature(f, { uses_current: n })} />
                      : <NumberField value={left} min={0} max={max} label={`Usos disponíveis de ${f.name}`} disabled={locked} onChange={(n) => void patchFeature(f, { uses_current: n })} className="dsh-restile__num" />}
                  </div>
                  {open ? featureBody(f) : v.preview && <p className="dfp-prev">{v.preview}</p>}
                  {editing === f.id && !readOnly && featureEdit(f)}
                  <div className="dfp-uc__foot">
                    <span className="dfp-count" title="Usos restantes / total"><strong><Bump value={left} /></strong> / {max}</span>
                    {!readOnly && <button type="button" className="dfp-btn dfp-btn--sm" disabled={locked || left <= 0} onClick={() => void patchFeature(f, { uses_current: left - 1 })}>Gastar um uso</button>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="dsh-card dsh-wide dfp">
        <div className="dsh-card__header">
          <h4 className="dsh-card__title">Características</h4>
          <span className="dsh-badge">{features.length}</span>
        </div>
        <div className="dfp-bar">
          {showSearch && (
            <label className="dfp-search">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar característica" aria-label="Buscar característica" maxLength={80} />
            </label>
          )}
          {!readOnly && (
            <div className="dfp-add">
              {missing.length > 0 && (
                <button type="button" className="dfp-btn" title={`O catálogo tem ${missing.length} característica${missing.length > 1 ? 's' : ''} de raça, classe e antecedente que ainda não estão na ficha.`}
                  onClick={() => void importFeatures()} disabled={busy === 'import'}>
                  {busy === 'import' ? 'Trazendo...' : `Trazer do catálogo (${missing.length})`}
                </button>
              )}
              <button type="button" className={`dfp-btn dfp-btn--primary${addingFeat ? ' is-on' : ''}`} aria-expanded={addingFeat} onClick={() => setAddingFeat((a) => !a)}>+ Característica própria</button>
            </div>
          )}
        </div>

        {optionKinds.map((kind) => {
          const allowed = classOptionAllowance(kind, data.classes)
          const chosen = new Set(data.features.filter((f) => f.source === 'class' && f.feature_key).map((f) => f.feature_key))
          const have = CLASS_OPTIONS.filter((o) => o.kind === kind && chosen.has(classOptionFeatureKey(o))).length
          const level = data.classes.find((c) => c.class_key === (kind === 'metamagic' ? 'sorcerer' : 'warlock'))?.level ?? 0
          const options = CLASS_OPTIONS.filter((o) => o.kind === kind && !chosen.has(classOptionFeatureKey(o)))
            .map((o) => ({ value: o.key, label: `${o.name}${o.prerequisite ? ` (${o.prerequisite})` : ''}` }))
          const selected = CLASS_OPTIONS.find((o) => o.kind === kind && o.key === pick[kind])
          const unmet = selected?.minLevel != null && level < selected.minLevel
          return (
            <div className="dsh-callout" key={kind}>
              <span><strong>{CLASS_OPTION_LABEL[kind]}</strong>: {have} de {allowed} escolhidas{have > allowed ? ' (passou do limite do nível)' : ''}.</span>
              {!readOnly && (
                <>
                  <Select options={options} value={pick[kind]} onChange={(v) => setPick((p) => ({ ...p, [kind]: v }))} aria-label={`Escolher ${CLASS_OPTION_LABEL[kind]}`} />
                  <button type="button" className="dsh-chip dsh-chip--primary" disabled={!selected || busy === `opt-${kind}`} onClick={() => selected && void addOption(selected)}>Escolher</button>
                  {unmet && <span className="dsh-faint">Pede {selected?.prerequisite}; você ainda é de nível {level}.</span>}
                </>
              )}
            </div>
          )
        })}

        {!readOnly && (
          <div className={`dfp-addwrap${addingFeat ? ' is-open' : ''}`}>
            <div className="dfp-addwrap__in">
              <div className="dsh-newattack dfp-own">
                <label className="dsh-field dsh-field--tile dsh-newattack__wide"><span className="dsh-label">Característica própria</span>
                  <input ref={featNameRef} type="text" className="dsh-focus__input" value={featName} maxLength={120} placeholder="Nome (ex.: Fogo Astral)"
                    onChange={(e) => setFeatName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addFeature() } }} /></label>
                <div className="dsh-field dsh-field--tile dsh-newattack__wide" title="Em que grupo da lista ela aparece: junto das de Raça, de Classe, de um Talento...">
                  <span className="dsh-label">Origem</span>
                  <Select options={ORIGIN_OPTIONS} value={featSource} onChange={(v) => setFeatSource(v as DndFeatureSource)} aria-label="Origem da característica" />
                </div>
                <label className="dsh-field dsh-field--tile" title="Nível em que o personagem ganhou (0 = sem nível)"><span className="dsh-label">Nível</span>
                  <NumberField value={featLevel} min={0} max={20} label="Nível da característica" onChange={setFeatLevel} className="dsh-num--field" /></label>
                <label className="dsh-field dsh-field--tile" title="Quantas vezes pode usar entre as recargas (0 = sem limite)"><span className="dsh-label">Usos</span>
                  <NumberField value={featUses} min={0} max={99} label="Usos da característica" onChange={setFeatUses} className="dsh-num--field" /></label>
                <label className="dsh-field dsh-field--tile dsh-newattack__wide"><span className="dsh-label">Descrição (opcional)</span>
                  <textarea className="dsh-input dsh-textarea dsh-textarea--sm" rows={2} value={featNotes} maxLength={2000} placeholder="O que esta característica faz"
                    onChange={(e) => setFeatNotes(e.target.value)} /></label>
                <button type="button" className="dsh-newattack__add" onClick={() => void addFeature()} disabled={busy === 'feat'}>+ Adicionar característica</button>
              </div>
            </div>
          </div>
        )}

        {features.length === 0 && (
          <div className="dsh-noattack">
            <strong>Nenhuma característica ainda</strong>
            <span>Traga as de raça, classe e antecedente do catálogo, ou escreva uma sua (talento, dádiva, item mágico...).</span>
          </div>
        )}
        {features.length > 0 && shown.length === 0 && <p className="dfp-none">Nenhuma característica combina com a busca.</p>}
        {features.length > 0 && shown.length > 0 && groups.length === 0 && <p className="dfp-none">Todas as suas características têm usos: estão em Para usar.</p>}

        {groups.map((g, gi) => (
          <div key={g.source} className={`dfp-group dfp-o-${g.source}`} style={{ ['--g' as string]: gi }}>
            <h5 className="dfp-group__title" aria-label={`Origem: ${SOURCE_LABEL[g.source]}`}><span>{SOURCE_LABEL[g.source]}</span><small>{g.items.length}</small></h5>
            <ul className="dfp-pas">
              {g.items.map((f, ni) => {
                const v = view(f)
                const open = openId === f.id
                return (
                  <li key={f.id} style={{ ['--n' as string]: ni }} className={`dfp-pr${open ? ' is-open' : ''}${isNewFeature(f.id) ? ' is-new' : ''}`}>
                    <button type="button" className="dfp-pr__head" aria-expanded={open} onClick={() => toggleOpen(f.id)}>
                      <span className="dfp-pr__name">{f.name}</span>
                      {f.level != null && f.level > 1 && <em className="dfp-cc">nível {f.level}</em>}
                    </button>
                    {open ? featureBody(f) : v.preview && <p className="dfp-prev">{v.preview}</p>}
                    {editing === f.id && !readOnly && featureEdit(f)}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>

      <Disclosure className="dsh-wide" title="Traços e anotações"
        meta={filledNotes > 0 ? `${filledNotes} de ${NOTES.length} escritas` : undefined} defaultOpen={filledNotes > 0}>
        <div className="dsh-notes dsh-wide">
          {NOTES.map((n) => {
            const used = form[n.key].length
            const limit = DND_TEXT_LIMITS[n.key]
            return (
              <section className="dsh-card dsh-notecard" key={n.key}>
                <div className="dsh-card__header"><h4 className="dsh-card__title">{n.title}</h4></div>
                <p className="dsh-notecard__hint">{n.hint}</p>
                <textarea className="dsh-notearea" maxLength={limit} value={form[n.key]} readOnly={readOnly}
                  placeholder="Escreva aqui..." aria-label={n.title} onChange={(e) => set(n.key, e.target.value)} />
                <span className={`dsh-notecard__count${used >= limit * 0.9 ? ' is-near' : ''}`} title="Caracteres usados / limite">{used.toLocaleString('pt-BR')} / {limit.toLocaleString('pt-BR')}</span>
              </section>
            )
          })}
        </div>
      </Disclosure>
    </div>
  )
}

/** Sem acento nem maiúscula, para a busca. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}
