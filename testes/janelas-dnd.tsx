// Galeria das janelas do D&D (só no `npm run dev`): /testes/janelas-dnd.html?j=escolha|pdf|pergunta|lista|numero|resumo (sem login, dados de mentira).
// Usa o próprio card de pergunta do site (ImportQuestionCard) e o mesmo casco das janelas de importar e criar ficha.
import { useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { DndCreateChoice } from '../src/features/sheets/dnd/create/DndCreateChoice'
import { ImportQuestionCard } from '../src/features/sheets/dnd/import/ImportQuestionCard'
import type { Question } from '../src/features/sheets/dnd/import/types'
import { DndAutomationPanel } from '../src/features/sheets/dnd/components/DndAutomationPanel'
import { DndSpellBrowser } from '../src/features/sheets/dnd/components/DndSpellBrowser'
import { DndItemBrowser } from '../src/features/sheets/dnd/components/DndItemBrowser'
import { makeCtx } from '../src/features/sheets/dnd/components/fixtures'
import * as spellCatalog from '../src/features/sheets/dnd/catalog/spells'

const choice: Question = { kind: 'choice', id: 'classe', section: 'Classe', title: 'Qual é a classe do personagem?', body: 'O PDF diz “Guerreiro Brutal”, que não é uma classe do livro. Escolha a mais parecida.', recommended: 'fighter',
  options: [{ value: 'fighter', label: 'Guerreiro', hint: 'Mestre das armas e armaduras.' }, { value: 'barbarian', label: 'Bárbaro', hint: 'Fúria e resistência.' }, { value: 'paladin', label: 'Paladino', hint: 'Juramento sagrado e cura.' }] }
const multi: Question = { kind: 'multi', id: 'magias', section: 'Magias', title: 'Quais magias entram na ficha?', body: 'Marque as que o personagem conhece.',
  options: [{ value: 'a', label: 'Mísseis Mágicos', hint: 'Nível 1 · Evocação', checked: true }, { value: 'b', label: 'Escudo Arcano', hint: 'Nível 1 · Abjuração', checked: true }, { value: 'c', label: 'Bola de Fogo', hint: 'Nível 3 · Evocação', checked: false }] }
const num: Question = { kind: 'number', id: 'nivel', section: 'Nível', title: 'Qual é o nível do personagem?', min: 1, max: 20, defaultValue: 5, unit: 'nível' }

function Shell({ kicker, heading, bar, children }: { kicker: string; heading: string; bar?: number; children: ReactNode }) {
  return (
    <div className="modal-overlay" style={{ position: 'static', display: 'grid', placeItems: 'center', padding: 12 }}>
      <div className="dsh-sheet dimp dcr" role="dialog">
        {bar != null && <div className="dcr__bar" aria-hidden="true"><i style={{ width: `${bar}%` }} /></div>}
        <header className="dimp__head">
          <div><span className="dimp__kicker">{kicker}</span><h2 className="dimp__heading">{heading}</h2></div>
          <button type="button" className="modal-close" aria-label="Fechar">×</button>
        </header>
        {children}
      </div>
    </div>
  )
}

const J = new URLSearchParams(location.search).get('j') ?? 'escolha'
function Page() {
  const [j, setJ] = useState(J)
  const Btn = ({ k, t }: { k: string; t: string }) => <button id={k} onClick={() => setJ(k)} style={{ padding: '6px 12px', fontWeight: j === k ? 700 : 400 }}>{t}</button>
  return (
    <div style={{ padding: 10 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        <Btn k="escolha" t="Criar ficha" /><Btn k="pdf" t="Importar PDF" /><Btn k="pergunta" t="Pergunta" /><Btn k="lista" t="Lista" /><Btn k="numero" t="Número" /><Btn k="resumo" t="Resumo" /><Btn k="auto" t="Automatizar" /><Btn k="magias" t="Livro de magias" /><Btn k="itens" t="Livro de itens" />
      </div>
      {j === 'escolha' && <div style={{ position: 'relative', transform: 'translateZ(0)', minHeight: 640 }}><DndCreateChoice onManual={() => {}} onQuick={() => {}} onNarrative={() => {}} /></div>}
      {j === 'pdf' && (
        <Shell kicker="Importar ficha" heading="Ficha em PDF">
          <div className="dimp__card">
            <h3 className="dimp__title">Escolha o PDF da ficha</h3>
            <p className="dimp__body">O sistema lê o arquivo aqui no seu computador (ele não é enviado a lugar nenhum), faz algumas perguntas quando não tiver certeza de onde algo vai e só grava depois que você confirmar o resumo. Funciona com a ficha preenchível <strong>JohnBard.com DnD 5e CS</strong> (português ou inglês) e com a <strong>ficha oficial de 3 páginas em português</strong>.</p>
            <div className="dimp__drop"><button type="button" className="dimp__go">Escolher o PDF</button><span>ou arraste o arquivo para cá</span></div>
          </div>
        </Shell>
      )}
      {j === 'pergunta' && <Shell kicker="Ficha rápida" heading="Nova ficha de D&D" bar={40}><ImportQuestionCard q={choice} step="Pergunta 4 de 41" onAnswer={() => {}} /><footer className="dimp__foot"><button type="button" className="dimp__link">← Voltar</button><button type="button" className="dimp__link">Cancelar</button></footer></Shell>}
      {j === 'lista' && <Shell kicker="Importar ficha" heading="Ficha.pdf"><ImportQuestionCard q={multi} step="Pergunta 7" onAnswer={() => {}} /></Shell>}
      {j === 'numero' && <Shell kicker="Importar ficha" heading="Ficha.pdf"><ImportQuestionCard q={num} step="Pergunta 2" onAnswer={() => {}} /></Shell>}
      {j === 'auto' && <div style={{ position: 'relative', transform: 'translateZ(0)', minHeight: 820 }}><DndAutomationPanel ctx={makeCtx()} onClose={() => {}} /></div>}
      {j === 'magias' && <div style={{ position: 'relative', transform: 'translateZ(0)', minHeight: 820 }}><DndSpellBrowser catalog={spellCatalog.SPELLS} have={new Set(['fireball'])} myClasses={['wizard']} readOnly={false} busy={null} onAdd={() => {}} /></div>}
      {j === 'itens' && <div style={{ position: 'relative', transform: 'translateZ(0)', minHeight: 820 }}><DndItemBrowser owned={new Map([['club', 2]])} prof={{ weapons: ['simple'], armor: ['light'] }} readOnly={false} busy={null} onAdd={() => {}} /></div>}
      {j === 'resumo' && (
        <Shell kicker="Importar ficha" heading="Ficha.pdf">
          <div className="dimp__card">
            <span className="dimp__section">Resumo</span>
            <h3 className="dimp__title">Tudo pronto para importar</h3>
            <ul className="dimp__report"><li>Nome: Kareena, Guerreira nível 4</li><li>Atributos e salvaguardas lidos</li><li>12 perícias, 3 ataques e 18 itens</li></ul>
            <div className="dimp__warn"><strong>Atenção:</strong> a ficha atual será substituída por esta.</div>
            <div className="dimp__actions"><button type="button" className="dimp__go">Voltar</button><button type="button" className="dimp__go dimp__go--primary">Importar para a ficha</button></div>
          </div>
        </Shell>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
