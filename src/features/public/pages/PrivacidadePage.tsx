import { Link } from 'react-router-dom'
import './PublicPages.css'

export function PrivacidadePage() {
  return (
    <div className="public-page animate-fade-up">
      <header className="public-page__header">
        <Link to="/" className="public-page__back">← Início</Link>
        <h1 className="public-page__title">Política de Privacidade</h1>
        <p className="public-page__updated">Versão inicial · sujeito a revisão</p>
      </header>

      <div className="public-page__note">
        Esta é uma versão simplificada da política de privacidade do Vorterium.
        O texto pode ser atualizado conforme o projeto evolui. Esta política não
        constitui aconselhamento jurídico.
      </div>

      <section className="public-page__section">
        <h2 className="public-page__section-title">1. Dados coletados</h2>
        <p className="public-page__text">
          Ao usar o Vorterium, coletamos e armazenamos os seguintes dados:
        </p>
        <ul className="public-page__list">
          <li><strong>Conta:</strong> e-mail e nome público informados no cadastro ou fornecidos pelo login com Google.</li>
          <li><strong>Campanhas:</strong> nome e configurações das campanhas criadas.</li>
          <li><strong>Membros:</strong> e-mails e papéis (mestre/jogador) vinculados às campanhas.</li>
          <li><strong>Fichas:</strong> dados inseridos nas fichas de personagem (nome, atributos, inventário, anotações e demais campos).</li>
          <li><strong>Conteúdo da campanha:</strong> episódios, notas, o quadro da campanha (as fotos postas nele ficam na Galeria da campanha, e os PDFs e textos, na Biblioteca), criaturas do bestiário, ordem de iniciativa e o registro de atividades.</li>
          <li><strong>Meu bestiário:</strong> criaturas que você guarda fora das campanhas (só você vê).</li>
          <li><strong>Feedback:</strong> o que você escreve na página Enviar feedback, a página indicada, a versão do site, o navegador usado e o print, se você anexar um. Só você e quem administra o site veem.</li>
          <li><strong>Mensagens:</strong> mensagens do chat da mesa e mensagens privadas entre membros.</li>
          <li><strong>Imagens:</strong> foto de perfil, capa da campanha, retratos e imagens de runas das fichas, artes e referências enviadas na Galeria da campanha e fotos postas no Quadro.</li>
          <li><strong>Documentos da campanha:</strong> os arquivos (PDF, imagem ou texto) guardados na Biblioteca pelo mestre ou postos no Quadro pelos membros. Só os membros da campanha leem. Arquivos postos no Escudo do mestre ficam fora da Biblioteca e só os mestres abrem.</li>
          <li><strong>Caderno de anotações:</strong> pra quem tem o caderno ligado, as anotações por episódio e as imagens postas nelas. Só quem escreve e os mestres da campanha leem.</li>
          <li><strong>Rolagens:</strong> resultados de rolagens de dados registrados no sistema.</li>
          <li><strong>Presença:</strong> o horário em que você esteve ativo por último em cada campanha.</li>
        </ul>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">2. Uso dos dados</h2>
        <p className="public-page__text">
          Os dados coletados são usados exclusivamente para o funcionamento do
          Vorterium: autenticar usuários, exibir campanhas, fichas e mensagens,
          registrar rolagens e atividades e associar membros às campanhas.
        </p>
        <p className="public-page__text">
          Não vendemos, alugamos nem compartilhamos dados pessoais com terceiros
          para fins comerciais ou publicitários.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">3. Infraestrutura</h2>
        <p className="public-page__text">
          O Vorterium utiliza o <strong>Supabase</strong> como plataforma de
          autenticação, banco de dados e armazenamento de imagens. Os dados são
          armazenados nos servidores do Supabase. Consulte a{' '}
          <a
            href="https://supabase.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
          >
            política de privacidade do Supabase
          </a>{' '}
          para mais detalhes sobre como eles tratam os dados.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">3.1. Acesso do desenvolvedor</h2>
        <p className="public-page__text">
          Quem desenvolve o Vorterium tem uma conta interna que pode <strong>consultar</strong> os
          dados guardados no site: campanhas, fichas, mensagens (inclusive privadas), rolagens
          (inclusive ocultas), anotações, documentos e imagens. Esse acesso é só de leitura e serve
          pra suporte, investigar problemas relatados e manter o site funcionando. Essa conta não
          altera o que você e sua mesa criaram, e os dados não são vendidos nem repassados a ninguém.
          A exceção é o <strong>caderno de anotações pessoal</strong>: esse, a conta interna não lê:
          só quem escreve e os mestres da campanha.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">4. Mesa (Vortable)</h2>
        <p className="public-page__text">
          O mundo da Mesa (zonas, objetos e configurações) e os bonecos dos jogadores
          ficam guardados na campanha e só os membros dela os veem.
        </p>
        <p className="public-page__text">
          A sessão ao vivo do Vortable pode usar uma conexão direta entre os navegadores
          do mestre e dos jogadores (WebRTC), que <strong>não é gravada nem armazenada</strong> pelo
          Vorterium. Para abrir essa conexão direta, os navegadores dos participantes
          trocam entre si informações de rede, como o endereço IP, e podem consultar
          servidores públicos de conexão (STUN), como os do Google.
        </p>
        <p className="public-page__text">
          O navegador também guarda localmente algumas preferências, como o tema
          escolhido e o volume dos sons.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">5. Login com Google</h2>
        <p className="public-page__text">
          Se você optar pelo login com Google, o Vorterium recebe da Google os
          dados básicos da sua conta, como e-mail e nome. Esses dados são usados
          apenas para criar e identificar sua conta no sistema.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">6. Solicitação de remoção de dados</h2>
        <p className="public-page__text">
          Você pode solicitar a exclusão dos seus dados a qualquer momento. Para
          isso, entre em contato pelo canal oficial:
        </p>
        <div className="public-page__note">
          Contato: definir e-mail oficial antes do lançamento público.
        </div>
        <p className="public-page__text">
          Após solicitação, os dados serão removidos dentro de um prazo razoável,
          respeitando eventuais obrigações técnicas ou legais de retenção.
        </p>
      </section>

      <section className="public-page__section">
        <h2 className="public-page__section-title">7. Alterações nesta política</h2>
        <p className="public-page__text">
          Esta política pode ser atualizada conforme o projeto evolui. Mudanças
          relevantes serão comunicadas na plataforma quando possível.
        </p>
      </section>

      <nav style={{ borderTop: '1px solid var(--border-dim)', paddingTop: 'var(--space-5)', display: 'flex', gap: 'var(--space-6)' }}>
        <Link to="/sobre" className="landing__link">Sobre</Link>
        <Link to="/termos" className="landing__link">Termos de uso</Link>
        <Link to="/login" className="landing__link">Entrar</Link>
      </nav>
    </div>
  )
}
