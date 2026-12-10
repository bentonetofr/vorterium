/**
 * Recarrega quando a pessoa volta para a aba, mas só se a última leitura já tiver
 * passado de `minGapMs`. Trocar de aba várias vezes seguidas não vira uma rajada de
 * consultas (cada uma vira uma linha no log do banco). Devolve a função que desliga.
 */
export function reloadOnReturn(reload: () => void, minGapMs = 60_000): () => void {
  let last = Date.now() // quem chama acabou de carregar
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - last < minGapMs) return
    last = Date.now()
    reload()
  }
  document.addEventListener('visibilitychange', onVisible)
  return () => document.removeEventListener('visibilitychange', onVisible)
}
