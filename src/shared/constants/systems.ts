// ────────────────────────────────────────────────────────
// Catálogo de sistemas disponíveis no Vorterium
//
// Sistemas são internos e versionados pelo app.
// Usuários NÃO criam sistemas personalizados.
// ────────────────────────────────────────────────────────

export type CampaignSystem = 'generic' | 'dnd5e' | 'altherium' | 'terra_devastada' | 'terra_devastada_adaptada' | 'vampiro' | 'daggerheart'

export type SystemStatus = 'available' | 'preview' | 'coming-soon'

export interface SystemEntry {
  id:          CampaignSystem
  label:       string
  description: string
  status:      SystemStatus
  /** Ícone decorativo (emoji ou símbolo) */
  icon:        string
  /** Arte do cartão na escolha de sistema (public/sistemas, gerada por scripts/make-system-art.py). */
  art?:        string
  /** Resumo de uma linha do que é o RPG: aparece ao passar o mouse na capa. */
  tagline?:    string
  /** Dois ou três parágrafos curtos sobre o sistema, no cartão que abre ao clicar na capa. */
  about?:      string
  /** Fatos rápidos do sistema (rótulo e valor), no mesmo cartão. */
  facts?:      { label: string; value: string }[]
  /** Capa do livro (public/sistemas/capas, em pé): quando existe, é ela que aparece no cartão em vez de `art`. */
  cover?:      string
  /** A capa já traz o título impresso: o cartão só mostra o nome junto da descrição, ao passar o mouse. */
  coverTitled?: boolean
  /** Cor de destaque do cartão, "r, g, b". */
  accent?:     string
  /**
   * Versão alternativa de outro sistema: não ganha um cartão próprio na
   * criação de campanha — o cartão do sistema de origem abre a escolha entre
   * a versão original e esta.
   */
  variantOf?:  CampaignSystem
}

export const SYSTEMS_CATALOG: SystemEntry[] = [
  {
    id:          'generic',
    label:       'Genérico',
    description: 'Ficha simples para campanhas sem sistema específico. Ideal para testes, one-shots ou sistemas caseiros.',
    status:      'available',
    icon:        '◎',
    art:         '/sistemas/generico.webp',
    accent:      '224, 176, 64',
    tagline:     'Ficha livre para qualquer história.',
    about:       'Sem regras prontas: uma ficha simples para você anotar o que a mesa precisar. Serve para testar o site, jogar uma noite só ou rodar um sistema caseiro.',
    facts: [
      { label: 'Ficha', value: 'simples e livre' },
      { label: 'Dados', value: 'rolagens na mesa, como você combinar' },
      { label: 'Ideal para', value: 'testes, one-shots e sistemas caseiros' },
    ],
  },
  {
    id:          'dnd5e',
    label:       'D&D 5e',
    description: 'Regras de 2014 e conteúdo do SRD 5.1: ficha completa e automática, criador de personagem, livro de magias e itens, dados 3D e rolagens na mesa.',
    status:      'available',
    icon:        '⚔',
    art:         '/sistemas/dnd5e.webp',
    accent:      '232, 128, 58',
    tagline:     'Fantasia clássica, de d20 e masmorras.',
    about:       'Heróis, magias, monstros e dragões com as regras de 2014 e o conteúdo do SRD 5.1. A ficha é completa e faz as contas sozinha, e o criador de personagem leva você passo a passo.',
    facts: [
      { label: 'Ficha', value: 'completa e automática, com criador de personagem' },
      { label: 'Dados', value: 'd20 com modificadores, em 3D na mesa' },
      { label: 'Inclui', value: 'livro de magias e itens, companheiros e adversários' },
      { label: 'Clima', value: 'fantasia medieval' },
    ],
  },
  {
    id:          'altherium',
    label:       'Altherium',
    description: 'Sistema próprio do universo de Altherium: raízes, atributos, domínios e recursos do Livro de Regras 1.0.',
    status:      'available',
    icon:        '✦',
    art:         '/sistemas/altherium.webp',
    cover:       '/sistemas/capas/altherium.webp',
    coverTitled: true,
    accent:      '110, 168, 255',
    tagline:     'Fantasia própria, de raízes e domínios.',
    about:       'O sistema do universo de Altherium, feito para as histórias dessa mesa. Cada personagem nasce de uma raiz e cresce por atributos, domínios e recursos do Livro de Regras.',
    facts: [
      { label: 'Ficha', value: 'raízes, atributos, domínios e recursos' },
      { label: 'Livro', value: 'Livro de Regras do Altherium, dentro do site' },
      { label: 'Clima', value: 'fantasia do universo de Altherium' },
    ],
  },
  {
    id:          'terra_devastada',
    label:       'Terra Devastada',
    description: 'Horror de sobrevivência num apocalipse zumbi: características livres, testes de pares em d6, Horror e Convicção.',
    status:      'available',
    icon:        '☣',
    art:         '/sistemas/terra-devastada.webp',
    accent:      '126, 200, 90',
    tagline:     'Sobrevivência num apocalipse zumbi.',
    about:       'Horror de sobrevivência em que cada decisão pesa. Os personagens têm características livres e testam pares de d6, enquanto o Horror cresce e a Convicção segura o grupo.',
    facts: [
      { label: 'Ficha', value: 'características livres, Horror e Convicção' },
      { label: 'Dados', value: 'testes de pares em d6' },
      { label: 'Versões', value: 'a original ou a adaptada, inspirada em The Last of Us' },
      { label: 'Clima', value: 'apocalipse moderno' },
    ],
  },
  {
    id:          'terra_devastada_adaptada',
    label:       'Terra Devastada Adaptada',
    description: 'Versão adaptada do Terra Devastada, inspirada em The Last of Us: mesma base de pares em d6, Horror e Convicção, com ficha e visual próprios.',
    status:      'available',
    icon:        '☣',
    variantOf:   'terra_devastada',
  },
  {
    // Guardado no Painel de controle (recurso 'daggerheart').
    id:          'daggerheart',
    label:       'DaggerHeart',
    description: 'Fantasia heroica do Livro Básico (Darrington Press): nove classes, domínios e cartas, Dados de Dualidade (2d12) com Esperança e Medo, limiares de dano e ficha no desenho do livro.',
    status:      'available',
    icon:        '⚄',
    cover:       '/sistemas/capas/daggerheart.webp',
    coverTitled: true,
    accent:      '240, 170, 90',
    tagline:     'Fantasia heroica de Esperança e Medo.',
    about:       'Aventura heroica do Livro Básico da Darrington Press. Os dois dados de Dualidade contam, a cada rolagem, se a coragem ou o medo toma a cena, e o mestre ganha força com o Medo.',
    facts: [
      { label: 'Ficha', value: '9 classes, domínios e cartas, limiares de dano' },
      { label: 'Dados', value: 'Dados de Dualidade (2d12), Esperança e Medo' },
      { label: 'Editora', value: 'Darrington Press' },
      { label: 'Clima', value: 'fantasia heroica' },
    ],
  },
  {
    // Guardado no Painel de controle (recurso 'vampiro'): só aparece na
    // criação de campanha pra quem pode ver (NewCampaignPage).
    id:          'vampiro',
    label:       'Vampiro: A Máscara',
    description: 'Horror pessoal entre os vampiros (5ª edição): clãs, atributos e perícias, Fome, Humanidade e Potência de Sangue.',
    status:      'available',
    icon:        '☥',
    art:         '/sistemas/vampiro.webp',
    accent:      '226, 56, 79',
    tagline:     'Horror pessoal entre vampiros.',
    about:       'Vampiro: A Máscara, 5ª edição. Você interpreta um vampiro que luta contra a própria Fome e tenta não perder a Humanidade, enquanto a política dos clãs se move ao redor.',
    facts: [
      { label: 'Ficha', value: 'clãs, atributos e perícias' },
      { label: 'Em jogo', value: 'Fome, Humanidade e Potência de Sangue' },
      { label: 'Edição', value: '5ª edição' },
      { label: 'Clima', value: 'horror pessoal, mundo moderno' },
    ],
  },
]

// ────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────

const _byId = Object.fromEntries(SYSTEMS_CATALOG.map((s) => [s.id, s])) as Record<CampaignSystem, SystemEntry>

export function getSystemEntry(system: string): SystemEntry | undefined {
  return _byId[system as CampaignSystem]
}

export function getSystemLabel(system: string): string {
  return _byId[system as CampaignSystem]?.label ?? 'Genérico'
}

export function getSystemDescription(system: string): string {
  return _byId[system as CampaignSystem]?.description ?? ''
}

export function getSystemStatus(system: string): SystemStatus {
  return _byId[system as CampaignSystem]?.status ?? 'available'
}

/** Terra Devastada, na versão original ou na adaptada (mesmas regras de dados). */
export function isTerraDevastadaFamily(system: string | null | undefined): boolean {
  return system === 'terra_devastada' || system === 'terra_devastada_adaptada'
}

/**
 * Ambientação do criador de personagem pro sistema: 'medieval' (fantasia, sem armas de fogo nem roupa de hoje),
 * 'modern' (atual/apocalipse, sem armadura nem magia) ou undefined (genérico: oferece tudo).
 */
export function characterSettingOf(system: string | null | undefined): 'medieval' | 'modern' | undefined {
  switch (system) {
    case 'dnd5e':
    case 'altherium':
      return 'medieval'
    case 'terra_devastada':
    case 'terra_devastada_adaptada':
    case 'vampiro':
      return 'modern'
    default:
      return undefined
  }
}

/** Versões alternativas de um sistema (vazio se ele não tem). */
export function getSystemVariants(system: CampaignSystem): SystemEntry[] {
  return SYSTEMS_CATALOG.filter((s) => s.variantOf === system)
}

export function isSupportedSystem(system: string): system is CampaignSystem {
  return system in _byId
}

export const STATUS_LABELS: Record<SystemStatus, string> = {
  'available':   '',
  'preview':     'Prévia',
  'coming-soon': 'Em breve',
}
