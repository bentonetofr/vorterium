# Pesquisa de design — repaginação do Vorterium (fase 1)

Agente 1 (pesquisa de design). Data: 12/12/2026.
Este documento junta o que a pesquisa achou, o que vi no design atual e fecha com 3 direções
candidatas. A proposta (fase 2) só vem depois do relatório do analista.

## Como a pesquisa foi feita (e limites)

- Busca na web com WebSearch (cerca de 45 buscas). Cada afirmação não óbvia tem a URL ao lado.
- **WebFetch não funcionou para nngroup.com** (o host não resolve neste contêiner). Por isso as
  citações do Nielsen Norman Group vêm do resumo do buscador, não da leitura da página inteira.
  Quem quiser conferir o texto completo precisa liberar `www.nngroup.com` na rede da sessão.
- Telas atuais vistas com Playwright em `testes/casca.html` (campanhas, campanha; 1440×900,
  390×844 e 844×390; tema escuro e claro). As prévias `sessao.html`, `ficha-abas.html`,
  `ficha-viva.html` e `wiki.html` abriram em branco aqui (erro de variáveis do Supabase no console),
  então a sessão e a ficha eu avaliei pelo código e pela casca, não pela tela.
  Capturas: `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/*.png`.
- Contraste calculado com script próprio (WCAG 2.x e APCA 0.0.98G só como referência):
  `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/contraste.js` e `paletas.js`.
- Fontes conferidas no Google Fonts com `curl` na API css2 (resposta com `@font-face`) e os
  eixos/recursos OpenType lidos do próprio arquivo `.woff2` servido pelo Google (fontTools).

---

## 0. O que vi no design atual

Leitura do cabeçalho de `src/index.css`, de `src/shared/theme/refine.css` e `motion.css`, e das capturas.

**Vale manter (é identidade, e é boa):**
- Azul-noite com um acento dourado. É uma paleta comprometida, combina com "noite de sessão"
  e já é reconhecível. Trocar isso seria trocar por trocar.
- Fraunces nos títulos e Figtree no texto. As duas existem no Google Fonts, têm eixo variável e
  já estão carregadas. Fraunces tem eixos `opsz 9–144`, `wght 100–900`, `SOFT 0–100` e
  `WONK 0–1` (lido do arquivo). Figtree tem `wght 300–900` e números tabulares (`tnum`).
- Botões retos e chapados, sem degradê. `prefers-reduced-motion` já zera as animações em `motion.css`.
- Escala de espaçamento de 4 px (`--space-*`) e foco visível com `outline` de 2 px.

**Deve mudar (problemas medidos):**
1. **O tema claro reprova em contraste onde mais importa.** `--accent-bright` (`#b07a00`) dá 2,2–3,2:1
   nos fundos claros, e esse token aparece **559 vezes** nos CSS (é o "dourado" de fato do site:
   links, rótulos, números). `--text-muted` claro (`#8a7050`) dá 2,7–4,0:1. O texto do botão dourado
   claro (`#f5eed8` sobre `#9a6800`) dá 4,16:1. Tabela completa na seção 10.
2. **No tema claro a elevação está invertida.** `--bg-surface`, `--bg-elevated` e `--bg-overlay` ficam
   *mais escuros* que `--bg-base` (luminância 85 → 79 → 72 → 65). No claro, o que sobe deve ficar mais
   claro e ganhar sombra leve (Material, ver seção 5).
3. **No escuro os degraus de fundo são desiguais.** `surface` → `elevated` quase não muda
   (luminância 1,12 → 1,40), enquanto `elevated` → `overlay` dá um salto (1,40 → 2,33). Painel e
   cartão ficam com a mesma cara.
4. **O acento é o âmbar padrão do Tailwind.** `--accent: #f59e0b` é exatamente o `amber-500`.
   A regra do dono proíbe paleta padrão do Tailwind. A escala de tamanhos (`--text-xs` a `--text-5xl`)
   também é a do Tailwind, mas isso é só funcional e não precisa mudar.
5. **Bordas de componente não chegam a 3:1.** `--border-bright` dá 2,5–2,8:1 no escuro e 2,2–2,7:1 no claro.
   Campo de formulário que depende só da borda reprova no critério 1.4.11 (seção 7).
6. **Excesso de rótulo em caixa alta espaçada e de "selo".** São 378 `text-transform: uppercase` nos CSS.
   Na tela de campanhas, cada linha tem selo de sistema, papel em caixa alta dourada e status em caixa
   alta verde. Na visão geral, "SESSÃO", "MEMBROS", "EPISÓDIOS", "DESCRIÇÃO". O olho não acha o que importa.
7. **Visão geral da campanha com três cartões iguais de contador** ("6 · resumo da seção · Abrir").
   Peso igual, número sem contexto e o texto "resumo da seção" é placeholder genérico.
8. **Restos de vidro e brilho.** 69 `backdrop-filter`, `--shadow-glow`, `.gilded-glow`. A regra do dono
   proíbe glassmorphism e glow genérico.
9. **Celular deitado (844×390):** topo + seletor de campanha + doca comem cerca de 145 px dos 390 px.
   Sobra pouco para o conteúdo. As sub-abas da Sessão quebram em 2 linhas no celular em pé (390 px).
   O botão flutuante de menu (com contador "3") fica por cima do botão "Abrir" do primeiro cartão.
10. **Seis famílias carregadas no `index.html`** (Fraunces, Figtree, EB Garamond, Cinzel, Almendra, Caveat).
    Todas ainda têm uso em algum CSS (Cinzel 23 ocorrências, EB Garamond 25), mas o peso de rede é alto
    para um app que vive no celular.

---

## 1. Hierarquia e leitura

**O que a pesquisa diz**
- Linha de texto corrido entre 50 e 75 caracteres; fora disso a leitura piora
  ([Baymard](https://baymard.com/blog/line-length-readability)). Estudos divergem nos extremos,
  então 50–75 é faixa segura, não lei.
- Separe tipografia "produtiva" (telas de tarefa, hierarquia clara e contida) de "expressiva"
  (editorial, títulos dramáticos). O Carbon diz que a expressiva distrai dentro do produto e que a
  diferença fica nos títulos; corpo e apoio são iguais nos dois conjuntos
  ([Carbon, style strategies](https://carbondesignsystem.com/elements/typography/style-strategies/),
  [type sets](https://carbondesignsystem.com/elements/typography/type-sets/)).
- Densidade depende do público: quem usa todo dia tolera e prefere mais informação por tela; quem
  está começando prefere menos. Vários sistemas deixam o usuário escolher a densidade
  ([design.basis.com, density](https://design.basis.com/foundations/density),
  [Envy Labs](https://envylabs.com/insights/interface-information-density-best-practices)).

**Recomendações para o Vorterium**
- Duas escalas com o mesmo corpo:
  - **Produtiva** (casca, sessão, ficha, listas): corpo 15–16 px, altura de linha 1,45–1,5;
    títulos de painel 18–20 px; título de página 28–32 px. Razão ~1,2.
  - **Editorial** (Wiki, Lore, Cenas, Cronos, recaps de episódio): corpo 18 px, altura de linha 1,65,
    largura máxima `68ch`, títulos com Fraunces em `opsz` alto. Razão ~1,25.
- Ritmo vertical em múltiplos de 4 px (já existe `--space-*`). Espaço entre blocos de um painel = 16 px;
  entre painéis = 24 px; entre seções da página = 40–48 px.
- Números de jogo (PV, CA, iniciativa, modificadores, resultado de dado) sempre com
  `font-variant-numeric: tabular-nums` (Figtree tem `tnum`; hoje só 15 regras usam isso).
- Rótulo em caixa alta espaçada só para **um** nível (rótulo de seção de painel). Papel, sistema e status
  viram texto normal com ícone, separados por "·".
- Densidade com dois modos por token: "mesa" (compacta, sessão e ficha) e "preparo" (confortável,
  Wiki e configurações). Mesmo componente, espaçamentos diferentes.

## 2. Cartões e painéis

**O que a pesquisa diz**
- Cartão agrupa informação relacionada num recipiente de tamanho flexível; é bom para **navegar e
  reconhecer** itens diferentes entre si e ruim para **procurar** um item específico, porque o tamanho
  variável atrapalha a varredura. Lista ordena melhor e gasta menos espaço
  ([NN/g, cards component](https://www.nngroup.com/articles/cards-component/),
  [NN/g, card view vs list view](https://www.nngroup.com/videos/card-view-vs-list-view/)).
- Para comparar muitos valores entre registros, tabela é a escolha honesta
  ([open-design, cards vs lists](https://open-design.ai/blog/cards-vs-lists/)).
  O sistema da Comissão Europeia recomenda cartão para navegar (não buscar) e para conteúdo heterogêneo
  ([EC Design System](https://ec.europa.eu/component-library/v4.11.2/eu/components/card/usage/)).
- Cartão dentro de cartão piora a compreensão e confunde qual item está selecionado; espaço em branco
  mostra estrutura sem borda extra ([Appian SAIL, avoiding clutter](https://docs.appian.com/suite/help/25.1/sail/ux-avoiding-clutter.html)).
- Estado vazio diz o que fazer em seguida e pode aparecer na tela inteira ou dentro de um painel
  ([Atlassian, empty state](https://atlassian.design/components/empty-state),
  [Carbon, empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/)).
- Carregando: abaixo de 1 s não precisa indicador; até ~10 s esqueleto ou spinner servem; acima disso,
  mostrar estimativa ([NN/g, skeleton screens](https://nngroup.com/articles/skeleton-screens/)).
  A vantagem do esqueleto sobre o spinner é discutida ([Viget](https://viget.com/articles/a-bone-to-pick-with-skeleton-screens)).

**Recomendações**
- **Cartão** só para coisas que a pessoa reconhece pela imagem ou pelo nome e escolhe: campanhas,
  personagens, mundos, sistemas, cenas. **Lista** para episódios, membros, notas, atividade, bestiário.
  **Tabela** para iniciativa com PV/CA/condições e para comparar fichas.
- Uma ação principal por cartão: o cartão inteiro é o alvo (abre). Ações secundárias num menu "⋯".
  Nada de botão "Entrar" + ícone de convite soltos ao lado (como hoje).
- **Painel** = superfície de trabalho com cabeçalho fixo: título (Fraunces 18–20), uma linha de
  contexto opcional, ações à direita (no máximo 2 visíveis + "⋯"). Dentro do painel, linhas e
  divisórias, **nunca** outro cartão com borda e fundo.
- Os 5 estados são obrigatórios em todo painel, com o mesmo desenho:
  vazio (frase concreta + 1 ação), carregando (esqueleto com a forma real do conteúdo),
  erro (o que houve + "Tentar de novo"), sem permissão (quem pode ver + como pedir), offline/desconectado
  (na Mesa ao vivo isso importa).

## 3. Visão geral e telas-resumo

**O que a pesquisa diz**
- Painéis de resumo funcionam quando usam atributos que o olho pega antes de prestar atenção:
  comprimento, posição 2D, área, ângulo e cor. Comprimento e posição comparam melhor que área e ângulo
  ([NN/g, dashboards preattentive](https://www.nngroup.com/articles/dashboards-preattentive/)).
- Elementos de alto contraste puxam o olhar; visual chamativo pode tirar atenção do texto ao redor sem
  melhorar a compreensão ([Tableau, como as pessoas leem dashboards](https://www.tableau.com/blog/research-how-do-people-read-dashboards)).
- Bento grid: o que define é a **assimetria com hierarquia** (blocos de tamanhos diferentes porque têm
  importâncias diferentes). Blocos iguais são só uma grade. Há quem diga que a moda já passou do pico
  ([saasframe, bento grids](https://www.saasframe.io/blog/designing-bento-grids-that-actually-work-a-2026-practical-guide),
  [Webdesigner Depot](https://webdesignerdepot.com/what-is-the-bento-ui-trend-and-how-can-you-get-started)).
- O Kanka usa painel inicial da campanha montado com widgets arrastáveis (cabeçalho, prévia de
  entidade, lista de entidades); o arrastar não funciona no celular
  ([Kanka docs, dashboard](https://docs.kanka.io/en/latest/guides/dashboard.html)).

**Recomendações**
- Ordenar pelo que a pessoa faz primeiro ao abrir a campanha:
  - **Mestre:** (1) estado da sessão: aberta agora / próxima data / "Abrir sessão"; (2) pendências reais
    (convites, fichas esperando aprovação, pedidos de teste); (3) último episódio e o que ficou em aberto;
    (4) atividade recente; (5) atalhos para Wiki e Notas.
  - **Jogador:** (1) entrar na sessão ou ver a próxima data; (2) minha ficha (PV, recursos);
    (3) recap do último episódio; (4) atividade.
- **Um painel herói** (o estado da sessão) ocupa a largura toda; o resto em 2 colunas no computador
  (8/4 de 12) e 1 coluna no celular. Isso é bento com motivo: tamanho segue importância.
- Trocar os contadores soltos por informação que leva a uma ação: "7 membros · 2 convites pendentes",
  "Episódio 22 — A Ponte de Ossos, sáb 14/12".
- Painel redimensionável/arrastável **não** agora: custa caro, não funciona bem no celular (o próprio
  Kanka avisa) e o ganho é pequeno para um grupo de mesa.

## 4. Navegação

**O que a pesquisa diz**
- Barra de baixo serve para 3 a 5 destinos do mesmo nível; trilho lateral em telas maiores; gaveta
  aguenta mais de 5, mas é pior no celular porque obriga a buscar o topo
  ([Android, layout e navegação](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns)).
  No Material 3 Expressive a gaveta está sendo substituída pelo trilho expandido
  ([SAP Fiori sobre M3](https://www.sap.com/design-system/fiori-design-android/v26-4/components/m3-standard-components/navigation-drawer/usage)).
- Apple: quando falta espaço, a última aba vira "Mais"; isso **esconde** conteúdo e dificulta achar o que
  está lá dentro ([Apple HIG, tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)).
- Abas em várias linhas fazem os itens pularem de lugar e destroem a memória espacial; a ordem das abas
  deve ser a mesma em toda página ([NN/g, tabs used right](https://www.nngroup.com/articles/tabs-used-right/),
  citado em [CXL](https://cxl.com/blog/tabbed-navigation/)).
- Breadcrumb mostra a hierarquia, não o histórico; no celular, evitar trilha que quebra linha
  ([NN/g, breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/)).
- Paleta de comandos: Ctrl/Cmd+K abre e fecha, Esc fecha, setas e Enter, padrão combobox/listbox do
  WAI-ARIA, busca tolerante a erro; não é universal, então não pode ser o único caminho
  ([Superhuman](https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/),
  [Mobbin](https://mobbin.com/glossary/command-palette)).
- Lei de Hick (mais opções, decisão mais lenta), Fitts (alvo grande e perto) e Jakob (as pessoas esperam
  que funcione como o que já conhecem) puxam em direções diferentes ([Laws of UX](https://lawsofux.com/)).
- Notion: seções da barra lateral recolhíveis (Favoritos, Equipes, Privado), reordenáveis
  ([Notion, sidebar](https://www.notion.com/help/navigate-with-the-sidebar)).

**Recomendações**
- As 13 seções da campanha em **4 grupos** com título pequeno na barra lateral (recolhíveis):
  - **Jogar:** Visão geral, Sessão, Episódios, Membros.
  - **Mundo:** Wiki, Cenas, Grafo, Genealogia, Calendário, Cronos.
  - **Mesa do mestre:** Notas, Quadro (visível só a quem pode).
  - **Configurações** no rodapé do grupo.
  (Proposta de agrupamento; o analista deve confirmar com o uso real.)
- **Celular:** doca com 4 destinos fixos + "Mais". Dentro de uma campanha, a doca troca para
  Visão geral · Sessão · Ficha · Wiki · Mais. "Mais" abre uma folha de baixo com os grupos acima
  (não uma lista solta). Isso respeita o limite de 5 e o aviso da Apple sobre o "Mais".
- **Sub-abas da Sessão** (7): uma linha só, rolagem horizontal com borda esmaecida e a aba ativa
  sempre visível. Nunca 2 linhas.
- **Celular deitado:** esconder o topo ao rolar para baixo, doca com altura de 48 px e só ícone + rótulo
  curto, respeitar `env(safe-area-inset-left/right)` com `viewport-fit=cover`
  ([WebKit](https://webkit.org/?p=7929), [MDN env()](https://developer.mozilla.org/en-US/docs/Web/CSS/env)).
- Breadcrumb só no computador e só onde há 3+ níveis (Wiki › Página › Subpágina). No celular, só
  "‹ Wiki".
- Paleta de comandos (Ctrl+K) como atalho extra para pular entre seções, personagens e páginas da Wiki.
  Fica para depois, não é prioridade visual.

## 5. Cor e tema escuro

**O que a pesquisa diz**
- Modo escuro é preferência estética; não melhora a usabilidade sozinho. Conselho: respeitar a
  preferência do sistema e deixar trocar ([NN/g, dark mode](https://nngroup.com/articles/dark-mode-users-issues)).
- Evitar preto puro: cinza escuro mostra melhor sombra e profundidade (Material sugere `#121212`).
  No escuro, quanto mais alta a superfície, **mais clara**; sombra continua escura e ajuda pouco
  ([Material 2, dark theme](https://m2.material.io/design/color/dark-theme)).
  O Atlassian ainda combina superfície elevada com sombra no escuro
  ([Atlassian, elevation](https://atlassian.design/foundations/elevation)).
- Material 3 separou papéis de superfície da elevação: `surface-container-lowest` até `-highest`,
  cinco tons de recipiente ([Material blog, tone-based surfaces](https://material.io/blog/tone-based-surface-color-m3)).
  Os nomes atuais do Vorterium (`void`, `base`, `surface`, `elevated`, `overlay`, `bright`) já seguem isso.
- Texto quase branco em fundo quase preto aumenta o "halo" (halação) para quem tem astigmatismo;
  usar off-white sobre cinza-carvão ([discussão APCA](https://www.github.com/Myndex/SAPC-APCA/discussions/111),
  [Smashing, inclusive dark mode](https://smashingmagazine.com/2025/04/inclusive-dark-mode-designing-accessible-dark-themes/)).
- Linear trocou 98 variáveis de tema por 3 entradas (base, acento, contraste) em LCH, porque LCH mantém
  a claridade percebida igual entre matizes ([Linear, redesign](https://linear.app/now/how-we-redesigned-the-linear-ui)).
- GitHub Primer oferece variantes de alto contraste e para daltonismo (troca verde/vermelho/laranja)
  ([GitHub blog, Primer inclusivo](https://github.blog/engineering/user-experience/unlocking-inclusive-design-how-primers-color-system-is-making-github-com-more-inclusive/)).
- APCA: Lc 75 é o mínimo para colunas de texto corrido; Lc 60 para texto que não é corrido. Ainda não é
  norma; o algoritmo do WCAG 3 está indefinido ([SAPC-APCA](https://www.github.com/Myndex/SAPC-APCA/blob/master/documentation/WhyAPCA.md),
  [W3C WCAG 3](https://www.w3.org/WAI/GL/WCAG3/2022/how-tos/visual-contrast-of-text)).

**Recomendações**
- Escuro: 6 fundos com degraus de luminância parecidos em proporção (~1,5× por degrau), sem preto puro.
  Texto primário off-white levemente frio (nada de `#fff`).
- Claro: papel quente pouco saturado; o que sobe fica **mais claro** e ganha sombra quente baixa.
- Um acento dominante (dourado próprio, não o do Tailwind). Um secundário de apoio usado com parcimônia.
  Estados (sucesso/aviso/perigo/info) **separados** do acento: hoje `--warning` (`#f0c84f`) é quase o
  mesmo dourado do acento, o que confunde "aviso" com "destaque".
- Texto longo no escuro (Wiki, Lore): usar `--text-primary`, não o secundário. Pelo APCA, o secundário
  escuro fica em Lc ~65, abaixo de Lc 75 para texto corrido, mesmo passando com folga no WCAG 2.
- Montar os fundos numa escala perceptual (OKLCH/LCH) e guardar só "base + acento + contraste" como
  fonte de verdade, no espírito do Linear. Opcional, mas facilita um tema de alto contraste no futuro.

## 6. Movimento e microinteração

**O que a pesquisa diz**
- A maioria das animações de interface fica entre 100 e 500 ms; 100–400 ms cobre quase tudo; feedback
  simples ~100 ms, modal 200–300 ms; saída mais curta que entrada; procure a menor duração que não
  pareça brusca ([NN/g, animation duration](https://nngroup.com/articles/animation-duration)).
- Material: curva enfatizada desacelerando para entrar, acelerando para sair
  ([tokens M3 em Flutter](https://pub.dev/documentation/flutter_ui_kit_theme/0.1.16/tokens_app_motion/AppMotion-class.html)).
- `prefers-reduced-motion` detecta o pedido do sistema; escala e deslocamento de objetos grandes são
  gatilhos vestibulares ([MDN](https://developer.mozilla.org/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion));
  WCAG 2.3.3 (AAA) pede que movimento disparado por interação possa ser desligado
  ([W3C](https://w3.org/WAI/WCAG21/Understanding/animation-from-interactions)).

**Recomendações**
- Manter os tokens de `motion.css`, ajustando: `--motion-fast 120ms` (hover, foco, toggle),
  `--motion-base 200ms` (menu, aba, toast), `--motion-slow 320ms` (modal, folha de baixo). Hoje
  `--motion-slow` é 440 ms, acima do recomendado para quase tudo.
- `--ease-spring` (passa e volta) só em coisas pequenas e lúdicas (resultado de dado, conquista).
  Nunca em modal ou painel.
- Com movimento reduzido: trocar deslocamento por fade curto (não zerar tudo, para não perder a pista
  de que algo mudou). O dado 3D já é caso especial: manter a opção de resultado direto.

## 7. Acessibilidade e uso

**O que a pesquisa diz**
- WCAG 2.2: 2.5.8 (AA) pede alvo de 24×24 px CSS ou espaço equivalente; links dentro de texto ficam de
  fora; 2.5.5 (AAA) pede 44×44 ([W3C, target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)).
  Apple pede 44×44 pt ([Apple, design tips](https://developer.apple.com/design/tips)).
- Foco: 2.4.11 (AA) pede que o item focado não fique escondido (por doca, barra fixa, toast);
  2.4.13 (AAA) pede indicador com tamanho e contraste suficientes
  ([W3C, focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured),
  [focus appearance](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance)).
- 1.4.11 (AA): borda de campo, foco e indicador de seleção precisam de 3:1 contra a cor vizinha
  ([W3C, non-text contrast](https://w3.org/WAI/WCAG22/Understanding/non-text-contrast)).
  GOV.UK usa amarelo + preto para o foco passar em qualquer fundo
  ([GOV.UK, focus states](https://design-system.service.gov.uk/get-started/focus-states)).
- 1.4.1 (A): cor não pode ser o único jeito de passar informação; use forma ou texto junto
  ([W3C, use of color](https://w3.org/WAI/WCAG22/Understanding/use-of-color.html)).

**Recomendações**
- Alvo mínimo 32 px no computador, 44 px no celular (doca, abas, botões de dado, itens de lista).
- Foco: anel de 2 px no `--accent-bright` com `outline-offset: 2px` (já existe) **mais** uma sombra
  interna escura de 2 px, para passar 3:1 também sobre fundo dourado e no tema claro.
- Rolagem de página com `scroll-padding-bottom` igual à altura da doca, para o foco não sumir atrás
  dela (2.4.11).
- Estado nunca só por cor: "Sessão aberta" = ícone + texto; vez do turno = barra + rótulo "Vez de";
  PV baixo = número + ícone, não só barra vermelha; crítico/falha no dado = palavra + cor.
- Bordas de campo de formulário em `--border-bright` com 3:1 (as paletas candidatas passam; a atual não).

## 8. Referências do domínio (padrões, não visual)

| Produto | Faz bem | Faz mal / cuidado |
|---|---|---|
| **D&D Beyond** | Registro de jogo único que junta rolagens da ficha, app, Discord e combate, num painel lateral que desliza ([suporte DDB, Game Log](https://dndbeyond-support.wizards.com/hc/en-us/articles/46385444116372-Game-Log)). Navegação por "pular para seção" na ficha nova foi elogiada. | No celular, trocar de aba toda hora para achar o que se usa num turno é a queixa mais comum; tablet sem modo desktop ([fórum DDB, revamp da ficha](https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/19571-mega-thread-character-sheet-revamp-feedback?page=34)). |
| **Roll20** | Redesenho separou camadas (token, luz, mapa) para o mestre ver em qual está, e uma área só do jogador ([Roll20 wiki, redesign](https://wiki.roll20.net/Redesign)). | Ficha 2024 criticada por ser volumosa e ocupar a tela; usuários dizem que copiou o DDB sem ganhar usabilidade ([fórum Roll20](https://app.roll20.net/forum/permalink/12277344)). |
| **Foundry VTT** | v13 segue o tema do sistema operacional e ganhou tema claro na interface do jogo ([release 13.341](https://foundryvtt.com/releases/13.341)). | A barra lateral começa recolhida e não dá para mudar sem módulo; existem dezenas de módulos só para "consertar" a interface ([sosly-ui-tweaks](https://foundryvtt.com/packages/sosly-ui-tweaks), [classic-ui](https://foundryvtt.com/packages/classic-ui)). |
| **Owlbear Rodeo** | Mínimo e fácil de aprender; doca refeita para celular; modo "transmitir" esconde barra e doca da tela compartilhada ([beta patch 10](https://blog.owlbear.rodeo/owlbear-rodeo-2-0-beta-patch-10/), [patch 11](https://blog.owlbear.rodeo/owlbear-rodeo-2-0-beta-patch-11/)). | Parte da comunidade sentiu perda da simplicidade ao ganhar extensões ([EN World](https://www.enworld.org/posts/9006749/)). |
| **Demiplane** | Clicar em quase qualquer elemento da ficha mostra a regra daquilo; referência integrada à ficha ([Demiplane, Pathfinder Nexus](https://www.demiplane.com/blog/the-pathfinder-nexus-character-tools-alpha-is-here), [GamingTrend](https://gamingtrend.com/feature/previews/hands-on-with-demiplanes-alien-rpg-nexus)). | Pouca avaliação independente do leitor de livros. |
| **World Anvil** | Muito poder de personalização para mundos grandes. | Curva de aprendizado íngreme, interface descrita como esmagadora ([Self-Publishing School](https://self-publishingschool.com/world-anvil-review/), [Kindlepreneur](https://kindlepreneur.com/world-anvil/)). |
| **Kanka** | Menu consistente, começo rápido; barra lateral da campanha reordenável e renomeável; módulos que não se usa podem ser desligados ([Kanka, sidebar](https://docs.kanka.io/en/latest/features/campaigns/sidebar.html), [modules](https://docs.kanka.io/en/latest/features/campaigns/modules.html)). | Personalização boa fica atrás de pagamento; painel arrastável não funciona no celular. |
| **Obsidian** | No celular, barra de baixo com voltar/avançar, abas e atalhos da faixa lateral; cada aba tem histórico próprio ([Obsidian mobile 1.4.1](https://obsidian.md/changelog/2022-10-26-mobile-v1.4.1/), [1.0](https://obsidian.md/1.0)). | Interface muito neutra; a identidade vem do tema da comunidade. |
| **Notion** | Barra lateral em seções recolhíveis, favoritos aparecem só quando existem. | Muita coisa na barra lateral se não for curada. |
| **Linear** | Densidade alta com calma visual; tema gerado de 3 variáveis em LCH; teclado primeiro. | Estética virou clichê de SaaS; copiar deixa o site genérico. |

**Lições para o Vorterium:** um registro de rolagens único e sempre ao alcance (DDB); nada de cavar abas no
turno (DDB); modo de tela compartilhada que esconde a casca (Owlbear); deixar o mestre esconder seções que
não usa (Kanka); simplicidade antes de recurso (Owlbear, World Anvil como contraexemplo).

## 9. Estilos visuais populares e se combinam

| Estilo | O que é | Onde funciona | Risco | Combina com o Vorterium? |
|---|---|---|---|---|
| **Editorial / livro de aventura** | Serifa de exibição grande, filetes, capitulares, margens generosas, tipografia faz o trabalho. A volta da serifa de exibição é a tendência tipográfica de 2026 ([Creative Bloq](https://www.creativebloq.com/design/fonts-typography/breaking-rules-and-bringing-joy-top-typography-trends-for-2026), [Adobe, modern retro serif](https://www.adobe.com/express/learn/blog/microtrend-modern-retro-serif)). | Wiki, Lore, recaps, landing. | Lento e "bonito demais" em telas de tarefa (Carbon avisa que expressivo distrai no produto). | **Sim, nas telas de leitura.** Não na Mesa. |
| **Dark fantasy refinado** | Fundo escuro profundo, metal (ouro/latão), ornamento contido, contraste alto. | Casca, sessão, telas de entrada. | Virar "cosplay de jogo": molduras, brilho, fonte Cinzel em tudo. | **Sim, com freio.** É o que o Vorterium já é; o problema é o excesso de selo e brilho. |
| **Tinta e pergaminho moderno** | Papel quente, tinta quase preta, um vermelho de rubrica (como os manuscritos), textura leve. | Tema claro, fichas impressas, Lore. | Pergaminho amarelado e saturado parece velho e baixa o contraste (é o que o tema claro atual sofre). | **Sim, como tema claro**, com papel menos amarelo. |
| **Neo-brutalismo suave** | Contraste alto, blocos, bordas grossas, cores fortes, "sem polimento" ([NN/g, neobrutalism](https://www.nngroup.com/articles/neobrutalism/)). | Produtos jovens, marketing. | Cansa em sessão longa no escuro; briga com a fantasia; precisa limitar a paleta. | **Não.** Só a lição de borda clara e sombra dura em elementos arrastáveis do Vortable. |
| **Minimalismo funcional (estilo Linear)** | Neutro, denso, teclado primeiro, quase sem ornamento. | Ferramentas de trabalho. | Genérico; parece qualquer SaaS. | **Em parte**: a disciplina de densidade e hierarquia, sem a aparência. |
| **Skeuomorfismo de fantasia** | Couro, pergaminho fotográfico, moldura entalhada (fichas antigas do Roll20, jogos de RPG). | Peças de destaque pontuais. | Pesado, datado, péssimo no celular, briga com acessibilidade. | **Não**, salvo um detalhe (ex.: selo de conquista). |
| **Vidro / glassmorphism** | Desfoque translúcido. | — | Proibido pelo dono; custo de GPU no celular. | **Não.** Remover os 69 `backdrop-filter` aos poucos. |

---

## 10. Contraste da paleta atual (medido)

Razão WCAG 2.x de cada cor sobre cada fundo do próprio tema. "✗" = abaixo do mínimo
(4,5:1 texto; 3:1 borda de componente).

**Escuro (atual):** texto primário 10,5–16,3:1 e secundário 6,7–10,5:1 passam. Problemas:

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-muted `#8892ac` | 6.19 | 5.95 | 5.52 | 5.28 | 4.61 | 3.98 ✗ |
| success `#4d9e78` | 5.93 | 5.71 | 5.29 | 5.06 | 4.42 ✗ | 3.81 ✗ |
| borda-bright `rgba(198,210,245,0.38)` | 2.72 ✗ | 2.77 ✗ | 2.77 ✗ | 2.75 ✗ | 2.65 ✗ | 2.51 ✗ |

**Claro (atual):**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-muted `#8a7050` | 3.66 ✗ | 4.01 ✗ | 3.73 ✗ | 3.40 ✗ | 3.08 ✗ | 2.70 ✗ |
| acento `#9a6800` | 3.80 ✗ | 4.16 ✗ | 3.86 ✗ | 3.52 ✗ | 3.20 ✗ | 2.80 ✗ |
| acento-bright `#b07a00` (559 usos) | 2.94 ✗ | 3.22 ✗ | 2.99 ✗ | 2.72 ✗ | 2.47 ✗ | 2.16 ✗ |
| success `#2a7050` | 4.68 | 5.13 | 4.76 | 4.34 ✗ | 3.94 ✗ | 3.45 ✗ |
| warning `#9a6000` | 4.09 ✗ | 4.47 ✗ | 4.16 ✗ | 3.79 ✗ | 3.44 ✗ | 3.01 ✗ |
| danger `#c03030` | 4.46 ✗ | 4.88 | 4.54 | 4.14 ✗ | 3.76 ✗ | 3.28 ✗ |
| borda-bright `rgba(120,90,30,0.65)` | 2.62 ✗ | 2.74 ✗ | 2.64 ✗ | 2.51 ✗ | 2.39 ✗ | 2.24 ✗ |

Botão dourado claro: `#f5eed8` sobre `#9a6800` = **4,16:1 ✗**. Botão dourado escuro: `#2a1700` sobre
`#f59e0b` = 8,01:1 (passa).

Conclusão: **o tema escuro precisa de ajuste fino; o tema claro precisa ser refeito.**

---

## 11. Direções candidatas

As três respeitam as regras do dono: uma cor dominante + 1 ou 2 acentos, sem degradê em botão, sem
pílula, sem vidro, sem glow, fonte com curadoria, textura com contexto de RPG. Os nomes de token
são os de `src/index.css`, para não quebrar os ~136 CSS. Tokens novos estão marcados com "(novo)".

Todas as tabelas de contraste abaixo foram geradas pelo script (`contraste.js`). Formato da célula:
razão WCAG e, em subscrito, o Lc do APCA (só referência). Mínimos usados: 4,5 para texto, acento,
acento secundário e estados; 3 para `accent-dim` (decorativo, não-texto) e `border-bright`.
`border-base` é divisória decorativa, sem mínimo. **Nenhum par de texto ficou abaixo de AA em nenhum fundo.**

### Direção A — "Noite e Ouro" (evoluir a identidade atual)

**Ideia.** Manter o azul-noite e o dourado, Fraunces e Figtree, e consertar o que está quebrado:
degraus de fundo iguais, dourado próprio, estados separados do acento, tema claro refeito e muito menos
selo e caixa alta. A atmosfera vem de uma "carta celeste" discreta no fundo, não de brilho.

**Paleta — escuro**

| Token | Hex | Uso |
|---|---|---|
| `--bg-void` | `#070c18` | fundo atrás de tudo, poços (campo de texto, área do mapa) |
| `--bg-base` | `#0b1222` | fundo da página |
| `--bg-surface` | `#111a2e` | painel, cartão, barra lateral |
| `--bg-elevated` | `#17223a` | cabeçalho de painel, linha selecionada, hover de cartão |
| `--bg-overlay` | `#1e2b46` | menu, popover, modal |
| `--bg-bright` | `#283754` | chip/botão pressionado, trilho de barra de PV |
| `--border-dim` | `rgba(196,208,240,0.08)` | divisória interna |
| `--border-base` | `rgba(196,208,240,0.16)` | borda de painel/cartão |
| `--border-bright` | `rgba(196,208,240,0.50)` | borda de campo e de componente (≥3:1) |
| `--text-primary` | `#e7eaf3` | texto, títulos |
| `--text-secondary` | `#b5bdd0` | apoio |
| `--text-muted` | `#97a1b8` | rótulos, metadados |
| `--text-inverse` | `#231503` | texto sobre dourado |
| `--accent` | `#e8b04a` | botão principal, aba ativa, foco |
| `--accent-bright` | `#f5cd7e` | links, números em destaque, hover do botão |
| `--accent-dim` | `#b98a32` | filetes, ornamento (não-texto) |
| `--accent-2` (novo) | `#5bbfae` "verdete" | jogador online, "sua vez", marcação do jogador |
| `--accent-3` (novo) | `#e9846a` "lacre" | marca do mestre (segredo, nota privada) |
| `--success` | `#84c98f` | |
| `--warning` | `#f0a35a` | laranja, longe do dourado |
| `--danger` | `#f4867e` | |
| `--info` (novo) | `#86b6f2` | |

**Paleta — claro** ("papel de livro", menos amarelo que o atual; sobe = mais claro)

| Token | Hex | Token | Hex |
|---|---|---|---|
| `--bg-void` | `#e7e0cf` | `--text-primary` | `#1c1810` |
| `--bg-base` | `#f3eee2` | `--text-secondary` | `#463d2f` |
| `--bg-surface` | `#f9f6ee` | `--text-muted` | `#665b48` |
| `--bg-elevated` | `#fffdf8` | `--text-inverse` | `#fffaf0` |
| `--bg-overlay` | `#ffffff` | `--accent` | `#845600` |
| `--bg-bright` | `#e9e2d1` | `--accent-bright` | `#7a4f00` (no claro é o mais escuro, porque é usado como texto) |
| `--border-dim` | `rgba(74,58,30,0.12)` | `--accent-dim` | `#9c6f22` |
| `--border-base` | `rgba(74,58,30,0.22)` | `--accent-2` | `#1d6e64` |
| `--border-bright` | `rgba(74,58,30,0.62)` | `--accent-3` | `#a8432a` |
| `--success` | `#2e6b39` | `--warning` | `#94500a` |
| `--danger` | `#b02a22` | `--info` | `#22569f` |

**Contraste calculado — A, tema escuro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#e7eaf3` | 16.25 <sub>Lc 94</sub> | 15.54 <sub>Lc 94</sub> | 14.42 <sub>Lc 93</sub> | 13.16 <sub>Lc 92</sub> | 11.73 <sub>Lc 90</sub> | 9.89 <sub>Lc 87</sub> |
| texto-secondary `#b5bdd0` | 10.38 <sub>Lc 67</sub> | 9.93 <sub>Lc 66</sub> | 9.21 <sub>Lc 65</sub> | 8.41 <sub>Lc 64</sub> | 7.49 <sub>Lc 63</sub> | 6.32 <sub>Lc 60</sub> |
| texto-muted `#97a1b8` | 7.54 <sub>Lc 51</sub> | 7.21 <sub>Lc 51</sub> | 6.69 <sub>Lc 50</sub> | 6.11 <sub>Lc 49</sub> | 5.44 <sub>Lc 47</sub> | 4.59 <sub>Lc 44</sub> |
| acento-accent `#e8b04a` | 9.99 <sub>Lc 65</sub> | 9.56 <sub>Lc 64</sub> | 8.87 <sub>Lc 64</sub> | 8.10 <sub>Lc 62</sub> | 7.21 <sub>Lc 61</sub> | 6.09 <sub>Lc 58</sub> |
| acento-bright `#f5cd7e` | 12.95 <sub>Lc 79</sub> | 12.38 <sub>Lc 79</sub> | 11.49 <sub>Lc 78</sub> | 10.49 <sub>Lc 77</sub> | 9.34 <sub>Lc 75</sub> | 7.89 <sub>Lc 72</sub> |
| acento-dim `#b98a32` | 6.27 <sub>Lc 44</sub> | 6.00 <sub>Lc 43</sub> | 5.57 <sub>Lc 42</sub> | 5.08 <sub>Lc 41</sub> | 4.53 <sub>Lc 40</sub> | 3.82 <sub>Lc 37</sub> |
| acento2-verdete `#5bbfae` | 8.85 <sub>Lc 59</sub> | 8.46 <sub>Lc 58</sub> | 7.85 <sub>Lc 57</sub> | 7.17 <sub>Lc 56</sub> | 6.38 <sub>Lc 55</sub> | 5.39 <sub>Lc 52</sub> |
| acento2-lacre `#e9846a` | 7.42 <sub>Lc 51</sub> | 7.09 <sub>Lc 50</sub> | 6.58 <sub>Lc 49</sub> | 6.01 <sub>Lc 48</sub> | 5.35 <sub>Lc 47</sub> | 4.52 <sub>Lc 44</sub> |
| success `#84c98f` | 9.99 <sub>Lc 65</sub> | 9.55 <sub>Lc 64</sub> | 8.86 <sub>Lc 63</sub> | 8.09 <sub>Lc 62</sub> | 7.21 <sub>Lc 61</sub> | 6.08 <sub>Lc 58</sub> |
| warning `#f0a35a` | 9.39 <sub>Lc 62</sub> | 8.98 <sub>Lc 61</sub> | 8.33 <sub>Lc 60</sub> | 7.61 <sub>Lc 59</sub> | 6.78 <sub>Lc 58</sub> | 5.72 <sub>Lc 55</sub> |
| danger `#f4867e` | 7.96 <sub>Lc 54</sub> | 7.61 <sub>Lc 53</sub> | 7.07 <sub>Lc 53</sub> | 6.45 <sub>Lc 52</sub> | 5.75 <sub>Lc 50</sub> | 4.85 <sub>Lc 47</sub> |
| info `#86b6f2` | 9.29 <sub>Lc 61</sub> | 8.89 <sub>Lc 61</sub> | 8.25 <sub>Lc 60</sub> | 7.53 <sub>Lc 59</sub> | 6.71 <sub>Lc 57</sub> | 5.66 <sub>Lc 54</sub> |
| borda-bright `rgba(196,208,240,0.50)` | 3.84 <sub>Lc 26</sub> | 3.84 <sub>Lc 27</sub> | 3.77 <sub>Lc 28</sub> | 3.64 <sub>Lc 29</sub> | 3.46 <sub>Lc 30</sub> | 3.17 <sub>Lc 29</sub> |
| borda-base `rgba(196,208,240,0.16)` | 1.38 <sub>Lc 0</sub> | 1.42 <sub>Lc 0</sub> | 1.46 <sub>Lc 0</sub> | 1.48 <sub>Lc 0</sub> | 1.48 <sub>Lc 0</sub> | 1.45 <sub>Lc 0</sub> |

Texto do botão `#231503` sobre acento `#e8b04a`: **9.10** (Lc 65); sobre acento-bright `#f5cd7e`: **11.79**

Luminância relativa dos fundos (×100): void 0.37 · base 0.62 · surface 1.06 · elevated 1.63 · overlay 2.45 · bright 3.82

**Contraste calculado — A, tema claro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#1c1810` | 13.44 <sub>Lc 86</sub> | 15.27 <sub>Lc 95</sub> | 16.37 <sub>Lc 99</sub> | 17.40 <sub>Lc 103</sub> | 17.68 <sub>Lc 104</sub> | 13.70 <sub>Lc 88</sub> |
| texto-secondary `#463d2f` | 8.11 <sub>Lc 77</sub> | 9.21 <sub>Lc 85</sub> | 9.88 <sub>Lc 89</sub> | 10.49 <sub>Lc 94</sub> | 10.67 <sub>Lc 95</sub> | 8.26 <sub>Lc 78</sub> |
| texto-muted `#665b48` | 5.06 <sub>Lc 65</sub> | 5.75 <sub>Lc 73</sub> | 6.16 <sub>Lc 78</sub> | 6.55 <sub>Lc 82</sub> | 6.66 <sub>Lc 83</sub> | 5.16 <sub>Lc 66</sub> |
| acento-accent `#845600` | 4.82 <sub>Lc 63</sub> | 5.48 <sub>Lc 71</sub> | 5.87 <sub>Lc 76</sub> | 6.24 <sub>Lc 80</sub> | 6.34 <sub>Lc 81</sub> | 4.91 <sub>Lc 64</sub> |
| acento-bright `#7a4f00` | 5.42 <sub>Lc 66</sub> | 6.16 <sub>Lc 74</sub> | 6.60 <sub>Lc 79</sub> | 7.01 <sub>Lc 83</sub> | 7.13 <sub>Lc 84</sub> | 5.52 <sub>Lc 68</sub> |
| acento-dim `#9c6f22` | 3.39 <sub>Lc 53</sub> | 3.85 <sub>Lc 61</sub> | 4.13 <sub>Lc 65</sub> | 4.39 <sub>Lc 70</sub> | 4.46 <sub>Lc 71</sub> | 3.45 <sub>Lc 54</sub> |
| acento2-verdete `#1d6e64` | 4.60 <sub>Lc 62</sub> | 5.23 <sub>Lc 70</sub> | 5.61 <sub>Lc 75</sub> | 5.96 <sub>Lc 79</sub> | 6.06 <sub>Lc 80</sub> | 4.69 <sub>Lc 63</sub> |
| acento2-lacre `#a8432a` | 4.56 <sub>Lc 61</sub> | 5.18 <sub>Lc 69</sub> | 5.55 <sub>Lc 74</sub> | 5.90 <sub>Lc 78</sub> | 6.00 <sub>Lc 79</sub> | 4.65 <sub>Lc 62</sub> |
| success `#2e6b39` | 4.87 <sub>Lc 64</sub> | 5.53 <sub>Lc 72</sub> | 5.93 <sub>Lc 76</sub> | 6.30 <sub>Lc 80</sub> | 6.41 <sub>Lc 82</sub> | 4.96 <sub>Lc 65</sub> |
| warning `#94500a` | 4.68 <sub>Lc 62</sub> | 5.32 <sub>Lc 70</sub> | 5.70 <sub>Lc 75</sub> | 6.06 <sub>Lc 79</sub> | 6.16 <sub>Lc 80</sub> | 4.77 <sub>Lc 63</sub> |
| danger `#b02a22` | 4.99 <sub>Lc 63</sub> | 5.67 <sub>Lc 71</sub> | 6.08 <sub>Lc 76</sub> | 6.45 <sub>Lc 80</sub> | 6.56 <sub>Lc 81</sub> | 5.08 <sub>Lc 64</sub> |
| info `#22569f` | 5.50 <sub>Lc 67</sub> | 6.26 <sub>Lc 75</sub> | 6.71 <sub>Lc 79</sub> | 7.12 <sub>Lc 84</sub> | 7.24 <sub>Lc 85</sub> | 5.61 <sub>Lc 68</sub> |
| borda-bright `rgba(74,58,30,0.62)` | 3.24 <sub>Lc 51</sub> | 3.45 <sub>Lc 57</sub> | 3.54 <sub>Lc 60</sub> | 3.62 <sub>Lc 63</sub> | 3.64 <sub>Lc 64</sub> | 3.27 <sub>Lc 52</sub> |
| borda-base `rgba(74,58,30,0.22)` | 1.45 <sub>Lc 18</sub> | 1.46 <sub>Lc 20</sub> | 1.47 <sub>Lc 21</sub> | 1.48 <sub>Lc 23</sub> | 1.48 <sub>Lc 23</sub> | 1.44 <sub>Lc 18</sub> |

Texto do botão `#fffaf0` sobre acento `#845600`: **6.09** (Lc 83); sobre acento-bright `#7a4f00`: **6.85**

Luminância relativa dos fundos (×100): void 74.81 · base 85.69 · surface 92.22 · elevated 98.29 · overlay 100.00 · bright 76.32

**Tipografia.** Fraunces (títulos; usar `opsz` automático, `SOFT 30–50` nos títulos grandes para um ar de
livro, `WONK 0` em interface) + Figtree (texto e interface, `tnum` nos números). Ambas confirmadas no
Google Fonts. Para a Wiki/Lore, Fraunces em `opsz 18–24` nos subtítulos e Figtree 18 px no corpo.
Avaliar tirar EB Garamond, Cinzel, Almendra e Caveat do carregamento global (só onde são usadas).

**Forma.** Raios: `--radius-sm 3px` (chip, campo pequeno), `--radius-md 6px` (botão, campo),
`--radius-lg 10px` (cartão, painel), `--radius-xl 14px` (modal, folha de baixo). Botão nunca acima de 6 px.
Espaçamento: manter `--space-*`. Elevação: no escuro, por luminosidade (`surface` → `elevated` → `overlay`)
com borda `--border-base`; sombra só em flutuantes (menu, modal, toast): `0 12px 32px -12px rgba(0,0,0,.6)`.
No claro, sombra quente baixa `0 1px 2px rgba(60,40,5,.08), 0 8px 24px -14px rgba(60,40,5,.25)`.
Sem `--shadow-glow`.

**Textura.** "Carta celeste": no fundo da página (camada do `body`, nunca dentro de painel), uma grade de
pontos de 24 px a 3% de opacidade e, só no topo da página da campanha, um arco fino de astrolábio em
`--accent-dim` a 10%. Mantém o ruído atual (`feTurbulence` a 2,8%). SVG inline, sem imagem pesada.

**Exemplos.**
- *Cartão de campanha:* capa 16:9 em cima (celular) ou à esquerda (computador), sem degradê de
  placeholder (sem capa = brasão do sistema em `--accent-dim` sobre `--bg-elevated`). Título Fraunces 22/600.
  Linha de meta em Figtree 14 `--text-secondary`: "D&D 5e · Mestre · 5 jogadores". Status com ícone:
  "◉ Sessão aberta há 40 min" em `--success`, ou "Próxima: sáb 14/12, 20h" em `--text-muted`.
  O cartão inteiro abre; "⋯" no canto com Convidar/Arquivar. Hover: `--bg-elevated` + `--border-bright`.
  Sem selos em caixa alta.
- *Painel da sessão (Mesa):* cabeçalho em `--bg-elevated` com "Sessão 23 — A Ponte de Ossos", à direita
  "Ao vivo · 1h12" (ícone + texto) e "Encerrar" (botão fantasma). Corpo em 2 colunas: iniciativa como
  tabela compacta (ordem, nome, PV com número `tnum` + barra fina, CA, condições em texto curto); a linha da
  vez tem barra de 3 px `--accent-2` à esquerda e o rótulo "Vez de". Coluna direita: registro de rolagens
  único (resultado grande em Fraunces, fórmula em `--text-muted`, crítico com palavra "Crítico" + cor).
- *Aba da ficha:* abas sublinhadas (texto + traço de 2 px `--accent` + peso 600 na ativa; nada de pílula).
  Atributos em grade 3×2: valor grande Fraunces `opsz 72`, modificador Figtree `tnum` em `--accent-bright`,
  rótulo em caixa alta 11 px (o único nível de caixa alta). Tocar no modificador rola; o resultado vai para o
  registro da sessão. Recursos (espaços de magia, usos) como marcadores quadrados preenchidos/vazios com
  número ao lado.

### Direção B — "Livro de Aventura" (editorial, tinta e rubrica)

**Ideia.** O site vira um livro de campanha aberto: fundo carvão-sépia quente, tinta clara, filetes e um
vermelho de rubrica como acento (o vermelho das iniciais dos manuscritos), com o ouro como apoio.
A tipografia faz quase todo o trabalho; ornamento quase zero.

**Paleta — escuro**

| Token | Hex | Token | Hex |
|---|---|---|---|
| `--bg-void` | `#0d0b09` | `--text-primary` | `#eee7da` |
| `--bg-base` | `#13110e` | `--text-secondary` | `#c5baa7` |
| `--bg-surface` | `#1a1714` | `--text-muted` | `#a69a87` |
| `--bg-elevated` | `#221e1a` | `--text-inverse` | `#1e0b05` |
| `--bg-overlay` | `#2b2621` | `--accent` (rubrica) | `#ec7e63` |
| `--bg-bright` | `#36302a` | `--accent-bright` | `#f39a82` |
| `--border-dim` | `rgba(237,226,206,0.08)` | `--accent-dim` | `#c45f46` |
| `--border-base` | `rgba(237,226,206,0.15)` | `--accent-2` (ouro) | `#d9b66c` |
| `--border-bright` | `rgba(237,226,206,0.44)` | `--info` | `#8fb3e0` |
| `--success` | `#93c37f` | `--warning` | `#e6aa4e` |
| `--danger` | `#f2738c` (rosado, para não colar na rubrica; sempre com ícone) | | |

**Paleta — claro**

| Token | Hex | Token | Hex |
|---|---|---|---|
| `--bg-void` | `#ebe5d8` | `--text-primary` | `#1b1714` |
| `--bg-base` | `#f6f2e9` | `--text-secondary` | `#4a4139` |
| `--bg-surface` | `#fbf9f4` | `--text-muted` | `#6a5f54` |
| `--bg-elevated` | `#fffefb` | `--text-inverse` | `#fffaf5` |
| `--bg-overlay` | `#ffffff` | `--accent` | `#a83a20` |
| `--bg-bright` | `#ede7da` | `--accent-bright` | `#982f17` |
| `--border-dim` | `rgba(40,30,20,0.11)` | `--accent-dim` | `#c0644c` |
| `--border-base` | `rgba(40,30,20,0.20)` | `--accent-2` | `#7f5c12` |
| `--border-bright` | `rgba(40,30,20,0.52)` | `--info` | `#2a5590` |
| `--success` | `#3a6a2c` | `--warning` | `#8f5200` |
| `--danger` | `#a3214a` | | |

**Contraste calculado — B, tema escuro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#eee7da` | 15.98 <sub>Lc 92</sub> | 15.33 <sub>Lc 92</sub> | 14.52 <sub>Lc 92</sub> | 13.46 <sub>Lc 91</sub> | 12.18 <sub>Lc 89</sub> | 10.59 <sub>Lc 87</sub> |
| texto-secondary `#c5baa7` | 10.25 <sub>Lc 66</sub> | 9.83 <sub>Lc 65</sub> | 9.31 <sub>Lc 65</sub> | 8.64 <sub>Lc 64</sub> | 7.81 <sub>Lc 63</sub> | 6.79 <sub>Lc 60</sub> |
| texto-muted `#a69a87` | 7.10 <sub>Lc 48</sub> | 6.82 <sub>Lc 48</sub> | 6.45 <sub>Lc 47</sub> | 5.99 <sub>Lc 47</sub> | 5.42 <sub>Lc 45</sub> | 4.71 <sub>Lc 43</sub> |
| acento-accent `#ec7e63` | 7.23 <sub>Lc 49</sub> | 6.94 <sub>Lc 49</sub> | 6.57 <sub>Lc 49</sub> | 6.09 <sub>Lc 48</sub> | 5.51 <sub>Lc 46</sub> | 4.79 <sub>Lc 44</sub> |
| acento-bright `#f39a82` | 9.13 <sub>Lc 60</sub> | 8.76 <sub>Lc 60</sub> | 8.29 <sub>Lc 59</sub> | 7.69 <sub>Lc 58</sub> | 6.96 <sub>Lc 57</sub> | 6.05 <sub>Lc 55</sub> |
| acento-dim `#c45f46` | 4.75 <sub>Lc 33</sub> | 4.55 <sub>Lc 33</sub> | 4.31 <sub>Lc 33</sub> | 4.00 <sub>Lc 32</sub> | 3.62 <sub>Lc 30</sub> | 3.14 <sub>Lc 28</sub> |
| acento2-ouro `#d9b66c` | 10.16 <sub>Lc 65</sub> | 9.75 <sub>Lc 65</sub> | 9.23 <sub>Lc 64</sub> | 8.56 <sub>Lc 64</sub> | 7.75 <sub>Lc 62</sub> | 6.73 <sub>Lc 60</sub> |
| success `#93c37f` | 9.69 <sub>Lc 63</sub> | 9.29 <sub>Lc 62</sub> | 8.80 <sub>Lc 62</sub> | 8.16 <sub>Lc 61</sub> | 7.38 <sub>Lc 60</sub> | 6.42 <sub>Lc 58</sub> |
| warning `#e6aa4e` | 9.57 <sub>Lc 62</sub> | 9.18 <sub>Lc 62</sub> | 8.69 <sub>Lc 61</sub> | 8.06 <sub>Lc 61</sub> | 7.29 <sub>Lc 59</sub> | 6.34 <sub>Lc 57</sub> |
| danger `#f2738c` | 7.12 <sub>Lc 49</sub> | 6.83 <sub>Lc 49</sub> | 6.46 <sub>Lc 48</sub> | 6.00 <sub>Lc 47</sub> | 5.43 <sub>Lc 46</sub> | 4.72 <sub>Lc 44</sub> |
| info `#8fb3e0` | 9.07 <sub>Lc 59</sub> | 8.70 <sub>Lc 59</sub> | 8.24 <sub>Lc 59</sub> | 7.64 <sub>Lc 58</sub> | 6.91 <sub>Lc 56</sub> | 6.01 <sub>Lc 54</sub> |
| borda-bright `rgba(237,226,206,0.44)` | 3.67 <sub>Lc 25</sub> | 3.67 <sub>Lc 26</sub> | 3.65 <sub>Lc 27</sub> | 3.58 <sub>Lc 28</sub> | 3.48 <sub>Lc 29</sub> | 3.26 <sub>Lc 29</sub> |
| borda-base `rgba(237,226,206,0.15)` | 1.40 <sub>Lc 0</sub> | 1.44 <sub>Lc 0</sub> | 1.47 <sub>Lc 0</sub> | 1.49 <sub>Lc 0</sub> | 1.51 <sub>Lc 0</sub> | 1.51 <sub>Lc 0</sub> |

Texto do botão `#1e0b05` sobre acento `#ec7e63`: **6.99** (Lc 51); sobre acento-bright `#f39a82`: **8.83**

Luminância relativa dos fundos (×100): void 0.34 · base 0.57 · surface 0.88 · elevated 1.34 · overlay 2.01 · bright 3.07

**Contraste calculado — B, tema claro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#1b1714` | 14.19 <sub>Lc 89</sub> | 15.94 <sub>Lc 97</sub> | 16.92 <sub>Lc 101</sub> | 17.66 <sub>Lc 104</sub> | 17.81 <sub>Lc 105</sub> | 14.45 <sub>Lc 91</sub> |
| texto-secondary `#4a4139` | 7.94 <sub>Lc 78</sub> | 8.92 <sub>Lc 86</sub> | 9.48 <sub>Lc 90</sub> | 9.89 <sub>Lc 93</sub> | 9.97 <sub>Lc 93</sub> | 8.09 <sub>Lc 79</sub> |
| texto-muted `#6a5f54` | 4.95 <sub>Lc 66</sub> | 5.56 <sub>Lc 73</sub> | 5.91 <sub>Lc 77</sub> | 6.16 <sub>Lc 80</sub> | 6.22 <sub>Lc 81</sub> | 5.05 <sub>Lc 67</sub> |
| acento-accent `#a83a20` | 5.08 <sub>Lc 66</sub> | 5.71 <sub>Lc 73</sub> | 6.06 <sub>Lc 77</sub> | 6.33 <sub>Lc 80</sub> | 6.38 <sub>Lc 81</sub> | 5.18 <sub>Lc 67</sub> |
| acento-bright `#982f17` | 6.08 <sub>Lc 70</sub> | 6.82 <sub>Lc 78</sub> | 7.25 <sub>Lc 82</sub> | 7.56 <sub>Lc 85</sub> | 7.63 <sub>Lc 85</sub> | 6.19 <sub>Lc 72</sub> |
| acento-dim `#c0644c` | 3.24 <sub>Lc 52</sub> | 3.64 <sub>Lc 60</sub> | 3.86 <sub>Lc 64</sub> | 4.03 <sub>Lc 67</sub> | 4.06 <sub>Lc 67</sub> | 3.30 <sub>Lc 53</sub> |
| acento2-ouro `#7f5c12` | 4.86 <sub>Lc 65</sub> | 5.46 <sub>Lc 73</sub> | 5.80 <sub>Lc 77</sub> | 6.05 <sub>Lc 80</sub> | 6.10 <sub>Lc 80</sub> | 4.95 <sub>Lc 66</sub> |
| success `#3a6a2c` | 5.10 <sub>Lc 67</sub> | 5.73 <sub>Lc 74</sub> | 6.09 <sub>Lc 78</sub> | 6.35 <sub>Lc 81</sub> | 6.41 <sub>Lc 82</sub> | 5.20 <sub>Lc 68</sub> |
| warning `#8f5200` | 4.96 <sub>Lc 65</sub> | 5.57 <sub>Lc 73</sub> | 5.91 <sub>Lc 77</sub> | 6.17 <sub>Lc 80</sub> | 6.22 <sub>Lc 81</sub> | 5.05 <sub>Lc 67</sub> |
| danger `#a3214a` | 5.82 <sub>Lc 69</sub> | 6.54 <sub>Lc 76</sub> | 6.95 <sub>Lc 80</sub> | 7.25 <sub>Lc 83</sub> | 7.31 <sub>Lc 84</sub> | 5.93 <sub>Lc 70</sub> |
| info `#2a5590` | 5.97 <sub>Lc 71</sub> | 6.71 <sub>Lc 78</sub> | 7.13 <sub>Lc 82</sub> | 7.43 <sub>Lc 85</sub> | 7.50 <sub>Lc 86</sub> | 6.09 <sub>Lc 72</sub> |
| borda-bright `rgba(40,30,20,0.52)` | 3.19 <sub>Lc 52</sub> | 3.31 <sub>Lc 57</sub> | 3.38 <sub>Lc 60</sub> | 3.40 <sub>Lc 61</sub> | 3.42 <sub>Lc 62</sub> | 3.24 <sub>Lc 53</sub> |
| borda-base `rgba(40,30,20,0.20)` | 1.49 <sub>Lc 20</sub> | 1.49 <sub>Lc 22</sub> | 1.50 <sub>Lc 23</sub> | 1.51 <sub>Lc 24</sub> | 1.51 <sub>Lc 24</sub> | 1.48 <sub>Lc 20</sub> |

Texto do botão `#fffaf5` sobre acento `#a83a20`: **6.15** (Lc 83); sobre acento-bright `#982f17`: **7.35**

Luminância relativa dos fundos (×100): void 78.66 · base 88.98 · surface 94.79 · elevated 99.11 · overlay 100.00 · bright 80.22

**Tipografia.** Newsreader (títulos e texto longo; `opsz 6–72`, `wght 200–800`, tem `tnum`) +
Schibsted Grotesk (interface; `wght 400–900`, tem `tnum`). Ambas confirmadas no Google Fonts.
Troca as duas fontes atuais.

**Forma.** Raios mínimos: 2 / 3 / 4 / 6 px (canto de livro). Divisórias por filete de 1 px em vez de
caixas; painéis quase sem borda, separados por espaço e por um filete duplo no cabeçalho. Elevação por
luminosidade; sombra só em modal. Capitular em `--accent` na primeira letra das páginas de Lore.

**Textura.** Fibra de papel muito leve (ruído a 3%) e marcas de margem (pequenos "¶" e números de página
nos cabeçalhos de seção). Nada geométrico.

**Exemplos.**
- *Cartão de campanha:* parece uma página de rosto: título Newsreader 26 itálico, filete fino, "Uma
  campanha de D&D 5e · mestrada por Fulano" em versalete simulado; capa recortada em retângulo reto.
- *Painel da sessão:* cabeçalho com "Capítulo 23" em `--accent` pequeno e o título do episódio grande;
  iniciativa como índice de livro (nome à esquerda, pontilhado, PV à direita em `tnum`).
- *Aba da ficha:* abas como marcadores de livro no topo (texto + filete inferior), atributos em tabela
  tipográfica sem caixas.

**Risco.** Vermelho como acento principal aproxima "destaque" de "perigo". Abandona a identidade atual.
Ótima para Wiki/Lore; mais fraca na Mesa ao vivo, onde a pessoa precisa achar botão rápido.

### Direção C — "Cartógrafo" (mapa, latão e verdete)

**Ideia.** A campanha como mapa de exploração: tinta azul-petróleo escura, latão como acento e brasa como
apoio. Conversa com o Vortable (mapa 2D) e com a ideia de mundo a explorar. Curvas de nível no fundo.

**Paleta — escuro**

| Token | Hex | Token | Hex |
|---|---|---|---|
| `--bg-void` | `#061012` | `--text-primary` | `#e2ebe8` |
| `--bg-base` | `#0a1619` | `--text-secondary` | `#afc1bc` |
| `--bg-surface` | `#0f1f23` | `--text-muted` | `#94aea8` |
| `--bg-elevated` | `#15292e` | `--text-inverse` | `#1d1303` |
| `--bg-overlay` | `#1c343a` | `--accent` (latão) | `#d8aa52` |
| `--bg-bright` | `#254047` | `--accent-bright` | `#ecc67c` |
| `--border-dim` | `rgba(205,232,226,0.08)` | `--accent-dim` | `#a98236` |
| `--border-base` | `rgba(205,232,226,0.15)` | `--accent-2` (brasa) | `#ee9068` |
| `--border-bright` | `rgba(205,232,226,0.46)` | `--info` | `#8cbcef` |
| `--success` | `#8fcf86` | `--warning` | `#efb05a` |
| `--danger` | `#f48a84` | | |

**Paleta — claro** ("papel de mapa", cinza-esverdeado)

| Token | Hex | Token | Hex |
|---|---|---|---|
| `--bg-void` | `#e2e3d8` | `--text-primary` | `#11201f` |
| `--bg-base` | `#efefe6` | `--text-secondary` | `#37484a` |
| `--bg-surface` | `#f7f7f1` | `--text-muted` | `#56676a` |
| `--bg-elevated` | `#fdfdfa` | `--text-inverse` | `#fffbf0` |
| `--bg-overlay` | `#ffffff` | `--accent` | `#7a5810` |
| `--bg-bright` | `#e4e5da` | `--accent-bright` | `#6a4c0c` |
| `--border-dim` | `rgba(16,40,38,0.11)` | `--accent-dim` | `#977430` |
| `--border-base` | `rgba(16,40,38,0.20)` | `--accent-2` | `#a8441f` |
| `--border-bright` | `rgba(16,40,38,0.52)` | `--info` | `#22569f` |
| `--success` | `#2c6a33` | `--warning` | `#8f5200` |
| `--danger` | `#ae2c26` | | |

**Contraste calculado — C, tema escuro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#e2ebe8` | 15.85 <sub>Lc 93</sub> | 15.14 <sub>Lc 93</sub> | 13.93 <sub>Lc 92</sub> | 12.45 <sub>Lc 90</sub> | 10.79 <sub>Lc 88</sub> | 9.08 <sub>Lc 85</sub> |
| texto-secondary `#afc1bc` | 10.25 <sub>Lc 67</sub> | 9.79 <sub>Lc 66</sub> | 9.01 <sub>Lc 65</sub> | 8.05 <sub>Lc 64</sub> | 6.98 <sub>Lc 62</sub> | 5.87 <sub>Lc 58</sub> |
| texto-muted `#94aea8` | 8.14 <sub>Lc 55</sub> | 7.78 <sub>Lc 55</sub> | 7.16 <sub>Lc 54</sub> | 6.39 <sub>Lc 52</sub> | 5.54 <sub>Lc 50</sub> | 4.67 <sub>Lc 47</sub> |
| acento-accent `#d8aa52` | 8.98 <sub>Lc 60</sub> | 8.58 <sub>Lc 59</sub> | 7.89 <sub>Lc 59</sub> | 7.05 <sub>Lc 57</sub> | 6.11 <sub>Lc 55</sub> | 5.15 <sub>Lc 52</sub> |
| acento-bright `#ecc67c` | 11.86 <sub>Lc 75</sub> | 11.33 <sub>Lc 74</sub> | 10.43 <sub>Lc 73</sub> | 9.32 <sub>Lc 72</sub> | 8.08 <sub>Lc 70</sub> | 6.80 <sub>Lc 67</sub> |
| acento-dim `#a98236` | 5.44 <sub>Lc 38</sub> | 5.20 <sub>Lc 38</sub> | 4.78 <sub>Lc 37</sub> | 4.27 <sub>Lc 36</sub> | 3.70 <sub>Lc 34</sub> | 3.12 <sub>Lc 30</sub> |
| acento2-brasa `#ee9068` | 8.09 <sub>Lc 55</sub> | 7.73 <sub>Lc 55</sub> | 7.11 <sub>Lc 54</sub> | 6.36 <sub>Lc 52</sub> | 5.51 <sub>Lc 50</sub> | 4.64 <sub>Lc 47</sub> |
| success `#8fcf86` | 10.49 <sub>Lc 68</sub> | 10.02 <sub>Lc 67</sub> | 9.22 <sub>Lc 67</sub> | 8.24 <sub>Lc 65</sub> | 7.14 <sub>Lc 63</sub> | 6.01 <sub>Lc 60</sub> |
| warning `#efb05a` | 10.11 <sub>Lc 66</sub> | 9.66 <sub>Lc 66</sub> | 8.89 <sub>Lc 65</sub> | 7.94 <sub>Lc 63</sub> | 6.89 <sub>Lc 61</sub> | 5.79 <sub>Lc 58</sub> |
| danger `#f48a84` | 8.08 <sub>Lc 55</sub> | 7.72 <sub>Lc 55</sub> | 7.11 <sub>Lc 54</sub> | 6.35 <sub>Lc 52</sub> | 5.50 <sub>Lc 50</sub> | 4.63 <sub>Lc 47</sub> |
| info `#8cbcef` | 9.68 <sub>Lc 64</sub> | 9.24 <sub>Lc 63</sub> | 8.51 <sub>Lc 62</sub> | 7.60 <sub>Lc 61</sub> | 6.59 <sub>Lc 59</sub> | 5.55 <sub>Lc 55</sub> |
| borda-bright `rgba(205,232,226,0.46)` | 3.86 <sub>Lc 27</sub> | 3.89 <sub>Lc 28</sub> | 3.78 <sub>Lc 29</sub> | 3.65 <sub>Lc 30</sub> | 3.41 <sub>Lc 30</sub> | 3.11 <sub>Lc 30</sub> |
| borda-base `rgba(205,232,226,0.15)` | 1.41 <sub>Lc 0</sub> | 1.46 <sub>Lc 0</sub> | 1.49 <sub>Lc 0</sub> | 1.51 <sub>Lc 0</sub> | 1.50 <sub>Lc 0</sub> | 1.47 <sub>Lc 7</sub> |

Texto do botão `#1d1303` sobre acento `#d8aa52`: **8.54** (Lc 61); sobre acento-bright `#ecc67c`: **11.28**

Luminância relativa dos fundos (×100): void 0.45 · base 0.71 · surface 1.20 · elevated 1.94 · overlay 3.01 · bright 4.52

**Contraste calculado — C, tema claro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#11201f` | 12.97 <sub>Lc 87</sub> | 14.52 <sub>Lc 94</sub> | 15.62 <sub>Lc 99</sub> | 16.48 <sub>Lc 102</sub> | 16.80 <sub>Lc 104</sub> | 13.21 <sub>Lc 88</sub> |
| texto-secondary `#37484a` | 7.41 <sub>Lc 75</sub> | 8.30 <sub>Lc 82</sub> | 8.92 <sub>Lc 87</sub> | 9.42 <sub>Lc 91</sub> | 9.60 <sub>Lc 92</sub> | 7.55 <sub>Lc 76</sub> |
| texto-muted `#56676a` | 4.57 <sub>Lc 63</sub> | 5.12 <sub>Lc 70</sub> | 5.51 <sub>Lc 75</sub> | 5.81 <sub>Lc 78</sub> | 5.93 <sub>Lc 80</sub> | 4.66 <sub>Lc 64</sub> |
| acento-accent `#7a5810` | 5.02 <sub>Lc 65</sub> | 5.62 <sub>Lc 72</sub> | 6.04 <sub>Lc 77</sub> | 6.38 <sub>Lc 81</sub> | 6.50 <sub>Lc 82</sub> | 5.11 <sub>Lc 66</sub> |
| acento-bright `#6a4c0c` | 6.11 <sub>Lc 70</sub> | 6.85 <sub>Lc 77</sub> | 7.36 <sub>Lc 82</sub> | 7.77 <sub>Lc 86</sub> | 7.92 <sub>Lc 87</sub> | 6.23 <sub>Lc 71</sub> |
| acento-dim `#977430` | 3.34 <sub>Lc 53</sub> | 3.74 <sub>Lc 60</sub> | 4.02 <sub>Lc 65</sub> | 4.24 <sub>Lc 68</sub> | 4.32 <sub>Lc 70</sub> | 3.40 <sub>Lc 54</sub> |
| acento2-brasa `#a8441f` | 4.62 <sub>Lc 62</sub> | 5.17 <sub>Lc 69</sub> | 5.56 <sub>Lc 74</sub> | 5.87 <sub>Lc 78</sub> | 5.98 <sub>Lc 79</sub> | 4.70 <sub>Lc 63</sub> |
| success `#2c6a33` | 5.04 <sub>Lc 65</sub> | 5.65 <sub>Lc 72</sub> | 6.07 <sub>Lc 77</sub> | 6.41 <sub>Lc 81</sub> | 6.53 <sub>Lc 82</sub> | 5.14 <sub>Lc 66</sub> |
| warning `#8f5200` | 4.80 <sub>Lc 64</sub> | 5.38 <sub>Lc 71</sub> | 5.79 <sub>Lc 76</sub> | 6.11 <sub>Lc 79</sub> | 6.22 <sub>Lc 81</sub> | 4.89 <sub>Lc 65</sub> |
| danger `#ae2c26` | 5.09 <sub>Lc 64</sub> | 5.70 <sub>Lc 71</sub> | 6.13 <sub>Lc 76</sub> | 6.46 <sub>Lc 80</sub> | 6.59 <sub>Lc 81</sub> | 5.18 <sub>Lc 65</sub> |
| info `#22569f` | 5.59 <sub>Lc 68</sub> | 6.26 <sub>Lc 75</sub> | 6.73 <sub>Lc 80</sub> | 7.11 <sub>Lc 83</sub> | 7.24 <sub>Lc 85</sub> | 5.70 <sub>Lc 69</sub> |
| borda-bright `rgba(16,40,38,0.52)` | 3.10 <sub>Lc 50</sub> | 3.19 <sub>Lc 55</sub> | 3.28 <sub>Lc 58</sub> | 3.33 <sub>Lc 60</sub> | 3.34 <sub>Lc 61</sub> | 3.11 <sub>Lc 51</sub> |
| borda-base `rgba(16,40,38,0.20)` | 1.47 <sub>Lc 19</sub> | 1.49 <sub>Lc 21</sub> | 1.49 <sub>Lc 22</sub> | 1.50 <sub>Lc 23</sub> | 1.50 <sub>Lc 23</sub> | 1.47 <sub>Lc 20</sub> |

Texto do botão `#fffbf0` sobre acento `#7a5810`: **6.29** (Lc 85); sobre acento-bright `#6a4c0c`: **7.66**

Luminância relativa dos fundos (×100): void 76.06 · base 85.80 · surface 92.65 · elevated 98.04 · overlay 100.00 · bright 77.59

**Tipografia.** Alegreya (títulos e texto de mundo; desenhada para literatura, caligráfica, `wght 400–900`,
tem `tnum`) + Alegreya Sans (interface; pesos 100–900). Mesma superfamília, combina sem esforço.
Ambas confirmadas no Google Fonts.

**Forma.** Raios 3 / 6 / 8 / 12 px. Cabeçalhos de painel com uma "rosa dos ventos" mínima (4 pontas)
como marcador, no lugar do losango atual. Elevação por luminosidade.

**Textura.** Curvas de nível em SVG a 4% no fundo da página; grade hexagonal só no Vortable.

**Exemplos.**
- *Cartão de campanha:* capa com recorte de "folha de mapa" (canto dobrado de 8 px feito com `clip-path`),
  coordenada estilizada como meta ("D&D 5e · 5 exploradores").
- *Painel da sessão:* iniciativa como legenda de mapa (marcador colorido + nome + PV), a vez marcada com
  seta de latão e rótulo.
- *Aba da ficha:* abas como guias de pasta de mapas; atributos em grade com bordas de latão finas.

**Risco.** O azul-petróleo é bonito, mas muda a identidade e pode parecer "app de trilha/outdoor".
O verde-azulado de fundo deixa `success` e `accent-2` mais difíceis de distinguir para daltônicos.

---

## 12. Recomendação

**Recomendo a Direção A ("Noite e Ouro"), pegando duas peças da B** para as telas de leitura:
a escala editorial (corpo 18 px, `68ch`, Fraunces em `opsz` alto, capitular opcional) na Wiki, Lore,
Cenas e recaps, e o filete fino no lugar de caixas onde não precisa de caixa.

**Confiança: alta** para a decisão de evoluir em vez de trocar; **média** para os valores exatos.
Por quê:
- A identidade atual é boa e já reconhecida. Os problemas são de execução, não de direção: contraste do
  tema claro, degraus de fundo, acento do Tailwind, estados colados no acento, excesso de selo e caixa
  alta, vidro e brilho. Tudo isso se resolve nos tokens e nos componentes.
- Mantém os nomes de token e as fontes, então o risco de quebrar os ~136 CSS é o menor das três.
- Resolve os pedidos do dono (paleta própria, atmosfera, sem pílula, sem glow) sem jogar fora o trabalho.
- Valores exatos ficam em "médio" porque ainda não vi o relatório do analista nem testei a paleta nas telas
  reais (sessão, ficha, Vortable), e porque algumas telas de prévia não abriram aqui.

B é a melhor para leitura, mas é pior para a Mesa e troca a marca. C é a mais original, mas troca a marca
e cria conflito de cor com estados.

## 13. Pedidos para outros agentes

Para o **analista (2)**, para eu fechar a proposta:
1. Em quais telas `--accent-bright` é usado como **texto** (links, números, rótulos) no tema claro? Ele reprova
   em todos os fundos claros hoje.
2. Onde aparece `--text-muted` sobre `--bg-bright` (e `--success` sobre `--bg-overlay`/`--bg-bright`)?
   São os pares que reprovam no escuro.
3. Quais seções da campanha são mais usadas por mestre e por jogador? Preciso disso para a doca do celular
   e para os grupos da barra lateral (minha proposta de grupos está na seção 4).
4. Onde há cartão dentro de cartão e abas em 2 linhas (vi nas sub-abas da Sessão a 390 px).
5. O botão flutuante de menu cobre conteúdo no celular (vi sobre o botão "Abrir" na visão geral). Há outros casos?
6. As prévias `sessao.html`, `ficha-abas.html`, `ficha-viva.html` e `wiki.html` abrem em branco aqui. Se você
   conseguiu abrir, mande as capturas da sessão e da ficha.

## Resumo

Entreguei a pesquisa (seções 0–9), a medição de contraste da paleta atual (seção 10) e três direções com
paleta escura e clara, contraste calculado, fontes conferidas, forma, textura e exemplos (seção 11).
Recomendo evoluir a identidade (Direção A) com a escala editorial da B nas telas de leitura.
Em aberto: confirmar com o analista o uso real das seções, testar a paleta A nas telas reais e decidir
o destino das fontes extras carregadas no `index.html`.
