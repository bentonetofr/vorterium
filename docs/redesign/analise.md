# Análise do site — fase 1 (agente 2, analista)

Data: 12/12/2026. Base: código em `src/` (commit 8f274f62) e 254 capturas reais das prévias `testes/*.html`,
da landing, `/login` e `/cadastro`, nos temas escuro e claro e nos quatro tamanhos do README.
Nada em `src/`, `index.html`, `public/` ou `testes/` foi alterado.

Resumo em uma linha: a identidade (azul-noite + um dourado, Fraunces + Figtree, cavaleiro, losango e fio
dourado) funciona e deve ficar; o problema é que **só a casca obedece aos tokens**. As features (fichas,
Mesa, Wiki, Cenas, DH) têm paletas, fontes, raios e tamanhos próprios, o tema claro quebra onde há cor
cravada, e há três camadas de CSS brigando pela mesma peça (CSS da tela → `index.css` → `refine.css`).
Dá para repaginar a casca e uns 60% das telas por tokens; o resto exige varrer arquivo por arquivo
(seção 4.6).

---

## 0. Como ver e refazer as capturas

- Script: `/tmp/claude-0/s/397039100202/scratchpad/redesign/captura.cjs` (comentado no topo).
- Rodar **de dentro de `/home/user/vorterium`** (para achar o Playwright do projeto), com o Vite em `:5173`:
  ```bash
  cd /home/user/vorterium
  node /tmp/claude-0/s/397039100202/scratchpad/redesign/captura.cjs antes     # linha de base (já feita)
  node /tmp/claude-0/s/397039100202/scratchpad/redesign/captura.cjs depois    # designer
  node /tmp/claude-0/s/397039100202/scratchpad/redesign/captura.cjs qa        # QA
  node .../captura.cjs depois casca-campanhas,login,sessao-sub               # só algumas
  CONC=2 ESPERA=4000 BASE=http://127.0.0.1:5174 node .../captura.cjs depois  # ajustes
  ```
- Saída: `/tmp/claude-0/s/397039100202/scratchpad/redesign/<pasta>/<pagina>_<tema>_<largura>.png` e
  `<pasta>/console.json` (erros e avisos de console por captura, sem o ruído do websocket falso e dos avisos
  do React Router). Leva uns 5 min com 4 em paralelo.
- O que cobre (254 PNGs na `antes/`):
  - **24 páginas × 2 temas × 4 tamanhos** (1440×900, 820×1180, 390×844, 844×390): `landing`, `login`,
    `cadastro`, `casca-campanhas|campanha|ferramenta|novidades|primeiros`, `sessao`, `sessao-abas`, `painel`,
    `wiki`, `lore`, `cenas`, `ficha-viva`, `ficha-abas`, `daggerheart`, `dh-mestre`, `dados`, `patch`,
    `sistemas`, `conversa`, `mundos`, `vortable-interface`.
  - **10 variações** (1440 escuro/claro + 390 escuro): `wiki-grafo`, `wiki-cronos`, `wiki-calendario`,
    `wiki-genealogia`, `lore-mestre`, `cenas-aberta`, `ficha-abas-combate`, `ficha-abas-magias`, `colecao`,
    `janela-dados`.
  - **Sub-abas da Sessão** (`sessao-sub-<aba>_<tema>_<1440|390>`): mesa, fichas, atividade, iniciativa, livro
    (a campanha de teste é DaggerHeart: Bestiário e Lores não aparecem, como no site).
  - **Ficha DaggerHeart numa janela** (`dh-ficha-janela_*`, clica num jogador em `dh-mestre.html`).
  - **Páginas inteiras** (`*_escuro_1440_inteira.png`, até 5000 px, rolando antes para disparar as entradas
    animadas): landing, casca-campanhas, casca-campanha, ficha-viva, wiki, cenas, dh-mestre, vortable-interface.
- Como o script garante repetição: contexto novo por captura (localStorage limpo), tema travado
  (`localStorage['campaign-lab-theme']` + `data-theme` no `<html>` vigiado por MutationObserver, conferido
  antes da foto), espera fixa de 2,5 s, `animations: 'disabled'` na foto, `deviceScaleFactor: 1`.
- Supabase: o script reescreve, **só na resposta servida ao navegador**, `import.meta.env.VITE_SUPABASE_*`
  em `src/shared/lib/supabase.ts`, `testes/lore.tsx` e `testes/mundos.tsx` (URL falsa `127.0.0.1:9`, bloqueada).
  Funciona com ou sem o `.env.local` que o agente principal criou. Sem isso, landing/login/cadastro davam
  tela em branco com `[Vorterium] Variáveis de ambiente do Supabase não encontradas`.
- Medição extra (vazamento horizontal e alvos de toque): `/tmp/claude-0/s/397039100202/scratchpad/redesign/medir.cjs`,
  resultado em `.../redesign/medicao-antes.txt`.

### Erros de console encontrados (de `antes/console.json`)
| Página | Erro | Leitura |
|---|---|---|
| `daggerheart.html` | `useAuth deve ser usado dentro de um <AuthProvider>` (em `DhSheetMain`) | **Prévia quebrada** (falta o provider na `testes/daggerheart.tsx`); captura sai em branco nos 8 casos. Use `dh-ficha-janela_*` para ver a ficha DH. |
| `janela-dados.html` | `Cannot read properties of undefined (reading 'filter')` + `ERR_FAILED` | Prévia parcialmente quebrada; o cartão de dados aparece mesmo assim. |
| `vortable-interface.html` | `AudioContext was not allowed to start` | Esperado sem gesto do usuário. |
| `dados.html`, `colecao.html` | avisos do THREE (PCFSoftShadowMap removido, GPU stall) | Sem impacto visual; WebGL em software no ambiente. |
| `lore.html`, `mundos.html` | `Failed to construct 'URL'` (sem env) | Resolvido pelo script (as prévias montam a chave da sessão a partir da URL do Supabase). |

---

## 1. Proposta e público

- **O que é:** gestão de campanha de RPG + mesa de jogo. Duas metades bem diferentes:
  1. **Preparar** (computador, muito texto, sessões longas de escrita): Wiki, Lore, Cenas, Cronos, Calendário,
     Genealogia, Quadro, Episódios, Notas, Bestiário, criação de ficha.
  2. **Jogar** (noite de sessão, muitas vezes celular deitado ou tela compartilhada, tema escuro por horas):
     Sessão (Ficha/Mesa/Iniciativa/Atividade/Livro), dados 3D, chat, Vortable em tela cheia.
- **Mestre:** cria campanha, convida, prepara mundo, roda a sessão (Fichas de todos, adversários/NPCs, pedir
  teste, iniciativa, transmitir tela, Vortable). É quem mais usa telas densas.
- **Jogador:** entra pelo convite, monta a ficha, rola dados, chat, acompanha a Mesa. Usa basicamente
  **Campanhas → Sessão → Ficha** e os botões flutuantes (dados, chat).
- **Evidência no código de qual é o "lugar de jogo":** a Sessão abre por padrão na sub-aba **Ficha** (ou na
  **Mesa** se estiver ao vivo) — `SessionTablePanel.tsx:58`; os Primeiros passos e a landing dizem "Abra a
  Sessão: Fichas, Mesa, iniciativa e bestiário ficam ali; dados e chat nos botões do canto"; a página Campanhas
  lembra a última seção ("Continuar de onde parou", `rememberCampaign`).

---

## 2. Mapa de telas

### 2.1 Rotas (`src/app/router/index.tsx`)
| Rota | Layout | Objetivo | Primeira coisa que a pessoa faz |
|---|---|---|---|
| `/` | Público | Apresentar e mandar para Entrar/Criar conta | Entrar |
| `/login`, `/cadastro`, `/auth/callback` | Público | Autenticar | Preencher e-mail/senha ou Google |
| `/sobre`, `/termos`, `/privacidade` | Público | Texto institucional | Ler |
| `/convite/:token` | Público | Aceitar convite | Entrar na campanha |
| `/campanhas` | Privado | Escolher campanha | Clicar "Entrar" numa campanha |
| `/campanhas/nova` | Privado | Criar campanha (escolher sistema) | Nome + sistema |
| `/campanhas/:id/*` | Privado | Área da campanha (13 seções) | Ir para Sessão |
| `/campanhas/:id/vortable` | **Sem layout**, tela cheia | Mapa 2D ao vivo | Jogar |
| `/minhas-fichas`, `/atividade`, `/perfil` | Privado | Fichas de todas as campanhas, feed, conta | — |
| `/biblioteca`, `/meu-bestiario`, `/galeria` | Privado (ferramentas) | Livros, criaturas, imagens | — (uso ocasional) |
| `/novidades`, `/ajuda`, `/feedback`, `/mais` | Privado | Changelog, ajuda, feedback; "Mais" só no celular | — |
| `/dev/*` | Próprio | Painel do desenvolvedor | fora do escopo |

**Casca privada** (`PrivateLayout.tsx`): barra lateral (marca, cartão da conta, busca Ctrl K, Campanhas com
submenu da campanha aberta, Minhas fichas, Atividade, Perfil, grupo Ferramentas, grupo Vorterium, rodapé com
Configurações + Sair + links legais). Abaixo de 900 px: barra de topo de vidro (logo, busca, configurações,
**Sair**), seletor da campanha atual, doca flutuante embaixo (Campanhas, Fichas, Atividade, Perfil, Mais).
**Até 10 botões flutuantes** no canto inferior direito (`GameDockSlot`, `ControlFab`, `OwnerToolsFab`,
`NotificationBell`, `VortableFab`, `DiceFab`, `ChatFab`, `NotebookFab`, `DocumentsFab`, `AltheriumMasterFab`),
mais toasts (`FabToasts`). Em ≤900 px ou toque viram um botão só (☰ com selo).

### 2.2 As 13 seções da campanha (`campaignSections.ts`, ordem do submenu)
Cabeçalho comum (`CampaignAreaLayout.tsx`): capa, "← Campanhas", nome, etiquetas (sistema, status do sistema,
papel — com **estilo inline** —, status da campanha, selo de sessão ao vivo, contador de Medo DH).

| # | Seção | Quem | Momento | Painéis, na ordem em que aparecem | Uso |
|---|---|---|---|---|---|
| 1 | Visão geral | todos | entrada | Resumo + descrição → cartões de resumo (Membros, Episódios/próxima sessão…) → notas | sempre (rota padrão) |
| 2 | **Sessão** | todos | jogo | sub-abas (2.3) | **o mais usado na noite de jogo** |
| 3 | Membros | todos/mestre | preparo | **Convite por link** + Presença (topo) → **Adicionar jogador** → Mestre → Jogadores | raro depois do início; o convite (raro) fica no topo |
| 4 | Episódios | todos | preparo/registro | Intro + "Nova sessão" → filtros (Planejada/Concluída/Cancelada) → lista | médio |
| 5 | Notas | todos | preparo | Intro → lista de notas | médio |
| 6 | Quadro | todos | preparo/jogo | quadro infinito (largura total), barra de ferramentas, zoom | médio (mestre) |
| 7 | Wiki | todos (filtrado p/ jogador) | preparo | Título + Publicar todas + Nova entrada → busca/Tags/Ordem/Grade-Lista → **11 filtros de categoria** → grade de cartões | alto no preparo |
| 8 | Grafo | todos | consulta | grafo das conexões | ocasional |
| 9 | Calendário | todos | preparo | Montar calendário + Novo evento → mês → "Hoje no mundo" → eventos do dia | ocasional |
| 10 | Cronos | todos | preparo | linha do tempo com zoom | ocasional |
| 11 | Genealogia | todos | consulta | seletor de família + busca → árvore → legenda lateral | ocasional |
| 12 | Cenas | **só mestre** | preparo + jogo | Lista/Mapa + Nova cena → cartões; cena aberta: avisos → abas Palco/Elenco/Em jogo/Segredos/Caminhos/Consequências/Anotações/Tela livre | alto para o mestre |
| — | Anotações dos jogadores | só mestre, se houver | consulta | cadernos | raro |
| 13 | Configurações | mestre | raro | sempre por último | raro |

Seções 7–12 dependem de *feature flags* (`useFeature`); Grafo/Genealogia/Cenas só com a Wiki ligada.

### 2.3 Sub-abas da Sessão (`SessionTablePanel.tsx`)
Ordem fixa: **Mesa · Ficha(s) · Atividade · Iniciativa · Bestiário · Lores · Livro** (Bestiário/Lores/Livro
conforme o sistema). Abre em **Ficha** (Mesa se ao vivo). Cada aba guarda a rolagem.

| Sub-aba | Painéis na ordem (captura) | Observação de uso |
|---|---|---|
| Mesa (`sessao-sub-mesa_*`) | 1) palco de **Transmissão de tela** (bloco preto ~600 px) → 2) botão azul "Transmitir tela" + texto de ajuda → 3) **Artes recentes** → 4) **por último**, o bloco "Vortable" com **Entrar no Vortable** (`VortableMesa.tsx:27-40`) | A ação principal do jogador (entrar no Vortable) fica embaixo de tudo; no 1440 nem aparece na primeira tela. |
| Ficha(s) — mestre DH (`sessao-sub-fichas_*`, `dh-mestre_*`) | Cartão "Ficha DaggerHeart" contendo: Pedir teste → fichas dos jogadores → dica em CAIXA ALTA → Adversários e ambientes (segmentado + Novo + cartões) → NPCs (+ Nova ficha de NPC) → cartões de NPC | Painel dentro de painel; três amarelos diferentes de botão. |
| Ficha — jogador D&D (`ficha-viva_*`) | cabeçalho da ficha (retrato, nome, descansos, Automatizar, Exportar) → 7 números (CA, Iniciativa…) → Pontos de vida → abas (Personagem, Atributos, Combate, Magias, Companheiros, Inventário, Características, H…) → painéis | Visual de "livro" com Cinzel/EB Garamond e vermelho próprio. |
| Atividade (`sessao-sub-atividade_*`) | título inline + Atualizar → filtros em pílula (Tudo/Fichas/Dados/Triunfos/Campanha) → lista; lateral Membros | |
| Iniciativa (`sessao-sub-iniciativa_*`) | vazio: "Nenhum combate ativo" + Iniciar combate | |
| Livro (`sessao-sub-livro_*`) | Título + **Ampliar** + Baixar PDF → barra (Sumário, páginas, zoom, **Ampliar** de novo) → página | "Ampliar" duplicado. |

### 2.4 Painéis e janelas principais (fora das seções)
Janelas flutuantes (`shared/components/floating`, ficha em janela com doca "Cascata / Lado a lado / Fechar
todas"), cartão de dados (`janela-dados_*`), aviso de patch (`patch_*`, 11 passos), escolha de sistema
(`sistemas_*`), busca (Ctrl K), chat, caderno, documentos, livro/jogos (Livro, Torre), QTE, Vortable
(barra do editor, controle ao vivo, avisos de rede `VT-NET-*`, pedido de porta, câmera de conversa).

---

## 3. Inventário de componentes visuais

Números de `grep` em `src/**/*.css` e `*.tsx` (136 arquivos CSS, 33.726 linhas).

| Componente | O que existe de fato | Duplicações |
|---|---|---|
| **Botão** | Sistema global `.btn` + `.btn-primary/.btn-ghost/.btn-danger/.btn-sm` (`index.css`), com aliases `.primary-button/.secondary-button/.danger-button`. Usado ~578 vezes em JSX. Mas **1.684 `<button>`**, dos quais **614 têm classe que não é `.btn`**. **96 famílias de botão próprias** (`.ace-btn`, `.lore-btn`, `.dip-btn`, `.lb-btn`, `.vt-btn`, `.scene-btn`, `.mesa-btn`, `.td-btn`, `.tda-btn`, `.dsp-btn`, `.dhq-btn`, `.editor-bar__btn`…), **22 modificadores de "primário"** e **48 de "perigo"** com nomes diferentes. Em JSX aparecem `btn--primary` (38), `btn--gold` (12), `btn--sm`, `btn--big`, `btn--danger` — nenhuma dessas existe como regra global, cada uma é de uma família local. | Primário em pelo menos 4 cores vistas: `--accent-bright` (#ffc174), `--accent` (#f59e0b, segmentado DH), `--warning` amarelado ("Pedir teste"), azul `#0a66f0` ("Transmitir tela"), vermelho D&D ("Automatizar"). Pílulas em botão: DH (Duplicar/Esconder/Apagar), Notebook, Documents, Genealogia. |
| **Campo** | `.input`, `.form-field input/textarea/select` (global). | Fichas têm campos próprios (D&D com rótulo em versalete dentro da caixa; DH com caixas escuras cravadas). |
| **Select** | `shared/components/Select` (31 usos) **e** `<select>` nativo (47) — nativos aparecem crus em Cenas (status do cartão), Genealogia, Calendário. | |
| **Abas** | 38 `role="tablist"` com **30 classes diferentes**. Base `.campaign-tabs/.campaign-tab` reaproveitada por 6 fichas + Sessão; o resto é próprio (`scene-tabs`, `dh-seg`, `alth-segmented`, `live__segmented`, `wiki-seg`, `cfg__tabs`, `ddw__tabs`, `dhd__tabs`, `notebook-panel__tabs`…). | A mesma aba tem 3 camadas brigando (4.4). |
| **Cartão/painel** | `.card/.section-card/.campaign-card` (global) + **384 classes-base com "card"** em 57 arquivos. `refine.css` lista 32 delas para ganhar brilho e sombra; as outras ficam como estão. | Cartão dentro de cartão em toda tela densa (5.4). |
| **Modal/diálogo** | `ModalOverlay` (50 usos) + `shared/components/dialogs` (38 usos de confirmação) — bom. Mas **98 `role="dialog"` em 87 arquivos** e **8 overlays próprios** (`.board-overlay`, `.cmdk-overlay`, `.doc-overlay`, `.lb-overlay`, `.qte-overlay`, `.scene-overlay`…). Ainda há 6 `confirm()/alert()` nativos. | |
| **Toast/aviso** | `FabToasts` + 67 classes de aviso/popup em 24 arquivos (`MesaLiveNotice`, `SessionOpenNotice`, `NotificationPopup`, `QteNotice`, `PatchNotice`, `BetaGift`, `DoorPrompt`, `StageNotice`, `VtErrorPopups`…). | Cada um com moldura própria. |
| **Badge/chip/pílula** | `.badge` global (raio 6px) + **218 classes-base** de badge/chip/pill/tag em 77 arquivos; **94 `border-radius: 999px`**. | Etiqueta de papel na campanha usa `style={{...}}` inline. |
| **Avatar** | `AvatarImage` (5 usos) + 15 classes de avatar; inicial em quadrado dourado (fichas DH/NPC), círculo (sidebar). | |
| **Vazio** | 106 classes `*empty*` em 51 arquivos (`.tool-page__empty`, `.page__empty`, `.gact-empty`…). | Moldura tracejada na casca, texto solto na Iniciativa/Atividade. |
| **Carregando** | `Loader` (cavaleiro correndo, 64 usos) + `.spinner` (31 arquivos). | |
| **Erro** | 63 classes de erro em 43 arquivos; `page__feedback--error` no layout. | |
| **Menus** | 33 classes em 13 arquivos (submenu da campanha, menu do topo, menus do Quadro, `world__menu`). | |
| **Tabelas/listas** | perícias D&D (lista em duas colunas), membros, episódios, histórico de dados — todas próprias. | |
| **Flutuantes** | até 10 FABs redondos 56 px + doca de janelas + PiP do Vortable. | |

---

## 4. Arquitetura do CSS

### 4.1 Tokens (`src/index.css`)
Bons e completos para a casca: 6 fundos (`--bg-void` → `--bg-bright`), 3 bordas, 4 textos, acento
(`--accent`, `--accent-bright`, `--accent-dim`, `--gilded*`), status, 4 fontes (`--font-display` Fraunces,
`--font-body/label/mono` Figtree — sim, `--font-mono` é Figtree), escala de texto `xs…5xl`, espaços
`1…16`, raios `sm(2)/md(8)/lg(12)/xl(16)`, 4 sombras. `refine.css` acrescenta `--surface-sheen`,
`--shadow-card/float`, `--hairline-gold`, `--glass-*`, `--tint-active/hover`; `motion.css` acrescenta
`--ease-*` e `--motion-*`. Faltam tokens de: **cor de texto sobre acento por tema bem calibrada**, z-index,
tamanho de alvo, cores semânticas de categoria (Wiki), cores de sistema (D&D vermelho, DH, Altherium).

Uso dos tokens (top): `--space-3` 1.033×, `--space-2` 943×, `--text-muted` 763×, `--accent-bright` 592×,
`--text-xs` 560×. Total de `var(--…)`: 15.618.

### 4.2 Valores cravados (grep, `src/**/*.css`)
| Medida | Cravado | Por token | Observação |
|---|---|---|---|
| Cor hex | **1.395** ocorrências fora do `index.css`; **603 hex distintos** | — | |
| `rgb/rgba/hsl` literais | **1.526** fora do `index.css`; **720 valores distintos** | — | 347 são `rgba(0,0,0,…)` (sombra); 144 repetem o dourado `rgba(255,193,116,…)`/`rgba(212,175,55,…)` em vez de `--accent-glow`/`--gilded` |
| `font-size` | **1.133** literais, **93 tamanhos distintos** | 1.434 | **409 declarações abaixo de 12 px** (168× 10px, 172× 11px, 38× 9px, 2× 8px) em **62 arquivos** |
| `border-radius` | **918** literais, **62 valores distintos** | 613 | 195× `50%`, 120× 8px, 118× 6px, **94× 999px** (pílula), 57× 10px… |
| `padding/margin/gap` com px | **1.867** linhas | 2.318 com `--space` | |
| `box-shadow` | **605** sem token | 67 com `--shadow-*` | |
| `font-family` fora de `--font-*` | 175 | — | fichas D&D (`--dsb-title` Cinzel, `--dsb-text` EB Garamond), TDA (`Reenie Beanie`), Livro (`Pixelify Sans`), notificação TDA (`Barlow Condensed`), **Transmissão (`-apple-system…Roboto`)** |
| Gradientes | 261 em 65 arquivos | — | 1 em botão (`.dsh-rollbtn.is-crit`) |
| `backdrop-filter` | 69 | — | vidro na sidebar, topo, doca, modais |
| `!important` | **64** | — | SheetPanel 13, motion 10, a11y 10, Scenes 4 |
| `z-index` literal | 177, **54 valores**, até `2147483647` | — | |
| `text-transform: uppercase` | **378** | — | 327 `letter-spacing ≥ 0.08em` |
| `transition: all` | 51 | — | |
| Custom properties locais | **555** definidas fora de `index/refine` | — | mini-sistemas: `--dsb-*`/`--dsh-*` (D&D), `--tda-*`, `--tl-*` (Transmissão, com azul `#0a66f0`), `--ace-*`, `--lb-*`, `--n-*` |
| TSX | 273 `style={{…}}`; hex em TS: 1.384 (quase tudo arte de dados/jogos, legítimo) | — | **cores de categoria da Wiki em `wikiPure.ts` = paleta Tailwind 400** (blue/purple/red/green/orange/pink/teal/slate/lime) |

**Piores arquivos** (linhas | hex | rgba | font-size literal | raio literal | px em espaçamento | `!important`):

| Arquivo | linhas | hex | rgba | fs | raio | px | !imp |
|---|---|---|---|---|---|---|---|
| `features/sheets/daggerheart/components/DaggerheartSheet.css` | 1.038 | 141 | 67 | **207** | 113 | **303** | 1 |
| `features/sheets/dnd/components/DndSheet.css` | 1.346 | 49 | **96** | 94 | 48 | 87 | 0 |
| `features/sheets/dnd/components/DndBook.css` | 299 | 86 | 28 | 9 | 17 | 14 | 0 (e 50 regras de tema claro) |
| `features/sheets/altherium/components/AltheriumSheet.css` | **2.614** | 44 | 61 | 38 | 18 | 61 | 2 |
| `features/sheets/terraDevastadaAdaptada/…/TerraDevastadaAdaptadaSheet.css` | 1.283 | 43 | 23 | 13 | 18 | 19 | 0 |
| `features/livro/Livro.css` | 333 | 42 | 13 | 34 | 1 | 53 | 1 |
| `features/sheets/dnd/rolls/DndRolls.css` | 245 | 36 | 61 | 22 | 14 | 24 | 0 |
| `features/mesa/screen/Transmissao.css` | 335 | 28 | 46 | 2 | 17 | 27 | 0 |
| `features/mesa/components/MesaPanel.css` | 574 | 23 | 46 | 10 | 15 | 14 | 1 |
| `features/library/pages/LibraryPage.css` | 682 | 19 | 59 | 20 | 13 | 15 | 0 |
| `features/scenes/components/Scenes.css` | 231 | 15 | 11 | 38 | 33 | 61 | 4 |
| `features/owner/OwnerToolsFab.css` | 139 | 34 | 11 | 25 | 16 | 27 | 2 |

Por área: **fichas = 32 arquivos, 12.252 linhas (36% de todo o CSS)**; Vortable 20 arquivos/2.389; campanhas
2.032; Mesa 1.904; shared 1.738; casca (app) 844.

### 4.3 Ordem e camadas
`src/styles.ts`: CSS de cada tela primeiro, depois `index.css → motion.css → refine.css → touch.css`.
Quando a força do seletor empata, o global ganha; quando a tela usa dois seletores, a tela ganha.
Resultado: o acabamento só "pega" onde o seletor da tela é simples.

### 4.4 Exemplo de três camadas brigando — as abas
- `CampaignPages.css:443` define `.campaign-tab` em CAIXA ALTA, `letter-spacing: .08em`, 12 px.
- `refine.css:277` desfaz: caixa normal, `letter-spacing: 0`, 13 px.
- `SessionTablePanel.css:19` (`.session-table__subtabs.campaign-tabs .campaign-tab`, dois seletores) volta
  `letter-spacing: .1em` e 14 px; abaixo de 640 px põe **10 px**.
- Fichas TD/TDA/Altherium/D&D têm mais 4 variações por cima.
Por isso as sub-abas da Sessão aparecem espaçadas (`casca-campanha_escuro_1440`) e as da ficha D&D em
versalete (`ficha-viva_escuro_1440`), apesar do comentário do `refine.css` dizer "nomes em caixa normal".

### 4.5 Tema claro
Feito só por troca de variáveis em `[data-theme="light"]` (`index.css` + 10 regras no `refine.css`) e
**121 regras específicas em apenas 20 dos 136 arquivos** (50 delas no `DndBook.css`, 24 no `AuthPages.css`).
Todo o resto confia nos tokens — e quebra onde há cor cravada:
- **Ficha DH** fica escura inteira no claro, com o nome do personagem e "FEITICEIRO" **invisíveis** (texto
  escuro do tema sobre fundo escuro cravado) — `dh-ficha-janela_claro_1440.png`.
- Botões dos adversários DH ficam **pílulas azul-marinho** sobre pergaminho; selo "VISÍVEL" some —
  `dh-mestre_claro_1440.png`.
- Verde de status "ATIVA"/"Ao vivo" (cravado, claro) quase ilegível no pergaminho — `casca-campanhas_claro_820.png`,
  `landing_claro_390.png`.
- Contraste dos tokens no claro (calculado): `--accent-bright #b07a00` sobre `--bg-base` **3,22:1** e sobre
  `--bg-surface` **2,99:1** (reprova texto normal); botão primário (texto `#f5eed8` sobre `#b07a00`) **3,22:1**;
  `--text-muted #8a7050` sobre base **4,01**, surface **3,73**, overlay **3,08**. No escuro os tokens passam
  (muted/overlay 4,61; accent-bright/base 11,6; primário 10,8).

### 4.6 Conclusão: tokens ou arquivo por arquivo?
**Os dois, em camadas, e é preciso dizer onde cada um vale.**
- **Dá por tokens** (mudar `index.css`/`refine.css` e pouco mais): casca (sidebar, topo, doca, cabeçalhos,
  `.btn`, `.input`, `.card`, `.badge`, abas base), Campanhas, Visão geral, Membros, Episódios, Notas,
  Ferramentas, Novidades, Ajuda, Perfil, login/cadastro/landing, Wiki (exceto cores de categoria), Lore,
  Mundos, Calendário/Cronos/Genealogia (maior parte). Esses arquivos usam `var(--…)` na maioria.
- **Precisa varrer arquivo por arquivo:** as quatro fichas (D&D, DH, Altherium, TD/TDA — 36% do CSS, com
  paleta e fontes próprias), Transmissão da Mesa (`--tl-*` estilo Apple), Livro/Torre (pixel art, deixar),
  Scenes, OwnerToolsFab, Floating, DndRolls/DhWatch/DhCheck (cartões de rolagem), cores da Wiki em
  `wikiPure.ts` (TS), e os 94 raios de pílula.
- **Precisa limpar a cascata antes de qualquer token novo valer:** as abas (4.4), `SheetPanel.css` (13
  `!important`), e tudo que redefine `.campaign-tab`/`.btn` com dois seletores.
- Sugestão prática para o designer: (1) mudar tokens e ver as capturas "depois"; (2) criar um token de
  "texto sobre acento" e "acento como texto" por tema e trocar os 399 `color: var(--accent-bright)` onde
  for texto pequeno; (3) varrer as fichas uma de cada vez, começando pela DH (pior número e pior tema claro).

---

## 5. Diagnóstico visual (com captura)

Todas as capturas em `/tmp/claude-0/s/397039100202/scratchpad/redesign/antes/`.

### 5.1 Casca
- **Topo da lista de campanhas quebra entre 601 e 900 px** (tablet e celular deitado): título "Olá, Fulano de
  Tal" espremido numa coluna de ~100 px, "Arquivadas" cortado na borda; a página vaza para o lado
  (scrollWidth 919 em 820, 943 em 844). Causa: `refine.css` (≤900) põe `.campaigns-header-actions` com
  `width:100%` e `nowrap`, mas `CampaignPages.css` só empilha `.page__header` em ≤600.
  `casca-campanhas_escuro_844.png`, `casca-campanhas_claro_820.png`.
- Celular deitado: a doca vira barra com rótulos em CAIXA ALTA e um traço dourado solto em cima do ícone ativo
  — estilo diferente do celular em pé. `casca-campanhas_escuro_844.png`.
- "Sair" ocupa o melhor lugar do topo no celular (ação rara em destaque). `casca-primeiros_escuro_390.png`.
- O botão flutuante ☰ cobre conteúdo: texto dos Primeiros passos (`casca-primeiros_escuro_390`), cartão
  "teste" (`casca-campanhas_escuro_390`), botão "Abrir" da Visão geral (`casca-campanha_claro_390`).
- Botão de arquivar a campanha (ícone "✉") fica fora do cartão, solto à direita, e parece "mensagem".
  `casca-campanhas_escuro_1440.png`.
- Títulos de página sem padrão: Campanhas/Novidades/Ferramentas em dourado 30–36 px; Wiki/Genealogia/Calendário
  em branco 32 px; Cenas/Mundos em dourado ~20 px; Sessão sem título. Compare `wiki_escuro_1440`,
  `cenas_escuro_1440`, `mundos_escuro_1440`, `casca-novidades_claro_1440`.

### 5.2 Sessão
- **Mesa:** "Entrar no Vortable" é o último bloco, abaixo de um palco preto de ~600 px da transmissão e das
  Artes recentes. O botão "Transmitir tela" é **azul `#0a66f0`**, a fonte é a do sistema (`-apple-system…`),
  o palco é `#0b0b0c` — mini design system à parte (`Transmissao.css`). `sessao-sub-mesa_escuro_1440.png`.
- **Fichas (mestre DH):** painel "Ficha DaggerHeart" com cartões dentro, dica de uso em CAIXA ALTA espaçada,
  três amarelos de botão diferentes (Pedir teste, segmentado Adversários, Nova ficha de NPC), botões em pílula.
  `sessao-abas_escuro_1440.png`, `dh-mestre_claro_1440.png`.
- **Sub-abas no celular:** 10 px de letra; com 6+ abas viram **duas linhas de 4** (`casca-campanha_escuro_390`);
  vazam 4 px pelo `.tabs-more` em `sessao-abas` e `ficha-viva` a 390.
- **Livro:** "Ampliar" duas vezes (botão primário no cabeçalho e outro na barra). `sessao-sub-livro_escuro_1440.png`.
- **Atividade/Iniciativa:** título encolhido em linha com subtítulo de 11 px; vazio sem orientação.
  `sessao-sub-atividade_claro_1440.png`, `sessao-sub-iniciativa_escuro_390.png`.

### 5.3 Fichas
- **DH:** texto de 8–9 px nos cartões de atributo ("Correr · Saltar · Manobrar"), "CONHECIMENTO" cortado,
  4 níveis de caixa (janela > painel > cartão > célula), tema claro quebrado (4.5).
  `dh-ficha-janela_escuro_1440.png`, `dh-ficha-janela_escuro_390.png`, `dh-ficha-janela_claro_1440.png`.
- **D&D:** identidade de livro própria (Cinzel em versalete + EB Garamond, vermelho como acento, molduras
  duplas creme). Rótulos em versalete de ~9 px ("ANTECEDENTE", "VISÃO NO ESCURO"). Barra de abas rola
  com "H…" cortado. `ficha-viva_escuro_1440.png`, `ficha-abas_escuro_1440.png`, `ficha-viva_claro_390.png`.
- O tema claro da D&D funciona (é a ficha com 50 regras de claro).

### 5.4 Cartão dentro de cartão (pedido 4 da pesquisa)
Visão geral (cartão "Descrição" + cartões de resumo, cada um com rodapé-botão de largura total);
Ficha DaggerHeart do mestre (painel > cartões de jogador/adversário/NPC > rodapé com pílula);
janela da ficha DH (janela > painel "Dano e saúde" > blocos > caixas); ficha D&D ("Identidade" > caixas de
select > selo CON; "Classes e níveis" > cartão da classe > caixa de nível e select); Cenas aberta (painel Palco
> cartão do local); Lore (painel > editor escuro; painel Arquivos > zona tracejada > itens); Calendário
("Hoje no mundo" > botões de dia); Vortable controle ao vivo (barra > painel > lista > linha).

### 5.5 Preparação (Wiki, Cenas, Cronos…)
- **Wiki:** 11 filtros de categoria com bolinhas na **paleta Tailwind 400** (`wikiPure.ts`); no celular
  os filtros ocupam a primeira tela inteira e os cartões começam abaixo da dobra. `wiki_escuro_1440.png`,
  `wiki_claro_390.png`.
- **Cenas aberta no celular: vaza 424 px para a direita** (scrollWidth 814 em 390 — `.scene-editor__side`);
  banner de avisos, campos e abas cortados. `cenas-aberta_escuro_390.png`.
- Cenas (lista): grade com vão enorme entre colunas, cartões estreitos, `<select>` nativo, "Renomear/Apagar"
  como texto cinza de 11 px. `cenas_escuro_1440.png`.
- Calendário no celular: o ano "1042" fica sob a seta. `wiki-calendario_escuro_390.png`.
- Cronos: rótulos em pílulas, bem resolvido; Genealogia boa, mas linha tracejada roxa (`#c084fc`-like) fora
  da paleta. `wiki-cronos_escuro_1440.png`, `wiki-genealogia_claro_1440.png`.

### 5.6 Público
- Landing: no celular deitado nenhum botão de entrada aparece na primeira tela. `landing_escuro_844.png`.
- No claro, "Entrar" (creme sobre ocre) com 3,2:1. `landing_claro_390.png`.
- Texto da landing desatualizado: "Fichas completas de Altherium e Terra Devastada… ou ficha simples no
  Genérico" — não cita D&D nem DaggerHeart. `landing_escuro_1440_inteira.png`.
- Login: mistura de caixa alta ("CRIAR CONTA", rodapé "SOBRE TERMOS…") com caixa normal; links legais
  duplicados (dentro do cartão e no rodapé). `login_escuro_1440.png`.

### 5.7 Outros
- Escolha de sistema: marca de seleção azul (fora da paleta); título "D&D" quase invisível sobre a arte.
  `sistemas_claro_1440.png`.
- Vortable: a barra do controle ao vivo vaza em 820/844 (`.live-tool`); aviso de erro em código
  `VT-NET-002` com etiqueta mono amarela — coerente entre si, mas outro estilo. `vortable-interface_escuro_1440.png`.
- Cartão de dados: rótulos em versalete serifado (EB Garamond), botões 1d2…1d100 com fonte serifada,
  exemplos em amarelo 11 px. `janela-dados_escuro_1440.png`.

### 5.8 Medição (`medicao-antes.txt`)
| Tela @ 390×844 | vaza? | alvos < 24 px | alvos < 44 px de altura |
|---|---|---|---|
| cenas-aberta | **sim, 814 px** | 6 | 20/20 |
| sessao-abas / ficha-viva | 4 px (`.tabs-more`) | 2 / 5 | 19/26, 36/42 |
| cenas (lista) | não | **10** | 17/23 |
| login | não | **8** | 9/13 |
| vortable-interface | não | 1 | 66/74 |
| casca-campanhas @ 820 e 844 | **sim, 919 / 943** | 0 | 1/15 |

---

## 6. Problemas por gravidade

### Alta
1. **Tema claro quebrado nas fichas e painéis com cor cravada** (DH inteira escura, nome invisível; botões
   azul-marinho; selo some). `DaggerheartSheet.css`, `DhDiceCard.css`, `DhWatch.css`; `dh-ficha-janela_claro_1440`,
   `dh-mestre_claro_1440`.
2. **Contraste do acento no tema claro reprova AA** (texto dourado 2,99–3,22:1; botão primário 3,22:1; muted
   3,08–4,01). Afeta os 399 usos de `color: var(--accent-bright)` e todo `.btn-primary`. `index.css:505-540`;
   `landing_claro_390`, `casca-campanhas_claro_820`.
3. **Cabeçalho de Campanhas quebrado entre 601–900 px** (tablet e celular deitado, a página vaza).
   `refine.css` (≤900) × `CampaignPages.css:537` (≤600); `casca-campanhas_escuro_844`, `casca-campanhas_claro_820`.
4. **Cena aberta vaza 424 px no celular.** `Scenes.css` (`.scene-editor__side`); `cenas-aberta_escuro_390`.
5. **Texto pequeno demais em todo lado:** 409 declarações < 12 px em 62 arquivos (DH 8–9 px nos atributos,
   sub-abas 10 px no celular, doca 10,5 px). `DaggerheartSheet.css` (207 tamanhos cravados),
   `SessionTablePanel.css:39`, `refine.css` (doca); `dh-ficha-janela_escuro_390`, `casca-campanha_escuro_390`.
6. **Mesa com a ordem invertida:** Entrar no Vortable por último, abaixo da transmissão e das artes.
   `VortableMesa.tsx:27-40`; `sessao-sub-mesa_escuro_1440`.
7. **Botões sem sistema:** 96 famílias, 22 "primários", 48 "perigos", 4+ cores de primário, pílulas em botão
   (contra a regra do dono). `index.css` × features; `sessao-abas_escuro_1440`, `dh-mestre_claro_1440`.

### Média
8. Três camadas de CSS nas abas (4.4) — aba não obedece ao acabamento. `CampaignPages.css`, `refine.css`,
   `SessionTablePanel.css`.
9. Transmissão com mini sistema à parte (azul `#0a66f0`, fonte do sistema/Roboto). `Transmissao.css`.
10. Cores da Wiki na paleta Tailwind 400 (contra a direção do dono). `wikiPure.ts:31-40`; `wiki_escuro_1440`.
11. Botão flutuante cobre conteúdo no celular e há até 10 FABs no computador. `PrivateLayout.tsx:356-393`;
    `casca-primeiros_escuro_390`.
12. Títulos de página com 3 padrões (cor e tamanho). `wiki_escuro_1440` × `cenas_escuro_1440` × `casca-novidades_claro_1440`.
13. Cartão dentro de cartão nas telas densas (5.4).
14. 378 `uppercase` + espaçamento largo em rótulos, dicas e botões (leitura cansativa em sessão longa).
    `sessao-abas_escuro_1440` (dica), `ficha-viva_escuro_1440`.
15. Wiki no celular: filtros ocupam a primeira tela. `wiki_claro_390`.
16. Membros: Convite e Adicionar jogador (raros depois do início) no topo, lista de pessoas embaixo.
    `CampaignMembersPanel.tsx:583-640`.
17. Doca do celular deitado com outro estilo (caixa alta, traço solto). `casca-campanhas_escuro_844`.
18. Vidro/blur em sidebar, topo, doca e modais (69 `backdrop-filter`) — conflita com "sem glassmorphism".
    `refine.css`.
19. Landing deitada sem CTA na primeira tela; texto desatualizado sobre sistemas. `landing_escuro_844`.

### Baixa
20. "Sair" em destaque no topo do celular. `casca-primeiros_escuro_390`.
21. "Ampliar" duplicado no Livro. `sessao-sub-livro_escuro_1440`.
22. Selects nativos crus em Cenas/Genealogia/Calendário. `cenas_escuro_1440`.
23. Calendário: ano sob a seta no celular. `wiki-calendario_escuro_390`.
24. Seleção azul na escolha de sistema; título D&D ilegível na arte. `sistemas_claro_1440`.
25. Login: caixa alta misturada, links legais duplicados. `login_escuro_1440`.
26. 54 valores de z-index (até 2147483647), 51 `transition: all`, 76 `outline: none/0` (conferir foco).
27. Prévias quebradas: `testes/daggerheart.tsx` sem AuthProvider; `janela-dados` com erro de `filter`.

---

## 7. O que preservar

- **Identidade:** azul-noite + um dourado; Fraunces nos títulos e Figtree no texto; o cavaleiro (logo e
  loader correndo — `.loader`, `/cavaleiro-loading.png`); o losango + fio dourado sob o título
  (`--hairline-gold`, `.page__header::before/::after`); grão leve no fundo.
- **Convenções do dono já fixadas no código:** botões retos e chapados, sem degradê (`refine.css`, cabeçalho
  do `index.css`); **emojis monocromáticos** via `@font-face 'Vt Emoji Mono'` + `font-variant-emoji: text` (não
  tirar o `'Vt Emoji Mono'` da frente das pilhas de fonte); Altherium usa as fontes do site (`--font-rune`,
  `--font-quill`); cursor próprio (`--cursor-arrow`, `--cursor-hand`, `html.cursor-pressed`); sem setinhas em
  campo numérico; campo ≥16 px no iPhone; alvos maiores só com `pointer: coarse` (`touch.css`).
- **Decidir com o dono antes de mexer:** a ficha D&D com Cinzel/EB Garamond e vermelho (parece intencional,
  commit 0994c3b3 fala em "fonte da ficha"); Livro/Torre em pixel art (`Pixelify Sans`); caligrafia da TDA.
- **Classes que JS usa** (não renomear): `.modal-overlay` (7 `querySelector`), `.doc-reader`, `.wiki-mention`,
  `.mesa-stage`, `.mesa`, `.tabs-more`, `.graph-node`, `.doc-paper`, `.world__menu-wrap`, `.board-*`
  (toolbar, zoombar, context, help, fonts, menu, toast, wiki__head), `live__view--drop`, `is-drag`,
  `is-ready`, `cursor-pressed`; atributos `[data-pill]`, `[data-fab-panel]`, `[data-board-id]`,
  `[data-dragging]`, `data-state="closing"` (saída de `<Presence>/<Collapse>`), `data-theme`.
- **JS que lê CSS:** `TabIndicator.tsx`, `TabVisible.tsx`, `useSwipe.ts`, `AvatarCropEditor.tsx`,
  `SheetFab.tsx`, `NotebookFab.tsx`, `pageFlow.ts`/`PageEditor.tsx`/`DocToolbar.tsx` (documentos),
  `sheets/dnd/components/motion.ts`, `DiceShowcase.ts` — mexer em medidas/variáveis dessas peças com cuidado.
- **Testes:** `src/styles.test.ts` confere a ordem do CSS (arquivo novo entra antes dos globais; exceções em
  `LAZY_CSS`). Nenhum teste consulta classe por `querySelector`.
- **Comportamentos que dependem de CSS:** animações de dados (`DndMotion.css`, `TdaMotion.css`,
  `AltheriumMotion.css`, `CritWolf.css`), `motion.css` (65 blocos de `prefers-reduced-motion` no site),
  Vortable (`features/vortable/**`, `src/vendor/` não se toca), loader do cavaleiro (`offset-path`).

---

## 8. Restrições técnicas para o designer

- **Só tokens resolvem:** cores/raios/sombras/tipografia da casca, `.btn/.input/.card/.badge`, cabeçalhos,
  fundo, doca e barra lateral, abas base (se a cascata for limpa), telas de ferramentas.
- **Exige CSS por arquivo:** fichas (12 mil linhas), Transmissão, Scenes, OwnerToolsFab, Floating, cartões de
  rolagem (DndRolls, DhWatch, DhCheck, DhDiceCard), SystemPickerModal, LibraryPage.
- **Exige JSX/TS (apresentação):** ordem dos blocos da Mesa (`VortableMesa.tsx`), ordem de Membros
  (`CampaignMembersPanel.tsx`), cores de categoria (`wikiPure.ts`), etiqueta de papel com `style` inline
  (`CampaignAreaLayout.tsx`), agrupar os FABs (`PrivateLayout.tsx`), trocar `<select>` nativo por `Select`.
- **Arquivos de risco:** `AltheriumSheet.css` (2.614 linhas), `DndSheet.css`, `TerraDevastadaAdaptadaSheet.css`,
  `DaggerheartSheet.css`, `features/vortable/**`, `features/dice/**` e `features/dice3d/**` (cores em TS
  são das texturas dos dados — não mexer), `motion.css`, `SheetPanel.css` (13 `!important`).
- Toda folha nova entra em `src/styles.ts` antes do bloco dos globais.

---

## 9. Respostas às perguntas da pesquisa (seção 13 de `pesquisa.md`)

1. **Onde `--accent-bright` é texto:** 399 declarações `color: var(--accent-bright)`. Mais concentradas em
   Altherium (`AltheriumSheet.css` 53, `AltheriumPlay.css` 34, `AltheriumDiceCard.css` 9,
   `AltheriumCompanion.css` 7), `PublicPages.css` 16 (landing), `CampaignPages.css` 15 (títulos de página,
   nome da campanha, papel "MESTRE"), `Lore.css` 13, `Scenes.css` 12, `Board.css` 12, `Qte.css` 11,
   `Wiki.css` 10, `TerraDevastadaAdaptadaSheet.css` 10, `Notebook.css` 10, `MesaPanel.css` 10,
   `BestiaryPanel.css` 10, `Documents.css` 9, `LiveControl.css` 8, `AuthPages.css` 8, `Chronicle.css` 7. Na casca:
   título de página, item ativo da sidebar/doca, link "CRIAR CONTA", foco. Visível no claro em
   `casca-campanha_claro_1440` (título e "MESTRE"), `landing_claro_390`, `wiki_claro_390`. Mais 40 usos de
   `--accent-dim` como texto.
2. **`--text-muted` sobre `--bg-bright`/`--bg-overlay`:** `--bg-bright` é fundo em 26 declarações (Genealogia,
   Graph, Wiki, Settings, Chronicle — chips, botões de zoom, cartões de nó). Na mesma regra, muted sobre overlay
   em 5 lugares: `.invite-status-badge--inactive`, `.member-card__you`, `.member-sheet-badge--none`
   (`CampaignMembersPanel.css`), `.dice-fab:disabled` (`DiceFab.css`), `.mesa-doc__tag--hidden`
   (`Documents.css`). Casos herdados (filho muted dentro de pai bright) não aparecem no grep; em captura o
   mais visível é a legenda dos nós da Genealogia. `--success` como texto: só 8 declarações; o verde "ATIVA"/
   "Ao vivo" da casca é cravado e é ele que falha no claro.
3. **Seções mais usadas** (não há telemetria no repositório; inferido do código e da ajuda): **Sessão** é o
   centro da noite de jogo para os dois papéis, e dentro dela **Ficha** (abre por padrão) e **Mesa** (quando ao
   vivo); depois Visão geral (rota de entrada). Mestre no preparo: **Wiki, Cenas, Episódios, Notas, Quadro**;
   depois Calendário/Cronos/Genealogia/Grafo (consulta). Jogador: Sessão › Ficha quase sempre; Wiki para
   consultar; Episódios e Notas às vezes. Raras: Membros (depois do convite), Configurações, Anotações dos
   jogadores. Fora da campanha: Campanhas (sempre), Minhas fichas, Atividade; Biblioteca/Bestiário/Galeria/
   Novidades/Ajuda/Feedback são ocasionais (já estão em "Mais" no celular). Para a doca: Campanhas + Sessão
   (atalho da campanha atual) + Ficha valem mais que Perfil.
4. **Cartão dentro de cartão:** lista na 5.4. **Abas em 2 linhas:** sub-abas da Sessão com 6+ abas a ≤640 px
   (`SessionTablePanel.css:47`, `casca-campanha_escuro_390`); abas das fichas Altherium/D&D no celular
   (grade de `span 2/3`, `AltheriumSheet.css:1673`, `DndSheet.css:1301`); filtros da Wiki (11 chips em 6 linhas,
   `wiki_claro_390`).
5. **Botão flutuante cobrindo conteúdo:** além do "Abrir" da Visão geral, cobre o texto dos Primeiros passos
   (`casca-primeiros_escuro_390`) e o cartão da campanha na lista (`casca-campanhas_escuro_390`). As outras
   prévias não montam a casca, então não dá para medir lá; pelo código o mesmo botão fica sobre qualquer tela
   da área logada (ele encolhe ao rolar para baixo, `site-tools--tucked`).
6. **Prévias em branco:** aqui abriram (o script injeta valores falsos do Supabase; e agora existe
   `.env.local`). Capturas da Sessão: `sessao-abas_*`, `sessao-sub-*_{escuro,claro}_{1440,390}`, `sessao_*`
   (selo de sessão). Ficha: `ficha-viva_*`, `ficha-abas_*`, `ficha-abas-combate_*`, `ficha-abas-magias_*`,
   `dh-ficha-janela_*`. Wiki: `wiki_*`, `wiki-*`. A única em branco é `daggerheart_*` (prévia sem AuthProvider).

---

## Pedidos para outros agentes

- **Pesquisa (1):** a proposta precisa trazer (a) acento-como-texto e texto-sobre-acento por tema com
  contraste ≥4,5; (b) regra de tamanho mínimo de letra (sugiro 12 px para rótulo, 14 px para texto de ficha)
  já que 409 declarações estão abaixo de 12; (c) decisão sobre vidro/blur, uppercase em rótulo e a identidade
  própria das fichas (D&D, DH, TDA); (d) cores semânticas de categoria da Wiki fora do Tailwind.
- **Designer (3):** rode `captura.cjs depois` e compare nome a nome com `antes/`. Comece pelos itens 1–4 da
  seção 6. Não renomeie as classes da seção 7.
- **QA (4):** a `antes/console.json` é a base de erros; `medir.cjs` refaz vazamento e alvos de toque.
- **Agente principal:** `testes/daggerheart.tsx` precisa de `<AuthProvider>` para a prévia voltar a abrir.

## O que ficou de fora
- Telas atrás do login sem prévia: Perfil, Minhas fichas, Atividade global, Biblioteca real, Episódios,
  Notas, Membros, Quadro, Configurações, Nova campanha, Vortable em tela cheia — analisadas só pelo código.
- Altherium, TD/TDA e Vampiro não foram capturados (há prévias `altherium-viva.html`, `quadro-altherium.html`,
  mas fora da lista pedida); os números deles estão em 4.2.
- Foco por teclado e leitor de tela não foram testados nas capturas (só contados `focus-visible`/`outline`).
- Não rodei `tsc`/`vitest`/`build`: esta fase não alterou código do site.
