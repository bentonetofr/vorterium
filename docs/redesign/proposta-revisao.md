# Revisão da proposta — fase 2 (agente 2, analista)

Revisão de `docs/redesign/proposta.md` (versão 1, "Noite e Ouro") feita contra o código e contra o uso real.
Olhei as capturas de `pesquisa/validacao/` lado a lado com as de `antes/`, e os arquivos citados abaixo.
Legenda: **concordo** · **ajuste** (concordo com ajuste) · **discordo**.

Resumo do veredito: a direção e os tokens estão certos e a validação confirma isso na casca. Antes de o
designer começar, precisam mudar estes pontos: o limite de flutuantes (esconde ferramentas do mestre no meio da
sessão e confunde duas docas), o mapa de botões (achata controles de jogo e de dado), a regra única das abas
(ignora a parte mecânica que mora no `motion.css` e no TS), a ordem das etapas (a 2 depende da 5) e a falta da
escala de texto de 130% nas Configurações.

---

## 1. Validação dos tokens (comparando `pesquisa/validacao/` com `antes/`)

| Ponto | Veredito | Motivo |
|---|---|---|
| Casca no claro (`casca-campanhas_claro_1440`) | **concordo** | Antes, "Criar campanha" ficava em creme sobre ocre (3,2:1). Agora é dourado escuro com texto claro, legível. O título e o "MESTRE" ficaram legíveis e os cartões se destacam do fundo. |
| Casca no escuro (`casca-campanha_escuro_1440`, `casca-campanhas_escuro_390`) | **concordo** | Quase idêntica à de antes, como devia. O dourado ficou um pouco mais quente. |
| Selo "VISÍVEL" da DH (`sessao-abas_claro_1440`) | **ajuste** | **Regrediu.** Antes ele aparecia fraco; com os tokens novos virou uma pílula verde **sem texto**. A etapa 1 piora essa tela até a etapa 5. Ou o selo entra na etapa 1, ou a proposta precisa registrar que a regressão é aceita. |
| Cobertura da validação | **ajuste** | A validação só cobre 1440 px (e uma tela a 390). Faltam 820 e 844, o claro a 390, a ficha DH numa janela no claro, a Mesa e a landing. São justamente as telas que quebram. O critério de pronto da etapa 1 deve rodar `captura.cjs depois` completo, e não só a lista de 7 telas. |
| `tokens-A.css` com seletores reforçados | **ajuste** | Na injeção os tokens venceram por força de seletor. No `index.css`, `:root` e `[data-theme="light"]` têm a mesma força de hoje, e regra de feature com cor cravada continua vencendo. O resultado real pode ficar um pouco pior que o validado. É preciso conferir depois da etapa 1. |

## 2. Ordem dos painéis e o mestre no meio da sessão

**O que o mestre usa durante a sessão** (código e telas): a Sessão › Fichas (abre as fichas em janelas,
adversários, NPCs, **Pedir teste**), a Iniciativa, a Mesa (transmitir, entrar no Vortable), os Dados e o Chat.
Também usa os **Documentos** (pôr uma carta ou um livro na mesa, só para o mestre), o **Painel do mestre
Altherium** (pedir testes, Achados, Descanso do grupo, só em Altherium), a Wiki para consulta e o Bestiário.
Hoje quase tudo isso está a um clique: sub-aba ou botão flutuante.

| Ponto da proposta | Veredito | Motivo |
|---|---|---|
| Mesa: Vortable primeiro, numa barra compacta (5.3) | **ajuste** | Certo para o jogador e para o mestre que vai montar o mundo. Ajuste: **quando há transmissão ao vivo, o palco vem logo abaixo da barra, sem nada entre os dois**, porque o jogador está ali para assistir. Sem transmissão e com o Vortable bloqueado, mostrar **uma linha de estado só** em vez de dois vazios. A reordenação é só de JSX em `VortableMesa.tsx:26-40`. O `ScreenPanel` não pode desmontar ao reordenar, porque perderia a transmissão ativa: mover os irmãos e não trocar a chave. |
| Mesa: palco do jogador sem transmissão vira uma linha | **concordo** | Tira um bloco preto de 600 px que não serve para nada. |
| Mesa: `--tl-*` derivado dos globais, sai o azul e a pilha `-apple-system` | **concordo** | |
| Visão geral: painel herói com o estado da sessão | **ajuste** | A ideia está certa, porque esse é o lugar onde a pessoa decide "entro na mesa?". Mas várias peças pedem **dado que a tela não carrega hoje**: "há 40 min", "pedidos de teste pendentes", "fichas esperando", "convites pendentes", "Último episódio com resumo" e "Atividade recente". Isso é consulta nova ao banco, e as regras de ouro proíbem (rede e dados). Hoje o `CampaignOverviewPanel.tsx` já tem: membros e quantos estão online, total de episódios, a **próxima sessão**, as fichas (inclusive a minha), a iniciativa e o estado ao vivo da Mesa e da transmissão. O herói e a grade devem usar só isso. O resto fica marcado como "depois, se o dono quiser". O botão "Abrir sessão" deve reaproveitar o `SessionLiveBadge`, que já abre e fecha a sessão, em vez de ganhar lógica nova. |
| Visão geral: fim dos 3 cartões "resumo da seção" | **concordo** | |
| Membros: Jogadores → Mestre, com "Convidar" no cabeçalho | **ajuste** | Concordo. Mas a **presença (quem está online)** precisa continuar no alto, porque é o que o mestre olha na hora de abrir a sessão. Hoje ela divide o topo com o convite (`members-top-grid`). |
| Livro: um "Ampliar" só | **concordo** | Conferido no código: os dois chamam o mesmo `setExpanded(true)` (`RulebookPanel.tsx:100` e o `onExpand` do `PageReader` na linha 109). O do cabeçalho pode sair sem perder nada. |
| Wiki: filtros em `.chip`, numa linha que rola no celular | **concordo** | Ajuste pequeno: a contagem deve continuar em cada chip, como hoje. |
| Cores da Wiki em `var(--cat-*)` dentro de `--kind` | **concordo** | Conferi: o `--kind` é usado em 20 lugares (Wiki, Grafo, editor, Cenas, Genealogia e também o **Quadro**, `BoardItemView.tsx:163`). Com `var()` dentro do triplo, `rgba(var(--kind), a)` continua funcionando. A única exceção é mesmo o `fill` em `CastSection.tsx:107`. Falta na proposta o `--cat-*` do **alto contraste** (seção 6). |
| Cenas: grade `auto-fill`, `Select`, painel lateral embaixo em ≤900 px | **concordo** | |
| Sessão › Fichas do mestre: lista em linhas, menu "⋯" | **ajuste** | Concordo com a lista. Mas **"Esconder/Mostrar aos jogadores" não pode ir para dentro do "⋯"**. O mestre aciona isso no meio da cena para revelar um adversário, e hoje está a um clique. Deve ficar como botão-ícone de alternar (olho, `aria-pressed`) na linha. Duplicar e Apagar podem ir para o "⋯". |
| Barra lateral em 4 grupos recolhíveis (8) | **ajuste** | O nome "**Mesa do mestre**" (Notas, Quadro) está errado: **jogadores usam Notas e o Quadro** (o Quadro "Geral" é de todos; só o "Escudo do mestre" é do mestre, `BoardPanel.tsx:106-113`). Sugiro "Registro" (Episódios, Notas, Quadro). Os grupos devem **começar abertos** e lembrar o estado, porque o mestre consulta a Wiki no meio da sessão e um clique a mais pesa. Mudar a ordem de `CAMPAIGN_SECTIONS` também muda a ordem na busca (`searchIndex.ts`) e no "Continuar de onde parou" (`CampaignsResume.tsx`). Não quebra nada, mas é bom saber. |
| Doca dentro da campanha: Campanhas · Sessão · Ficha · Wiki · Mais | **ajuste** | "Sessão" e "Ficha" levam à **mesma rota** (a Sessão já abre na Ficha; `SessionTablePanel.tsx:58`). Ficam dois botões para quase o mesmo lugar. Sugiro **Campanhas · Sessão · Wiki · Ferramentas (☰ com selo) · Mais**: o botão das ferramentas entra na doca e para de flutuar sobre o conteúdo (seção 5). A Wiki está atrás de *feature flag*: sem ela, o item vira Episódios. Campanhas e Mais ficam sempre na mesma posição, para a mão não errar. |

## 3. Abas numa regra única em `refine.css` (4.3)

| Ponto | Veredito | Motivo |
|---|---|---|
| Pintura das abas só no `refine.css` | **ajuste** | Certo para a **pintura**. Mas há regras de aba que são **mecânicas** e moram no `motion.css`, e elas têm que ficar lá: `.campaign-tabs { position: relative }` (o destaque é absoluto, linha 193), `.campaign-tabs > .campaign-tab { position: relative; z-index: 1 }` (221), `.campaign-tabs[data-scrolls] { margin: 0 34px }` (197), `[data-dragging]` (215-217) e as transições do `.tab-indicator--ready`. A proposta diz que o `CampaignPages.css` fica "só com layout", mas não diz nada do `motion.css`. |
| `TabIndicator.tsx` lê medidas | **ajuste** | O destaque copia `offsetWidth/Height/Left/Top` da aba ativa e escreve `transform`, `width`, `height` e `opacity` **inline** (`TabIndicator.tsx:116-120`). Então o CSS **nunca** pode pôr `transform`, `width` ou `opacity` no `.tab-indicator`. Mudar padding ou altura das abas é seguro, porque o destaque acompanha via `ResizeObserver`. Funciona em linha e em grade, então tirar a grade de 2 linhas não quebra nada. |
| Setas `.tabs-more` | **ajuste** | `ARROW_SLOT = 34` no TS (`TabIndicator.tsx:19`) tem que ser igual à margem de 34 px do `motion.css:197`. Se o designer mudar o tamanho da seta ou a margem só no CSS, as setas saem do lugar. E a seta da direita fica em `offsetLeft + offsetWidth + 4` (linha 69): é ela que causa o **vazamento de 4 px a 390** (`medicao-antes.txt`, `sessao-abas` e `ficha-viva`). A correção é no CSS do pai (`overflow-x: clip`) ou nesse +4, e precisa ser feita junto. |
| `tabScroll.ts` | **concordo** | É só animação de rolagem, arrastar e inércia, e já respeita o "reduzir movimento". Não depende de estilo. Os testes (`TabIndicator.test.ts`, 4 casos; `tabScroll.test.ts`, 6) testam funções puras (`scrollHints`, `useTabDirection`, easing e inércia) e não leem CSS. |
| Aba ativa sem `TabIndicator` | **ajuste** | Só 7 telas montam o `TabIndicator`: a Sessão e 6 fichas. A regra `:has(> .tab-indicator) > .campaign-tab--active { background: transparent }` (`motion.css:222`) só vale nelas. As 30 barras que vão migrar para `.campaign-tabs` (Cenas, Configurações, DH…) **não têm** o destaque. A regra do `refine.css` precisa pintar também `.campaign-tab--active` sozinho; senão a aba ativa fica sem fundo. |
| `.tab-indicator::after` | **ajuste** | O fio dourado embaixo da aba ativa hoje é um `linear-gradient` no `motion.css:238`. Se a regra nova é "sem degradê", ele passa a ser um fio chapado, e precisa sair do `motion.css` para o `refine.css`. |
| Teste de guarda | **ajuste** | Bom. Mas ele precisa **deixar passar o `motion.css`** (regras mecânicas, ver acima). E só pode entrar **depois** que as fichas perderem as regras próprias de aba, que hoje estão na etapa 5 (seção 7). |

## 4. Botões: 96 famílias → 4 variantes (4.2)

**Ajuste.** As 4 variantes servem para os botões de **interface**. Mas a regra "família-base sem modificador →
`.btn-ghost`" achata famílias que **não são botão comum**:

| Família | Papel que se perde | O que fazer |
|---|---|---|
| `.die-btn` (`index.css`), `.quick-roll-btn`, `.dice-roll-btn` (`DiceRollerPanel.css`, `DndDiceWindow.css`) | escolher e rolar dado (rosto do dado, contagem) | categoria própria "**dado**" (ícone + número, `.num`), com o tamanho de toque garantido |
| `.dsh-rollbtn` (`DndBook.css`, `DndMotion.css`), botões de atributo e perícia das fichas | rolar pela ficha, com estados `is-crit` / `is-fail` animados | manter a classe e os estados. Só a **cor** passa a vir de `--sheet-accent` e `--roll-*`. O único degradê em botão do site (`.dsh-rollbtn.is-crit`) sai, mas o estado fica. |
| `.vt-btn` (`EngineMobile.css`), `.mode-btn` (`ModeButton.css`), `.scene-btn` (`SceneBar.css`), `.char-btn` (`CharacterStudio.css`), `.editor-bar__btn--on` | controles **por cima do mapa** do Vortable (toque, modo, cena, editor de boneco) | **fora do mapa de `.btn-ghost`**. Um botão transparente some sobre o mapa. Pedem uma variante "HUD" opaca (`--bg-overlay` + `--border-bright`) e tamanho de toque de jogo. |
| `.lb-btn`, `.lb-btn--gold` (Livro) | jogo em pixel art | **a tabela de 4.2 manda virar `.btn-primary`, e a seção 7 manda preservar o Livro.** A seção 7 vence: tirar o Livro e a Torre do mapa. |
| `.live-btn` (`SessionLiveBadge.css`) | abrir e fechar a sessão (estado) | botão de alternar (`aria-pressed`), não ghost |
| `.tda-stepper__btn`, `.td-stepper__btn`, `.tda-track__box`, `.npc-card__eye`, `.alth-badge--btn` | contador +/−, caixas de trilha, olho de visibilidade, selo clicável | `.btn-icon .btn-sm` ou "caixa de trilha" (não é botão de texto). O `touch.css` já garante 40 px; isso continua. |
| `.cfg-seg__btn` (Configurações, `role="radio"`) | segmentado | `.seg`, não `.btn` |

E ainda: "apagar do CSS da feature as declarações de pintura" é seguro para cor, borda e raio. **Não** é seguro
para `transform` e `animation`, que o `DndMotion.css`, o `TdaMotion.css` e o `AltheriumMotion.css` aplicam nessas mesmas
classes. A proposta deve dizer: o que é de movimento fica.

## 5. Piso de 12 px e a conversão dos tamanhos (2.6)

**Ajuste.** O piso está certo, mas há **duas coisas que a proposta não considera**:

1. **A escala de texto do usuário vai até 130%.** Em Configurações, `TEXT_SCALES = [90, 100, 115, 130]`
   (`settingsStore.ts:20`) muda o `font-size` do `<html>`. Hoje os 1.133 tamanhos em **px** ignoram essa escolha.
   Convertidos para tokens em **rem**, eles passam a crescer. Isso é bom para a acessibilidade, mas o piso de 12 px
   vira **15,6 px** a 130%. Todo critério de pronto das fichas precisa de uma captura com a escala em 130%.
2. **Onde estoura** (piores arquivos em px < 12: `DaggerheartSheet.css` 49, `DndSheet.css` 45,
   `AltheriumSheet.css` 27, `OwnerToolsFab.css` 17, `AltheriumPlay.css` 16, `Scenes.css` 16, `DndRolls.css` 12):
   - atributos da DH (a proposta já trata);
   - **a faixa de 7 números da ficha D&D** a 844 px deitado: são 7 colunas de ~100 px, e "PERCEPÇÃO PASSIVA" a 12 px quebra em 3 linhas (`ficha-viva_escuro_844`). Precisa de rótulo curto ("Perc. passiva" com `title`) ou de 4 + 3 colunas;
   - escudos de Evasão/Armadura e a grade de 3×4 de espaços de armadura da DH;
   - a doca do celular (5 rótulos a 12 px cabem a 390; a 130% não cabem: o rótulo some e o ícone fica, com `aria-label`);
   - os cartões de rolagem dos outros (`DhWatch`, `DndRolls`), que são pequenos de propósito para não cobrir a ficha;
   - a barra do controle ao vivo do Vortable, que **já vaza** a 820 e 844 (`.live-tool`, `medicao-antes.txt`).
3. **Precisam ficar fora da regra**, como já ficaram o mapa do Vortable e os dados 3D: rótulos que acompanham o zoom
   na **Genealogia, no Cronos, no Grafo e no Quadro** (são desenho em tela que escala); o **conteúdo** que o usuário
   formata (tamanhos do Caderno em `NoteFormatBar.tsx`, papéis dos Documentos em `paperStyles.ts`, notas do Quadro);
   e o Livro e a Torre (pixel art).

## 6. Botões flutuantes: no máximo 3 no computador, 1 no celular (8)

**Discordo da regra como está escrita.** O que existe de fato:

| Flutuante | Quem vê | Onde | Pode ir para um menu? |
|---|---|---|---|
| `DiceFab` | todos | site e Vortable | **não**: é o uso principal |
| `ChatFab` (com selo) | todos | site e Vortable | **não** |
| `NotificationBell` | todos | site e Vortable | no computador, ir para a barra lateral é ok. **No Vortable não há barra lateral** (`VortableTools.tsx:84`): lá ele continua flutuante. |
| `VortableFab` | mestre sempre; jogador quando o Vortable está liberado; modo "sair" dentro do Vortable | site e Vortable | pode sumir na aba Mesa, como a proposta diz. **O modo `leave` dentro do Vortable não pode sumir.** |
| `SheetFab` | quem tem ficha, **dentro do Vortable** | Vortable | **não**: é a ficha durante o jogo. A proposta não cita o `VortableTools`. |
| `DocumentsFab` | **só o mestre** | site e Vortable | **não** no meio da sessão: é com ele que o mestre põe uma carta na mesa |
| `AltheriumMasterFab` | só o mestre de Altherium | site | **não**: pedir teste e Descanso do grupo no meio da sessão |
| `NotebookFab` | só quem tem caderno (hoje 1 pessoa) | site e Vortable | pode ir para o menu |
| `GameDockSlot` | quem tem joguinho liberado (Livro/Torre) | site | pode ir para o menu |
| `ControlFab`, `OwnerToolsFab` | só o dono do site | site | menu do dono |

- A regra boa é **por papel**. Jogador: até 3 (Dados, Chat, Vortable quando liberado). Mestre: Dados, Chat e
  **Mesa do mestre** (Documentos + o painel do sistema, Altherium hoje), que fica de fora do menu "⋯". O dono, as
  ferramentas dele e o Caderno podem ir para o "⋯".
- **Erro na proposta:** "a doca de janelas (`GameDockSlot`) fica embaixo, ao centro". O `GameDockSlot` são os
  **ícones dos joguinhos** (`features/livro/GameDock.tsx`). A doca de janelas é o `.fwdock` do `FloatingProvider.tsx:88`
  ("Cascata / Lado a lado / Fechar todas"). São coisas diferentes.
- O selo de não lido (chat privado, documento novo) tem que subir para o botão do menu quando o item estiver dentro dele.
- **Celular:** o `--fab-clearance` como `padding-bottom` só resolve **o fim da página**. O botão é fixo e cobre o
  conteúdo **no meio da rolagem** também (`casca-campanhas_escuro_390`, sobre o cartão). A solução que não cobre nunca
  é pôr o ☰ **dentro da doca**, como 4º item (seção 2). Fora da área logada, onde não há doca, manter o `--fab-clearance`.

## 7. Telas e componentes que a proposta deixa de fora

- **Configurações e acessibilidade** (`SettingsPanel.tsx`, `Settings.css`, `a11y.css`): o modo **alto contraste**
  redefine `--text-*`, `--border-*`, `--accent` e `--accent-bright` nos dois temas (`a11y.css:22-40`). Os tokens novos
  (`--accent-2/3`, `--info`, `--cat-*`, `--accent-hover`) precisam de valor ali também, ou o alto contraste fica pela
  metade. Faltam também a escala de texto (seção 5), o "foco forte" e o "texto espaçado".
- **Fichas que não estão na lista da seção 7:** a **ficha Genérica** (`SheetPanel.css`, com **13 `!important`**, o
  maior número do site) e o **Vampiro** (`VampiroSheet.css`, 367 linhas, 28 hex).
- **Vortable fora da galeria:** `VortableTools` (a coluna de flutuantes lá dentro), `SheetFab`, `VortablePip`,
  `CharacterStudio`, `WorldsPanel` (Mundos), `DoorPrompt`, `EngineMobile`/`TouchControls`.
- **Janelas flutuantes** (`shared/components/floating`, `Floating.css` com 37 hex) e a doca `.fwdock`.
- **Quadro** (`Board.css`, 637 linhas; `BoardPanel.tsx`, 1.995): barra, menus de contexto e cores de nota
  (`boardService.ts`/`boardGeometry.ts` com hex da paleta Tailwind; a cor da nota é escolha do usuário, então é preciso decidir se a paleta muda).
- **Páginas fora da campanha:** Minhas fichas, Perfil (`AvatarCropEditor` com `--ace-*`), Atividade global,
  Biblioteca (`LibraryPage.css`, 22 degradês), Galeria, Meu bestiário, Novidades, Ajuda, Feedback, Mais, **Nova
  campanha** (`NewCampaign.css`), Convite, Sobre, Termos e Privacidade.
- **Chat** (`CampaignChatPanel.css`), `NotificationPopup`, `ChatMessagePopup` e a busca Ctrl K (`Search.css`).
- **Momentos especiais** (decidir se preserva): Patch/BetaGift, coleção e skins (`UnlockCard`, `LockedSkins`),
  `CritWolf`, QTE, conquista, `SessionEndPrompt`, `SessionOpenNotice`/`MesaLiveNotice`.
- **Modo observador / dono fantasma** (`ObserverGuard`) e o painel `/dev` (pode ficar de fora, mas a proposta deve dizer isso).
- Prévias: `testes/daggerheart.tsx` está quebrada (falta o `AuthProvider`). Sem ela, a ficha DH só se vê por `dh-ficha-janela_*`.

## 8. Plano de 7 etapas

| Ponto | Veredito | Motivo |
|---|---|---|
| Etapa 1 (tokens) primeiro | **concordo** | É o maior ganho com o menor risco. Incluir o bloco de alto contraste (seção 7) e o selo "VISÍVEL" (seção 1). |
| Etapa 2 com "abas + teste de guarda" | **ajuste** | **Depende da 5.** As regras de aba das fichas (`AltheriumSheet.css:555/1673`, `DndSheet.css:1301`, `TerraDevastadaSheet.css:238/593`, `TerraDevastadaAdaptadaSheet.css:304/787`) estão nos arquivos da etapa 5, e o teste de guarda falharia. Resolver: a etapa 2 tira **só essas linhas de aba** desses arquivos (é pouco e localizado), e o teste entra no fim da etapa 2. |
| Etapa 2 sem menu nem botão de alternar | **ajuste** | A etapa 3 (menu "⋯" dos flutuantes) e a 4 ("⋯" nas listas, olho de visibilidade) usam o **Menu** e o `aria-pressed` de 4.4. Eles entram na etapa 2, junto com os outros componentes globais. |
| "Sub-abas em uma linha no celular" nas etapas 2 e 3 | **ajuste** | Está duplicado. Deixar só na 2, junto com a correção do vazamento do `.tabs-more` (seção 3). |
| Etapa 5 (fichas, risco alto) antes da 6 (cores cravadas, risco baixo) | **discordo** | Inverter: a 6 é rápida, de baixo risco e muito visível (Wiki no claro, verdes "ATIVA/PRONTA", azul da escolha de sistema). Sugiro **1 → 2 → 3 → 4 → 6 → 5 → 7**. |
| Etapa 5: ordem DH → rolagem → Altherium → TD/TDA → D&D | **ajuste** | Acrescentar a Genérica (`SheetPanel.css`, os 13 `!important`) e o Vampiro. Critério de pronto de cada ficha: claro e escuro a 390, 844 e 1440, **e com a escala de texto em 130%**. |
| `--motion-*` mais curtos (2.7) | **ajuste** | É seguro encurtar, mas é preciso conferir os `exitMs` em JSX (ex.: `Presence exitMs={180}` no `PrivateLayout.tsx:294`): com animação mais curta que o `exitMs`, sobra um instante parado. Não pode ficar **mais longo** que o `exitMs`, senão a saída é cortada. |
| Movimento reduzido com fade de 120 ms | **ajuste** | O site tem dois "reduzir": o do sistema e a opção própria `data-reduce-motion` (`a11y.css:7-16`, zera tudo com `!important`). A proposta deve dizer qual muda. E os dados continuam aparecendo com o reduzir ligado (decisão do patch 2.46). |

---

## O que precisa mudar na proposta antes de o designer começar

1. **Flutuantes por papel** (seção 6 desta revisão). Documentos e o painel do mestre Altherium ficam a um clique.
   O `SheetFab`, o sino e o "sair" continuam dentro do Vortable. No celular, o ☰ vai para dentro da doca.
   Corrigir a confusão entre `GameDockSlot` (joguinhos) e `.fwdock` (doca de janelas).
2. **Mapa de botões** com 3 categorias a mais: dado/rolagem (com os estados crítico/falha), HUD do Vortable e
   contador/trilha/alternar. Tirar o Livro e a Torre do mapa. Deixar claro que `transform` e `animation` das features ficam.
3. **Abas:** separar a pintura (no `refine.css`) da mecânica (no `motion.css`, mais o `ARROW_SLOT` do TS). Pintar o
   `.campaign-tab--active` sem indicador. Nunca pôr `transform`, `width` ou `opacity` no `.tab-indicator`. Corrigir o
   vazamento do `.tabs-more`. O teste de guarda precisa deixar passar o `motion.css`.
4. **Visão geral:** o herói e a grade usam só os dados que o painel já carrega. O resto fica marcado como "depois".
   O "Abrir sessão" reaproveita o `SessionLiveBadge`.
5. **Piso de 12 px:** incluir a escala de texto de 130% nos critérios de pronto; listar as exceções de desenho com
   zoom (Genealogia, Cronos, Grafo, Quadro) e de conteúdo do usuário (Caderno, Documentos, notas do Quadro); prever os
   rótulos curtos na faixa de números da D&D.
6. **Alto contraste e Configurações:** dar valores dos tokens novos no `a11y.css` (os dois temas) e dizer qual
   "reduzir movimento" muda.
7. **Plano:** a etapa 2 tira as regras de aba das fichas e leva junto o teste de guarda, o Menu e o alternar.
   Inverter as etapas 5 e 6. Tirar a duplicação das sub-abas da etapa 3. Pôr a Genérica e o Vampiro na etapa 5.
   O critério da etapa 1 vira `captura.cjs depois` completo.
8. **Nomes e detalhes:** o grupo "Mesa do mestre" vira "Registro" (Notas e Quadro são de todos); os grupos da
   barra lateral começam abertos; a doca da campanha fica sem Sessão e Ficha duplicadas; "Esconder/Mostrar"
   fica fora do "⋯"; a presença continua no alto de Membros; o palco vem logo abaixo do Vortable quando há transmissão.
9. **Escopo:** dizer o que acontece com as telas da seção 7 que não estão na proposta (páginas de ferramentas,
   Quadro, Chat, Nova campanha, momentos especiais, observador). Basta "segue os tokens e componentes, sem mudar a
   estrutura" ou "fora desta rodada".

## Aprovo sem ressalva
A direção A; os valores de cor dos dois temas e os pares obrigatórios (acento como texto, texto sobre acento);
o fim do vidro via `--glass-*`; os raios em 5 valores; a regra "botão nunca passa de 6 px"; as cores novas da Wiki
e o jeito de aplicá-las; os tokens locais por feature com no máximo um bloco de claro; a correção do cabeçalho de
Campanhas em ≤900 px; a Cena aberta com o painel lateral embaixo; o "Ampliar" único no Livro; o fim do "Sair" no topo do celular.

## Resumo do que entreguei
Revisei a proposta inteira contra o código (`TabIndicator.tsx`, `tabScroll.ts` e os testes deles, `VortableMesa.tsx`,
`RulebookPanel.tsx`, `CampaignOverviewPanel.tsx`, `PrivateLayout.tsx`, `VortableTools.tsx`, `a11y.css`,
`settingsStore.ts`, `BoardPanel.tsx`) e contra as capturas de validação. Ficaram 9 mudanças obrigatórias. A maior é
a dos flutuantes do mestre. Em aberto, com o dono: a paleta das notas do Quadro e os momentos especiais (patch,
coleção, lobo do crítico).
