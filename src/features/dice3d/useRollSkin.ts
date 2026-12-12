import { useCallback, useEffect, useRef } from 'react'
import { getMyDiceSkin, onDiceSkinChange, peekMyDiceSkin } from './diceSkinService'
import { DEFAULT_SKIN } from './skins'

// ────────────────────────────────────────────────────────
// A skin dos dados na hora de rolar. Quem rola chama a função devolvida a cada rolagem.
//  • Já se sabe o conjunto (leitura anterior ou troca feita aqui): ele vale na hora, e uma leitura nova vai ao banco por trás, para
//    pegar uma troca feita em outro aparelho (vale a partir da próxima rolagem). Antes a rolagem esperava essa leitura toda vez: uma
//    ida e volta inteira ao banco antes de o dado sair da mão.
//  • Ainda não se sabe (as janelas que rolam sozinhas ao abrir): espera a leitura, no máximo um instante, para a rolagem não sair com
//    o padrão só porque a leitura do começo ainda não tinha voltado.
// Se a leitura falhar, vale a última que se sabia.
// ────────────────────────────────────────────────────────

/** Quanto a primeira rolagem espera pela leitura do conjunto antes de sair com o padrão. */
const FIRST_READ_MS = 1500

export function useRollSkin(): () => Promise<string> {
  const known = useRef<string | null>(peekMyDiceSkin())

  useEffect(() => {
    let alive = true
    void getMyDiceSkin().then((s) => { if (alive) known.current = s }).catch(() => { /* fica a última */ })
    const off = onDiceSkinChange((s) => { known.current = s })
    return () => { alive = false; off() }
  }, [])

  return useCallback(async () => {
    const fresh = getMyDiceSkin({ fresh: true }).then((s) => { known.current = s; return s })
    const have = known.current ?? peekMyDiceSkin()
    if (have) { fresh.catch(() => { /* sem rede: vale a que já se sabia */ }); return have }
    try {
      const first = await Promise.race([fresh, new Promise<null>((ok) => setTimeout(() => ok(null), FIRST_READ_MS))])
      return first ?? DEFAULT_SKIN
    } catch {
      return DEFAULT_SKIN
    }
  }, [])
}
