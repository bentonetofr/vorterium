import { describe, expect, it } from 'vitest'
import { emptySheet, normalizeSheet } from './defaults'
import { DH_PORTRAIT_MAX_BYTES, DH_PORTRAIT_PICK_MAX_BYTES, DH_PORTRAIT_URL_MAX, cleanPortraitUrl, portraitFileProblem } from './portrait'

describe('imagem da ficha de DaggerHeart', () => {
  it('aceita JPG, PNG e WebP até o limite e recusa o resto', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) expect(portraitFileProblem({ type, size: 1000 })).toBeNull()
    expect(portraitFileProblem({ type: 'image/gif', size: 1000 })).toMatch(/JPG, PNG ou WebP/)
    expect(portraitFileProblem({ type: 'application/pdf', size: 1000 })).toMatch(/JPG, PNG ou WebP/)
    expect(portraitFileProblem({ type: 'image/png', size: DH_PORTRAIT_PICK_MAX_BYTES })).toBeNull()
    expect(portraitFileProblem({ type: 'image/png', size: DH_PORTRAIT_PICK_MAX_BYTES + 1 })).toMatch(/10 MB/)
  })

  it('o envio (depois do recorte) tem limite de 2 MB', () => {
    expect(portraitFileProblem({ type: 'image/webp', size: DH_PORTRAIT_MAX_BYTES }, DH_PORTRAIT_MAX_BYTES)).toBeNull()
    expect(portraitFileProblem({ type: 'image/webp', size: DH_PORTRAIT_MAX_BYTES + 1 }, DH_PORTRAIT_MAX_BYTES)).toMatch(/2 MB/)
  })

  it('o endereço guardado só vale se for http(s) e de tamanho razoável', () => {
    expect(cleanPortraitUrl('https://x.supabase.co/storage/v1/object/public/dh-portraits/abc/portrait?v=1')).toContain('dh-portraits')
    expect(cleanPortraitUrl('  http://127.0.0.1:54321/storage/x  ')).toBe('http://127.0.0.1:54321/storage/x')
    expect(cleanPortraitUrl('javascript:alert(1)')).toBe('')
    expect(cleanPortraitUrl('data:image/png;base64,AAAA')).toBe('')
    expect(cleanPortraitUrl('https://com espaço.com/x')).toBe('')
    expect(cleanPortraitUrl(`https://x.com/${'a'.repeat(DH_PORTRAIT_URL_MAX)}`)).toBe('')
    expect(cleanPortraitUrl(42)).toBe('')
    expect(cleanPortraitUrl(null)).toBe('')
  })

  it('a ficha nasce sem imagem e a normalização mantém ou descarta o endereço', () => {
    expect(emptySheet().portraitUrl).toBe('')
    expect(normalizeSheet({}).portraitUrl).toBe('')
    expect(normalizeSheet({ portraitUrl: 'https://x.co/a/portrait?v=2' }).portraitUrl).toBe('https://x.co/a/portrait?v=2')
    expect(normalizeSheet({ portraitUrl: 'javascript:alert(1)' }).portraitUrl).toBe('')
    expect(normalizeSheet({ portraitUrl: 123 }).portraitUrl).toBe('')
  })
})
