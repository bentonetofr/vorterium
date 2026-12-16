import type { BookTocEntry, PageBook } from './pageBook'

// ────────────────────────────────────────────────────────
// Livro Básico de DaggerHeart (edição brasileira, Jambô): as 372 páginas em AVIF e o sumário. Os números do sumário são os
// impressos no livro (página 5 do arquivo); a página impressa 1 é a 3 do arquivo, então arquivo = impressa + 2.
// ────────────────────────────────────────────────────────

const OFFSET = 2
const t = (level: 1 | 2 | 3, title: string, printed: number): BookTocEntry => ({ level, title, page: printed + OFFSET })
const f = (level: 1 | 2 | 3, title: string, filePage: number): BookTocEntry => ({ level, title, page: filePage })

const TOC: BookTocEntry[] = [
  f(1, 'Capa', 1), f(1, 'Créditos', 4), f(1, 'Sumário', 5),
  t(1, 'Introdução', 4),
  t(2, 'Boas-vindas a Daggerheart', 4), t(2, 'Como usar este Livro', 7), t(2, 'O que é preciso para jogar', 8), t(2, 'Princípios dos jogadores', 9), t(2, 'Uma mesa para todos', 9),
  t(1, 'Capítulo 1: Preparando-se para a aventura', 11),
  t(2, 'Sobre o mundo', 11), t(2, 'Criação de personagem', 13), t(2, 'Exemplo de personagem', 22), t(2, 'Domínios', 24), t(2, 'Classes', 27),
  t(3, 'Bardo', 28), t(3, 'Druida', 30), t(3, 'Feiticeiro', 36), t(3, 'Guardião', 38), t(3, 'Guerreiro', 40), t(3, 'Ladino', 42), t(3, 'Mago', 44), t(3, 'Patrulheiro', 46), t(3, 'Serafim', 50),
  t(2, 'Ancestralidades', 52), t(2, 'Comunidades', 72), t(2, 'Orientação adicional', 82),
  t(1, 'Capítulo 2: Jogando aventuras', 87),
  t(2, 'Ritmo de jogo', 87), t(2, 'Mecânicas principais', 89),
  t(3, 'Dados de dualidade', 90), t(3, 'Evasão', 91), t(3, 'PV e limiares de dano', 91), t(3, 'Pontos de fadiga', 92), t(3, 'Testes', 92), t(3, 'Rolagem de dano', 98), t(3, 'Teste de reação', 99),
  t(3, 'Vantagem e desvantagem', 100), t(3, 'Cartas de domínio', 101), t(3, 'Condições', 102), t(3, 'Mapa, alcance e movimento', 103), t(3, 'Alvos e grupos', 104),
  t(3, 'Cobertura, visão e escuridão', 104), t(3, 'Ouro', 104), t(3, 'Repouso', 105), t(3, 'Morte', 106), t(3, 'Regras adicionais', 107),
  t(2, 'Boas práticas de jogo', 108), t(2, 'Subindo de nível', 109), t(2, 'Equipamento', 112),
  t(3, 'Armas principais', 115), t(3, 'Armas secundárias', 124), t(3, 'Armaduras', 126),
  t(2, 'Tesouro', 129), t(2, 'Exemplo de jogo', 134),
  t(1, 'Capítulo 3: Conduzindo aventuras', 140),
  t(2, 'Introdução', 140), t(2, 'Orientações principais', 140), t(2, 'Mecânicas do mestre', 148),
  t(3, 'Testes do mestre', 148), t(3, 'Pedindo testes', 148), t(3, 'Fazendo movimentos', 149), t(3, 'Medo', 154), t(3, 'Dificuldade dos testes', 157), t(3, 'Testes dos adversários', 160),
  t(3, 'Contagens regressivas', 162), t(3, 'Ouro, equipamento e tesouro', 165), t(3, 'Interpretando NPCs', 166), t(3, 'Mecânicas opcionais', 168),
  t(2, 'Sessão zero e segurança', 169), t(2, 'Conduzindo uma sessão', 173), t(2, 'Conduzindo uma one-shot', 184), t(2, 'Conduzindo uma campanha', 185),
  t(1, 'Capítulo 4: Adversários e ambientes', 193),
  t(2, 'Usando adversários', 193), t(2, 'Escolhendo adversários', 197), t(2, 'Fichas dos adversários', 209), t(2, 'Usando ambientes', 240), t(2, 'Fichas dos ambientes', 242),
  t(1, 'Capítulo 5: Cenários de campanha', 253),
  t(2, 'Usando cenários de campanha', 253), t(2, 'O Surto Selvagem', 254), t(2, 'Cinco Estandartes em Chamas', 262), t(2, 'Festim das Feras', 270), t(2, 'Era da Umbra', 280),
  t(2, 'Placa-Mãe', 290), t(2, 'Colosso das Terras Áridas', 308),
  t(1, 'Apêndice', 328),
  t(2, 'Cartas de domínio', 328), t(2, 'Ficha de personagem', 343), t(2, 'Fichas adicionais', 344), t(2, 'Mapas em branco', 354), t(2, 'Mapas dos cenários', 357), t(2, 'Índice remissivo', 363),
]

/**
 * As 372 páginas e o PDF do livro são da Jambô/Darrington Press e não podem ser distribuídos sem
 * autorização: saíram de public/ e estão em guardado/daggerheart-conteudo-licenciado. Enquanto isto for
 * false, a biblioteca não oferece o livro (senão abriria um leitor vazio). Só volte pra true com a
 * autorização por escrito e os arquivos de volta em public/livros.
 */
export const DAGGERHEART_BOOK_AVAILABLE = false

export const DAGGERHEART_BOOK: PageBook = {
  dir: '/livros/daggerheart',
  ext: 'avif',
  count: 372,
  width: 1600,
  height: 2070,
  version: 1,
  toc: TOC,
}
