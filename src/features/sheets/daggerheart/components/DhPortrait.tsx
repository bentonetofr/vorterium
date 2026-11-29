import { useRef, useState, type ChangeEvent } from 'react'
import { AvatarCropEditor } from '../../../users/components/AvatarCropEditor'
import { Presence } from '../../../../shared/components/Presence'
import { DH_PORTRAIT_TYPES, portraitFileProblem } from '../model/portrait'
import { removeDhPortrait, uploadDhPortrait } from '../services/dhPortraitService'

// ────────────────────────────────────────────────────────
// A imagem do personagem no cabeçalho da ficha. Quem edita clica nela para escolher uma foto (abre o recorte, igual ao
// retrato de D&D), e o × remove. Sem edição, só mostra. O endereço vai para dentro da ficha pelo `onChange`.
// ────────────────────────────────────────────────────────

interface Props {
  sheetId: string
  url: string
  canEdit: boolean
  /** Letra mostrada enquanto não há imagem (inicial da classe). */
  initial?: string
  onChange: (url: string) => void
}

export function DhPortrait({ sheetId, url, canEdit, initial, onChange }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const problem = portraitFileProblem(f)
    if (problem) { setError(problem); return }
    setError(null)
    setDraft(f)
  }

  async function save(file: File) {
    setBusy(true)
    try {
      onChange(await uploadDhPortrait(sheetId, file))
      setDraft(null)
      setError(null)
    } catch (e) {
      setDraft(null)
      setError(e instanceof Error ? e.message : 'Não foi possível enviar a imagem.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await removeDhPortrait(sheetId)
      onChange('')
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível remover a imagem.')
    } finally {
      setBusy(false)
    }
  }

  const inner = url
    ? <img key={url} src={url} alt="Imagem do personagem" draggable={false} />
    : <span className="dh-portrait__empty" aria-hidden="true">{canEdit ? <><b>+</b><small>Imagem</small></> : (initial || '?')}</span>

  return (
    <div className="dh-portrait">
      {canEdit
        ? (
          <button type="button" className="dh-portrait__img" onClick={() => fileRef.current?.click()} disabled={busy}
            aria-label={url ? 'Trocar a imagem do personagem' : 'Enviar uma imagem do personagem'} title={url ? 'Trocar a imagem' : 'Enviar uma imagem do personagem'}>
            {inner}
            {busy && <span className="dh-portrait__busy"><span className="spinner spinner--sm" /></span>}
          </button>
        )
        : <div className="dh-portrait__img dh-portrait__img--static">{inner}</div>}
      {canEdit && url && !busy && <button type="button" className="dh-portrait__remove" onClick={remove} aria-label="Remover a imagem" title="Remover a imagem">×</button>}
      {canEdit && <input ref={fileRef} type="file" accept={DH_PORTRAIT_TYPES.join(',')} hidden onChange={onFile} />}
      {error && <p className="dh-portrait__error" role="alert" onClick={() => setError(null)}>{error}</p>}
      <Presence show={!!draft} exitMs={220}>
        {() => draft && (
          <AvatarCropEditor
            file={draft} saving={busy} onCancel={() => setDraft(null)} onSave={save}
            title="Ajustar imagem" description="Escolha o enquadramento que será exibido no cabeçalho da ficha." confirmLabel="Usar esta imagem" theme="dh" shape="square"
          />
        )}
      </Presence>
    </div>
  )
}
