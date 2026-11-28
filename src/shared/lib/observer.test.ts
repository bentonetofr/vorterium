import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAllowedRequest, isCampaignView, isGhostLock, isObserver, observerFetch, setGhostLock, setObserver } from './observer'

const API = 'https://x.supabase.co'

describe('modo observador (conta dev só lê)', () => {
  afterEach(() => { setObserver(false); vi.unstubAllGlobals() })

  it('leitura passa; escrita no banco não', () => {
    expect(isAllowedRequest('GET', `${API}/rest/v1/campaigns?select=*`)).toBe(true)
    expect(isAllowedRequest('HEAD', `${API}/rest/v1/campaigns`)).toBe(true)
    for (const m of ['POST', 'PATCH', 'PUT', 'DELETE']) expect(isAllowedRequest(m, `${API}/rest/v1/dice_rolls`), m).toBe(false)
  })

  it('funções do banco: só as que leem', () => {
    expect(isAllowedRequest('POST', `${API}/rest/v1/rpc/is_developer`)).toBe(true)
    expect(isAllowedRequest('POST', `${API}/rest/v1/rpc/get_private_message_unread_counts`)).toBe(true)
    for (const fn of ['delete_campaign', 'create_campaign', 'touch_campaign_presence', 'add_campaign_player', 'advance_initiative_turn', 'tor_play']) {
      expect(isAllowedRequest('POST', `${API}/rest/v1/rpc/${fn}`), fn).toBe(false)
    }
  })

  it('login, link assinado de arquivo e status do feedback passam; subir arquivo não', () => {
    expect(isAllowedRequest('POST', `${API}/auth/v1/token?grant_type=refresh_token`)).toBe(true)
    expect(isAllowedRequest('POST', `${API}/auth/v1/logout`)).toBe(true)
    expect(isAllowedRequest('POST', `${API}/storage/v1/object/sign/docs/a.png`)).toBe(true)
    expect(isAllowedRequest('PATCH', `${API}/rest/v1/site_feedback?id=eq.1`)).toBe(true)
    expect(isAllowedRequest('POST', `${API}/storage/v1/object/portraits/a.png`)).toBe(false)
    expect(isAllowedRequest('DELETE', `${API}/storage/v1/object/portraits`)).toBe(false)
    expect(isAllowedRequest('PATCH', `${API}/rest/v1/campaigns?id=eq.1`)).toBe(false)
  })

  it('a conta dev só entra nas campanhas, não no resto do site', () => {
    for (const ok of ['/campanhas/abc', '/campanhas/abc/', '/campanhas/abc/visao-geral', '/campanhas/abc/mesa-sessao']) expect(isCampaignView(ok), ok).toBe(true)
    for (const no of ['/campanhas', '/campanhas/', '/campanhas/nova', '/campanhas/abc/vortable', '/perfil', '/minhas-fichas', '/']) expect(isCampaignView(no), no).toBe(false)
  })

  it('com o modo ligado, o fetch devolve 403 e não chama a rede; desligado, deixa passar', async () => {
    const net = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', net)
    setObserver(true)
    expect(isObserver()).toBe(true)
    const blocked = await observerFetch(`${API}/rest/v1/dice_rolls`, { method: 'POST', body: '{}' })
    expect(blocked.status).toBe(403)
    expect((await blocked.json()).code).toBe('OBSERVER_READ_ONLY')
    expect(net).not.toHaveBeenCalled()

    await observerFetch(`${API}/rest/v1/campaigns`)
    expect(net).toHaveBeenCalledTimes(1)

    setObserver(false)
    await observerFetch(`${API}/rest/v1/dice_rolls`, { method: 'POST', body: '{}' })
    expect(net).toHaveBeenCalledTimes(2)
  })
})

describe('dono no modo fantasma (mesma trava, só enquanto uma campanha alheia está aberta)', () => {
  afterEach(() => { setObserver(false); setGhostLock(false); vi.unstubAllGlobals() })

  it('a trava do fantasma barra escrita como a da conta dev, e soltar volta ao normal', async () => {
    const net = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', net)
    expect(isObserver()).toBe(false)
    setGhostLock(true)
    expect(isObserver()).toBe(true)
    expect(isGhostLock()).toBe(true)
    const blocked = await observerFetch(`${API}/rest/v1/campaign_members`, { method: 'POST', body: '{}' })
    expect(blocked.status).toBe(403)
    expect(net).not.toHaveBeenCalled()
    await observerFetch(`${API}/rest/v1/campaigns`)
    expect(net).toHaveBeenCalledTimes(1)

    setGhostLock(false)
    expect(isObserver()).toBe(false)
    await observerFetch(`${API}/rest/v1/campaign_members`, { method: 'POST', body: '{}' })
    expect(net).toHaveBeenCalledTimes(2)
  })

  it('as duas travas são independentes: soltar uma não solta a outra', () => {
    setObserver(true)
    setGhostLock(true)
    setGhostLock(false)
    expect(isObserver()).toBe(true)
    expect(isGhostLock()).toBe(false)
    setGhostLock(true)
    setObserver(false)
    expect(isObserver()).toBe(true)
    setGhostLock(false)
    expect(isObserver()).toBe(false)
  })

  it('o ajuste do próximo dado dos jogadores passa pela trava; o resto das escritas não', () => {
    for (const m of ['POST', 'PATCH', 'DELETE']) expect(isAllowedRequest(m, `${API}/rest/v1/roll_nudges?campaign_id=eq.1`), m).toBe(true)
    expect(isAllowedRequest('POST', `${API}/rest/v1/roll_nudges?on_conflict=campaign_id,target_user_id`)).toBe(true)
    for (const path of ['campaign_members', 'dice_rolls', 'campaign_messages', 'roll_nudges_x', 'dh_sheets']) {
      expect(isAllowedRequest('POST', `${API}/rest/v1/${path}`), path).toBe(false)
    }
    // não toca presença nem entrada na campanha: o fantasma não pode aparecer online nem virar membro
    for (const fn of ['touch_campaign_presence', 'join_campaign', 'leave_campaign']) expect(isAllowedRequest('POST', `${API}/rest/v1/rpc/${fn}`), fn).toBe(false)
  })
})
