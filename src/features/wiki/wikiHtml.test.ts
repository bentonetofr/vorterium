import { describe, expect, it } from 'vitest'
import { bodyToHtml, legacyToHtml, sanitizeWikiHtml } from './wikiHtml'
import { backlinks, bodyMentionIds, htmlToText, isWikiHtml, plainText, type WikiEntry } from './wikiPure'

const ID_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ID_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

function entry(id: string, title: string, body = ''): WikiEntry {
  return { id, campaign_id: 'c', kind: 'personagem', title, summary: '', body, cover_url: null, tags: [], facts: [], published: true, created_at: '', updated_at: '' }
}

describe('sanitizeWikiHtml', () => {
  it('deixa a formatação permitida', () => {
    const html = '<h3>Título</h3><p>Oi <strong>forte</strong> e <em>leve</em></p><ul><li>a</li></ul><blockquote>x</blockquote>'
    expect(sanitizeWikiHtml(html)).toBe(html)
  })

  it('troca nomes que o navegador usa e tira os atributos', () => {
    expect(sanitizeWikiHtml('<div style="color:red" onclick="x()"><b>a</b><i>b</i><h1>t</h1></div>'))
      .toBe('<p><strong>a</strong><em>b</em><h3>t</h3></p>')
  })

  it('remove script, estilo e iframe junto com o conteúdo', () => {
    expect(sanitizeWikiHtml('<p>a</p><script>alert(1)</script><style>p{}</style><iframe src="x">z</iframe><p>b</p>')).toBe('<p>a</p><p>b</p>')
  })

  it('tira link, imagem e eventos, deixando o texto', () => {
    expect(sanitizeWikiHtml('<a href="javascript:alert(1)">clique</a><img src=x onerror=alert(1)><p onmouseover="x">oi</p>')).toBe('clique<p>oi</p>')
  })

  it('"<" solto vira texto, nunca uma tag', () => {
    expect(sanitizeWikiHtml('1 < 2 e <b>3</b>')).toBe('1 &lt; 2 e <strong>3</strong>')
    expect(sanitizeWikiHtml('&lt;script&gt;alert(1)&lt;/script&gt;')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('fecha o que ficou aberto e ignora fechamento sobrando', () => {
    expect(sanitizeWikiHtml('<p><strong>a</p></em>')).toBe('<p><strong>a</strong></p>')
  })

  it('mantém <br> e <hr> sem fechar', () => {
    expect(sanitizeWikiHtml('a<br/>b<hr>c')).toBe('a<br>b<hr>c')
  })

  it('só aceita <span> de menção com um id de verdade', () => {
    expect(sanitizeWikiHtml('<span class="x" style="color:red">oi</span>')).toBe('oi')
    expect(sanitizeWikiHtml(`<span class="wiki-mention" data-ref="${ID_A}" onclick="x()">Ânia</span>`))
      .toBe(`<span class="wiki-mention" data-ref="${ID_A}">Ânia</span>`)
    expect(sanitizeWikiHtml('<span data-ref="javascript:alert(1)">x</span>')).toBe('x')
  })

  it('menção não deixa escapar HTML no nome', () => {
    expect(sanitizeWikiHtml(`<span data-ref="${ID_A}"><b>&lt;x&gt;</b></span>`)).toBe(`<span class="wiki-mention" data-ref="${ID_A}">&lt;x&gt;</span>`)
    // salvar de novo não escapa outra vez
    const once = sanitizeWikiHtml(`<span data-ref="${ID_A}">Tom &amp; Jerry</span>`)
    expect(sanitizeWikiHtml(once)).toBe(once)
  })

  it('atualiza o nome da menção e marca a que não existe mais (na leitura)', () => {
    const entries = [entry(ID_A, 'Ânia Nova')]
    const out = sanitizeWikiHtml(`<p><span data-ref="${ID_A}">Ânia</span> e <span data-ref="${ID_B}">Fantasma</span></p>`, { mode: 'view', entries })
    expect(out).toContain('data-ref="' + ID_A + '" role="link" tabindex="0">Ânia Nova</span>')
    expect(out).toContain('wiki-mention wiki-mention--missing')
    expect(out).toContain('Fantasma')
  })

  it('no editor a menção não pode ser editada por dentro', () => {
    const out = sanitizeWikiHtml(`<span data-ref="${ID_A}">x</span>`, { mode: 'edit', entries: [entry(ID_A, 'X')] })
    expect(out).toContain('contenteditable="false"')
  })

  it('limita a profundidade', () => {
    const deep = '<blockquote>'.repeat(200) + 'x'
    expect(sanitizeWikiHtml(deep).match(/<blockquote>/g)!.length).toBeLessThanOrEqual(40)
  })
})

describe('texto antigo → HTML', () => {
  it('converte as marcas e liga as menções pelo nome', () => {
    const entries = [entry(ID_A, 'Ânia')]
    const html = legacyToHtml('# Reino\n\nOi **forte** com @[ania] e @[Ninguém]\n\n- a\n- b', entries)
    expect(html).toContain('<h3>Reino</h3>')
    expect(html).toContain('<strong>forte</strong>')
    expect(html).toContain(`<span class="wiki-mention" data-ref="${ID_A}">Ânia</span>`)
    expect(html).toContain('Ninguém')
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>')
  })

  it('escapa HTML que alguém escreveu no texto simples', () => {
    expect(legacyToHtml('<script>x</script>', [])).toBe('<p>&lt;script&gt;x&lt;/script&gt;</p>')
  })

  it('bodyToHtml aceita os dois formatos', () => {
    expect(bodyToHtml('<p>oi</p>', [], 'view')).toBe('<p>oi</p>')
    expect(bodyToHtml('Só texto\n\nOutro', [], 'view')).toBe('<p>Só texto</p><p>Outro</p>')
    expect(bodyToHtml('   ', [], 'view')).toBe('')
  })
})

describe('contas com HTML', () => {
  it('reconhece HTML do editor e texto simples', () => {
    expect(isWikiHtml('<p>oi</p>')).toBe(true)
    expect(isWikiHtml('texto **simples** com @[Nome]')).toBe(false)
    expect(isWikiHtml('2 < 3 e 5 > 4')).toBe(false)
  })

  it('tira as tags pra busca e prévia', () => {
    expect(htmlToText('<h3>Título</h3><p>Oi&nbsp;<strong>você</strong> &amp; ele</p><ul><li>a</li><li>b</li></ul>')).toBe('Título\nOi você & ele\na\nb')
    expect(plainText('<p>Olá</p>')).toBe('Olá')
  })

  it('acha quem cita quem, em HTML e em texto antigo', () => {
    const ania = entry(ID_A, 'Ânia')
    const rei = entry(ID_B, 'Rei', `<p><span class="wiki-mention" data-ref="${ID_A}">Ânia</span></p>`)
    const velho = entry('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Velho', 'fala de @[Ânia]')
    const all = [ania, rei, velho]
    expect([...bodyMentionIds(rei.body, all)]).toEqual([ID_A])
    expect(backlinks(ania, all).map((e) => e.title).sort()).toEqual(['Rei', 'Velho'])
  })
})
