// Prévia da ficha de DaggerHeart do jogador, com as abas (só no `npm run dev`): /testes/dh-ficha.html
// `?largura=840` põe a ficha numa caixa dessa largura (padrão 1100). `?tema=claro` e `?palette=cartografo` trocam o visual.
// Sem banco: os dados ficam em memória. Serve para medir a altura da parte fixa e de cada aba.
import { createRoot } from 'react-dom/client'
import '../src/styles'
import { AuthProvider } from '../src/features/auth/AuthProvider'
import { DialogHost } from '../src/shared/components/dialogs'
import { armorEntry } from '../src/features/sheets/daggerheart/catalog/armor'
import { weaponEntry } from '../src/features/sheets/daggerheart/catalog/weapons'
import { emptySheet } from '../src/features/sheets/daggerheart/model/defaults'
import { armorToSlot, weaponToSlot } from '../src/features/sheets/daggerheart/model/gear'
import type { DhSheetData } from '../src/features/sheets/daggerheart/model/types'
import { DhSheet } from '../src/features/sheets/daggerheart/components/DhSheet'

const params = new URLSearchParams(location.search)
if (params.get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')
if (params.get('palette')) document.documentElement.setAttribute('data-palette', params.get('palette')!)
const width = Number(params.get('largura')) || undefined

function exemplo(): DhSheetData {
  return {
    ...emptySheet('feiticeiro'), started: true,
    name: 'Marlowe Fairwind', pronouns: 'Ela/Dela', subclassKey: 'primordialista', ancestryKey: 'elfo', communityKey: 'erudita',
    traits: { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 },
    armor: armorToSlot(armorEntry('gambeson-armor')!), primary: weaponToSlot(weaponEntry('dualstaff')!),
    experiences: [{ id: 'a', name: 'Mago Real', mod: 2 }, { id: 'b', name: 'Não Na Minha Guarda', mod: 2 }],
    inventory: ['Poção Menor de Fadiga (recupera 1d4 Pontos de Fadiga)', 'Um orbe sussurrante'],
    loadout: ['rune-ward', 'unleash-chaos'], hpMarked: 2, stressMarked: 1, hope: 3, armorMarked: 1, gold: { handfuls: 3, bags: 1, chests: 0 },
    description: { clothes: 'em camadas', eyes: 'oceano sem fim', body: 'alto', skin: 'rosa', attitude: 'de comandante' },
  }
}

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <div style={{ padding: 16, width: '100%', maxWidth: width ?? 1100, margin: '0 auto' }}>
      <DhSheet sheet={{ id: 'teste', campaign_id: 'x', user_id: 'y', character_name: null, data: exemplo(), created_at: '', updated_at: '' }} canEdit />
    </div>
    <DialogHost />
  </AuthProvider>,
)
