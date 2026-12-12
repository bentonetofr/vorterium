# Proposta de repaginação — Vorterium (versão 1, antes da revisão)

Agente 1 (pesquisa de design), fase 2. Data: 12/12/2026.
Base: `docs/redesign/pesquisa.md` (fase 1) e `docs/redesign/analise.md` (analista).
Esta é a proposta que o designer (3) vai seguir. O analista (2) responde em `proposta-revisao.md`.
Depois disso eu fecho a versão final com a seção "O que mudou depois da revisão".

## 0. Decisão em uma frase

**Direção A, "Noite e Ouro": evoluir a identidade, não trocar.** Fica o azul-noite com um dourado,
Fraunces + Figtree, o cavaleiro, o losango com o fio dourado e o grão do fundo. O que muda é a execução:
tokens recalibrados (sobretudo o tema claro), um sistema único de botão, aba, raio e tamanho de letra,
e as features passando a obedecer aos tokens em vez de cravar cor.

Confiança: **alta** na direção, **média para alta** nos valores. Testei a paleta injetando só os tokens
novos nas telas reais (seção 2.4). A casca e as telas de preparação ficam certas só com isso.
As fichas e os painéis com cor cravada não mudam com token nenhum, e por isso têm etapa própria (seção 9).

---

## 1. Princípios (valem para toda tela)

1. **Um dourado, e ele quer dizer algo.** O dourado marca ação principal, item ativo, foco e o nome da campanha.
   Título de página, rótulo de papel ("MESTRE") e dica não são dourados.
2. **No escuro, a elevação vem da luminosidade.** Superfície mais alta é mais clara. Sombra só em flutuante
   (menu, modal, toast, janela). No claro, o que sobe fica mais claro e ganha sombra quente baixa.
3. **No máximo 2 níveis de caixa.** Painel e, dentro dele, linhas, divisórias e espaço. Cartão dentro de cartão,
   não.
4. **Estado nunca só por cor.** Sempre ícone ou palavra junto (WCAG 1.4.1).
5. **Caixa alta só no rótulo de seção de painel** (12 px, 600, espaçamento 0,06em, cor `--text-muted`).
   Aba, botão, selo, dica e papel ficam em caixa normal.
6. **Sem vidro, sem brilho, sem pílula em botão ou selo, sem degradê em botão.** Regras do dono.
7. **Feature não crava cor.** Cada feature declara seus tokens locais a partir dos globais (seção 6).
   Assim o tema claro sai de graça.

---

## 2. Tokens finais

Os nomes são os de `src/index.css` e `refine.css`. Tokens novos estão marcados com **(novo)**.
Os valores substituem os atuais em `:root` e `[data-theme="light"]`.

### 2.1 Cor — tema escuro (`:root`)

| Token | Valor | Uso |
|---|---|---|
| `--bg-void` | `#070c18` | poço: campo de texto, palco, fundo atrás de tudo |
| `--bg-base` | `#0b1222` | página |
| `--bg-surface` | `#111a2e` | painel, cartão, barra lateral |
| `--bg-elevated` | `#17223a` | cabeçalho de painel, linha selecionada, hover de cartão, aba ativa |
| `--bg-overlay` | `#1e2b46` | menu, popover, modal, janela flutuante |
| `--bg-bright` | `#283754` | botão pressionado, trilho de barra (PV), chip ligado |
| `--border-dim` | `rgba(196,208,240,0.08)` | divisória interna |
| `--border-base` | `rgba(196,208,240,0.16)` | borda de painel e cartão |
| `--border-bright` | `rgba(196,208,240,0.50)` | borda de campo e de componente (3:1 ou mais) |
| `--text-primary` | `#e7eaf3` | texto e títulos, **e corpo de texto longo** (Wiki, Lore) |
| `--text-secondary` | `#b5bdd0` | apoio |
| `--text-muted` | `#97a1b8` | rótulo, metadado (texto curto) |
| `--text-inverse` | `#231503` | texto sobre dourado (botão primário, chip ligado) |
| `--accent` | `#e8b04a` | dourado cheio: botão pressionado, chip ligado, barra de foco do item |
| `--accent-bright` | `#f5cd7e` | **dourado como texto** (link, número em destaque, aba ativa) **e fundo do botão primário** |
| `--accent-dim` | `#b98a32` | filete, ornamento, losango (não é texto) |
| `--accent-glow` | `rgba(245,205,126,0.12)` | tinta de fundo do item ativo (sem brilho) |
| `--accent-hover` **(novo)** | `#f8d896` | hover do botão primário |
| `--accent-2` **(novo)** | `#5bbfae` "verdete" | "sua vez", jogador online, marca do jogador |
| `--accent-3` **(novo)** | `#e9846a` "lacre" | marca do mestre: segredo, nota privada, "só você vê" |
| `--gilded` | `rgba(232,176,74,0.40)` | borda dourada fina |
| `--gilded-bright` | `rgba(232,176,74,1)` | borda dourada cheia |
| `--success` | `#84c98f` | |
| `--warning` | `#f0a35a` | **laranja, longe do dourado** (o atual `#f0c84f` confunde com o acento) |
| `--danger` | `#f4867e` | |
| `--danger-bright` | `#f79a92` | hover de perigo |
| `--info` **(novo)** | `#86b6f2` | |

### 2.2 Cor — tema claro (`[data-theme="light"]`)

Papel de livro, menos amarelo que o atual. **O que sobe fica mais claro.**
No claro, `--accent-bright` é o dourado **mais escuro**, porque ele é usado como texto em 399 lugares.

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
| `--border-bright` | `rgba(74,58,30,0.62)` | `--accent-hover` (novo) | `#6a4400` |
| `--gilded` | `rgba(132,86,0,0.32)` | `--accent-2` (novo) | `#1d6e64` |
| `--gilded-bright` | `rgba(132,86,0,0.80)` | `--accent-3` (novo) | `#a8432a` |
| `--success` | `#2e6b39` | `--warning` | `#94500a` |
| `--danger` | `#b02a22` | `--danger-bright` | `#8f1f19` |
| `--info` (novo) | `#22569f` | | |

**Pares obrigatórios (resposta ao pedido "a" do analista):**
- *Acento como texto* = `--accent-bright` nos dois temas (escuro 10,5–13,0:1; claro 5,4–7,1:1).
- *Texto sobre acento* = `--text-inverse` sobre `--accent-bright`, `--accent` ou `--accent-hover`
  (escuro 9,1–12,9:1; claro 6,1–8,3:1).
- Regra: **quem pinta fundo de `--accent`/`--accent-bright` escreve em `--text-inverse`**. Nunca com cor cravada.
  O segmentado "Adversários" da DH reprova hoje no claro justamente por cravar o texto.

### 2.3 Acabamento (`refine.css`)

| Token | Escuro | Claro |
|---|---|---|
| `--tint-active` | `rgba(245,205,126,0.11)` | `rgba(132,86,0,0.10)` |
| `--tint-hover` | `rgba(196,208,240,0.06)` | `rgba(74,58,30,0.06)` |
| `--glass-bg` | `var(--bg-surface)` (sólido) | `var(--bg-surface)` |
| `--glass-blur` | `none` | `none` |
| `--surface-sheen` | manter | manter |
| `--shadow-card` | `0 1px 2px rgba(0,0,0,.28)` (só o fio; sem sombra longa no escuro) | `0 1px 2px rgba(60,40,5,.08), 0 8px 24px -14px rgba(60,40,5,.25)` |
| `--shadow-float` | `0 16px 40px -12px rgba(0,0,0,.65), 0 2px 6px rgba(0,0,0,.3)` | `0 16px 36px -14px rgba(60,40,5,.35), 0 2px 6px rgba(60,40,5,.1)` |
| `--shadow-glow` | `none` (o nome continua, para não quebrar quem usa) | `none` |
| `--hairline-gold` | manter (é identidade) | manter |

Com `--glass-blur: none` e `--glass-bg` sólido, o vidro some de barra lateral, topo e doca sem mexer em seletor.
Os `backdrop-filter` literais (modal, etc.) saem na etapa 7.

### 2.4 Validação nas telas reais

Injetei só os tokens das seções 2.1 a 2.3 (mais os raios da seção 4) por cima das prévias reais, sem mexer no código.
Capturas em `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/validacao/`. O script é
`.../pesquisa/valida.cjs` e os tokens estão em `.../pesquisa/tokens-A.css`.

| Tela | Resultado só com tokens |
|---|---|
| `casca-campanhas` claro | Botão "Criar campanha" legível (dourado escuro com creme), título e "MESTRE" legíveis, cartões mais claros que o fundo. **Continua ruim:** verde "ATIVA" cravado. |
| `casca-campanha` escuro | Quase igual ao atual, de propósito. Os degraus de fundo ficam mais nítidos e somem o vidro e o brilho. |
| `wiki` claro | A casca da Wiki fica certa. **Continua ruim:** cartões sem capa com letra pastel sobre pastel, porque as cores da categoria estão cravadas em TS. |
| `cenas` claro | Ficou certo, salvo o verde "PRONTA" cravado. |
| `sessao-abas` (Fichas DH) claro | Painel claro, "Nova ficha de NPC" certo. **Continua ruim:** "Pedir teste" amarelo cravado, botões dos adversários em pílula azul-marinho, selo "VISÍVEL" invisível, segmentado com texto escuro sobre dourado escuro. |
| `ficha-viva` (D&D) escuro/claro | Não muda (paleta própria `--dsb-*`). Isso é bom: preserva a identidade até o dono decidir. |
| `dh-mestre` claro | Igual à linha `sessao-abas`. |

Conclusão: **os tokens resolvem a casca, as telas de preparação e o contraste do tema claro nos 399 usos de
`--accent-bright`**. O resto é a etapa 5 (fichas e rolagem) e a etapa 6 (cores cravadas).

### 2.5 Cores das categorias da Wiki (sai a paleta Tailwind 400)

Mesma claridade percebida, matizes espaçados (OKLCH). Todas passam de 4,5:1 sobre `--bg-surface` nos dois temas,
então servem para ponto, borda **e** texto. Cada categoria já tem glifo próprio em `wikiPure.ts`
(♞ ⚑ ♜ …), o que atende o critério de não depender só de cor.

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

**Como aplicar sem mudar lógica.** Hoje `color` em `WIKI_KINDS` é um triplo `"r, g, b"`, usado como
`rgba(var(--kind), a)` em 23 regras de CSS.
- Criar em `index.css` os tokens **(novos)** `--cat-personagem` … `--cat-conceito` com o triplo de cada tema.
- Em `wikiPure.ts`, trocar o valor por `'var(--cat-personagem)'` etc. O `style={{ '--kind': k.color }}` continua igual
  e o CSS resolve o tema sozinho.
- **Exceção:** `CastSection.tsx:107` usa `fill={\`rgb(${color})\`}` num atributo SVG, onde `var()` não funciona.
  Lá, trocar para `style={{ fill: \`rgb(${color})\` }}`. É mudança de apresentação.
- O mesmo vale para as categorias da Genealogia (`categoryInfo`, linha tracejada roxa fora da paleta) e para o
  `genealogyPure.ts`. Conferir o teste `genealogy.test.ts`, que pode comparar os valores.
- Cartão da Wiki sem capa: no claro, a letra grande usa `rgb(var(--kind))` cheio (já passa 5,9:1 ou mais) sobre
  `--bg-elevated`, e não o pastel com transparência.

### 2.6 Tipografia

- **Famílias:** `--font-display` Fraunces e `--font-body`/`--font-label` Figtree. Ficam como estão, com
  `'Vt Emoji Mono'` na frente (regra do site). `--font-mono` continua Figtree, sem fonte nova; números usam
  `font-variant-numeric: tabular-nums` (classe utilitária **(nova)** `.num`).
- Fraunces nos títulos grandes: `font-variation-settings: "SOFT" 30` (ar de livro) e `"WONK" 0` na interface.
- **Escala** (nomes atuais; um token novo):

| Token | Tamanho | Uso |
|---|---|---|
| `--text-xs` | 12 px (0,75rem) | **piso**: rótulo de seção (caixa alta), metadado, legenda |
| `--text-ui` **(novo)** | 13 px (0,8125rem) | controle denso: aba de nível 2, chip, botão pequeno, item de lista compacta |
| `--text-sm` | 14 px | texto de interface denso, **piso para valores de ficha**, aba de nível 1 |
| `--text-md` | 16 px | corpo |
| `--text-lg` | 18 px | corpo editorial (Wiki, Lore, recaps), nome em cartão |
| `--text-xl` | 20 px | título de painel |
| `--text-2xl` | 24 px | título de seção; título de página no celular |
| `--text-3xl` | 30 px | título de página |
| `--text-4xl` | 36 px | nome da campanha, número grande de ficha |
| `--text-5xl` | 48 px | landing, número herói (CA, Evasão) |

- **Piso: nada abaixo de 12 px.** Exceções, todas justificadas:
  1. selo numérico de contador (o "3" do botão de ferramentas), até 3 caracteres, peso 700: mínimo 11 px;
  2. denominador em número de ficha ("4**/6**"): 12 px ao lado de um número de 24 px ou mais. Já cumpre o piso,
     fica só registrado;
  3. rótulos dentro do mapa do Vortable que acompanham o zoom e texto pintado nas texturas dos dados 3D:
     fora da regra (são arte, não interface).
- **Mapa de conversão dos 1.133 tamanhos cravados** (o designer aplica arquivo por arquivo):
  `< 12,5 px → --text-xs` · `12,5–13,5 → --text-ui` · `13,5–15 → --text-sm` · `15–17 → --text-md` ·
  `17–19 → --text-lg` · `19–22 → --text-xl` · `22–27 → --text-2xl` · `27–33 → --text-3xl` · `33–42 → --text-4xl` ·
  `> 42 → --text-5xl`. Os 409 casos abaixo de 12 px sobem para 12. Onde isso estourar o espaço (atributos da DH),
  quem cede é o texto auxiliar: "Correr · Saltar · Manobrar" vira dica de foco/hover ou vai para a linha de baixo.
- **Ritmo:** altura de linha 1,5 na interface, 1,65 no editorial, 1,2 nos títulos. Texto editorial com `max-width: 68ch`.
- **Títulos de página (um padrão só, item 12 do analista):** Fraunces 600, `--text-3xl` (24 px no celular),
  cor `--text-primary`, com o losango + fio dourado embaixo (`.page__header::before/::after`, que já existe).
  **O único título dourado é o nome da campanha** no cabeçalho da área da campanha.

### 2.7 Espaço, alvo, camada e movimento

- `--space-*`: manter. Entre blocos de um painel, 16 px; entre painéis, 24 px; entre seções, 40–48 px.
- Alvos **(novos)**: `--hit-min: 32px` (ponteiro fino) e `--hit-touch: 44px` (`pointer: coarse`, em `touch.css`).
- Camadas **(novas)**: `--z-sticky 10`, `--z-dock 40`, `--z-fab 50`, `--z-popover 60`, `--z-window 65`, `--z-modal 70`,
  `--z-toast 80`. O Vortable em tela cheia fica de fora. Os 54 z-index literais migram na etapa 7.
- Movimento (`motion.css`): `--motion-fast 120ms`, `--motion-base 200ms`, `--motion-slow 320ms`
  (hoje 440, longo demais). `--ease-spring` só em dado e conquista. Com movimento reduzido, trocar deslocamento
  por um fade de 120 ms em vez de zerar tudo.

---

## 3. Contraste final (Direção A, medido por script)

Razão WCAG 2.x; em subscrito, o Lc do APCA (só referência). Mínimo: 4,5 para texto, acento e estado; 3 para
`accent-dim` (não é texto) e `border-bright`. `border-base` é divisória decorativa, sem mínimo.
**Nenhum par fica abaixo do mínimo em nenhum fundo, nos dois temas.**
Script: `/tmp/claude-0/s/397039100202/scratchpad/redesign/pesquisa/contraste.js` (`node contraste.js A`).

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

Observação APCA: no escuro, `--text-secondary` fica em Lc ~65 e `--text-muted` em Lc ~50. Por isso o corpo de
texto longo usa `--text-primary` (Lc 90 ou mais), e o muted fica para texto curto (rótulo, metadado).

---

## 4. Regras de componente

### 4.1 Raios (de 62 valores para 5)

| Token | Valor | Onde |
|---|---|---|
| `--radius-sm` | 3 px | chip, selo, campo pequeno, barra de progresso, tooltip |
| `--radius-md` | 6 px | **botão (teto)**, campo, aba, item de menu |
| `--radius-lg` | 10 px | cartão, painel, trilho de abas, toast |
| `--radius-xl` | 14 px | modal, folha de baixo, janela flutuante |
| `--radius-round` **(novo)** | 50% | só avatar, botão-ícone redondo (FAB), ponto de status |

Conversão: `0 → 0` · `1–4 px → sm` · `5–8 → md` · `9–12 → lg` · `13–24 → xl` · `50% → round`.
**`999px` (94 casos):** em botão ou selo vira `md`/`sm`; em avatar vira `round`. Só fica pílula o trilho do
interruptor (switch), a alça de rolagem e o polegar do slider. Pela regra do dono, botão nunca passa de 6 px.

### 4.2 Botões (de 96 famílias para 4 variantes, 3 tamanhos e 1 forma)

**Variantes**

| Classe | Aparência | Quando |
|---|---|---|
| `.btn-primary` | fundo `--accent-bright`, texto `--text-inverse`, sem borda | **uma** ação principal por área visível |
| `.btn-ghost` (= secundário; o nome fica por causa dos 578 usos) | fundo transparente, borda `--border-base`, texto `--text-primary`; hover `--tint-hover` + borda `--border-bright` | ações comuns |
| `.btn-quiet` **(nova)** | sem borda e sem fundo, texto `--text-secondary`; hover `--tint-hover` e texto `--text-primary` | barra de ferramentas, ações de linha ("Renomear"), "Cancelar" |
| `.btn-danger` | borda `color-mix(--danger 45%, transparent)`, texto `--danger`; hover com fundo `color-mix(--danger 10%)` | apagar, sair da campanha |
| `.btn-danger.btn--solid` **(modificador novo)** | fundo `--danger`, texto `--text-inverse` | **só** no botão de confirmar do diálogo destrutivo |

Os aliases `.primary-button`, `.secondary-button` e `.danger-button` continuam apontando para as mesmas regras.

**Tamanhos** (altura; com `pointer: coarse`, o mínimo sobe para 44 px em todos):

| Classe | Altura | Letra | Padding horizontal |
|---|---|---|---|
| `.btn-sm` | 32 px | `--text-ui` | 12 px |
| (padrão) | 40 px | `--text-sm` | 16 px |
| `.btn-lg` **(novo)** | 48 px | `--text-md` | 24 px |

**Forma:** `.btn-icon` **(nova)**, quadrado na altura do tamanho, raio `md` (ou `round` só nos FABs),
`aria-label` obrigatório.

**Estados** (todas as variantes): padrão · hover · pressionado (`:active`: primário vai para `--accent`, os outros
para `--bg-bright`; sem `translateY`) · foco (`:focus-visible`: anel de 2 px `--accent-bright` com afastamento de 2 px,
mais `box-shadow: 0 0 0 2px var(--bg-base)` por dentro, para passar 3:1 também sobre o dourado) · desabilitado
(`opacity .45`, `cursor: not-allowed`, sem hover) · carregando (`aria-busy="true"`: spinner no lugar do ícone,
largura mantida, clique bloqueado) · ligado (`aria-pressed="true"`, só em botão de alternar: fundo `--bg-bright`,
texto `--text-primary`).

Ícone + texto: ícone de 16 px, `gap: 8px`. Texto em caixa normal, peso 600, `letter-spacing: 0`.
Implementação: `.btn` lê `--btn-bg`, `--btn-fg`, `--btn-bd` e `--btn-h`, e cada variante só redefine esses tokens.
Família de feature que precisar de cor própria (ficha) redefine `--btn-bg` dentro da raiz dela, e não a regra inteira.

**Componentes que não são botão** (cada um ganha uma regra global própria, em `refine.css`):
- **Segmentado** `.seg` **(novo)** para Lista/Mapa, Grade/Lista e Adversários/Ambientes: trilho `--bg-void`,
  item ligado `--bg-elevated` + texto `--text-primary` + traço inferior de 2 px `--accent`. Sem fundo dourado
  cheio (evita o problema do texto cravado).
- **Chip de filtro** `.chip` **(novo)**: raio `sm`, borda `--border-base`, `--text-ui`; ligado: borda `--gilded-bright`
  + fundo `--tint-active`. Usado nos filtros da Wiki e da Atividade (hoje em pílula).
- **Selo** `.badge`: raio `sm`, `--text-xs`, caixa normal, fundo `--bg-elevated`. Selo de estado = ícone + palavra.

**Como mapear as famílias existentes** (o designer aplica feature por feature, na etapa 5; não precisa
renomear nada que JS usa):

| Hoje | Vira |
|---|---|
| `*--primary`, `*--gold`, `*--main`, `*--accent` em botão (`.dsh-chip--primary`, `.alth-act--primary`, `.tda-btn--primary`, `.editor-bar__btn--primary`, `.dimp__go--primary`, `.dsp-btn--primary`, `.lb-btn--gold`, `.dh-gold`, `.dhq-btn--primary`, `.ace-btn--primary`, `.lore-btn--primary`, `.td-btn--primary`, `.dip-btn--primary`, `.dfp-btn--primary`, `btn--primary`/`btn--gold` em JSX) | `.btn .btn-primary` |
| "Pedir teste" (pintado com cor de aviso) | `.btn .btn-primary` |
| "Transmitir tela" azul (`.tl-*`) | `.btn .btn-primary .btn-lg` para o mestre |
| "Automatizar" vermelho da ficha D&D | `.btn .btn-primary` com `--btn-bg: var(--sheet-accent)` (identidade da ficha, seção 7) |
| `*--danger`, `.is-danger`, `.wiki-delete`, `*-remove`, `.dlg--danger`, `.world__menu-danger` | `.btn .btn-danger` (no diálogo: `+ .btn--solid`) |
| família-base sem modificador (`.ace-btn`, `.lore-btn`, `.dip-btn`, `.lb-btn`, `.vt-btn`, `.scene-btn`, `.mesa-btn`, `.td-btn`, `.tda-btn`, `.dsp-btn`, `.dhq-btn`…) | `.btn .btn-ghost` |
| ações em texto dentro de cartão ("Renomear", "Apagar" de Cenas, links de nota) | `.btn .btn-quiet .btn-sm` (o "Apagar" em `.btn-danger .btn-sm`) |
| botões em pílula da DH (Duplicar/Esconder/Apagar), Notebook, Documents, Genealogia | `.btn-ghost .btn-sm` / `.btn-danger .btn-sm`, raio `md` |
| `.btn-sm` atual | continua |

Como migrar: pôr as classes globais no JSX (mudança de apresentação) e apagar do CSS da feature as declarações
de pintura (fundo, cor, borda, raio, tamanho, padding). O que for só de layout (margem, `flex`) fica.

### 4.3 Abas (uma regra só, num lugar só)

**Onde mora:** `src/shared/theme/refine.css`, seção "Abas", é a **única** fonte da aparência de
`.campaign-tabs`/`.campaign-tab`. O motivo é que ela carrega por último, então vence qualquer empate.
- Em `CampaignPages.css:443`, a regra `.campaign-tab` fica só com layout (`display`, `gap`, `flex-shrink`).
  Saem `font-size`, `letter-spacing`, `text-transform`, `color`, `background`, `padding` e `border-radius`.
- Em `SessionTablePanel.css:19-50` saem todos os `.session-table__subtabs.campaign-tabs .campaign-tab`
  (tamanho, espaçamento, 10 px, grade de 2 linhas). Fica só `align-self`/`max-width` do trilho.
- Fichas TD/TDA/Altherium/D&D (`AltheriumSheet.css:1673`, `DndSheet.css:1301` e as outras 4 variações):
  saem as grades de `span 2/3` no celular e as fontes próprias da aba.
- **Guarda (sugestão para o designer):** um teste em vitest que lê os `.css` e falha se algum arquivo além de
  `refine.css` declarar `font-size`, `letter-spacing`, `text-transform` ou `color` num seletor que contém
  `.campaign-tab`. Assim a cascata não volta.

**A regra:**

| | Nível 1 (`.campaign-tabs`): sub-abas da Sessão, abas da Cena aberta, abas das fichas | Nível 2 (`.campaign-tabs--compact`, **novo** modificador): abas dentro de painel ou janela (ex.: abas da ficha DH numa janela) |
|---|---|---|
| Trilho | `--bg-void` a 70%, borda `--border-dim`, raio `lg`, padding 4 px | igual, padding 3 px |
| Aba | Figtree 600, `--text-sm` (14 px), caixa normal, `letter-spacing: 0`, altura 40 px (44 no toque), padding 0 16 px | `--text-ui` (13 px), altura 32 px (44 no toque), padding 0 12 px |
| Inativa | texto `--text-secondary`; hover `--tint-hover` | igual |
| Ativa | `.tab-indicator` em `--bg-elevated` com fio `--surface-edge` + texto `--accent-bright` + peso 600 | igual |
| Foco | anel padrão (4.2) | igual |

- **Celular: sempre uma linha.** Rolagem horizontal com `scroll-snap-type: x proximity`, a seta `.tabs-more` que já
  existe e a aba ativa trazida à vista (`TabVisible.tsx` já faz). Nada de grade de 2 linhas e nada de 10 px.
- `TabIndicator.tsx` e `TabVisible.tsx` leem medidas: não mudar nomes de classe, só os valores de pintura.
- As outras 30 classes de `role="tablist"` (`scene-tabs`, `dh-seg`, `alth-segmented`, `live__segmented`,
  `wiki-seg`, `cfg__tabs`…) migram para `.campaign-tabs` (se forem abas) ou `.seg` (se forem segmentado) na
  etapa de cada feature.

### 4.4 Outros componentes

- **Campo:** fundo `--bg-void`, borda `--border-bright` (3:1), raio `md`, altura 40 px (44 no toque), letra 16 px
  no celular (regra do iPhone que já existe). Foco: borda `--accent-bright` + anel de 2 px `--accent-glow`.
  Erro: borda `--danger` + mensagem com ícone embaixo. Rótulo em cima, `--text-sm` 600, caixa normal.
  **Fim do rótulo em versalete dentro da caixa** (exceto na ficha D&D, se o dono mantiver a identidade).
- **Select:** sempre `shared/components/Select`; os 47 nativos crus (Cenas, Genealogia, Calendário) migram.
- **Cartão:** `--bg-surface`, borda `--border-base`, raio `lg`, padding 16 px. Clicável inteiro = um `<a>`/`<button>`
  só, hover `--bg-elevated` + `--border-bright`. Ações secundárias num menu "⋯". **Sem rodapé-botão de largura total.**
- **Painel:** cabeçalho (título Fraunces `--text-xl`, linha de contexto opcional `--text-sm` muted, até 2 ações + "⋯")
  separado do corpo por `--border-dim`. O corpo tem linhas, divisórias e espaço, sem cartão com borda dentro.
  Quando precisar agrupar, usar subtítulo com rótulo de seção (caixa alta 12 px) e filete.
- **Modal:** `--bg-overlay`, raio `xl`, `--shadow-float`, véu `rgba(4,7,16,.66)` sem desfoque (no claro
  `rgba(40,30,15,.35)`). Título Fraunces `--text-xl`, ações à direita (primário por último). Os 6 `confirm()/alert()`
  viram `shared/components/dialogs`.
- **Lista:** linha de 48 px (40 no modo compacto da Mesa), divisória `--border-dim`, hover `--tint-hover`,
  selecionada `--tint-active` + barra de 3 px `--accent` à esquerda.
- **Tabela** (iniciativa, perícias, histórico de dados): cabeçalho com rótulo de seção, números `.num` alinhados à
  direita, linha zebrada **não** (só divisória).
- **Selo / estado:** "◉ Ao vivo", "● Ativa", "◌ Rascunho": ponto + palavra, `--text-xs` 600, caixa normal, cor do estado
  (os verdes cravados de "ATIVA", "Ao vivo" e "PRONTA" passam a `--success`).
- **Toast / aviso:** um molde só (`FabToasts`): `--bg-overlay`, raio `lg`, borda esquerda de 3 px na cor do tipo, ícone
  + título + 1 linha + até 2 ações. Os 67 avisos com moldura própria migram aos poucos (etapa 7).
- **Menu:** `--bg-overlay`, raio `lg`, item de 36 px (44 no toque), `--text-sm`, ícone de 16 px, separador
  `--border-dim`, item perigoso em `--danger`.
- **Vazio:** ícone de linha (32 px, `--accent-dim`) + frase concreta + uma ação. Sem moldura tracejada dentro de painel.
  Ex.: Iniciativa → "Nenhum combate agora. Quando alguém rolar iniciativa, a ordem aparece aqui." + "Iniciar combate".
- **Carregando:** o cavaleiro (`Loader`) só em carga de página; dentro de painel, esqueleto com a forma do conteúdo.
- **Erro / sem permissão:** mesmo molde do vazio, com ícone de aviso e "Tentar de novo" / "Peça ao mestre".

### 4.5 Fundo e textura

Manter o grão atual (`feTurbulence` a 2,8%). Acrescentar, só na camada do `body`, uma grade de pontos de 24 px a
3% (lembra a grade do mapa) e, no cabeçalho da área da campanha, um arco fino de astrolábio em `--accent-dim` a 10%.
Os dois em SVG inline. Nunca dentro de painel nem atrás de texto longo. No claro, as opacidades caem pela metade.

---

## 5. Estrutura nova das telas principais

### 5.1 Lista de campanhas (`/campanhas`)

1. Cabeçalho: "Suas campanhas" (título padrão) + subtítulo; à direita, "Criar campanha" (primário) e "Arquivadas (2)" (quiet).
2. Se houver: "Continuar de onde parou", um cartão largo da última campanha com a seção lembrada
   (`rememberCampaign`) e o estado da sessão.
3. "Como mestre" e "Como jogador": cartões em grade (2 colunas no computador, 1 no celular). Cada um com capa,
   nome (Fraunces `--text-lg`), meta em texto ("D&D 5e · 5 jogadores"), estado com ícone ("◉ Sessão aberta" /
   "Próxima: sáb 20h") e menu "⋯" com Convidar e Arquivar. **O botão solto "✉" sai de fora do cartão.**
   Sem capa = brasão do sistema em `--accent-dim` sobre `--bg-elevated`, e não o degradê.
4. Vazio: molde de 4.4.

**Cabeçalho entre 601 e 900 px (alta 3):** o empilhamento passa a acontecer em **≤ 900 px** num lugar só
(`CampaignPages.css`): `.page__header { flex-direction: column; align-items: stretch }` e
`.campaigns-header-actions { display: flex; flex-wrap: wrap; gap: var(--space-2) }`, com os botões em `flex: 1 1 auto`.
Sai do `refine.css` a regra `≤900` com `width: 100%` + `nowrap`. Critério de pronto: `scrollWidth == clientWidth`
a 820 e 844 (`medir.cjs`).

### 5.2 Visão geral da campanha

Cabeçalho da área (`CampaignAreaLayout.tsx`): capa à esquerda, nome em `--accent-bright` (`--text-4xl`;
`--text-2xl` no celular), uma linha de meta em texto, sem selos: "Altherium · Você é o mestre · ● Ativa".
A etiqueta de papel com `style` inline vira classe. Sessão ao vivo = "◉ Ao vivo" em `--success`. Medo DH continua como contador.

Corpo, em grade 8/4 no computador e 1 coluna no celular:
1. **Painel herói, largura toda: estado da sessão.** Ao vivo: "Sessão aberta há 40 min · 3 de 5 na mesa" +
   "Entrar na Mesa" (primário lg). Fechada: "Próxima sessão: sáb 14/12, 20h" + "Abrir sessão" (mestre) ou
   "Ver ficha" (jogador).
2. Coluna 8: **Pendências** (mestre: convites, fichas esperando, pedidos de teste) ou **Minha ficha** (jogador: PV, recursos,
   "Abrir ficha"); depois **Último episódio** (título, data, 2 linhas de resumo, "Ler").
3. Coluna 4: **Descrição** (texto, sem caixa extra), **Membros** (avatares + "2 convites pendentes"), **Atividade recente** (5 linhas).
4. Sem os três cartões de contador com "resumo da seção". Cada número aparece com contexto e leva a uma ação.

### 5.3 Sessão

**Sub-abas:** a ordem continua (Mesa · Ficha(s) · Atividade · Iniciativa · Bestiário · Lores · Livro), com a regra
de 4.3. Sem título de página (a aba é o título). No celular, uma linha que rola, 14 px, altura 44 px.

**Mesa (alta 6), nova ordem em `VortableMesa.tsx`:**
1. **Vortable primeiro**, numa barra compacta (não mais um bloco no fim): título "Vortable" + estado ("Bloqueado até o
   mestre iniciar" / "Liberado") + "Entrar no Vortable" (primário lg). Jogador ao vivo: é a primeira coisa da tela.
2. **Transmissão:**
   - Mestre: "Transmitir tela" (primário) + palco 16:9 com `max-height: 56vh`. O texto sobre áudio vira um
     `<details>` "Como mandar o som junto".
   - Jogador: se não houver transmissão, uma linha "O mestre não está transmitindo agora" no lugar do palco preto
     de 600 px; com transmissão, o palco.
3. **Artes recentes** por último.

`Transmissao.css` sai do mini-sistema próprio: `--tl-*` passam a derivar dos globais (`--tl-accent: var(--accent-bright)`,
`--tl-ink: var(--text-primary)`, `--tl-font: var(--font-body)`). O palco do vídeo pode ficar quase preto
(`--tl-stage: #05070d`), porque é moldura de vídeo, mas o que está em volta segue o tema. Sai o azul `#0a66f0`
e a pilha `-apple-system…Roboto`.

**Ficha(s) do mestre DH:** um painel, sem cartão dentro de cartão:
- linha de ações (Pedir teste = primário; Novo adversário, Nova ficha de NPC = ghost);
- "Jogadores", lista de linhas (inicial, nome, classe · nível, PV/Fadiga/Esperança em `.num`); clicar abre a janela;
- "Adversários e ambientes" com `.seg` e linhas com menu "⋯" (Duplicar, Esconder/Mostrar, Apagar), no lugar dos 3 botões
  em pílula;
- "NPCs", mesma lista;
- a dica em caixa alta vira texto normal `--text-sm` muted, uma vez, abaixo de "Jogadores".

**Atividade:** título padrão de painel, filtros em `.chip`, vazio com orientação. **Iniciativa:** vazio de 4.4; em combate,
tabela (ordem, nome, PV `.num` + barra fina, CA, condições em texto); a vez com barra de 3 px `--accent-2` + rótulo
"Vez de". **Livro:** um "Ampliar" só, na barra do leitor; sai o do cabeçalho.

### 5.4 Ficha

Regra comum a todas as fichas (seção 7): cabeçalho da ficha (retrato, nome, classe · nível, ações: Descanso como ghost,
uma ação primária no máximo) → faixa de números (CA, Iniciativa…, rótulo `--text-xs` e valor `.num` grande) → PV →
abas nível 1 (4.3) → painéis de 2 níveis no máximo. No celular, abas em uma linha que rola; painéis em 1 coluna.

### 5.5 Wiki, Lore e preparação

- **Wiki:** cabeçalho padrão + ações → barra (busca, Tags, Ordem, Grade/Lista em `.seg`) → filtros de categoria em `.chip`
  (computador: quebram linha; **celular: uma linha que rola**, com "Todos" fixo à esquerda) → grade de cartões.
  No celular os cartões começam na primeira tela.
- **Página da Wiki e Lore:** escala editorial (corpo `--text-lg` em `--text-primary`, 68ch, títulos Fraunces com `opsz` alto),
  painel lateral de fatos/conexões no computador e abaixo do texto no celular. Editor do Lore no mesmo fundo do
  painel (sem a caixa escura dentro do painel).
- **Cenas:** lista em grade de colunas fixas (`repeat(auto-fill, minmax(280px, 1fr))`, sem o vão enorme), estado como selo
  com ícone, `Select` no lugar do nativo, ações no "⋯". **Cena aberta no celular (alta 4):** `.scene-editor__side`
  vai para baixo do conteúdo em ≤ 900 px. Critério de pronto: sem vazamento a 390 px.
- **Membros (média 16):** Jogadores → Mestre → (botão "Convidar" no cabeçalho, que abre o convite por link e o
  "Adicionar jogador" num painel). Ordem do JSX em `CampaignMembersPanel.tsx`.
- **Calendário:** o ano não fica sob a seta (padding do cabeçalho do mês). **Genealogia:** linha tracejada em `--accent-dim`.

---

## 6. Tema claro sem duplicar CSS: tokens locais por feature

Hoje só 20 dos 136 arquivos têm regra de tema claro, e o resto quebra onde há cor cravada. A solução é cada
feature pintar só com tokens locais derivados dos globais. O tema claro passa a vir de graça, e o bloco de claro
da feature, quando existir, só redefine tokens.

**Molde (no topo do CSS da feature):**
```css
/* Ficha DaggerHeart — tokens locais. Toda cor do arquivo usa só estes. */
.dh-sheet, .dhq, .dhd {
  --dh-ink:    var(--text-primary);
  --dh-ink-2:  var(--text-secondary);
  --dh-label:  var(--text-muted);
  --dh-paper:  var(--bg-surface);
  --dh-panel:  var(--bg-elevated);
  --dh-field:  var(--bg-void);
  --dh-line:   var(--border-base);
  --dh-line-2: var(--border-bright);
  --dh-gold:   var(--accent-bright);
  --dh-on-gold: var(--text-inverse);
  --dh-hope:   var(--accent);                                   /* Esperança */
  --dh-fear:   var(--accent-3);                                 /* Medo */
  --dh-hp:     var(--danger);
  --dh-stress: var(--warning);
  --dh-shield: color-mix(in oklab, var(--bg-elevated) 82%, var(--accent) 18%);
  --dh-tint:   color-mix(in srgb, var(--accent) 12%, transparent);
}
/* Só se a ficha quiser algo diferente do padrão no claro: muda o token, não a regra. */
[data-theme="light"] :is(.dh-sheet, .dhq, .dhd) { --dh-shield: color-mix(in oklab, var(--bg-elevated) 88%, var(--accent) 12%); }
```

Regras:
1. Dentro do arquivo, **zero hex e zero `rgba` de cor**. A exceção é `rgba(0,0,0,…)` de sombra, que vira `--shadow-*`.
2. Tinta e transparência sempre com `color-mix(in srgb, var(--token) N%, transparent)`. Isso substitui os 144
   `rgba(255,193,116,…)`/`rgba(212,175,55,…)` repetidos.
3. **No máximo um** bloco `[data-theme="light"]` por arquivo, e só com redefinição de token local.
4. Prefixo do token = prefixo da feature (`--dh-*`, `--dsb-*`, `--alth-*`, `--tda-*`, `--tl-*`, `--roll-*`). Vários já
   existem (`--dhq-*`, `--tl-*`, `--dsb-*`, `--tda-*`). Muda só o valor, que passa a apontar para o global.
5. Cartões de rolagem (DndRolls, DhWatch, DhCheck, DhDiceCard, AltheriumDiceCard) ganham um conjunto comum **(novo)**
   `--roll-bg`, `--roll-ink`, `--roll-crit` (`--success`), `--roll-fail` (`--danger`) e `--roll-hope`/`--roll-fear`,
   definidos uma vez em `refine.css`. Crítico e falha levam sempre a palavra ("Crítico!", "Falha"), não só a cor.
6. Critério de pronto por feature: captura `_claro_1440` e `_claro_390` sem texto invisível; o script de contraste
   (ou o axe, no QA) sem par de texto abaixo de 4,5.

Ordem de varredura (do pior para o melhor): `DaggerheartSheet.css` (141 hex, 207 tamanhos) → `DhDiceCard.css`,
`DhWatch.css`, `DhCheck.css` → `DndRolls.css` → `Transmissao.css` → `MesaPanel.css` → `AltheriumSheet.css` +
`AltheriumPlay.css` → `TerraDevastadaAdaptadaSheet.css` → `Scenes.css` → `OwnerToolsFab.css` → `LibraryPage.css`
→ `DndSheet.css`/`DndBook.css` (depois da decisão do dono).

---

## 7. Fichas com identidade própria: o que alinhar e o que preservar

Toda ficha ganha os tokens comuns **(novos)**: `--sheet-accent` (acento da ficha), `--sheet-font-title`,
`--sheet-font-label` e `--sheet-frame` (moldura). O padrão é o do site: `--accent-bright`, Fraunces, Figtree e `--border-base`.

**Alinhar em todas (não negociável):**
- piso de 12 px para rótulo e 14 px para valor; versalete nunca abaixo de 12 px;
- abas pela regra 4.3 (fonte do site nas abas, para a navegação ser igual em todo lugar);
- botões pelas variantes de 4.2 (forma e estados); a cor pode vir de `--sheet-accent`;
- no máximo 2 níveis de caixa; tema claro por tokens locais (seção 6); contraste AA nos dois temas;
- números com `.num`; estado com palavra.

**Preservar:**

| Ficha | Preservar | Mudar |
|---|---|---|
| **D&D** (decidir com o dono; commit 0994c3b3 fala em "fonte da ficha") | proposta: Cinzel nos títulos de painel e no nome, vermelho como `--sheet-accent`, a moldura dupla creme como `--sheet-frame`, o escudo da CA | EB Garamond em versalete de ~9 px nos rótulos → Figtree `--text-xs` caixa normal; abas em versalete → regra 4.3; "Automatizar" vermelho cheio continua primário, mas é o único primário do cabeçalho. Se o dono preferir alinhar tudo, basta apontar `--sheet-*` para os globais. |
| **DaggerHeart** | os escudos de Evasão e Armadura e as caixas de PV/Fadiga (são a "cara" do jogo); as cores de Esperança e Medo | a paleta escura cravada → tokens locais (a ficha inteira volta a funcionar no claro); os 4 níveis de caixa viram 2 (janela > painel, com células sem borda); atributos com o nome em `--text-xs` e as perícias ("Correr · Saltar · Manobrar") em `--text-xs` numa segunda linha, ou como dica; "CONHECIMENTO" sem corte (letra 12 px, `hyphens: auto` ou "Conhecim." com `title`) |
| **Altherium** | já usa as fontes do site (`--font-rune`, `--font-quill`); manter os painéis e o quadro | os 53 `color: var(--accent-bright)` passam a funcionar no claro com os tokens novos, sem edição; migrar só as cores cravadas (44 hex) e os tamanhos abaixo de 12 |
| **Terra Devastada / TDA** | a caligrafia (`Reenie Beanie`) **só** nas anotações manuscritas, como detalhe (decidir com o dono) | `Barlow Condensed` da notificação TDA → Figtree; resto como as outras |
| **Livro/Torre** (pixel art, `Pixelify Sans`) | tudo: é um jogo dentro do site, com estética própria | só o piso de 12 px nos controles fora da arte |
| **Cartão de dados** (`janela-dados`) | — | rótulos em EB Garamond versalete → Figtree; botões 1d2…1d100 em Figtree `.num`; exemplos em 12 px `--text-muted`, e não amarelo 11 px |

---

## 8. Casca e celular

- **Barra lateral (computador):** a campanha aberta mostra as seções em 4 grupos recolhíveis.
  **Jogar:** Visão geral, Sessão, Episódios, Membros. **Mundo:** Wiki, Cenas*, Grafo, Genealogia, Calendário, Cronos.
  **Mesa do mestre:** Notas, Quadro, Anotações dos jogadores*. **Configurações** por último (*só o mestre).
  A ordem de `campaignSections.ts` muda para refletir os grupos. É só ordem de apresentação: a rota e a lógica
  continuam. As *feature flags* continuam escondendo o que estiver desligado.
- **Doca do celular** (analista: "Campanhas + Sessão + Ficha valem mais que Perfil"):
  - fora de campanha: Campanhas · Fichas · Atividade · Mais (Perfil vai para "Mais");
  - dentro de uma campanha: Campanhas · **Sessão** · **Ficha** · Wiki · Mais.
  - "Mais" abre uma folha de baixo com os grupos da barra lateral.
  - Rótulos em caixa normal, 12 px, ativo com ícone e rótulo em `--accent-bright` + fundo `--tint-active` (sem o traço solto).
- **Celular deitado (844×390):** mesmo estilo da doca em pé (fim do estilo próprio em caixa alta). Altura 48 px.
  O topo some ao rolar para baixo e volta ao subir. `env(safe-area-inset-left/right)` nas laterais.
- **Topo do celular:** logo, busca e configurações. **"Sair" sai do topo** e vai para Mais/Perfil.
- **Botões flutuantes (média 11):**
  - **Computador, no máximo 3:** Dados · Chat · "Mesa ⋯" (menu com Caderno, Documentos, Controle ao vivo, Mestre Altherium e
    ferramentas do dono, conforme quem é). `NotificationBell` sai dos flutuantes e vai para a barra lateral, ao lado do
    cartão da conta (e para o topo no celular). `VortableFab` só aparece quando o Vortable está ao vivo **e** a pessoa
    não está na aba Mesa. A doca de janelas (`GameDockSlot`) fica embaixo, ao centro.
  - **Celular:** continua o botão único (☰ com selo). Ele **não pode cobrir conteúdo**: token **(novo)**
    `--fab-clearance: 72px`, aplicado como `padding-bottom` no conteúdo da área logada e como `scroll-padding-bottom`
    (o foco não some atrás dele, WCAG 2.4.11). Continua encolhendo ao rolar (`site-tools--tucked`).
  - Isso é agrupamento em `PrivateLayout.tsx` (JSX de apresentação). Os FABs continuam sendo os mesmos componentes.
- **Paleta de comandos (Ctrl K):** já existe. Manter e mostrar o atalho no campo de busca da barra lateral.

---

## 9. Plano de implementação (ordem por impacto × risco)

Cada etapa termina com: `captura.cjs depois` das páginas listadas, comparação com `antes/`, `npx tsc --noEmit -p .`,
`npx vitest run` e `npx vite build`. O designer registra em `implementacao.md`. **Não renomear as classes da seção 7
da análise** (`.modal-overlay`, `.tabs-more`, `.mesa-stage`, `data-state`…).

| # | Etapa | Arquivos | Impacto | Risco | Pronto quando |
|---|---|---|---|---|---|
| 1 | **Tokens** (2.1–2.3, 2.7, raios de 4.1, `--text-ui`, `--cat-*`, `--accent-hover`, `--info`, `--accent-2/3`, `--z-*`, `--hit-*`, `--fab-clearance`, `.num`) | `index.css`, `refine.css` (tokens), `motion.css` (durações) | **muito alto**: conserta o contraste do claro nos 399 usos de dourado, tira vidro e brilho, iguala os degraus | baixo (só valores) | capturas de `casca-*`, `wiki`, `cenas`, `landing`, `login` nos dois temas iguais às de `pesquisa/validacao/`; script de contraste sem ✗ |
| 2 | **Componentes globais:** `.btn` (4.2), campo, foco, `.badge`, `.chip` e `.seg` novos, **abas (4.3) com a limpeza das 3 camadas**, título de página, regra de caixa alta nas classes globais | `index.css`, `refine.css`, `CampaignPages.css`, `SessionTablePanel.css` | alto | baixo/médio (cascata das abas) | sub-abas da Sessão e abas das fichas iguais em `sessao-sub-*` e `ficha-viva`; teste de guarda das abas passando |
| 3 | **Casca quebrada:** cabeçalho de Campanhas 601–900, doca deitada, "Sair", FABs (agrupar + `--fab-clearance`), sub-abas em uma linha no celular, grupos da barra lateral, doca da campanha | `CampaignPages.css`, `refine.css`, `touch.css`, `PrivateLayout.tsx`, `campaignSections.ts` (ordem), `navigation.ts` | alto | médio (JSX da casca) | `medir.cjs`: sem vazamento a 820/844/390; ☰ não cobre nada em `casca-primeiros_390`, `casca-campanhas_390`, `casca-campanha_390` |
| 4 | **Ordem dos painéis:** Mesa (`VortableMesa.tsx`) + `Transmissao.css` em tokens, Visão geral (herói + grade), Membros, Livro sem "Ampliar" duplicado, Wiki com filtros em uma linha no celular, Cena aberta sem vazar, Cenas em grade, selects nativos → `Select` | `VortableMesa.tsx`, `Transmissao.css`, `ScreenPanel*`, `CampaignOverview*`, `CampaignMembersPanel.tsx`, `Livro*`, `Wiki.css`, `Scenes.css` | alto | médio | `sessao-sub-mesa_*`: "Entrar no Vortable" visível na primeira tela a 1440 e 390; `cenas-aberta_escuro_390` sem vazamento |
| 5 | **Fichas e rolagem, arquivo por arquivo**, com tokens locais (seção 6) e mapeamento de botões, tamanhos e raios: DH → cartões de rolagem → Altherium → TD/TDA → D&D (após o dono) | ver a ordem da seção 6 | **alto** (tema claro das fichas, letra de 8–9 px) | **alto** (arquivos de 1–2,6 mil linhas, JS que lê medidas: `SheetFab.tsx`, `motion.ts`) | `dh-ficha-janela_claro_*` com nome e classe visíveis; nenhum `font-size` abaixo de 12 nos arquivos tocados; animações de dado intactas |
| 6 | **Cores cravadas fora das fichas:** categorias da Wiki (`wikiPure.ts` → `var(--cat-*)`, `CastSection.tsx` fill), Genealogia, verdes "ATIVA/Ao vivo/PRONTA", azul da escolha de sistema, título "D&D" sobre a arte (véu `--bg-void` 60% atrás do texto) | `wikiPure.ts`, `genealogyPure.ts`, `CastSection.tsx`, `SystemPickerModal.css`, CSS dos selos | médio | baixo/médio (conferir `genealogy.test.ts`) | `wiki_claro_*` com letras legíveis; `sistemas_claro_1440` sem azul |
| 7 | **Limpeza e piso geral:** os tamanhos abaixo de 12 restantes (mapa de 2.6), os raios restantes (mapa de 4.1), `backdrop-filter` literais, `transition: all`, z-index → `--z-*`, `outline: none` sem substituto, avisos com moldura própria → molde de toast, landing (CTA no deitado, texto dos sistemas) | todos | médio | baixo por arquivo, longo no total | contagens do analista (4.2) caindo: alvo 0 abaixo de 12 px, ≤ 6 valores de raio, 0 `backdrop-filter` |

Fora deste plano, de propósito: `src/vendor/`, texturas e cores em TS dos dados 3D, pixel art do Livro/Torre, e trocar ou
remover as fontes extras do `index.html` (fica para depois da decisão do dono sobre a ficha D&D).

---

## 10. Pedidos para outros agentes

- **Analista (2):** revisar principalmente (a) a nova ordem da Mesa e da Visão geral contra o uso real de mestre e jogador;
  (b) os grupos da barra lateral e a doca da campanha; (c) se o piso de 12 px cabe na ficha DH sem quebrar o layout;
  (d) se o agrupamento dos FABs esconde algo que o jogador usa toda hora.
- **Designer (3):** seguir a seção 9 na ordem. Na etapa 1, comparar com as capturas de `pesquisa/validacao/`.
  Os valores estão prontos em `.../pesquisa/tokens-A.css` (lá com seletores reforçados só para a injeção de teste;
  no `index.css` vão em `:root` e `[data-theme="light"]`).
- **QA (4):** usar `pesquisa/contraste.js` para os tokens e o axe para as telas; conferir foco visível nos 76
  `outline: none`.
- **Agente principal / dono:** decidir (1) se a ficha D&D mantém Cinzel + vermelho (seção 7) e (2) se a caligrafia da TDA fica.

## Resumo

Entreguei a proposta: direção A com tokens finais nos dois temas, já validados nas telas reais por injeção; contraste
final sem nenhum par abaixo de AA; regras de botão (4 variantes, 3 tamanhos, 1 forma), aba (uma regra em `refine.css`),
raio (5 valores), tipografia (10 tamanhos, piso de 12 px); tema claro por tokens locais; cores novas da Wiki; ordem nova da
Mesa, da Visão geral, da Sessão, da Wiki e da casca; e um plano em 7 etapas. Em aberto: as decisões do dono sobre as fichas
D&D e TDA, e a revisão do analista.
