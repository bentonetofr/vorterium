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
