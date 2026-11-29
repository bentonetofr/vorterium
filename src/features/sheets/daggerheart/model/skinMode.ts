// ────────────────────────────────────────────────────────
// Esperança e Medo com o conjunto de dados da própria pessoa. Por padrão os dois dados do DaggerHeart são os do jogo (dourado e
// roxo, para ver na hora qual é qual); quem quer ver o seu conjunto da coleção neles liga a opção na aba "Meus dados" do rolador.
// Fica guardado neste aparelho; quem assiste vê o que foi gravado na rolagem (roll_context.duality.ownSkin).
// ────────────────────────────────────────────────────────

const KEY = 'vorterium:dh-own-skin'

export function dualityOwnSkin(): boolean {
  try { return window.localStorage.getItem(KEY) === '1' } catch { return false }
}

export function setDualityOwnSkin(on: boolean): void {
  try { if (on) window.localStorage.setItem(KEY, '1'); else window.localStorage.removeItem(KEY) } catch { /* sem armazenamento: vale só nesta sessão */ }
}
