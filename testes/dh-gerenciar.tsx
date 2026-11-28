// Teste da ficha do JOGADOR de DaggerHeart com excluir, refazer e backup (só no `npm run dev`): /testes/dh-gerenciar.html.
// Banco falso na memória (_ficha-viva-db.ts), sem login. `?mestre=1` mostra a MESMA ficha como o mestre a vê (sem os botões de gerenciar).
// Excluir cria uma ficha nova e vazia, como o site faz.
import { seedFakeDb } from './_ficha-viva-db'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/styles'
import { DialogHost } from '../src/shared/components/dialogs'
import { DhSheet } from '../src/features/sheets/daggerheart/components/DhSheet'
import { emptySheet } from '../src/features/sheets/daggerheart/model/defaults'
import { armorToSlot, weaponToSlot } from '../src/features/sheets/daggerheart/model/gear'
import { armorEntry } from '../src/features/sheets/daggerheart/catalog/armor'
import { weaponEntry } from '../src/features/sheets/daggerheart/catalog/weapons'
import type { DhSheet as DhSheetRecord } from '../src/features/sheets/daggerheart/services/dhSheetService'

const master = new URLSearchParams(location.search).has('mestre')
const campaignName = 'A Torre Partida'
const t = '2026-01-01T00:00:00Z'

const pronta = {
  ...emptySheet('guardiao'),
  started: true, name: 'Brasa', level: 3, subclassKey: 'baluarte', ancestryKey: 'galapa', communityKey: 'disciplinada',
  traits: { agility: 1, strength: 2, finesse: -1, instinct: 0, presence: 1, knowledge: 0 },
  armor: armorToSlot(armorEntry('gambeson-armor')!), primary: weaponToSlot(weaponEntry('mace')!),
  experiences: [{ id: 'a', name: 'Guarda-costas', mod: 2 }],
}
let seq = 1
const row = (data: unknown): DhSheetRecord => ({ id: `s${seq++}`, campaign_id: 'c1', user_id: 'u1', character_name: null, data, created_at: t, updated_at: t }) as DhSheetRecord

const first = row(pronta)
seedFakeDb({
  dh_sheets: [first],
  dh_sheet_backups: [
    { id: 'b1', campaign_id: 'c1', campaign_name: campaignName, character_name: 'Marlowe', label: 'Antes de refazer', created_at: '2026-02-01T12:00:00Z', data: { ...emptySheet('feiticeiro'), started: true, name: 'Marlowe Fairwind', level: 4 } },
  ],
})

function Demo() {
  const [sheet, setSheet] = useState<DhSheetRecord>(first)
  const [aviso, setAviso] = useState<string | null>(null)
  return (
    <div style={{ padding: 16, maxWidth: 1000, margin: '0 auto' }}>
      {aviso && <div className="sheet-feedback" role="status" onClick={() => setAviso(null)}>{aviso}</div>}
      <DhSheet
        key={sheet.id} sheet={sheet} canEdit playerName={master ? 'Fulano' : undefined}
        manage={master ? undefined : { campaignName, onDeleted: () => { setAviso('Ficha excluída. Criei uma ficha nova e vazia para você; os seus backups continuam salvos.'); setSheet(row(emptySheet())) } }}
      />
      <DialogHost />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
