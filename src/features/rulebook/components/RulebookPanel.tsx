import { useEffect, useState } from 'react'
import type { CampaignSystem } from '../../../shared/constants/systems'
import { RulebookSlot } from '../RulebookHost'
import './RulebookPanel.css'

// ────────────────────────────────────────────────────────
// Livro de regras do sistema da campanha — aba "Livro" da Mesa da Sessão.
// O PDF é arquivo estático em public/livros (servido junto com o site) e
// abre no leitor de PDF do próprio navegador. No celular, onde o leitor
// embutido não funciona bem (Android não mostra; iOS só a 1ª página), a
// aba mostra um botão de abrir no lugar do leitor — e o <iframe> nem é
// criado, pra não baixar o PDF à toa. O leitor em si mora no
// RulebookHost (layout privado), pra continuar na mesma página quando a
// pessoa troca de aba e volta.
// ────────────────────────────────────────────────────────

interface Rulebook {
  title:     string
  subtitle:  string
  /** Versão pra ler na tela (~11 MB): cada página é um fundo JPEG opaco com o
   *  texto de verdade por cima — o leitor não mistura camadas transparentes a
   *  cada rolagem. Gerada com scripts/flatten-rulebook.py. O ?v= força baixar
   *  de novo quando o arquivo muda. */
  viewerUrl: string
  /** Arquivo original, qualidade total (~36 MB) — pro "Baixar PDF". (Livros grandes demais usam o mesmo arquivo do leitor.) */
  url:       string
}

const RULEBOOKS: Partial<Record<CampaignSystem, Rulebook>> = {
  altherium: {
    title:    'Livro de regras básicas',
    subtitle:  'Altherium · versão 2.0',
    viewerUrl: '/livros/altherium-livro-de-regras-2.0-leitor.pdf?v=1',
    url:       '/livros/altherium-livro-de-regras-2.0.pdf',
  },
  // O PDF oficial em português (Jambô, 259 MB) é só imagem e não cabe no site: este é uma versão leve (~48 MB, páginas reduzidas
  // e recomprimidas, com os marcadores do sumário), gerada à parte. Serve tanto para ler quanto para baixar.
  daggerheart: {
    title:    'Livro Básico',
    subtitle:  'Daggerheart · edição brasileira (Jambô)',
    viewerUrl: '/livros/daggerheart-livro-basico-leitor.pdf?v=1',
    url:       '/livros/daggerheart-livro-basico-leitor.pdf',
  },
}

// Tela onde o leitor de PDF embutido funciona: larga e com mouse.
const EMBED_QUERY = '(min-width: 769px) and (pointer: fine)'

/** A tela aguenta o leitor de PDF embutido? (No celular, abre no leitor do aparelho.) */
export function useCanEmbedPdf(): boolean {
  const [canEmbed, setCanEmbed] = useState(() => window.matchMedia(EMBED_QUERY).matches)
  useEffect(() => {
    const media = window.matchMedia(EMBED_QUERY)
    const onChange = () => setCanEmbed(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return canEmbed
}

/** Sistemas com livro de regras (Biblioteca do menu). */
export function rulebookSystems(): { system: CampaignSystem; title: string; subtitle: string }[] {
  return (Object.entries(RULEBOOKS) as [CampaignSystem, Rulebook][])
    .map(([system, book]) => ({ system, title: book.title, subtitle: book.subtitle }))
}

/** O sistema tem livro de regras pra mostrar na Mesa da Sessão? */
export function hasRulebook(system: CampaignSystem): boolean {
  return system in RULEBOOKS
}

export function RulebookPanel({ system }: { system: CampaignSystem }) {
  const book = RULEBOOKS[system]
  const canEmbed = useCanEmbedPdf()
  if (!book) return null

  return (
    <section className="rulebook">
      <header className="rulebook__header">
        <div className="rulebook__titles">
          <h4 className="rulebook__title">{book.title}</h4>
          <span className="rulebook__subtitle">{book.subtitle}</span>
        </div>
        {canEmbed && (
          <div className="rulebook__actions">
            <a className="btn btn-ghost rulebook__btn" href={book.viewerUrl} target="_blank" rel="noopener noreferrer">
              Abrir em nova aba
            </a>
            <a className="btn btn-ghost rulebook__btn" href={book.url} download>
              Baixar PDF
            </a>
          </div>
        )}
      </header>

      {canEmbed ? (
        <RulebookSlot className="rulebook__viewer" url={book.viewerUrl} title={`${book.title}: ${book.subtitle}`} />
      ) : (
        <div className="rulebook__mobile">
          <p>No celular, o livro abre no leitor de PDF do aparelho.</p>
          <a className="btn btn-primary" href={book.viewerUrl} target="_blank" rel="noopener noreferrer">
            Abrir o livro
          </a>
        </div>
      )}
    </section>
  )
}
