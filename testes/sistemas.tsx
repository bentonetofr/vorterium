// Janela de escolha do sistema da campanha (só no `npm run dev`): /testes/sistemas.html   (?tema=claro)
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import { SystemPickerModal } from '../src/features/campaigns/components/SystemPickerModal'
import { SYSTEMS_CATALOG } from '../src/shared/constants/systems'

if (new URLSearchParams(location.search).get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')

createRoot(document.getElementById('root')!).render(
  <SystemPickerModal systems={SYSTEMS_CATALOG.filter((s) => !s.variantOf)} current="altherium" guarded={['vampiro']} onPick={() => {}} onClose={() => {}} />,
)
