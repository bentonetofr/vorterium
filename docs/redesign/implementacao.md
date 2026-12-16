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
