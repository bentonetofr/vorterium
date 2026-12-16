// Teste da aba Fantasma do painel do dono (só no `npm run dev`): /testes/dono-fantasma.html (banco de mentira, sem login).
import { seedFakeDb } from './_ficha-viva-db'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import '../src/app/layouts/PrivateLayout.css'
import '../src/features/owner/OwnerToolsFab.css'
import { AuthProvider } from '../src/features/auth/AuthProvider'
import { CurrentCampaignProvider } from '../src/features/campaigns/CurrentCampaignContext'
import { OwnerGhostTab } from '../src/features/owner/OwnerGhostTab'

const t = '2026-01-01T00:00:00Z'
seedFakeDb({
  campaigns: [
    { id: 'c1', name: 'A Torre Partida', system: 'daggerheart', status: 'active', cover_url: null, created_at: t, master: { id: 'm1', display_name: 'Rafa' }, members: [{ count: 4 }] },
    { id: 'c2', name: 'Sombras de Altherium', system: 'altherium', status: 'active', cover_url: null, created_at: t, master: { id: 'm2', display_name: 'Duda' }, members: [{ count: 5 }] },
    { id: 'c3', name: 'Mesa de quinta', system: 'dnd5e', status: 'active', cover_url: null, created_at: t, master: { id: 'm3', display_name: 'Beto' }, members: [{ count: 3 }] },
  ],
  campaign_members: [],
})

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <AuthProvider>
      <CurrentCampaignProvider>
        <div style={{ minHeight: '100vh', padding: 24, color: '#eee', display: 'flex', justifyContent: 'center' }}>
          <div className="owner-panel fab-panel fab-panel--fit" style={{ position: 'static' }}>
            <div className="owner-panel__head"><span className="owner-panel__titles"><span className="owner-panel__title">Trapaças</span><span className="owner-panel__sub">Só você vê, em qualquer campanha</span></span></div>
            <div className="owner-panel__tabs">
              <button className="owner-panel__tab">Dados</button><button className="owner-panel__tab">Jogadores</button><button className="owner-panel__tab owner-panel__tab--on">Fantasma</button>
            </div>
            <div className="owner-panel__body"><section className="owner-panel__section"><OwnerGhostTab /></section></div>
          </div>
        </div>
      </CurrentCampaignProvider>
    </AuthProvider>
  </MemoryRouter>,
)
