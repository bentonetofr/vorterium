// Troca da central de erros (que fala com o Supabase) pelos testes de QA: só anota os códigos pedidos.
// Uso, no topo de cada arquivo de teste:
//   vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))
export const errorLog: { code: string; opts?: unknown }[] = []

export const vtError = (code: string, opts?: unknown) => { errorLog.push({ code, opts }) }
export const vtResolve = () => {}
export const setVtContext = () => {}

export const codes = () => errorLog.map((e) => e.code)
export const count = (code: string) => errorLog.filter((e) => e.code === code).length
export const clearErrors = () => { errorLog.length = 0 }
