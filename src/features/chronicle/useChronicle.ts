import { useCallback, useEffect, useState } from 'react'
import type { WikiEntry } from '../wiki/wikiPure'
import { defaultCalendar, type CalendarConfig, type TimelineEvent } from './chroniclePure'
import { getCalendar, listEvents, listWikiForEvents } from './chronicleService'

/** Carrega o calendário, os eventos e as entradas da Wiki de uma campanha (e recarrega ao voltar pra aba). */
export function useChronicle(campaignId: string) {
  const [calendar, setCalendar] = useState<CalendarConfig>(defaultCalendar)
  const [events, setEvents] = useState<TimelineEvent[]>([])
  const [entries, setEntries] = useState<WikiEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [c, e, w] = await Promise.all([getCalendar(campaignId), listEvents(campaignId), listWikiForEvents(campaignId)])
      setCalendar(c); setEvents(e); setEntries(w); setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar.')
    } finally {
      setLoading(false)
    }
  }, [campaignId])

  useEffect(() => { setLoading(true); void load() }, [load])
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])

  return { calendar, setCalendar, events, setEvents, entries, loading, error, reload: load }
}
