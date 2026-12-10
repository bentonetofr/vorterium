import { describe, expect, it } from 'vitest'
import { documentFileName, documentsZip, documentToText, htmlToText, uniqueFileNames } from './documentText'
import { crc32 } from './zip'
import { DEFAULT_STYLE } from './paperStyles'
import type { DocPage, MesaDocument } from './documentsService'

const doc = (kind: 'paper' | 'book', title: string, pages: DocPage[], author = '') => ({
  kind, title, pages, style: { ...DEFAULT_STYLE, author },
})

describe('htmlToText', () => {
  it('uma linha por linha escrita, com formatação ignorada', () => {
    expect(htmlToText('<div>Caro <b>Aldric</b>,</div><div><br></div><div>Venha <span style="color: red">logo</span>.</div>'))
      .toBe('Caro Aldric,\n\nVenha logo.')
  })

  it('quebra de linha solta e texto sem bloco', () => {
    expect(htmlToText('a<br>b<br><br>c')).toBe('a\nb\n\nc')
    expect(htmlToText('<div>a<br></div><div>b</div>')).toBe('a\nb')
  })

  it('entidades e espaços', () => {
    expect(htmlToText('<div>Tom &amp; Jerry &lt;3&nbsp;&nbsp;ok &#233; &#x41;</div>')).toBe('Tom & Jerry <3  ok é A')
    expect(htmlToText('<div>  muito\n   espaço  </div>')).toBe('muito espaço')
  })

  it('listas com marcador e numeração (inclusive continuada)', () => {
    expect(htmlToText('<ul><li>pão</li><li>vinho</li></ul>')).toBe('• pão\n• vinho')
    expect(htmlToText('<ol><li>um</li><li>dois</li></ol>')).toBe('1. um\n2. dois')
    expect(htmlToText('<ol start="3"><li data-cont>fim do três</li><li>quatro</li></ol>')).toBe('fim do três\n4. quatro')
    expect(htmlToText('<ul><li>a<ul><li>b</li></ul></li></ul>')).toBe('• a\n   • b')
  })

  it('marca invisível do cursor não vai pro texto; página vazia dá vazio', () => {
    expect(htmlToText('<div>ol⁠á</div>')).toBe('olá')
    expect(htmlToText('')).toBe('')
    expect(htmlToText('<div><br></div>')).toBe('')
  })
})

describe('documentToText', () => {
  it('carta: título, linha e o texto', () => {
    const txt = documentToText(doc('paper', 'Carta ao Rei', [{ html: '<div>Majestade,</div><div>Os orcs chegaram.</div>' }]))
    expect(txt).toBe('Carta ao Rei\n============\n\nMajestade,\nOs orcs chegaram.\n')
  })

  it('livro: autor, páginas separadas e texto que correu volta a ser um só', () => {
    const txt = documentToText(doc('book', 'Crônicas', [
      { html: '<div>Capítulo um</div><div>Era uma vez um reino que </div>' },
      { html: '<div>caiu em ruína.</div><div>Fim.</div>', cont: true, join: 1 },
      { html: '' },
      { html: '<div>Capítulo dois</div>' },
    ], 'Mestre Orin'))
    expect(txt).toBe('Crônicas\npor Mestre Orin\n===============\n\nCapítulo um\nEra uma vez um reino que caiu em ruína.\nFim.\n\n* * *\n\nCapítulo dois\n')
  })

  it('continuação sem join começa linha nova; página de continuação vazia some', () => {
    const txt = documentToText(doc('book', 'L', [
      { html: '<div>um</div>' },
      { html: '<div>dois</div>', cont: true },
      { html: '', cont: true },
    ]))
    expect(txt).toBe('L\n=\n\num\ndois\n')
  })

  it('documento vazio: só o cabeçalho; autor só aparece em livro', () => {
    expect(documentToText(doc('paper', '  ', [{ html: '' }], 'Ninguém'))).toBe('Documento\n=========\n')
  })
})

describe('documentFileName', () => {
  it('tira o que o sistema de arquivos não aceita', () => {
    expect(documentFileName({ kind: 'paper', title: 'A/B: "carta"?*' })).toBe('AB carta.txt')
    expect(documentFileName({ kind: 'book', title: '  ...  ' })).toBe('Livro.txt')
    expect(documentFileName({ kind: 'paper', title: '' })).toBe('Carta.txt')
  })
})

describe('exportar todos (zip)', () => {
  const d = (title: string, html: string): MesaDocument => ({
    id: title, campaign_id: 'c', kind: 'paper', title, style: DEFAULT_STYLE, pages: [{ html }], visible: true, created_at: '', updated_at: '',
  })

  it('crc32 bate com o valor de referência', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  it('nomes repetidos ganham número', () => {
    expect(uniqueFileNames([{ kind: 'paper', title: 'Carta' }, { kind: 'paper', title: 'carta' }, { kind: 'book', title: 'Carta' }]))
      .toEqual(['Carta.txt', 'carta (2).txt', 'Carta (3).txt'])
  })

  it('o zip guarda um .txt por documento, com BOM e acentos', () => {
    const zip = documentsZip([d('Missão', '<div>Olá</div>'), d('Missão', '<div>Dois</div>')])
    const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
    expect(v.getUint32(zip.length - 22, true)).toBe(0x06054b50)
    expect(v.getUint16(zip.length - 22 + 10, true)).toBe(2)
    const text = new TextDecoder().decode(zip)
    expect(text).toContain('Missão.txt')
    expect(text).toContain('Missão (2).txt')
    expect(text).toContain('﻿Missão\n======\n\nOlá\n')
  })
})
