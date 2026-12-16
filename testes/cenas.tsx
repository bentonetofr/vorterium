// Galeria das Cenas com dados de mentira (só no `npm run dev`): /testes/cenas.html
//   (sem nada)  a aba Cenas inteira, como no site (lista, mapa e editor)   ?cena=s1  já com a cena aberta
//   ?secao=palco|elenco|jogo|segredos|caminhos|conseq|notas|mapa|avisos   só uma seção, solta
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../src/index.css'
import '../src/styles'
import { DialogHost } from '../src/shared/components/dialogs'
import { defaultCalendar, type TimelineEvent } from '../src/features/chronicle/chroniclePure'
import type { WikiEntry, WikiLink, WikiKind } from '../src/features/wiki/wikiPure'
import { addPathTo, emptyContent, newCast, sceneWarnings, type SceneContent } from '../src/features/scenes/scenesModel'
import type { Scene } from '../src/features/scenes/scenesService'
import { StageSection } from '../src/features/scenes/components/StageSection'
import { CastSection } from '../src/features/scenes/components/CastSection'
import { StakesSection, SecretsSection, NotesSection } from '../src/features/scenes/components/ListSections'
import { PathsSection } from '../src/features/scenes/components/PathsSection'
import { ConsequencesSection } from '../src/features/scenes/components/ConsequencesSection'
import { SceneMap } from '../src/features/scenes/components/SceneMap'
import { SceneSidePanel } from '../src/features/scenes/components/SceneSidePanel'
import { ScenesPanel } from '../src/features/scenes/components/ScenesPanel'
import type { SceneWorld, SectionProps } from '../src/features/scenes/components/sceneTypes'

const e = (id: string, kind: WikiKind, title: string, summary = ''): WikiEntry => ({ id, campaign_id: 'c', kind, title, summary, body: '', cover_url: null, tags: [], facts: [], published: id !== 'x1', created_at: '', updated_at: '' })
const entries = [
  e('p1', 'personagem', 'Lenard Vaelor', 'Herdeiro da casa Vaelor, noivo na cerimônia.'),
  e('p2', 'personagem', 'Alistar Crownswell', 'Conselheiro da coroa, velho e calculista.'),
  e('p3', 'personagem', 'Zalvros III Kaldren', 'Senhor da casa Kaldren, rival dos Vaelor.'),
  e('p4', 'personagem', 'Edras I Kaldren', 'Patriarca já falecido.'),
  e('l1', 'local', 'Salão das Duas Torres', 'Onde o casamento acontece, sob cortinas vermelhas.'),
  e('x1', 'evento', 'A Noite do Véu', 'Entrada ainda escondida dos jogadores.'),
]
const l = (a: string, b: string, relation: string, i: number): WikiLink => ({ id: `l${i}`, campaign_id: 'c', from_id: a, to_id: b, relation, created_at: '' })
const links = [l('p1', 'p3', 'inimigo', 1), l('p2', 'p1', 'aliado', 2), l('p3', 'p4', 'pai-mae', 3), l('p1', 'l1', 'localizado', 4), l('p3', 'l1', 'localizado', 5)]
const events: TimelineEvent[] = [
  { id: 'e1', campaign_id: 'c', title: 'Morte de Edras', summary: '', body: '', category: 'morte', year: 1040, month: 3, day: 2, end_year: null, end_month: null, end_day: null, wiki_entry_id: 'p4', published: true, timeline_id: null, created_at: '', updated_at: '' },
]
const world: SceneWorld = { entries, links, events, calendar: { ...defaultCalendar(), today: { year: 1050, month: 1, day: 1 } } }

const seed = (): SceneContent => {
  let paths = addPathTo(addPathTo([], null), null)
  paths = addPathTo(paths, paths[0].id)
  paths[0].condition = 'Os jogadores denunciam o noivo diante de todos'
  paths[0].outcome = 'O salão se divide. A casa Kaldren exige duelo.'
  paths[0].effects = [{ id: 'f1', type: 'relacao', op: 'criar', fromId: 'p1', toId: 'p3', relation: 'rival' }, { id: 'f2', type: 'avancar', days: 3 }]
  paths[0].children[0].condition = 'Aceitam o duelo'
  paths[1].condition = 'Fogem com a noiva'
  return {
    ...emptyContent(),
    stage: { placeId: 'l1', date: { year: 1050, month: 1, day: 1 }, mood: 'Festivo por fora, tenso por dentro', intro: 'Cortinas vermelhas, cheiro de vinho e cera quente.' },
    cast: [newCast('p1'), newCast('p2'), newCast('p3'), newCast('p4')].map((m, i) => i === 0 ? { ...m, wants: 'Casar antes do amanhecer', hides: 'A dívida com os Kaldren', pressed: 'Cede o salão' } : m),
    stakes: [{ id: 's1', kind: 'ganha', text: 'A aliança das duas casas' }, { id: 's2', kind: 'perde', text: 'A confiança do povo' }],
    secrets: [{ id: 'k1', text: 'O véu da noiva esconde uma marca', knownBy: ['p2', 'p4'], how: 'Uma criada deixa escapar' }, { id: 'k2', text: 'A adaga sob o altar', knownBy: [], how: '' }],
    paths, notes: 'Lembrar: a música para quando o noivo entra.',
  }
}

function Harness() {
  const q = new URLSearchParams(location.search)
  const sec = q.get('secao')
  const [content, setContent] = useState<SceneContent>(seed)
  const props: SectionProps = {
    campaignId: 'c', content, world, sceneId: 's1', scenes: [],
    change: (n) => setContent((c) => (typeof n === 'function' ? n(c) : n)),
    reloadWorld: async () => {},
  }
  const scenes: Scene[] = ['Chegada', 'O casamento sangrento', 'A fuga', 'O duelo', 'Cena solta'].map((title, i) => ({
    id: `s${i}`, campaign_id: 'c', title, status: i === 1 ? 'pronta' : i === 0 ? 'jogada' : 'rascunho', position: i, seeded: true, created_at: '', updated_at: '',
    content: { ...emptyContent(), paths: i === 0 ? [{ ...addPathTo([], null)[0], condition: 'Entram no salão', nextSceneId: 's1' }] : i === 1 ? [{ ...addPathTo([], null)[0], condition: 'Fogem', nextSceneId: 's2' }, { ...addPathTo([], null)[0], condition: 'Duelo', nextSceneId: 's3' }, addPathTo([], null)[0]] : [] },
  }))
  const warns = sceneWarnings(content, { ...world, calendar: world.calendar })
  if (!sec) {
    const withContent = scenes.map((sc) => sc.id === 's1' ? { ...sc, content: seed() } : sc)
    const campaign = { id: 'c', name: 'Altherium', role: 'master' } as never
    return (
      <MemoryRouter initialEntries={[q.get('cena') ? `/?cena=${q.get('cena')}` : '/']}>
        <div style={{ maxWidth: 1180, margin: '24px auto', padding: '0 16px', minWidth: 0, width: '100%', boxSizing: 'border-box' }}><ScenesPanel campaign={campaign} preview={{ scenes: withContent, world }} /></div>
        <DialogHost />
      </MemoryRouter>
    )
  }
  return (
    <MemoryRouter>
      <div style={{ maxWidth: 1100, margin: '24px auto', padding: '0 16px', minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
        {sec === 'palco' && <StageSection {...props} />}
        {sec === 'elenco' && <CastSection {...props} />}
        {sec === 'jogo' && <StakesSection {...props} />}
        {sec === 'segredos' && <SecretsSection {...props} />}
        {sec === 'caminhos' && <PathsSection {...props} />}
        {sec === 'conseq' && <ConsequencesSection {...props} />}
        {sec === 'notas' && <NotesSection {...props} />}
        {sec === 'mapa' && <SceneMap scenes={scenes} onOpen={() => {}} />}
        {sec === 'tela' && (
          <div className="scene-work">
            <SceneSidePanel entries={entries} links={links} scenes={scenes} currentId="s1" events={events} calendar={world.calendar} onAdd={() => {}} />
            <div className="board"><header className="board-header"><div className="board-header__side"><button className="board-header__btn">?</button></div></header><div className="board-viewport" /></div>
          </div>
        )}
        {sec === 'avisos' && <ul>{warns.map((w) => <li key={w.id}>{w.level}: {w.text}</li>)}</ul>}
      </div>
      <DialogHost />
    </MemoryRouter>
  )
}

createRoot(document.getElementById('root')!).render(<Harness />)
