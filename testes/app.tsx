// ────────────────────────────────────────────────────────
// Prévia do site logado DE VERDADE (só no `npm run dev`; fora do build): /testes/app.html
// Monta o PrivateLayout real (trilho, menu da campanha, doca, botões do canto) com as páginas
// reais (Campanhas, Visão geral, Sessão...), sobre um banco falso na memória e uma sessão falsa.
// ?rota=/campanhas | /campanhas/c1/visao-geral | /campanhas/c1/mesa-sessao | /campanhas/c1/membros ...
// ?papel=jogador abre como jogador; ?tema=light no claro; ?paleta=cartografo na variante C.
// ────────────────────────────────────────────────────────
import { seedFakeDb } from './_ficha-viva-db'
import { createRoot } from 'react-dom/client'
import '../src/styles'

const params = new URLSearchParams(location.search)
if (params.get('tema') === 'light') document.documentElement.setAttribute('data-theme', 'light')
if (params.get('paleta') === 'cartografo') document.documentElement.setAttribute('data-palette', 'cartografo')
const rota = params.get('rota') ?? '/campanhas'
const jogador = params.get('papel') === 'jogador'

// sessão falsa (o cliente do Supabase lê do armazenamento e não vai à rede)
const ref = new URL(import.meta.env.VITE_SUPABASE_URL as string).hostname.split('.')[0]
const me = { id: 'u-eu', aud: 'authenticated', role: 'authenticated', email: 'fulano@exemplo.com', app_metadata: {}, user_metadata: { display_name: 'Fulano de Tal' }, created_at: new Date().toISOString() }
localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
  access_token: 'fake', refresh_token: 'fake', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: me,
}))
// "Continuar de onde parou" aponta pra campanha 1
try { localStorage.setItem(`vorterium:ultima-campanha:${me.id}`, JSON.stringify({ campaignId: 'c1', section: 'mesa-sessao', at: Date.now() })) } catch { /* sem armazenamento */ }
// avisos de novidade já vistos (senão a janela do patch cobre a tela da prévia)
try { localStorage.setItem(`vorterium:patch-visto:2.0:${me.id}`, '1'); localStorage.setItem(`vorterium:betinha-visto:${me.id}`, '1') } catch { /* sem armazenamento */ }
// o banco falso responde 401 em /auth/v1: aqui o "quem sou eu" devolve a conta falsa
const dbFetch = window.fetch
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (url.includes('/auth/v1/user')) return new Response(JSON.stringify(me), { status: 200, headers: { 'Content-Type': 'application/json' } })
  return dbFetch(input, init)
}

const enc = (svg: string) => encodeURIComponent(svg).replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/'/g, '%27')
// Capa de teste: uma serra ao entardecer (SVG), no lugar de uma foto enviada pelo mestre.
const capa = 'data:image/svg+xml,' + enc(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 700' preserveAspectRatio='xMidYMid slice'>
<defs><linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3b2a4f'/><stop offset='.55' stop-color='#c0623a'/><stop offset='1' stop-color='#f0b45a'/></linearGradient></defs>
<rect width='1600' height='700' fill='url(#c)'/><circle cx='1180' cy='330' r='92' fill='#ffd98a' opacity='.9'/>
<path d='M0 470 220 300 380 420 600 250 820 400 1020 290 1250 430 1420 330 1600 410V700H0Z' fill='#5a3346'/>
<path d='M0 540 180 430 360 520 560 400 760 500 980 410 1200 520 1400 440 1600 520V700H0Z' fill='#33203a'/>
<path d='M0 610 260 540 520 600 760 530 1040 610 1300 560 1600 620V700H0Z' fill='#1a1222'/>
<path d='M1300 560 1312 470 1324 560Z' fill='#1a1222'/><rect x='1306' y='450' width='12' height='26' fill='#1a1222'/></svg>`)

const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString()
const day = (d: number) => { const t = new Date(Date.now() + d * 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
const camp = (id: string, name: string, system: string, master: string, cover: string | null, description: string | null) =>
  ({ id, name, system, master_id: master, description, cover_url: cover, status: 'active', created_at: ago(90000 - Number(id.slice(1)) * 100), updated_at: ago(30) })
const c1 = camp('c1', 'A Coroa de Cinzas', 'dnd5e', jogador ? 'u-mestre' : 'u-eu', capa, 'Quatro herdeiros de um reino queimado atravessam o Vale de Cinzaforte atrás da coroa que incendiou o mundo.')
const c2 = camp('c2', 'O Legado', 'altherium', 'u-mestre', null, 'Jovens em busca de salvar o seu povo e as suas histórias.')
const c3 = camp('c3', 'Teste de Mesa', 'daggerheart', 'u-eu', null, null)
const prof = (id: string, name: string) => ({ id, display_name: name, email: `${id}@exemplo.com`, avatar_url: null })
const PEOPLE = [prof('u-eu', 'Fulano de Tal'), prof('u-mestre', 'Bruna'), prof('u-2', 'Lucas'), prof('u-3', 'Ana'), prof('u-4', 'Rui')]
let n = 0
const member = (c: typeof c1, uid: string, role: 'master' | 'player') => ({
  id: `m${++n}`, campaign_id: c.id, user_id: uid, role, created_at: ago(80000 - n), campaigns: c, profiles: PEOPLE.find((p) => p.id === uid),
})

seedFakeDb({
  site_features: ['wiki', 'cenas', 'grafo', 'genealogia', 'calendario', 'cronos', 'dnd5e', 'daggerheart'].map((key) => ({ key, enabled: true, updated_at: ago(1) })),
  campaign_members: [
    member(c1, 'u-eu', jogador ? 'player' : 'master'),
    ...(jogador ? [member(c1, 'u-mestre', 'master')] : []),
    member(c1, 'u-2', 'player'), member(c1, 'u-3', 'player'), member(c1, 'u-4', 'player'),
    member(c2, 'u-eu', 'player'), member(c2, 'u-mestre', 'master'),
    member(c3, 'u-eu', 'master'),
  ],
  campaign_sessions: [
    { id: 's23', campaign_id: 'c1', title: 'Episódio 23 · O Salão do Barão', status: 'planned', session_date: day(0), created_at: ago(500), updated_at: ago(400) },
    ...Array.from({ length: 22 }, (_, i) => ({ id: `s${i + 1}`, campaign_id: 'c1', title: `Episódio ${i + 1}`, status: 'completed', session_date: day(-7 * (22 - i)), created_at: ago(90000 - i), updated_at: ago(9000 - i) })),
  ],
  campaign_presence: ['u-eu', 'u-2', 'u-3'].map((u) => ({ campaign_id: 'c1', user_id: u, last_seen_at: ago(0.2) })),
  campaign_notes: [{ id: 'n1', campaign_id: 'c1', title: 'Quem envenenou o Barão Ulric?', updated_at: ago(140), created_at: ago(900) }],
  // classe, nível, PV e condições: o painel "O grupo" da Visão geral lê isso das fichas que já carrega
  dnd_character_sheets: ([
    ['Thaela', 'Patrulheira', 31, 38, []], ['Borin', 'Clérigo', 22, 40, ['poisoned']],
    ['Mirela', 'Ladina', 27, 27, []], ['Kael', 'Mago', 9, 24, ['frightened']],
  ] as const).map(([name, cls, hp, max, conds], i) => ({ id: `d${i}`, campaign_id: 'c1', user_id: `u-${i + 1}`, character_name: name, class_name: cls, level: 6, hp_current: hp, hp_max: max, hp_temp: 0, conditions: [...conds], exhaustion: 0, is_npc: false, data: {}, created_at: ago(9000), updated_at: ago(30) })),
})

;(async () => {
  const { MemoryRouter, Routes, Route } = await import('react-router-dom')
  const { AuthProvider } = await import('../src/features/auth/AuthProvider')
  const { PrivateLayout } = await import('../src/app/layouts/PrivateLayout')
  const { CampaignsPage } = await import('../src/features/campaigns/pages/CampaignsPage')
  const { CampaignAreaLayout } = await import('../src/features/campaigns/pages/CampaignAreaLayout')
  const { MorePage } = await import('../src/features/more/pages/MorePage')
  const { DialogHost } = await import('../src/shared/components/dialogs')
  createRoot(document.getElementById('root')!).render(
    <MemoryRouter initialEntries={[rota]}>
      <AuthProvider>
        <Routes>
          <Route element={<PrivateLayout />}>
            <Route path="/campanhas" element={<CampaignsPage />} />
            <Route path="/campanhas/:campaignId/*" element={<CampaignAreaLayout />} />
            <Route path="/mais" element={<MorePage />} />
            <Route path="*" element={<p style={{ padding: 32 }}>Página fora da prévia.</p>} />
          </Route>
        </Routes>
        <DialogHost />
      </AuthProvider>
    </MemoryRouter>,
  )
})()
