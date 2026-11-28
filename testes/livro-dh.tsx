// Teste visual da aba Livro do DaggerHeart (só no `npm run dev`): /testes/livro-dh.html — o painel do livro como aparece na Mesa da Sessão.
import { createRoot } from 'react-dom/client'
import '../src/styles'
import { RulebookHostProvider } from '../src/features/rulebook/RulebookHost'
import { RulebookPanel, hasRulebook } from '../src/features/rulebook/components/RulebookPanel'

createRoot(document.getElementById('root')!).render(
  <RulebookHostProvider>
    <div style={{ padding: 16, width: '100%', maxWidth: 1100, margin: '0 auto', boxSizing: 'border-box' }}>
      <p style={{ color: '#a0a5ba', fontSize: 13 }}>hasRulebook(daggerheart) = {String(hasRulebook('daggerheart'))}</p>
      <RulebookPanel system="daggerheart" />
    </div>
  </RulebookHostProvider>,
)
