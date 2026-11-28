// ────────────────────────────────────────────────────────
// Imagem (retrato) da ficha de DaggerHeart. A foto fica no bucket dh-portraits (migration 20240242) e o endereço dela
// vai dentro da própria ficha (DhSheetData.portraitUrl), como a foto dos companheiros de D&D. Mesmas regras dos outros
// sistemas: JPG, PNG ou WebP; escolher até 10 MB (o recorte reduz a imagem) e enviar até 2 MB.
// ────────────────────────────────────────────────────────

export const DH_PORTRAIT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const DH_PORTRAIT_MAX_BYTES = 2 * 1024 * 1024
export const DH_PORTRAIT_PICK_MAX_BYTES = 10 * 1024 * 1024
export const DH_PORTRAIT_URL_MAX = 2048

/** O que há de errado com o arquivo escolhido (ou null se serve). `max` é o limite do passo: escolher (10 MB) ou enviar (2 MB). */
export function portraitFileProblem(file: { type: string; size: number }, max: number = DH_PORTRAIT_PICK_MAX_BYTES): string | null {
  if (!(DH_PORTRAIT_TYPES as readonly string[]).includes(file.type)) return 'Escolha uma imagem JPG, PNG ou WebP.'
  if (file.size > max) return `A imagem deve ter no máximo ${Math.round(max / (1024 * 1024))} MB.`
  return null
}

/** Endereço guardado na ficha: só http(s) e de tamanho razoável; qualquer outra coisa vira "sem imagem". */
export function cleanPortraitUrl(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.trim()
  if (!s || s.length > DH_PORTRAIT_URL_MAX) return ''
  return /^https?:\/\/\S+$/i.test(s) ? s : ''
}
