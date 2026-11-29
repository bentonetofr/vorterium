import { isJohnBard, readJohnBard } from './models/johnbard'
import { isFlatOficialPt, flatOficialPtFields } from './flat'
import { isOficialPt, readOficialPt } from './models/oficialPt'
import type { PdfFieldsRead } from './pdfFields'
import type { SheetRead } from './readTypes'

// ────────────────────────────────────────────────────────
// Do PDF lido (campos) para a leitura da ficha: descobre o modelo e usa o
// leitor dele. Sem campos de formulário, ou com um modelo que não conhecemos,
// devolve um motivo claro para a janela explicar (nunca chuta).
// ────────────────────────────────────────────────────────

export type ReadOutcome =
  | { ok: true; sheet: SheetRead }
  | { ok: false; reason: 'no-form' | 'unknown-model'; message: string }

export function readSheetFromPdf(read: PdfFieldsRead): ReadOutcome {
  if (read.fields.length === 0) {
    // a ficha oficial em português salva com Imprimir como PDF: lê pelo lugar de cada texto na folha
    if (isFlatOficialPt(read.flat)) {
      const flat = flatOficialPtFields(read.flat!)
      return { ok: true, sheet: { ...readOficialPt(flat.fields), flatNotes: flat.notes } }
    }
    if ((read.textItems ?? 0) > 0) {
      return { ok: false, reason: 'no-form', message: 'Este PDF tem a ficha escrita, mas sem campos de formulário: ela foi "achatada" (o que costuma acontecer ao salvar com Imprimir como PDF, que transforma os campos em texto fixo). Por isso não dá para saber o que é cada coisa. Abra o PDF preenchível original no leitor de PDF, preencha de novo (ou use o arquivo que você preencheu) e salve com Salvar ou Ctrl+S, sem imprimir.' }
    }
    return { ok: false, reason: 'no-form', message: 'Este PDF não tem campos de formulário nem texto: é uma foto ou uma ficha escaneada (só imagem). Não há dados para ler: use o PDF preenchível da ficha, o mesmo arquivo que você preenche no computador, e salve com Salvar ou Ctrl+S, sem imprimir.' }
  }
  if (isJohnBard(read.fields)) return { ok: true, sheet: readJohnBard(read.fields) }
  if (isOficialPt(read.fields)) return { ok: true, sheet: readOficialPt(read.fields) }
  return { ok: false, reason: 'unknown-model', message: 'Este PDF tem formulário, mas não é de um modelo de ficha que o sistema conhece ainda. Hoje a importação lê a ficha preenchível "JohnBard.com DnD 5e CS" e a ficha oficial de 3 páginas em português. Se a sua é outra, copie o relatório do arquivo e mande para o sistema aprender a ler.' }
}
