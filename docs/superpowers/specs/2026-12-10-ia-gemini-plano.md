# IA dentro do Vorterium (Gemini, plano gratuito)

Pedido do usuário (10/12/2026): colocar uma inteligência artificial no site que ajude **mestres e jogadores** de todas as formas úteis, com mecânicas que só uma IA consegue fazer bem. Modelo: **Gemini, no plano grátis** (projeto pessoal, pouco uso). Este documento é o plano: análise do site, o que a IA pode fazer, arquitetura, limites e fases. **Nada foi implementado ainda.**

---

## 1. O que o site tem hoje (e que a IA pode usar)

Análise feita lendo o código e as migrations (152 migrations, 40 pastas em `src/features`).

**Stack.** SPA em React 18 + Vite + TypeScript, hospedada na Vercel. Backend = **Supabase** (Auth, Postgres com RLS, Realtime, Storage). **Não existe nenhum servidor próprio**: não há `supabase/functions`, nem pasta `api/` da Vercel. O `vercel.json` só reescreve tudo para o `index.html`. Isso decide a arquitetura (seção 3): a chave do Gemini **não pode** ir para o navegador.

**Dados ricos que a IA poderia ler** (todos já protegidos por RLS, o que é uma vantagem enorme):

| Fonte | Onde | O que tem de útil |
|---|---|---|
| Wiki do mundo | `campaign_wiki_entries`, `_secrets`, `_links` | 10 tipos de entrada (personagem, local, facção, evento, item, criatura, divindade, povo, conceito, **sessão**), `summary` de 280 caracteres, `body` até 60 mil, `tags`, `facts`, conexões (pai de, aliado de...). O segredo mora em tabela à parte, só o mestre lê. |
| Cronos e Calendário | `campaign_timeline_events`, `campaign_calendars` | Linha do tempo do mundo, calendário próprio, "hoje" da campanha |
| Genealogia e Grafo | `wiki/graphPure`, `genealogy` | Relações entre entradas |
| Lores dos personagens | `character_lores` + arquivos (PDF, DOCX) | História de cada jogador, lida pelo mestre |
| Fichas | Altherium, D&D 5e, Daggerheart, Vampiro, Terra Devastada | Motor de regras determinístico no D&D (`sheets/dnd/rules`) |
| Rolagens | `dice_rolls` | Histórico completo, `SessionRecap` já resume por dia |
| Chat da campanha | `campaign_messages` (público e privado) | Conversa da mesa |
| Episódios | `campaign_sessions`, `liveSession` (sessão aberta/fechada, "A sessão acabou?") | Gatilho natural para resumir |
| Caderno e Notas | `player_notebook`, `campaign_notes` | Anotações por sessão |
| Mesa | `mesa/documents`, galeria, transmissão de tela | Documentos e imagens da sessão |
| Bestiário | `bestiary`, `personal_bestiary` | Criaturas |
| Livro de regras | `rulebook` (livro em páginas) | Regras consultáveis |
| Vortable | `vortable` (mapa, NPCs, inimigos, seguir jogador) | Combate tático |
| Busca geral | `search/searchCore` (Ctrl+K) | Busca por palavra, sem entender sentido |
| Importar ficha D&D por PDF | `sheets/dnd/import` | Só lê PDF **de formulário** de **um** modelo (JohnBard 1.4). PDF escaneado ou outro modelo: não lê. |

**Infraestrutura que já ajuda:**
- Painel de controle do dono + `SITE_FEATURES`: recurso novo nasce **guardado** (só o dono vê) e vira público com um clique. A IA entra por aqui.
- Padrão `*Pure.ts` + testes Vitest: fácil testar montagem de contexto e leitura da resposta da IA sem chamar a API.
- Janelas flutuantes (`shared/components/floating`) e o padrão "botões de ação que abrem janelas": o painel da IA se encaixa sem tela nova.
- Modo observador da conta dev (`observer.ts`) barra escrita: a IA tem que respeitar.

---

## 2. O que a IA pode fazer

Ordenado por valor para o usuário e custo de cota. **Regra de ouro: a IA propõe, a pessoa confirma.** Toda saída vira rascunho (nunca publicado, nunca gravado sozinho) e passa pelos serviços e pela RLS que já existem.

### 2.1 Para o mestre

1. **Cronista da sessão** (valor altíssimo, custo baixo). Ao encerrar a sessão (o `SessionEndPrompt` já pergunta "A sessão acabou?"), um botão "Gerar crônica" lê o chat público, as rolagens do dia (`SessionRecap`), as notas do mestre e os documentos da Mesa, e devolve: resumo narrativo, lista de fatos novos, NPCs e lugares que apareceram, **fios soltos** (ganchos abertos). Cria um rascunho de entrada Wiki do tipo `sessao` e propostas de eventos no Cronos. O mestre revisa e publica.
2. **Gerador de rascunhos do mundo.** Dentro do editor da Wiki: "gerar com IA" para NPC, local, facção, item, criatura, missão, encontro, loot, nome. Já devolve nos campos reais (`kind`, `title`, `summary` ≤ 280, `body`, `tags`, `facts`) e **sugere as conexões** do Grafo com entradas existentes. O prompt recebe o `summary` de todas as entradas como "índice do mundo" para o resultado combinar com o que já existe.
3. **Pergunte ao mundo** (memória da campanha). Caixa de pergunta no mestre: "o que o Barão sabe sobre a Ordem?", "quando os jogadores estiveram em Saltmore?". Busca em duas etapas (seção 4.3), responde **citando as entradas** usadas.
4. **Revisor de continuidade.** Cruza Wiki, Cronos, Genealogia e Lores e aponta contradições: datas impossíveis, alguém que morreu e aparece de novo, parente que não bate com a árvore, personagem em dois lugares. Devolve uma lista com "onde está o conflito" e link para as entradas.
5. **O mundo reage** (mecânica só de IA). Entre sessões: o mestre aperta "Avançar o tempo", escolhe um período e a IA lê facções, conexões de aliança e conflito, eventos recentes e ações dos jogadores, e propõe o que cada facção fez. Sai como **eventos rascunho do Cronos** e **rumores** para os jogadores ouvirem.
6. **Ganchos personalizados.** Lê as lores dos jogadores e sugere ganchos de aventura amarrados a cada personagem (inimigo do passado, parente, dívida), prontos para virarem entradas.
7. **Copiloto ao vivo** (painel lateral na Sessão, modelo mais barato e rápido). O mestre digita o que os jogadores fizeram e recebe 3 desdobramentos; pede descrição de cena, fala de um NPC "na voz dele" (usando o `body` da entrada), nome na hora, reação de uma facção.
8. **Narrar rolagem.** Botão no resultado de uma rolagem (especialmente crítico e falha crítica): uma frase de narração com o contexto da cena e da ficha. Barato e muito divertido.
9. **Montador de encontro** (D&D 5e). O **motor decide os números** (orçamento de XP, quantidade, nível), a IA escolhe criaturas do bestiário, terreno e **tática** de cada uma. A IA nunca faz conta de regra; quem faz é o código.
10. **Documentos de cena** (handouts). Carta, cartaz, diário encontrado, escrito no estilo do mundo, direto no editor de documentos da Mesa.

### 2.2 Para o jogador

1. **"Anteriormente..."** Ao abrir a campanha, um recap da última sessão **só com o que o jogador pode saber** (entradas publicadas, sessões de que ele participou, o próprio caderno). Fim do "o que aconteceu mesmo?".
2. **Pergunte ao mundo, versão jogador.** Mesma caixa, mas o contexto é só o que está publicado. Substitui o "quem era aquele NPC?" no grupo.
3. **Assistente do caderno.** Transforma anotações soltas em diário organizado, lista pendências e perguntas em aberto, e pode escrever "diário do personagem" na voz dele.
4. **Escritor de lore.** Entrevista o jogador (5 a 8 perguntas) e monta a história do personagem no formato da aba Lore, para o mestre aprovar.
5. **Regras e ficha.** "O que faz Mão Mágica?", "posso usar isso no meu turno?", "o que mudou ao subir para o nível 6?". Para D&D, a resposta usa **a ficha dele e o motor de regras** (bônus, CD, espaços) como fatos, a IA só explica em português claro.
6. **Montagem guiada de ficha.** Ajuda na criação e na subida de nível por conversa, validando cada escolha no motor da ficha.
7. **Importar ficha de qualquer PDF ou foto** (visão do Gemini). Hoje a importação só entende um modelo de PDF de formulário. Com o Gemini lendo PDF escaneado, foto da ficha de papel ou outro modelo, o resultado entra **no mesmo assistente de perguntas** (`DndImportWizard`, que já confere contra o motor). A IA vira só um novo "leitor" (`SheetRead`), igual ao arquivo `models/johnbard.ts`.
8. **Conversar com um NPC** (opcional, o mestre liga). O NPC responde usando só o que o mestre marcou como "voz e conhecimento público" dele. Bom para jogar entre sessões.

### 2.3 Para os dois

- **Busca por sentido** no Ctrl+K: "aquele ferreiro anão" acha a entrada mesmo sem a palavra exata.
- **Comando em linguagem natural** ("rola ataque com a espada longa com vantagem", "abre o grafo da facção do Barão"). Aqui entra *function calling*: a IA escolhe uma ação da lista fixa do site e **pede confirmação** antes de executar.
- **Transcrição e resumo de áudio**: o mestre sobe a gravação da sessão e o Gemini transcreve e alimenta o Cronista. Depende de cota (seção 5), então fica para o fim.
- **Imagens** (capa de entrada da Wiki, retrato, mapa de ambiente): opcional e sujeito à cota de imagem do plano grátis, que costuma ser bem menor. Só depois de tudo estável.

---

## 3. Arquitetura

### 3.1 Onde a chamada ao Gemini roda

A chave de API **nunca** vai para o navegador (qualquer jogador abriria o DevTools e levaria a chave, e a cota grátis acabaria). Opções:

| Opção | Prós | Contras |
|---|---|---|
| **Supabase Edge Function** (recomendada) | Recebe o login do usuário (JWT) e consulta o banco **como ele**, então a RLS vale sozinha: jogador nunca recebe segredo de mestre. Chave em *Secrets*. Plano grátis do Supabase inclui Edge Functions. Deploy pelo painel (editor da função) ou CLI. | Roda em Deno (TypeScript); o projeto ainda não tem pasta de funções. |
| Função serverless na Vercel (`api/ia.ts`) | Mesmo TypeScript do site | Precisa revalidar o JWT na mão e usar chave de serviço para ler o banco: mais fácil vazar segredo, e a "Nenhum cliente usa credenciais privilegiadas" do contrato de arquitetura passa a ser quebrada. |

Decisão proposta: **uma única Edge Function `ia`** (gateway). O front chama `supabase.functions.invoke('ia', { body: { acao, campaignId, ... } })`.

### 3.2 O que o gateway faz em toda chamada

1. Confere o login e se a pessoa é membro da campanha (e se é mestre, quando a ação é de mestre).
2. Confere se o recurso está ligado: flag `ia` em `site_features` (dono) e `ia_ativa` da campanha (mestre).
3. Confere cotas (por usuário, por campanha e **global**, seção 5).
4. Monta o contexto **no servidor**, com o cliente Supabase do próprio usuário (RLS decide o que ele pode ler).
5. Escolhe o modelo da ação (leve para copiloto e narração, forte para crônica e continuidade) lendo de uma **tabela de configuração**, não de constante no código, porque os nomes e limites dos modelos mudam.
6. Pede **saída estruturada** (JSON com esquema) quando a resposta vira rascunho de entrada, evento etc.
7. Registra o uso (tokens, ação, ok ou erro) e devolve. Para chat e copiloto, **streaming**.
8. Respostas repetidas (mesmo contexto, mesma pergunta) saem do cache.

### 3.3 Banco (uma migration nova, nasce com RLS)

- `ia_config` (uma linha): modelo por tipo de ação, limites padrão, interruptor geral. O dono edita.
- `ia_usage` (usuário, campanha, dia, ação, tokens, ok): base das cotas e do painel do dono.
- `ia_cache` (hash do pedido, resposta, expira em): evita gastar cota repetindo.
- `ia_campaign_settings` (campanha, `enabled`, `players_can_use`, `npc_chat`...): o mestre decide se a IA existe na campanha dele e se os jogadores usam.
- `ia_runs` (opcional, só metadados): histórico das propostas para "desfazer" e para o dono depurar. **Sem guardar o texto privado enviado.**

A migration entra no padrão do projeto (arquivo numerado, colada no chat para o usuário rodar no SQL Editor, `verify-migrations` atualizado).

### 3.4 No front (padrão do repositório)

- Nova pasta `src/features/ia/` com: `iaService.ts` (chama a função), `iaPure.ts` (montagem de prompt, leitura e validação da resposta, **tudo testável sem rede**), `useIa.ts`, componentes.
- Entrada visual única: um painel flutuante "**Cronista**" (nome provisório) na campanha, mais **botões contextuais** onde a IA faz sentido (editor da Wiki, fim de sessão, ficha, resultado de rolagem). Seguindo as preferências já registradas: visual moderno, botões chapados, editar no lugar, botões de ação que abrem janelas em vez de abas novas.
- Recurso entra em `SITE_FEATURES` como `ia` (guardado), o dono testa e libera. Fora das Novidades até liberar.
- Se for conta observadora (dev), os botões ficam desligados.

### 3.5 Contexto sem embeddings (para começar)

O campo `summary` (280 caracteres) de cada entrada da Wiki já é um índice pronto. Busca em **duas etapas**:

1. Envia o índice (título, tipo, tags, `summary` de tudo que o usuário pode ler) a um modelo leve e pergunta "quais 5 a 8 entradas importam para esta pergunta?".
2. Carrega o `body` só dessas entradas (e eventos do Cronos que as citam) e responde com o modelo principal, citando as fontes.

Para a escala de um projeto pessoal isso basta e **não exige nada novo no banco**. Se um dia a Wiki crescer demais, migra para `pgvector` do Supabase com embeddings do Gemini (aí sim vira índice de verdade, e também alimenta a busca por sentido do Ctrl+K).

---

## 4. Segurança e privacidade (o ponto mais delicado)

1. **Spoiler é bug de segurança.** O segredo do mestre está em `campaign_wiki_secrets`, inacessível ao jogador pela API. Por isso o contexto do jogador é montado com o **JWT dele**: se o banco não entrega, a IA não sabe. Nunca montar contexto de jogador com chave de serviço, nem "filtrar depois". Teste automatizado obrigatório: jogador pergunta pelo segredo e a resposta não pode conter nem a pista.
2. **O plano grátis do Gemini pode usar o que você envia para melhorar os produtos do Google, e revisores humanos podem ler**; o plano pago (basta ativar faturamento no projeto) não treina com os dados ([termos adicionais da API](https://ai.google.dev/gemini-api/terms-archive/terms_09_25_25), [resumo do Simon Willison](https://simonwillison.net/2024/Oct/17/gemini-terms-of-service)). Não consegui confirmar o texto vigente de hoje, então vale ler os termos atuais antes de lançar. Consequências para o plano: aviso claro no primeiro uso, **mensagens privadas e dados de conta (e-mail, nome real) nunca entram no contexto**, e o dono pode desligar partes (por exemplo, "o chat entra nos resumos?").
3. **Quem liga é o mestre.** Padrão: IA desligada na campanha; o mestre liga e escolhe se os jogadores usam.
4. **Prompt injection.** Texto de jogador (chat, caderno, lore) pode tentar "mandar" na IA. Esse texto vai sempre num bloco marcado como **dados**, e a IA só tem acesso a ações da lista fixa, sempre com confirmação. Nada de a IA executar ação de escrita sozinha.
5. **A chave** fica só em *Secrets* da Edge Function. Não pode ter prefixo `VITE_` (tudo com `VITE_` vai para o JavaScript público). O `.env` já está no `.gitignore`.
6. **Conteúdo**: ficção sombria é normal em RPG; o Gemini tem filtros próprios que podem recusar cenas pesadas. O gateway precisa tratar "bloqueado pelo filtro" como resposta normal ("a IA não quis escrever isso, tente reformular"), sem erro vermelho.

---

## 5. Limites do plano grátis (precisa ser tratado como restrição de projeto)

- Os limites são por **projeto** (não por chave nem por pessoa), medidos em pedidos por minuto, tokens por minuto e **pedidos por dia**, e o contador diário zera à meia-noite do Pacífico ([documentação oficial](https://ai.google.dev/gemini-api/docs/rate-limits)).
- **Os números exatos variam por modelo e mudaram bastante** (relatos de cortes grandes no fim de 2025, valores diferentes entre sites, e um guia diz que os modelos 2.5 saem do ar em 16/10/2026). Não achei uma tabela oficial pública atual; a fonte confiável é a tela de limites no **Google AI Studio** com a conta do projeto. **Primeiro passo prático: abrir essa tela e anotar os números reais dos modelos que forem usados.**
- Como a cota é **compartilhada por todos os usuários do site**, um mestre empolgado pode esgotar o dia de todo mundo. Por isso o gateway precisa de:
  - **teto por pessoa por dia** (ex.: ações pesadas contam 5, leves contam 1, "peso" configurável em `ia_config`);
  - **disjuntor global**: perto do limite, só ações leves, e a pesada vira "volte mais tarde";
  - **fila e *retry* com espera** para o limite por minuto;
  - **cache** e **contexto enxuto** (índice por `summary`, só os `body` necessários);
  - mensagem simpática ("o Cronista descansa até amanhã") em vez de erro.
- **Orçamento em chamadas** (hipótese até ver os números reais): crônica de sessão = 1 a 2 chamadas pesadas; "pergunte ao mundo" = 2 chamadas (uma leve, uma principal); narrar rolagem = 1 leve; importar ficha por foto = 1 a 3 chamadas com imagem; áudio de sessão longa é o mais caro e fica por último.
- **Plano B barato**: se o grátis apertar, ativar faturamento com **limite de gasto** costuma custar centavos para esse volume e ainda tira o treinamento com seus dados. Decisão do usuário, não minha.

---

## 6. Fases

Cada fase termina com testes, patch nas Novidades (só quando o recurso for liberado ao público) e commit. Tudo atrás da flag `ia` (guardado até o dono liberar).

**Fase 0: Fundação (obrigatória antes de qualquer recurso)**
- Conferir limites reais no AI Studio e criar a chave (só no *Secret* da função).
- Migration: `ia_config`, `ia_usage`, `ia_cache`, `ia_campaign_settings` com RLS.
- Edge Function `ia` com login, membership, flag, cota por pessoa e global, cache, modelo configurável, filtros do Gemini, *streaming*.
- Front: `features/ia` (service, pure, hook), flag em `SITE_FEATURES`, painel flutuante "Cronista", aviso de privacidade, configuração da campanha (mestre liga).
- Painel do dono: consumo do dia e interruptor de emergência.
- Primeiro recurso de ponta a ponta para validar tudo: **Narrar rolagem** (a mais simples e barata).
- Testes: montagem de contexto, parser das respostas, **teste de vazamento de segredo**, comportamento ao estourar cota.

**Fase 1: O que o mestre sente no dia seguinte** (recomendo começar por aqui)
- Cronista da sessão (resumo, fatos, fios soltos, rascunho de entrada `sessao` e eventos no Cronos).
- Gerador de rascunhos na Wiki (NPC, local, facção, item, nome) com sugestão de conexões.
- Copiloto ao vivo no painel da Sessão.
- Explicar regra, magia e característica (jogador e mestre).

**Fase 2: Memória do mundo**
- "Pergunte ao mundo" (mestre e jogador, duas etapas, com citação das entradas).
- "Anteriormente..." do jogador.
- Revisor de continuidade e fios soltos.
- Ganchos a partir das lores.
- Assistente do caderno e escritor de lore.

**Fase 3: Multimodal**
- Importar ficha por foto ou PDF qualquer (novo leitor que alimenta o assistente que já existe).
- Documentos de cena (handouts) no editor da Mesa.
- Transcrição de áudio da sessão alimentando o Cronista.

**Fase 4: Agente e mecânicas exclusivas**
- "O mundo reage" (avançar o tempo e facções).
- Comando em linguagem natural com confirmação (*function calling*).
- Montador de encontro (motor + IA) e táticas dos inimigos no Vortable.
- Conversar com NPC; busca por sentido no Ctrl+K (aqui vale ligar `pgvector`).
- Imagens (capas e retratos), se a cota permitir.

---

## 7. Riscos e como tratar

| Risco | Tratamento |
|---|---|
| Cota grátis acaba no meio da sessão | Peso por ação, teto por pessoa, disjuntor global, cache, fallback para modelo leve, mensagem amigável |
| Limites e nomes de modelo mudam | Modelo e limites em `ia_config`, nada fixo no código; reconferir no AI Studio a cada fase |
| Spoiler para jogador | Contexto sempre com o JWT do usuário; teste automatizado; segredos em tabela separada (já existe) |
| IA inventa fato do mundo | Respostas citam as entradas usadas; prompt manda dizer "não sei" quando faltar; tudo que grava é rascunho |
| IA erra regra | Números e validações vêm do **motor de regras**; a IA só explica |
| Prompt injection por texto de jogador | Texto de usuário isolado como dado; ações de escrita só por lista fixa com confirmação |
| Dados enviados ao Google no plano grátis | Aviso no primeiro uso, nada de mensagem privada ou dado pessoal no contexto, opção de faturamento |
| Filtro do Gemini recusa cena sombria | Tratado como resposta normal, com dica de reformulação |
| Latência alta durante a sessão | *Streaming* e modelo leve no copiloto e na narração |
| Complexidade do projeto | Uma função só, uma pasta `features/ia`, lógica em `*Pure.ts` testado, como o resto do site |

---

## 8. Perguntas em aberto para o usuário

1. **Começar pela Fase 0 + Fase 1?** (é o que recomendo: fundação e depois Cronista da sessão, gerador de Wiki e copiloto.)
2. **Edge Function do Supabase** como gateway (recomendado) ou prefere tudo na Vercel? A Edge Function dá segurança melhor, mas você precisa publicar a função pelo painel do Supabase (ou instalar a CLI).
3. **Privacidade**: tudo bem o plano grátis ver os textos da campanha (Wiki, crônica, chat público)? Se não, a alternativa é ativar o faturamento com teto de gasto.
4. **Nome e cara da IA** (ex.: "Cronista"): tem algum nome ou personalidade que combine com o Vorterium?
5. **IA desligada por padrão em cada campanha** (o mestre liga)? É o que proponho.
6. **Tom**: a IA pode escrever cenas sombrias e violentas de RPG, ou quer um limite do próprio site?
