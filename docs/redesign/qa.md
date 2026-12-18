# QA visual da repaginação — registro do agente 4

Base: `docs/redesign/proposta.md` (com a seção 13 por cima), `docs/redesign/implementacao.md` (blocos 1 a 3) e as telas de
exemplo `docs/redesign/mockup/index.html?d=A|C&t=hub|sessao|cel` (capturas em `scratchpad/redesign/mock/`).
Capturas desta rodada: `/tmp/claude-0/s/397039100202/scratchpad/redesign/qa/` (a pasta abaixo é chamada só de `qa/`).
Scripts de teste: `qa/scripts/` (`tema.cjs`, `dados.cjs`, `doca.cjs`, `fabs.cjs`, `tab.cjs`, `varre.cjs`, `axe.cjs`, `probe.cjs`,
`regras.cjs`, `shot.cjs`, `mont.py`). Linha de base: `scratchpad/redesign/antes/` e, para comparar comportamento, o código de
`0b01df5b` servido à parte na porta 5174 (cópia por `git archive` no scratchpad, nada mexido no repositório).

---

## Rodada 1 (17/12, sobre o `main` em `542ddaba`)

### Base técnica

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit -p .` | limpo (saída vazia, código 0) |
| `npx vitest run` | 138 arquivos, 1764 testes passando, 1 pulado (código 0) |
| `npx vite build` | passou em 27,8 s (código 0); só o aviso de sempre de pedaços > 500 kB (`vortable`, `CampaignSheetPanel`, `compact`) |
| Console (`captura.cjs qa`, 254 capturas, comparado com `antes/console.json`) | **nenhum erro novo**. As únicas linhas novas são avisos do driver de WebGL ("GPU stall due to ReadPixels") em `dados.html`, ruído do Chromium sem GPU. Na prévia `app.html` só aparece o erro esperado do banco falso (contagem de notificações) |

### Item 13.3 — dados intocáveis: **passou**

- `git diff --name-only 0b01df5b HEAD -- src/features/dice3d src/features/dice src/features/collection` lista só CSS:
  `collection/LockedSkins.css`, `SkinTip.css`, `UnlockAnnounce.css`, `UnlockCard.css` e `dice/components/DiceFab.css`.
  **Nenhum `.ts`/`.tsx`.** Nada pendente no diretório de trabalho nessas pastas.
- O que mudou nesses CSS: raio (`50%` virou `var(--radius-round)`, que vale `50%`; 12–24 px viraram `--radius-lg/xl`), letra
  (9,5–11 px viraram `--text-xs` = 12 px), e no `DiceFab.css` o toast do dado passou a `--bg-overlay` com borda esquerda dourada.
  Nenhum `transform`, `animation` ou `transition` mudou. `*Motion.css`: só `DndMotion.css` mudou, 1 linha (o fio da aba ativa da
  D&D saiu dali e foi para o `refine.css`); `CritWolf.css` intacto.
- Na tela (`qa/scripts/dados.cjs` e `doca.cjs`, prévia `app.html` na Visão geral): a bolinha é `button.dice-fab`, 56×56, `border-radius: 50%`,
  vermelha, a 24 px da direita e de baixo, rótulo "Abrir rolagem de dados", **igual em A escuro, A claro, C escuro e C claro**.
  Abre o mesmo painel (`.dsh-sheet.dcp.dcp--hub`) com as abas **"Rolagem" e "Meus dados"**; "Meus dados" abre a vitrine de skins
  (Madeira Velha "em uso", Granito, Plástico marmorizado, dados secretos bloqueados). Esc fecha.
  No celular (390 e 844) a bolinha fica dentro de "Ferramentas" da doca, como antes ficava atrás do ☰ (48×48 a 390, redonda);
  abre o mesmo painel com as mesmas duas abas. A doca **não** ganhou item "Dados". Capturas: `qa/qa-dados-painel_*`, `qa/qa-dados-meus_*`,
  `qa/qa-doca-ferramentas_*`, `qa/qa-doca-dados_*`.
- Ressalva: o painel dos dados no tema claro tem um problema de cor (QA-1-03). É só CSS, não estrutura.

### Item 13.1 — temas e persistência: **passou** (troca e recarga)

`qa/scripts/tema.cjs` no `/login` real (com o `index.html` e o script anti-flash): Configurações → Aparência → "Cartógrafo" e "Claro";
`localStorage` grava `light` e `cartografo`; ao recarregar, o `<html>` sai com `data-theme="light" data-palette="cartografo"` **antes
de existir `<body>`** (o histórico do atributo vai direto de vazio para `light|cartografo` aos ~170 ms, sem passar pelo tema errado),
letra do corpo `Alegreya Sans`, títulos `Alegreya`. Voltar para "Noite e Ouro" + "Escuro" e recarregar: `dark`, sem `data-palette`.
Capturas `qa/qa-config-C-claro_1440.png` e `qa/qa-config-C-claro-recarregado_1440.png`.
Fontes: Fraunces + Figtree carregadas (`document.fonts`, status `loaded`) na landing, `/login`, `/cadastro`, casca e `app.html`;
Alegreya + Alegreya Sans carregadas com `PALETA=cartografo`.

### Erros

- **QA-1-01** · **alta** · `src/features/campaigns/pages/CampaignHub.css` linhas 81–87 (bloco `.campaign-hero__body`)
  - O botão principal da capa da Visão geral ("Abrir a Sessão" / "Continuar sessão") **não tem fundo nenhum**: aparece como texto solto
    ao lado do "Entrar no Vortable". O mesmo vale para o "Abrir sessão" do selo ao vivo. Causa: o bloco redefine tokens com eles mesmos
    (`--accent: var(--accent)`, `--accent-bright: var(--accent-bright)`, `--text-inverse: var(--text-inverse)`, `--warning: var(--warning)`).
    Variável que se referencia é ciclo: fica inválida e vazia (conferido: `getPropertyValue('--accent')` = `""`, fundo `rgba(0,0,0,0)`).
    Efeitos:
    1. **A escuro e A claro, todos os tamanhos:** primário sem fundo (fundo transparente, texto creme).
    2. **C escuro e C claro:** o `--accent` da C é redefinido num bloco à parte, então o fundo dourado aparece, mas o texto continua
       inválido e herda o creme `#f1ece0` sobre o dourado `#d8aa52`: contraste ≈ 2:1 (pedido: 4.5:1). O "Abrir sessão" do selo fica
       creme sobre `#ecc67c`, ilegível.
    3. **Foco invisível:** no Tab, "Abrir sessão", "Abrir a Sessão" e "Entrar no Vortable" da capa ficam **sem anel** (`outline: none`
       computado), porque o anel lê `--accent-bright` e a declaração inteira cai (`qa/scripts/tab.cjs`, paradas 34–36).
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/visao-geral` (e `&tema=light`, `&paleta=cartografo`).
    Também na casca estática: `http://127.0.0.1:5173/testes/casca.html?pagina=campanha`.
    Capturas: `qa/app-visao-geral_escuro_1440.png`, `qa/app-visao-geral_claro_1440.png`, `qa/app-visao-geral_escuro-C_1440.png`,
    `qa/app-visao-geral_escuro_390.png`, `qa/casca-campanha_escuro_1440.png`.
  - Esperado: o primário da capa como na tela de exemplo (`mock/A-hub.png`: "Continuar sessão" dourado cheio, texto escuro), regra 4.2
    (fundo `--accent-bright`, texto `--text-inverse`) e foco visível. Para usar o valor de fora dentro do bloco, é preciso um nome
    diferente (ex.: `--hero-accent`) ou simplesmente não redeclarar esses tokens.

- **QA-1-02** · **alta** · `src/shared/components/ThemeToggle.css` linhas 52–55
  - No **tema claro** o ícone de engrenagem (o botão que abre as Configurações, onde se troca tema e estilo) fica **creme sobre creme**:
    o `color: #1a1205` virou `var(--text-inverse)`, que no claro é `#fffaf0`. O botão vira um círculo vazio.
    Acontece na landing, `/login`, `/cadastro` (canto de cima) e no topo do celular e do tablet logados (A e C). No trilho do computador
    o ícone tem regra própria e aparece.
  - Reproduzir: `http://127.0.0.1:5173/login` em tema claro (qualquer tamanho); `http://127.0.0.1:5173/testes/app.html?rota=/campanhas&tema=light` a 820 ou 390.
    Capturas: `qa/landing_claro_1440.png`, `qa/mont/crop-gear-landing-claro.png` (recorte ampliado), `qa/app-mesa-sessao-mesa_claro_820.png` (canto superior direito).
  - Esperado: ícone escuro no claro (`--text-primary` ou `--accent-bright`), 3:1 no mínimo (componente de interface). Regressão: no
    `antes/` o ícone é visível.

- **QA-1-03** · **alta** · `src/features/sheets/dnd/rolls/DndRollsBook.css` / `DndDiceWindow.css` (cor do painel de rolagem no claro)
  - Na casca real (`app.html`), com o tema **claro** (A e C), o painel da bolinha fica com o fundo de papel creme da D&D
    (`--dsb-paper2`→`--dsb-band`), mas boa parte do texto continua com as cores do painel escuro: a aba "Rolagem" ativa (`#efe6d2`),
    "Rolagem privada", "ROLAGEM RÁPIDA", "ROLAGEM PERSONALIZADA", "RECENTES", "Nenhuma rolagem registrada", "EXEMPLOS" e as fórmulas
    somem; o título "Rolagem de dados" sai escuro sobre o palco escuro. Na aba "Meus dados" o texto de ajuda também some.
    No escuro está legível. Na prévia isolada `janela-dados.html` o painel continua escuro, porque lá o `DndBook.css` não é carregado:
    o defeito aparece quando o CSS da ficha D&D está na página, que é o caso do site logado.
    A "ilha de arte" do bloco 3 (`src/index.css`, `.dcp` troca os tokens por `--on-art*` no claro) não segura o caso: o
    `[data-theme="light"] .dsh-sheet` do `DndBook.css` repinta o fundo do `.dcp` com o papel (`--dsb-paper2`/`--dsb-band`), e a aba
    ativa usa `--ddw-bone` (claro) porque `DndDiceWindow.css` carrega depois do `DndRollsBook.css` e vence na mesma especificidade.
    As regras de cor do D&D não mudaram nesta repaginação (pode ser anterior), mas a 13.3 pede o painel combinando com A e C nos dois
    modos, e o registro do bloco 3 diz que isso foi tratado.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/visao-geral&tema=light` → clicar na bolinha (1440 e 390; no
    celular, Ferramentas → bolinha). Capturas: `qa/qa-dados-painel_claro_1440.png`, `qa/qa-dados-painel_claro-C_1440.png`,
    `qa/qa-dados-meus_claro-C_1440.png`, `qa/qa-doca-dados_claro_390.png`.
  - Esperado: painel legível nos 4 temas, só com cor (13.3: "pode mudar cor, fonte, borda…"). Ou o painel fica escuro no claro como na
    prévia (`[data-theme="light"] .dcp { color-scheme: dark }` já sugere isso), ou todos os textos dele leem os tokens de papel.

- **QA-1-04** · **alta** · `src/features/sheets/daggerheart/` (atributos da ficha; o piso de 12 px da etapa 7)
  - Na ficha DaggerHeart em janela a 1440, o último atributo sai **cortado na direita**: "Conhecimento" vira "Conheciment" e
    "Compreender" vira "Compreende", nos **dois** temas (não só no claro). No `antes/` cabia ("CONHECIMENTO" em caixa alta menor).
    Regressão do aumento da letra mínima nos rótulos e nas três ações de cada atributo.
  - Reproduzir: `http://127.0.0.1:5173/testes/dh-mestre.html` → clicar em "tESTE FADINHA" (abre a janela) a 1440×900.
    Capturas: `qa/dh-ficha-janela_claro_1440.png`, `qa/dh-ficha-janela_escuro_1440.png`; antes: `antes/dh-ficha-janela_claro_1440.png`.
  - Esperado: nenhum texto cortado (critério da 2.6). Saídas possíveis: deixar as caixas de atributo quebrarem em 2 linhas de 3, ou
    reduzir o `letter-spacing`/padding da caixa, sem descer de 12 px.

- **QA-1-05** · **média** · `src/features/sheets/daggerheart/` (cabeçalho "Armas ativas")
  - No **claro**, as bolinhas de "Proficiência" do cabeçalho preto de "Armas ativas" somem: aparece só um círculo; no escuro aparecem
    as seis. Ficam da cor do fundo do cabeçalho.
  - Reproduzir: mesma URL do QA-1-04, tema claro, 1440. Captura `qa/dh-ficha-janela_claro_1440.png` (canto direito de "ARMAS ATIVAS"),
    compare com `qa/dh-ficha-janela_escuro_1440.png`.
  - Esperado: as seis bolinhas visíveis, 3:1 contra o cabeçalho, como no escuro e no `antes/`.

- **QA-1-06** · **média** · `src/app/layouts/PrivateLayout.css` (reserva `--fab-clearance`, hoje só ≥ 901 px e sem contar a escala de texto)
  - Os botões flutuantes (Documentos/caderno, Chat, Vortable) **cobrem conteúdo** em larguras de computador estreito e com texto maior.
    `qa/scripts/fabs.cjs` rola cada rota e procura texto ou controle embaixo de cada flutuante:
    - Visão geral a **1024×768**: o botão Documentos cobre "Ver episódios" e "hoje"; Documentos e Chat cobrem "Gerenciar" de Membros.
    - Sessão (aba Fichas) a **1280×800** e **1024×768**: Chat e Documentos em cima dos cartões das fichas (Kael, Borin, Mirela) e de "Desloc.".
    - Visão geral a **1440×900 com texto a 130%**: Chat e Documentos em cima de "Jogador" de Ana e Rui na lista de Membros.
    A 1440, 820, 390 e 844 com 100% não achei nada coberto.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/visao-geral` a 1024×768 rolado até Membros;
    `…?rota=/campanhas/c1/mesa-sessao` a 1280×800. Capturas: `qa/qa-fab-visao-geral_escuro_1024.png` ("Gerenciar" embaixo do caderno),
    `qa/qa-fab-mesa-fichas_escuro_1280.png`, `qa/app-visao-geral_escuro-130_1440.png`.
  - Esperado: o pedido do dono (flutuantes não cobrem conteúdo em nenhum tamanho) e a 8.3. A reserva tem que valer em toda largura com
    flutuantes à direita e crescer com a escala do texto (ou a fileira tem que ficar fora da coluna de conteúdo).

- **QA-1-07** · **média** · `src/app/layouts/PrivateLayout.tsx` (casca nova)
  - Sem atalho "Pular para o conteúdo". Na casca nova, dentro de uma campanha, são **33 paradas de Tab** (16 do trilho + 17 do menu da
    campanha) antes do primeiro controle da página. A ordem em si está boa (trilho de cima para baixo → menu da campanha por grupos →
    conteúdo → flutuantes) e o anel de foco aparece em todas as paradas da casca (2 px `#f5cd7e`), menos nas da capa (QA-1-01).
    O atalho já não existia antes; a casca nova piorou o caminho.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/visao-geral` a 1440, Tab a partir do topo
    (`node qa/scripts/tab.cjs 1440 900 45`). Capturas `qa/qa-tab-3_escuro_1440.png`, `qa/qa-tab-21_escuro_1440.png`.
  - Esperado: WCAG 2.4.1 (contornar blocos): link "Pular para o conteúdo" como primeira parada, visível no foco, levando ao `<main>`.

- **QA-1-08** · **média** · `src/app/layouts/PrivateLayout.tsx` (folha do "Mais" da doca)
  - A folha de baixo do "Mais" (menu da campanha no celular) **não fecha com Esc**. A folha de "Ferramentas" e o painel de dados fecham.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/visao-geral` a 390×844 ou 844×390 → "Mais" → Esc.
    Captura com a folha aberta: `qa/qa-doca-mais_claro_390.png`.
  - Esperado: Esc fecha e o foco volta para o botão "Mais" (padrão de diálogo; 4.4 pede setas e Esc nos menus).

- **QA-1-09** · **média** · `PrivateLayout.css` (celular deitado) — pendência registrada pelo designer
  - A 844×390, topo (≈ 54 px) e doca (≈ 47 px) ficam fixos e somam ~26% da altura. Na lista de campanhas, o cartão "Continuar de onde
    parou" ocupa todo o resto da primeira tela; na Visão geral, a capa ocupa tudo e os números ficam cortados pela doca.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas` e `…/campanhas/c1/visao-geral` a 844×390.
    Capturas: `qa/app-campanhas_escuro_844.png`, `qa/app-visao-geral_escuro_844.png`.
  - Esperado: 8.2, "celular deitado: … topo que some ao rolar" (o registro do bloco 2 marca como não feito).

- **QA-1-10** · **baixa** · `CampaignHub.css` / agenda de "Próximas sessões"
  - Com texto a **130%** a 390, o item de "Próximas sessões" passa da tela (`scrollWidth` 409 > 390) e o "hoje" sai cortado na direita.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas` a 390 com `<html style="font-size:20.8px">`
    (`ESCALA=130` no `app.cjs`/`varre.cjs`). Captura `qa/app-campanhas_escuro-130_390.png`.
  - Esperado: sem vazamento a 130% (critério da 2.6); o item pode quebrar o título ou descer o "hoje".

- **QA-1-11** · **baixa** · contraste no claro achado pelo axe (texto curto, 12 px)
  - `.dsc-card__player` (nome do jogador nos cartões da aba Fichas da Sessão, D&D): `#877860` sobre `#f7f1df` = **3,8:1**.
  - Altherium: os `h4` dos cabeçalhos de cartão e `.alth-genesis__book` usam `--accent-dim` (`#9c6f22`) como **texto**: 4,12–4,38:1.
    A 2.1 diz que `--accent-dim` é "filete, ornamento (não é texto)".
  - Lore: selos `.lore-badge--pdf` (2,21:1) e `.lore-badge--txt` (1,57:1) com cor clara cravada no claro.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/mesa-sessao&tema=light` (aba Fichas),
    `http://127.0.0.1:5173/testes/altherium-viva.html` e `http://127.0.0.1:5173/testes/lore.html` no claro (`qa/scripts/axe.cjs`; resultado em `qa/axe.json`).
  - Esperado: 4.5:1 (texto normal). Texto em dourado no claro = `--accent-bright` (`#7a4f00`, 5,4:1 ou mais).

- **QA-1-12** · **baixa** · acessibilidade menor (axe)
  - Membros: o ponto de presença é `<span aria-label="online">` sem `role` (o rótulo é ignorado pelo leitor de tela); ordem de títulos pula nível.
  - Lista de campanhas (1440): "Entrar" tem `aria-label="Entrar em <campanha>"`; o axe acusa `label-content-name-mismatch` (o texto visível
    está contido, então o impacto é pequeno).
  - `.sidebar` e o rodapé legal do login repetem o mesmo marco sem nome único (`landmark-unique`).
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/membros` e `?rota=/campanhas`. Resultado em `qa/axe.json`.
  - Esperado: `role="img"` (ou texto escondido) no ponto; marcos com `aria-label` distintos.
  - As regras pedidas (`color-contrast`, `button-name`, `label`, `link-name`) não acusaram nada nas telas da casca (`app.html`), na landing,
    no `/login` e no `/cadastro`. `region` só aparece nas prévias isoladas, que não têm `<main>` (artefato da prévia).
    Observação: o axe não mede texto sobre imagem; a capa da Visão geral (QA-1-01) passou "sem erro" no axe e falha na medição manual.

- **QA-1-13** · **baixa** · `src/features/sheets/dnd/` (ficha D&D, pendente com o dono)
  - A 390, `ficha-abas.html` vaza mais que antes: `scrollWidth` 496 → **525**. O vazamento já existia; piorou com a letra mínima.
  - Reproduzir: `http://127.0.0.1:5173/testes/ficha-abas.html` a 390. Captura `qa/ficha-abas_escuro_390.png`.
  - Esperado: sem piora enquanto a D&D espera a decisão do dono.

- **QA-1-14** · **baixa** · `testes/casca.tsx` (só a prévia)
  - Na prévia estática da casca, a doca do celular usa o mesmo ícone de ☰ para Sessão, Wiki e Ferramentas. Na casca real (`app.html`) os
    ícones são distintos (tela, livro aberto, ☰). Só confunde quem revisa pela prévia.
  - Reproduzir: `http://127.0.0.1:5173/testes/casca.html?pagina=campanha&tema=light` a 390. Captura `qa/casca-campanha_claro_390.png`.

- **QA-1-15** · **média** · pílulas `999px` que viraram `--radius-sm` (etapa 7): interruptores quadrados
  - Das 85 trocas de `999px` por `--radius-sm` (lista tirada do `git diff 0b01df5b HEAD`), duas são **trilhos de interruptor**, que a 4.1
    manda manter pílula ("continuam pílula só o trilho do interruptor, a alça de rolagem e o polegar do slider"):
    - `src/features/vortable/components/LiveControl.css:200` `.live__switch` (30×17, "Permitir espectadores" e afins no controle ao vivo):
      trilho com canto de 3 px e bolinha redonda dentro. Conferido na tela: `rad=3px`.
    - `src/features/sheets/dnd/components/DndSpellsPanel.css:173` `.dsp-sw` (46×26, interruptor das magias da D&D): mesmo caso, pelo CSS
      (sem prévia aberta nesta aba).
  - Reproduzir: `http://127.0.0.1:5173/testes/vortable-interface.html` a 1440, canto de baixo do painel ao vivo (o interruptor em
    "Permitir espec…"). Captura ampliada 3×: `qa/qa-pilula-switch_escuro_1440.png`.
  - Esperado: trilho do interruptor redondo (`--radius-round` não serve em 30×17; usar `border-radius: 999px` ou metade da altura).
  - Também, **baixa**: o ponto ativo do carrossel de novidades (`PatchNotice.css:110`, `.patch__dot.is-on`, 24×9) virou retângulo de
    canto 3 px ao lado de pontos redondos (`qa/qa-pilula-patchdot_escuro_1440.png`, `http://127.0.0.1:5173/testes/patch.html`).
    O resto das trocas que olhei são selos, chips e barras (PV, carga, XP), onde `sm` é o que a 4.1 pede; não achei outro ponto que
    devia ser redondo e ficou quadrado nas prévias capturadas.

- **QA-1-16** · **média** · `src/features/campaigns/components/CampaignOverviewPanel.tsx` + `.css` (coerência com 5.2 e 13.2 item 2)
  - A Visão geral carrega as fichas de todos os sistemas (`getCampaignSheets`, `getCampaignDndSheets`, `getCampaignDhSheets`… e
    `getMySheet`), mas só mostra isso como texto solto: "4 fichas na mesa" (mestre) ou "Sua ficha: Thaela" (jogador). Não há o bloco
    "grupo/fichas" com nome e PV, que a 5.2 pede ("Minha ficha: nome, PV, Abrir ficha" / "Fichas da mesa: lista curta com PV") e que é o
    centro da tela de exemplo ("O grupo", `mock/A-hub.png`). Os painéis "Sessão" e "Notas" ficam quase vazios ("Sem combate",
    "Nenhuma nota registrada ainda"), e a metade de baixo parece um painel genérico, não o painel da campanha da tela de exemplo.
    Não precisa de consulta nova: o dado já está na tela.
  - Reproduzir: `http://127.0.0.1:5173/testes/app.html?rota=/campanhas/c1/visao-geral` (mestre) e `…&papel=jogador`.
    Capturas: `qa/app-visao-geral_escuro_1440.png`, `qa/qa-visao-geral-jogador_escuro_1440.png`; referência `mock/A-hub.png`.
  - Esperado: 5.2 item 2 e 13.2 item 2 (grupo/fichas com PV, a partir do que o painel já carrega).

- **QA-1-17** · **média** · `src/features/sheets/daggerheart/components/DhGmSection.tsx` + `DaggerheartSheet.css` (coerência com 5.3)
  - "Ficha(s) do mestre DH" continua com cartões dentro do painel: os jogadores (tESTE FADINHA, Marlowe Fairwind) e os NPCs são cartões
    com borda, e cada NPC tem a pílula "Visível pros jogadores" + "×" + "+ Criar personagem" tracejado. A 5.3 pedia "um painel, sem cartão
    dentro de cartão: Jogadores = lista de linhas (inicial, nome, classe · nível, PV/Fadiga/Esperança em `.num`)" e "NPCs: mesma lista, com
    o olho visível". Os adversários já têm o olho na linha (feito no bloco 2); jogadores e NPCs não. O registro do bloco 2 deixou isso para a
    etapa 5, e a etapa 5 não fala mais disso.
  - Reproduzir: `http://127.0.0.1:5173/testes/dh-mestre.html` (1440 e 390, os dois temas). Capturas `qa/dh-mestre_escuro_1440.png`,
    `qa/dh-mestre_claro_1440.png`, montagem `qa/mont/dh-mestre.png`.
  - Esperado: 5.3, "Ficha(s) do mestre DH".

- **QA-1-18** · **baixa** · coerência com 4.4 (selos e campos)
  - Cenas: o estado da cena ("JOGADA", "PRONTA", "RASCUNHO") segue em caixa alta, sem ícone (`Scenes.css:13`, `.scene-card__status`), e a
    troca de estado é um `<select>` nativo. A 4.4 pede selo em caixa normal com ícone + palavra, e `shared/components/Select` no lugar dos
    nativos; o projeto ainda tem **47** `<select>` nativos (o mesmo número que a proposta contou).
  - Reproduzir: `http://127.0.0.1:5173/testes/cenas.html` (1440). Captura `qa/cenas_escuro_1440.png`, montagem `qa/mont/cenas.png`.

### O que foi conferido e passou (sem erro aberto)

- **Varredura** (`qa/scripts/varre.cjs`, 456 combinações: todas as 44 prévias de `testes/*.html`, as 5 da casca, as 6 rotas do `app.html`,
  landing, `/login`, `/cadastro` × 1440/820/390/844 × escuro/claro; mais A a 130% e C nas telas principais). Vazamento horizontal só onde
  já havia antes (conferido na porta 5174 com o código de `0b01df5b`): `sessao.html` (968 → 909 px, melhorou), `dados.html` 390 (509, igual),
  `colecao.html` 390 (407, igual), `companheiros.html` 390 (398, igual), `altherium-mockup.html` e `rede.html` (protótipos). Novos: só
  QA-1-10 e QA-1-13. **A 820 o `medir.cjs` não tinha terminado; esta varredura cobre 820 em todas as páginas: nada novo.**
  Prévias que não abrem: `daggerheart.html` e `dh-gerenciar.html` (sem `AuthProvider`) e `rajada-dados.html` (em branco), iguais no `antes`.
- **Tokens** (`qa/scripts/tokens.cjs`, `qa/tokens.txt`): 22 pares de texto/fundo e borda/fundo nas 8 combinações (A e C × escuro e claro
  × com e sem alto contraste): **todos passam** (ex.: `--text-muted` sobre `--bg-overlay` 5,44 / 6,66 / 5,54 / 5,93; `--text-inverse` sobre
  `--accent-bright` 11,79 / 6,85 / 11,28 / 7,66). O alto contraste sobe todos os pares nos 4 temas.
- **Movimento reduzido** (`qa/scripts/movimento.cjs`, `reducedMotion: 'reduce'`): nenhuma animação longa nem infinita na casca, na Visão
  geral, na Sessão, na Wiki e nas sub-abas, nem na troca de aba. Só o cavaleiro de carregamento gira devagar (3,8 s) enquanto a página
  carrega, e some depois.
- **Abas da Sessão no celular**: uma linha que rola, setas e aba ativa à vista (`qa/mont/sessao-sub.png`). Mesa em colunas a 1440 com o
  menu aberto (palco + Iniciativa sobre o Registro), como o designer registrou.
- **Doca** (390 e 844): Campanhas · Sessão · Wiki · Ferramentas · Mais, 63 px de altura a 390 e 47 px a 844; Ferramentas abre os botões
  com o dado; sem item "Dados". O ☰ não aparece flutuante com a doca.
- **Teclado**: ordem trilho → menu da campanha → conteúdo → flutuantes, anel de 2 px dourado em todas as paradas da casca (fora QA-1-01).
- **Prévias de TD/TDA e Vampiro: não existem.** `testes/` não tem nenhuma página que monte `TerraDevastadaSheet`, `TerraDevastadaAdaptadaSheet`
  ou `VampiroSheet` (só `sistemas.html` cita "vampiro" no seletor de sistema). Não capturei essas fichas; o que o designer mudou nelas
  ficou conferido só por leitura do CSS, como ele mesmo registrou.

### Não verificado nesta rodada

- Fichas TD, TDA e Vampiro na tela (sem prévia, ver acima).
- Telas atrás do login que não têm prévia (Biblioteca, Bestiário, Galeria, Perfil, Configurações da campanha, Episódios, Notas, Quadro).
- Leitor de tela real (só o axe e a árvore de foco).
- Celular de verdade (toque, teclado virtual, `safe-area`): só emulação do Chromium.

### Placar da Rodada 1

| Gravidade | Quantos | Quais |
|---|---|---|
| Bloqueante | 0 | — |
| Alta | 4 | QA-1-01, QA-1-02, QA-1-03, QA-1-04 |
| Média | 8 | QA-1-05, QA-1-06, QA-1-07, QA-1-08, QA-1-09, QA-1-15, QA-1-16, QA-1-17 |
| Baixa | 6 | QA-1-10, QA-1-11, QA-1-12, QA-1-13, QA-1-14, QA-1-18 |

### Veredito da Rodada 1: **não pronto**

Os quatro erros altos estão em pontos que o dono vê primeiro: o botão dourado da capa (o elemento mais "novo" da Visão geral) não aparece,
a engrenagem some no tema claro, o painel dos dados fica ilegível no claro e a ficha DH corta texto. Os três primeiros são de uma linha ou
poucas linhas de CSS cada. Corrigidos esses e o QA-1-06, eu passaria para "pronto com ressalvas".

**A reformulação aparece agora?** Sim, na casca e nas telas de entrada, e de um jeito que a primeira rodada não tinha:
- **Onde aparece de verdade:** o trilho de ícones à esquerda com o menu da campanha agrupado (Jogar / Mundo / Registro) e a capa no topo,
  igual à tela de exemplo; a Visão geral com a capa grande, título grande em Fraunces (57,6 px a 1440), selos e a faixa de números; a lista de campanhas
  com cartões de capa e o "Continuar de onde parou" em destaque; a Mesa em colunas no computador largo; a doca nova do celular; e a variante
  Cartógrafo, que muda de fato a cara (Alegreya, azul-petróleo, curvas de nível no fundo). Lado a lado com `antes/casca-campanha_escuro_390.png`
  a diferença é óbvia.
- **Onde ainda parece o site antigo:**
  1. **A metade de baixo da Visão geral.** A tela de exemplo vende "O grupo" com PV, o registro de rolagens e a Wiki recente; a real tem
     quatro caixas de texto quase vazias ("Sem combate", "Nenhuma nota registrada ainda"). É a tela que o dono vai abrir primeiro (QA-1-16).
  2. **A Sessão.** Sem a faixa de iniciativa no topo nem a coluna do grupo; o palco é a caixa preta "Transmita sua tela" com o botão
     embaixo. No 1440 com o menu aberto, fica parecida com a aba Mesa antiga com um painel ao lado.
  3. **Tudo que está dentro das abas:** fichas (DH, D&D, Altherium), Cenas, Membros, Wiki, Registro. Ganharam cor, raio e letra novos, mas a
     composição é a mesma de antes (cartões em grade, cartão dentro de cartão na ficha do mestre DH, selos em caixa alta, `<select>` nativo).
     Quem entra numa campanha e vai direto para uma ficha não vai sentir a mudança.
  4. **Com o QA-1-01 aberto**, a capa perde o dourado e fica com dois botões "fantasmas"; é exatamente o que faz a tela parecer menos
     acabada que a tela de exemplo.
- Em resumo: a estrutura nova da casca está lá e é competitiva; o conteúdo das telas ainda é o do site antigo repintado. Para o dono
  "sentir" a reformulação, o próximo passo de maior retorno é a Visão geral com o grupo e as fichas (dados que a tela já tem) e corrigir
  os quatro altos.
