// Galeria dos cards de resumo da mesa do mestre (só no `npm run dev`): /testes/cards-dnd.html (sem login, dados de mentira).
// Usa o card de verdade do site (DndPlayerCard), com os personagens do print do usuário.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { DndPlayerCard } from '../src/features/sheets/dnd/components/DndSheetPanel'
import { cls, makeSheet } from '../src/features/sheets/dnd/components/fixtures'

const players = [
  { who: 'Matheuzinho', sheet: makeSheet({ id: 'a', character_name: 'Klaus Lipanov', race_key: null, race: 'Vampiro', class_name: 'Bruxo 9 / Paladino 1', level: 10, armor_class: 17, initiative_bonus: 3, speed: 9, hp_current: 70, hp_max: 96, hp_temp: 0, conditions: [], exhaustion: 0 }) },
  { who: 'BOLOLOLOLOLO', sheet: makeSheet({ id: 'b', character_name: 'Dahlia', race_key: null, race: 'Harpia', class_name: 'Druida 8 / Bárbaro 1', level: 9, armor_class: 15, initiative_bonus: 3, speed: 9, hp_current: 18, hp_max: 85, hp_temp: 0, conditions: [], exhaustion: 0 }) },
  { who: 'brib', sheet: makeSheet({ id: 'c', character_name: 'Delilah', race_key: null, race: 'Harpia', class_name: 'Clérigo 9', level: 9, armor_class: 17, initiative_bonus: 3, speed: 12, hp_current: 17, hp_max: 85, hp_temp: 0, conditions: [], exhaustion: 0, concentrating_on: 'Bênção' }) },
  { who: 'emuladora2000', sheet: makeSheet({ id: 'd', character_name: 'Ruby Gonzaga', race_key: null, race: 'Tiefling', class_name: 'Pirata 5 / Bardo 3', level: 8, armor_class: 16, initiative_bonus: 6, speed: 9, hp_current: 81, hp_max: 92, hp_temp: 5, conditions: ['poisoned', 'frightened'], exhaustion: 0 }) },
  { who: 'TOP 10', sheet: makeSheet({ id: 'e', character_name: 'Gilium D. Lerion', race_key: null, race: 'Elfo', class_name: 'Patrulheiro 9', level: 9, armor_class: 17, initiative_bonus: 5, speed: 12, hp_current: 106, hp_max: 106, hp_temp: 0, conditions: [], exhaustion: 0 }) },
  { who: 'SARAHAHAHAHA', sheet: makeSheet({ id: 'f', character_name: 'Daldan', race_key: null, race: 'Anão da Colina', class_name: 'Bárbaro 9', level: 9, armor_class: 17, initiative_bonus: 2, speed: 12, hp_current: 81, hp_max: 138, hp_temp: 0, conditions: [], exhaustion: 1 }) },
  { who: 'Fulano', sheet: makeSheet({ id: 'g', character_name: '', race_key: null, race: null, class_name: null, level: 1, armor_class: 10, initiative_bonus: 0, speed: 9, hp_current: 0, hp_max: 12, hp_temp: 0, conditions: [], exhaustion: 0 }) },
]

function Page() {
  const [on, setOn] = useState('c')
  return (
    <div style={{ padding: 12 }}>
      <section className="sheet-panel dsc"><div className="sheet-panel__body"><div className="sheets-list-wrapper"><div className="sheets-cards">
        {players.map((p) => <DndPlayerCard key={p.sheet.id} sheet={p.sheet} ownerLabel={p.who} rows={p.sheet.class_name ? [] : [cls('fighter', 1, true)]} active={on === p.sheet.id} onOpen={() => setOn(p.sheet.id)} />)}
      </div></div></div></section>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
