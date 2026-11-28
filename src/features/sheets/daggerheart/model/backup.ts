import { normalizeSheet } from './defaults'
import { currentClass } from './derive'
import type { DhSheetData } from './types'

// ────────────────────────────────────────────────────────
// Backup da ficha de DaggerHeart: a cópia guardada na conta (tabela dh_sheet_backups), o "código" que dá para copiar e colar
// numa ficha futura e a frase que o jogador escreve para confirmar a exclusão. Só contas puras, para poder testar.
// ────────────────────────────────────────────────────────

/** Quantos backups cada conta guarda (a migration barra o resto). */
export const BACKUP_LIMIT = 30

const CODE_PREFIX = 'DHFICHA1:'
/** Um código maior que isso não é de uma ficha (as fichas pesam poucos KB). */
const CODE_MAX = 600_000

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** O texto que representa a ficha inteira, para copiar e colar em outra ficha (qualquer campanha de DaggerHeart). */
export function encodeBackupCode(data: DhSheetData): string {
  return CODE_PREFIX + toBase64Url(JSON.stringify({ v: 1, data }))
}

/** Lê um código colado (com espaços ou quebras de linha no meio, do jeito que o chat ou o bloco de notas bagunçam). Código inválido = null. */
export function decodeBackupCode(text: string): DhSheetData | null {
  const code = text.replace(/\s+/g, '')
  if (!code.startsWith(CODE_PREFIX) || code.length > CODE_MAX) return null
  try {
    const parsed = JSON.parse(fromBase64Url(code.slice(CODE_PREFIX.length))) as unknown
    if (!parsed || typeof parsed !== 'object' || (parsed as { v?: unknown }).v !== 1) return null
    const raw = (parsed as { data?: unknown }).data
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    return normalizeSheet(raw)
  } catch {
    return null
  }
}

function plain(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** A frase que confirma a exclusão: "excluir ficha" e o nome da campanha. */
export function deletePhrase(campaignName: string): string {
  return `excluir ficha ${campaignName.trim()}`.trim()
}

/** O que foi escrito vale se for a frase, sem se importar com maiúsculas, acentos nem espaços a mais. */
export function matchesDeletePhrase(input: string, campaignName: string): boolean {
  return plain(input) === plain(deletePhrase(campaignName))
}

/** Título curto de um backup: "Marlowe · Feiticeiro, nível 3". */
export function backupTitle(data: DhSheetData): string {
  const cls = currentClass(data)
  const name = data.name.trim() || 'Sem nome'
  return cls ? `${name} · ${cls.name}, nível ${data.level}` : `${name} · sem classe`
}

/** A ficha tem algo que valha guardar (já foi montada)? */
export function sheetHasContent(data: DhSheetData): boolean {
  return data.started || !!data.classKey
}
