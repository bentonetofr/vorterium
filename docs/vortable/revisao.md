# Vortable: revisão (REVISOR)

Escrito só pelo agente REVISOR. Não editei código de produção. Único arquivo novo de código: `src/features/vortable/qa/revisao.achados.test.ts` (3 testes `it.fails`: passam enquanto o defeito existe e ficam vermelhos no dia em que alguém o corrigir; aí é só trocar `it.fails` por `it`).

Estado verificado (rodei, não presumi):
- `npx tsc --noEmit -p .`: limpo.
- `npx vitest run src/features/vortable src/features/mesa`: 17 arquivos, 268 testes, verdes.
- `npx vitest run` (suíte inteira): na primeira leitura 130 arquivos, 1681 passam, **1 falha** (`src/styles.test.ts`), 1 skipped; causa em REV-002. Na leitura final (alguém já tinha acrescentado as duas linhas em `src/styles.ts`, linhas 126-127): **131 arquivos, 1685 passam, 0 falham**, 1 skipped; `tsc` limpo.
- `node scripts/patch-vortable-camera.mjs`: as 10 remendas aparecem como "já remendado" e o `git diff --stat` do vendor não mudou (só `vortable.js`, +22/-2). O diff bate com o `WorldScene.ts` do `cisco-mapa-maker` (+21/-2, sem commit lá). As remendas continuam aplicadas.
- Não abri o Vortable real no navegador (exige login). O que depende do motor (Phaser) e do Supabase real **não foi exercitado por ninguém**, nem por mim.

## 1. A falha da suíte inteira (resposta direta)

`src/styles.test.ts > importa todo .css do site` falha porque `features/vortable/components/NetBadge.css` e `features/vortable/components/StageNotice.css` não estão em `src/styles.ts`. **Causa: a INTERFACE** criou os dois componentes novos, cada um com `import './X.css'` dentro do `.tsx`, e não os registrou em `src/styles.ts` (arquivo compartilhado que nenhuma área dona cobria, então ninguém lembrou). Não é regressão de lógica; mas não é só teste vermelho: sem a linha em `styles.ts` o CSS chega junto do código da página, **depois** de `refine.css`/`touch.css`, e passa por cima do acabamento global (é exatamente o que o cabeçalho de `styles.ts` e o teste existem para impedir). Correção: acrescentar as duas linhas em `src/styles.ts` antes do bloco "globais" (por volta da linha 126, depois de `VortablePage.css`):

```ts
import './features/vortable/components/NetBadge.css'
import './features/vortable/components/StageNotice.css'
```

(Status na leitura final: as duas linhas já estão em `src/styles.ts:126-127` e a suíte inteira está verde. Eu não editei: foi o agente principal ou outra área.)

## 2. Veredito por área

| Área | Veredito | Resumo |
|---|---|---|
| Contrato da sala (mestre sai/recarrega, ninguém cai, só "Encerrar" fecha) | **Aprovado com ressalvas** | O desenho é sólido e os testes provam o caminho principal com a rede real (`VortableNet`) e a sessão real (`MesaSession`). Ressalvas: REV-001 (sessão encerrada pode ressuscitar), REV-003 (época provisória recarrega a zona), REV-006 (sala sem dono não tem fim nem aviso). |
| Migration `20240254` | **Aprovado com ressalvas** | Funções e tabelas existem com a assinatura certa; RLS e trigger fazem sentido. Ressalvas menores (REV-008). |
| Autoridade e segurança | **Aprovado com ressalvas** | `authority.ts` cobre bem o que o jogador pode mandar. Mas a identidade e os sinais do canal da Mesa continuam sem autoria (REV-004: o risco aceito é maior do que o relatório diz). |
| Montaria (árbitro, garupa, cavaleiro que some) | **Aprovado com ressalvas** | Máquina de estados clara e testada na rede. Falta: persistência do animal fora do controle ao vivo, ruído/estado errado do perdedor da disputa, nada exercitado com o motor (REV-005, REV-009, REV-010). |
| Motor (`WorldScene` / `vortable.js`) | **Aprovado com ressalvas** | Diff pequeno, coerente com o fonte, remendas intactas. **Não testado em navegador** (única forma de provar). |
| Testes (QA + arquiteto) | **Aprovado com ressalvas** | Fortes onde exercitam código real; ver seção 5. |
| Componentes React (`VortableNetProvider`, `PlayerStage`, `VortablePage`, `VortablePip`) | **Aprovado com ressalvas** | Sem teste automático; li o código: timers e listeners são limpos; achados REV-005/006/007. |
| Interface | **Aprovado com ressalvas** | Sem lógica quebrada; regressão real só no registro do CSS (REV-002). Acessibilidade e celular: ver seção 6. |

## 3. Contrato da sala: cumprido / parcial / não cumprido

| Regra pedida | Situação | Evidência / observação |
|---|---|---|
| Mestre recarrega e **ninguém é derrubado** | **Cumprido** (na rede de teste) | `VortableNet.sala.test.ts` "mestre recarrega com 5": nenhum `bye`, zona não recarrega, todos voltam; `sessao-mesa.qa` e `mesaSession.sala.test` provam que `live` nunca fica falso. Só com reserva (sem WebRTC no Node). |
| Mestre sai pelo "← Sair" e **ninguém é derrubado** | **Cumprido** | `VortablePage.exit()` só chama `navigate`; `MesaSession.dispose()` não encerra (`mesaSession.ts:599-624`). Teste "← Sair" em `sessao-mesa.qa`. |
| A sala só fecha com "Encerrar sessão" explícito | **Parcial** | `closed:true` só sai de `setLive(false)` e o jogador só obedece com `closes` igual ao id dele. Mas (a) qualquer membro forja `{closed:true, closes:<id>}` (aceito), (b) uma sessão já encerrada pode **voltar sozinha** (REV-001), (c) o banco guarda "fechada" mas o mestre não confia nele (REV-001). |
| Sala sobrevive a outro aparelho / armazenamento limpo | **Parcial** | Banco (se a migration rodar) + `room?` aos jogadores. Sem a migration, só vale até 30 min de ausência (`REPLY_FRESH_MS`) e depende de algum jogador ter ouvido o mestre (REV-007). |
| Identidade estável, reconexão sem duplicar | **Cumprido** | id = usuário; fantasma 25 s; testes de 10 reconexões, 3 abas, caos 500 sementes. Ressalva: "a aba mais nova" é decidida por relógio de cada máquina (REV-003/REV-011). |
| Autoridade e validação | **Parcial** | Mensagens de jogo validadas no mestre (`authority.ts`). Sinalização (`join`, `master`, `state`, `room`) continua sem autoria (REV-004). |
| Ordenação e idempotência | **Cumprido** | `q` por boneco nos dois sentidos, `zs`, hello repetido idempotente; testes de duplicada/embaralhada. Ressalva de relógio entre máquinas (REV-011). |
| Montaria com máquina de estados clara (jogador e NPC) | **Cumprido na rede, não provado no motor** | `roster.claim`, `revoke`, `denyMount`, `emitRelease`. Falhas de borda em REV-009/010. |
| Nada depende de relógio sincronizado | **Parcial** | Duas decisões comparam `Date.now()` de máquinas diferentes (REV-011). |
| Sem vazamento de timers/canais/listeners | **Cumprido** | `dispose()` limpa links, ticker (Worker terminado), timers de porta, canais; os `setTimeout` soltos checam `disposed`. Testes "nenhum timer vivo". Em `MesaSession` sobra um `setTimeout` de 3 s (`adopt`) que dispara e morre sozinho (inofensivo). |
| Banco (Supabase) cai ou a migration não existe | **Cumprido** | `roomService` degrada (`isMissing`, cache de 10 min, `VT-SALA-014` só no registro); `adopt` tem tempo limite de 3 s; testes com `down = true`. Não testado contra o Supabase real. |

## 4. Achados

Gravidade: **alta** (cai sessão / perde dado sem remédio), **média** (comportamento errado visível ou quebra de contrato em caso realista), **baixa** (borda, ruído, melhoria).

### REV-001 (média): uma sessão que o mestre ENCERROU pode ressuscitar
`src/mesa/mesaSession.ts:497-516` (`adopt`), `:518-522` (`onRoomReply`), `:578-584` (`replyRoom`).
Ao encerrar, a sessão guardada no navegador é apagada de propósito. Se o mestre recarrega depois (sempre "sem memória"), `adopt()` lê o banco; mesmo quando o banco diz **fechada** (linha com `live_id` nulo), ele manda `room?` aos jogadores. Um jogador que perdeu o aviso de encerramento (canal dele estava reconectando naquele instante) ainda guarda a sessão velha, responde, e o mestre "adota" a sessão fechada: ela volta ao ar sozinha, com o mestre sem ter apertado nada. Prova: `qa/revisao.achados.test.ts` (REV-001, `it.fails`; verifiquei que ele falha na asserção certa, `back.snap.live` deveria ser `false`).
Correção: em `adopt()`, se a leitura do banco deu `ok` e existe linha com `liveId` nulo (encerramento explícito), `finishAdopt(null)` sem perguntar aos jogadores; e em `onRoomReply` recusar resposta cujo `liveId` seja igual a `row.stage.closes` (a linha fechada já grava `closes`). Só perguntar aos jogadores quando o banco **não sabe** (sem tabela, sem linha, erro).

### REV-002 (média): `NetBadge.css` e `StageNotice.css` fora de `src/styles.ts` (a falha da suíte)
Ver a seção 1. Dono: INTERFACE (esquecimento de registro). Correção em `src/styles.ts` antes da linha 147.

### REV-003 (média): a "época" das zonas pode ser provisória e fazer jogadores recarregarem a zona
`net/VortableNet.ts:548-550` (`epochNow`), `:1005` (`peerOpened` manda `zones`), `net/VortableNetProvider.tsx:102-103,121`.
O mestre que chega **sem sala guardada** (outro aparelho, armazenamento limpo; é justamente o caso que a migration promete cobrir) tem a ligação aberta pelos jogadores em 0,1 a 0,6 s (beacon), mas o `MesaSession` só sabe o id da sessão depois de ler o banco (até 3 s) ou de os jogadores responderem (2 s). Nesse intervalo `epochNow()` cai para `restoredEpoch || msid` (o id da aba). Os jogadores guardam `zoneEpoch = msid`; quando o id real aparece, a próxima reconexão de cada jogador entrega outra época e `syncZones` conclui "sala nova" e **recarrega a zona aberta** (`VortableNet.ts:1540-1555`), sem ninguém ter salvado nada. Prova: `revisao.achados.test.ts` (REV-003, `it.fails`, falha em `[{t:'zone',id:'z1'}]` ≠ `[]`).
Correção: o mestre da rede não aceita `join` enquanto `epoch()` for nulo e não houver `restoredEpoch` (com um teto de ~4 s para o caso de sessão realmente não iniciada); ou, melhor, o provedor só cria a `VortableNet` do mestre depois de `mesa` ter `ready`. Alternativa: mandar `msid` junto de `zones` e fazer o jogador tratar "época provisória -> época real" como mesma sala.

### REV-004 (média): o "risco aceito" do QA-015 é maior do que o relatório diz
`net/VortableNet.ts:812-830` (`onBeacon`), `:855-901` (`onJoin`), `mesaSession.ts:357-384`.
Verificado por teste (`revisao.achados.test.ts`, REV-004, `it.fails`): um único sinal `{kind:'master', msid:'x', at:<futuro>}` mandado por qualquer membro faz o mestre de verdade ficar **dormente** (fecha todas as ligações, esquece a sala, `VT-SALA-008`); ele só acorda 50 s depois de o último beacon forjado, e quem forja pode repetir. Isso derruba a sessão de todos de forma mais efetiva do que o encerramento forjado documentado. Do mesmo modo, um `join` com o `from` de outro e `at` maior substitui a ligação dele (kick), pois `from` é autodeclarado no canal da Mesa. Isso é a mesma raiz do QA-015: o Realtime não diz quem mandou.
Correção real (única que fecha): um tópico privado **só do mestre** (`mesa-mestre:<campanha>`: policy em `realtime.messages` que só deixa o mestre da campanha enviar e deixa os membros receber), por onde passam `state`, `master`, `offer`/`replaced`/`kick` e `room`. Mitigação barata enquanto isso: ignorar beacon com `at > Date.now() + 5000` e exigir `at` não maior que `now`; não resolve quem forja com `at = now`, mas elimina o futuro. O relatório do arquiteto e o texto do teste "risco aceito" devem citar `master` e `join`, não só `closed`.

### REV-005 (média): a posição do animal que um jogador larga não é gravada se o mestre não está no controle ao vivo
`net/VortableNet.ts:73` (`persistNpcMove` nunca ligado em `VortableNetProvider.tsx`), `:1122-1135`, `services/vortableService.ts` (`readOnly`).
O jogador agora não grava a zona (bom: some o pop-up de permissão), e o mestre que não está com a barra do controle ao vivo também não: o cavalo que o jogador deixou no meio do mapa volta ao ponto antigo no próximo carregamento. Era o comportamento anterior, mas é uma das queixas do dono ("montar em cavalos") e continua. O arquiteto declarou como pendente; confirmo que é real.
Correção: ligar `persistNpcMove` no provedor do mestre usando `createWorldStorage` (sem `readOnly`) com atraso (juntar por animal, uns 2 s), `load` da zona, trocar o NPC, `save`, e emitir o `onZoneSaved`; o conserto do `reloadZone` no motor já evita derrubar quem está montado.

### REV-006 (média, UX/contrato): sala aberta sem mestre não tem fim visível nem para ele nem para os jogadores
`pages/VortablePage.tsx:~100-105` (`exit`), `components/VortablePip.tsx:49`, `mesaSession.ts:120-123,558`.
Com o contrato novo, "← Sair" e fechar a aba deixam a sala aberta por tempo indeterminado. Efeitos reais:
(a) No site, o mestre que saiu pelo "← Sair" não tem aviso de que a sessão continua aberta: o `MesaStreamProvider` do layout cria uma sessão de mestre que só **espelha** e não há quem mande estado (`live=false`), então o painel pode mostrar "Iniciar". (b) `VortablePip` fecha a telinha quando o mestre abre outra campanha (`here.id !== campaign.id`), o provedor se desfaz e a sala fica aberta sem dono, sem aviso. (c) O jogador dentro da sala **nunca** expira: o limite de 12 h só vale para quem entra depois (`roomToStage`, `loadResume`); `checkRoom` com o mesmo `liveId` não faz nada.
Correção sugerida: faixa para o mestre ("A sessão continua aberta para os jogadores: Voltar / Encerrar") no layout quando `vortable_salas`/resume dizem que há sala sua; no jogador, mostrar há quanto tempo o mestre sumiu e oferecer "Sair" (já existe "← Sair"), e tratar como fechada a sala cujo `master_seen_at` passou de 12 h também para quem está dentro.

### REV-007 (baixa): três prazos diferentes para a mesma ideia, e o `stage` do banco guarda dado que expira
`mesaSession.ts:123` (`REPLY_FRESH_MS` 30 min), `:134,491` e `roomService.ts:46` (12 h), migration (`check pg_column_size(stage) <= 8192`).
(a) Sem a migration e em outro aparelho, a sala só é recuperada se algum jogador ouviu o mestre nos últimos 30 min; depois disso o mestre vê "Iniciar" e, se iniciar, os jogadores trocam para uma sessão nova (zona recarrega). Documentar ou alinhar com 12 h. (b) `stage` leva a cena de imagem com a **URL assinada** (expira): quem entra com o mestre fora recebe link morto; não gravar `scene.url` no banco (gravar só `id`). (c) Se o `stage` passar de 8 KB o `upsert` falha e o aviso diz "sem a tabela (migration 20240254)": enganoso; distinguir o código do erro (`23514`).

### REV-008 (baixa): migration `20240254`
Conferido contra as migrations anteriores: `is_campaign_member(uuid, uuid)` e `is_campaign_master(uuid, uuid)` existem em `20240101000000_initial_schema.sql:111,124` (parâmetros `campaign_id_input`, `user_id_input`; chamadas posicionais, ok), ambas `security definer stable`. `campaigns(id)` e `profiles(id)` existem. Pontos:
- Trigger `vortable_salas_guard` força `master_id = auth.uid()`, `master_seen_at` e `updated_at` do servidor: correto (cliente não falsifica "visto por último"). Ele não precisa ser `security definer` (nada acessa tabela protegida): inofensivo, mas é privilégio a mais sem motivo.
- Policies: select só membro; insert/update/delete só mestre; `upsert` do cliente passa porque o mestre é membro e master. Observador dev (`ghost`) fica fora de propósito.
- Idempotente (`if not exists`, `drop policy if exists`, `create or replace`). Número 254 é o próximo livre.
- Trava de 12 h para sala abandonada: **aceitável** como defesa para quem entra; ver REV-006(c) para quem já está dentro. A linha tem uma por campanha: sem crescimento.
- Falta (não bloqueia): `revoke all ... from anon` explícito (a RLS já nega, só `to authenticated`).

### REV-009 (baixa): quem perde a disputa pelo cavalo recebe estado errado e gera ruído
`net/VortableNet.ts:1087-1091` (`denyMount`), `net/authority.ts:69-77`.
O perdedor já montou **localmente** (o motor dele achou o animal livre). O mestre o teleporta para a última posição que conhece dele (pode estar velha). O motor, ao teleportar, chama `dismount()`, que manda um `npcmove` do animal para a posição do perdedor; `authority` o descarta (correto) e registra `VT-SYNC-007 "moveu o NPC sem estar montado nele"` no registro do mestre, aparência de abuso onde só houve uma disputa normal. No computador do perdedor o cavalo já foi movido localmente para onde ele está; fica errado até a zona recarregar ou o vencedor mexer.
Correção: ao negar, o mestre também manda ao perdedor um `npcmove` com a posição **atual** do cavalo (a do vencedor, `roster.stateOf(holder)`); e `authority` ignora (sem VT-SYNC-007) `npcmove` de quem acabou de ser negado (marcar em `freed`/lista curta).

### REV-010 (baixa): arestas da montaria
- `VortableNet.ts:299`: `remember()` chama `claim(..., priority = true)` para **qualquer** `hello` que o mestre manda, inclusive o boneco do próprio mestre. O contrato diz "NPC do mestre tem prioridade"; o avatar do mestre também rouba o cavalo do jogador. Se for intencional, documentar; senão, `priority` só para `id.startsWith('npc:')`.
- `VortableNet.ts:1057-1062`: `v.released` (hello sem montaria vindo de quem tinha vaga) é ignorado; só o `npcmove` explícito posiciona o animal. Se o motor do jogador reinicia (queda dura dentro da janela de fantasma) o animal não é solto onde o cavaleiro estava. O fantasma que expira já faz isso (`emitRelease`); o hello sem montaria não.
- `reloadZone` leva só o condutor (garupa desce); documentado, mas ver se o `announce` sem montaria da garupa chega antes de o condutor reanunciar.
- O `teleport` que "desmonta o perdedor" e o `announce` extra em `mountOn` dependem do motor: **nenhum teste exercita isso**.

### REV-011 (baixa): decisões que comparam relógios de máquinas diferentes
`net/VortableNet.ts:156,864-876` (`claimAt`/`at` decide qual aba da mesma conta fica), `:812-815` (`startedAt` decide qual aba de mestre comanda), `net/protocol.ts` `makeSeq` (`q` e `zs` vêm de `Date.now()`), `:1546` (`seq > zoneSeen`).
Mesma conta em dois aparelhos com relógios diferentes: "a mais nova" pode ser a velha. Mestre que muda de aparelho com relógio atrasado: os `zs` novos ficam abaixo do que os jogadores já viram e a sincronização de reconexão (`syncZones`) não percebe zona salva (a mensagem `zone` ao vivo continua passando). Impacto pequeno, mas é exatamente "depende de relógio sincronizado".
Correção: o mestre manda o `msid` em `zones`; jogador que vê o `msid` mudar zera `zoneSeen`. Para as abas da mesma conta, usar um contador que o mestre devolve (o mestre decide a ordem de chegada, não o relógio do cliente).

### REV-012 (baixa): avisos repetidos quando o mestre recarrega
`net/VortableNetProvider.tsx:195-200` mostra o pop-up `VT-SALA-004` ("Mestre sem conexão") a cada recarga do mestre, além do banner `vt-away` (`PlayerStage.tsx:233`) e do `NetBadge` ("Esperando o mestre"). O relatório do arquiteto diz "sem pop-up de queda". Três avisos para o mesmo fato; o banner basta. Passar `popup:false` em `VT-SALA-004` (continua no registro). Também: o banner diz "O mestre saiu por um instante" mesmo quando quem perdeu o canal foi o **próprio jogador** (`silent` por mais de 40 s sem batimento); a frase deveria depender de `masterAway` com a rede do jogador ok.

### REV-013 (baixa): detalhes
- `VortablePage.tsx:164`: a tela "O mestre encerrou a sessão" aparece para quem **nunca entrou** quando o primeiro estado recebido é `closed:true` do encerramento anterior (o estado de uma sessão já fechada fica no `snap` do mestre até a próxima). Aceitável, mas diz "Obrigado por jogar" a quem não jogou.
- `mesaSession.ts:600-613`: o `send('state', {away:true})` e logo em seguida `removeChannel` no mesmo tique: se o canal ainda não escoou a mensagem, ela se perde; a rede (`master-away`) e os 40 s de silêncio cobrem, mas vale confirmar com o Supabase real.
- `handoff` de 10 s (`pipStore.ts:20`): se o mestre clica "← Sair" até 10 s depois de uma passagem telinha-página, `dispose` pula o aviso de ausência.
- O texto do `VT-SALA-005` ("não voltou em {s} segundos e a sessão foi encerrada") ficou no catálogo sem uso: correto (código não se reaproveita), só não pode voltar a ser emitido.

## 5. Os testes: o que prova e o que não prova

**Fortes** (usam código de produção de verdade, sem mock da lógica): `VortableNet.sala.test.ts` (rede real com reserva simulada), `sessao-mesa.qa.test.ts` e `mesaSession.sala.test.ts` (`MesaSession` real sobre Realtime de mentira), `roster.test.ts`/`authority.test.ts` (puros), caos por semente (500 sementes, determinístico). As asserções conferem o que o dono pediu (nenhum `bye`, `history.includes(false)` falso, um só `bye` ao fim do prazo).

**Fracos ou ausentes:**
1. Toda a rede é testada **só pela reserva** (Node não tem WebRTC); `FakeRtc` existe no harness mas o desenho de reconexão direta (`dropTimer`, `iceChecked`, `OFFER_FRESH_MS`) não prova NAT/TURN. Declarado pelo QA.
2. **Nenhum teste junta `MesaSession` + `VortableNet`** (o elo é o `roomNow` em `VortableNetProvider.tsx:102-122`): é aí que está o REV-003, e nenhum teste de React existe para provedor, `PlayerStage`, `VortablePage` ou `VortablePip`.
3. As asserções `toBeDefined()` em `follow-montaria.qa.test.ts:107,134` e `VortableNet.sala.test.ts:315` e `expect(c.rtt ?? 0).toBeGreaterThanOrEqual(0)` (`rede-mensagens.qa.test.ts:234`) quase não afirmam nada (a última é sempre verdadeira).
4. `FakeRoom` (arquiteto) e `fakeSupabase` (QA) nunca falham como o Postgres real (check de 8 KB, RLS, `PGRST205`): `roomService.ts` não tem teste próprio.
5. O teste "risco aceito" prova só `closed`; ver REV-004 (cobri `master` no meu arquivo).
6. Montaria no motor: nada. O arquiteto e o QA dizem isso com honestidade.

## 6. Interface (`docs/vortable/interface.md`)

- Regressão de comportamento: não achei lógica quebrada por mexer em apresentação. `PlayerStage` mantém os mesmos ramos (`kicked`, `replaced`, `version`, erro, sem personagem, sem mundo); os botões e `onClick` são os mesmos. `EngineStage` trocou a capa de erro pelo `StageNoticeInline` com os mesmos botões (`reload` vs "Tentar de novo"). A única regressão real é REV-002.
- Acessibilidade (conferida no código, **não** com leitor de tela): `StageNotice` usa `role=alert` para erro/aviso e `role=status` para espera, ícone `aria-hidden`: bom. `NetBadge`: botão com `aria-expanded` e `aria-label` com estado: bom; o painel é `role="dialog"` mas **não move o foco para dentro nem devolve ao botão**, e fecha com Esc/clique fora; sem armadilha de foco. Para um painel informativo seria mais correto `role="region"`/`aria-live` ou gerenciar o foco. O estado do selo ("Mestre ausente") não é anunciado quando muda (não é `aria-live`).
- Celular: o `DoorPrompt` e os pop-ups sobem para baixo da barra do topo (variável `--vt-bar-h`), coerente. Não conferi celular em pé nem telas > 1100 px (o próprio relatório diz). A barra do topo com 6 itens em 520 px continua apertada (pendência declarada).
- A galeria `testes/vortable-interface.*` é só de desenvolvimento (mesmo padrão dos outros arquivos de `testes/`).

## 7. O que ainda impede de chamar o Vortable de estável

1. **Nada do motor foi provado no navegador.** As três correções do `WorldScene` (carregar o cavalo no `reloadZone`, anunciar já montado no `create`, conferir a vaga depois do `await`) e o `teleport` que desmonta o perdedor da disputa são plausíveis na leitura, mas ninguém abriu duas contas num cavalo. É o item que mais pode me desmentir.
2. **A migration `20240254` não foi rodada nem testada no Supabase real** (RLS, trigger, upsert, cache de esquema). Sem ela o contrato funciona só enquanto o navegador do mestre guardar a sala ou algum jogador a conhecer (REV-007).
3. **A autoria dos sinais continua inexistente** (REV-004): um membro mal-intencionado derruba o mestre com um pacote. Para uma mesa de amigos é tolerável; para "estável" o fecho é o tópico só-do-mestre no servidor.
4. **A posição dos animais não persiste** fora do controle ao vivo (REV-005): o cavalo volta ao ponto antigo na próxima sessão.
5. **Sala sem dono não tem fim nem aviso** (REV-006) e uma sessão encerrada pode ressuscitar (REV-001).
6. WebRTC real (NAT/TURN) e React sem teste automático.

Resumo honesto: a arquitetura nova resolve de verdade o problema pedido (mestre recarrega ou sai, ninguém cai, a sala só fecha por decisão dele) e a prova automática desse caminho é boa. Está bem mais perto de estável, mas eu não o chamaria de estável antes de: (i) [feito: CSS registrado, suíte verde] (ii) corrigir REV-001 e REV-003 (pequenos), (iii) testar a montaria e a migration num navegador com duas contas reais, e (iv) decidir o que fazer com REV-004 e REV-006.
