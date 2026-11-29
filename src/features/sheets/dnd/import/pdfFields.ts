import type { FlatItem, FlatPage } from './flat'
// ────────────────────────────────────────────────────────
// Leitura dos campos de formulário de um PDF (AcroForm): nome, valor, tipo,
// página e posição de cada campo. É só a leitura crua; quem entende o que
// cada campo significa é o modelo da ficha (models/). O leitor do PDF
// (pdf.js) vem de fora (`PdfLib`) para este arquivo funcionar no navegador e
// nos testes.
// ────────────────────────────────────────────────────────

export type PdfFieldKind = 'text' | 'check' | 'choice'

export interface PdfField {
  /** Nome completo do campo no formulário (ex.: "Character Name", "Spells 1014"). */
  name:  string
  kind:  PdfFieldKind
  /** Texto, ou marcado/desmarcado (check). */
  value: string | boolean
  /** Página, de 1 em diante. */
  page:  number
  /** Posição na página em pontos, com a origem no canto de cima à esquerda: [x0, y0, x1, y1]. */
  rect:  [number, number, number, number]
  /** Opções de uma lista (choice). */
  options?: string[]
}

export interface PdfFieldsRead {
  pageCount: number
  fields:    PdfField[]
  /**
   * Só quando o PDF não tem nenhum campo de formulário: quantos trechos de texto o arquivo tem. Com texto, a ficha foi "achatada"
   * (salva com Imprimir como PDF: os campos viraram texto fixo); sem texto, é imagem (foto ou escaneada).
   */
  textItems?: number
  /** Só sem campos de formulário e com texto: o texto de cada página, com a posição de cada trecho (ver flat.ts). */
  flat?: FlatPage[]
}

// A parte do pdf.js que usamos (tipada solta para não depender das versões dele).
interface PdfAnnotation {
  subtype?: string
  fieldName?: string
  fieldType?: string
  fieldValue?: unknown
  checkBox?: boolean
  radioButton?: boolean
  pushButton?: boolean
  rect?: number[]
  options?: { exportValue: string; displayValue: string }[]
}
interface PdfTextItem { str?: string; transform?: number[]; width?: number }
interface PdfPage { getViewport(o: { scale: number }): { height: number }; getAnnotations(): Promise<PdfAnnotation[]>; getTextContent?(): Promise<{ items: PdfTextItem[] }> }
interface PdfDocument { numPages: number; getPage(n: number): Promise<PdfPage>; destroy?(): Promise<void> }
export interface PdfLib { getDocument(src: { data: Uint8Array; verbosity?: number }): { promise: Promise<PdfDocument> } }

const round1 = (n: number) => Math.round(n * 10) / 10

function textOf(v: unknown): string {
  const s = Array.isArray(v) ? (v.length ? String(v[0]) : '') : v == null ? '' : String(v)
  return s.replace(/\r\n?/g, '\n')
}

/** Lê todos os campos de formulário do PDF. Lança erro se o arquivo não for um PDF legível. */
export async function readPdfFields(data: ArrayBuffer | Uint8Array, lib: PdfLib): Promise<PdfFieldsRead> {
  // o pdf.js passa a ser dono do buffer, então ele recebe uma cópia
  const bytes = new Uint8Array(data instanceof Uint8Array ? data : new Uint8Array(data)).slice()
  const doc = await lib.getDocument({ data: bytes, verbosity: 0 }).promise
  const fields: PdfField[] = []
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const height = page.getViewport({ scale: 1 }).height
      for (const a of await page.getAnnotations()) {
        if (a.subtype !== 'Widget' || !a.fieldName || a.pushButton) continue
        const r = a.rect ?? [0, 0, 0, 0]
        const rect: PdfField['rect'] = [round1(r[0]), round1(height - r[3]), round1(r[2]), round1(height - r[1])]
        if (a.fieldType === 'Btn') {
          const raw = textOf(a.fieldValue)
          if (a.radioButton) fields.push({ name: a.fieldName, kind: 'choice', value: raw === 'Off' ? '' : raw, page: p, rect })
          else fields.push({ name: a.fieldName, kind: 'check', value: raw !== '' && raw !== 'Off', page: p, rect })
        } else if (a.fieldType === 'Ch') {
          fields.push({ name: a.fieldName, kind: 'choice', value: textOf(a.fieldValue), page: p, rect, options: (a.options ?? []).map((o) => o.displayValue) })
        } else if (a.fieldType === 'Tx') {
          fields.push({ name: a.fieldName, kind: 'text', value: textOf(a.fieldValue), page: p, rect })
        }
      }
    }
    if (fields.length > 0) return { pageCount: doc.numPages, fields }
    // sem formulário: descobre se o arquivo ao menos tem texto (ficha achatada) ou se é só imagem
    let textItems = 0
    const flat: FlatPage[] = []
    try {
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p)
        const height = page.getViewport({ scale: 1 }).height
        const content = await page.getTextContent?.()
        const items: FlatItem[] = []
        let count = 0
        for (const i of content?.items ?? []) {
          const s = i.str ?? ''
          if (s.trim() === '') continue
          count += 1
          if (!i.transform) continue
          const t = i.transform
          items.push({ s, x: round1(t[4]), y: round1(height - t[5]), w: round1(i.width ?? 0), fs: round1(Math.hypot(t[0], t[1])) })
        }
        textItems += count
        flat.push({ page: p, items })
      }
    } catch { /* sem leitura de texto: fica como imagem */ }
    return { pageCount: doc.numPages, fields, textItems, ...(textItems > 0 ? { flat } : {}) }
  } finally {
    void doc.destroy?.()
  }
}
