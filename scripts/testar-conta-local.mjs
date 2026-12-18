import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
// Teste da conta (18+, anonimizar, apagar, ferramentas do dono guardadas) no banco LOCAL.
// Uso: PW=<senha das contas de teste> ANON=<anon key local> SVC=<service key local> node scripts/testar-conta-local.mjs
const URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const ANON = process.env.ANON, SVC = process.env.SVC, PW = process.env.PW
const admin = createClient(URL, SVC, { auth: { persistSession: false } })
const mk = () => createClient(URL, ANON, { auth: { persistSession: false } })
const out = []
const ok = (n, c, extra = '') => { out.push(`${c ? 'OK ' : 'FALHOU'} ${n} ${extra}`) }

async function user(email, meta = {}) {
  const { data, error } = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true, user_metadata: meta })
  if (error) throw new Error(email + ': ' + error.message)
  const c = mk(); const r = await c.auth.signInWithPassword({ email, password: PW }); if (r.error) throw r.error
  return { id: data.user.id, c, email }
}
const stamp = Date.now()

// ── idade
const kid = await user(`menor${stamp}@teste.local`)
let r = await kid.c.rpc('confirm_adult', { p_birth_date: '2015-03-01' })
ok('menor de 18 recusado', !!r.error, r.error?.message)
r = await kid.c.rpc('confirm_adult', { p_birth_date: null })
ok('sem data e sem declaracao recusado', !!r.error, r.error?.message)
r = await kid.c.rpc('confirm_adult', { p_birth_date: '1990-03-01' })
ok('adulto confirmado', !r.error, r.error?.message)
let p = (await kid.c.from('profiles').select('adult_confirmed_at').eq('id', kid.id).single()).data
ok('adult_confirmed_at gravado', !!p.adult_confirmed_at)
r = await kid.c.from('profiles').update({ adult_confirmed_at: null }).eq('id', kid.id)
ok('cliente nao consegue mexer em adult_confirmed_at', !!r.error, r.error?.message)
const decl = await user(`decl${stamp}@teste.local`, { adult_declared: true })
r = await decl.c.rpc('confirm_adult', { p_birth_date: null })
ok('declaracao do cadastro por e-mail vale', !r.error, r.error?.message)

// ── ferramentas do dono guardadas
const dono = mk(); await dono.auth.signInWithPassword({ email: 'dono@teste.local', password: PW })
const amigo = mk(); await amigo.auth.signInWithPassword({ email: 'amigo@teste.local', password: PW })
const camp = await amigo.rpc('create_campaign', { campaign_name: 'Mesa so do amigo ' + stamp, campaign_system: 'altherium' })
const vistas = await dono.from('campaigns').select('id').eq('id', camp.data.id)
ok('dono NAO le mais campanha alheia', (vistas.data ?? []).length === 0, `linhas=${vistas.data?.length}`)
const tab = await dono.from('roll_nudges').select('*').limit(1)
ok('roll_nudges fora da API', !!tab.error, tab.error?.code)
const tab2 = await dono.from('roll_bounds').select('*').limit(1)
ok('roll_bounds fora da API', !!tab2.error, tab2.error?.code)
r = await dono.rpc('delete_my_account', { p_mode: 'apagar' })
ok('dono nao exclui a conta por aqui', !!r.error, r.error?.message)

// ── anonimizar (mestre com jogador)
const mestre = await user(`mestre${stamp}@teste.local`)
const jog = await user(`jogador${stamp}@teste.local`)
const c1 = await mestre.c.rpc('create_campaign', { campaign_name: 'Mesa anonimizada ' + stamp, campaign_system: 'altherium' })
await admin.from('campaign_members').insert({ campaign_id: c1.data.id, user_id: jog.id, role: 'player' })
const imp = await mestre.c.rpc('my_account_impact')
ok('impacto conta mesa e jogador', imp.data?.campaigns_mastered === 1 && imp.data?.players_affected === 1, JSON.stringify(imp.data))
r = await mestre.c.rpc('delete_my_account', { p_mode: 'anonimizar' })
ok('anonimizar roda', !r.error, r.error?.message)
const prof = (await admin.from('profiles').select('display_name,email,avatar_url,anonymized_at').eq('id', mestre.id).single()).data
ok('perfil virou Usuario removido', prof.display_name === 'Usuário removido' && prof.email.endsWith('@removido.invalid') && !!prof.anonymized_at, JSON.stringify(prof))
const still = (await admin.from('campaigns').select('id').eq('id', c1.data.id)).data
ok('campanha continua existindo', still.length === 1)
const back = await mk().auth.signInWithPassword({ email: `mestre${stamp}@teste.local`, password: PW })
ok('login antigo nao entra mais', !!back.error, back.error?.message)
const au = (await admin.auth.admin.getUserById(mestre.id)).data.user
ok('auth sem e-mail real e sem identidades', au.email.endsWith('@removido.invalid') && (au.identities ?? []).length === 0, au.email)
const seen = (await jog.c.from('profiles').select('display_name').eq('id', mestre.id)).data
ok('jogador ve o mestre como Usuario removido', seen?.[0]?.display_name === 'Usuário removido', JSON.stringify(seen))

// ── apagar tudo (mestre com jogador)
const m2 = await user(`apagar${stamp}@teste.local`)
const j2 = await user(`jog2${stamp}@teste.local`)
const c2 = await m2.c.rpc('create_campaign', { campaign_name: 'Mesa apagada ' + stamp, campaign_system: 'altherium' })
await admin.from('campaign_members').insert({ campaign_id: c2.data.id, user_id: j2.id, role: 'player' })
const objs = await m2.c.rpc('my_storage_objects')
ok('my_storage_objects responde', !objs.error, objs.error?.message)
r = await m2.c.rpc('delete_my_account', { p_mode: 'apagar' })
ok('apagar roda', !r.error, r.error?.message)
ok('conta sumiu', !(await admin.auth.admin.getUserById(m2.id)).data.user)
ok('perfil sumiu', ((await admin.from('profiles').select('id').eq('id', m2.id)).data ?? []).length === 0)
ok('campanha dele sumiu', ((await admin.from('campaigns').select('id').eq('id', c2.data.id)).data ?? []).length === 0)
ok('jogador continua com a conta', !!(await admin.auth.admin.getUserById(j2.id)).data.user)

// limpeza
for (const id of [kid.id, decl.id, jog.id, j2.id, mestre.id]) await admin.auth.admin.deleteUser(id)
await admin.from('campaigns').delete().in('id', [camp.data.id, c1.data.id])
console.log(out.join('\n'))
