import { describe, expect, it } from 'vitest'
import { readPdfFields, type PdfLib } from './pdfFields'
import { buildPdfReport } from './report'
import { readSheetFromPdf } from './readPdf'

// PDFs de mentira: sem campos de formulário, com ou sem texto (ficha achatada x só imagem).
function fakeLib(textPerPage: number[], withTextApi = true): PdfLib {
  return {
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: textPerPage.length,
        getPage: async (n: number) => ({
          getViewport: () => ({ height: 800 }),
          getAnnotations: async () => [],
          ...(withTextApi ? { getTextContent: async () => ({ items: Array.from({ length: textPerPage[n - 1] }, (_, i) => ({ str: `t${i}` })).concat([{ str: '  ' }]) }) } : {}),
        }),
      }),
    }),
  } as unknown as PdfLib
}

describe('PDF sem campos de formulário', () => {
  it('conta os trechos de texto quando não há campos (espaços vazios não contam)', async () => {
    const read = await readPdfFields(new Uint8Array([1]), fakeLib([5, 0, 3]))
    expect(read.fields).toHaveLength(0)
    expect(read.textItems).toBe(8)
  })

  it('com texto: explica que a ficha foi achatada e como salvar direito', () => {
    const out = readSheetFromPdf({ pageCount: 3, fields: [], textItems: 120 })
    expect(out).toMatchObject({ ok: false, reason: 'no-form' })
    if (!out.ok) { expect(out.message).toContain('achatada'); expect(out.message).toContain('Ctrl+S') }
  })

  it('sem texto nenhum: explica que é foto ou escaneada', () => {
    const out = readSheetFromPdf({ pageCount: 3, fields: [], textItems: 0 })
    if (!out.ok) expect(out.message).toContain('só imagem')
    const unknown = readSheetFromPdf({ pageCount: 3, fields: [] })
    if (!unknown.ok) expect(unknown.message).toContain('só imagem')
  })

  it('o relatório diz quantos trechos de texto o arquivo tem, sem copiar o texto', async () => {
    const read = await readPdfFields(new Uint8Array([1]), fakeLib([4, 4, 4]))
    const report = buildPdfReport(read, 'sem formulário')
    expect(report).toContain('Trechos de texto no arquivo: 12')
    expect(report).toContain('ficha achatada')
    expect(report).not.toContain('t0')
    const image = buildPdfReport(await readPdfFields(new Uint8Array([1]), fakeLib([0, 0, 0])), 'sem formulário')
    expect(image).toContain('só imagem')
  })
})
