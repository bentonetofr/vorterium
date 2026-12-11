# QA do Vortable: relatório do testador

Escrito só pelo agente TESTADOR. Não edito código de produção: só testes novos em `src/features/vortable/qa/` e este arquivo.

Rodar tudo: `npx vitest run src/features/vortable` (a pasta `qa/` tem tudo o que eu escrevi).
Rodar uma área: `npx vitest run src/features/vortable/qa/<arquivo>`.

## Como o QA está montado

| Arquivo | O que cobre |
|---|---|
| `qa/harness.ts` | A "internet" de mentira (`World`: sala + reserva em memória com atraso, perda, duplicação, embaralhamento, pessoas cortadas, reserva fora do ar), um `RTCPeerConnection` de mentira (`FakeRtc`: abre, falha, trava, cai, canal que perde) e o `Harness` (mestre + jogadores, cada um com um "jogo" mínimo: quem ele vê no mapa, quantos hello/bye recebeu, quais "motivos de parada" já teve). Relógio falso: `h.wait(ms)`. |
| `qa/fakeSupabase.ts` | Realtime do Supabase em memória, pra testar `mesaSession.ts` (a sessão "ao vivo"). |
| `qa/rede-mestre.qa.test.ts` | Mestre recarrega, some, volta; duas/três abas de mestre; higiene de recursos. |
| `qa/rede-jogadores.qa.test.ts` | Jogador cai e volta, recarrega, abre em várias abas, entra no meio, é expulso, portas. |
| `qa/rede-mensagens.qa.test.ts` | Duplicadas, atrasadas, embaralhadas, perdidas, lixo, enormes, enxurrada; regras de "quem manda em quê"; montaria na rede (um cavalo, um cavaleiro). |
| `qa/rede-reserva.qa.test.ts` | Ligação direta (simulada) e a reserva: falha, trava, rede mista, Supabase fora do ar, canal fechado pelo servidor. |
| `qa/sessao-mesa.qa.test.ts` | `MesaSession`: mestre recarrega/cai/some, sessão que não pode acabar sozinha, duas abas do mestre. |
| `qa/follow-montaria.qa.test.ts` | Seguidores (NPC montado, garupa), soltar/tirar condutor, tirar do mapa quem está montado. |
| `qa/medidas.qa.test.ts` | Medições de tempo e de custo da reserva (saem no console como `QA-MEDIDA ...`). |
| `qa/rede-sala.qa.test.ts` | O desenho novo: sala guardada no navegador do mestre (store + época, guardado estragado), fantasmas (prazo de 25 s, sair some na hora, quedas curtas seguidas) e limite de pessoas (sala cheia espera, 32 por padrão). |
| `qa/caos.qa.test.ts` | Sessões de caos repetíveis por semente (quedas, mestre recarregando, expulsões, entradas, latência, duplicação) com a conferência de tudo no fim. Padrão: 12 sementes na reserva + 4 mistas (direta+reserva) + 1 de saída limpa. `QA_SEEDS="1-200"` varre mais; se falhar, imprime a história e a linha do tempo. |

## Linha de base (estado de ANTES das correções = `HEAD`, commit 2fdb3a4e)

Medida rodando o QA contra `git archive HEAD` (cópia fora do repositório), sem nenhuma edição dos outros agentes.

Resultado: **161 testes** na pasta `vortable` (30 que já existiam + 131 meus), **134 passam, 25 FALHAM DE PROPÓSITO, 2 `todo`**.

Os 25 que falham são provas de bug real (listados na tabela de achados). Nenhum é "teste ruim": cada um foi conferido e a falha tem causa no código de produção.

Tempos medidos no `HEAD` (rede de mentira, relógio falso):

| Cenário | Antes (HEAD) |
|---|---|
| Mestre recarrega, 5 jogadores pela reserva: todos de volta | 14,0 s |
| Mestre recarrega, 5 jogadores pela ligação direta: todos de volta | 1,4 s |
| Jogador cai sem avisar: o mestre tira o boneco em | 9,5 s |
| Jogador fecha a aba: some do mapa dos outros em | 50 ms |
| WebRTC falha sempre: 5 jogadores já pela reserva em | 4 a 5 s |
| 5 jogadores andando, 1 minuto, pela reserva | 3440 pacotes (57/s), 598 KB |
| Mestre fora 10 min: pedidos de entrada dos 5 jogadores | 674 (cerca de 1 por jogador a cada 4 s) |

## Achados

Gravidade: **cai a sessão** (jogador sai ou a sala some), **perde estado** (boneco fantasma, duplicado ou faltando, dado errado), **incômodo** (custo, aviso, comportamento estranho).
Status: aberto, corrigido, refutado.

| ID | Gravidade | O que acontece | Como reproduzir | Causa provável | Status |
|---|---|---|---|---|---|
| QA-001 | cai a sessão | A sessão "ao vivo" ACABA SOZINHA para os jogadores 90 s depois de o mestre sair da página (recarregar demorado, fechar a aba, navegador reabrindo). É exatamente o "a sala só fecha quando o mestre fechar de propósito" que o dono pediu. | `npx vitest run src/features/vortable/qa/sessao-mesa -t "demora 3 minutos"` | `src/features/mesa/mesaSession.ts:101` (`AWAY_END_MS = 90_000`) e `onTick` linhas 376-381 (zera o `liveId` do jogador e dispara VT-SALA-005) | corrigido (rodada 2) |
| QA-002 | cai a sessão | Mesmo se o mestre voltar depois de 90 s, não é a MESMA sessão: o guardado expira e ele começa com sessão vazia (os jogadores já saíram, e quem não saiu fica sem sessão). | `... sessao-mesa -t "MESMA sessão"` | `mesaSession.ts:111` (`loadResume` descarta com mais de `AWAY_END_MS`) | corrigido (rodada 2) |
| QA-003 | cai a sessão | Sem `sessionStorage` (modo privado, política do navegador, cota cheia) o mestre não consegue retomar a sessão ao recarregar: a sessão acaba. A única memória da sessão ao vivo é essa aba. | `... sessao-mesa -t "sessionStorage"` | `mesaSession.ts:105-124` (`loadResume`/`saveResume` engolem o erro; não há outra fonte: banco, ou os jogadores devolverem o `liveId`) | corrigido (rodada 2) |
| QA-004 | cai a sessão | Duas abas de mestre: a mais velha vira `dormant` PARA SEMPRE. Se a aba nova fecha (o mestre abriu a campanha duas vezes e fechou a extra), a antiga continua dormente e a sala fica SEM MESTRE até recarregar. | `... rede-mestre -t "aba nova do mestre FECHA"` | `net/VortableNet.ts` `onBeacon` (`this.dormant = true`, nada acorda) e `onTick` (`if (this.dormant) return`) | corrigido (rodada 2) |
| QA-005 | incômodo | Com o mestre fora, cada jogador manda um pedido de entrada a cada ~3,75 s para sempre (sem espera crescente): 674 pedidos em 10 min com 5 jogadores, todos pelo canal da campanha no Supabase (cota). | `... rede-mestre -t "enxurrada de pedidos"` | `VortableNet.ts` `JOIN_EVERY_MS` fixo, `sendJoin` | corrigido (rodada 2) |
| QA-006 | perde estado | Um "hello" perdido nunca é refeito: se o mestre não conhece o boneco de um jogador conectado (pacote perdido na reserva, `bye` fora de hora), ele fica invisível para todos até esse jogador reconectar. O roster só REMOVE fantasmas, nunca devolve quem falta. | `... rede-mensagens -t "reanunciado pelo próprio jogador"` e `-t "pacotes perdidos"` | `VortableNet.ts` `prune` / `masterSys('roster')`; o jogador não confere se está na lista | corrigido (rodada 2) |
| QA-007 | perde estado | Se a ligação direta TRAVA antes de o ICE começar (resposta que nunca chega), a falha não conta (`l.iceChecked` falso) e a reserva NUNCA assume: o jogador fica tentando a direta para sempre. | `... rede-reserva -t "TRAVA antes mesmo do ICE"` | `VortableNet.ts` `failNegotiation` (`if (l.via === 'direto' && (iceFailed \|\| l.iceChecked)) this.rtcFails++`) | corrigido (rodada 2) |
| QA-008 | perde estado | NÃO HÁ regra de quem manda em quê: um jogador pode anunciar o boneco de outro (`hello` com id alheio), mover ou apagar o boneco de outro (`state`/`bye` alheios), recarregar a zona de todos (`zone`), mudar hora e tempo do mundo (`env`, e isso fica guardado para quem entra) e mover qualquer NPC (`npcmove`). | `... rede-mensagens -t "quem manda em quê"` (6 testes) | `VortableNet.ts` `fromPeer`: repassa e dá `remember` em tudo que chega | corrigido (rodada 2) |
| QA-009 | incômodo | Sem limite de tamanho: 1 mensagem de 2 MB de um jogador vai para todos (a reserva do Supabase recusa pacotes grandes). 1000 `hello` de ids inventados ocupam o mapa de todos (até o teto de 500 da fila). | `... rede-mensagens -t "enorme"` e `-t "ids inventados"` | `fromPeer` sem validação de tamanho nem de id | corrigido (rodada 2) |
| QA-010 | perde estado | MONTARIA SEM ÁRBITRO: dois jogadores montam no mesmo cavalo (os dois ficam "em cima"), dois na garupa, um NPC do mestre monta no cavalo de um jogador, e o cavaleiro que caiu da rede volta com o cavalo que outro já pegou. Quem mantém a lista de "quem monta em quê" é só o `hello` (`mount`) repassado sem conferir. | `... rede-mensagens -t "montaria na rede"` (4 testes) | `VortableNet.ts` `fromPeer`/`remember`: não existe reserva do cavalo no mestre | corrigido (rodada 2) |
| QA-011 | perde estado | Soltar ou tirar o CONDUTOR de um seguidor montado deixa a pessoa da garupa CONGELADA na sala de todos (hello sem bye, sem estado novo) montada num cavalo que já parou. | `... follow-montaria -t "condutor"` (3 testes) | `follow/follow.ts` `release`/`drop` só tiram o condutor; `tick` faz `if (!d) continue` para a garupa | corrigido (rodada 2) |
| QA-012 | perde estado | Tirar do mapa o condutor (por id) deixa a garupa órfã gravada na zona: `rides` apontando para um NPC que não existe mais. | `... follow-montaria -t "garupa órfã"` | `people/people.ts` `removePeople` (filtro só por id) | corrigido (rodada 2) |
| QA-013 | incômodo (dúvida de produto) | "Tirar todos os animais" não leva o animal que um NPC está montando (`steed`): o cavalo continua dentro do NPC. | `... follow-montaria -t "tirar todos os animais"` | `animals/animals.ts` `removeAnimals` só olha `zone.npcs` | corrigido (rodada 2) |
| QA-014 | incômodo | Custo parado: 5 jogadores sem fazer nada geram ~600 pacotes por minuto na reserva (ping + pong a cada 2 s em cada ponta), mesmo quando já chegam outras mensagens que provam que a ligação vive. É só guarda (o teste falha se piorar de 700). | `... rede-reserva -t "volume da reserva"` | `VortableNet.ts` `PING_MS` | corrigido (rodada 2, guarda segue) |
| QA-015 | incômodo | Qualquer membro da campanha pode mandar um `state` sem `liveId` no canal da Mesa e encerrar a sessão de todos (o Realtime não diz quem mandou). Só se resolve com prova de autoria. Fica como `it.todo`. | `... sessao-mesa` (todo) | `mesaSession.ts` handler de `state` dos jogadores | aberto (decisão de projeto) |
| QA-016 | incômodo | Quem JÁ está online e chama `retry()` ("Usar aqui", "tentar de novo") ou `setLive(true)` de novo fica com o status preso em "conectando" para sempre (a ligação está aberta, só o status mente: selo "Conectando…" na tela). Achado pelo caos (sementes 5, 12, 24). | `... rede-jogadores -t "estado coerente"` e `... caos` | `VortableNet.ts` `startJoining`/`sendJoin` chamam `setStatus('connecting')` sem olhar se `this.link.open` | corrigido (rodada 2) |
| QA-017 | perde estado | Depois de caos longo (quedas, mestre recarregando, jogador entrando enquanto outro cai), 2 jogadores online ficavam SEM ver um ao outro para sempre (o "hello" perdido nunca era refeito, só havia limpeza de fantasma). Achado pelas sementes 36, 37, 124, 157, 161 (de 1 a 200). Mesma raiz do QA-006. | `QA_SEEDS="1-200" npx vitest run src/features/vortable/qa/caos` e `rede-mensagens -t "queda CURTA"` | `VortableNet.ts` (roster só remove) | corrigido (rodada 2: 200 sementes passam) |
| QA-018 | incômodo (raro) | Armazenamento da sala estragado: `envs` que não é lista DERRUBA o construtor do mestre (`TypeError: number 5 is not iterable`); `known` que não é objeto cria 13 bonecos fantasmas (um por letra); um hello guardado ilegível (`{quebrado`) vira boneco fantasma que é repassado a quem entra. Só acontece com o `sessionStorage` adulterado/de versão antiga, por isso é de baixa chance. | `npx vitest run src/features/vortable/qa/rede-sala -t "estragado"` (falhavam; passam na última leitura) | `VortableNet.ts` `restoreSnapshot` (`for (const env of snap.envs ?? [])`) e `net/roster.ts` `restore` (não valida o hello nem o tipo de `known`) | corrigido (rodada 3, na releitura final) |

Decisão de produto pendente (está como `it.todo`): o botão "← Sair" do mestre chama `dispose()` e manda "ended": encerra a sessão de todos. Se "sair" não deve fechar a sala, isso muda.

## O que PASSA no HEAD (e continua sendo vigiado)

- Ligação direta e reserva: 5 jogadores entram, se veem e trocam posições; 12 jogadores (acima do pedido de 6) entram sem trava de lotação.
- Mestre recarrega 3 vezes seguidas: nenhuma ligação duplicada, nenhum canal de reserva vazando, ninguém com "motivo de parada".
- Mestre fora por 10 minutos: nenhum jogador é expulso, ninguém some do mapa dos outros, todos voltam quando ele volta.
- Jogador cai e volta 10 vezes: nunca duplica a ligação nem o boneco; mesma conta em 3 abas: só a mais nova fica e as outras não ficam brigando.
- Lixo no canal (JSON quebrado, `__proto__`, árvores de 100 mil níveis): não derruba nada.
- 5000 posições + 3000 reações num segundo: ninguém cai, o mestre continua respondendo.
- Duplicadas (50%), embaralhadas (0 a 2 s), latência de 4 s por sentido: ninguém cai nem reconecta.
- Porta: resposta atrasada de pedido cancelado não confunde o pedido seguinte; 50 pedidos de uma vez resolvem certo; mestre recarregando não deixa o jogador esperando 90 s.
- Nenhum timer vivo depois de todos saírem.

## Rodadas

### Rodada 1: linha de base (HEAD)
Resultado acima. Enquanto eu escrevia, o arquiteto já estava editando `net/VortableNet.ts` (e criando `net/authority.ts`, `net/protocol.ts`, `net/roster.ts`); a rodada contra o estado em andamento está na rodada 2.

### Rodada 2: contra o código novo do arquiteto (fantasmas, época/armazenamento, limite, autoridade, montaria)
- Adaptei 4 testes ao desenho novo (decisões legítimas, não bugs): quem cai agora fica como FANTASMA no mapa por 25 s (`GHOST_MS`) em vez de sumir em 10 s (o teste "cada queda vira um bye e um hello" virou dois: queda curta = nenhum bye, queda longa = um bye e um hello); o cavaleiro que caiu cede a vaga do cavalo; `ghostMs`/`store`/`epoch`/`maxPeers` entram por `h.master('M', { net: {...} })`.
- Achados novos: QA-016 (status preso em "conectando") e QA-017 (visão que diverge depois do caos), ambos corrigidos na própria rodada.
- Durante a rodada vi 3 regressões passageiras no código em obras (mestre recarrega com 9 "hello" em vez de 5, época nova não descartava a sala antiga, 2 montam o mesmo cavalo): sumiram na leitura seguinte do código; não ficou nada aberto.
- Resultado: tudo verde (228 testes, 2 `todo`), caos com 200 sementes.

### Rodada 3: o desenho novo por completo
- Novo arquivo `qa/rede-sala.qa.test.ts` (25 testes): sala guardada (o mestre guarda sozinho enquanto joga; recarregar mostra todo mundo no lugar a quem entra na hora; o fantasma de quem saiu enquanto o mestre recarregava some; época diferente descarta a sala antiga; armazenamento que explode, 12 tipos de guardado estragado), fantasmas (prazo exato de 25 s, fechar a aba e ser expulso somem na hora, 5 quedas curtas seguidas sem bye nem cópia dupla, recarregar a página com o fantasma ainda no mapa) e limite (sala cheia espera sem ser expulsa e entra quando abre vaga, quem recarrega volta à própria vaga, 32 padrão e o 33º espera).
- Achado novo: QA-018 (guardado estragado): 3 testes falharam e o arquiteto corrigiu em seguida; na releitura final tudo passa.
- Caos: 1 a 500 sementes na reserva passam.
- Rodada seguinte à 3 não achou nada novo além do QA-018, que está nos testes.

## Falhas que ficaram DE PROPÓSITO (estado final desta leitura)
- Nenhum teste falhando. Só 2 `it.todo`: botão "← Sair" do mestre (decisão de produto) e `state` forjado por membro da campanha (QA-015, precisa de prova de autoria).
- Última leitura: 15 arquivos, 253 passam, 2 `todo`; `npx tsc --noEmit -p .` limpo. O teste do arquiteto `VortableNet.sala.test.ts` chegou a falhar uma vez no meio do trabalho dele e depois passou.

## Não deu para testar

- O motor de verdade (`WorldScene`: montar, desmontar, garupa, colisão): é um bundle do Phaser que exige DOM (`window`) e vive em outro repositório. Testei só o que passa pela rede e o que o site faz com os dados (seguidores, tirar do mapa). A física da montaria (cavalo "desaparecendo", vaga ocupada decidida pelo motor) precisa de teste manual no navegador ou de um ambiente de DOM (jsdom/happy-dom não estão instalados).
- Supabase Realtime de verdade (WebSocket, limites de cota, reconexão do cliente): usei um Realtime em memória. A reserva "real" só foi tocada pela página `/testes/rede.html` por BroadcastChannel.
- WebRTC de verdade só na página `/testes/rede.html` (duas abas no navegador embutido); no Node foi um `RTCPeerConnection` de mentira, que prova a lógica da rede mas não NAT, TURN ou ICE reais.
- Componentes React (`VortableNetProvider`, `PlayerStage`): sem DOM no vitest do projeto.
