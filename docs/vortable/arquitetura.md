# Vortable: arquitetura da sala (relatório do ARQUITETO)

Dono deste arquivo: agente ARQUITETO. Área: `net/`, `services/`, `resume/`, `pages/VortablePage.tsx`, `src/features/mesa/mesaSession.ts`, `room/`, montaria e seguidores (`animals/`, `follow/`, parte lógica de `people/` e `enemies/`), migrations e a remenda do motor.

## 1. Diagnóstico (o que estava errado, com arquivo e linha do código ANTES das mudanças)

| # | Defeito | Onde (antes) |
|---|---|---|
| D1 | Jogador encerrava a sessão sozinho 90 s depois de o mestre sair (`AWAY_END_MS`). | `mesaSession.ts:101, 377-381` |
| D2 | `dispose()` do mestre (trocar de tela, fechar a telinha, desmontar o provedor) mandava `ended` e fechava a sala de todos (exceto passagem de 10 s). | `mesaSession.ts:402-414` |
| D3 | Página nova do mestre sem memória respondia `viewer-join` com `liveId: null`: derrubava todos para "Aguardando". Não distinguia "fechada" de "não sei". | `mesaSession.ts:285-288` |
| D4 | A única memória da sala era `sessionStorage` (morre com a aba, não existe em outro aparelho), válida por 90 s. | `mesaSession.ts:103-124` |
| D5 | Jogador que recarregava com o mestre fora via a tela de espera: não havia fonte durável da sala. | `VortablePage.tsx:152` |
| D6 | A "época" das zonas era o id da aba do mestre: cada recarga do mestre fazia todos os jogadores recarregarem a zona; contador de zonas não sobrevivia. | `VortableNet.ts:1265-1282` |
| D7 | Queda de ligação virava `bye` na hora (pisca/duplica); depois da recarga do mestre `known` vazio e o roster apagava gente. | `VortableNet.ts:967-981, 1253` |
| D8 | O mestre repassava qualquer mensagem de qualquer id, sem conferir (falsificar boneco, mandar `env`/`zone`/`teleport`, mover NPC). | `VortableNet.ts:911-936` |
| D9 | Sem número de ordem nas posições (canal rápido desordenado): pacote velho fazia o boneco voltar. | `VortableNet.ts` |
| D10 | `onJoin` fechava uma ligação saudável se chegasse um join perdido da mesma aba. | `VortableNet.ts:787-790` |
| D11 | Pedido de entrada a cada 3-4,5 s para sempre (674 pedidos em 10 min com 5 jogadores); jogador ignorava o sinal do mestre. | `VortableNet.ts` `JOIN_EVERY_MS` |
| D12 | "Encerrar sessão" sem confirmação. | `VortablePage.tsx:104-111` |
| D13 | Motor: `reloadZone()` (mestre salvou a zona) derrubava o cavaleiro e o cavalo voltava ao ponto antigo. | `WorldScene.ts` `reloadZone` |
| D14 | Motor/site: jogador tentava gravar zona (RLS recusa) ao levar animal por saída: pop-up de permissão. Cavaleiro que sai sem descer: cavalo voltava ao ponto original. Dois jogadores montavam o mesmo cavalo (corrida). | `index.ts onNpcTransfer`, `WorldScene.mountOn` |
| D15 | `mountOn` não conferia de novo se alguém montou durante o `await` do desenho. | `WorldScene.ts mountOn` |
| D16 | Fantasmas na garupa: soltar/tirar o condutor deixava a garupa congelada na sala, ou `rides` órfão gravado na zona; "tirar todos os animais" não tirava o animal que um NPC monta. | `follow.ts release/drop`, `people.ts`, `animals.ts` |

## 2. O contrato da sala (como é agora)

**Decisão do dono, aplicada:** "← Sair" do mestre só deixa a página (`navigate`): a sala continua aberta com os jogadores (`dispose()` não encerra mais). Quem fecha a sala é a ação explícita **"Encerrar sessão"** (botão da barra, com confirmação; na telinha, o ✕ com confirmação), que chama `setLive(false)`. Teste: `qa/sessao-mesa.qa.test.ts` ("← Sair").

**Regra de ouro: a sala é do MESTRE, não da página dele. Só fecha quando ele aperta "Encerrar sessão" (com confirmação).**

### 2.1 Onde a sala mora (três lugares, nessa ordem de consulta)
1. Navegador do mestre (`localStorage`, cai para `sessionStorage`): chave `vt:mesa-live:<campanha>` (sessão) e `vt:sala:<campanha>` (rede: quem está no mapa, posições, zonas mudadas, época, ambiente em `vt:envs:<campanha>`). Validade 12 h.
2. Banco: tabela `vortable_salas` (migration 20240254, abaixo). Sem a migration tudo continua, só pelos itens 1 e 3 (aviso VT-SALA-014, só no registro).
3. Os próprios jogadores: mestre que chega sem memória manda `room?` no canal da Mesa e quem está dentro responde `room` com a sala que viu.

### 2.2 Quem decide "não há nada ao vivo"
Só um mestre que já **sabe** (`ready`): lembrou de uma sala (1 ou 2) ou perguntou ao banco (até 3 s) e aos jogadores (2 s) e ninguém conhecia. Antes disso fica **calado** (não responde `viewer-join`). Jogador que está dentro **ignora** um estado `liveId: null` que não traga `closed: true`. `closed` só é emitido por `setLive(false)`.

### 2.3 Ciclo de vida
- `setLive(true)`: novo `liveId` (a "época"), grava no banco, avisa. `setLive(false)`: `closed: true`, `ended`, banco com `closed_at`, apaga a sala guardada e `net.endRoom()`.
- `dispose()` / `suspend()` / `pagehide` do mestre: **não encerram**. Mandam `state {away:true}`, gravam resume e banco; jogadores mostram "mestre ausente" e esperam, sem pop-up de queda (a rede manda `master-away`).
- Passagem telinha <-> página: `peekHandoff` como antes (sem `away`).
- Fechar a telinha do mestre (`VortablePip.close`) e o botão da página chamam `setLive(false)` **explicitamente**, depois de confirmação.
- Jogador: sem notícia do mestre -> `masterAway` (aviso), sessão continua. Reconfere o banco a cada 30 s com o mestre fora (se o mestre encerrou enquanto ele estava fora do ar, fecha). Entrou sem notícia nenhuma em 4 s: lê o banco e entra na sala com o mestre fora.
- Sala abandonada (mestre sem sinal por 12 h, que nunca fechou) é tratada como fechada (trava de segurança, `ROOM_MAX_ABSENT_MS`).

### 2.4 Rede (VortableNet, módulos `protocol.ts`, `roster.ts`, `authority.ts`)
- **Identidade estável**: id do jogador = id do usuário; mesma conta em outra aba: a mais nova vale (`claimAt`), a antiga recebe `replaced`.
- **Fantasma**: ligação que cai NÃO vira `bye`: o boneco fica no mapa 25 s (`GHOST_MS`, contados do último sinal). Voltou: nada pisca, nada duplica. Prazo acabou: um `bye`. Saída de propósito (`leave`, fechar página, expulsão): `bye` na hora. **Mudança de contrato para QA/REVISOR**: queda curta = 0 `bye`; queda longa = 1 `bye`; reconexão = 1 `hello` (reanúncio do jogo).
- **Mestre recarrega**: `dispose()` guarda o retrato (`NetSnapshot`: hellos, últimas posições, zoneSeq, ambiente, época) e manda `master-away`; a página nova restaura tudo como fantasmas, manda beacon a cada 3 s nos primeiros 30 s, os jogadores entram em 0,1-0,6 s ao ouvir o beacon. A época das zonas é o `liveId` (estável), então **nenhum jogador recarrega a zona**. Época diferente da guardada descarta a sala velha.
- **Reentrada com backoff**: pedidos `JOIN_WAITS_MS` = 0,35; 1,2; 2,2; 3,5; 5,5; 8; 12; 15 s (+0-40 % de sorteio); zera ao abrir, ao `retry` e ao ouvir o beacon do mestre.
- **Limite**: 32 pessoas (`MAX_PEERS`); o 33º recebe `full`, espera 15-20 s (VT-SALA-012) e entra quando abre vaga.
- **Retrato a quem entra**: ambiente, todos os hellos e a última posição de cada um, lista de quem está no mapa. O jogador pede `who` de novo se a lista tem gente que ele não conhece, e **reanuncia** o próprio boneco se a lista veio sem ele (hello perdido).
- **Ordem**: posições levam `q` (relógio monotônico); atrasada/repetida é descartada por boneco, nos dois sentidos. `zs` das zonas também é por relógio (sobrevive à recarga).
- **Autoridade (mestre)** `authority.ts`: `hello/state/bye/react` só do próprio id (ou `spec:<id>`/`pip:*` para bye/react); `npcmove` só de quem está montado no animal (ou desceu há < 15 s), sem `steed/rides/saved`; `env/zone/teleport` e tipos desconhecidos descartados; mensagem > 160 KB descartada. Descarte vira VT-SYNC-007 (1 por jogador por minuto, só no registro do mestre).
- **Mestre em duas abas**: a mais nova comanda; a velha dorme e **acorda sozinha** se a nova some por 50 s.
- **Reserva**: reconhecida como falha da ligação direta também quando ela trava antes do ICE (2 falhas -> reserva).

### 2.5 Máquina de estados da montaria
`livre -> montado (condutor) -> garupa (seat back) -> descendo -> livre`

- Quem pode montar quem: qualquer jogador/NPC em animal `livre` (distância <= 46 no motor). Um animal tem **1 condutor e 1 garupa**; o mesmo id em zonas diferentes é outro animal.
- **Árbitro (mestre, `MasterRoster.claim`)**: primeiro a pedir fica com a vaga. O segundo recebe o hello repassado SEM a montaria, um `teleport` para a própria posição (o motor desmonta ao teleportar) e o aviso VT-MONT-001. NPC do mestre (`npc:`) tem prioridade: quem estava lá desce (sem direito a largar o animal). Quem caiu da rede (fantasma) **cede** a vaga a quem está aqui; se voltar, encontra o animal ocupado.
- **Cavaleiro some sem descer** (fechou a página, prazo do fantasma acabou, expulso): o mestre sintetiza `npcmove` com o animal na última posição do cavaleiro, para todos e para o motor do mestre (que grava a zona em modo de controle ao vivo). Quem estava na garupa não deixa o animal no chão.
- **Sair de zona montado**: o animal atravessa junto (`carryMount`), como já era. **Mestre salva a zona (reloadZone)**: agora o cavalo continua com o cavaleiro (correção do motor, ver 4). Montar de novo depois do `await` confere se o animal ainda está livre.
- **Seguidores (`follow.ts`)**: soltar/tirar o condutor leva a garupa junto (`npcmove` com `rides` + `bye`); `removePeople`/`removeAnimals` não deixam `rides` órfão nem `steed` de animal removido.
- **Jogador não grava zona** (`createWorldStorage(..., {readOnly:true})` no `PlayerStage`): fim do pop-up de permissão ao levar animal por saída.

## 3. O que foi feito (arquivos)

Novos: `net/protocol.ts`, `net/roster.ts`, `net/authority.ts`, `room/roomService.ts`, `supabase/migrations/20240254000000_vortable_salas.sql`.
Reescritos/alterados: `net/VortableNet.ts` (mesma API pública; `endRoom()`, `attempt`, `connected` inclui fantasmas com `connected:false` e `since`), `net/VortableNetProvider.tsx` (store da sala, época, `masterAway`), `src/features/mesa/mesaSession.ts`, `pages/VortablePage.tsx` (confirmação ao encerrar; **selo trocado pelo `NetBadge`**, pedido da INTERFACE), `components/VortablePip.tsx` (fechar encerra explicitamente), `components/PlayerStage.tsx` (1 linha: armazenamento só-leitura), `services/vortableService.ts`, `follow/follow.ts`, `people/people.ts`, `animals/animals.ts`, `errors/catalog.ts`, `src/vendor/vortable/vortable.js` (remenda do motor).

Códigos novos (só acrescentados; nenhum existente foi mudado ou reaproveitado): `VT-SALA-012` sala cheia; `VT-SALA-013` sessão encerrada pelo mestre (registro); `VT-SALA-014` sala só neste navegador (migration pendente); `VT-SYNC-007` mensagem não permitida; `VT-MONT-001` montaria ocupada (aviso ao jogador); `VT-MONT-002` animal ficou onde o cavaleiro estava; `VT-MONT-003` montaria disputada (registro do mestre). Área nova `MONT`. `VT-SALA-005` (sessão acabou sozinha) não é mais emitido; o código continua no catálogo e não deve ser reutilizado.

Testes meus: `net/roster.test.ts` (15), `net/authority.test.ts` (7), `net/VortableNet.sala.test.ts` (20: mestre recarrega com 5, jogador cai/volta, duas abas de jogador, mensagens duplicadas/fora de ordem, montaria com vaga ocupada, cavaleiro some, limite, duas abas de mestre), `mesa/mesaSession.sala.test.ts` (10).

## 4. Motor (repositório cisco-mapa-maker, sem commit)
`src/engine/scenes/WorldScene.ts`: (A) `reloadZone()` leva o cavalo com o cavaleiro (`carryMount`); (B) `create()` já anuncia o hello montado quando chega com animal; (C) `mountOn()` confere de novo se o animal continua livre depois de carregar o desenho (quem chegou primeiro fica com ele). Build `vite build -c vite.lib.config.ts` + `tsc -p tsconfig.lib.json`; copiado `dist-lib/vortable.js` e `dist-lib/types` para `src/vendor/vortable/`; `node scripts/patch-vortable-camera.mjs` aplicou todas as remendas. Diferença no repositório do site: só `vortable.js` (+22/-2 linhas). Backup do vendor anterior em `$TEMP/vendor-vortable-backup`. **Não testado no navegador** (ver 6).

## 5. O que foi RECUSADO (e por quê)
- Manter o `bye` imediato em queda (pedido implícito de QA-006/teste antigo): contradiz "sem quedas e sem duplicar"; trocado por fantasma de 25 s. QA já adaptou os testes.
- Prova de autoria forte contra um membro mal-intencionado que forja `state` no canal da Mesa (QA-015): o Realtime não diz quem mandou; só um canal só-do-mestre no servidor resolveria (um segredo de encerramento não serve: o banco é legível por todos os membros e o mestre pode retomar de outro aparelho). **Feito o que é viável**: o jogador ignora `liveId:null` sem `closed:true`, e `closed` só vale com `closes` igual ao id da sessão em que ele está (cliente com defeito, estado velho ou de outra sessão não derrubam ninguém). **Risco aceito**: quem conhece o id da sessão (todo jogador) ainda consegue forjar `{closed:true, closes:<id>}` e tirar os jogadores do mapa até o mestre reabrir. Coberto por teste (`qa/sessao-mesa.qa.test.ts`, "risco aceito"); os dois `it.todo` do QA viraram testes reais.
- (Revisto na 2ª rodada: gravar o animal fora do controle ao vivo foi FEITO, ver seção 9, REV-005.)
- Câmera cinematográfica no rosto: fora de prioridade (ver Pendências).
- Reduzir o ping de 2 s (QA-014): é guarda e custo de reserva, não risco de sessão.

## 6. Pendências e o que NÃO foi testado
- **Migration 20240254 ainda não rodada pelo dono**: sem ela a sala só vive no navegador do mestre e nos jogadores (funciona, com aviso VT-SALA-014 no registro).
- Montaria **no navegador real**: as 3 correções do motor (reloadZone, anúncio montado, conferência pós-await) e o `teleport` que desmonta o perdedor da disputa não foram exercitados com o Phaser. Teste manual: dois jogadores apertam E no mesmo cavalo; mestre salva a zona com alguém montado; cavaleiro fecha a página.
- Supabase real (tabela `vortable_salas`, RLS, Realtime) não foi testado: testes usam banco e canais de mentira.
- WebRTC real (NAT/TURN) e componentes React (`VortableNetProvider`, `PlayerStage`, `VortablePage`) sem teste automático (sem DOM no vitest).
- Garupa e `reloadZone`: só o condutor é levado; quem está na garupa desce.
- (Resolvido na 2ª rodada: o pop-up VT-SALA-004 saiu, ver REV-012.)
- Mesh entre jogadores enquanto o mestre está fora: não existe (a topologia é estrela); ninguém vê ninguém até ele voltar.
- Câmera cinematográfica no rosto dos personagens: não priorizada.

## 7. Pedidos para outras áreas
- QA: `qa/rede-sala.qa.test.ts` linha 49 não compila (`state(p.id, 100 + i * 10)` com assinatura diferente em `harness`/`state`): `tsc` acusa `TS2345`. Os 3 testes de "guardado estragado" (QA-018) agora passam (validação em `restoreSnapshot` e `MasterRoster.restore`). `follow-montaria` "soltar o CONDUTOR... não pode ficar andando" faz `sent.length = 0` depois do `release`, mas a garupa é largada (npcmove+bye) dentro do `release`; se ainda falhar, o teste precisa olhar o que saiu durante o `release`.
- INTERFACE: `NetBadge` já está na página. Dados novos para ele: `peers[i].since` (ms, sem ligação desde) e `net.attempt` (número da tentativa). Códigos novos para texto humano: VT-SALA-012 (sala cheia), VT-MONT-001 (montaria ocupada). `masterAway` continua no snapshot; "sessão encerrada" = `stage.closed` (se quiserem mostrar "O mestre encerrou a sessão" em vez de "Aguardando").
- INTERFACE (rótulo): como "Sair" não encerra mais, vale o botão "← Sair" dizer isso (ex.: dica "A sessão continua aberta para os jogadores") e, na página do mestre, a sala aberta sem ele aparecer no site (aviso `MesaLiveNotice` continua mostrando "ao vivo"). O texto da confirmação de "Encerrar sessão" está em `VortablePage.tsx`; ajustem se quiserem.
- REVISOR: conferir o contrato 2.2 (só `closed:true` fecha) e se a trava de 12 h do banco é aceitável.

## 8. Migration (colada por inteiro)

Arquivo: `supabase/migrations/20240254000000_vortable_salas.sql`. Aplicar no SQL Editor do Supabase.

```sql
-- ============================================================
-- Vorterium — Vortable: a SALA da sessão (sobrevive ao mestre)
-- Migration: 20240254000000_vortable_salas.sql
-- Aplicar após: 20240253000000_campaign_timelines.sql
-- Aplicar em: Supabase Dashboard → SQL Editor
-- ============================================================
--
-- Uma linha por campanha que diz se a sessão do Vortable está aberta, quem a abriu, o que
-- está em cena e a última vez que o mestre deu sinal de vida.
--
-- Por que existe: antes, a sala só vivia na memória do navegador do mestre. Se ele recarregava
-- a página, trocava de aparelho ou fechava o navegador, os jogadores achavam que a sessão
-- tinha acabado. Agora a sala é lida daqui: quem entra (ou recarrega) com o mestre fora
-- continua na sala, e o mestre que volta, de qualquer aparelho, retoma de onde parou.
-- A linha só vira "fechada" quando o mestre ENCERRA a sessão de propósito.
--
--   quem lê:      qualquer membro da campanha
--   quem grava:   só o mestre da campanha (a gravação é do navegador dele)
--   segurança:    quem gravou e a hora do servidor são sempre os verdadeiros (trigger)
--
-- Sem esta migration o Vortable continua funcionando: a sala fica guardada só no navegador do
-- mestre e na memória dos jogadores (aviso VT-SALA-014 no registro de erros do mestre).
-- ============================================================

create table if not exists public.vortable_salas (
  campaign_id     uuid        primary key references public.campaigns(id) on delete cascade,
  -- id da sessão aberta (a "época" da sala); null = a sessão está fechada
  live_id         text        check (live_id is null or char_length(live_id) <= 40),
  master_id       uuid        references public.profiles(id) on delete set null,
  opened_at       timestamptz,
  closed_at       timestamptz,
  -- última vez que o mestre deu sinal de vida (o servidor decide; o cliente não consegue falsificar)
  master_seen_at  timestamptz not null default now(),
  -- o que está em cena: mundo aberto, cena, documento na mesa, regras dos espectadores
  stage           jsonb       not null default '{}'::jsonb check (pg_column_size(stage) <= 8192),
  updated_at      timestamptz not null default now()
);

create index if not exists vortable_salas_open on public.vortable_salas (master_seen_at desc) where live_id is not null;


-- ── Regras que a policy sozinha não cobre ─────────────────

create or replace function public.vortable_salas_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- quem gravou é sempre a conta logada, e as horas são as do servidor
  new.master_id      := auth.uid();
  new.master_seen_at := now();
  new.updated_at     := now();
  return new;
end;
$$;

drop trigger if exists vortable_salas_guard on public.vortable_salas;
create trigger vortable_salas_guard
  before insert or update on public.vortable_salas
  for each row execute function public.vortable_salas_guard();


-- ── Policies ──────────────────────────────────────────────

alter table public.vortable_salas enable row level security;

drop policy if exists "vortable_salas: membro le" on public.vortable_salas;
create policy "vortable_salas: membro le"
  on public.vortable_salas for select
  to authenticated
  using (public.is_campaign_member(campaign_id, auth.uid()));

drop policy if exists "vortable_salas: mestre cria" on public.vortable_salas;
create policy "vortable_salas: mestre cria"
  on public.vortable_salas for insert
  to authenticated
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "vortable_salas: mestre atualiza" on public.vortable_salas;
create policy "vortable_salas: mestre atualiza"
  on public.vortable_salas for update
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()))
  with check (public.is_campaign_master(campaign_id, auth.uid()));

drop policy if exists "vortable_salas: mestre apaga" on public.vortable_salas;
create policy "vortable_salas: mestre apaga"
  on public.vortable_salas for delete
  to authenticated
  using (public.is_campaign_master(campaign_id, auth.uid()));
```

## 9. Segunda rodada (achados do REVISOR, `docs/vortable/revisao.md`)

Verificado: `npx tsc --noEmit -p .` limpo; `npx vitest run` (suíte inteira) 133 arquivos, 1699 passam, 1 skipped, 0 falham. Os 3 `it.fails` de `qa/revisao.achados.test.ts` viraram `it` e passam. Fiz teste de mutação em dois pontos (tirar a trava de `join` com hora futura e a espera de época): os testes novos ficam vermelhos sem a correção. **Nada disto foi exercitado com Phaser, Supabase ou WebRTC reais.** Nenhuma migration nova (a `20240254` continua a mesma).

- **REV-001 (feito).** `MesaSession.adopt()`: se o banco responde `ok` com linha de `liveId` nulo (encerramento explícito), o mestre finaliza "nada ao vivo" sem perguntar `room?` e guarda `closedId` (o `closes` da linha); `onRoomReply` recusa resposta com esse id. Só pergunta aos jogadores quando o banco não sabe (sem tabela, sem linha, erro, tempo esgotado). Limite honesto: sem a migration, o banco não sabe e o jogador atrasado ainda pode ressuscitar a sessão (só a resposta com id igual ao do banco é recusada, e sem banco não há id). `setLive(false)` também limpa a sessão guardada no navegador.
- **REV-003 (feito).** `VortableNet` do mestre sem a época definitiva (`epoch()` nulo e sem época restaurada) não aceita `join` por até 5 s (`EPOCH_WAIT_MS`); os jogadores repetem o pedido pelo backoff, e quando o id aparece o mestre emite um beacon para chamá-los na hora. Depois dos 5 s entra mesmo assim (sessão realmente não iniciada) com época provisória: `zones` leva `prov:true` e o jogador que vê época provisória virar a definitiva NÃO trata como sala nova (não recarrega a zona nem zera `zoneSeen`). Teste: `net/VortableNet.epoca.test.ts` e REV-003 do revisor.
- **REV-004 (mitigação feita; resto é risco aceito).** Ignorados: beacon `master` com `at` mais de 2 min no futuro (`CLOCK_SKEW_MS`) e `join` com `at` mais de 2 min no futuro. Isso fecha o ataque "um pacote deixa o mestre dormente por 1 h" e o "kick por `join` com vez no futuro". **Continua dependendo de policy em `realtime.messages`** (não fiz, pede mudança no servidor): qualquer membro pode ainda (a) forjar beacon `master` com `at` = agora (o mestre dorme até 50 s depois do último, repetível), (b) mandar `join` com o `from` de outro e `at` = agora (kick), (c) forjar `{closed:true, closes:<id>}` (QA-015), (d) mandar `state`/`room`. O `from` do `join` não pode ser conferido contra o remetente porque o Realtime de broadcast não informa quem mandou. A correção real é o tópico privado só do mestre (`mesa-mestre:<campanha>`, policy: só o mestre envia, membros recebem) por onde passariam `state`, `master`, `offer`/`replaced`/`kick` e `room`; fica como decisão do dono. O texto "risco aceito" vale para `closed`, `master` e `join`.
- **REV-005 (feito, com limite).** Novo `net/npcPersist.ts` ligado em `VortableNetProvider` só para o mestre (`persistNpcMove` + `canPersistNpc`): junta os passos do mesmo animal por 0,8 s, carrega a zona do mundo ativo, move o NPC (ou o transfere, se veio de outra zona) e salva, sem avisar "zona salva". `saved:true` só é marcado quando há mundo ativo; sem ele o motor do mestre grava como antes. Limite: só funciona com a página/telinha do Vortable do mestre aberta (é lá que mora a rede); com o mestre fora, o animal volta ao ponto antigo (a sala não grava nada sem ele). Gravação concorrente com o editor do mestre na mesma zona pode sobrescrever: aceito (o `save` do editor é o mesmo caminho do site). Falha vira VT-BANCO-010 no registro.
- **REV-006 (lógica feita; texto é da INTERFACE).** (a) A aba do site do mestre (`announce=false`, que só espelhava) agora acha a sala que ele deixou aberta (sessão guardada no navegador ou linha do banco) e mostra `live=true`, `masterAway=true`; essa aba pode ENCERRAR a sessão (`setLive(false)`), nunca abrir. A INTERFACE decide o texto ("A sessão continua aberta: Voltar / Encerrar"). (b) `VortablePip`: quando a telinha do mestre se fecha por ele ter aberto outra campanha com a sessão ao vivo, registra o novo VT-SALA-015 (pop-up de aviso "A sessão continua aberta"). (c) Jogador dentro: sem sinal do mestre por mais de 12 h (`ROOM_MAX_ABSENT_MS`), a sala vale como fechada também para ele.
- **REV-012 (feito).** `VT-SALA-004` passou a `popup:false` no provedor (continua no registro; o aviso na tela é o banner e o selo). O texto do banner "saiu por um instante" quando quem perdeu o canal foi o próprio jogador ficou para a INTERFACE (não é lógica de rede).
- **Testes fortalecidos.** `follow-montaria` (soltar só a garupa agora confere posição finita, que o condutor segue mandando estado e que a garupa não; npcmove da garupa confere `zone`/`id`/`rides`/x/y), `VortableNet.sala` (a mensagem do perdedor tem que existir), `rede-mensagens` (a latência agora espera 8 s de ping/pong e exige número finito não negativo; antes `rtt ?? 0` passava com `null`).
- **Não feito, do REVISOR:** REV-007 a REV-011 e REV-013 (baixas) ficam como estão; REV-009 (estado do perdedor da disputa) e REV-011 (relógios) continuam abertos.
