import { supabase } from '../../../../shared/lib/supabase'
import { DH_PORTRAIT_MAX_BYTES, portraitFileProblem } from '../model/portrait'

// ────────────────────────────────────────────────────────
// Imagem da ficha de DaggerHeart: um arquivo por ficha no bucket dh-portraits (migration 20240242), caminho
// "<id da ficha>/portrait". Mesmo jeito do retrato de D&D e de Altherium; a diferença é que o endereço não vai numa
// coluna, e sim dentro da ficha (quem chama grava em data.portraitUrl).
// ────────────────────────────────────────────────────────

const BUCKET = 'dh-portraits'

/** Envia (ou troca) a imagem e devolve o endereço público (com ?v= para o navegador não mostrar a antiga). */
export async function uploadDhPortrait(sheetId: string, file: File): Promise<string> {
  const problem = portraitFileProblem(file, DH_PORTRAIT_MAX_BYTES)
  if (problem) throw new Error(problem.replace('A imagem', 'O retrato'))
  const path = `${sheetId}/portrait`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: true, cacheControl: '3600', contentType: file.type })
  if (error) throw new Error(`Não foi possível enviar a imagem: ${error.message}`)
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return `${data.publicUrl}?v=${Date.now()}`
}

/** Apaga o arquivo da imagem (quem chama limpa o endereço da ficha). */
export async function removeDhPortrait(sheetId: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([`${sheetId}/portrait`])
  if (error) throw new Error(`Não foi possível remover a imagem: ${error.message}`)
}
