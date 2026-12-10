import { useCallback, useState } from 'react'
import { confirmDialog } from '../../shared/components/dialogs'
import type { TimelineEvent } from './chroniclePure'
import { createEvent, deleteEvent, setEventsPublished, updateEvent, type EventInput } from './chronicleService'

/** Criar, editar, apagar e mostrar/esconder eventos, mantendo a lista da tela em dia. */
export function useEventActions(
  campaignId: string,
  setEvents: React.Dispatch<React.SetStateAction<TimelineEvent[]>>,
  say: (text: string) => void,
) {
  /** Evento aberto na janela de edição: um existente, "novo" (com data opcional), ou nada. */
  const [editing, setEditing] = useState<{ event: TimelineEvent | null; date?: { year: number; month?: number | null; day?: number | null } } | null>(null)

  const save = useCallback(async (input: EventInput) => {
    if (editing?.event) {
      const updated = await updateEvent(editing.event.id, input)
      setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      say('Evento salvo.')
    } else {
      const created = await createEvent(campaignId, input)
      setEvents((prev) => [...prev, created])
      say('Evento criado.')
    }
    setEditing(null)
  }, [campaignId, editing, setEvents, say])

  const remove = useCallback(async (event: TimelineEvent) => {
    if (!(await confirmDialog({ title: 'Apagar evento', message: `Apagar "${event.title}"? Não tem como desfazer.`, tone: 'danger', confirmLabel: 'Apagar' }))) return
    try {
      await deleteEvent(event.id)
      setEvents((prev) => prev.filter((e) => e.id !== event.id))
      say('Evento apagado.')
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível apagar.') }
  }, [setEvents, say])

  const togglePublished = useCallback(async (event: TimelineEvent) => {
    try {
      await setEventsPublished([event.id], !event.published)
      setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, published: !event.published } : e)))
      say(event.published ? 'Escondido dos jogadores.' : 'Agora os jogadores veem.')
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível mudar.') }
  }, [setEvents, say])

  const publishAll = useCallback(async (list: TimelineEvent[]) => {
    const ids = list.filter((e) => !e.published).map((e) => e.id)
    if (ids.length === 0) return
    try {
      await setEventsPublished(ids, true)
      const set = new Set(ids)
      setEvents((prev) => prev.map((e) => (set.has(e.id) ? { ...e, published: true } : e)))
      say(ids.length === 1 ? '1 evento liberado.' : `${ids.length} eventos liberados.`)
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível liberar.') }
  }, [setEvents, say])

  return { editing, setEditing, save, remove, togglePublished, publishAll }
}

/** Aviso passageiro (some sozinho). */
export function useNotice() {
  const [notice, setNotice] = useState<string | null>(null)
  const say = useCallback((text: string) => {
    setNotice(text)
    window.setTimeout(() => setNotice((n) => (n === text ? null : n)), 3500)
  }, [])
  return { notice, say }
}
