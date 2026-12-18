import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SRD_ATTRIBUTION } from '../../sheets/dnd/constants/dnd'
import './PublicPages.css'

const BASE = import.meta.env.BASE_URL

interface CreditFile { title: string; path: string }

/** Créditos de arte, mapas e sons: os arquivos de crédito que acompanham o próprio material (public/). */
const CREDIT_FILES: CreditFile[] = [
  { title: 'Personagens do Vortable (496 peças)', path: 'vortable/assets/credits/CREDITS-character.md' },
  { title: 'Terrenos e interiores do Vortable',   path: 'vortable/assets/credits/CREDITS-terrain.txt' },
  { title: 'Sons do Vortable',                    path: 'vortable/assets/credits/CREDITS-audio.txt' },
  { title: 'Sons dos dados',                      path: 'sons/dados/CREDITOS.txt' },
  { title: 'Texturas de papel',                   path: 'textures/papel/CREDITOS.txt' },
  ...[
    'lpc-base', 'medieval', 'interior', 'dungeon', 'walls', 'floors', 'furniture', 'doors', 'upholstery', 'market',
    'farm', 'plants', 'trees', 'rocks', 'torch', 'batalha', 'escadas', 'livros', 'tlou',
  ].map((id) => ({ title: `Pacote de objetos: ${id}`, path: `vortable/assets/credits/packs/${id}.txt` })),
]

/** Bibliotecas de código incluídas no site (avisos de copyright das licenças MIT, Apache-2.0 e 0BSD). */
const LIBRARIES: { name: string; license: string; notice: string }[] = [
  { name: 'three.js',                          license: 'MIT',        notice: 'Copyright © 2010-2026 three.js authors' },
  { name: 'cannon-es',                         license: 'MIT',        notice: 'Copyright (c) 2015 cannon.js Authors' },
  { name: 'Phaser 3 (no motor do Vortable)',   license: 'MIT',        notice: 'Copyright (c) 2024 Richard Davey, Phaser Studio Inc.' },
  { name: 'React e React DOM',                 license: 'MIT',        notice: 'Copyright (c) Facebook, Inc. and its affiliates' },
  { name: 'React Router',                      license: 'MIT',        notice: 'Copyright (c) React Training LLC 2015-2019; Copyright (c) Remix Software Inc. 2020-2021' },
  { name: 'Supabase JS',                       license: 'MIT',        notice: 'Copyright (c) 2020 Supabase' },
  { name: 'emoji-mart e @emoji-mart/data',     license: 'MIT',        notice: 'Copyright (c) Missive' },
  { name: 'emojibase-data',                    license: 'MIT',        notice: 'Copyright (c) 2017-2019 Miles Johnson' },
  { name: 'PDF.js (pdfjs-dist)',               license: 'Apache-2.0', notice: 'Mozilla e colaboradores. Licença completa em https://www.apache.org/licenses/LICENSE-2.0' },
  { name: 'tslib',                             license: '0BSD',       notice: 'Copyright (c) Microsoft Corporation' },
]

type LoadState = { status: 'idle' | 'loading' | 'ok' | 'error'; text: string }

function CreditFileBlock({ file }: { file: CreditFile }) {
  const [state, setState] = useState<LoadState>({ status: 'idle', text: '' })

  const load = () => {
    if (state.status !== 'idle') return
    setState({ status: 'loading', text: '' })
    fetch(`${BASE}${file.path}`)
      .then(async (res) => {
        const type = res.headers.get('content-type') ?? ''
        // Sem o arquivo, o site devolve a página inicial (HTML): não é o crédito.
        if (!res.ok || type.includes('text/html')) throw new Error('indisponível')
        return res.text()
      })
      .then((text) => setState({ status: 'ok', text }))
      .catch(() => setState({ status: 'error', text: '' }))
  }

  return (
    <details className="credits-file" onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) load() }}>
      <summary className="credits-file__title">{file.title}</summary>
      {state.status === 'loading' && <p className="public-page__text">Carregando…</p>}
      {state.status === 'error' && <p className="public-page__text">Não foi possível carregar este arquivo agora.</p>}
      {state.status === 'ok' && <pre className="credits-file__text">{state.text}</pre>}
    </details>
  )
}

export function CreditosPage() {
  return (
    <div className="public-page animate-fade-up">
      <header className="public-page__header">
        <Link to="/" className="public-page__back">← Início</Link>
        <h1 className="public-page__title">Créditos e licenças</h1>
        <p className="public-page__updated">Quem fez o que o Vorterium usa, e sob quais licenças</p>
      </header>

      <div className="public-page__note">
        O Vorterium é um projeto independente. Não é afiliado, aprovado nem patrocinado pela Wizards of the Coast,
        pela Darrington Press, pela Critical Role, pela Paradox Interactive nem por nenhuma outra editora de RPG ou
        de jogos. Os nomes de jogos e marcas citados pertencem a seus titulares e aparecem só para dizer com que
        regras a ficha é compatível.
      </div>

      <section className="public-page__section" id="srd">
        <h2 className="public-page__section-title">1. D&amp;D 5e: conteúdo do SRD 5.1</h2>
        <p className="public-page__text" lang="en">{SRD_ATTRIBUTION}</p>
        <p className="public-page__text">
          Conteúdo do SRD 5.1 traduzido para o português do Brasil e adaptado pelo Vorterium. As mudanças incluem
          tradução, conversão de unidades (pés em metros, libras em quilos), resumos e reorganização para a ficha.
        </p>
      </section>

      <section className="public-page__section" id="arte">
        <h2 className="public-page__section-title">2. Arte, mapas e sons</h2>
        <p className="public-page__text">
          A arte do Vortable vem do projeto Liberated Pixel Cup (LPC) e de artistas que a publicaram com licenças
          livres (CC-BY-SA 3.0, GPL 3.0, OGA-BY, CC BY e outras, indicadas peça por peça abaixo). Os sons vêm de
          autores que os publicaram com licenças livres e de pacotes CC0. Obrigado a todos. Os créditos completos,
          com autor, licença e endereço de cada peça, estão nos arquivos abaixo.
        </p>
        <div className="credits-files">
          {CREDIT_FILES.map((f) => <CreditFileBlock key={f.path} file={f} />)}
        </div>
      </section>

      <section className="public-page__section" id="codigo">
        <h2 className="public-page__section-title">3. Bibliotecas de código</h2>
        <p className="public-page__text">
          O Vorterium usa software livre. Os avisos de copyright das principais bibliotecas incluídas no site:
        </p>
        <ul className="public-page__list">
          {LIBRARIES.map((l) => (
            <li key={l.name}><strong>{l.name}</strong> ({l.license}): {l.notice}</li>
          ))}
        </ul>
        <p className="public-page__text">
          As demais bibliotecas de produção também têm licença permissiva (MIT). Os textos completos das licenças
          acompanham cada pacote.
        </p>
      </section>

      <section className="public-page__section" id="fontes">
        <h2 className="public-page__section-title">4. Fontes tipográficas</h2>
        <p className="public-page__text">
          As fontes do site e do Quadro vêm do Google Fonts, publicadas por seus autores com licenças abertas.
        </p>
      </section>

      <section className="public-page__section" id="terra-devastada">
        <h2 className="public-page__section-title">5. Terra Devastada</h2>
        <p className="public-page__text">
          Terra Devastada é um RPG brasileiro de horror e apocalipse zumbi criado por John Bogéa, com cenário de
          Fabrício Caxias, publicado pela RetroPunk Publicações. A ficha e as regras de dados do Vorterium seguem esse
          jogo. O Vorterium não é afiliado nem aprovado pelos autores ou pela editora.
        </p>
      </section>

      <nav className="public-page__links" aria-label="Outras páginas">
        <Link to="/termos" className="landing__link">Termos de uso</Link>
        <Link to="/privacidade" className="landing__link">Privacidade</Link>
        <Link to="/sobre" className="landing__link">Sobre</Link>
      </nav>
    </div>
  )
}
