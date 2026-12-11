# Vortable: interface (levantamento e polimento)

Dono deste arquivo: agente de INTERFACE. Escopo: `*.css` e componentes de apresentação do Vortable. Rede, sessão e montaria são do ARQUITETO.

## Como foi verificado
- Não deu para abrir a página real do Vortable no navegador embutido (exige login; entrar com a conta do dono não é algo que eu faça). `/testes/rede.html` é só um painel de rede, sem os nossos componentes.
- Criei a galeria `testes/vortable-interface.html` (só no `npm run dev`), com dados de mentira: `?secao=rede|editor|live|avisos|toque|porta|erros|espectador` e `?tema=claro`. Os componentes novos e os de apresentação (NetBadge, StageNotice, EditorBar, ModeButton, TouchControls, DoorPrompt, VtErrorPopups) aparecem de verdade; a barra do controle ao vivo e a do espectador são markup estático com as mesmas classes (os originais precisam do motor e do login).
- Conferido em 1024x768 (tablet), 844x390 (celular deitado) e ~870 px de largura (painel do navegador), no tema escuro; editor e controle ao vivo também no tema claro. Não conferi telas maiores que 1100 px nem celular em pé.
- Dica de dev: depois de editar CSS, o servidor do Vite às vezes serve a versão antiga (vi acontecer com o DoorPrompt.css). `touch` no arquivo resolve.

## O que existe (inventário)
Faixa de cima da página (`VortablePage.tsx`, do arquiteto): Sair, nome da campanha, Mundos, Iniciar/Encerrar sessão, selo de rede, Erros, Tela cheia.
Mestre: ModeButton (olho/ferramentas), EditorBar (nome da zona, Nova, Abrir, Mundo, Exportar, Importar, desfazer/refazer, Personagem, Salvar, Testar), SceneBar (Ao vivo/Pausa), LiveControl (barra de 13 ferramentas e painéis: Zonas, Jogadores, Conversa, NPCs, Seguir, Gerador, Inimigos, Animais, Espectadores, Hora, Tempo, Vento, Sons), PlayersManager, DoorPrompt (pedido para sair da zona).
Jogador: PlayerStage (jogo + avisos), SpectatorStage, TouchControls (joystick, correr, interagir, zoom), RotateHint, SheetFab, VortableTools (botões flutuantes), VortableFab.
Avisos: VtErrorPopups (pop-ups VT-*), VtErrorsButton (lista do mestre), EngineStage (carregando/erro do motor).

## Achados e o que foi feito
| Onde | Problema | Feito |
| --- | --- | --- |
| Selo de rede (barra) | só "N online" ou "Conectado · 42 ms", sem dizer quem caiu, por onde entrou, nem o que significa; texto técnico ("reserva") sem explicação; em pílula | Novo `NetBadge`: ponto colorido + frase humana ("Conectado", "Conexão lenta", "Conectando…", "Mestre ausente · esperando ele voltar", "Sem conexão"); clique abre explicação e, para o mestre, a lista de quem entrou (online/sem conexão, direto/pela reserva, ms). **Ainda não ligado à página** (ver Pedidos). O CSS do selo antigo também perdeu a pílula |
| Avisos no palco do jogador | capas soltas: frase + botão empilhados, códigos VT-* como texto principal ("O mestre tirou você", "VT-SYNC-004 Você e o mestre estão com versões diferentes...") | Novo `StageNotice`: ícone por tom (espera/info/atenção/erro), título curto, explicação, botões, dica; o código VT-* vira detalhe pequeno embaixo. Usado em PlayerStage (tirado da sessão, aberto em outra aba, versão diferente, erro do boneco, sem personagem, sem mundo, carregando) e no erro do EngineStage |
| Pedido de saída de zona (DoorPrompt) | canto de baixo à direita: em celular/tablet fica em cima dos botões de andar; cores fixas | Em telas de toque/≤900 px sobe para baixo da faixa do topo; em celular deitado vira uma linha só; cores do tema |
| Pop-ups de erro | em celular (≤560 px) ficavam embaixo, em cima do joystick; texto grande demais deitado | Ficam sob a faixa do topo; deitado: texto menor, sem a linha de gravidade; posição pela variável `--vt-bar-h` |
| Barra do controle ao vivo | rolava sem nenhuma pista de que havia mais ferramentas; bordas brancas fixas (somem no tema claro); menu colidia com os botões de modo/cena abaixo de 1100 px | Brilho nas pontas quando rola (scroll shadows); bordas e destaques com tokens; limite subiu para 1200 px |
| Chips e botões em pílula (Espectador, Controle, Zoom de toque, selo de rede, aviso de porta) | contra o estilo do site | Trocados por cantos `--radius-md`; contadores e interruptores continuam redondos |
| `.live__seg` | duas definições conflitantes (uma morta) | Removida a morta |
| Editor (≤1280 px) | só ícones: Salvar e Testar sem nome | Salvar e Testar mantêm o nome até 720 px |
| Painéis Animais/Gente/Inimigos | mensagem técnica ao arrastar ("remenda da câmera (node scripts/...)") | Texto humano |
| Biblioteca de NPCs | "Falta rodar a migration…" solto | Frase em português com a migration entre parênteses |
| RotateHint | fundo azul-escuro fixo (ruim no tema claro) | Usa `--bg-void` |

## Pedidos para outras áreas (arquiteto / agente principal)
1. `pages/VortablePage.tsx`: trocar o `<span className="vortable-page__net ...">` pelo `NetBadge` (as props já existem em dados que a página tem). Trecho pronto:
```tsx
import { NetBadge } from '../components/NetBadge'
...
{campaign && (
  <NetBadge
    role={campaign.role === 'master' ? 'master' : 'player'}
    status={vnet.status}
    transport={vnet.transport}
    rtt={vnet.rtt}
    masterAway={mesa.masterAway}
    peers={vnet.peers.map((p) => ({ id: p.id, name: p.name, online: p.connected, via: p.via, rtt: p.rtt, spectator: p.role === 'spectator' }))}
  />
)}
```
2. Mesma página: a tela "Aguardando o mestre liberar o Vortable…" e o erro "(a migration 20240194 já foi aplicada no Supabase?)" podem usar `StageNotice` (tom `wait` e `error`).
3. Dado que falta: `vnet.peers` só lista quem já entrou. Para o mestre ver "Davi: sem conexão há 2 min" e para o jogador ver quanto tempo falta de reconexão, a rede precisa expor `lastSeen`/`since` por pessoa e, no jogador, o número da tentativa de reconexão. A interface mostra o que existe hoje.
4. Quando a sala continuar aberta com o mestre fora, o jogador já vê "Mestre ausente · esperando ele voltar" (usa `mesa.masterAway`); se o arquiteto criar um estado "sessão encerrada pelo mestre" distinto de "mestre ausente", é preciso um campo para a interface mostrar "O mestre encerrou a sessão".

## Pendente / ideias
- Câmera cinematográfica no rosto dos personagens: só anotado (fica para depois).
- Cabeçalho da página (`VortablePage.tsx`) com 6 itens aperta em 520 px; a limpeza passa pelo arquiteto (arquivo dele).
- LiveControl: 13 ferramentas numa barra só; agrupar (Cena | Gente | Ambiente) em menus ajudaria no celular, mas mexe na estrutura do componente (779 linhas), então ficou fora desta rodada.
- Não testado: página real com motor (login), RotateHint em aparelho de toque real, foco por teclado nos painéis.

## Segunda rodada (depois do arquiteto)
O arquiteto ligou o `NetBadge` na página. Feito agora:
- **Textos humanos no catálogo**: VT-SALA-012 ("Sala cheia por enquanto": fique nesta tela, você entra sozinho quando alguém sair) e VT-MONT-001 ("Esse animal já tem cavaleiro": outra pessoa montou um instante antes, nada foi perdido). Só o texto mudou; códigos e severidade iguais.
- **"← Sair" do mestre** ganhou dica ("Sai desta tela. A sessão continua aberta para os jogadores"). **"Encerrar sessão"** ficou separado por um divisor, em vermelho, com dica "Fecha a sala para todos" e a confirmação agora diz "Isso fecha a sala para todos... Se for só um intervalo, use ← Sair". (Rótulos e dicas em `VortablePage.tsx`; lógica intocada.)
- **NetBadge com dados novos**: jogador vê "Reconectando… · tentativa N" (a partir da 2ª tentativa, `net.attempt`); mestre vê no detalhe "Davi: sem conexão há 12 s" (`peers[i].since`, atualiza a cada segundo com o detalhe aberto).
- **"Mestre ausente" tranquilizador**: selo "Esperando o mestre · a sala continua aberta" (ponto da cor de destaque, sem piscar) e, com o jogo aberto, um aviso calmo no alto: "O mestre saiu por um instante. A sala continua aberta e você volta ao jogo sozinho quando ele voltar."
- **"O mestre encerrou a sessão"** (`stage.closed`) com `StageNotice` e botão "Voltar à Mesa"; a espera comum também virou `StageNotice`.
- Verificado na galeria (`?secao=rede` e `?secao=avisos`, 800 px e 844x390). `tsc` limpo; `vitest run src/features/vortable src/features/mesa`: 16 arquivos, 266 testes passando.
- Não testado: a página real com os dados vivos (login); se `stage.closed` chega ao jogador na prática depende do canal da Mesa (coberto pelos testes do arquiteto, não por mim).
