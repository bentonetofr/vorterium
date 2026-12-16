# DaggerHeart: material de terceiros retirado do site

Retirado de `public/` na branch `lancamento` (relatório `docs/lancamento-publico/00-relatorio-completo.md`, seção A.2).
Esta pasta **não vai para o site**: só `public/` é publicada.

| Aqui | Era | O que é |
|---|---|---|
| `livro-basico-leitor.pdf` | `public/livros/daggerheart-livro-basico-leitor.pdf` | Livro Básico em português da Jambô (PDF) |
| `livros-paginas-avif/` | `public/livros/daggerheart/` | As 372 páginas do mesmo livro, em imagem |
| `cartas/` | `public/dh/cartas/` | 189 imagens de cartas de domínio |
| `capa-daggerheart.webp` | `public/sistemas/capas/daggerheart.webp` | Capa do livro |

A licença da Darrington Press (DPCGL) proíbe escanear ou compartilhar páginas, cartas e arte. Não há autorização
por escrito no projeto. O texto dos dados do jogo (classes, cartas em texto) continua no código; só as imagens
e o livro saíram.

## O que fica sem funcionar enquanto isso

- O livro do DaggerHeart some da Biblioteca e da Mesa (`DAGGERHEART_BOOK_AVAILABLE = false` em `src/features/rulebook/daggerheartBook.ts`).
- As cartas de domínio mostram o nome (texto alternativo) no lugar da imagem.
- O cartão do sistema usa o ícone no lugar da capa.

## Para voltar (só com autorização escrita da Jambô e da Darrington Press)

1. Mover os arquivos de volta para os caminhos da coluna "Era".
2. Pôr `DAGGERHEART_BOOK_AVAILABLE = true` e a linha `cover` de volta no catálogo (`src/shared/constants/systems.ts`).

Observação: os arquivos continuam no histórico do git. Se o repositório do GitHub for público, as cópias antigas
seguem baixáveis por lá (ver pergunta 7 do relatório).
