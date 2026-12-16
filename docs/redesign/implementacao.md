# Implementação da repaginação — registro do designer (agente 3)

Segue `docs/redesign/proposta.md` (versão final). Ordem combinada: 1 → 2 → 3 → 4 (este bloco) e depois 6 → 5 → 7.
Capturas em `/tmp/claude-0/s/397039100202/scratchpad/redesign/depois/` (comparar com `antes/`).

**Onde parei:** ver a última etapa marcada como "fechada" abaixo. Etapa em andamento fica marcada "em andamento".

Decisões do dono ainda em aberto, preservadas como estão: ficha D&D (Cinzel + vermelho), caligrafia da TDA,
paleta das notas do Quadro, dados novos na Visão geral (nada que peça consulta nova).

---

## Etapa 1 — Tokens (em andamento)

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

