import { useCallback, useEffect, useState } from 'react'
import { ModalOverlay } from '../../../../shared/components/ModalOverlay'
import { confirmDialog } from '../../../../shared/components/dialogs'
import { BACKUP_LIMIT, backupTitle, decodeBackupCode, deletePhrase, encodeBackupCode, matchesDeletePhrase, sheetHasContent } from '../model/backup'
import type { DhSheetData } from '../model/types'
import { createBackup, deleteBackup, listBackups, type DhBackup } from '../services/dhBackupService'
import { deleteDhSheet, type DhSheet as DhSheetRecord } from '../services/dhSheetService'

// ────────────────────────────────────────────────────────
// Gerenciar a própria ficha (só o jogador dono, nunca o mestre): Backup de ficha (guarda cópias na conta, que continuam mesmo se a
// ficha for excluída, e dá para copiar o código e colar numa ficha futura), Refazer ficha (zera tudo e volta às 3 formas de criar)
// e Excluir ficha (só depois de escrever "excluir ficha" e o nome da campanha).
// ────────────────────────────────────────────────────────

type View = 'menu' | 'backups' | 'copypaste' | 'restart' | 'delete'

interface Props {
  data: DhSheetData
  sheet: DhSheetRecord
  campaignName: string
  /** Por onde abrir: o menu com as opções ou direto nos backups / no colar (ficha em branco: só dá para usar um backup ou colar uma ficha). */
  startAt?: 'menu' | 'backups' | 'copypaste'
  onClose: () => void
  /** Zera a ficha e abre as 3 opções de criação. */
  onRestart: () => void
  /** Põe os dados de um backup na ficha. */
  onRestore: (data: DhSheetData) => void
  /** A ficha foi excluída (a tela cria uma nova e vazia). */
  onDeleted: () => void
}

const fmtDate = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

export function DhSheetManage({ data, sheet, campaignName, startAt = 'menu', onClose, onRestart, onRestore, onDeleted }: Props) {
  const [view, setView] = useState<View>(startAt)
  const hasContent = sheetHasContent(data)
  const onlyBackups = startAt !== 'menu'
  const title = { menu: 'Gerenciar ficha', backups: 'Backup de ficha', copypaste: 'Copiar e colar ficha', restart: 'Refazer ficha', delete: 'Excluir ficha' }[view]

  return (
    <ModalOverlay onClose={onClose}>
      <div className="dh-dialog dh-mng" role="dialog" aria-modal="true" aria-label={title}>
        <header className="dh-dialog__head">
          <div>
            {view !== 'menu' && !onlyBackups && <button type="button" className="dh-link dh-mng__back" onClick={() => setView('menu')}>‹ Voltar</button>}
            <h3>{title}</h3>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">×</button>
        </header>

        {view === 'menu' && (
          <div className="dh-mng__menu">
            <button type="button" className="dh-mng__opt" onClick={() => setView('backups')}>
              <b>Backup de ficha</b>
              <span>Guarda uma cópia da ficha na sua conta. Dá para copiar e colar numa ficha futura, mesmo depois de excluir esta.</span>
            </button>
            <button type="button" className="dh-mng__opt" onClick={() => setView('copypaste')}>
              <b>Copiar e colar ficha</b>
              <span>Copia esta ficha como um texto para levar a outra campanha ou mandar a um amigo, ou cola aqui o texto de uma ficha copiada.</span>
            </button>
            <button type="button" className="dh-mng__opt" onClick={() => setView('restart')}>
              <b>Refazer ficha</b>
              <span>Zera esta ficha e volta às três formas de criar: manual, rápida ou por narrativa.</span>
            </button>
            <button type="button" className="dh-mng__opt dh-mng__opt--danger" onClick={() => setView('delete')}>
              <b>Excluir ficha</b>
              <span>Apaga a ficha desta campanha de vez. Você precisa escrever uma frase para confirmar.</span>
            </button>
          </div>
        )}

        {view === 'backups' && (
          <BackupsView data={data} campaignId={sheet.campaign_id} campaignName={campaignName} hasContent={hasContent}
            onUse={(d) => { onRestore(d); onClose() }} />
        )}

        {view === 'copypaste' && (
          <CopyPasteView data={data} campaignId={sheet.campaign_id} campaignName={campaignName} hasContent={hasContent}
            onUse={(d) => { onRestore(d); onClose() }} />
        )}

        {view === 'restart' && (
          <RestartView hasContent={hasContent} data={data} campaignId={sheet.campaign_id} campaignName={campaignName} onCancel={() => setView('menu')}
            onDone={() => { onRestart(); onClose() }} />
        )}

        {view === 'delete' && (
          <DeleteView hasContent={hasContent} data={data} sheet={sheet} campaignName={campaignName} onCancel={() => setView('menu')}
            onDone={() => { onDeleted(); onClose() }} />
        )}
      </div>
    </ModalOverlay>
  )
}

// ── Backups ──

function BackupsView({ data, campaignId, campaignName, hasContent, onUse }: { data: DhSheetData; campaignId: string; campaignName: string; hasContent: boolean; onUse: (d: DhSheetData) => void }) {
  const [list, setList] = useState<DhBackup[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [paste, setPaste] = useState('')
  const [manual, setManual] = useState<string | null>(null)

  const load = useCallback(async () => {
    try { setList(await listBackups()); setError(null) } catch (e) { setError(message(e, 'Não foi possível carregar os backups.')) }
  }, [])
  useEffect(() => { void load() }, [load])

  async function run(job: () => Promise<void>) {
    setBusy(true); setError(null); setNote(null)
    try { await job() } catch (e) { setError(message(e, 'Algo deu errado.')) } finally { setBusy(false) }
  }

  const saveNow = () => run(async () => {
    const b = await createBackup({ campaignId, campaignName, data })
    setList((l) => [b, ...(l ?? [])])
    setNote(`Backup salvo: ${backupTitle(b.data)}.`)
  })

  async function copy(code: string) {
    try { await navigator.clipboard.writeText(code); setNote('Código copiado. Cole numa ficha nova, em “Colar um código”.'); setManual(null) } catch { setManual(code) }
  }

  const use = (b: DhBackup) => run(async () => {
    const ok = await confirmDialog({
      title: 'Usar este backup na ficha?',
      message: `A ficha atual será substituída por “${backupTitle(b.data)}”.${hasContent ? ' Antes, guardo uma cópia da ficha atual nos seus backups.' : ''}`,
      confirmLabel: 'Usar o backup',
    })
    if (!ok) return
    if (hasContent) { try { await createBackup({ campaignId, campaignName, label: 'Antes de usar um backup', data }) } catch { /* sem espaço para a cópia: segue, a pessoa já confirmou */ } }
    onUse(b.data)
  })

  const remove = (b: DhBackup) => run(async () => {
    if (!(await confirmDialog({ title: 'Apagar este backup?', message: `“${backupTitle(b.data)}” some dos seus backups e não dá para desfazer.`, confirmLabel: 'Apagar', tone: 'danger' }))) return
    await deleteBackup(b.id)
    setList((l) => (l ?? []).filter((x) => x.id !== b.id))
  })

  const importCode = () => run(async () => {
    const d = decodeBackupCode(paste)
    if (!d) throw new Error('Esse código não é de uma ficha de DaggerHeart. Copie o texto inteiro, começando por DHFICHA1:.')
    const b = await createBackup({ campaignId: null, campaignName: null, label: 'Importado de um código', data: d })
    setList((l) => [b, ...(l ?? [])])
    setPaste('')
    setNote(`Importado: ${backupTitle(b.data)}. Use “Usar nesta ficha” para trazê-lo.`)
  })

  return (
    <div className="dh-mng__body">
      <p className="dh-hint">Os backups ficam na sua conta: continuam aqui mesmo se você excluir a ficha, e servem para qualquer campanha de DaggerHeart.</p>

      <div className="dh-mng__row">
        <button type="button" className="btn btn-primary" disabled={busy || !hasContent} onClick={() => void saveNow()}>Salvar backup da ficha atual</button>
        {hasContent && <button type="button" className="btn" disabled={busy} onClick={() => void copy(encodeBackupCode(data))} title="Copia a ficha atual como texto, sem guardar na lista">Copiar a ficha atual</button>}
        {!hasContent && <small className="dh-hint">A ficha ainda está em branco: não há o que guardar.</small>}
      </div>

      {note && <p className="dh-notice" role="status" onClick={() => setNote(null)}>{note}</p>}
      {error && <p className="sheet-feedback sheet-feedback--error" role="alert">{error}</p>}
      {manual && (
        <label className="dh-mng__manual">Não consegui copiar sozinho. Selecione e copie este texto:
          <textarea readOnly rows={3} value={manual} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}

      <h4>Seus backups {list && <small>({list.length} de {BACKUP_LIMIT})</small>}</h4>
      {!list && !error && <p className="dh-hint">Carregando…</p>}
      {list && list.length === 0 && <p className="dh-empty">Nenhum backup ainda.</p>}
      <ul className="dh-mng__list">
        {(list ?? []).map((b) => (
          <li key={b.id} className="dh-mng__item">
            <div>
              <b>{backupTitle(b.data)}</b>
              <small>{fmtDate(b.created_at)}{b.campaign_name ? ` · ${b.campaign_name}` : ''}{b.label ? ` · ${b.label}` : ''}</small>
            </div>
            <span className="dh-mng__acts">
              <button type="button" className="dh-link" disabled={busy} onClick={() => void use(b)}>Usar nesta ficha</button>
              <button type="button" className="dh-link" disabled={busy} onClick={() => void copy(encodeBackupCode(b.data))}>Copiar código</button>
              <button type="button" className="dh-link dh-link--danger" disabled={busy} onClick={() => void remove(b)}>Apagar</button>
            </span>
          </li>
        ))}
      </ul>

      <h4>Colar um código</h4>
      <p className="dh-hint">Tem um código de backup (começa com DHFICHA1:)? Cole aqui para guardá-lo na lista.</p>
      <textarea className="dh-mng__paste" rows={3} value={paste} placeholder="DHFICHA1:…" aria-label="Código de backup" onChange={(e) => setPaste(e.target.value)} />
      <div className="dh-dialog__foot">
        <button type="button" className="btn" disabled={busy || paste.trim() === ''} onClick={importCode}>Guardar este código</button>
      </div>
    </div>
  )
}

// ── Copiar e colar ──

function CopyPasteView({ data, campaignId, campaignName, hasContent, onUse }: { data: DhSheetData; campaignId: string; campaignName: string; hasContent: boolean; onUse: (d: DhSheetData) => void }) {
  const [paste, setPaste] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [manual, setManual] = useState<string | null>(null)
  const [backup, setBackup] = useState(true)

  async function copy() {
    const code = encodeBackupCode(data)
    setError(null)
    try { await navigator.clipboard.writeText(code); setNote('Ficha copiada! Agora é só colar (Ctrl+V) onde quiser, ou em “Colar uma ficha” de outra ficha.'); setManual(null) } catch { setManual(code); setNote(null) }
  }

  /** Confere o texto, pede confirmação e troca a ficha atual por ele (guardando antes uma cópia, se a pessoa quiser). */
  async function apply(text: string) {
    setError(null); setNote(null)
    const d = decodeBackupCode(text)
    if (!d) { setError('Esse texto não é de uma ficha de DaggerHeart. Copie o texto inteiro, começando por DHFICHA1:.'); return }
    setBusy(true)
    try {
      const ok = await confirmDialog({
        title: 'Colar esta ficha?',
        message: hasContent ? `A ficha atual será substituída por “${backupTitle(d)}”.${backup ? ' Antes, guardo uma cópia da atual nos seus backups.' : ''}` : `A ficha será montada como “${backupTitle(d)}”.`,
        confirmLabel: 'Colar a ficha',
      })
      if (!ok) { setBusy(false); return }
      if (hasContent && backup) { try { await createBackup({ campaignId, campaignName, label: 'Antes de colar uma ficha', data }) } catch { /* sem espaço para a cópia: segue, a pessoa já confirmou */ } }
      onUse(d)
    } catch (e) { setError(message(e, 'Não foi possível colar a ficha.')); setBusy(false) }
  }

  /** Cola direto da área de transferência; se o navegador não deixar ler, a pessoa cola no campo abaixo. */
  async function pasteFromClipboard() {
    let text = ''
    try { text = await navigator.clipboard.readText() } catch { setError('O navegador não deixou ler a área de transferência. Cole o texto (Ctrl+V) no campo abaixo.'); return }
    if (!text.trim()) { setError('A área de transferência está vazia. Copie uma ficha primeiro.'); return }
    setPaste(text)
    await apply(text)
  }

  return (
    <div className="dh-mng__body">
      <h4>Copiar</h4>
      <p className="dh-hint">Copia a ficha inteira como um texto (começa com DHFICHA1:). Dá para colar numa ficha de qualquer campanha de DaggerHeart, a sua ou a de um amigo.</p>
      <div className="dh-mng__row">
        <button type="button" className="btn btn-primary" disabled={!hasContent} onClick={() => void copy()}>Copiar esta ficha</button>
        {!hasContent && <small className="dh-hint">A ficha ainda está em branco: não há o que copiar.</small>}
      </div>
      {manual && (
        <label className="dh-mng__manual">Não consegui copiar sozinho. Selecione e copie este texto:
          <textarea readOnly rows={3} value={manual} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
      {note && <p className="dh-notice" role="status" onClick={() => setNote(null)}>{note}</p>}

      <h4>Colar</h4>
      <p className="dh-hint">{hasContent ? 'Cola o texto de uma ficha copiada e troca esta ficha por ela.' : 'Cola o texto de uma ficha copiada para montar esta ficha.'}</p>
      <div className="dh-mng__row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void pasteFromClipboard()} title="Lê o que você copiou e já troca a ficha">Colar uma ficha</button>
      </div>
      <textarea className="dh-mng__paste" rows={3} value={paste} placeholder="Ou cole o texto aqui: DHFICHA1:…" aria-label="Texto da ficha copiada" onChange={(e) => setPaste(e.target.value)} />
      <SaveFirst hasContent={hasContent} checked={backup} onChange={setBackup} label="Guardar um backup da ficha atual antes de colar (recomendado)" />
      {error && <p className="sheet-feedback sheet-feedback--error" role="alert">{error}</p>}
      <div className="dh-dialog__foot">
        <button type="button" className="btn" disabled={busy || paste.trim() === ''} onClick={() => void apply(paste)}>Colar o texto acima</button>
      </div>
    </div>
  )
}

// ── Refazer ──

function SaveFirst({ hasContent, checked, onChange, label }: { hasContent: boolean; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  if (!hasContent) return null
  return <label className="dh-check dh-mng__save"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>
}

function RestartView({ hasContent, data, campaignId, campaignName, onCancel, onDone }: { hasContent: boolean; data: DhSheetData; campaignId: string; campaignName: string; onCancel: () => void; onDone: () => void }) {
  const [backup, setBackup] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function go() {
    setBusy(true); setError(null)
    try {
      if (hasContent && backup) await createBackup({ campaignId, campaignName, label: 'Antes de refazer', data })
      onDone()
    } catch (e) { setError(message(e, 'Não foi possível refazer a ficha.')); setBusy(false) }
  }

  return (
    <div className="dh-mng__body">
      <p>Isso <b>zera toda a ficha</b>: classe, atributos, cartas, equipamento, nível, marcadores e anotações. Depois, você escolhe de novo como montar: <b>manual</b>, <b>rápida</b> ou <b>por narrativa</b>.</p>
      <SaveFirst hasContent={hasContent} checked={backup} onChange={setBackup} label="Guardar um backup da ficha atual antes de refazer (recomendado)" />
      {error && <p className="sheet-feedback sheet-feedback--error" role="alert">{error}</p>}
      <div className="dh-dialog__foot">
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void go()}>{busy ? 'Refazendo…' : 'Refazer ficha'}</button>
      </div>
    </div>
  )
}

// ── Excluir ──

function DeleteView({ hasContent, data, sheet, campaignName, onCancel, onDone }: { hasContent: boolean; data: DhSheetData; sheet: DhSheetRecord; campaignName: string; onCancel: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState('')
  const [backup, setBackup] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const phrase = deletePhrase(campaignName)
  const ok = matchesDeletePhrase(typed, campaignName)

  async function go() {
    if (!ok) return
    setBusy(true); setError(null)
    try {
      if (hasContent && backup) await createBackup({ campaignId: sheet.campaign_id, campaignName, label: 'Antes de excluir', data })
      await deleteDhSheet(sheet.id)
      onDone()
    } catch (e) { setError(message(e, 'Não foi possível excluir a ficha.')); setBusy(false) }
  }

  return (
    <div className="dh-mng__body">
      <p>A ficha desta campanha será <b>apagada de vez</b>. Você ficará com uma ficha nova e vazia, e o mestre deixa de ver a atual.</p>
      <SaveFirst hasContent={hasContent} checked={backup} onChange={setBackup} label="Guardar um backup antes de excluir (recomendado)" />
      <label className="dh-mng__confirm">Para confirmar, escreva: <code>{phrase}</code>
        <input type="text" value={typed} autoComplete="off" spellCheck={false} placeholder={phrase} onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && ok && !busy) void go() }} />
      </label>
      {error && <p className="sheet-feedback sheet-feedback--error" role="alert">{error}</p>}
      <div className="dh-dialog__foot">
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="button" className="btn btn-danger" disabled={!ok || busy} onClick={() => void go()}>{busy ? 'Excluindo…' : 'Excluir ficha'}</button>
      </div>
    </div>
  )
}
