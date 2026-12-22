# Proposta de repaginação — Vorterium (versão final)

Agente 1 (pesquisa de design). Data: 12/12/2026.
Base: `docs/redesign/pesquisa.md` (fase 1), `docs/redesign/analise.md` (analista) e
`docs/redesign/proposta-revisao.md` (revisão do analista). Esta é a versão que o designer (3) segue.
O que mudou por causa da revisão está marcado com **[rev N]** no texto, e a seção 12 lista os 9 pontos um a um.

## 0. Decisão em uma frase

**Direção A, "Noite e Ouro": evoluir a identidade, não trocar.** Ficam o azul-noite com um dourado, Fraunces +
Figtree, o cavaleiro, o losango com o fio dourado e o grão do fundo. Muda a execução: tokens recalibrados
(sobretudo o tema claro e o alto contraste), um sistema único de botão, aba, raio e tamanho de letra, e as
features passando a obedecer aos tokens em vez de cravar cor. **Nada de dado novo, rota nova ou consulta nova
ao banco**: a repaginação só reorganiza o que cada tela já carrega.

Confiança: **alta** na direção (o analista aprovou sem ressalva), **média para alta** nos valores. A validação
por injeção de tokens cobriu 1440 px e, depois da revisão, também 390, 820 e 844 (seção 2.4). Mas ela é um
teste por cima: no `index.css` os tokens não terão a força de seletor extra da injeção, e cor cravada continua
vencendo. Tem que ser conferido depois da etapa 1 **[rev 7]**.

---

## 1. Princípios (valem para toda tela)

1. **Um dourado, e ele quer dizer algo:** ação principal, item ativo, foco e o nome da campanha.
2. **No escuro, a elevação vem da luminosidade.** No claro, o que sobe fica mais claro e ganha sombra quente baixa.
3. **No máximo 2 níveis de caixa.** Painel e, dentro dele, linhas, divisórias e espaço.
4. **Estado nunca só por cor.** Sempre ícone ou palavra junto (WCAG 1.4.1).
5. **Caixa alta só no rótulo de seção de painel** (12 px, 600, espaçamento 0,06em, `--text-muted`).
6. **Sem vidro, sem brilho, sem pílula em botão ou selo, sem degradê em botão.** Regras do dono.
7. **Feature não crava cor.** Cada uma declara tokens locais derivados dos globais (seção 6).
8. **Texto sobre imagem** (capa da campanha, arte da Wiki, arte da escolha de sistema): sempre sobre um véu
   escuro fixo (`rgba(7,12,24,.72)` na faixa do texto) e em cor clara fixa (`#f3eee2`), **nos dois temas**.
   Uma foto não muda com o tema. A validação a 390 px no claro mostrou o nome da campanha em dourado escuro
   sobre a capa, ilegível.
9. **Movimento da feature é da feature.** Ao migrar estilos, `transform`, `animation` e `transition` das
   classes de jogo (`DndMotion.css`, `TdaMotion.css`, `AltheriumMotion.css`, `CritWolf.css`, dados) ficam como
   estão. Só cor, borda, raio, letra e espaçamento mudam **[rev 4]**.
10. **Mudança só de apresentação.** Reordenar JSX e trocar classe pode. Mudar consulta, estado ou rota não pode.
    Ao reordenar, nenhum componente com estado vivo pode desmontar: mover os irmãos, sem trocar `key`
    (ex.: `ScreenPanel` com transmissão ativa) **[rev 2]**.

---

## 2. Tokens finais

Os nomes são os de `src/index.css` e `refine.css`. Tokens novos estão marcados com **(novo)**.

### 2.1 Cor — tema escuro (`:root`)

| Token | Valor | Uso |
|---|---|---|
| `--bg-void` | `#070c18` | poço: campo, palco, fundo atrás de tudo |
| `--bg-base` | `#0b1222` | página |
| `--bg-surface` | `#111a2e` | painel, cartão, barra lateral |
| `--bg-elevated` | `#17223a` | cabeçalho de painel, linha selecionada, hover de cartão, aba ativa |
| `--bg-overlay` | `#1e2b46` | menu, popover, modal, janela flutuante, HUD do Vortable |
| `--bg-bright` | `#283754` | botão pressionado, trilho de barra (PV), chip ligado |
| `--border-dim` | `rgba(196,208,240,0.08)` | divisória interna |
| `--border-base` | `rgba(196,208,240,0.16)` | borda de painel e cartão |
| `--border-bright` | `rgba(196,208,240,0.50)` | borda de campo e de componente (3:1 ou mais) |
| `--text-primary` | `#e7eaf3` | texto, títulos e corpo de texto longo |
| `--text-secondary` | `#b5bdd0` | apoio |
| `--text-muted` | `#97a1b8` | rótulo, metadado (texto curto) |
| `--text-inverse` | `#231503` | texto sobre dourado |
| `--accent` | `#e8b04a` | dourado cheio: pressionado, chip ligado, barra do item ativo |
| `--accent-bright` | `#f5cd7e` | dourado como texto **e** fundo do botão primário |
| `--accent-dim` | `#b98a32` | filete, ornamento (não é texto) |
| `--accent-glow` | `rgba(245,205,126,0.12)` | tinta de item ativo (sem brilho) |
| `--accent-hover` **(novo)** | `#f8d896` | hover do primário |
| `--accent-2` **(novo)** | `#5bbfae` verdete | "sua vez", jogador online |
| `--accent-3` **(novo)** | `#e9846a` lacre | marca do mestre (segredo, "só você vê"), Medo na DH |
| `--gilded` / `--gilded-bright` | `rgba(232,176,74,0.40)` / `rgba(232,176,74,1)` | borda dourada |
| `--success` | `#84c98f` | |
| `--warning` | `#f0a35a` | laranja, longe do dourado |
| `--danger` / `--danger-bright` | `#f4867e` / `#f79a92` | |
| `--info` **(novo)** | `#86b6f2` | |

### 2.2 Cor — tema claro (`[data-theme="light"]`)

| Token | Valor | Token | Valor |
|---|---|---|---|
| `--bg-void` | `#e7e0cf` | `--text-primary` | `#1c1810` |
| `--bg-base` | `#f3eee2` | `--text-secondary` | `#463d2f` |
| `--bg-surface` | `#f9f6ee` | `--text-muted` | `#665b48` |
| `--bg-elevated` | `#fffdf8` | `--text-inverse` | `#fffaf0` |
| `--bg-overlay` | `#ffffff` | `--accent` | `#845600` |
| `--bg-bright` | `#e9e2d1` | `--accent-bright` | `#7a4f00` |
| `--border-dim` | `rgba(74,58,30,0.12)` | `--accent-dim` | `#9c6f22` |
| `--border-base` | `rgba(74,58,30,0.22)` | `--accent-glow` | `rgba(132,86,0,0.10)` |
| `--border-bright` | `rgba(74,58,30,0.62)` | `--accent-hover` | `#6a4400` |
| `--gilded` | `rgba(132,86,0,0.32)` | `--accent-2` | `#1d6e64` |
| `--gilded-bright` | `rgba(132,86,0,0.80)` | `--accent-3` | `#a8432a` |
| `--success` | `#2e6b39` | `--warning` | `#94500a` |
| `--danger` / `--danger-bright` | `#b02a22` / `#8f1f19` | `--info` | `#22569f` |

**Pares obrigatórios:** dourado como texto = `--accent-bright` (escuro 10,5–13,0:1; claro 5,4–7,1:1).
Texto sobre dourado = `--text-inverse` (escuro 9,1–12,9:1; claro 6,1–8,3:1).
**Quem pinta fundo de `--accent`/`--accent-bright` escreve em `--text-inverse`**, nunca em cor cravada.

### 2.3 Acabamento (`refine.css`)

| Token | Escuro | Claro |
|---|---|---|
| `--tint-active` | `rgba(245,205,126,0.11)` | `rgba(132,86,0,0.10)` |
| `--tint-hover` | `rgba(196,208,240,0.06)` | `rgba(74,58,30,0.06)` |
| `--glass-bg` | `var(--bg-surface)` (sólido) | `var(--bg-surface)` |
| `--glass-blur` | `none` | `none` |
| `--shadow-card` | `0 1px 2px rgba(0,0,0,.28)` | `0 1px 2px rgba(60,40,5,.08), 0 8px 24px -14px rgba(60,40,5,.25)` |
| `--shadow-float` | `0 16px 40px -12px rgba(0,0,0,.65), 0 2px 6px rgba(0,0,0,.3)` | `0 16px 36px -14px rgba(60,40,5,.35), 0 2px 6px rgba(60,40,5,.1)` |
| `--shadow-glow` | `none` (o nome fica) | `none` |
| `--surface-sheen`, `--hairline-gold` | manter | manter |

### 2.4 Validação nas telas reais

Injetei só os tokens (2.1 a 2.3 e os raios de 4.1) por cima das prévias reais, sem tocar no código.
Capturas em `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/validacao/`. Scripts: `valida.cjs`
(1440) e `valida2.cjs` (390, 820 e 844), com os tokens em `tokens-A.css`, todos na mesma pasta.

| Tela | Só com tokens |
|---|---|
| `casca-campanhas` claro 1440/820/390 | primário legível, título e "MESTRE" legíveis, cartões acima do fundo. Continua ruim: o verde "ATIVA" cravado e o cabeçalho que quebra a 820 (é layout, etapa 3) |
| `casca-campanha` claro 390 | **pior que antes** no nome da campanha sobre a capa (dourado escuro sobre a foto). Resolve com o princípio 8, já na etapa 1 |
| `casca-campanha`/`-campanhas` escuro 1440/844 | quase igual ao atual, de propósito; somem o vidro e o brilho |
| `wiki` claro 1440/390 | a casca fica certa. Os cartões sem capa continuam pastel sobre pastel até a etapa 6 (cores em TS) |
| `cenas` claro 1440 | certo, salvo o verde "PRONTA" cravado |
| `sessao-abas` claro 1440/390, escuro 820 | painel certo. Continuam ruins o "Pedir teste" amarelo, as pílulas azul-marinho e o segmentado; **o selo "VISÍVEL" regrediu** (pílula verde sem texto) → corrigido na etapa 1 (seção 9) **[rev 7]** |
| `ficha-viva` (D&D) escuro/claro 1440, claro 844 | não muda (paleta própria `--dsb-*`), o que preserva a identidade até o dono decidir |
| `landing` claro 390/1440, `login` claro 1440 | certos: "Entrar" em dourado escuro com creme (antes 3,2:1) |

Não cobri: ficha DH em janela no claro, Mesa, Vortable, 820 no claro das fichas. Por isso a etapa 1 termina com
o `captura.cjs depois` **completo** (254 capturas), e não com uma lista curta **[rev 7]**.

### 2.5 Cores das categorias da Wiki (sai a paleta Tailwind 400)

Aprovadas pelo analista. Todas passam de 4,5:1 sobre `--bg-surface`; o glifo de cada categoria cumpre o
"não só por cor".

| Categoria | Nome | Escuro (triplo) | Contraste | Claro (triplo) | Contraste |
|---|---|---|---|---|---|
| personagem | ouro | `224, 182, 118` | 9,18 | `121, 82, 0` | 6,44 |
| evento | lacre | `245, 167, 153` | 8,98 | `138, 67, 56` | 6,61 |
| divindade | vinho-rosa | `237, 165, 198` | 8,92 | `131, 65, 99` | 6,70 |
| organizacao | ametista | `199, 176, 242` | 9,02 | `100, 76, 138` | 6,61 |
| local | céu | `142, 195, 249` | 9,35 | `41, 94, 144` | 6,28 |
| povo | petróleo | `111, 206, 228` | 9,60 | `0, 104, 126` | 5,93 |
| item | verdete | `115, 210, 192` | 9,67 | `0, 108, 93` | 5,89 |
| sessao | musgo | `157, 205, 147` | 9,57 | `58, 104, 48` | 6,07 |
| criatura | oliva | `193, 195, 122` | 9,38 | `95, 95, 6` | 6,22 |
| conceito | ardósia | `182, 190, 203` | 9,26 | `84, 91, 102` | 6,34 |

**Aplicação:**
- Tokens **(novos)** `--cat-<id>` com o triplo, em `:root`, `[data-theme="light"]` e no alto contraste (2.8).
- Em `wikiPure.ts`, `color: 'var(--cat-personagem)'` etc. O `--kind` vale em 20 lugares (Wiki, Grafo, editor,
  Cenas, Genealogia, **Quadro** `BoardItemView.tsx:163`) e `rgba(var(--kind), a)` continua funcionando.
- Exceção: `CastSection.tsx:107` (`fill` em atributo SVG) vira `style={{ fill: … }}`.
- Genealogia (`genealogyPure.ts`, `categoryInfo`): mesmo tratamento; conferir `genealogy.test.ts`.
- Cartão sem capa: letra em `rgb(var(--kind))` cheio sobre `--bg-elevated`.

### 2.6 Tipografia

- Famílias: Fraunces (`--font-display`) e Figtree (`--font-body`/`--font-label`), com `'Vt Emoji Mono'` na frente.
  `--font-mono` continua Figtree; números com a classe **(nova)** `.num` (`tabular-nums`).
- Escala (nomes atuais + um token novo), **sempre em `rem`**:

| Token | 100% | 130% | Uso |
|---|---|---|---|
| `--text-xs` | 12 px | 15,6 px | piso: rótulo de seção, metadado, legenda |
| `--text-ui` **(novo)** | 13 px | 16,9 px | controle denso: aba nível 2, chip, botão pequeno |
| `--text-sm` | 14 px | 18,2 px | interface densa, aba nível 1, piso de valor de ficha |
| `--text-md` | 16 px | 20,8 px | corpo |
| `--text-lg` | 18 px | 23,4 px | corpo editorial, nome em cartão |
| `--text-xl` | 20 px | 26 px | título de painel |
| `--text-2xl` | 24 px | 31,2 px | título de seção; título de página no celular |
| `--text-3xl` | 30 px | 39 px | título de página |
| `--text-4xl` | 36 px | 46,8 px | nome da campanha, número grande de ficha |
| `--text-5xl` | 48 px | 62,4 px | landing, número herói |

- **Escala do usuário [rev 5].** Configurações tem `TEXT_SCALES = [90, 100, 115, 130]` (`settingsStore.ts:20`),
  que muda o `font-size` do `<html>`. Hoje os 1.133 tamanhos em px ignoram isso. Convertidos para tokens em `rem`,
  passam a acompanhar, e isso é o certo para acessibilidade. Consequência: **todo critério de pronto que envolve
  letra inclui uma captura a 130%**. No Playwright: `document.documentElement.style.fontSize = '20.8px'` depois do load.
  Onde o espaço não comporta 130%, **o texto auxiliar cede, a letra não encolhe**: rótulo curto com o nome inteiro em
  `title` + `aria-label`, ou ícone sem rótulo com `aria-label` e dica.
- **Piso: nada abaixo de 12 px (a 100%).** Exceções fechadas:
  1. **Selo numérico de contador** (o "3" do ☰), até 3 caracteres, peso 700: mínimo 11 px.
  2. **Desenho que acompanha o zoom** (fora da regra): mapa do Vortable, rótulos da Genealogia, do Cronos, do Grafo e
     do Quadro. São desenho em tela que escala; o piso vale para a interface em volta deles **[rev 5]**.
  3. **Conteúdo formatado pelo usuário** (fora da regra): tamanhos que a pessoa escolhe no Caderno (`NoteFormatBar.tsx`),
     papéis dos Documentos (`paperStyles.ts`), notas e textos do Quadro **[rev 5]**.
  4. **Arte** (fora da regra): texturas dos dados 3D, Livro e Torre (pixel art).
  5. **Faixa de 7 números da ficha D&D com o celular deitado** (≤ 900 px de largura): a letra fica em 12 px, mas os
     rótulos longos viram curtos ("Perc. passiva", "Desloc.", "Proficiência" → "Profic.") com o nome inteiro em
     `title`/`aria-label`. Se ainda quebrar a 130%, a faixa passa a 4 + 3 colunas **[rev 5]**.
  6. **Barra ao vivo do Vortable** (`.live-tool`, que já vaza a 820 e 844): letra de 12 px mantida; abaixo de 900 px
     os botões ficam só com ícone (`aria-label` + dica) e o que não couber vai para um "⋯" da barra **[rev 5]**.
  7. **Doca do celular a 115–130%:** os rótulos somem e ficam os ícones com `aria-label`.
  8. **Cartões de rolagem dos outros** (`DhWatch`, `DndRolls`), pequenos de propósito: ficam em 12 px e mostram menos
     (nome + total; o detalhe abre ao tocar), em vez de encolher a letra.
- **Mapa de conversão** dos tamanhos cravados: `< 12,5 px → --text-xs` · `12,5–13,5 → --text-ui` ·
  `13,5–15 → --text-sm` · `15–17 → --text-md` · `17–19 → --text-lg` · `19–22 → --text-xl` · `22–27 → --text-2xl` ·
  `27–33 → --text-3xl` · `33–42 → --text-4xl` · `> 42 → --text-5xl`. Não se aplica às exceções 2 a 4.
- Ritmo: altura de linha 1,5 na interface, 1,65 no editorial, 1,2 nos títulos; editorial com `max-width: 68ch`.
- **Título de página:** Fraunces 600, `--text-3xl` (`--text-2xl` no celular), `--text-primary`, com o losango + fio
  dourado. **O único título dourado é o nome da campanha.**

### 2.7 Espaço, alvo, camada e movimento

- `--space-*`: manter. 16 px entre blocos de um painel, 24 px entre painéis, 40–48 px entre seções.
- **(novos)** `--hit-min: 32px` e `--hit-touch: 44px` (`pointer: coarse`, em `touch.css`, que já garante 40 px; sobe para 44).
- **(novos)** `--z-sticky 10`, `--z-dock 40`, `--z-fab 50`, `--z-popover 60`, `--z-window 65`, `--z-modal 70`, `--z-toast 80`.
- **Movimento [rev 7]:** `--motion-fast 120ms`, `--motion-base 200ms`, `--motion-slow 320ms`.
  Regra amarrada ao JSX: **a animação de saída nunca é mais longa que o `exitMs`** do `<Presence>` que a controla
  (padrão 200; `dialogs.tsx` 220; `Select.tsx` 150; `Collapse` `COLLAPSE_EXIT_MS`). Se ficar mais longa, a saída é
  cortada. Se ficar bem mais curta, sobra um instante parado; então a saída usa `--motion-base` (200) onde o `exitMs`
  é 200 ou mais, e `--motion-fast` (120) no `Select`. `--motion-slow` só em entrada.
- **Dois "reduzir movimento" [rev 7]:**
  - `prefers-reduced-motion` do sistema (blocos do `motion.css`): passa de "zera tudo" para fade curto de 120 ms,
    sem deslocamento nem escala.
  - Opção própria `data-reduce-motion="on"` das Configurações (`a11y.css:7-16`, com `!important`): **não muda**,
    continua zerando tudo. A pessoa pediu isso explicitamente.
  - Nos dois casos os dados continuam aparecendo (decisão do patch 2.46).

### 2.8 Alto contraste (`a11y.css`) **[rev 6]**

O modo alto contraste (`:root[data-high-contrast="on"]`, `a11y.css:22-40`) redefine texto, borda e dourado.
Os tokens novos precisam de valor ali, ou o modo fica pela metade. Meta e resultado: 7:1 (AAA) ou mais no pior fundo, em todos os tokens.
Fundos iguais aos do tema. A tabela traz o valor final de cada token no modo (texto e borda iguais aos de hoje; dourado do claro escurece para `#5a3a00`):

**Alto contraste — tema escuro** (meta: 7:1, AAA, no pior fundo)

| Token | Valor | Pior razão | Melhor razão |
|---|---|---|---|
| `--text-primary` | `#ffffff` | 11.90 | 19.54 |
| `--text-secondary` | `#f4ead9` | 9.98 | 16.39 |
| `--text-muted` | `#d9cbb6` | 7.46 | 12.25 |
| `--accent-bright` | `#ffd48a` | 8.52 | 13.99 |
| `--accent` | `#f2bf5e` | 7.02 | 11.53 |
| `--accent-hover` | `#ffe2ad` | 9.48 | 15.57 |
| `--accent-2` | `#86e3d2` | 7.89 | 12.96 |
| `--accent-3` | `#ffbaa6` | 7.27 | 11.93 |
| `--success` | `#a8e6b0` | 8.28 | 13.59 |
| `--warning` | `#ffc28a` | 7.56 | 12.41 |
| `--danger` | `#ffb6b0` | 7.12 | 11.70 |
| `--info` | `#b0d2ff` | 7.65 | 12.57 |

**Alto contraste — tema claro** (meta: 7:1, AAA, no pior fundo)

| Token | Valor | Pior razão | Melhor razão |
|---|---|---|---|
| `--text-primary` | `#000000` | 15.96 | 21.00 |
| `--text-secondary` | `#1c1204` | 14.03 | 18.46 |
| `--text-muted` | `#3a2c14` | 10.30 | 13.55 |
| `--accent-bright` | `#5a3a00` | 7.82 | 10.29 |
| `--accent` | `#5e3d00` | 7.45 | 9.80 |
| `--accent-hover` | `#4a2f00` | 9.40 | 12.37 |
| `--accent-2` | `#0c4a42` | 7.70 | 10.13 |
| `--accent-3` | `#7a2a14` | 7.36 | 9.68 |
| `--success` | `#1b4a24` | 7.78 | 10.24 |
| `--warning` | `#5e3200` | 8.26 | 10.87 |
| `--danger` | `#7e1a14` | 7.80 | 10.27 |
| `--info` | `#143a70` | 8.54 | 11.24 |

Texto do botão HC escuro #231503 s/ #ffd48a: 12.74 · HC claro #ffffff s/ #5a3a00: 10.29

`--cat-*` no alto contraste (pior caso 7,1:1):
- escuro: personagem `242, 206, 153` · evento `255, 193, 181` · divindade `254, 191, 220` ·
  organizacao `220, 201, 255` · local `173, 217, 255` · povo `149, 226, 245` · item `152, 230, 214` ·
  sessao `185, 226, 176` · criatura `215, 217, 156` · conceito `205, 213, 226`;
- claro: personagem `92, 59, 0` · evento `106, 45, 36` · divindade `100, 44, 73` · organizacao `74, 54, 107` ·
  local `21, 68, 112` · povo `0, 77, 96` · item `0, 81, 68` · sessao `37, 78, 28` · criatura `70, 70, 0` ·
  conceito `60, 67, 77`.

As outras opções das Configurações continuam e precisam ser conferidas por etapa:
- **Texto espaçado** (`data-roomy-text`): a etapa 3 confere se a doca e as abas não cortam.
- **Foco forte** (`data-strong-focus`, contorno amarelo `#ffd54a` + sombra): fica como está; vence o anel normal (4.2).
- **Sem efeitos** (`data-no-effects`): fica.

Script dos valores: `.../pesquisa/hc.js` e `hccat.js`.

---

## 3. Contraste final (tema escuro e claro, Direção A)

Razão WCAG 2.x; em subscrito, o Lc do APCA (só referência). Mínimo: 4,5 para texto, acento e estado; 3 para
`accent-dim` e `border-bright`. **Nenhum par fica abaixo do mínimo em nenhum fundo.**
Script: `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/contraste.js` (`node contraste.js A`) e `extras.js`.

**Fundos × texto — tema escuro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#e7eaf3` | 16.25 <sub>Lc 94</sub> | 15.54 <sub>Lc 94</sub> | 14.42 <sub>Lc 93</sub> | 13.16 <sub>Lc 92</sub> | 11.73 <sub>Lc 90</sub> | 9.89 <sub>Lc 87</sub> |
| texto-secondary `#b5bdd0` | 10.38 <sub>Lc 67</sub> | 9.93 <sub>Lc 66</sub> | 9.21 <sub>Lc 65</sub> | 8.41 <sub>Lc 64</sub> | 7.49 <sub>Lc 63</sub> | 6.32 <sub>Lc 60</sub> |
| texto-muted `#97a1b8` | 7.54 <sub>Lc 51</sub> | 7.21 <sub>Lc 51</sub> | 6.69 <sub>Lc 50</sub> | 6.11 <sub>Lc 49</sub> | 5.44 <sub>Lc 47</sub> | 4.59 <sub>Lc 44</sub> |
| acento-accent `#e8b04a` | 9.99 <sub>Lc 65</sub> | 9.56 <sub>Lc 64</sub> | 8.87 <sub>Lc 64</sub> | 8.10 <sub>Lc 62</sub> | 7.21 <sub>Lc 61</sub> | 6.09 <sub>Lc 58</sub> |
| acento-bright `#f5cd7e` | 12.95 <sub>Lc 79</sub> | 12.38 <sub>Lc 79</sub> | 11.49 <sub>Lc 78</sub> | 10.49 <sub>Lc 77</sub> | 9.34 <sub>Lc 75</sub> | 7.89 <sub>Lc 72</sub> |
| acento-dim `#b98a32` | 6.27 <sub>Lc 44</sub> | 6.00 <sub>Lc 43</sub> | 5.57 <sub>Lc 42</sub> | 5.08 <sub>Lc 41</sub> | 4.53 <sub>Lc 40</sub> | 3.82 <sub>Lc 37</sub> |
| accent-2 (verdete) `#5bbfae` | 8.85 <sub>Lc 59</sub> | 8.46 <sub>Lc 58</sub> | 7.85 <sub>Lc 57</sub> | 7.17 <sub>Lc 56</sub> | 6.38 <sub>Lc 55</sub> | 5.39 <sub>Lc 52</sub> |
| accent-3 (lacre) `#e9846a` | 7.42 <sub>Lc 51</sub> | 7.09 <sub>Lc 50</sub> | 6.58 <sub>Lc 49</sub> | 6.01 <sub>Lc 48</sub> | 5.35 <sub>Lc 47</sub> | 4.52 <sub>Lc 44</sub> |
| success `#84c98f` | 9.99 <sub>Lc 65</sub> | 9.55 <sub>Lc 64</sub> | 8.86 <sub>Lc 63</sub> | 8.09 <sub>Lc 62</sub> | 7.21 <sub>Lc 61</sub> | 6.08 <sub>Lc 58</sub> |
| warning `#f0a35a` | 9.39 <sub>Lc 62</sub> | 8.98 <sub>Lc 61</sub> | 8.33 <sub>Lc 60</sub> | 7.61 <sub>Lc 59</sub> | 6.78 <sub>Lc 58</sub> | 5.72 <sub>Lc 55</sub> |
| danger `#f4867e` | 7.96 <sub>Lc 54</sub> | 7.61 <sub>Lc 53</sub> | 7.07 <sub>Lc 53</sub> | 6.45 <sub>Lc 52</sub> | 5.75 <sub>Lc 50</sub> | 4.85 <sub>Lc 47</sub> |
| info `#86b6f2` | 9.29 <sub>Lc 61</sub> | 8.89 <sub>Lc 61</sub> | 8.25 <sub>Lc 60</sub> | 7.53 <sub>Lc 59</sub> | 6.71 <sub>Lc 57</sub> | 5.66 <sub>Lc 54</sub> |
| borda-bright `rgba(196,208,240,0.50)` | 3.84 <sub>Lc 26</sub> | 3.84 <sub>Lc 27</sub> | 3.77 <sub>Lc 28</sub> | 3.64 <sub>Lc 29</sub> | 3.46 <sub>Lc 30</sub> | 3.17 <sub>Lc 29</sub> |
| borda-base `rgba(196,208,240,0.16)` | 1.38 <sub>Lc 0</sub> | 1.42 <sub>Lc 0</sub> | 1.46 <sub>Lc 0</sub> | 1.48 <sub>Lc 0</sub> | 1.48 <sub>Lc 0</sub> | 1.45 <sub>Lc 0</sub> |

Texto do botão `#231503` sobre acento `#e8b04a`: **9.10** (Lc 65); sobre acento-bright `#f5cd7e`: **11.79**

Luminância relativa dos fundos (×100): void 0.37 · base 0.62 · surface 1.06 · elevated 1.63 · overlay 2.45 · bright 3.82

**Fundos × texto — tema claro**

| Par | void | base | surface | elevated | overlay | bright |
|---|---|---|---|---|---|---|
| texto-primary `#1c1810` | 13.44 <sub>Lc 86</sub> | 15.27 <sub>Lc 95</sub> | 16.37 <sub>Lc 99</sub> | 17.40 <sub>Lc 103</sub> | 17.68 <sub>Lc 104</sub> | 13.70 <sub>Lc 88</sub> |
| texto-secondary `#463d2f` | 8.11 <sub>Lc 77</sub> | 9.21 <sub>Lc 85</sub> | 9.88 <sub>Lc 89</sub> | 10.49 <sub>Lc 94</sub> | 10.67 <sub>Lc 95</sub> | 8.26 <sub>Lc 78</sub> |
| texto-muted `#665b48` | 5.06 <sub>Lc 65</sub> | 5.75 <sub>Lc 73</sub> | 6.16 <sub>Lc 78</sub> | 6.55 <sub>Lc 82</sub> | 6.66 <sub>Lc 83</sub> | 5.16 <sub>Lc 66</sub> |
| acento-accent `#845600` | 4.82 <sub>Lc 63</sub> | 5.48 <sub>Lc 71</sub> | 5.87 <sub>Lc 76</sub> | 6.24 <sub>Lc 80</sub> | 6.34 <sub>Lc 81</sub> | 4.91 <sub>Lc 64</sub> |
| acento-bright `#7a4f00` | 5.42 <sub>Lc 66</sub> | 6.16 <sub>Lc 74</sub> | 6.60 <sub>Lc 79</sub> | 7.01 <sub>Lc 83</sub> | 7.13 <sub>Lc 84</sub> | 5.52 <sub>Lc 68</sub> |
| acento-dim `#9c6f22` | 3.39 <sub>Lc 53</sub> | 3.85 <sub>Lc 61</sub> | 4.13 <sub>Lc 65</sub> | 4.39 <sub>Lc 70</sub> | 4.46 <sub>Lc 71</sub> | 3.45 <sub>Lc 54</sub> |
| accent-2 (verdete) `#1d6e64` | 4.60 <sub>Lc 62</sub> | 5.23 <sub>Lc 70</sub> | 5.61 <sub>Lc 75</sub> | 5.96 <sub>Lc 79</sub> | 6.06 <sub>Lc 80</sub> | 4.69 <sub>Lc 63</sub> |
| accent-3 (lacre) `#a8432a` | 4.56 <sub>Lc 61</sub> | 5.18 <sub>Lc 69</sub> | 5.55 <sub>Lc 74</sub> | 5.90 <sub>Lc 78</sub> | 6.00 <sub>Lc 79</sub> | 4.65 <sub>Lc 62</sub> |
| success `#2e6b39` | 4.87 <sub>Lc 64</sub> | 5.53 <sub>Lc 72</sub> | 5.93 <sub>Lc 76</sub> | 6.30 <sub>Lc 80</sub> | 6.41 <sub>Lc 82</sub> | 4.96 <sub>Lc 65</sub> |
| warning `#94500a` | 4.68 <sub>Lc 62</sub> | 5.32 <sub>Lc 70</sub> | 5.70 <sub>Lc 75</sub> | 6.06 <sub>Lc 79</sub> | 6.16 <sub>Lc 80</sub> | 4.77 <sub>Lc 63</sub> |
| danger `#b02a22` | 4.99 <sub>Lc 63</sub> | 5.67 <sub>Lc 71</sub> | 6.08 <sub>Lc 76</sub> | 6.45 <sub>Lc 80</sub> | 6.56 <sub>Lc 81</sub> | 5.08 <sub>Lc 64</sub> |
| info `#22569f` | 5.50 <sub>Lc 67</sub> | 6.26 <sub>Lc 75</sub> | 6.71 <sub>Lc 79</sub> | 7.12 <sub>Lc 84</sub> | 7.24 <sub>Lc 85</sub> | 5.61 <sub>Lc 68</sub> |
| borda-bright `rgba(74,58,30,0.62)` | 3.24 <sub>Lc 51</sub> | 3.45 <sub>Lc 57</sub> | 3.54 <sub>Lc 60</sub> | 3.62 <sub>Lc 63</sub> | 3.64 <sub>Lc 64</sub> | 3.27 <sub>Lc 52</sub> |
| borda-base `rgba(74,58,30,0.22)` | 1.45 <sub>Lc 18</sub> | 1.46 <sub>Lc 20</sub> | 1.47 <sub>Lc 21</sub> | 1.48 <sub>Lc 23</sub> | 1.48 <sub>Lc 23</sub> | 1.44 <sub>Lc 18</sub> |

Texto do botão `#fffaf0` sobre acento `#845600`: **6.09** (Lc 83); sobre acento-bright `#7a4f00`: **6.85**

Luminância relativa dos fundos (×100): void 74.81 · base 85.69 · surface 92.22 · elevated 98.29 · overlay 100.00 · bright 76.32
pares de texto/acento/status abaixo do mínimo (fundos todos): 0

**Pares de componente — tema escuro**

| Par | Cores | Razão | Mín |
|---|---|---|---|
| texto do primário | `#231503` / `#f5cd7e` | 11.79 | 4.5 |
| texto do primário (hover) | `#231503` / `#f8d896` | 12.93 | 4.5 |
| texto do primário (pressionado = --accent) | `#231503` / `#e8b04a` | 9.10 | 4.5 |
| texto do perigo cheio | `#231503` / `#f4867e` | 7.25 | 4.5 |
| anel de foco vs base | `#f5cd7e` / `#0b1222` | 12.38 | 3 |
| anel de foco vs botão primário (sombra interna) | `#0b1222` / `#f5cd7e` | 12.38 | 3 |
| texto de aba ativa (accent-bright) s/ elevated | `#f5cd7e` / `#17223a` | 10.49 | 4.5 |
| texto de aba inativa (secondary) s/ surface | `#b5bdd0` / `#111a2e` | 9.21 | 4.5 |

**Pares de componente — tema claro**

| Par | Cores | Razão | Mín |
|---|---|---|---|
| texto do primário | `#fffaf0` / `#7a4f00` | 6.85 | 4.5 |
| texto do primário (hover) | `#fffaf0` / `#6a4400` | 8.27 | 4.5 |
| texto do primário (pressionado = --accent) | `#fffaf0` / `#845600` | 6.09 | 4.5 |
| texto do perigo cheio | `#fffaf0` / `#b02a22` | 6.31 | 4.5 |
| anel de foco vs base | `#7a4f00` / `#f3eee2` | 6.16 | 3 |
| anel de foco vs botão primário (sombra interna clara) | `#fffaf0` / `#7a4f00` | 6.85 | 3 |
| texto de aba ativa (accent-bright) s/ elevated | `#7a4f00` / `#fffdf8` | 7.01 | 4.5 |
| texto de aba inativa (secondary) s/ surface | `#463d2f` / `#f9f6ee` | 9.88 | 4.5 |

Observação APCA: no escuro, `--text-secondary` fica em Lc ~65 e `--text-muted` em Lc ~50. Corpo de texto longo usa
`--text-primary`; o muted fica para texto curto.

---

## 4. Regras de componente

### 4.1 Raios (de 62 valores para 5; aprovado)

| Token | Valor | Onde |
|---|---|---|
| `--radius-sm` | 3 px | chip, selo, campo pequeno, barra de progresso, dica, caixa de trilha |
| `--radius-md` | 6 px | **botão (teto)**, campo, aba, item de menu, botão de HUD |
| `--radius-lg` | 10 px | cartão, painel, trilho de abas, toast |
| `--radius-xl` | 14 px | modal, folha de baixo, janela flutuante |
| `--radius-round` **(novo)** | 50% | avatar, FAB, ponto de status |

Conversão: `0 → 0` · `1–4 px → sm` · `5–8 → md` · `9–12 → lg` · `13–24 → xl` · `50% → round` · `999px` → `md`/`sm`
em botão e selo, `round` em avatar. Continuam pílula só o trilho do interruptor, a alça de rolagem e o polegar do slider.

### 4.2 Botões **[rev 4]**

**A. Botões de interface: 4 variantes, 3 tamanhos, 1 forma**

| Classe | Aparência | Quando |
|---|---|---|
| `.btn-primary` | fundo `--accent-bright`, texto `--text-inverse` | uma ação principal por área visível |
| `.btn-ghost` (= secundário; o nome fica pelos 578 usos) | transparente, borda `--border-base`, texto `--text-primary` | ações comuns |
| `.btn-quiet` **(nova)** | sem borda e sem fundo, texto `--text-secondary` | barra de ferramentas, ação de linha, "Cancelar" |
| `.btn-danger` (+ `.btn--solid` **(novo)** só no diálogo destrutivo) | borda e texto `--danger`; o sólido: fundo `--danger`, texto `--text-inverse` | apagar, sair |

Aliases `.primary-button`, `.secondary-button` e `.danger-button` continuam.
Tamanhos: `.btn-sm` 32 px / `--text-ui` · padrão 40 px / `--text-sm` · `.btn-lg` **(novo)** 48 px / `--text-md`.
Com `pointer: coarse`, todos ficam com no mínimo 44 px.
Forma: `.btn-icon` **(nova)**, quadrado, raio `md` (`round` só nos FABs), `aria-label` obrigatório.

**B. Categorias de jogo (não viram `.btn-ghost`)**

| Categoria | Famílias | Regra |
|---|---|---|
| **Dado** | `.die-btn` (`index.css`), `.quick-roll-btn`, `.dice-roll-btn` (`DiceRollerPanel.css`, `DndDiceWindow.css`), botões 1d2…1d100 do cartão de dados | mantêm a classe. Forma: raio `md`, `.num`, ícone do dado + número, alvo de 44 px no toque. Cor: fundo `--bg-elevated`, borda `--border-base`; escolhido = `--tint-active` + borda `--gilded-bright`. |
| **Rolagem pela ficha** | `.dsh-rollbtn` (`DndBook.css`, `DndMotion.css`), botões de atributo e perícia das fichas | mantêm a classe, os estados `is-crit`/`is-fail` e **toda a animação**. A cor vem de `--sheet-accent` (repouso), `--roll-crit` (`--success`) e `--roll-fail` (`--danger`). Sai o degradê de `.dsh-rollbtn.is-crit` (único em botão no site) e entra cor chapada + a palavra "Crítico!". |
| **HUD do Vortable** (controle sobre o mapa) | `.vt-btn` (`EngineMobile.css`), `.mode-btn` (`ModeButton.css`), `.scene-btn` (`SceneBar.css`), `.char-btn` (`CharacterStudio.css`), `.editor-bar__btn`, `.live-tool` | variante **(nova)** `.btn-hud`: **opaca** (`--bg-overlay` + borda `--border-bright` + `--shadow-float`), raio `md`, 44 px no toque, ligado = `aria-pressed` com borda `--accent` e texto `--accent-bright`. Botão transparente some sobre o mapa. |
| **Alternar** | `.live-btn` (`SessionLiveBadge.css`, abrir/fechar sessão), olho de visibilidade (`.npc-card__eye`, Esconder/Mostrar da DH) | `aria-pressed`. Ligado: fundo `--bg-bright` + texto `--text-primary` + ícone que muda (olho aberto/fechado). Pode ser `.btn-ghost` ou `.btn-icon`, mas sempre com `aria-pressed`. |
| **Contador e trilha** | `.tda-stepper__btn`, `.td-stepper__btn` (+/−), `.tda-track__box`, caixas de PV/Fadiga/Esperança da DH, espaços de magia, `.alth-badge--btn` | contador: `.btn-icon .btn-sm` (44 px no toque, como o `touch.css` já garante). Caixa de trilha: componente **(novo)** `.track-box`, quadrado de 20 px (alvo de 32/44 px com área invisível), raio `sm`, borda `--border-bright`, marcada = cheia na cor do recurso + traço diagonal (não só cor). |
| **Segmentado** | `.cfg-seg__btn` (`role="radio"`), Lista/Mapa, Grade/Lista, Adversários/Ambientes | `.seg` (4.4), não `.btn`. |
| **Fora do sistema** | `.lb-btn`, `.lb-btn--gold`, botões da Torre | **Livro e Torre ficam como estão** (pixel art). A versão 1 mandava `.lb-btn--gold` virar primário; isso caiu. |

**Estados (todas as categorias):** padrão · hover · pressionado (primário → `--accent`; os outros → `--bg-bright`;
sem `translateY`) · foco (anel de 2 px `--accent-bright`, afastamento de 2 px, mais `box-shadow: 0 0 0 2px var(--bg-base)`;
com "foco forte" vale o amarelo do `a11y.css`) · desabilitado (`opacity .45`, `not-allowed`) · carregando (`aria-busy`,
spinner, largura mantida) · ligado (`aria-pressed`).

**Implementação:** `.btn` lê `--btn-bg`, `--btn-fg`, `--btn-bd` e `--btn-h`; cada variante só redefine esses tokens.
Família que precisa de cor própria redefine `--btn-bg` na raiz dela, não a regra inteira.

**Mapa das famílias de interface** (as de jogo estão no quadro B):

| Hoje | Vira |
|---|---|
| `*--primary`, `*--gold`, `*--main`, `*--accent` em botão de interface (`.dsh-chip--primary`, `.alth-act--primary`, `.tda-btn--primary`, `.editor-bar__btn--primary` fora do mapa, `.dimp__go--primary`, `.dsp-btn--primary`, `.dh-gold`, `.dhq-btn--primary`, `.ace-btn--primary`, `.lore-btn--primary`, `.td-btn--primary`, `.dip-btn--primary`, `.dfp-btn--primary`, `btn--primary`/`btn--gold` em JSX) | `.btn .btn-primary` |
| "Pedir teste" (pintado com cor de aviso) | `.btn .btn-primary` |
| "Transmitir tela" (`.tl-*`) | `.btn .btn-primary .btn-lg` |
| "Automatizar" da D&D | `.btn .btn-primary` com `--btn-bg: var(--sheet-accent)` |
| `*--danger`, `.is-danger`, `.wiki-delete`, `*-remove`, `.dlg--danger`, `.world__menu-danger` | `.btn .btn-danger` (no diálogo: `+ .btn--solid`) |
| família de interface sem modificador (`.ace-btn`, `.lore-btn`, `.dip-btn`, `.mesa-btn`, `.td-btn`, `.tda-btn`, `.dsp-btn`, `.dhq-btn`…) | `.btn .btn-ghost` |
| ações em texto dentro de cartão ("Renomear", "Apagar" de Cenas) | `.btn .btn-quiet .btn-sm` / `.btn .btn-danger .btn-sm` |
| pílulas da DH (Duplicar/Apagar), Notebook, Documents, Genealogia | `.btn-ghost .btn-sm` / `.btn-danger .btn-sm`, raio `md` |

Migrar = pôr as classes globais no JSX e apagar do CSS da feature **só** fundo, cor, borda, raio, letra e padding.
`transform`, `animation`, `transition` de movimento e layout ficam (princípio 9).

### 4.3 Abas: pintura no `refine.css`, mecânica no `motion.css` **[rev 3]**

**Divisão de responsabilidade:**

| Onde | O quê | Quem pode mexer |
|---|---|---|
| `refine.css`, seção "Abas" | **pintura**: fundo do trilho, borda, raio, letra, cor, padding, altura, aba ativa **com e sem** indicador, o fio dourado | só aqui |
| `motion.css` | **mecânica**: `.campaign-tabs { position: relative }` (193), `[data-scrolls] { margin: 0 var(--tabs-arrow-slot) }` (197), `.tabs-more` (posição, transição), `[data-dragging]` (215-217), `> .campaign-tab { position: relative; z-index: 1 }` (221), `:has(> .tab-indicator) > .campaign-tab--active { background: transparent }` (222), `.tab-indicator` (posição absoluta) e `--ready` (transições) | só aqui |
| `TabIndicator.tsx` | escreve inline `transform`, `width`, `height` e `opacity` do `.tab-indicator`; posiciona as setas com `ARROW_SLOT = 34` | não mudar a lógica |
| CSS de feature (`CampaignPages.css`, `SessionTablePanel.css`, fichas) | **só layout do contêiner** (`align-self`, `max-width`, margem externa) | — |

**Regras duras:**
1. **Nenhum CSS** põe `transform`, `width`, `height` ou `opacity` em `.tab-indicator`. Pintura dele (fundo, raio,
   sombra) vai para o `refine.css`.
2. O fio dourado (`.tab-indicator::after`, hoje um `linear-gradient` em `motion.css:238`) passa a ser **cor chapada**
   `--accent` e vai para o `refine.css`.
3. **Aba ativa sem `TabIndicator`** (as ~30 barras que migram e não montam o destaque, como Cenas, Configurações e DH):
   `refine.css` pinta `.campaign-tab--active` com fundo `--bg-elevated` + traço inferior de 2 px `--accent` + texto
   `--accent-bright`. A regra do `motion.css:222` zera esse fundo só onde há indicador.
4. **Setas amarradas ao TS:** novo token `--tabs-arrow-slot: 34px` no `motion.css`, usado na margem de
   `[data-scrolls]`; `ARROW_SLOT` passa a ser `export` em `TabIndicator.tsx`, com comentário nos dois lados.
   Um teste em vitest lê o `motion.css` e falha se `--tabs-arrow-slot` for diferente de `ARROW_SLOT`.
   Largura da seta (30 px) e respiro (4 px) somam o slot.
5. **Vazamento de 4 px a 390 px** (`sessao-abas`, `ficha-viva`, `medicao-antes.txt`): a seta da direita é posta em
   `offsetLeft + offsetWidth + 4` e, com 30 px de largura, termina exatamente na borda da vaga. O vazamento vem do pai,
   que não recorta o que passa da borda. Correção: `overflow-x: clip` no contêiner das abas (`.session-table`, a raiz
   de cada ficha), que **não** cria contexto de rolagem e não corta as setas, porque elas ficam dentro da vaga.
   Se o `medir.cjs` ainda acusar vazamento, a alternativa é trocar o `+ 4` por `+ (ARROW_SLOT - 30)` no TS.
   Critério: `medir.cjs` sem vazamento a 390 nas duas telas.

**A aparência:**

| | Nível 1 `.campaign-tabs` (sub-abas da Sessão, abas da Cena, abas das fichas) | Nível 2 `.campaign-tabs--compact` **(novo)** (abas dentro de painel ou janela) |
|---|---|---|
| Trilho | `--bg-void` a 70%, borda `--border-dim`, raio `lg`, padding 4 px | igual, padding 3 px |
| Aba | Figtree 600, `--text-sm`, caixa normal, `letter-spacing: 0`, altura 40 px (44 no toque), padding 0 16 px | `--text-ui`, 32 px (44 no toque), padding 0 12 px |
| Inativa | `--text-secondary`; hover `--tint-hover` | igual |
| Ativa | indicador (ou fundo, se não houver indicador) `--bg-elevated` + fio de 2 px `--accent` + texto `--accent-bright` | igual |

**Celular: sempre uma linha que rola**, com `scroll-snap-type: x proximity`, setas e aba ativa à vista
(`TabVisible.tsx`). Somem a grade de 2 linhas e os 10 px.

**Teste de guarda** (entra **no fim da etapa 2**, depois que as regras de aba das fichas saírem, ver seção 9):
lê todos os `.css` e falha se um arquivo que não seja `refine.css` declarar `font-size`, `letter-spacing`,
`text-transform`, `color` ou `background` num seletor com `.campaign-tab`. O `motion.css` fica liberado só para as
propriedades mecânicas: `position`, `z-index`, `margin`, `cursor`, `pointer-events`, `user-select` e `transition`,
mais o `background: transparent` da linha 222.

### 4.4 Outros componentes

- **Campo:** fundo `--bg-void`, borda `--border-bright` (3:1), raio `md`, 40 px (44 no toque), 16 px de letra no
  celular. Foco: borda `--accent-bright` + anel `--accent-glow`. Erro: borda `--danger` + mensagem com ícone.
  Rótulo em cima, `--text-sm` 600, caixa normal.
- **Select:** sempre `shared/components/Select`; os 47 nativos migram.
- **Cartão:** `--bg-surface`, borda `--border-base`, raio `lg`, padding 16 px; clicável inteiro; ações secundárias
  no "⋯". Sem rodapé-botão de largura total.
- **Painel:** cabeçalho (título Fraunces `--text-xl`, contexto opcional, até 2 ações + "⋯") separado por `--border-dim`.
  Corpo sem cartão com borda dentro.
- **Menu "⋯"** (entra na etapa 2 **[rev 7]**): componente global único (o primeiro a existir é o do Quadro e o
  `world__menu`; padronizar num `shared/components/Menu` com a classe `.menu`). `--bg-overlay`, raio `lg`, item de
  36 px (44 no toque), `--text-sm`, ícone de 16 px, item perigoso em `--danger`, setas e Esc pelo teclado
  (`role="menu"`). **Selo herdado:** se um item do menu tiver novidade (chat privado, documento novo), o selo
  aparece também no botão que abre o menu.
- **Segmentado** `.seg` **(novo)**: trilho `--bg-void`, item ligado `--bg-elevated` + texto `--text-primary` + traço de
  2 px `--accent`. Sem fundo dourado cheio.
- **Chip de filtro** `.chip` **(novo)**: raio `sm`, borda `--border-base`, `--text-ui`, **com a contagem** ("Locais 2");
  ligado: borda `--gilded-bright` + `--tint-active`.
- **Selo** `.badge`: raio `sm`, `--text-xs`, caixa normal; estado = ícone + palavra (os verdes cravados "ATIVA",
  "Ao vivo" e "PRONTA" passam a `--success`).
- **Modal:** `--bg-overlay`, raio `xl`, `--shadow-float`, véu sem desfoque (`rgba(4,7,16,.66)`; no claro
  `rgba(40,30,15,.35)`). Os 6 `confirm()/alert()` viram `dialogs`.
- **Lista:** linha de 48 px (40 no compacto), divisória `--border-dim`, selecionada = `--tint-active` + barra de 3 px `--accent`.
- **Tabela:** rótulo de seção no cabeçalho, números `.num` à direita, sem zebra.
- **Toast/aviso:** um molde (`FabToasts`): `--bg-overlay`, raio `lg`, borda esquerda de 3 px na cor do tipo.
- **Vazio / erro / sem permissão:** ícone de linha + frase concreta + uma ação; sem moldura tracejada dentro de painel.
- **Carregando:** cavaleiro só em carga de página; esqueleto dentro de painel.
- **Janela flutuante** (`shared/components/floating`, `Floating.css` com 37 hex) **[rev 6]**: `--bg-overlay`, raio `xl`,
  `--shadow-float`, barra de título 36 px com `.btn-icon .btn-sm`, tokens locais `--fw-*`.
  A doca de janelas `.fwdock` ("Cascata / Lado a lado / Fechar todas", `FloatingProvider.tsx:88`) fica embaixo, ao
  centro, `--bg-overlay` + `.btn-quiet .btn-sm`.

### 4.5 Fundo e textura

Manter o grão atual. Acrescentar só na camada do `body` uma grade de pontos de 24 px a 3% e, no cabeçalho da área da
campanha, um arco fino de astrolábio em `--accent-dim` a 10%. Ambos em SVG inline. No claro, opacidade pela metade.

---

## 5. Estrutura nova das telas principais

### 5.1 Lista de campanhas

1. Cabeçalho padrão + "Criar campanha" (primário) e "Arquivadas (2)" (quiet).
2. "Continuar de onde parou" (já existe: `rememberCampaign`/`CampaignsResume.tsx`), cartão largo.
3. "Como mestre" / "Como jogador": cartões com capa, nome, meta em texto, estado com ícone e "⋯" (Convidar, Arquivar).
   Sai o "✉" solto. Sem capa = brasão do sistema em `--accent-dim`.
4. **Cabeçalho entre 601 e 900 px:** empilha em ≤ 900 px num lugar só (`CampaignPages.css`):
   `.page__header { flex-direction: column; align-items: stretch }` e ações com `flex-wrap: wrap`. Sai a regra ≤900 do
   `refine.css` (`width: 100%` + `nowrap`). Critério: sem vazamento a 820 e 844 (`medir.cjs`).

### 5.2 Visão geral da campanha **[rev 2]**

**Regra: só os dados que o `CampaignOverviewPanel.tsx` já carrega**, que são: membros e quantos estão online, total
de episódios, **próxima sessão**, as fichas (inclusive a minha), a iniciativa, e o estado ao vivo da Mesa e da
transmissão. Nada além disso.

Cabeçalho (`CampaignAreaLayout.tsx`): capa + nome em `--accent-bright` sobre `--bg-base` (no celular, o nome sobre a
capa segue o princípio 8), uma linha de meta em texto ("Altherium · Você é o mestre · ● Ativa"). A etiqueta de papel com
`style` inline vira classe.

Corpo (8/4 no computador, 1 coluna no celular):
1. **Painel principal, largura toda: estado da sessão.** Ao vivo: "◉ Sessão aberta · 3 de 5 na mesa" (online/total, que
   já existem) + "Entrar na Mesa" (primário lg, navegação simples para a Sessão). Fechada: "Próxima sessão: sáb 14/12,
   20h" (próxima sessão, que já existe) ou "Nenhuma sessão marcada". **Abrir e fechar a sessão reaproveita o
   `SessionLiveBadge`** (mesmo componente, com a classe `.live-btn` de alternar), sem lógica nova. Se houver combate,
   uma linha "Combate em andamento · vez de Fulano" (iniciativa, que já existe).
2. Coluna 8: **Minha ficha** (jogador: nome, PV, "Abrir ficha") ou **Fichas da mesa** (mestre: lista curta das fichas
   com PV); depois **Episódios** ("22 episódios" + "Ver episódios").
3. Coluna 4: **Descrição** (texto sem caixa extra) e **Membros** (avatares, "3 online agora", "Ver membros").
4. Saem os três cartões de contador com "resumo da seção".

**Depois, se o dono quiser** (pede consulta nova, fora desta rodada): "aberta há 40 min", pendências (convites, fichas
esperando, pedidos de teste), resumo do último episódio, atividade recente.

### 5.3 Sessão

**Sub-abas:** a ordem continua; regra de 4.3; no celular uma linha que rola, 14 px, 44 px de altura.

**Mesa (`VortableMesa.tsx`), nova ordem [rev 2]:**
1. **Barra do Vortable** (compacta, no topo): "Vortable" + estado + "Entrar no Vortable" (primário lg).
2. **Palco da transmissão logo abaixo, sem nada entre os dois**, quando há transmissão ao vivo. Mestre: "Transmitir
   tela" (primário) + palco 16:9 com `max-height: 56vh` + `<details>` "Como mandar o som junto".
3. **Sem transmissão e com o Vortable bloqueado:** **uma linha de estado só** no lugar dos dois vazios ("O mestre ainda
   não abriu o Vortable nem está transmitindo"). Sem transmissão e com o Vortable liberado: a barra + uma linha
   "Sem transmissão agora".
4. **Artes recentes** por último.
- **Reordenar sem desmontar:** mover os irmãos em volta do `ScreenPanel` sem trocar a `key` nem o pai dele. Se uma
  transmissão estiver ativa, ela não pode cair na troca. Critério: transmitir, trocar de sub-aba e voltar, e a
  transmissão continua.
- `Transmissao.css`: `--tl-*` derivados dos globais (`--tl-accent: var(--accent-bright)`, `--tl-font: var(--font-body)`);
  o palco do vídeo pode ficar `#05070d`. Saem o `#0a66f0` e a pilha `-apple-system…Roboto`.

**Ficha(s) do mestre DH [rev 2]:** um painel, sem cartão dentro de cartão:
- ações: Pedir teste (primário), Novo adversário e Nova ficha de NPC (ghost);
- "Jogadores": lista de linhas (inicial, nome, classe · nível, PV/Fadiga/Esperança em `.num`); clicar abre a janela;
- "Adversários e ambientes": `.seg` + linhas com **o olho de Esconder/Mostrar visível na linha** (`.btn-icon`,
  `aria-pressed`, "Visível aos jogadores"/"Escondido"). **Duplicar e Apagar** vão para o "⋯";
- "NPCs": mesma lista, com o olho visível;
- a dica em caixa alta vira texto normal `--text-sm` muted, uma vez.

**Atividade:** `.chip` com contagem nos filtros e vazio com orientação. **Iniciativa:** vazio de 4.4; em combate,
tabela com a vez marcada por barra `--accent-2` + "Vez de". **Livro:** um "Ampliar" só (sai o do cabeçalho; os dois
chamam `setExpanded(true)`, `RulebookPanel.tsx:100/109`).

### 5.4 Ficha

Cabeçalho (retrato, nome, classe · nível, no máximo um primário) → faixa de números (`.num`; rótulos curtos ≤ 900 px,
exceção 5 de 2.6) → PV → abas nível 1 → painéis de no máximo 2 níveis. No celular, abas numa linha; painéis em 1 coluna.

### 5.5 Wiki, Lore e preparação

- **Wiki:** cabeçalho → barra (busca, Tags, Ordem, `.seg` Grade/Lista) → `.chip` **com contagem** (no celular, uma linha
  que rola, com "Todos" fixo) → grade.
- **Página da Wiki e Lore:** escala editorial (`--text-lg`, `--text-primary`, 68ch), lateral de fatos embaixo no celular.
- **Cenas:** `repeat(auto-fill, minmax(280px, 1fr))`, selo de estado com ícone, `Select`, "⋯". Cena aberta:
  `.scene-editor__side` embaixo em ≤ 900 px; critério: sem vazamento a 390.
- **Membros [rev 2]:** **Presença (quem está online) continua no alto**, sozinha na faixa de cima. Depois Jogadores e
  Mestre. "Convidar" no cabeçalho, abrindo o convite por link e o "Adicionar jogador" num painel. Ordem do JSX em
  `CampaignMembersPanel.tsx` (`members-top-grid` fica só com a presença).
- **Calendário:** o ano não fica sob a seta. **Genealogia:** linha em `--accent-dim`.

---

## 6. Tema claro sem duplicar CSS: tokens locais por feature

Hoje 20 de 136 arquivos têm regra de claro. Cada feature passa a pintar só com tokens locais derivados dos globais.
O bloco de claro da feature, se existir, só redefine tokens.

```css
/* Ficha DaggerHeart — tokens locais. Toda cor do arquivo usa só estes. */
.dh-sheet, .dhq, .dhd, .dh-gm {
  --dh-ink: var(--text-primary);   --dh-ink-2: var(--text-secondary); --dh-label: var(--text-muted);
  --dh-paper: var(--bg-surface);   --dh-panel: var(--bg-elevated);    --dh-field: var(--bg-void);
  --dh-line: var(--border-base);   --dh-line-2: var(--border-bright);
  --dh-gold: var(--accent-bright); --dh-on-gold: var(--text-inverse);
  --dh-hope: var(--accent);        --dh-fear: var(--accent-3);
  --dh-hp: var(--danger);          --dh-stress: var(--warning);       --dh-ok: var(--success);
  --dh-shield: color-mix(in oklab, var(--bg-elevated) 82%, var(--accent) 18%);
  --dh-tint: color-mix(in srgb, var(--accent) 12%, transparent);
}
[data-theme="light"] :is(.dh-sheet, .dhq, .dhd, .dh-gm) { --dh-shield: color-mix(in oklab, var(--bg-elevated) 88%, var(--accent) 12%); }
```

Regras:
1. Dentro do arquivo, zero hex e zero `rgba` de cor (sombra → `--shadow-*`).
2. Tinta com `color-mix(in srgb, var(--token) N%, transparent)`, no lugar dos 144 `rgba(255,193,116,…)`.
3. No máximo **um** bloco `[data-theme="light"]` por arquivo, só com tokens locais.
4. O prefixo do token é o prefixo da feature. Os que já existem (`--dhq-*`, `--tl-*`, `--dsb-*`, `--tda-*`) só passam
   a apontar para os globais.
5. Os cartões de rolagem (DndRolls, DhWatch, DhCheck, DhDiceCard, AltheriumDiceCard) usam um conjunto comum
   **(novo)** em `refine.css`: `--roll-bg`, `--roll-ink`, `--roll-crit`, `--roll-fail`, `--roll-hope`, `--roll-fear`.
   Crítico e falha sempre com a palavra.
6. **Critério de pronto por feature:** `_claro_` e `_escuro_` a 390, 844 e 1440, **e a 130%**, sem texto invisível;
   contraste de texto ≥ 4,5 (axe no QA).

---

## 7. Fichas com identidade própria

Tokens comuns **(novos)**: `--sheet-accent`, `--sheet-font-title`, `--sheet-font-label` e `--sheet-frame`.
O padrão é o do site.

**Alinhar em todas:** piso de 12/14 px (com 130%); abas pela regra 4.3; botões de interface por 4.2-A; rolagem por
4.2-B (com o movimento intacto); 2 níveis de caixa; claro por tokens locais; AA nos dois temas; `.num`; estado com palavra.

| Ficha | Preservar | Mudar |
|---|---|---|
| **D&D** (o dono decide) | proposta: Cinzel nos títulos e no nome, vermelho como `--sheet-accent`, moldura dupla creme, escudo da CA, animações de `DndMotion.css` | EB Garamond em versalete de ~9 px → Figtree `--text-xs`; abas em versalete → 4.3; faixa de números com rótulos curtos ≤ 900 px; "Automatizar" é o único primário do cabeçalho |
| **DaggerHeart** | escudos de Evasão/Armadura, caixas de PV/Fadiga (`.track-box`), cores de Esperança e Medo | paleta cravada → `--dh-*` (volta a funcionar no claro); 4 níveis de caixa → 2; perícias dos atributos numa segunda linha em `--text-xs` ou como dica; "CONHECIMENTO" sem corte |
| **Altherium** | fontes do site (`--font-rune`, `--font-quill`), painéis, quadro, `AltheriumMotion.css` | 44 hex e tamanhos < 12; os 53 `color: var(--accent-bright)` já passam com os tokens |
| **Terra Devastada / TDA** | caligrafia (`Reenie Beanie`) só nas anotações manuscritas (o dono decide), `TdaMotion.css` | `Barlow Condensed` → Figtree; steppers e trilha por 4.2-B |
| **Genérica** **[rev 6]** (`SheetPanel.css`) | nada específico | é a base das outras e tem 13 `!important` (o máximo do site): tirar os `!important`, vencendo pela ordem e pelo seletor; tokens locais `--sheet-*` |
| **Vampiro** **[rev 6]** (`VampiroSheet.css`, 367 linhas, 28 hex) | as bolinhas de atributo (trilha) | hex → tokens locais `--vamp-*`; bolinhas por `.track-box` redonda (exceção de raio: `round`); abas por 4.3 |
| **Livro/Torre** | tudo (pixel art) | nada nesta rodada |
| **Cartão de dados** | — | EB Garamond → Figtree; 1d2…1d100 como "Dado" (4.2-B); exemplos em 12 px `--text-muted` |

---

## 8. Casca, celular e flutuantes

### 8.1 Barra lateral **[rev 2]**

Seções da campanha em 4 grupos **que começam abertos** e lembram o estado (`localStorage`, por pessoa):
- **Jogar:** Visão geral, Sessão, Membros.
- **Mundo:** Wiki, Cenas*, Grafo, Genealogia, Calendário, Cronos.
- **Registro:** Episódios, Notas, Quadro, Anotações dos jogadores*. Notas e Quadro são de todos; o "Escudo do mestre"
  do Quadro continua só do mestre por dentro.
- **Configurações** por último.

(*só o mestre; as *feature flags* continuam escondendo o que está desligado.)
Mudar a ordem de `CAMPAIGN_SECTIONS` muda também a ordem na busca (`searchIndex.ts`) e no "Continuar de onde
parou" (`CampaignsResume.tsx`). Não quebra nada, mas é preciso conferir.

### 8.2 Doca do celular **[rev 1, rev 2]**

- **Dentro de uma campanha:** Campanhas · Sessão · Wiki · **Ferramentas** (o ☰ com selo, que entra na doca) · Mais.
  Sem Wiki (flag desligada), esse item vira Episódios. Campanhas e Mais ficam sempre na mesma posição.
  Sessão já abre na Ficha, então não há botão "Ficha" duplicado.
- **Fora de campanha:** Campanhas · Fichas · Atividade · Ferramentas · Mais (Perfil vai para "Mais").
- "Mais" abre uma folha de baixo com os grupos da barra lateral. "Ferramentas" abre a folha das ferramentas
  (Dados, Chat, Vortable, Documentos, painel do mestre, Caderno, notificações), com os selos.
- Rótulos em caixa normal, 12 px (somem a 115–130%), ativo com ícone e rótulo `--accent-bright` + `--tint-active`.
- **Celular deitado:** mesmo estilo (fim da caixa alta e do traço solto), 48 px, topo que some ao rolar, `safe-area`.
- **Topo do celular:** logo, busca e configurações. "Sair" vai para Mais/Perfil.
- Fora da área logada (sem doca), o ☰ continua flutuante, com `--fab-clearance: 72px` **(novo)** como
  `padding-bottom` e `scroll-padding-bottom`.

### 8.3 Botões flutuantes no computador: regra por papel **[rev 1]**

A versão 1 tinha um teto de 3, e ele escondia ferramentas do mestre no meio da sessão. A regra agora é por papel:

| Flutuante | Quem vê | Site (computador) | Dentro do Vortable (`VortableTools.tsx`) |
|---|---|---|---|
| `DiceFab` | todos | sempre visível | sempre visível |
| `ChatFab` (selo) | todos | sempre visível | sempre visível |
| `VortableFab` | mestre; jogador quando liberado | visível, **menos na aba Mesa** | **modo "sair" sempre visível** |
| **Mesa do mestre** **(novo agrupador)**: `DocumentsFab` + o painel do sistema (`AltheriumMasterFab` hoje) | só o mestre | **visível, a um clique** (fora do "⋯"); se só houver um item, é o próprio botão | Documentos visível para o mestre |
| `SheetFab` | quem tem ficha | — | **sempre visível** |
| `NotificationBell` | todos | vai para a **barra lateral**, ao lado do cartão da conta | **continua flutuante** (não há barra lateral lá) |
| `NotebookFab`, `GameDockSlot` (ícones dos joguinhos Livro/Torre), `ControlFab`, `OwnerToolsFab` | quem tem | no "⋯" (com selo herdado) | o Caderno no "⋯" |

Na prática: jogador com até 3 visíveis (Dados, Chat, Vortable quando liberado) + "⋯" se tiver Caderno ou joguinho;
mestre com Dados, Chat, Mesa do mestre e Vortable + "⋯"; o dono com o "⋯" dele.
**Correção da versão 1:** o `GameDockSlot` são os ícones dos joguinhos (`features/livro/GameDock.tsx`), e não a doca de
janelas. A doca de janelas é o `.fwdock` (4.4), que fica embaixo, ao centro, e não entra no agrupamento.
Implementação: agrupar em `PrivateLayout.tsx` e conferir `VortableTools.tsx`, sem mudar o que cada FAB faz.
Coluna de FABs do Vortable: mesmo molde (`.btn-icon` redondo 48 px, `--bg-overlay`, `--shadow-float`, selo `--danger`).

---

## 9. Plano de implementação (ordem final: 1 → 2 → 3 → 4 → 6 → 5 → 7)

Em toda etapa: `node captura.cjs depois <páginas>` (de dentro de `/home/user/vorterium`), comparação com `antes/`,
`medir.cjs` nas telas citadas, `npx tsc --noEmit -p .`, `npx vitest run` e `npx vite build`. Registro em
`implementacao.md`. Não renomear as classes da seção 7 da análise. "A 130%" = `fontSize: 20.8px` no `<html>`.

| # | Etapa | Arquivos | Impacto / risco | Pronto quando |
|---|---|---|---|---|
| **1** | **Tokens:** 2.1–2.3, 2.5 (`--cat-*` só os tokens), 2.6 (`--text-ui`, `.num`), 2.7, **2.8 alto contraste**, raios 4.1, `--accent-hover/2/3`, `--info`, `--fab-clearance`, `--tabs-arrow-slot`. Mais 2 correções pontuais para não regredir: **selo "VISÍVEL" da DH** (`DaggerheartSheet.css:450`: `.dh-gm__badge` com `color: var(--success)`, fundo `color-mix(in srgb, var(--success) 16%, transparent)`, `--text-xs`, raio `sm`, caixa normal) e **texto sobre capa** (princípio 8, no cabeçalho da campanha no celular) | `index.css`, `refine.css` (tokens), `motion.css` (durações + `--tabs-arrow-slot`), `a11y.css`, `DaggerheartSheet.css` (só a linha 450), `CampaignPages.css` (só o título sobre a capa) | muito alto / baixo | `captura.cjs depois` **completo**; nenhuma tela pior que em `antes/` (as melhorias esperadas estão em 2.4); `contraste.js A` e `hc.js` sem ✗; selo "Visível" legível em `sessao-abas_claro_*` e `dh-mestre_claro_1440`; nome da campanha legível em `casca-campanha_claro_390` |
| **2** | **Componentes globais:** `.btn` (4.2 A e B: `.btn-quiet`, `.btn--solid`, `.btn-lg`, `.btn-icon`, `.btn-hud`, `.track-box`, `aria-pressed`), campo, foco, `.badge`, `.chip`, `.seg`, **Menu "⋯"** (`shared/components/Menu`), título de página, caixa alta nas classes globais. **Abas (4.3) por inteiro:** pintura no `refine.css`, mecânica no `motion.css`, `ARROW_SLOT` exportado + teste, `overflow-x: clip` contra o vazamento, uma linha no celular, e **tirar só as regras de aba** dos arquivos de ficha (`AltheriumSheet.css:555/1673`, `DndSheet.css:1301`, `TerraDevastadaSheet.css:238/593`, `TerraDevastadaAdaptadaSheet.css:304/787`, `SessionTablePanel.css:19-50`, `CampaignPages.css:443`). **O teste de guarda entra no fim desta etapa** | `index.css`, `refine.css`, `motion.css`, `TabIndicator.tsx` (só `export`), `shared/components/Menu.tsx` (novo), os CSS de aba acima, teste novo `src/shared/theme/tabs.test.ts` | alto / médio | abas iguais em `sessao-sub-*`, `ficha-viva`, `ficha-abas`, `dh-ficha-janela`; `medir.cjs` sem vazamento a 390 em `sessao-abas` e `ficha-viva`; `TabIndicator.test.ts` e `tabScroll.test.ts` passando; teste de guarda passando; capturas também a 130% |
| **3** | **Casca:** cabeçalho de Campanhas ≤ 900, barra lateral em grupos (8.1), doca nova com Ferramentas dentro (8.2), deitado, "Sair", **flutuantes por papel (8.3)**, sino na barra lateral | `CampaignPages.css`, `refine.css`, `touch.css`, `PrivateLayout.tsx`, `VortableTools.tsx` (conferir), `campaignSections.ts` (ordem), `navigation.ts` | alto / médio | `medir.cjs` sem vazamento a 820, 844 e 390 em `casca-*`; nada coberto pelo ☰ em `casca-primeiros_390`, `casca-campanhas_390` e `casca-campanha_390`; mestre com Documentos a um clique; dentro do Vortable, o `SheetFab`, o sino e o "sair" visíveis (`vortable-interface_*`); doca a 130% e com texto espaçado sem corte |
| **4** | **Ordem dos painéis:** Mesa (5.3, sem desmontar o `ScreenPanel`) + `Transmissao.css`, Visão geral (5.2, só dados já carregados, `SessionLiveBadge`), Fichas do mestre DH (olho visível), Membros (presença no alto), Livro, Wiki (chips com contagem, linha no celular), Cenas e Cena aberta, `Select` | `VortableMesa.tsx`, `Transmissao.css`, `ScreenPanel*`, `CampaignOverviewPanel.tsx`, `CampaignAreaLayout.tsx`, `DhGmSection.tsx`, `CampaignMembersPanel.tsx`, `RulebookPanel.tsx`, `Wiki.css`, `Scenes.css` | alto / médio | "Entrar no Vortable" na primeira tela de `sessao-sub-mesa_*` a 1440 e 390; transmissão sobrevive à troca de sub-aba; `CampaignOverviewPanel` sem import nem chamada nova de serviço (conferir no diff); `cenas-aberta_escuro_390` sem vazamento |
| **6** | **Cores cravadas fora das fichas** (vem antes da 5): `wikiPure.ts` → `var(--cat-*)`, `CastSection.tsx` (`fill` em `style`), Genealogia, verdes "ATIVA/Ao vivo/PRONTA", azul da escolha de sistema, título sobre arte (princípio 8) | `wikiPure.ts`, `genealogyPure.ts`, `CastSection.tsx`, `SystemPickerModal.css`, CSS dos selos | médio / baixo | `wiki_claro_*` com letras legíveis; `sistemas_claro_1440` sem azul; `genealogy.test.ts` passando; alto contraste ligado com as categorias certas |
| **5** | **Fichas e rolagem, arquivo por arquivo** (seções 6 e 7): DH → cartões de rolagem → **Genérica** (`SheetPanel.css`, os `!important`) → Altherium → TD/TDA → **Vampiro** → D&D (depois do dono) | `DaggerheartSheet.css`, `DhDiceCard.css`, `DhWatch.css`, `DhCheck.css`, `DndRolls.css`, `SheetPanel.css`, `AltheriumSheet.css`, `AltheriumPlay.css`, `TerraDevastada*Sheet.css`, `VampiroSheet.css`, `DndSheet.css`, `DndBook.css` | alto / **alto** | por ficha: claro e escuro a 390, 844 e 1440 **e a 130%**, sem texto invisível; nenhum `font-size` < 12 nos arquivos tocados (fora das exceções de 2.6); animações de dado e de crítico intactas (`DndMotion`, `TdaMotion`, `AltheriumMotion`, `CritWolf`) |
| **7** | **Limpeza e cobertura** (seção 10): tamanhos e raios restantes, `backdrop-filter` literais, `transition: all`, z-index → `--z-*`, `outline: none` sem substituto, avisos → molde de toast, landing (CTA no deitado, texto dos sistemas), telas de 10.1 | todos | médio / baixo por arquivo | contagens do analista (4.2) caindo: 0 abaixo de 12 px fora das exceções, ≤ 6 valores de raio, 0 `backdrop-filter`, 0 hex fora dos arquivos de arte |

Por que 6 antes de 5: a etapa 6 é rápida, de baixo risco e muito visível. A 5 é a de maior risco e vai por último
antes da limpeza. Por que as regras de aba das fichas saem já na etapa 2: são poucas linhas e bem localizadas,
e sem isso o teste de guarda não passa.

---

## 10. Escopo: o que segue os tokens e o que fica de fora **[rev 6]**

### 10.1 Seguem tokens e componentes, sem mudar a estrutura (etapa 7, ou junto da etapa da feature)
- **Configurações** (`SettingsPanel.tsx`, `Settings.css`): `.seg` no lugar de `.cfg-seg__btn`, interruptor e campos por 4.4.
- **Quadro** (`Board.css`, `BoardPanel.tsx`): barra, menus de contexto (viram o Menu de 4.4) e zoom. Os rótulos que
  escalam com o zoom seguem a exceção 2 de 2.6. **As cores de nota escolhidas pelo usuário ficam fora desta rodada**:
  são dado salvo, e trocar a paleta (`boardGeometry.ts`/`boardService.ts`) deixaria notas antigas e novas com cores
  diferentes. Fica para o dono decidir.
- **Chat** (`CampaignChatPanel.css`), `NotificationPopup`, `ChatMessagePopup`, busca Ctrl K (`Search.css`).
- **Vortable fora do mapa:** `VortableTools` (coluna de FABs, 8.3), `SheetFab`, `VortablePip`, `CharacterStudio`,
  `WorldsPanel`, `DoorPrompt`, `EngineMobile`/`TouchControls` (HUD por 4.2-B). `src/vendor/` não se toca.
- **Janelas flutuantes** (`Floating.css`) e a doca `.fwdock` (4.4).
- **Páginas fora da campanha:** Minhas fichas, Perfil (`AvatarCropEditor`, `--ace-*`), Atividade global, Biblioteca
  (`LibraryPage.css`, sai o degradê de botão), Galeria, Meu bestiário, Novidades, Ajuda, Feedback, Mais, **Nova campanha**
  (`NewCampaign.css`), Convite, Sobre, Termos, Privacidade.
- **Momentos especiais** (Patch/BetaGift, `UnlockCard`, `LockedSkins`, `CritWolf`, QTE, conquista, `SessionEndPrompt`,
  `SessionOpenNotice`, `MesaLiveNotice`): **preservar a encenação** (animação, ilustração, ordem dos passos). Só cor,
  letra mínima e botões seguem o sistema. Mudar a encenação fica para o dono.
- **Modo observador / dono fantasma** (`ObserverGuard`): nada a fazer; ele só esconde peças, e as peças seguem os tokens.

### 10.2 Fora desta rodada
- Painel `/dev`; `src/vendor/`; texturas e cores em TS dos dados 3D; Livro e Torre; paleta das notas do Quadro;
  as fontes extras do `index.html` (depende da decisão sobre a ficha D&D); os dados novos da Visão geral (5.2, "depois").
- Prévia `testes/daggerheart.tsx` quebrada (falta `AuthProvider`): é com o agente principal. Até lá, a ficha DH se vê por
  `dh-ficha-janela_*`.

---

## 11. Pedidos para outros agentes

- **Designer (3):** seguir a seção 9 na ordem 1 → 2 → 3 → 4 → 6 → 5 → 7. Os valores da etapa 1 estão em
  `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/tokens-A.css` (com seletores reforçados só para a injeção;
  no `index.css` vão em `:root` e `[data-theme="light"]`). Depois da etapa 1, comparar com `pesquisa/validacao/` e
  com o `antes/` completo.
- **QA (4):** `pesquisa/contraste.js`, `hc.js` e o axe; capturas a 130%; alto contraste ligado; foco visível nos 76
  `outline: none`; transmissão que sobrevive à troca de sub-aba.
- **Agente principal / dono:** decidir (1) a ficha D&D (Cinzel + vermelho), (2) a caligrafia da TDA, (3) a paleta das notas
  do Quadro, (4) os dados novos da Visão geral; e consertar a prévia `daggerheart.tsx`.

---

## 12. O que mudou depois da revisão

| # | Ponto do analista | Decisão | Onde e por quê |
|---|---|---|---|
| 1 | Flutuantes por papel; ☰ dentro da doca; `GameDockSlot` ≠ `.fwdock`; sino, ficha e "sair" do Vortable preservados | **Aceito** | 8.2 e 8.3. O teto de 3 escondia Documentos e o painel do mestre Altherium, que são usados no meio da sessão. O `--fab-clearance` só resolvia o fim da página. O ☰ na doca nunca cobre conteúdo. A confusão entre `GameDockSlot` (joguinhos) e `.fwdock` (janelas) estava errada na versão 1. |
| 2 | Ordem dos painéis: palco logo abaixo do Vortable; Visão geral só com dados já carregados; Esconder/Mostrar fora do "⋯"; presença no alto de Membros; grupo "Mesa do mestre" errado; Sessão/Ficha duplicados na doca | **Aceito** | 5.2, 5.3, 5.5, 8.1 e 8.2. A Visão geral virou regra explícita (só dados do `CampaignOverviewPanel`, o resto marcado como "depois"), porque mudar dados viola as regras de ouro. "Mesa do mestre" virou **Registro** (Episódios, Notas, Quadro), como o analista sugeriu, já que Notas e Quadro são de todos. Os grupos começam abertos e lembram o estado. Na Mesa, quando não há transmissão e o Vortable está bloqueado, aparece uma linha de estado só. |
| 3 | Abas: pintura no `refine.css`, mecânica no `motion.css`; `ARROW_SLOT`; nada de `transform`/`width`/`opacity` no indicador; aba ativa sem indicador; fio sem degradê; vazamento de 4 px | **Aceito, com ajuste** | 4.3. **Ajuste:** em vez de só "manter iguais", criei `--tabs-arrow-slot` no CSS e um teste que compara com o `ARROW_SLOT` exportado, para a amarra ser verificada e não só comentada. Para o vazamento, a primeira opção é `overflow-x: clip` no contêiner (não mexe no TS); a alternativa no TS só se o `medir.cjs` ainda acusar. |
| 4 | Botões: categorias dado/rolagem (crítico/falha), HUD, contador/trilha/alternar; Livro fora; `transform`/`animation` ficam | **Aceito** | 4.2-B e princípio 9. Criei `.btn-hud` e `.track-box` como componentes novos (eram as duas lacunas reais). O Livro e a Torre saíram do mapa, e a contradição com a seção 7 foi resolvida a favor da preservação. |
| 5 | Piso de 12 px com a escala de 130%; exceções (faixa D&D deitada, barra ao vivo do Vortable, zoom, conteúdo do usuário) | **Aceito, com ajuste** | 2.6. **Ajuste:** a escala passa a ser critério de pronto em toda etapa que mexe com letra, e a regra geral é "o auxiliar cede, a letra não encolhe". A barra ao vivo do Vortable **não** ganhou letra menor: virou exceção de rótulo (só ícone ≤ 900 px), porque encolher letra numa barra usada em sessão longa vai contra o objetivo. Acrescentei a doca a 115–130% e os cartões de rolagem dos outros. |
| 6 | Cobertura: alto contraste, Genérica, Vampiro, Quadro, Chat, páginas de ferramentas, coluna do Vortable | **Aceito** | 2.8 (valores do alto contraste calculados, incluindo `--cat-*`), 7 (Genérica e Vampiro), 8.3 (coluna do Vortable), 10.1 e 10.2 (o resto, cada item com "segue os tokens" ou "fora desta rodada"). A paleta das notas do Quadro ficou fora porque é dado salvo pelo usuário. |
| 7 | Plano: etapa 2 depende da 5; validação só a 1440; selo "VISÍVEL" regrediu | **Aceito** | 9. A ordem virou 1 → 2 → 3 → 4 → 6 → 5 → 7. As regras de aba das fichas saem na etapa 2, junto com o teste de guarda, o Menu e o alternar. As sub-abas não aparecem mais duplicadas na etapa 3. Genérica e Vampiro entraram na etapa 5. A etapa 1 termina com `captura.cjs` completo e corrige o selo "VISÍVEL" e o texto sobre a capa. Também ampliei a validação para 390, 820 e 844 (2.4), e ela achou mais uma regressão (nome sobre a capa no claro a 390), já tratada no princípio 8. |
| 8 | Nomes e detalhes: "Registro", grupos abertos, doca sem duplicata, olho fora do "⋯", presença no alto, palco abaixo do Vortable | **Aceito** | Coberto nos itens 1 e 2 acima (8.1, 8.2, 5.3, 5.5). |
| 9 | Escopo das telas não citadas | **Aceito** | 10.1 e 10.2, uma linha por grupo de telas. |
| — | Movimento: conferir `exitMs`; dizer qual "reduzir" muda | **Aceito** | 2.7. A saída nunca é mais longa que o `exitMs`. Muda só o `prefers-reduced-motion` do sistema (fade de 120 ms). A opção própria das Configurações continua zerando tudo, porque foi pedida explicitamente. |
| — | Tokens venceram por força de seletor na injeção | **Aceito** | 0 e 11. A conferência depois da etapa 1 é obrigatória. Não muda a proposta, só o critério. |

**Recusado:** nada. Onde ajustei em vez de aceitar ao pé da letra (itens 3 e 5), o motivo está na tabela.

## Resumo

Esta é a versão final. Direção A, com tokens nos dois temas e no alto contraste, validada a 390/820/844/1440; contraste
sem nenhum par abaixo de AA. Botões com 4 variantes de interface e 5 categorias de jogo; abas com pintura e mecânica
separadas e amarradas ao TS; 5 raios; 10 tamanhos com piso de 12 px valendo também a 130%; claro por tokens locais;
flutuantes por papel e ☰ na doca; Visão geral só com dados existentes; plano 1 → 2 → 3 → 4 → 6 → 5 → 7 com arquivos e
critério de pronto. Em aberto com o dono: ficha D&D, caligrafia da TDA, notas do Quadro e dados novos da Visão geral.

---

## 13. Decisões do dono (16/12) — valem por cima de tudo acima

O dono achou a primeira rodada parecida demais com o site atual. Ele quer **uma reformulação visível**,
competitiva com o mercado. Ele viu as telas de exemplo em `docs/redesign/mockup/index.html`
(abra com `?d=A&t=hub`, `?d=A&t=sessao`, `?d=A&t=cel`; troque `d=C` para a variante) e decidiu o seguinte.

### 13.1 Temas
- **A, "Noite e Ouro", é o tema principal**, com a estrutura nova das telas de exemplo (abaixo).
- **C, "Cartógrafo", vira uma variante opcional** de tema: azul-petróleo, latão e brasa, Alegreya e
  Alegreya Sans, curvas de nível no fundo. Paletas escura e clara na seção 11 da `pesquisa.md`
  (Direção C). Tem que passar AA nos dois modos, como a A.
- Escuro e claro continuam independentes da variante. Isso dá 4 combinações (A escuro, A claro,
  C escuro, C claro), e o alto contraste continua por cima delas.
- **Sem mudança no banco.** `profiles.theme_preference` continua só `dark`/`light`. A variante é salva
  no navegador (`localStorage`, protegido com try/catch como o tema) e aplicada como atributo no `<html>`,
  por exemplo `data-palette="cartografo"`, já no script de `index.html` que evita o flash de tema.
  A escolha fica em Configurações, junto do tema e da acessibilidade.
- As fontes da C entram no `<link>` do Google Fonts do `index.html`, e nas prévias de `testes/` que
  carregam fontes.

### 13.2 Estrutura nova (as telas de exemplo são a referência visual)
1. **Casca:** um trilho fino de ícones para as páginas gerais (Campanhas, Minhas fichas, Atividade,
   Biblioteca, Bestiário, Galeria, Novidades/Ajuda, perfil embaixo). Dentro de uma campanha, um menu
   da campanha **agrupado** com a capa e o nome no topo. Os grupos seguem a seção 12 (o ajuste do
   analista: jogadores também usam Notas e Quadro). No celular, a doca segue a seção 8.
2. **Visão geral = painel da campanha:** capa grande (a capa real da campanha, com véu escuro e texto
   claro, princípio 8), título grande, selos, "Continuar sessão"/"Entrar no Vortable" e, abaixo, as
   seções que a tela **já carrega**: grupo/fichas, último episódio em texto de leitura, atividade ou
   rolagens recentes, Wiki recente.
   - **"Fios em aberto" NÃO entra.** Não existe no site, seria recurso novo.
   - Horário da próxima sessão e contagem de online só entram se a tela já tiver o dado.
     Nenhuma consulta nova ao banco.
3. **Sessão (computador largo, ≥ 1280 px):** a Mesa em colunas, como nas telas de exemplo. Iniciativa em
   faixa no topo, grupo à esquerda, palco no centro (transmissão/cena/Entrar no Vortable) e registro/chat
   à direita. **Só se der para montar com os componentes que já existem, sem mudar a lógica deles.**
   Onde não der, mantenha as sub-abas com o visual novo e registre o porquê em `implementacao.md`.
   Abaixo de 1280 px e no celular, as sub-abas continuam (em uma linha, seção 4.3).
4. **Lista de campanhas:** cartões com a capa em destaque. No celular, a campanha com sessão aberta
   aparece como cartão grande de capa, e as outras como linhas.

### 13.3 Dados: estrutura intocável (só o visual acompanha)
O dono foi explícito: **a rolagem de dados não muda de estrutura nem de comportamento.** Na tela de
exemplo havia uma "bandeja de dados" no rodapé da Sessão: **ela foi rejeitada e não entra.** Os dados
continuam como hoje.
- **Não mexer** em `src/features/dice3d/**` (dados 3D, física, skins, sons, vitrine), na lógica de
  `src/features/dice/**` (`DiceRollerProvider`, `services/`, `utils/`, hooks, abas como "Meus dados"),
  em `src/features/collection/**` em nada que não seja CSS (conquistas, desbloqueios, skins bloqueadas),
  no `CritWolf` (só cor e fonte, nunca a animação), em fila de rolagens nem em texturas de dado.
- **A bolinha (`DiceFab`) continua bolinha, no canto inferior direito, com o mesmo comportamento.**
  Ela é exceção à regra "sem pílula": continua redonda.
- **Pode mudar** (só CSS): cor, fonte, borda, raio, espaçamento interno e sombra do painel/caixa de rolagem,
  dos cartões de resultado, das abas do painel e dos cartões de conquista/skin, para combinar com o tema
  (A e variante C, escuro e claro). Sem mudar tamanho, posição ou ordem do que existe.
- A doca do celular **não** ganha um item "Dados" (era só na tela de exemplo). Os dados ficam na bolinha.
- O QA deve conferir, por diff, que nenhum `.ts`/`.tsx` dessas pastas mudou.

### 13.4 Pendências que continuam com o dono
A ficha D&D (Cinzel + vermelho), a caligrafia da TDA e a paleta das notas do Quadro continuam
**preservadas** até ele decidir.
