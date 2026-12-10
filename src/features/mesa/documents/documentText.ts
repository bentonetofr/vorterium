import { downloadTextFile } from '../../sheets/export/sheetText'
import type { MesaDocument } from './documentsService'
import { buildZip } from './zip'

// ────────────────────────────────────────────────────────
// Documento em texto (.txt): a carta, a folha ou o livro que o mestre
// escreveu, só com o texto — sem a letra, a tinta nem o papel. Lê o mesmo
// HTML que as páginas guardam (negrito, listas, quebras de linha…) e não
// mexe no DOM, então roda igual em qualquer lugar (e nos testes).
// O texto que correu de uma página pra outra no livro (`cont`) volta a ser
// um texto só; páginas que o mestre começou do zero ficam separadas.
// ────────────────────────────────────────────────────────

const TOKEN = /<(\/?)([a-z][a-z0-9]*)([^>]*)>|([^<]+|<)/gi
const NAMED: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    }
    return NAMED[e.toLowerCase()] ?? all
  })
}

/** Texto formatado de uma página (HTML das páginas) → texto puro, uma linha por linha escrita. */
export function htmlToText(html: string): string {
  const lines: string[] = []
  const lists: { ordered: boolean; n: number }[] = []
  let text = ''
  let prefix = ''
  let open = false // item de lista aberto (marcador ainda sem texto)

  const push = () => { lines.push((prefix + text).trimEnd()); text = ''; prefix = ''; open = false }
  const flushIfText = () => { if (text.trim()) push(); else { text = ''; prefix = ''; open = false } }

  for (const m of html.matchAll(TOKEN)) {
    if (m[4] !== undefined) {
      let chunk = m[4].replace(/[⁠​]/g, '').replace(/[\t\n\r ]+/g, ' ')
      if (text === '') chunk = chunk.replace(/^ /, '')
      text += decode(chunk)
      continue
    }
    const closing = m[1] === '/'
    const tag = m[2].toLowerCase()
    const attrs = m[3] ?? ''
    if (tag === 'br') { if (!closing) push(); continue }
    if (tag === 'ul' || tag === 'ol') {
      flushIfText()
      if (closing) lists.pop()
      else lists.push({ ordered: tag === 'ol', n: (parseInt(/start\s*=\s*["']?(\d+)/i.exec(attrs)?.[1] ?? '1', 10) || 1) - 1 })
    } else if (tag === 'li') {
      if (closing) { if (text.trim() || open) push() }
      else {
        flushIfText()
        const list = lists[lists.length - 1]
        if (list) list.n++
        // O item que continua da página anterior não repete o marcador.
        const marker = !list || /data-cont/i.test(attrs) ? '' : list.ordered ? `${list.n}. ` : '• '
        prefix = '   '.repeat(Math.max(0, lists.length - 1)) + marker
        open = true
      }
    } else if (tag === 'div' || tag === 'p') {
      flushIfText()
    }
  }
  flushIfText()
  return lines.join('\n').replace(/^\n+|\n+$/g, '')
}

/** Cola o começo de `next` no fim de `prev` (o mesmo parágrafo, cortado pela página). */
function glue(prev: string, next: string): string {
  const [first = '', ...rest] = next.split('\n')
  const head = first.trim() ? `${prev.trimEnd()} ${first.trim()}` : prev
  return rest.length ? `${head}\n${rest.join('\n')}` : head
}

/** O documento inteiro em texto: título, autor (livro) e as páginas em ordem. */
export function documentToText(doc: Pick<MesaDocument, 'title' | 'kind' | 'style' | 'pages'>): string {
  const parts: string[] = []
  for (const page of doc.pages) {
    const text = htmlToText(page.html)
    if (page.cont && parts.length) {
      if (!text) continue
      const last = parts.length - 1
      parts[last] = page.join ? glue(parts[last], text) : `${parts[last]}\n${text}`
    } else if (text) {
      parts.push(text)
    }
  }
  const title = doc.title.trim() || 'Documento'
  const author = doc.kind === 'book' ? doc.style.author?.trim() : ''
  const head = [title, author ? `por ${author}` : '', '='.repeat(Math.min(60, Math.max(title.length, author ? author.length + 4 : 0)))].filter(Boolean)
  // No livro, cada página que o mestre começou do zero fica separada por um divisor.
  const sep = doc.kind === 'book' ? '\n\n* * *\n\n' : '\n\n'
  return `${head.join('\n')}${parts.length ? `\n\n${parts.join(sep)}` : ''}\n`
}

/** Nome de arquivo seguro: "Título do documento.txt". */
export function documentFileName(doc: Pick<MesaDocument, 'title' | 'kind'>): string {
  // eslint-disable-next-line no-control-regex
  const clean = doc.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 80).trim()
  return `${clean || (doc.kind === 'book' ? 'Livro' : 'Carta')}.txt`
}

/** Baixa o documento como arquivo .txt. */
export function downloadDocumentText(doc: MesaDocument): void {
  downloadTextFile(documentFileName(doc), documentToText(doc))
}

/** Nomes de arquivo sem repetir ("Carta.txt", "Carta (2).txt"…), sem diferenciar maiúsculas. */
export function uniqueFileNames(docs: Pick<MesaDocument, 'title' | 'kind'>[]): string[] {
  const used = new Set<string>()
  return docs.map((d) => {
    const base = documentFileName(d).replace(/\.txt$/, '')
    let name = `${base}.txt`
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).txt`
    used.add(name.toLowerCase())
    return name
  })
}

/** Todos os documentos de uma vez: um .zip com um .txt por documento. */
export function documentsZip(docs: MesaDocument[]): Uint8Array {
  const enc = new TextEncoder()
  const names = uniqueFileNames(docs)
  return buildZip(docs.map((d, i) => ({ name: names[i], data: enc.encode(`\uFEFF${documentToText(d)}`) })))
}

export const DOCUMENTS_ZIP_NAME = 'Documentos.zip'

/** Baixa todos os documentos em um .zip de arquivos .txt. */
export function downloadAllDocumentsText(docs: MesaDocument[]): void {
  const url = URL.createObjectURL(new Blob([documentsZip(docs) as BlobPart], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = DOCUMENTS_ZIP_NAME
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
