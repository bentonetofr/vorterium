import { Link } from 'react-router-dom'
import { VORTABLE_ENABLED } from '../../vortable/vortableEnabled'
import './PublicPages.css'

export function SobrePage() {
  return (
    <div className="public-page animate-fade-up">
      <header className="public-page__header">
        <Link to="/" className="public-page__back">← Início</Link>
        <h1 className="public-page__title">Sobre o Vorterium</h1>
      </header>

      <section className="public-page__section">
        <h2 className="public-page__section-title">O que é</h2>
        <p className="public-page__text">
          Vorterium é uma plataforma web para organização e gerenciamento de
          campanhas de RPG de mesa. O objetivo é centralizar o que acontece em uma
          campanha: quem são os participantes, quais são os personagens e como estão
          progredindo as sessões.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">Funcionalidades atuais</h2>
        <ul className="public-page__list">
          <li><strong>Campanhas:</strong> crie e gerencie campanhas nos sistemas Genérico, Altherium e Terra Devastada, com capa, descrição e status.</li>
          <li><strong>Membros e convites:</strong> adicione jogadores por e-mail ou por link de convite e controle quem é mestre ou jogador.</li>
          <li><strong>Fichas:</strong> ficha completa de Altherium (atributos, domínios, inventário, triunfos, retrato), ficha de Terra Devastada (características, condições, testes de pares, cenas de horror e Convicção) ou ficha simples no sistema Genérico.</li>
          {VORTABLE_ENABLED && <li><strong>Mesa (Vortable):</strong> um mundo 2D que o mestre monta (terrenos, objetos, luz, clima e sons) e onde cada jogador anda com o seu boneco.</li>}
          <li><strong>Dados, chat e iniciativa:</strong> rolagens com histórico, chat da mesa com mensagens privadas e ordem de combate.</li>
          <li><strong>Quadro da campanha:</strong> um quadro infinito que a mesa monta junta e em tempo real (post-its, formas, setas, desenho, molduras, linhas do tempo e fotos), com um Escudo só do mestre.</li>
          <li><strong>Ferramentas do mestre:</strong> bestiário com inimigos calculados pelas fichas do grupo, criaturas direto na iniciativa, episódios e notas.</li>
          <li><strong>Ferramentas do menu:</strong> Biblioteca com os livros e documentos de cada campanha, Meu bestiário pra levar criaturas entre campanhas, Galeria com as imagens da campanha e as fotos do Quadro, Novidades, Ajuda e Enviar feedback.</li>
          <li><strong>Autenticação:</strong> login com e-mail e senha ou via conta Google.</li>
        </ul>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">Status do projeto</h2>
        <p className="public-page__text">
          O Vorterium está em desenvolvimento ativo, e novas funcionalidades chegam
          a cada versão.
        </p>
        <p className="public-page__text">
          A ficha de D&amp;D 5e está em desenvolvimento, e outros sistemas de regras e
          melhorias podem ser adicionados em versões futuras.
        </p>
        <div className="public-page__note">
          Este projeto não é afiliado a nenhuma editora ou sistema de RPG específico.
          O sistema Genérico pode ser usado com qualquer conjunto de regras.
        </div>
      </section>

      <nav style={{ borderTop: '1px solid var(--border-dim)', paddingTop: 'var(--space-5)', display: 'flex', gap: 'var(--space-6)' }}>
        <Link to="/termos" className="landing__link">Termos de uso</Link>
        <Link to="/privacidade" className="landing__link">Privacidade</Link>
        <Link to="/creditos" className="landing__link">Créditos</Link>
        <Link to="/login" className="landing__link">Entrar</Link>
      </nav>
    </div>
  )
}
