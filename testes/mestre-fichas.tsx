// Teste visual da aba Ficha como MESTRE em D&D e Altherium (só no `npm run dev`): /testes/mestre-fichas.html?sistema=dnd|altherium
// Os jogadores aparecem em cards; clicar abre a ficha numa janela flutuante (arrasta, recolhe, várias ao mesmo tempo), como na DaggerHeart.
// Banco falso na memória (_ficha-viva-db.ts), sem login. `?tema=claro` e `?palette=cartografo` trocam o visual.
// Limpe as janelas lembradas com: localStorage.removeItem('vorterium:janelas:c1')
import { seedFakeDb } from './_ficha-viva-db'
import { createRoot } from 'react-dom/client'
import '../src/styles'
import { AuthProvider } from '../src/features/auth/AuthProvider'
import { DialogHost } from '../src/shared/components/dialogs'
import { QteProvider } from '../src/features/qte/QteProvider'
import { CurrentCampaignProvider } from '../src/features/campaigns/CurrentCampaignContext'
import { supabase } from '../src/shared/lib/supabase'
import { DndSheetPanel } from '../src/features/sheets/dnd/components/DndSheetPanel'
import { AltheriumSheetPanel } from '../src/features/sheets/altherium/components/AltheriumSheetPanel'
import { cls, details, makeData, makeSheet } from '../src/features/sheets/dnd/components/fixtures'

const params = new URLSearchParams(location.search)
const sistema = params.get('sistema') === 'altherium' ? 'altherium' : 'dnd'
if (params.get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')
if (params.get('palette')) document.documentElement.setAttribute('data-palette', params.get('palette')!)
const now = new Date().toISOString()
const example = details()

const dndSheet = (id: string, over: Record<string, unknown>) => ({ ...makeSheet({ id, campaign_id: 'c1', user_id: `u-${id}`, is_npc: false } as never), is_npc: false, ...over })
const alt = (id: string, over: Record<string, unknown>) => ({
  id, campaign_id: 'c1', user_id: `u-${id}`, character_name: 'Gutris', portrait_url: null, level: 2, raiz: 'berserker', genesis: 'guerreiro',
  attr_furia: 6, attr_destino: 2, attr_espirito: 4, attr_impulso: 4, attr_estrategia: 2, attr_runico: 0,
  vitality_roll: 6, vitality_current: 32, vitality_max: 45, equilibrio_roll: 5, equilibrio_current: 12, equilibrio_max: 15,
  fv_roll: null, fv_current: 14, fv_max: 24, pr_roll: null, pr_current: 8, pr_max: 24, cards_current: 20, hacksilvers: 1500, movement_override: null,
  db_pernas: 0, db_bracos: 0, db_tronco: 0, db_cabeca: 0, dano_pernas: 0, dano_bracos: 0, dano_tronco: 0, dano_cabeca: 0,
  berserker_triumphs: [], runaskin_trail: null, runaskin_scene_uses: 0, runaskin_trail_overrides: {},
  pilar_card_mode: 'virtual', pilar_deck: null, recent_triumphs: [], genesis_abilities: [], skald_inspirations: [], notes: null,
  combat_state: {}, resources: {}, survival: {}, companion: {}, is_npc: false, created_at: now, updated_at: now, ...over,
})

seedFakeDb({
  site_features: [{ key: 'dnd5e', enabled: true, updated_at: now }, { key: 'altherium', enabled: true, updated_at: now }],
  dnd_character_sheets: [
    dndSheet('p1', { character_name: 'Aria Valente', class_name: 'Guerreiro 3 / Mago 2', level: 5, hp_current: 30, hp_max: 50 }),
    dndSheet('p2', { character_name: 'Klaus Lipanov', class_name: 'Bruxo 9', level: 9, hp_current: 70, hp_max: 96, armor_class: 17 }),
    dndSheet('p3', { character_name: 'Dahlia', class_name: 'Druida 8', level: 8, hp_current: 18, hp_max: 85, armor_class: 15 }),
  ],
  dnd_character_skills: example.skills, dnd_character_attacks: example.attacks, dnd_character_inventory: example.inventory, dnd_character_spells: example.spells,
  dnd_character_proficiencies: makeData().proficiencies,
  dnd_character_classes: [cls('fighter', 3, true, 'champion'), cls('wizard', 2, false)],
  altherium_character_sheets: [
    alt('a1', { character_name: 'Gutris, O Nascido da Morte' }),
    alt('a2', { character_name: 'Lyra, a Pilar', raiz: 'pilar', vitality_current: 18, vitality_max: 30, equilibrio_current: 8 }),
    alt('a3', { character_name: 'Thok', raiz: 'runaskin', level: 3, vitality_current: 40, vitality_max: 40 }),
  ],
  altherium_character_domains: [], altherium_character_inventory: [], altherium_runes: [],
})

const fakeUser = { id: 'm1', email: 'mestre@vorterium.test' }
supabase.auth.getUser = (async () => ({ data: { user: fakeUser }, error: null })) as unknown as typeof supabase.auth.getUser
supabase.auth.getSession = (async () => ({ data: { session: { user: fakeUser, access_token: 'x', refresh_token: 'x', expires_in: 3600, token_type: 'bearer' } }, error: null })) as unknown as typeof supabase.auth.getSession
supabase.auth.onAuthStateChange = (() => ({ data: { subscription: { unsubscribe() {} } } })) as unknown as typeof supabase.auth.onAuthStateChange

createRoot(document.getElementById('root')!).render(
  <AuthProvider><CurrentCampaignProvider><QteProvider>
    <div style={{ padding: 16, maxWidth: 1100, margin: '0 auto' }}>
      {sistema === 'dnd' ? <DndSheetPanel campaignId="c1" userRole="master" /> : <AltheriumSheetPanel campaignId="c1" userRole="master" />}
      <DialogHost />
    </div>
  </QteProvider></CurrentCampaignProvider></AuthProvider>,
)
