import { supabase } from '../../../shared/lib/supabase'

// ────────────────────────────────────────────────────────
// A SALA no banco (tabela vortable_salas, migration 20240254): uma linha por campanha que diz se a sessão do
// Vortable está aberta, quem a abriu, o que está em cena e a última vez que o mestre deu sinal de vida.
//
// É ela que faz a sala sobreviver ao mestre: quem entra (ou recarrega a página) com o mestre fora lê a linha e
// continua na sala; o mestre que volta, de qualquer aparelho, retoma de onde parou. A linha só vira "fechada"
// quando o mestre encerra a sessão de propósito.
//
// Sem a migration a tabela não existe: `read` e `write` avisam que estão indisponíveis e o resto do Vortable
// segue só com o que cada navegador guarda (localStorage), sem quebrar.
// ────────────────────────────────────────────────────────

/** O que a sala guarda além de "aberta ou fechada": cena, mundo aberto, documento na mesa e regras dos espectadores. */
export type RoomStage = Record<string, unknown>

export interface RoomRow {
  /** Id da sessão aberta; null = a sessão está fechada. */
  liveId: string | null
  masterId: string | null
  openedAt: number | null
  closedAt: number | null
  /** Última vez que o mestre deu sinal de vida. */
  seenAt: number
  stage: RoomStage
}

export type RoomRead = { ok: true; room: RoomRow | null } | { ok: false; reason: string }

export interface RoomWrite {
  liveId: string | null
  masterId: string
  openedAt: number | null
  closedAt: number | null
  stage: RoomStage
}

/** Por onde a sessão da Mesa lê e grava a sala (nos testes, uma sala de mentira). */
export interface RoomPort {
  read(): Promise<RoomRead>
  /** false = não gravou (sem a tabela, sem internet, sem permissão). */
  write(row: RoomWrite): Promise<boolean>
}

/** A sala some do mapa se o mestre não der sinal por tanto tempo (a sessão foi abandonada, ninguém a fechou). */
export const ROOM_MAX_ABSENT_MS = 12 * 3_600_000

interface DbRow {
  live_id: string | null
  master_id: string | null
  opened_at: string | null
  closed_at: string | null
  master_seen_at: string
  stage: unknown
}

const time = (v: string | null | undefined): number | null => {
  if (!v) return null
  const t = Date.parse(v)
  return Number.isFinite(t) ? t : null
}

/** Sem a tabela (migration não rodada): não tenta de novo por um tempo. */
let missingUntil = 0
const isMissing = (code: string | undefined, message: string) =>
  code === '42P01' || code === 'PGRST205' || /vortable_salas/i.test(message) && /does not exist|not find|schema cache/i.test(message)

export function createRoomPort(campaignId: string): RoomPort {
  return {
    async read(): Promise<RoomRead> {
      if (Date.now() < missingUntil) return { ok: false, reason: 'tabela vortable_salas ausente (migration 20240254)' }
      try {
        const { data, error } = await supabase
          .from('vortable_salas')
          .select('live_id, master_id, opened_at, closed_at, master_seen_at, stage')
          .eq('campaign_id', campaignId)
          .maybeSingle()
        if (error) {
          if (isMissing(error.code, error.message)) missingUntil = Date.now() + 10 * 60_000
          return { ok: false, reason: error.message.slice(0, 160) }
        }
        if (!data) return { ok: true, room: null }
        const r = data as DbRow
        return {
          ok: true,
          room: {
            liveId: r.live_id, masterId: r.master_id, openedAt: time(r.opened_at), closedAt: time(r.closed_at),
            seenAt: time(r.master_seen_at) ?? 0,
            stage: typeof r.stage === 'object' && r.stage !== null ? (r.stage as RoomStage) : {},
          },
        }
      } catch (err) {
        return { ok: false, reason: err instanceof Error ? err.message.slice(0, 160) : String(err).slice(0, 160) }
      }
    },

    async write(row: RoomWrite): Promise<boolean> {
      if (Date.now() < missingUntil) return false
      try {
        const { error } = await supabase.from('vortable_salas').upsert({
          campaign_id: campaignId,
          live_id: row.liveId,
          master_id: row.masterId,
          opened_at: row.openedAt ? new Date(row.openedAt).toISOString() : null,
          closed_at: row.closedAt ? new Date(row.closedAt).toISOString() : null,
          master_seen_at: new Date().toISOString(),
          stage: row.stage,
        })
        if (error) {
          if (isMissing(error.code, error.message)) missingUntil = Date.now() + 10 * 60_000
          return false
        }
        return true
      } catch {
        return false
      }
    },
  }
}
