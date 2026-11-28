import { describe, expect, it } from 'vitest'
import { BACKUP_LIMIT, backupTitle, decodeBackupCode, deletePhrase, encodeBackupCode, matchesDeletePhrase, sheetHasContent } from './backup'
import { emptySheet } from './defaults'
import type { DhSheetData } from './types'

function ficha(): DhSheetData {
  return {
    ...emptySheet('guardiao'),
    started: true, name: 'Brasa Ñandú ✦ “Muralha”', level: 3, subclassKey: 'baluarte', ancestryKey: 'galapa', communityKey: 'disciplinada',
    traits: { agility: 1, strength: 2, finesse: -1, instinct: 0, presence: 1, knowledge: 0 },
    experiences: [{ id: 'a', name: 'Guarda-costas', mod: 2 }], hpMarked: 2, notes: 'linha 1\nlinha 2 — acentuação çãõ',
    counters: [{ id: 'c1', name: 'Veneno', value: 2, max: 0 }],
  }
}

describe('código de backup (copiar e colar)', () => {
  it('ida e volta: a ficha volta igual, com acentos, símbolos e quebras de linha', () => {
    const f = ficha()
    const back = decodeBackupCode(encodeBackupCode(f))
    expect(back).toEqual(f)
  })

  it('o código só usa letras, números, - e _ depois do prefixo (cola em qualquer lugar)', () => {
    const code = encodeBackupCode(ficha())
    expect(code.startsWith('DHFICHA1:')).toBe(true)
    expect(code.slice('DHFICHA1:'.length)).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('aceita o código com espaços e quebras de linha no meio, como o chat costuma deixar', () => {
    const code = encodeBackupCode(ficha())
    const quebrado = ` \n${code.slice(0, 40)}\n  ${code.slice(40, 90)} \r\n${code.slice(90)}\n`
    expect(decodeBackupCode(quebrado)).toEqual(ficha())
  })

  it('código estranho vira null e nunca quebra', () => {
    for (const ruim of ['', '   ', 'oi', 'DHFICHA1:', 'DHFICHA1:@@@@', 'DHFICHA2:abc', 'DHFICHA1:' + 'a'.repeat(50), '{"v":1}']) expect(decodeBackupCode(ruim), ruim).toBeNull()
    const naoObjeto = 'DHFICHA1:' + btoa(JSON.stringify({ v: 1, data: [1, 2] })).replace(/=+$/, '')
    expect(decodeBackupCode(naoObjeto)).toBeNull()
    const semVersao = 'DHFICHA1:' + btoa(JSON.stringify({ data: {} })).replace(/=+$/, '')
    expect(decodeBackupCode(semVersao)).toBeNull()
  })

  it('um código antigo ou incompleto é completado com os padrões (a ficha nunca abre quebrada)', () => {
    const utf8 = (o: unknown) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '')
    const parcial = 'DHFICHA1:' + utf8({ v: 1, data: { name: 'Só o nome', level: 99 } })
    const f = decodeBackupCode(parcial)!
    expect(f.name).toBe('Só o nome')
    expect(f.level).toBe(10)                // o nível máximo
    expect(f.counters).toEqual([])
    expect(f.loadout).toEqual([])
  })
})

describe('frase de confirmação para excluir', () => {
  it('é "excluir ficha" e o nome da campanha', () => {
    expect(deletePhrase('A Torre Partida')).toBe('excluir ficha A Torre Partida')
    expect(deletePhrase('  Torre  ')).toBe('excluir ficha Torre')
  })

  it('não liga para maiúsculas, acentos nem espaços a mais, mas exige tudo', () => {
    const c = 'Os Órfãos de São João'
    expect(matchesDeletePhrase('excluir ficha Os Órfãos de São João', c)).toBe(true)
    expect(matchesDeletePhrase('EXCLUIR FICHA os orfaos de sao joao', c)).toBe(true)
    expect(matchesDeletePhrase('  excluir   ficha   os orfãos  de são joão  ', c)).toBe(true)
    expect(matchesDeletePhrase('excluir ficha', c)).toBe(false)
    expect(matchesDeletePhrase(c, c)).toBe(false)
    expect(matchesDeletePhrase('excluir ficha Os Órfãos de São', c)).toBe(false)
    expect(matchesDeletePhrase('excluir ficha Os Órfãos de São João!', c)).toBe(false)
    expect(matchesDeletePhrase('', c)).toBe(false)
  })

  it('o campo vazio nunca libera, mesmo com campanha sem nome', () => {
    expect(matchesDeletePhrase('', '')).toBe(false)
    expect(matchesDeletePhrase('excluir ficha', '')).toBe(true)
  })
})

describe('títulos e conteúdo', () => {
  it('título curto com nome, classe e nível', () => {
    expect(backupTitle(ficha())).toBe('Brasa Ñandú ✦ “Muralha” · Guardião, nível 3')
    expect(backupTitle(emptySheet())).toBe('Sem nome · sem classe')
  })

  it('ficha em branco não tem o que guardar; ficha montada tem', () => {
    expect(sheetHasContent(emptySheet())).toBe(false)
    expect(sheetHasContent(ficha())).toBe(true)
    expect(sheetHasContent({ ...emptySheet('feiticeiro'), started: false })).toBe(true)   // escolheu a classe: já é uma ficha
  })

  it('o limite de backups é razoável', () => {
    expect(BACKUP_LIMIT).toBeGreaterThanOrEqual(10)
  })
})
