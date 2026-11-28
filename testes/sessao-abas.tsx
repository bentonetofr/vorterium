// Teste da troca de abas da Mesa da Sessão de DaggerHeart (só no `npm run dev`): /testes/sessao-abas.html — banco falso na memória, sem login.
// Confere que cada aba volta exatamente onde estava (rolagem, janelas, ficha aberta, página do livro).
// Limpe o que é lembrado com: localStorage.removeItem('vorterium:janelas:c1'); localStorage.removeItem('vorterium:livro:daggerheart')
import { seedFakeDb } from './_ficha-viva-db'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../src/styles'
import { AuthProvider } from '../src/features/auth/AuthProvider'
import { CurrentCampaignProvider } from '../src/features/campaigns/CurrentCampaignContext'
import { SessionTablePanel } from '../src/features/campaigns/components/SessionTablePanel'
import { MesaStreamProvider } from '../src/features/mesa/MesaStreamProvider'
import { ScreenShareProvider } from '../src/features/mesa/screen/ScreenShareProvider'
import { RulebookHostProvider } from '../src/features/rulebook/RulebookHost'
import { DialogHost } from '../src/shared/components/dialogs'
import { emptySheet } from '../src/features/sheets/daggerheart/model/defaults'
import { ENVIRONMENT_PRESETS, emptyAdversary } from '../src/features/sheets/daggerheart/model/gm'
import type { CampaignWithRole } from '../src/shared/types'

const campaign: CampaignWithRole = {
  id: 'c1', name: 'Campanha de teste', system: 'daggerheart', master_id: 'm1', description: null, cover_url: null, status: 'active',
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', role: 'master',
}
const t = (n: number) => `2026-01-0${n}T00:00:00Z`
const sheet = (id: string, name: string, extra: Record<string, unknown>, npc = false) => ({
  id, campaign_id: 'c1', user_id: npc ? 'm1' : `u-${id}`, character_name: name, is_npc: npc, npc_visible: npc, created_at: t(Number(id.slice(-1)) || 1), updated_at: t(1),
  data: { ...emptySheet('feiticeiro'), started: true, name, subclassKey: 'primordialista', ancestryKey: 'elfo', communityKey: 'erudita', ...extra },
})

seedFakeDb({
  site_features: [{ key: 'daggerheart', enabled: true, updated_at: t(1) }],
  dh_sheets: [
    sheet('p1', 'tESTE FADINHA', { hpMarked: 2, stressMarked: 1, hope: 4 }),
    sheet('p2', 'Marlowe Fairwind', { hpMarked: 4, stressMarked: 3, hope: 2, level: 3 }),
    sheet('n1', 'vlevors', { hpMarked: 1 }, true),
    sheet('n2', 'zdfvgbfd', { classKey: 'guardiao', subclassKey: null, level: 2 }, true),
  ],
  dh_gm_sheets: [
    { id: 'g1', campaign_id: 'c1', kind: 'adversary', visible: true, data: { ...emptyAdversary(), name: 'Lobo Sombrio', hp: 6, hpMarked: 3 }, created_at: t(1), updated_at: t(1) },
    { id: 'g3', campaign_id: 'c1', kind: 'environment', visible: true, data: ENVIRONMENT_PRESETS[0].build(), created_at: t(3), updated_at: t(3) },
  ],
  dh_fear: [{ campaign_id: 'c1', value: 4 }],
})

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <AuthProvider>
      <CurrentCampaignProvider initial={campaign}>
        <MesaStreamProvider>
          <ScreenShareProvider>
            <RulebookHostProvider>
              <div style={{ padding: 16, width: '100%', maxWidth: 1100, margin: '0 auto', boxSizing: 'border-box' }}>
                <SessionTablePanel campaign={campaign} currentUserId="m1" />
              </div>
              <DialogHost />
            </RulebookHostProvider>
          </ScreenShareProvider>
        </MesaStreamProvider>
      </CurrentCampaignProvider>
    </AuthProvider>
  </MemoryRouter>,
)
