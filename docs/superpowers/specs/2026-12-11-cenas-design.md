# Cenas: o montador de cenas do mestre

Aba nova da campanha, só do mestre (recurso guardado `cenas`). Uma cena é uma tela infinita, igual à do Quadro, que já nasce com sete espaços e aceita cartões vivos da Wiki.

## Decisões do usuário (11/12/2026)

- Cena com estrutura (não um mapa mental livre).
- Os sete espaços aprovados: Palco, Elenco, Em jogo, Segredos e pistas, Caminhos, Consequências, Anotações livres.
- Abordagem C: aba Cenas que reaproveita o motor do Quadro (não refazer, nem só molduras dentro do Escudo).
- Cartão da Wiki é ligação viva (nunca cópia); só mostra e abre, não edita a entrada.
- Mostrar a cena aos jogadores e vários mestres ao vivo ficam de fora.

## Onde a cena vive

- Tabela nova `campaign_scenes` (id, campaign_id, title, status `rascunho|pronta|jogada`, position). Só o mestre da campanha lê e grava.
- Os itens da cena usam `campaign_board_items`, com `board = 'cena:<uuid da cena>'`. A RLS existente já fecha tudo que não é `geral` para os mestres.
- Apagar a cena apaga os itens (trigger).
- O motor do Quadro (`BoardCanvas`) passa a aceitar `board` do tipo cena. Tudo que o Escudo faz (arquivos só do mestre, sem cursor ao vivo) vale para a cena.

## Os sete espaços

Sete itens `frame` criados ao abrir uma cena nova, em colunas, com `data.slot` (`palco`, `elenco`, `em-jogo`, `segredos`, `caminhos`, `consequencias`, `anotacoes`). São molduras comuns: dá para mover, redimensionar e apagar. Cada uma tem uma linha de dica no título.

## Cartões vivos

- `wiki`: `data.wikiId` + `data.note` (anotação da cena, só ali). Mostra capa, nome com a cor do tipo e uma linha do resumo. Entrada apagada: "Entrada removida". Dois cliques abrem a entrada.
- `cena`: `data.sceneId`. Cartão que leva a outra cena (os caminhos). Dois cliques abrem a cena. Cena apagada: "Cena removida".
- Painel lateral com abas Wiki e Cenas: busca, filtro por tipo, clicar ou arrastar põe o cartão (arrastar para dentro de um espaço encaixa nele).
- "Puxar as conexões": ao pôr uma entrada, oferece trazer as ligadas a ela na Wiki.

## Etapas

1. Migration, tipos novos no motor, cartão `wiki` e cartão `cena` (este plano).
2. Aba Cenas: lista de cenas, cena com os sete espaços, painel Wiki/Cenas.
3. Puxar as conexões e anotação por cartão.
4. Cartões da Cronos (`cronos`, `data.eventId`, migration 20240256) e a aba "Depois" do painel: as anotações do espaço Consequências vão para a Cronos (data de hoje do calendário, primeira linha do tempo, escondido) ou para a Wiki (entrada tipo Evento, escondida) e o cartão correspondente entra na cena.
5. Fora desta entrega: mostrar a cena aos jogadores.

## Riscos

- `BoardPanel.tsx` tem quase 2000 linhas: mexer o mínimo (tipo do `board`, props de título, drop do painel).
- Sem a migration o recurso não funciona (guardado, só o dono vê, avisa o que falta).

## Revisão (11/12, mesmo dia): a cena vira documento

O usuário não gostou da cena ser "só uma cópia do quadro" e pediu algo mais automatizado e detalhado. Decisões: os quatro automatismos (ficha viva do elenco, tensões e avisos, caminhos em árvore, consequências aplicadas) e preenchimento por formulário guiado por espaço.

- `campaign_scenes.content` (jsonb, migration 20240257) guarda: palco (local, data, clima, entrada), elenco (o que quer/esconde/faz sob pressão), em jogo, segredos (quem sabe), caminhos em árvore (até 3 níveis, com efeitos e registro do que foi aplicado) e anotações. Modelo puro e testado em `scenesModel.ts`.
- Ficha viva: `entryProfile` cruza Wiki (ligações por grupo, local) e Cronos (morte, eventos). Avisos: `sceneWarnings`.
- Efeitos (`scenesApply.ts`): morte (evento de morte na Cronos), mudar relação, criar evento, revelar (publicar entrada/evento), avançar calendário. "Aconteceu" confirma e aplica; cada efeito guarda o que fez para "Desfazer".
- A Tela livre (quadro com cartões da Wiki, Cronos e cenas) continua como uma aba do editor.
- Fora: ficha de combate e bestiário (cada sistema guarda de um jeito), mostrar a cena aos jogadores.
