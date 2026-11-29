import { johnBardMatch } from './models/johnbard'
import { oficialPtMatch } from './models/oficialPt'
import type { PdfFieldsRead } from './pdfFields'

// ────────────────────────────────────────────────────────
// Relatório de um PDF que a importação não conseguiu ler: só a ESTRUTURA do formulário (páginas, e o nome e o tipo de cada campo),
// sem nenhum texto que a pessoa escreveu na ficha. Serve para a pessoa mandar o relatório e o sistema aprender o modelo dela.
// ────────────────────────────────────────────────────────

const KIND: Record<string, string> = { text: 'texto', check: 'marca', choice: 'lista' }
const MAX_NAMES = 2500

export function buildPdfReport(read: PdfFieldsRead | null, reason: string): string {
  const lines = ['Relatório da importação de ficha (só a estrutura do formulário, sem os seus textos)', `Motivo: ${reason}`]
  if (!read) {
    lines.push('O arquivo não pôde ser aberto como PDF (pode estar protegido por senha ou corrompido).')
    return lines.join('\n')
  }
  const m = johnBardMatch(read.fields)
  const o = oficialPtMatch(read.fields)
  lines.push(`Páginas: ${read.pageCount} · Campos de formulário: ${read.fields.length} · Campos-chave do modelo JohnBard 1.4 encontrados: ${m.found} de ${m.total} · da ficha oficial em português: ${o.found} de ${o.total}`)
  if (read.textItems != null) lines.push(`Trechos de texto no arquivo: ${read.textItems} (${read.textItems > 0 ? 'ficha achatada: o texto está lá, mas sem campos' : 'só imagem, sem texto'})`)
  const byPage = new Map<number, string[]>()
  for (const f of read.fields.slice(0, MAX_NAMES)) {
    const list = byPage.get(f.page) ?? []
    list.push(`${f.name} [${KIND[f.kind] ?? f.kind}]`)
    byPage.set(f.page, list)
  }
  for (const [page, names] of [...byPage.entries()].sort((a, b) => a[0] - b[0])) lines.push('', `Página ${page} (${names.length} campos):`, names.join(' | '))
  if (read.fields.length > MAX_NAMES) lines.push('', `(mais ${read.fields.length - MAX_NAMES} campos não listados)`)
  return lines.join('\n')
}
