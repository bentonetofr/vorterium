# Implementação da repaginação — registro do designer (agente 3)

Segue `docs/redesign/proposta.md` (versão final). Ordem combinada: 1 → 2 → 3 → 4 (este bloco) e depois 6 → 5 → 7.
Capturas em `/tmp/claude-0/s/397039100202/scratchpad/redesign/depois/` (comparar com `antes/`).

**Onde parei:** ver a última etapa marcada como "fechada" abaixo. Etapa em andamento fica marcada "em andamento".

Decisões do dono ainda em aberto, preservadas como estão: ficha D&D (Cinzel + vermelho), caligrafia da TDA,
paleta das notas do Quadro, dados novos na Visão geral (nada que peça consulta nova).

---

## Etapa 1 — Tokens (fechada em 16/12)

### O que mudou

| Arquivo | Mudança | Por quê |
|---|---|---|
| `src/index.css` `:root` | cores da 2.1 (fundos, bordas, textos, acento); novos `--accent-hover`, `--accent-2` (verdete), `--accent-3` (lacre), `--info`; `--cat-*` (10 triplos da 2.5); `--text-ui` (13 px); raios 3/6/10/14 + `--radius-round`; `--hit-min`/`--hit-touch`; `--z-sticky…--z-toast`; `--fab-clearance`; `--transition-base` 220 → 200 ms | proposta 2.1, 2.5, 2.6, 2.7, 4.1 |
| `src/index.css` | `--shadow-glow` vira `0 0 0 transparent` (e não `none`) | aparece em listas (`var(--shadow-lg), var(--shadow-glow)` em Settings e Qte); `none` invalidaria a declaração inteira |
| `src/index.css` `[data-theme="light"]` | cores da 2.2 + `--cat-*` do claro | proposta 2.2 e 2.5 |
| `src/index.css` | classe nova `.num` (`tabular-nums`); `.glass-panel` sólido (sem uso no TSX); brilho dourado de `.gilded-glow:hover` e `.campaign-card:hover` removido | 2.6; "sem vidro, sem brilho" |
| `src/shared/theme/refine.css` | `--shadow-card`/`--shadow-float` dos dois temas (2.3); `--glass-bg: var(--bg-surface)` e `--glass-blur: none` (os nomes ficam; todas as barras de vidro viram sólidas); `--tint-*` novos; `::selection` por token; clarão do fundo recalibrado ao dourado novo | 2.3 |
| `src/shared/theme/refine.css` (bloco ≤ 600 px) | **texto sobre capa (princípio 8):** o cabeçalho da campanha no celular virou grade de 3 linhas; a capa ocupa as linhas 1–2 e o nome é a linha 2, numa faixa de véu `rgba(7,12,24,.72)` com letra `#f3eee2`, nos dois temas. A capa cresce com o nome (nome de 2 linhas não sai da faixa). "← Campanhas" sobre a capa sem `backdrop-filter`. | 2.4 mostrou o nome em dourado escuro sobre a foto, ilegível no claro. Ficou no `refine.css` e não no `CampaignPages.css` porque todas as regras do cabeçalho do celular já moram ali (carrega depois e venceria) |
| `src/shared/theme/motion.css` | `--motion-fast/base/slow` 160/280/440 → 120/200/320; token `--tabs-arrow-slot: 34px` usado na margem de `[data-scrolls]` | 2.7 e 4.3 (a amarra com o TS e o teste entram na etapa 2). Nenhuma animação de saída (`[data-state="closing"]`) usa os tokens; as saídas cravadas (180/200/220/240 ms) já cabem nos `exitMs` |
| `src/shared/theme/motion.css` (fim) | `prefers-reduced-motion` do sistema: continua zerando tudo, mas as entradas/saídas (`.anim-pop/drop/collapse/page/tab-panel`, modal) viram fade linear de 120 ms, sem deslocamento nem escala. Só vale com `data-reduce-motion` desligado (seletor `:root:not([data-reduce-motion="on"])`), então a opção das Configurações continua zerando tudo | 2.7 |
| `src/features/settings/a11y.css` | alto contraste: valores da 2.8 para `--accent`, `--accent-hover`, `--accent-2`, `--accent-3`, status, `--info` e `--cat-*`, nos dois temas | 2.8 |
| `DaggerheartSheet.css` (só `.dh-gm__badge`) | selo "visível": `--success` sobre `color-mix(--success 16%)`, `--text-xs`, raio `sm`, caixa normal | regressão achada na validação (pílula verde sem texto no claro) |

Fontes: **nenhuma mudança** em `index.html` nem nos `testes/*.html`. A proposta mantém Fraunces + Figtree; as fontes
extras (EB Garamond, Cinzel, Almendra, Caveat) dependem da decisão do dono sobre a ficha D&D (10.2).

### Verificado

- `contraste.js A`: 0 ✗. `hc.js`: 0 ✗. Conferi por script que os valores do `index.css` (`:root` e claro) são
  idênticos aos de `pesquisa/paletas.js` (A); os que o script não casou pelo nome (accent, inverse, verdete,
  lacre, status) conferidos à mão.
- `casca-campanha_claro_390` e `_escuro_390`: nome da campanha legível sobre a capa (creme sobre véu escuro).

- 16/12 (segundo designer): `captura.cjs depois` **completo, 254 capturas** com o estado da etapa 1 (log em
  `scratchpad/redesign/captura-depois-e1.log`). Console: nenhum erro novo em relação a `antes/` (só os avisos de WebGL
  "GPU stall" de `dados_escuro_*`, que mudam de endereço a cada execução). Comparei lado a lado (`redesign/lado.py`)
  `sessao-abas_claro_1440`, `dh-mestre_claro_1440`, `casca-campanha_claro_390`, `casca-campanhas_claro_390`,
  `wiki_claro_1440` e `landing_claro_1440`: nenhuma pior; selo "visível" legível (verde sobre verde claro, caixa normal);
  nome da campanha creme sobre o véu da capa; primário do claro em dourado escuro com creme.
- `contraste.js A`: 0 ✗. `hc.js`: 0 abaixo de 7. **Critério de pronto da etapa 1: passou.**

---

## Variante C, "Cartógrafo" (seção 13.1) — fechada em 16/12

### O que mudou

| Arquivo | Mudança | Por quê |
|---|---|---|
| `src/shared/theme/cartografo.css` **(novo)** | tokens da Direção C (pesquisa.md 11) em `:root[data-palette="cartografo"]` (escuro) e `…[data-theme="light"]` (claro): fundos, bordas, textos, latão (`--accent*`), `--accent-2` brasa, `--accent-3` tinta violeta (marca do mestre; a pesquisa não dava um terceiro acento), status, fontes Alegreya/Alegreya Sans, raios lg 8 / xl 12, acabamento (`--surface-sheen: none`, sombras, tintas). Curvas de nível em SVG no `body` (fixo, 5,5% no escuro e 6% no claro) e luz de latão/petróleo no `.private-layout::before`. Marcador do cabeçalho vira rosa dos ventos de 4 pontas (no lugar do losango). Capas de campanha com o canto de cima dobrado (`clip-path`, "folha de mapa") | 13.1 |
| idem, alto contraste | dois blocos `(0,4,0)`: no escuro troca `--text-muted`, `--accent`, `--accent-2`, `--accent-3`, `--danger` (os valores da A ficavam entre 6,5 e 6,99 nos fundos petróleo); no claro só `--accent-2`/`--accent-3` | 2.8 por cima da C, meta 7:1 |
| `src/styles.ts` | `cartografo.css` entra logo antes do `a11y.css` (o alto contraste vence por ordem nos empates) e antes dos globais (vence `index.css`/`refine.css` por força de seletor) | ordem de CSS e `styles.test.ts` |
| `src/shared/theme/ThemeProvider.tsx` | tipo `Palette = 'noite' \| 'cartografo'`, `palette`/`setPalette` no contexto, `PALETTE_STORAGE_KEY = 'vorterium:palette'`, leitura e gravação com try/catch (sem armazenamento: vale até recarregar), `data-palette` no `<html>` (ausente = Noite e Ouro), troca com a mesma animação de círculo do tema (`applyAnimated`). **Nada no banco**: `profiles.theme_preference` continua só `dark`/`light`; a variante **não** entrou no `settingsStore` de propósito, porque ele sobe para `profiles.site_settings` | 13.1 ("sem mudança no banco") |
| `index.html` | script anti-flash lê `vorterium:palette` (try/catch) e põe `data-palette="cartografo"`; `<link>` do Google Fonts ganha `Alegreya` (400–800 + itálico) e `Alegreya Sans` (400/500/700/800 + itálico 400). Fonte só baixa quando usada | 13.1 |
| `testes/*.html` (37 arquivos) | o mesmo acréscimo no `<link>` de todas as prévias que carregam Figtree/Fraunces. Ficaram sem: `altherium-mockup`, `altherium-proposta`, `colecao`, `vitrine` (não carregam as fontes do site) | manter os dois sincronizados |
| `testes/*.tsx` sem `styles.ts` (24 arquivos) | `import '../src/shared/theme/cartografo.css'` logo depois do `index.css` | essas prévias montam o CSS na mão; sem isso a C não aparecia (ex.: `wiki`) |
| `src/features/settings/SettingsPanel.tsx` | aba Aparência: bloco "Estilo do site" com `.cfg-seg` (Noite e Ouro / Cartógrafo) e frase de ajuda, logo depois de "Modo do site" | "junto do tema e da acessibilidade" |
| `scratchpad/redesign/captura.cjs` | `PALETA=cartografo` (trava `data-palette` e grava o localStorage) e `ESCALA=130` (trava `fontSize` do `<html>`); sufixo no nome: `_escuro-C_1440`, `_claro-130_390`. Sem as variáveis, nomes e uso continuam iguais | captura da C e a 130% |

### Verificado
- `pesquisa/contraste.js C`: 0 ✗ (fundos × textos, acentos, status, borda 3:1, texto do botão).
- `cart/check.js` (novo, `scratchpad/redesign/cart/`): tokens extras da C (hover 7,64, brasa 4,64, violeta 5,69 no pior fundo escuro;
  claro 7,53 / 4,62 / 5,89), texto inverso sobre latão ≥ 6,29, as 10 `--cat-*` da A sobre os fundos C (pior 4,91 no claro),
  e o alto contraste por cima da C: 0 abaixo de 7.
- Capturas `PALETA=cartografo`: `casca-campanha`, `casca-campanhas`, `landing`, `wiki`, `sessao-abas`, `dh-mestre` (escuro e claro,
  1440 e 390). Olhei: petróleo + latão aplicados, Alegreya nos títulos, Alegreya Sans na interface, curvas visíveis e discretas,
  nome da campanha legível sobre a capa no celular, folha dobrada nas capas.
- Limite conhecido: o que ainda crava cor ou fonte (ficha DH: "Pedir teste" amarelo, números em Figtree; ficha D&D) não segue a C
  até as etapas 5/6, igual acontece com a A.

---

## Etapa 2 — Componentes globais e abas (fechada em 16/12)

### O que mudou

| Arquivo | Mudança | Por quê |
|---|---|---|
| `src/index.css` (Botões) | `.btn` vira molde por tokens (`--btn-bg/-fg/-bd/-h/-px`); padrão 40 px, `.btn-sm` 32 px / `--text-ui`, `.btn-lg` **(novo)** 48 px / `--text-md`, `.btn-icon` **(novo)** quadrado. Variantes: `.btn-primary` (fundo `--accent`, hover `--accent-bright`, pressionado `--accent-hover`, texto `--text-inverse`; família pode trocar por `--btn-primary-bg`), `.btn-ghost` (superfície `--bg-elevated` + borda visível, como nas telas de exemplo), `.btn-quiet` **(novo)**, `.btn-danger` + `.btn--solid` **(novo)**, alternar por `aria-pressed`, `.btn-hud` **(novo)** opaco, `.track-box` **(novo)** com traço diagonal quando marcada. Sem `translateY`, sem sombra colorida. Toque: tudo 44 px | 4.2 A e B. Primário em `--accent` (não `--accent-bright`) porque a tela de exemplo aprovada usa o dourado cheio; contraste do texto 9,10 (A escuro), 6,09 (A claro), 8,54 / 6,29 (C) |
| `src/index.css` (Campos) | `.input`: borda `--border-bright` (3:1), 40 px (44 no toque), padding 8/12, foco = borda `--accent-bright` + anel `--accent-glow`; placeholder opaco `--text-muted`; erro em `--danger` | 4.4 |
| `src/index.css` (Selo, chip, segmentado, rótulo) | `.badge` raio `sm`, `--text-xs`, caixa normal, contorno; `--accent/--success/--danger/--live` (ponto). `.chip` **(novo)** com `.chip__count`, ligado = borda dourada + `--tint-active`. `.seg` + `.seg__btn` **(novos)**, ligado = `--bg-elevated` + traço `--accent` (aceita `aria-checked`, `aria-pressed`, `aria-selected` ou `.is-on`). `.section-label` **(novo)**: o único lugar de caixa alta. `.divider` com o mesmo espaçamento (0,06em) | 4.4 e princípio 5 |
| `src/shared/components/Menu.tsx` + `Menu.css` **(novos)** | menu "⋯" único: botão `aria-haspopup="menu"`, lista por portal, `role="menu"`/`menuitem`, ↑/↓/Home/End, Enter/Espaço, Esc devolve o foco, Tab fecha, clique fora fecha, abre para cima quando não cabe, item perigoso em `--danger`, item desabilitado pulado, **selo herdado** no botão (soma dos números ou ponto). `Presence` com `exitMs` 150 e saída de `--motion-fast` | 4.4 [rev 7]. Ainda **sem uso** nas telas: entra no lugar dos menus próprios (Quadro, `world__menu`, cartões de campanha) nas etapas 3/4 |
| `src/shared/theme/refine.css` (Abas) | **toda** a pintura de `.campaign-tabs`/`.campaign-tab` agora mora aqui: trilho `--bg-void` 70% + `--border-dim` + raio `lg` + 4 px; aba Figtree 600 `--text-sm`, caixa normal, 40 px (44 no toque), `--text-secondary`, hover `--tint-hover`; ativa sem destaque = `--bg-elevated` + fio de 2 px `--accent` + `--accent-bright`; destaque (`.tab-indicator`) `--bg-elevated` + fio **chapado** `--accent` (era degradê no `motion.css`); `.campaign-tabs--compact` **(novo)** 32 px / `--text-ui`; celular = **uma linha que rola** (`scroll-snap-type: x proximity`, `scroll-padding-inline` para a seta da esquerda não aparecer no começo). Fio da ficha D&D na cor dela (`--dsh-accent`), sem degradê | 4.3 |
| `src/shared/theme/refine.css` (Títulos e outros) | título de página (`.page__title`, `.tool-page__title`, `.my-sheets-page__title`, `.gact-page__title`): Fraunces 600, `--text-3xl`, **`--text-primary`**; o nome da campanha (`.campaign-area__page-header .page__title`) fica dourado e `--text-4xl`. Sai o fundo branco translúcido do `.btn-ghost` no claro (brigava com o molde). `.sidebar__group` com 0,06em | 2.6 ("o único título dourado é o nome da campanha") |
| `src/shared/theme/motion.css` | `.tab-indicator` só com posição/camada/opacidade inicial; pintura e `::after` saíram para o `refine.css`. `.campaign-tabs[data-scrolls]` ganha `max-width: calc(100% - 2 × slot)` (com as margens das setas a barra passava da tela: `sessao-abas` a 390 media 442 px). Sai o brilho que atravessava o `.btn-primary` (degradê em botão). `.btn` sem `transition: all`. Foco do `.input` em `--accent-glow` | 4.3, regra do dono |
| `src/shared/theme/touch.css` | sai `.campaign-tab { min-height: 38px }` (o refine.css já dá 44 no toque) | 4.3 |
| `src/shared/components/TabIndicator.tsx` | só `export const ARROW_SLOT` + comentário da amarra | 4.3 regra 4 |
| `src/shared/theme/tabs.test.ts` **(novo)** | teste de guarda: lê todo `.css` de `src/` (menos `vendor/`) do disco e falha se (1) um arquivo fora do `refine.css`/`motion.css` declarar `font`, `font-size`, `letter-spacing`, `text-transform`, `color` ou `background*` num seletor com `.campaign-tab*` (o selo `.campaign-tab__live` é peça própria e fica fora); (2) o `motion.css` tiver nas abas algo além de mecânica (`position`, `z-index`, `margin*`, `max-width`, `cursor`, `pointer-events`, `user-select`, `transition*`, `transform`, `scroll-behavior`, `overscroll-behavior*`, `box-shadow`) e do `background: transparent`; (3) algum CSS puser `transform`/`width`/`height` no `.tab-indicator` (opacidade só a inicial, no `motion.css`); (4) `--tabs-arrow-slot` ≠ `ARROW_SLOT`. Conferi que ele falha de verdade com uma regra de teste e depois a removi | 4.3. **Por que do disco:** o vitest devolve `.css?raw` vazio; o projeto não tem `@types/node`, então o `node:fs` entra com `@ts-expect-error` e uma interface mínima. Acrescentei `transform` (o `scale` do `:active`), `max-width`, `scroll-behavior`, `overscroll-behavior` e `box-shadow` à lista de mecânica, além dos da proposta |
| `CampaignPages.css`, `SessionTablePanel.css`, `AltheriumSheet.css`, `DndSheet.css`, `DndBook.css`, `DndMotion.css`, `TerraDevastadaSheet.css`, `TerraDevastadaAdaptadaSheet.css`, `DaggerheartSheet.css` | saem **só** as regras de aba (pintura, tamanho, a grade de 2 linhas do celular, a grade 4+3 da D&D, o 0,54rem/0,64rem da D&D, o sublinhado solto da TDA). Fica o layout do contêiner (`align-self`, `max-width`, a troca de rótulo curto/longo da D&D). `.session-table` ganha `overflow-x: clip` | 4.3 regras 3 e 5 |

### Verificado
- Capturas (escuro e claro, 1440 e 390) de `sessao-sub-*` (7 sub-abas), `sessao-abas`, `ficha-viva`, `ficha-abas`, `dh-ficha-janela`,
  `dh-mestre`, `casca-campanha`, `casca-campanhas`, `cenas`, `cenas-aberta`, `landing`, `login`; as mesmas a **130%**
  (`ESCALA=130`: `sessao-sub-*`, `ficha-viva`, `ficha-abas`, `dh-ficha-janela`) e na **C** (`sessao-sub-*`, `ficha-viva`, casca, `dh-mestre`, `landing`).
  Abas iguais em todas (trilho, aba ativa com o fio, caixa normal), também dentro da janela da ficha DH e na ficha D&D (no celular com os
  rótulos curtos numa linha que rola). A 390: só a seta do lado que tem mais abas.
- `medir.cjs` a 390: `sessao-abas` 390 (antes 394, e 442 no meio do caminho, corrigido), `ficha-viva` 390 (antes 394). Alvos < 44 px a 390:
  `sessao-abas` 19 → 12, `ficha-viva` 36 → 26.
- `ficha-abas` a 390 continua cortando à direita a grade de atributos (igual em `antes/`: a prévia não é responsiva; não é desta etapa).
- Menu: página de teste temporária (apagada depois) com Playwright: abre com Enter no primeiro item, ↓↓ pula o desabilitado, Enter
  escolhe, clique + Esc fecha e devolve o foco ao botão, selo herdado "2" no botão, console sem erro.
- `npx vitest run`: 137 arquivos, 1752 testes passando (inclui `tabs.test.ts`, `TabIndicator.test.ts`, `tabScroll.test.ts`, `styles.test.ts`).
- Nenhum `.ts`/`.tsx` de `src/features/dice3d`, `src/features/dice` ou `src/features/collection` mudou (`git status`).

### Pendente (fica para as próximas etapas, de propósito)
- Famílias de botão das features ainda não migradas para `.btn` (mapa da 4.2): "Pedir teste" amarelo, "Transmitir tela" azul,
  pílulas da DH, `.campaign-card-row__enter` etc. — etapas 4/5/7.
- `.cfg-seg` das Configurações ainda não usa `.seg` (etapa 7, 10.1). Os 47 `<select>` nativos (etapa 7).
- O Menu ainda não substituiu nenhum menu existente (etapas 3/4).
- Véu da janela modal (`refine.css`): sem desfoque, `rgba(4,7,16,.66)` / claro `rgba(40,30,15,.35)` (4.4, "sem vidro").
- Configurações → Aparência → "Estilo do site" testado no `/login` com Playwright: escolher Cartógrafo põe `data-palette` e grava
  `vorterium:palette`; recarregar mantém (script anti-flash); voltar para Noite e Ouro tira o atributo e apaga a chave. Console sem erro.
  Captura: `depois/config-estilo_escuro-C_1440.png`.

## Onde parei (16/12, fim do bloco "etapa 1 + variante C + etapa 2")

Etapas 1 e 2 e a variante C **fechadas**. Próximo bloco: etapa 3 (casca: trilho de ícones + menu da campanha agrupado, doca,
flutuantes por papel), depois 4 → 6 → 5 → 7, sempre com a seção 13 da proposta por cima. Lembretes: a regra dos dados (13.3)
continua valendo; a C precisa ser capturada junto (`PALETA=cartografo`), e a 130% (`ESCALA=130`) em toda etapa que mexe com letra.

---

# Bloco 2 — casca (etapa 3) e telas principais (etapa 4), guiado pela seção 13.2

Referência visual: `docs/redesign/mockup/index.html?d=A|C&t=hub|sessao|cel` (capturas em `scratchpad/redesign/mock/`).
**Prévia nova do site logado de verdade:** `testes/app.html` (+ `app.tsx`) monta o `PrivateLayout` real, a lista de
campanhas real, a Visão geral real e a Sessão real sobre o banco falso (`_ficha-viva-db`) e uma sessão falsa no
armazenamento. `?rota=/campanhas|/campanhas/c1/visao-geral|/campanhas/c1/mesa-sessao`, `?papel=jogador`, `?tema=light`,
`?paleta=cartografo`. Script de captura: `scratchpad/redesign/app.cjs <pasta> <rotas>` (env `TEMAS`, `TAM`, `PALETA`,
`ESCALA`, `ABA=Mesa`, `PAPEL`). A capa de teste é um SVG (serra ao entardecer), não uma foto do repositório.

## Etapa 3 — Casca (fechada em 16/12)

| Arquivo | Mudança | Por quê |
|---|---|---|
| `src/features/campaigns/campaignSections.ts` | `group` em cada seção + `CAMPAIGN_SECTION_GROUPS`; ordem nova: Jogar (Visão geral, Sessão, Membros) · Mundo (Wiki, Cenas, Grafo, Genealogia, Calendário, Cronos) · Registro (Episódios, Notas, Quadro) · Configurações | 8.1 e ajuste do analista (seção 12). Rotas e ids iguais. A busca e o "Continuar de onde parou" leem daqui: só muda a ordem |
| `CampaignSidebarSubmenu.tsx` | grupos com título que abre/fecha (`aria-expanded`), começam abertos e lembram o estado por conta (`localStorage` `vorterium:menu-campanha:<id>`, com try/catch); Anotações dos jogadores no fim do Registro; Configurações por último, sozinha. Props iguais | 8.1 |
| `src/app/layouts/ShellParts.tsx` **(novo)** | peças só de apresentação: `SiteRail` (trilho de 72 px: losango, botão com a capa da campanha aberta, Campanhas, Minhas fichas, Atividade, Biblioteca, Bestiário, Galeria, Novidades, Ajuda, Feedback; embaixo Buscar, sino, engrenagem, avatar e "⋯" com Perfil, Sobre, Termos, Privacidade e Sair) e `CampaignNavHead` (capa, nome, "sistema · papel", recolher). Rótulo de cada ícone ao passar o mouse/focar e no `aria-label` | 13.2 item 1. A prévia `casca.tsx` usa as mesmas peças |
| `PrivateLayout.tsx` | barra lateral = trilho + (dentro de campanha) o menu da campanha agrupado, que a pessoa pode recolher (`vorterium:menu-campanha-recolhido`); topo do celular só com marca, busca e configurações ("Sair" mora no Mais); doca nova: em campanha Campanhas · Sessão · Wiki (ou Episódios sem Wiki) · Ferramentas · Mais (folha de baixo com o menu da campanha), fora Campanhas · Fichas · Atividade · Ferramentas · Mais. **Sem item Dados.** O ☰ flutuante só existe no tablet de toque sem doca; na doca, "Ferramentas" abre as mesmas ferramentas (com o selo de não lidas). Computador: sino no trilho (no celular continua junto das ferramentas); joguinhos, controle e ferramentas do dono atrás de um "⋯" que some se não houver nenhum; `VortableFab` some quando a aba Mesa está à vista (o botão "Entrar no Vortable" já está na tela). Nenhuma rota, link ou estado de negócio mudou | 8.2, 8.3, 13.2 |
| `PrivateLayout.css` | reescrita a parte da casca (trilho, menu da campanha, grupos, itens, doca, folha, "⋯"); mantidas as regras dos botões do canto (posições, janelas, avisos, teclado aberto) | |
| `refine.css` | saíram a barra lateral antiga, a doca flutuante de vidro, o seletor de campanha do topo e o cabeçalho da campanha do celular (moraram pra `PrivateLayout.css`/`CampaignHub.css`); topo do celular sólido (sem vidro); saiu a regra ≤ 900 `nowrap` dos botões de Campanhas (5.1) | uma regra num lugar só |
| `MorePage.tsx` | grupo "Conta" com Perfil (Perfil saiu da doca) | 8.2 |
| `AuthPages.css` | as regras de claro de `.btn-ghost`, `.btn-primary`, `.input` e `.label` vazavam para o site inteiro (botão secundário bege translúcido em todo o claro): escopadas em `.public-layout` | achado ao conferir a Visão geral no claro |

**Limites da 8.3 (registrado):** `NotebookFab`, `DocumentsFab`, `AltheriumMasterFab` e `ChatFab` moram numa fileira ao lado do dado com posições
fixas calculadas em vários CSS; tirar o Caderno de lá para o "⋯" mexeria nessas posições e no comportamento das janelas. Ficaram como estão
(o Caderno visível; Documentos e o painel do mestre já a um clique). O agrupador "Mesa do mestre" não foi criado pelo mesmo motivo.

## Etapa 4 — Telas (fechada em 16/12, com as pendências abaixo)

| Arquivo | Mudança |
|---|---|
| `CampaignsPage.tsx` + `CampaignHub.css` **(novo)** | Computador: cartões com a capa em destaque (16:9, véu escuro, nome e sistema sobre a capa em letra clara), papel e estado, 2 linhas de descrição, "Entrar" primário e "⋯" (Arquivar/Desarquivar, Excluir; só o mestre) no lugar do envelope e da lixeira soltos. Celular: uma linha por campanha (capa 56 px, nome, "sistema · papel", Abrir, "⋯"); o acordeão saiu. "Continuar de onde parou" vira o cartão grande de capa. **A lista não carrega qual campanha está com sessão aberta** (seria consulta nova): o cartão grande é a última campanha aberta, que já era carregada. Sem capa = serra noturna desenhada em CSS nas cores da paleta |
| `CampaignAreaLayout.tsx` | Visão geral: cabeçalho vira a capa grande (`campaign-hero`): arte de fundo, véu escuro, título grande em letra clara, selos (sistema, papel, estado, `SessionLiveBadge`, `FearCounter`), a descrição (3 linhas) e "Continuar sessão"/"Abrir a Sessão" + "Entrar no Vortable". Outras seções: faixa compacta (nome da campanha pequeno + nome da seção como título + selos). O `style` inline do papel virou a classe `.campaign-area__role`. Usa `useMesaStream`/`useScreenShare` só pra escolher o texto do botão |
| `VortableEnterButton.tsx` **(novo)** | o mesmo "Entrar no Vortable" da aba Mesa (tela cheia + navegação, bloqueado pro jogador sem sessão), reaproveitado no topo da Visão geral |
| `CampaignOverviewPanel.tsx` + `.css` | **sem import nem chamada nova** (conferido no diff). Faixa de números (Próxima sessão, Episódios, Online agora, Notas) e duas colunas: Sessão, Episódios e Notas na larga; Membros (rostos, papel, online) e a descrição longa na estreita. Saíram os três cartões de contador e o "Resumo da campanha". Sem "Fios em aberto" |
| `VortableMesa.tsx` + `.css` | nova ordem: barra do Vortable (título, estado, "Entrar no Vortable" lg) → palco da transmissão → artes. O `ScreenPanel` continua filho direto da mesma seção (a transmissão mora no `ScreenShareProvider` e não cai ao trocar de sub-aba). Jogador sem Vortable nem transmissão: uma linha de estado só |
| `SessionTablePanel.tsx` + `.css` | **Mesa em colunas a partir de 1280 px:** com a aba Mesa ativa, os painéis reais de Iniciativa e Atividade (os mesmos das sub-abas, sem cópia) aparecem ao lado do palco: 3 colunas (Iniciativa · palco · Registro) quando o contêiner passa de 1240 px (menu da campanha recolhido), 2 colunas (palco · Iniciativa sobre o Registro) quando não. Abaixo de 1280, só as sub-abas |
| `ScreenPanel.tsx` + `Transmissao.css` | a dica do som virou `<details>` "Como mandar o som junto"; `--tl-*` derivados dos globais (saíram `#0a66f0` e a pilha `-apple-system…Roboto`); sem vidro (véu sólido sobre o vídeo); "Transmitir tela" é o primário do site; palco com `max-height: 56vh` |
| `CampaignActivityPanel.css` | filtros no molde do `.chip` (raio sm, caixa normal) |
| `DhGmSection.tsx` + `DaggerheartSheet.css` | Adversários e ambientes: o olho de Esconder/Mostrar fica **visível na linha** (`.btn-icon`, `aria-pressed`, rótulo "visível aos jogadores"/"escondido"); Duplicar e Apagar foram para o "⋯" (`Menu`). A regra `.dh-gm .btn` deixou de valer para `.btn-icon` e o gatilho do menu (achatava o ícone) |
| `DhCheckRequestCard.tsx` | "Pedir teste" no molde `.btn.btn-primary` (era o amarelo próprio da DH) |
| `CampaignMembersPanel.tsx` + `.css` | Presença no alto, sozinha, com "Convidar" (primário) ao lado; depois Jogadores e Mestre; o link de convite e o "Adicionar jogador" num painel "Convidar" no fim (o botão leva até ele) |
| `RulebookPanel.tsx` | um "Ampliar" só (o do leitor); o do cabeçalho saiu, os dois chamavam `setExpanded(true)` |
| `Wiki.css` | chips com contagem numa casinha tabular; ligado = borda do acento + tinta; no celular uma linha que rola com "Todos" parado no começo |
| `Scenes.css` (+ `testes/cenas.tsx`) | cena aberta: as abas da cena viram uma linha que rola, o editor pode encolher, o lado (salvo + situação) desce ≤ 900. A prévia tinha o invólucro num flex sem `min-width: 0` (artefato da prévia, corrigido nela) |
| `MesaPanel.css` | aviso de erro da Mesa por tokens (`--danger`); era rosa cravado, ilegível no claro |

### Sessão em colunas: foi possível, com uma diferença da tela de exemplo
Montada só com os componentes que já existem e sem mudar a lógica deles: com a aba Mesa ativa e a janela ≥ 1280 px, o `SessionTablePanel`
deixa os painéis de Iniciativa e Atividade (os mesmos das sub-abas) visíveis ao lado do palco, em grade. **Diferença:** a Iniciativa não
virou uma faixa horizontal no topo, porque o `InitiativeTrackerPanel` é uma lista vertical com formulários (adicionar NPC, rolar); ela fica
como coluna da esquerda (3 colunas, contêiner ≥ 1240 px, menu da campanha recolhido) ou em cima do Registro (2 colunas, menu aberto).
O "grupo" da tela de exemplo (cartões de PV) não existe como componente de coluna: a Ficha do mestre é a lista inteira da aba Fichas;
ficou na sub-aba. O chat continua na janela do botão de chat (não há painel de chat embutível).

### Verificado (bloco 2)
- Capturas `depois/app-*` (prévia real) — A escuro/claro em 1440, 820, 390 e 844; C escuro/claro em 1440 e 390; 130% a 390 e 1440:
  `app-campanhas_*`, `app-visao-geral_*`, `app-membros_*`, `app-mesa-sessao-mesa_*` (1440, 1280, 390), `app-mesa-sessao-recolhido-mesa_escuro_1440`
  (3 colunas), `app-visao-geral-folha_*` (folha do "Mais"), `app-transmissao-volta_escuro_1440`. E `captura.cjs depois` de `casca-*`, `sessao-sub`,
  `wiki`, `cenas`, `cenas-aberta`, `dh-mestre` (A) e `casca-campanha`, `sessao-sub`, `dh-mestre`, `wiki` (C). Olhei e comparei com `mock/A-*`/`C-*`.
- **Transmissão sobrevive à troca de sub-aba:** `scratchpad/redesign/transm.cjs` (Chromium com tela falsa): Transmitir tela → Fichas → Mesa;
  o palco continua `--live` com o vídeo ligado.
- `medir.cjs` (390, 844 e 820) em `casca-*`, `app-campanhas`, `app-visao-geral`, `app-mesa-sessao`, `app-membros`, `app-mais`, `cenas-aberta`:
  **0 vazamentos** (`cenas-aberta` a 390: era 814, agora 390). Cabeçalho de Campanhas a 820 e 844 sem quebra.
- "Entrar no Vortable" na primeira tela da Mesa a 1440 e 390 (`app-mesa-sessao-mesa_*`).
- `CampaignOverviewPanel.tsx`: `git diff f0b706f7` sem nenhum `import` novo nem chamada nova de serviço.
- Nenhum `.ts`/`.tsx` de `src/features/dice3d`, `src/features/dice` ou `src/features/collection` mudou (`git diff f0b706f7 --name-only`). `DiceFab` intacta.
- `npx tsc --noEmit -p .` limpo; `npx vitest run` 137 arquivos, 1752 testes passando; `npx vite build` passou.
- Console da prévia `app.html`: só os erros esperados do banco falso (WebSocket do realtime e a contagem de notificações, que é RPC).

### Pendente
- 8.3: Caderno no "⋯" e o agrupador "Mesa do mestre" (motivo acima). Selo herdado no "⋯" do canto.
- 8.2: topo do celular que some ao rolar (não feito).
- A lista de campanhas não sabe qual campanha está com a sessão aberta (consulta nova): o cartão grande é o "Continuar de onde parou".
- Fichas do mestre DH: a dica em caixa alta e os cartões de jogador viram linhas (etapa 5, junto do resto da DH).
- `SettingsPanel` aberto a partir das páginas públicas no claro: os campos perderam o bege do login (a regra agora vale só dentro de `.public-layout`; o painel é portal). Conferir no QA.
- Etapas 6, 5 e 7.

## Onde parei (16/12, fim do bloco 2)
Etapas 3 e 4 **fechadas** com as pendências listadas. Próximo: etapa 6 (cores cravadas fora das fichas), depois 5 (fichas) e 7 (limpeza).
Para ver a casca e as telas novas com dados, use `testes/app.html` (não a `casca.html`, que é estática).

---

# Bloco 3 — etapas 6, 5 e 7 (com a seção 13 por cima)

Contagens (script `scratchpad/redesign/b3/contar.py`, `src/**/*.css` sem `vendor/`, comentários fora; hex fora do `index.css` e dos
arquivos de arte livro/dice3d/collection/torre). No início do bloco 3 (main): **hex 1.342 · font-size < 12 px 419 · backdrop-filter 39 ·
transition: all 43 · z-index literal 190 (55 valores) · outline: none/0 78 · raios literais 26 valores distintos · !important 93.**
(O analista contou 1.395 hex, 409 abaixo de 12, 69 backdrop, 51 transition: all, 177 z-index, 62 raios, com outro recorte.)

## Etapa 6 — Cores cravadas fora das fichas (fechada em 16/12)

| Arquivo | Mudança | Por quê |
|---|---|---|
| `src/features/wiki/wikiPure.ts` | `color` de cada tipo vira `var(--cat-<tipo>)` (antes a paleta Tailwind 400 em "r, g, b"). Todos os usos já passavam a cor por `--kind` no `style` e o CSS faz `rgb(var(--kind))`/`rgba(var(--kind), a)`, então segue funcionando e agora muda com o tema e com o alto contraste | 2.5 |
| `src/features/chronicle/chroniclePure.ts` | mesmas cores para as categorias de evento do Cronos/Calendário (`historia`→personagem, `guerra`→evento, `politica`→organização, `magia`→local, `natureza`→sessão, `nascimento`→divindade, `morte`→conceito, `festival`→criatura, `sessao`→povo) | eram a mesma paleta Tailwind, cravada |
| `src/features/scenes/components/CastSection.tsx` | o `fill` do círculo e da inicial e o `stroke` das linhas de tensão foram para `style` (atributo de SVG não lê `var()`); cores das ligações por token (`--accent-bright`, `--success`, `--danger`, `--text-muted`); inicial em `--bg-base` (escura no escuro, clara no claro); nome 11 → 12 | só apresentação |
| `src/features/genealogy/components/Genealogy.css` | linhas em `--accent-dim` (5.5); linha divina `rgb(var(--cat-divindade))`; grade de pontos e aviso por token; contadores e "small" 11 px → `--text-xs`; título de grupo em caixa normal; raios por token | 5.5, piso de 12 |
| `src/index.css` (tokens) | **novos, globais:** `--on-art`, `--on-art-2/3`, `--on-art-line`, `--art-veil`, `--art-ink`, `--art-ink-2`, `--art-ridge` (texto sobre arte, princípio 8: véu escuro e letra clara nos dois temas; o Cartógrafo troca em `cartografo.css`) e o conjunto comum de rolagem `--roll-bg/-ink/-crit/-fail/-hope/-fear` (6, regra 5). Moram no `index.css`, não no `refine.css`, porque 18 prévias de `testes/` não carregam o `refine.css` | o `CampaignHub.css` tinha esses tokens só para a capa; agora valem para todo texto sobre arte |
| `CampaignHub.css` | o bloco local de tokens "sobre a capa" saiu (usa os globais) | uma definição só |
| `SystemPickerModal.css` | **sem azul:** seleção, marca de escolhido, hover e "Escolher" usam o acento do site (`--accent-bright`), não a cor do sistema (`--accent-c`, que era azul na Altherium); nome e descrição sobre a capa com `--on-art*` e véu `--art-veil` (o "D&D 5e" sumia na arte); selos sem pílula e sem vidro, 12 px; detalhe do sistema por `--art-*`/`--on-art*`, sem `backdrop-filter`; botões 40 px, raio `md` | 6, princípio 8 |
| `SessionLiveBadge.css` | verde cravado `#8be0a4` → `--success` (texto, borda e fundo por `color-mix`); "Abrir sessão" no molde do primário; raios por token; `small` 10 px → 12 | "Ao vivo" ilegível no claro |
| `CampaignPages.css` | `.campaign-status--active/--paused` → `--success`/`--warning` | "ATIVA" ilegível no claro |
| `Scenes.css`, `NewCampaign.css`, `PublicPages.css` (selo "Ao vivo" da vitrine), `WorldsPanel.css` | verdes/vermelhos/laranjas cravados → `--success`/`--danger`/`--warning` (Scenes: "PRONTA", efeitos, avisos) | idem |
| `Wiki.css` | cartão com capa: título, tipo e resumo por `--on-art*`, véu do pé por `--art-ink`/`--art-veil`; selos "Escondida" sem vidro; barra de salvar sólida (`--bg-base`, sem `backdrop-filter`); verde do aviso e do interruptor → `--success` | princípio 8, sem vidro |

Ferramenta nova: `scratchpad/redesign/b3/mapear.py` troca cores "semânticas" cravadas (verdes, vermelhos, laranjas, azuis, dourados
antigos, cinzas slate, tinta sobre dourado, e os `rgba()` deles) por token / `color-mix(in srgb, var(--token) N%, transparent)`,
e tira o *fallback* cravado de token global (`var(--accent, #ffc174)` → `var(--accent)`). Usada nas etapas 6 e 7.

### Verificado
- `depois/wiki_claro_1440.png` (e 390, 844, 820): as cores das categorias são as `--cat-*` do claro (terrosas e escuras), legíveis nos
  chips e nos cartões; títulos sobre a capa em letra clara (antes, na primeira tentativa com os tokens no `refine.css`, a prévia não os
  via e os títulos ficavam escuros: por isso os tokens foram para o `index.css`).
- `depois/sistemas_claro_1440.png`: sem azul (seleção dourada), "D&D 5e" legível sobre a arte.
- `cenas`, `cenas-aberta`, `wiki-genealogia`, `wiki-cronos` capturados (escuro e claro).

## Etapa 5 — Fichas e rolagem (em andamento)

| Arquivo | Mudança | Por quê |
|---|---|---|
| `DaggerheartSheet.css` | **tokens locais `--dh-*` derivados dos globais** (bloco da proposta 6, com `--dh-band`/`--dh-on-band`, `--dh-line-2`, `--dh-label`, `--dh-gold`, `--dh-on-gold`, `--dh-link`); Medo = `rgb(var(--cat-organizacao))` (o violeta da Wiki, AA nos dois temas: preserva a identidade Esperança dourada / Medo violeta). Um bloco de claro só com tokens: a faixa do topo continua escura como no livro. **0 hex** fora de `url()` (eram 138): mapa cor → token em `scratchpad/redesign/b3/dh.py`. Escudos (Evasão, Armadura, Nível) e setas dos limiares: eram SVG com cor cravada; agora a forma é máscara, o contorno é o fundo e o miolo o `::before`, por token. Nome da classe ("FEITICEIRO") com cor explícita da faixa (o `h2` global o apagava no claro). Atributos em caixa normal, numa linha ("Conhecimento" sem corte); barra de PV/Fadiga/… do alto em grade que quebra (a 130% a 390 cortava "ESPERANÇA"). Segmentado do mestre no molde `.seg`. 47 tamanhos < 12 → `--text-xs` | 6, 7, dono: "ficha DH em janela escura no claro" |
| `DhDiceCard.css`, `DhWatch.css`, `DhCheck.css` | tokens locais `--dhd-*`/`--dhw-*`/`--dhq-*` passam a apontar para os globais e para o conjunto comum `--roll-*`; o telão (palco 3D) fica escuro nos dois temas (`--art-ink`), com Esperança/Medo clareados por dentro no claro; abas e segmentados no molde (caixa normal, ligado = elevado + traço); botões "Rolar" = primário do site; × 32–36 px raio `md`; crítico com borda mais grossa (a palavra já vem no texto); sem brilho colorido | 6 regra 5; 13.3 (só CSS de cor, fonte, borda, raio, espaçamento e sombra; nenhum `.ts/.tsx`) |
| `src/shared/components/floating/Floating.css` | janela flutuante e doca de janelas por token (a barra de título era azul-noite cravada e apagava o nome no claro); doca sólida, sem `backdrop-filter`; botões 32 px; 0 hex | a "ficha DH em janela" é esta janela |
| `SheetPanel.css` (Genérica) | **12 dos 13 `!important` saíram** (vencem pela força do seletor `.input.sheet-*`); o que ficou é o `width: 0` da barra de PV de quem caiu, que precisa vencer o `style` do TSX (comentado). Verdes/vermelhos → tokens; dica "Clique num jogador…" em caixa normal 14 px (pendente do bloco 2); `transition: all` → propriedades; 0 hex | 7 |
| `src/index.css` | **"ilha de arte"**: no claro, `.dcp` (painel de rolagem do D&D) e `.dcnotice` (aviso de teste do D&D), que são palco escuro, trocam por dentro os tokens do tema pelos `--on-art*`/`--art-*` (+ `--on-art-accent`, novo, dourado claro sobre arte; o Cartógrafo tem o seu). Antes, no claro, o painel escuro ganhava botões brancos e rótulos marrons quase invisíveis | princípio 8; D&D preservada (13.4) |
| `DndRolls.css`, `DndDiceWindow.css`, `DndWatchMini.css`, `AltheriumDiceCard.css` | só o piso de 12 px (22 tamanhos) | 7 (D&D: só o mínimo) |

Verificado até aqui: `dh-ficha-janela` (A escuro/claro 1440 e 390, C escuro/claro, 130%), `dh-mestre` (A escuro/claro), `janela-dados_claro_1440`.

Etapa 5, continuação:

| Arquivo | Mudança |
|---|---|
| `AltheriumSheet.css` | `--alth-mystic` (ciano cravado, sumia no claro) → `--accent-2` (verdete, AA nos dois temas); `--alth-resource` → `--success`; brilhos por `color-mix`; números das barras PV/PE/FV em letra clara sobre véu (`--on-art` + `--art-veil`), legíveis sobre o preenchimento e sobre o fundo nos dois temas (no claro a parte vazia apagava os números). Ficam cravados só os desenhos (armas em SVG, cartas de baralho, trilhas Regente/Sentinela/Carniceiro): arte. `AltheriumMotion.css` intacto |
| `AltheriumPlay.css`, `AltheriumCompanion.css`, `AltheriumMaster.css` | cores semânticas → tokens (`mapear.py`), piso de 12 px |
| `TerraDevastadaAdaptadaSheet.css` | saem as fontes Barlow / Barlow Condensed (a ficha passa a usar as do site); a caligrafia `--tda-hand` (Reenie Beanie) fica nas anotações (13.4). A paleta própria (carvão e osso / papel de diário, com claro) é a identidade da ficha e fica. `TdaMotion.css` intacto |
| `NotificationTda.css` | `--n-cond`/`--n-body` → fontes do site |
| `TerraDevastadaSheet.css` | piso de 12 px |
| `VampiroSheet.css` | `--vtm-bone`/`--vtm-bone-dim`/`--vtm-ink` → `--text-primary`/`--text-secondary`/`--bg-void` (o osso cravado ficava creme sobre creme no claro); o vermelho-sangue fica num token só, com `--vtm-blood-ink` (mistura com o texto do tema) para letra vermelha legível nos dois temas; verdes/âmbar → `--success`/`--warning`; o `!important` do "XP insuficiente" saiu (seletor mais forte). 1 hex (o próprio sangue) |
| D&D (`DndSheet.css`, `DndBook.css`) | **preservada (13.4)**: só o piso de 12 px e o foco visível onde faltava. A ilha de arte cobre o painel de rolagem escuro no claro |

Critério de pronto da etapa 5: DH, Genérica, Altherium, Vampiro e cartões de rolagem com tokens locais e claro legível; capturas `dh-ficha-janela`
(A escuro/claro 1440/390, C, 130%), `dh-mestre`, `altherium-viva` (A escuro/claro, C escuro 1440/390), `dh-rolagem` (A, C), `paineis-rolagem`,
`janela-dados_claro`, `ficha-viva_claro`. Piso de 12 px nos arquivos tocados: sim. Animações de dado e crítico: os `*Motion.css` e o `CritWolf.css`
não mudaram (conferido no diff; a limpeza da etapa 7 tinha mexido em `transition` dentro deles e foi desfeita). TD/TDA e Vampiro não têm
prévia própria: conferidos só por leitura do CSS (pendente de captura no QA).

## Etapa 7 — Limpeza e cobertura (fechada em 16/12, com pendências)

Script `scratchpad/redesign/b3/limpa.py` (fora: `vendor/`, `livro/`, `torre/`, `dice3d/`, `dev/`; o piso não vale nos desenhos que acompanham o
zoom: `Board.css`, `Graph.css`, `Genealogy.css`, exceção 2 de 2.6). Em `features/dice`, `features/collection` e nos `*Motion.css` só ficaram
as trocas de tamanho de letra e de raio (13.3: nada de `transition`/animação).

| Medida | Main (início do bloco 3) | Agora | Analista (4.2) |
|---|---|---|---|
| `font-size` < 12 px | 419 | **19** (9 Board e 1 Graph/Genealogia = zoom; 8 `dev/`, fora 10.2) | 409 |
| `backdrop-filter` literal | 39 | **0** | 69 |
| `transition: all` | 43 | **14** (todos em `dice/`, `collection/` e `*Motion.css`, protegidos pela 13.3) | 51 |
| hex fora do `index.css` e da arte | 1.342 | **845** (o grosso: D&D 86+49+…, TDA 43, `cartografo.css` 55 e `a11y.css` 30 que são tokens, `CritWolf` 41 protegido, desenhos da Altherium) | 1.395 |
| raios literais, valores distintos | 26 | **17** (sobram formas de vários valores, tipo a moldura do D&D, e as pastas protegidas); declarações de um valor só em px viraram `--radius-sm/md/lg/xl/round` (682 trocas; 89 pílulas `999px`: redondo quando o bloco é quadrado, senão `--radius-sm`) | 62 |
| `z-index` literal | 190 | **183** | 177 |
| `outline: none/0` sem substituto | 12 | **0** (5 ganharam `:focus-visible` com contorno; 7 são superfícies de texto ou desenho com foco próprio: Quadro, Genealogia, Grafo, busca, papel dos Documentos, Caderno) | 76 no total |
| `!important` | 93 | 80 (Genérica 13 → 1; o resto é `a11y.css`/`motion.css`, de propósito) | 64 |

Outras trocas:
- **Avisos no molde de toast (4.4):** `SessionOpenNotice` (sessão aberta), `MesaLiveNotice` (Mesa ao vivo; a encenação fica), o aviso de pedido de teste da DH
  (`.dhq-notice`) e o toast do dado (`DiceFab.css`, só cor/borda): `--bg-overlay`, raio `lg`, borda esquerda de 3 px na cor do tipo, `--shadow-float`;
  selos em caixa normal.
- **Landing, celular deitado:** a primeira dobra vira 3 colunas (mascote pequeno, nome e frase, "Entrar"/"Criar conta"); o texto longo sai. O "Entrar"
  aparece na primeira tela a 844×390 (antes ficava abaixo da dobra).
- **Configurações:** os 4 segmentados (Modo, Estilo, Tamanho do texto, Dados na tela) usam `.seg`/`.seg__btn` (`SettingsPanel.tsx`, só a classe); o
  `Settings.css` ficou só com a largura. Conferido no claro aberto pelo `/login` (`depois/config-aparencia_claro_1440.png`): legível, sem o bege do login,
  segmentado no molde (pendente do bloco 2 fechado).
- **Flutuantes não cobrem conteúdo:** no computador (≥ 901 px) a página deixa `--fab-clearance` livre à direita e no pé (`PrivateLayout.css`). Na Visão
  geral a 1440 o "Jogador" da última linha de Membros não fica mais embaixo do botão do Vortable (`depois/app-visao-geral_escuro_1440.png`).
- Cores semânticas cravadas em 117 arquivos fora das fichas protegidas → tokens (`mapear.py`, 366 trocas nesta passada).

### Pendente (etapa 7)
- `z-index`: só os que já eram exatamente as camadas da 2.7 (10/40/50/60/65/70/80) viraram `--z-*`. Os outros (500, 600, 980, 1000, 1110…, até
  2147483647) conversam com `z-index` calculados no TS (janelas flutuantes 600+ no `FloatingProvider`, que não posso mexer pela regra de lógica);
  achatar tudo para 10–80 poria janela por cima de modal. Precisa de uma escala de camadas altas decidida junto com o TS.
- Hex restantes: D&D e TDA (identidade, com o dono), `CritWolf` (13.3), desenhos.

### Verificado (bloco 3)
- `captura.cjs depois` **completo** (254 capturas, A escuro/claro em 1440/820/390/844) depois das etapas 6, 5 e 7: console sem nenhum erro novo em relação a
  `antes/console.json` (os que existem são os de sempre: `daggerheart.html` sem `AuthProvider`, áudio sem gesto, rede falsa do Vortable).
- `app.cjs` (prévia `testes/app.html`): Campanhas, Visão geral, Sessão e Membros em A (escuro/claro, 1440/844/390) e Campanhas, Visão geral e Sessão em C
  (escuro/claro, 1440/844/390). Olhei as da Visão geral, da Sessão e de Campanhas nos dois temas e nas duas paletas.
- Fichas: `dh-ficha-janela` em A escuro/claro 1440/390, C escuro/claro 1440/390 e 130%; `altherium-viva`, `dh-rolagem`, `paineis-rolagem` (A e C).
- `medir.cjs` a 390 e 844 (21 páginas): **0 vazamentos** (a parte de 820 não terminou no tempo; sem mudança de largura nesta rodada).
- Nenhum `.ts/.tsx` de `src/features/dice3d`, `src/features/dice` ou `src/features/collection` mudou (`git diff --name-only`). `*Motion.css` e `CritWolf.css` intactos.
- `npx tsc --noEmit -p .` limpo; `npx vitest run` 138 arquivos, 1764 testes passando (1 pulado); `npm run build` passou.

## Onde parei (16/12, fim do bloco 3)
Etapas 6, 5 e 7 **fechadas** com as pendências listadas em cada uma. Próximo: QA (`docs/redesign/qa.md`).
Pendências para o QA olhar: TD/TDA e Vampiro sem prévia (só leitura do CSS); `z-index` das camadas altas; hex da D&D/TDA (com o dono);
pílulas `999px` que viraram `--radius-sm` onde a largura e a altura moram em outra regra (conferir pontos que possam ter ficado quadrados).

# Correções do QA — Rodada 1 (17/12)

Capturas em `scratchpad/redesign/depois/qa1/` (abaixo, só `qa1/`). Scripts em `scratchpad/redesign/qa1s/`.

| Item | Situação | Como | Comprova |
|---|---|---|---|
| QA-1-01 | corrigido | `CampaignHub.css`: o bloco `.campaign-hero__body` não redeclara mais token com ele mesmo (`--accent: var(--accent)` era ciclo e ficava vazio). Dentro da capa: `--accent`/`--accent-bright` = `--on-art-accent`, `--text-inverse` = `--art-ink`, `--warning` = `#f0a35a`; na C o `--text-inverse` também vira `--art-ink`. Procurei outros `--x: var(--x)` no `src/`: nenhum. Foco: "Abrir sessão", "Abrir a Sessão" e "Entrar no Vortable" com anel de 2 px `#f5cd7e` (`qa1s/skip.cjs`) | `qa1/app-visao-geral_claro_1440.png`, `qa1/app-visao-geral_claro-C_1440.png`, `qa1/app-visao-geral-inteira_escuro_1440.png` |
| QA-1-02 | corrigido | `ThemeToggle.css`: no claro o ícone usa `--text-primary` (era `--text-inverse`, creme sobre creme) | `qa1/crop-gear-login-claro.png`, `qa1/login_claro_390.png` |
| QA-1-03 | corrigido (só CSS) | `DndRollsBook.css`: `[data-theme="light"] .dsh-sheet:is(.dcp, .dcnotice)` devolve os tokens de papel do escuro (`--dsb-*`, `--dsh-ink`, `--dsh-accent`) com especificidade maior que o `[data-theme="light"] .dsh-sheet` do `DndBook.css`. O painel fica palco escuro nos 4 temas, como a ilha de arte já pedia. Nenhum `.ts/.tsx` de dice3d/dice/collection mexido | `qa1/qa-dados-painel_claro_1440.png`, `qa1/qa-dados-painel_claro-C_1440.png`, `qa1/qa-dados-meus_claro-C_1440.png` |
| QA-1-04 | corrigido | `DaggerheartSheet.css`: `.dh-stats` vira contêiner; entre 37,5 e 62 rem de largura os 6 atributos descem para uma linha inteira (6 colunas). Em rem, acompanha o texto a 130% | `qa1/dh-ficha-janela_claro_1440.png`, `_escuro_1440`, `_escuro-130_1440` |
| QA-1-05 | corrigido | `DaggerheartSheet.css`: as bolinhas de Proficiência na faixa leem `--dh-on-band` (borda e marcada) | `qa1/dh-ficha-janela_claro_1440.png` |
| QA-1-06 | corrigido | `PrivateLayout.css`: no computador (≥ 901 px) chat, caderno, documentos e mestre da Altherium saem da fileira deitada e entram na coluna do dado (`position: relative` + `order`), dentro da faixa de `--fab-clearance`. As janelas (`.fab-panel`) não mudaram de lugar. O dado é o mesmo, no mesmo canto. `qa1s/fabs.cjs` (o `fabs.cjs` do QA com `ESCALA`): **nada coberto** em campanhas/visão geral/sessão/membros a 1440/1280/1024/820/390/844, e a 130% em 1440/1280/1024. O único achado a 130% (1280) era o "Gerenciar" vazando do próprio painel: o cabeçalho do painel agora quebra linha | `qa1/app-visao-geral_escuro-130_1280.png` |
| QA-1-07 | corrigido | `PrivateLayout.tsx`: link "Pular para o conteúdo" como primeira parada, visível no foco; leva o foco ao `<main id="conteudo" tabindex="-1">` sem mexer no endereço. Primeiro Tab depois dele: "Abrir sessão" da capa | `qa1/qa-skip-link_escuro_1440.png` |
| QA-1-08 | corrigido | `PrivateLayout.tsx`: com a folha do "Mais" aberta, Esc fecha e devolve o foco ao botão "Mais" (mesmo padrão do `ModalOverlay`). Testado a 390: folha aberta 1 → depois do Esc 0, foco em "Mais" | `qa1s/skip.cjs` |
| QA-1-09 | corrigido | celular deitado: a barra de cima sai ao descer (`useScrollingDown`, que já existia) e volta ao subir; transição só sem movimento reduzido | `qa1/app-visao-geral-rolado_escuro_844.png` |
| QA-1-10 | corrigido | `CampaignPages.css`: `.agenda__list` com `minmax(min(100%, 240px), 1fr)` e `li { min-width: 0 }`; o título encurta com reticências. `scrollWidth` a 390/130% = 390 | medição em `/campanhas` |
| QA-1-11 | corrigido | `.dsc-card__player` sem `opacity: .8`; Altherium: os 5 textos com `--accent-dim` e o `small` do chip ligado passam a `--accent`; Lore: no claro os selos usam `--danger`/`--info`/`--success`/`--accent-3` | leitura do CSS (axe não rodado de novo) |
| QA-1-12 | corrigido | ponto de presença com `role="img"` (Membros e Atividade); títulos de Membros `h4` → `h3` (estilo é por classe); capa da lista de campanhas sem `aria-label`, com "Entrar em" em `.sr-only` antes do texto visível; `aside.sidebar` com `aria-label="Navegação do site"`; rodapé legal do login/cadastro "Termos e privacidade" (era o mesmo nome do rodapé público) | — |
| QA-1-13 | corrigido | `DndSheet.css` (+ círculo no `DndBook.css`): ficha estreita (contêiner `dsh` ≤ 620 px ou tela ≤ 620 px): menos espaço entre letras nos rótulos do atributo e da salvaguarda, caixa do valor mais justa. Letra continua 12 px. `ficha-abas.html` a 390: `scrollWidth` 525 → **494** (antes da repaginação: 496) | `qa1s/largo.cjs` |
| QA-1-14 | corrigido | `testes/casca.tsx`: a doca da prévia usa os mesmos desenhos da casca real (tela, livro, ☰) | — |
| QA-1-15 | corrigido | token novo `--radius-pill: 999px` (só trilho de interruptor, alça e polegar, 4.1) em `.live__switch`, `.dsp-sw` e `.patch__dot.is-on` | — |
| QA-1-16 | corrigido | Visão geral: painel **"O grupo"** (mestre) / **"Sua ficha"** (jogador) no topo da coluna larga: inicial, nome, classe e nível, PV com barra (verde/laranja/vermelho) e condições, até 8. Montado das fichas que `loadSheetsSummary` **já buscava** para o painel Sessão: a chamada foi levantada para o `OverviewBoard` (uma vez só) e o resultado vai por prop para o painel Sessão. **Nenhum import de serviço novo e nenhuma consulta nova** (o único import novo é o catálogo estático `dnd/catalog/conditions.data` para o nome das condições). NPCs ficam fora do grupo; o número "N fichas na mesa" não mudou. Sessão foi para a coluna estreita, em cima de Membros. A prévia `testes/app.tsx` ganhou classe, PV e condições nas fichas falsas | `qa1/app-visao-geral-inteira_escuro_1440.png`, `_claro_1440`, `_escuro_390`, `-jogador_escuro_1440`, `qa1/crop-grupo_escuro_1440.png` |
| QA-1-17 | **não feito** | lista de linhas para jogadores e NPCs do mestre DH é reestruturação do `DhGmSection`/cartões; ficou para depois das fichas compactas (pedido novo do dono, que mexe nas mesmas fichas) | — |
| QA-1-18 | parcial | `Scenes.css`: selo do estado em caixa normal, com sinal antes (○ rascunho, ● pronta, ✓ jogada). Os 47 `<select>` nativos continuam (troca de componente em 47 lugares, fora do tempo desta rodada) | — |

Verificação desta rodada: `npx tsc --noEmit -p .` limpo; `npx vitest run` 138 arquivos, 1764 passando (1 pulado). Console nas capturas: só o erro esperado do banco falso (contagem de notificações).

# Fichas compactas (18–19/12, pedido do dono: só D&D, DaggerHeart e Altherium)

O dono achou a ficha grande e espaçosa depois da repaginação. Pedido: coluna mais estreita à esquerda (espaço livre à direita para
chat, notificações e janelas da bolinha), densidade de antes, abas mantidas (parte fixa em cima, conteúdo da aba embaixo).

## O que mudou
- **Largura** (`SheetPanel.css`): na Sessão → aba Ficha, a ficha do jogador (`form.dsh-sheet`, `.dh-sheet`, `form.alth-sheet`) fica com no máximo
  **840 px**, encostada à esquerda, e o cartão `.sheet-panel` que a envolve acompanha (840 + respiro). Só no `#session-subtabpanel-ficha`:
  a Visão geral continua larga, a visão do mestre (cartões + janelas) não muda, o painel de ficha do Vortable (SheetFab) e as janelas
  flutuantes seguem a largura deles. Captura: `scratchpad/redesign/depois/qa1/app-mesa-sessao-ficha-jogador_escuro_1440.png`.
- **Barra de abas** (`refine.css`, único lugar que pinta `.campaign-tab*`): nas três fichas volta a 38 px (padding 3, aba de 30 px) e letra de 12 px.
  No toque o alvo continua 44 px.
- **Botões e campos** (`SheetPanel.css`): dentro das três fichas `.btn` volta a 32 px e `.input`/campos a 32 px de altura mínima (a repaginação
  subiu para 40 no site todo). No toque, 44.
- **Rótulos curtos em caixa alta**: token novo `--text-2xs` (11 px, `index.css`). Script `scratchpad/redesign/qa1s/rotulos.py`: toda declaração das
  fichas que era < 12 px antes da repaginação e virou `--text-xs`, numa regra em caixa alta (na própria regra ou herdada da mesma classe), passa a
  `--text-2xs`: 107 trocas (D&D 59, DH 26, Altherium 29 — fora os cartões de rolagem `*Dice*`/`*Watch*`, que não mexi). Texto corrido, campos e
  rótulos em caixa normal continuam em 12 px ou mais.
- **D&D, faixa dos 7 atributos** ("DESLOCAMENTO", "PROFICIÊNCIA" cortavam a ~890 px): colunas pelo conteúdo (`minmax(min-content, 1fr)`), espaço
  entre letras 0,04em, "Visão no escuro" sem padding lateral, caixas com 8/6 px de respiro e gap 4 (era 10/8 e 6).
- **Altherium**: o seletor do topo (Raiz/Gênesis) volta a 32 px pela regra de campos; selos com 3 px de respiro vertical, botões de ação com 11 px
  em cima e `row-gap` do topo 11 px (os 12 px de letra somavam 1 px em cada um).
- **DH**: HUD (Vida, Fadiga…) com 4 px de respiro (era 5/6). Atributos: ver QA-1-04 (quando a faixa é estreita os 6 atributos descem para uma linha
  própria em 6 colunas, para "Conhecimento"/"Compreender" não cortarem).
- Prévia nova `testes/dh-ficha.html` (a ficha DH do jogador com as abas; `?largura=`, `?tema=claro`, `?palette=cartografo`), também copiada na
  cópia "antes" do scratchpad para medir.

## Números (prévias, `qa1s/medfichas.cjs`; "antes" = código de `0b01df5b` servido na porta 5175)

| Ficha, coluna | Parte fixa antes → depois | Abas (altura, letra) antes → depois | Aba inicial antes → depois |
|---|---|---|---|
| D&D, 840 px | 414 → **411** | 38/12 → 38/12 (pico da repaginação: 50/14) | Personagem 1642 → 1686 |
| D&D, 1100 px | 411 → **411** (pico: 427) | 38/12 → 38/12 | 1563 → 1592 |
| Altherium, 840 px | 609 → **609** (pico: 621) | 38/12 → 38/12 | Ficha 1701 → 1696 |
| Altherium, 1100 px | 577 → **576** (pico: 588) | 38/12 → 38/12 | 1651 → 1645 |
| DH, 840 px | 87 → **83** (pico: 90) | 44/13 → 38/12 | Ficha 2291 → 2395 |
| DH, 1100 px | 87 → **83** | 44/13 → 38/12 | 2030 → 2034 |

Medidas completas por aba: `scratchpad/redesign/depois/fichas/medidas.txt`.

## Abas acima de 1,5 tela (1350 px) a 840 px — reportado, não reestruturado
- **D&D**: Personagem 1686, Atributos e Perícias 1660, Combate 1646, Magias 1475, Características 1981. Já estão em 2 colunas; o que pesa é o conteúdo
  (cartões de classe, proficiências, características longas). Encurtar mais pede mudar o que aparece (recolher blocos), que é JSX/comportamento.
- **Altherium**: Ficha 1696, Equipamento 1822, **Triunfos 4841** (a lista de triunfos inteira). Triunfos só cai com filtro/recolhimento por grupo.
- **DH**: Ficha 2395 e Personagem 2076. Já em 2 colunas; a coluna da esquerda desce muito mais que a da direita por causa da "Habilidade de classe"
  (texto longo). A diferença de +104 px na Ficha a 840 vem da correção do QA-1-04 (atributos numa linha própria para não cortar). Equilibrar as
  colunas pede mudar a ordem dos blocos no JSX (mover Habilidade de classe para a direita), que não fiz sem o dono ver.

## Verificado
- Sem rótulo cortado nem nada saindo da ficha a 840 e a 520 px (`qa1s/cortes.cjs`), fora o que já cortava antes (nomes longos de arma em caixa de
  largura fixa, perícias da Altherium a 520 — iguais no "antes").
- Capturas em `scratchpad/redesign/depois/fichas/`: `dnd_`, `alt_`, `dh_` (prévia com coluna de 840), `dh-mestre_`, `mestre-dnd_`, `mestre-alt_`
  (o mestre abrindo a ficha numa janela) × escuro/claro × A/C × 1440, 1920 (só A) e 390. Olhei D&D (escuro 840, 390, janela claro 1440),
  Altherium (claro C 1440) e DH (escuro 840). `mestre-fichas.html?sistema=altherium` a 390 vaza 4 px: é o invólucro da própria prévia
  (`div` com padding e largura 100%), não a ficha.
- Nada de dados 3D, bolinha, skins, conquistas, animações ou `.ts/.tsx` de dice3d/dice/collection mexido.
- Fim (19/12): `npx tsc --noEmit -p .` limpo; `npx vitest run` 138 arquivos, 1764 passando (1 pulado); `npm run build` passou (só o aviso de
  pedaços > 500 kB de sempre). `git diff` não lista nada em dice3d/dice/collection. Nada commitado.

# Abas longas (19/12, pedido do dono: "a ficha não pode ter muito scroll")

Medido com `scratchpad/redesign/abas-longas/med.cjs` (o mesmo método de `medfichas.cjs`: altura total da ficha a 840 px de coluna, aba por aba;
`PAGS`/`EXTRA` escolhem a prévia e `&raiz=`). Antes = números da seção "Fichas compactas". Só D&D, Altherium e DaggerHeart.

**Componente novo:** `src/shared/components/Disclosure.tsx` + `Disclosure.css` (entrou em `src/styles.ts`; as prévias `altherium-viva.tsx` e
`ficha-viva.tsx` importam o CSS à mão). Linha-botão (título em caixa alta de 12 px, contagem à direita, seta CSS), `aria-expanded` + `aria-controls`,
foco visível, alvo de 44 px no toque, abre/fecha com `Collapse` (estado local `useState`, `defaultOpen` opcional). Sem pílula/degradê/vidro.
As prévias `altherium-viva` e `ficha-viva` ganharam `?palette=` (e a Altherium `?tema=claro`) para a conferência.

## Altherium (a 840 px)
| Aba | Antes | Depois | O que mudou |
|---|---|---|---|
| Triunfos (Berserker, 0 escolhidos) | 4841 | **976** | "Disponíveis" (44 cartões) atrás de "Escolher triunfos · 44 disponíveis"; "Seus triunfos" e "Recentes" ficam à vista |
| Triunfos (Pilar) | 5436 | **1187** | 4 faixas de combinações recolhidas (cabeçalho com leque + "N triunfos"), "Regras das cartas" recolhida; "Recentes", modo de cartas e baralho à vista |
| Triunfos (Runaskin) | 1509 | 1509 | já curta: 3 triunfos da trilha + runas do jogador, tudo de uso em jogo |
| Equipamento | 1822 | **1630** | Anatomia compacta: cada zona em 2 linhas (nome · DB · peça / Extra e Dano), bonecos de 180 px; encaixe por `container query` (vale para a janela de 520 px, que antes empilhava boneco/zonas/boneco com ~120 px de vazio) |

Arquivos: `AltheriumTriumphsPanel.tsx`, `AltheriumPilarTriumphs.tsx` (só apresentação: wrappers/ordem), `AltheriumSheet.css`.

## DaggerHeart (a 840 px)
| Aba | Antes | Depois | O que mudou |
|---|---|---|---|
| Ficha | 2395 | **1791** | Colunas reequilibradas. Esquerda (vida e recursos): Dano e Saúde, Esperança, Experiência, Marcadores, Ouro, Armas de Reserva. Direita (equipamento e habilidades): Armas Ativas, Armadura Ativa, Inventário, Habilidade de Classe. As 2 armas de reserva ficam lado a lado (`.dh-reserve`). A subclasse (Primordialista) na Habilidade de Classe passa a vir fechada (`<details>` já existente; a Herança já vinha fechada); os textos da classe continuam abertos |
| Personagem | 2076 | **1424** | Perguntas de Origem e Vínculos lado a lado (`.dh-pair`, 1 coluna abaixo de 640 px e na janela estreita); "Ideias de Experiência" (lista de consulta) e as descrições de herança/comunidade recolhidas em `<details class="dh-sub">` |

Arquivos: `DhSheetMain.tsx` (só reordem dos blocos), `DhPersonTab.tsx`, `DaggerheartSheet.css`.

## D&D (a 840 px)
| Aba | Antes | Depois | O que mudou |
|---|---|---|---|
| Características | 1981 | **1408** | As 3 anotações (Traços raciais, de antecedente, de classe) viram um bloco "Traços e anotações": recolhido quando vazias, aberto se alguma tiver texto (`defaultOpen`); cartões de "Para usar" em 3 colunas (mín. 230 px) em vez de 2. Cada característica já era linha com prévia que abre ao clicar (isso não mudou) |
| Personagem, Atributos e Perícias, Combate, Magias | 1686 / 1660 / 1646 / 1475 | iguais | Não mexi: o grid 2×2 alinha as linhas, então encurtar um cartão sem mexer no vizinho não ganha altura, e o conteúdo é o que se usa jogando (classes e níveis, perícias, ataques, espaços). Só dá para ganhar com recolher "Regras de PV" + "Abrigo dos Fiéis" + a faixa de adicionar proficiência, cerca de 110 px |

Arquivos: `DndCaracteristicasTab.tsx`, `DndFeaturesPanel.css`. Teste ajustado: `render.test.tsx` (Características) esperava os 3 títulos das anotações no HTML estático; agora
as anotações vêm recolhidas por padrão, então o teste confere "Traços e anotações".

## Verificado
- Medidas finais: `scratchpad/redesign/abas-longas/final-840.txt` (mesmo método). Capturas 840 e 390 × escuro/claro/C em `scratchpad/redesign/abas-longas/`
  (`alt-triunfos*`, `alt-triunfos-pilar*`, `alt-equip*`, `dh-ficha*`, `dh-pers*`, `dnd-carac*`, mais `inter_*` com os blocos abertos). Olhei Berserker (claro), Pilar (escuro, fechado e aberto), Runaskin, Equipamento (840 e 520), DH Ficha (C) e Personagem (claro), D&D Características (claro) e Equipamento 390 (claro).
- Teclado: Enter no botão abre/fecha, `aria-expanded` muda, foco visível (conferido com Playwright). Sem `pageerror` novo; os avisos de WebSocket são o Supabase falso das prévias.
- `cortes.cjs` a 840 e 520: nada cortado a mais que antes (só os casos já conhecidos). Sem rolagem horizontal a 390.
- `npx tsc --noEmit -p .` limpo; `npx vitest run` 138 arquivos, 1764 passando (1 pulado); `npm run build` passou. Nada em dice3d/dice/collection mexido. Nada commitado.

## Pendente / não encurtado
- Altherium Equipamento 1630 (meta era recolher o navegador de itens, que não existe: "Adicionar item" já é janela). A parte fixa da ficha tem ~700 px; sobra a anatomia (agora ~420) e "Meus itens", ambos de uso em jogo.
- Altherium Ficha 1696, Combate 1182, Lore 1348: fora do pedido. Runaskin Triunfos 1509 (só 3 triunfos da trilha + runas do jogador).
- D&D Personagem, Atributos e Perícias, Combate, Magias: ver tabela acima.
