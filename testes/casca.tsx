// ────────────────────────────────────────────────────────
// Prévia da casca do site (só no `npm run dev`; fora do build):
// /testes/casca.html. A barra lateral, a barra de cima e a doca do celular,
// os cabeçalhos de página, cartões, abas, botões e campos — tudo com os
// estilos de verdade, sem login e sem banco. Serve pra conferir o visual
// geral (tema escuro e claro, computador e celular) depois de mexer no
// index.css, no motion.css ou no refine.css.
// `?pagina=campanhas|campanha|ferramenta|novidades|primeiros` troca o miolo; `?tema=light` abre no claro.
// ────────────────────────────────────────────────────────
import { createRoot } from 'react-dom/client'
import '../src/styles' // todo o CSS do site, na ordem do site
import { AppLogo } from '../src/shared/components/AppLogo'
import { NavIcon } from '../src/shared/components/NavIcon'

// os mesmos ícones da doca da casca real (DockIcon em PrivateLayout.tsx): tela, livro aberto, calendário e ☰ (QA-1-14)
const DOCK_PATHS: Record<string, JSX.Element> = {
  '#sessao': <><rect x="3" y="4.5" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16.5V20" /></>,
  '#wiki': <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" /></>,
  '#episodios': <><rect x="4" y="5" width="16" height="15" rx="1.5" /><path d="M4 9.5h16M8.5 3v4M15.5 3v4" /></>,
  '#ferramentas': <><path d="M4 7h16M4 12h16M4 17h16" /></>,
}
import { SiteRail, CampaignNavHead } from '../src/app/layouts/ShellParts'
import { CAMPAIGN_SECTIONS, CAMPAIGN_SECTION_GROUPS } from '../src/features/campaigns/campaignSections'
import { NewsPage } from '../src/features/news/pages/NewsPage'
import { FirstSteps } from '../src/features/campaigns/components/FirstSteps'
import { MemoryRouter } from 'react-router-dom'

const params = new URLSearchParams(location.search)
const pagina = params.get('pagina') ?? 'campanhas'
if (params.get('tema') === 'light') document.documentElement.setAttribute('data-theme', 'light')

const CAPA = 'linear-gradient(135deg, #2c4a7a, #7a3b2c 55%, #c9983a)'

// A casca de verdade (trilho + menu da campanha + doca) com as peças reais de src/app/layouts/ShellParts.
// A versão completa, com as páginas reais e o banco falso, é /testes/app.html.
const DOCK = pagina === 'campanha'
  ? [{ to: '/campanhas', label: 'Campanhas' }, { to: '#sessao', label: 'Sessão' }, { to: '#wiki', label: 'Wiki' }, { to: '#ferramentas', label: 'Ferramentas' }, { to: '/mais', label: 'Mais' }]
  : [{ to: '/campanhas', label: 'Campanhas' }, { to: '/minhas-fichas', label: 'Fichas' }, { to: '/atividade', label: 'Atividade' }, { to: '#ferramentas', label: 'Ferramentas' }, { to: '/mais', label: 'Mais' }]

function Sidebar() {
  return (
    <aside className="sidebar">
      <SiteRail
        unseenNews
        campaign={pagina === 'campanha' ? { name: 'A Coroa de Cinzas', cover_url: null } : null}
        campnavOpen={pagina === 'campanha'}
        onToggleCampnav={() => {}}
        onSearch={() => {}}
        settings={null}
        avatar={<a href="#" className="rail__btn rail__avatar" aria-label="Perfil"><span className="sidebar__avatar">F</span></a>}
        onSignOut={() => {}}
      />
      {pagina === 'campanha' && (
        <nav className="campnav">
          <CampaignNavHead name="A Coroa de Cinzas" cover_url={null} system="Altherium" role="mestre" onCollapse={() => {}} />
          <div className="campnav__body">
            <div className="campaign-submenu">
              {CAMPAIGN_SECTION_GROUPS.map((g) => {
                const items = CAMPAIGN_SECTIONS.filter((s) => s.group === g.id)
                const links = items.map((s) => (
                  <a key={s.id} href="#" className={`campaign-submenu__item${s.id === 'visao-geral' ? ' campaign-submenu__item--active' : ''}`}>
                    <span className="campaign-submenu__label">{s.label}</span>
                    {s.id === 'mesa-sessao' && <span className="campaign-submenu__live">ao vivo</span>}
                  </a>
                ))
                if (g.id === 'config') return <div key={g.id} className="campaign-submenu__tail">{links}</div>
                return (
                  <div key={g.id} className="campaign-submenu__group">
                    <button type="button" className="campaign-submenu__group-head" aria-expanded="true"><span>{g.label}</span></button>
                    <div className="campaign-submenu__items">{links}</div>
                  </div>
                )
              })}
            </div>
          </div>
        </nav>
      )}
    </aside>
  )
}

function Topbar() {
  return (
    <header className="topbar">
      <div className="topbar__row">
        <AppLogo size="sm" showText />
      </div>
    </header>
  )
}

function Card({ nome, papel, capa, desc }: { nome: string; papel: 'master' | 'player'; capa?: boolean; desc?: string }) {
  return (
    <>
      <article className="ccard casca-so-desktop">
        <a href="#" className="ccard__cover-link">
          <span className={`ccard__cover${capa ? '' : ' ccard__cover--empty'}`} style={capa ? { backgroundImage: CAPA } : undefined}>{!capa && <span className="ccard__crest">◈</span>}</span>
          <span className="ccard__over"><span className="ccard__badges"><span className="ccard__badge">D&amp;D 5e</span></span><span className="ccard__name">{nome}</span></span>
        </a>
        <div className="ccard__body">
          <p className="ccard__meta"><span className={`campaign-card-role campaign-card-role--${papel}`}>{papel === 'master' ? 'Mestre' : 'Jogador'}</span><span className="campaign-status campaign-status--active">Ativa</span></p>
          <p className={`ccard__desc${desc ? '' : ' ccard__desc--empty'}`}>{desc ?? 'Sem descrição.'}</p>
          <div className="ccard__actions"><a href="#" className="btn btn-ghost ccard__enter">Entrar</a>{papel === 'master' && <button className="btn btn-quiet btn-icon btn-sm menu__trigger" aria-label="Mais ações">⋯</button>}</div>
        </div>
      </article>
      <article className="crow casca-so-celular">
        <span className={`crow__cover${capa ? '' : ' crow__cover--empty'}`} style={capa ? { backgroundImage: CAPA } : undefined}>{!capa && '◈'}</span>
        <span className="crow__main"><span className="crow__name">{nome}</span><span className="crow__meta">D&amp;D 5e · {papel === 'master' ? 'mestre' : 'jogador'}</span></span>
        <a href="#" className="btn btn-ghost btn-sm crow__open">Abrir</a>
        {papel === 'master' && <button className="btn btn-quiet btn-icon btn-sm menu__trigger" aria-label="Mais ações">⋯</button>}
      </article>
    </>
  )
}

function Campanhas() {
  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h2 className="page__title">Olá, Fulano de Tal</h2>
          <p className="page__meta">Escolha uma campanha para continuar ou crie uma nova.</p>
        </div>
        <div className="campaigns-header-actions">
          <a href="#" className="btn btn-primary">+ Criar campanha</a>
          <button className="btn btn-ghost campaigns-archived-btn">Arquivadas (2)</button>
        </div>
      </header>
      <section className="resume-card">
        <div className="resume-card__cover" style={{ backgroundImage: CAPA }} />
        <div className="resume-card__body">
          <span className="resume-card__kicker">Continuar de onde parou</span>
          <h3 className="resume-card__name">A Coroa de Cinzas</h3>
          <p className="resume-card__where">Você estava em <strong>Sessão</strong> · Mestre</p>
        </div>
        <div className="resume-card__actions"><a href="#" className="btn btn-primary">Continuar →</a></div>
      </section>
      <div className="campaigns-list">
        <section>
          <h3 className="campaigns-section__title"><span className="campaigns-section__title-icon">◈</span>Campanhas como mestre</h3>
          <div className="campaign-cards">
            <Card nome="A Coroa de Cinzas" papel="master" capa desc="Jovens em busca de salvar o seu povo e as suas histórias." />
            <Card nome="teste" papel="master" />
          </div>
        </section>
        <section>
          <h3 className="campaigns-section__title"><span className="campaigns-section__title-icon">◈</span>Campanhas como jogador</h3>
          <div className="campaign-cards"><Card nome="O Legado" papel="player" capa /></div>
        </section>
      </div>
    </div>
  )
}

function Campanha() {
  return (
    <div className="page campaign-area-page">
      <header className="page__header campaign-area__page-header campaign-hero">
        <div className="campaign-hero__art" style={{ backgroundImage: CAPA }} />
        <div className="campaign-hero__body">
          <div className="campaign-area__header-meta">
            <span className="badge">Altherium</span>
            <span className="campaign-card-role campaign-card-role--master campaign-area__role">Mestre</span>
            <span className="campaign-status campaign-status--active">Ativa</span>
          </div>
          <h2 className="page__title campaign-hero__title">A Coroa de Cinzas</h2>
          <p className="campaign-hero__pitch">Jovens em busca de salvar o seu povo e as suas histórias.</p>
          <div className="campaign-hero__actions">
            <a href="#" className="btn btn-primary btn-lg">Continuar sessão</a>
            <button className="btn btn-ghost btn-lg campaign-hero__vortable">Entrar no Vortable</button>
          </div>
        </div>
      </header>
      <dl className="ov-strip">
        {[['Próxima sessão', 'hoje'], ['Episódios', '22'], ['Online agora', '3 de 5'], ['Notas', '6']].map(([t, v]) => (
          <div className="ov-strip__item" key={t}><dt>{t}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </div>
  )
}

function Ferramenta() {
  return (
    <div className="tool-page">
      <div className="tool-page__header">
        <div className="tool-page__titles">
          <h1 className="tool-page__title">Meu bestiário</h1>
          <p className="tool-page__sub">Suas criaturas pra usar em qualquer campanha. Só você vê.</p>
        </div>
        <button className="btn btn-primary">+ Nova criatura</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 'var(--space-4)' }}>
        {['Draugr', 'Lobo das Neves', 'Troll'].map((n) => (
          <article className="tool-card" key={n}>
            <h2 className="tool-card__title">{n}</h2>
            <span className="tool-card__meta">Criatura · ND 5</span>
            <div className="tool-card__actions"><button className="btn btn-ghost btn-sm">Editar</button><button className="btn btn-danger btn-sm">Excluir</button></div>
          </article>
        ))}
      </div>
      <div className="tool-card" style={{ maxWidth: 520 }}>
        <label className="label" htmlFor="x">Nome</label>
        <input id="x" className="input" placeholder="Ex.: Draugr Bestial" />
        <div className="tool-card__actions">
          <button className="btn btn-primary">Salvar</button>
          <button className="btn btn-ghost">Cancelar</button>
          <button className="btn btn-primary" disabled>Desligado</button>
        </div>
      </div>
      <div className="tool-page__empty">
        <p className="tool-page__empty-icon">❧</p>
        <p className="tool-page__empty-title">A biblioteca ainda está vazia.</p>
        <p className="tool-page__empty-text">Quando o mestre guardar um livro ou documento, ele aparece aqui.</p>
      </div>
    </div>
  )
}

function Casca() {
  return (
    <>
      <style>{`
        .casca-so-celular { display: none; }
        @media (max-width: 900px) { .casca-so-celular { display: flex; } .casca-so-desktop { display: none; } }
      `}</style>
      <div className={`private-layout${pagina === 'campanha' ? ' private-layout--campaign private-layout--campnav' : ''}`}>
        <Sidebar />
        <Topbar />
        <main className="private-layout__main">
          <div className="private-layout__page">
            {pagina === 'campanha' ? <Campanha />
              : pagina === 'ferramenta' ? <Ferramenta />
              : pagina === 'novidades' ? <NewsPage />
              : pagina === 'primeiros' ? <div className="page"><FirstSteps /></div>
              : <Campanhas />}
          </div>
        </main>
        <nav className="bottom-nav">
          {DOCK.map((i) => (
            <a key={i.to} href="#" className={`bottom-nav__link${i.to === (pagina === 'campanha' ? '#sessao' : '/campanhas') ? ' bottom-nav__link--active' : ''}`}>
              <span className="bottom-nav__icon">
                {i.to.startsWith('#') ? <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{DOCK_PATHS[i.to] ?? DOCK_PATHS['#ferramentas']}</svg> : <NavIcon to={i.to} size={22} />}
                {i.to === '#ferramentas' && <span className="bottom-nav__badge">3</span>}
              </span>
              <span className="bottom-nav__label">{i.label}</span>
            </a>
          ))}
        </nav>
      </div>

    </>
  )
}

createRoot(document.getElementById('root')!).render(<MemoryRouter><Casca /></MemoryRouter>)
