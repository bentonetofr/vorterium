import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import { confirmDialog, promptDialog } from '../../../shared/components/dialogs'
import { SCENE_STATUSES, statusLabel, type SceneStatus } from '../scenesPure'
import { createScene, deleteScene, listScenes, updateScene, type Scene } from '../scenesService'
import { SceneWorkspace } from './SceneWorkspace'
import './Scenes.css'

// ────────────────────────────────────────────────────────
// Aba Cenas (só do mestre): a lista de cenas da campanha e, ao abrir uma,
// a tela dela. A cena aberta fica na URL (?cena=<id>), então o botão voltar
// do navegador leva da cena pra lista.
// ────────────────────────────────────────────────────────

export function ScenesPanel({ campaign }: { campaign: CampaignWithRole }) {
  const [params, setParams] = useSearchParams()
  const [scenes, setScenes] = useState<Scene[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const openId = params.get('cena')

  const load = useCallback(() => {
    listScenes(campaign.id).then(setScenes).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Não foi possível carregar as cenas.'))
  }, [campaign.id])

  useEffect(() => { load() }, [load])

  const open = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('cena', id); else next.delete('cena')
    setParams(next)
  }

  const patch = (id: string, change: Partial<Scene>) => setScenes((list) => list?.map((s) => s.id === id ? { ...s, ...change } : s) ?? list)
  const onSeeded = useCallback((id: string) => patch(id, { seeded: true }), [])

  async function add() {
    const title = await promptDialog({ title: 'Nova cena', label: 'Nome da cena', placeholder: 'O casamento sangrento', maxLength: 120, confirmLabel: 'Criar' })
    if (!title?.trim()) return
    try {
      const s = await createScene(campaign.id, title, scenes?.length ?? 0)
      setScenes((list) => [...(list ?? []), s])
      open(s.id)
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível criar a cena.') }
  }

  async function rename(s: Scene) {
    const title = await promptDialog({ title: 'Renomear cena', label: 'Nome da cena', initial: s.title, maxLength: 120 })
    if (!title?.trim() || title.trim() === s.title) return
    patch(s.id, { title: title.trim() })
    void updateScene(s.id, { title: title.trim() }).catch(load)
  }

  function setStatus(s: Scene, status: SceneStatus) {
    patch(s.id, { status })
    void updateScene(s.id, { status }).catch(load)
  }

  async function remove(s: Scene) {
    const ok = await confirmDialog({ title: 'Apagar a cena?', message: `"${s.title}" e tudo que está nela (cartões, anotações, setas) será apagado. Isso não dá pra desfazer.`, confirmLabel: 'Apagar', tone: 'danger' })
    if (!ok) return
    try {
      await deleteScene(s.id)
      setScenes((list) => list?.filter((x) => x.id !== s.id) ?? list)
      if (openId === s.id) open(null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível apagar a cena.') }
  }

  if (campaign.role !== 'master') return <p className="board-state">As cenas são só do mestre.</p>
  if (error && !scenes) return <p className="board-state board-state--error" role="alert">{error}</p>
  if (!scenes) return <Loader />

  const current = openId ? scenes.find((s) => s.id === openId) : undefined
  if (current) {
    return <SceneWorkspace campaign={campaign} scene={current} scenes={scenes} onBack={() => open(null)} onOpen={open} onSeeded={onSeeded} />
  }

  return (
    <section className="scenes">
      <header className="scenes__head">
        <div>
          <h3 className="scenes__title">Cenas</h3>
          <p className="scenes__sub">Monte cada cena com o elenco, o palco, os segredos e os caminhos possíveis. Só os mestres veem.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void add()}>Nova cena</button>
      </header>

      {error && <p className="board-state board-state--error" role="alert">{error}</p>}

      {scenes.length === 0 ? (
        <div className="scenes__empty">
          <p><strong>Nenhuma cena ainda.</strong></p>
          <p>Crie a primeira, por exemplo "O casamento sangrento". Ela já nasce com os sete espaços: Palco, Elenco, Em jogo, Segredos e pistas, Caminhos, Consequências e Anotações livres.</p>
        </div>
      ) : (
        <ul className="scenes__grid">
          {scenes.map((s) => (
            <li key={s.id} className={`scene-card scene-card--${s.status}`}>
              <button type="button" className="scene-card__open" onClick={() => open(s.id)}>
                <span className="scene-card__status">{statusLabel(s.status)}</span>
                <strong className="scene-card__name">{s.title}</strong>
              </button>
              <div className="scene-card__tools">
                <select value={s.status} onChange={(e) => setStatus(s, e.target.value as SceneStatus)} aria-label="Situação da cena">
                  {SCENE_STATUSES.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
                </select>
                <button type="button" className="scene-card__link" onClick={() => void rename(s)}>Renomear</button>
                <button type="button" className="scene-card__link scene-card__link--danger" onClick={() => void remove(s)}>Apagar</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
