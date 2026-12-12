import { createEvent, deleteEvent, getCalendar, listTimelines, saveCalendar, setEventsPublished } from '../chronicle/chronicleService'
import type { CalendarConfig, TimelineEvent } from '../chronicle/chroniclePure'
import { addWikiLink, removeWikiLink, updateWikiEntry } from '../wiki/wikiService'
import { relationInfo, type WikiEntry, type WikiLink } from '../wiki/wikiPure'
import { addDays, type AppliedRecord, type Effect } from './scenesModel'

// ────────────────────────────────────────────────────────
// Aplicar os efeitos de um caminho no mundo (Cronos, Wiki, calendário) e
// desfazer depois. Cada efeito devolve um registro do que fez: é com ele que
// o "desfazer" sabe o que apagar ou restaurar. Tudo que nasce, nasce escondido
// dos jogadores (menos o que o efeito "revelar" libera de propósito).
// ────────────────────────────────────────────────────────

export interface WorldSnapshot {
  entries:  WikiEntry[]
  links:    WikiLink[]
  events:   TimelineEvent[]
  calendar: CalendarConfig
}

export interface ApplyResult {
  records: AppliedRecord[]
  /** Efeito em que parou (os anteriores já foram aplicados e estão em records). */
  error:   string | null
}

const sameLink = (l: WikiLink, e: Extract<Effect, { type: 'relacao' }>) => {
  const rel = relationInfo(l.relation).id === relationInfo(e.relation).id
  return rel && ((l.from_id === e.fromId && l.to_id === e.toId) || (l.from_id === e.toId && l.to_id === e.fromId))
}

export async function applyEffects(campaignId: string, effects: Effect[], world: WorldSnapshot): Promise<ApplyResult> {
  const records: AppliedRecord[] = []
  const title = (id: string) => world.entries.find((x) => x.id === id)?.title ?? 'alguém'
  let cfg = world.calendar
  let today = cfg.today
  let timelineId: string | null | undefined
  const firstTimeline = async () => {
    if (timelineId === undefined) timelineId = (await listTimelines(campaignId).catch(() => []))[0]?.id ?? null
    return timelineId ?? undefined
  }
  try {
    for (const e of effects) {
      switch (e.type) {
        case 'morte': {
          const ev = await createEvent(campaignId, {
            title: `Morte de ${title(e.entryId)}`, summary: '', body: '', category: 'morte',
            start: { year: today.year, month: today.month, day: today.day }, end: null,
            wiki_entry_id: e.entryId, published: false, timeline_id: await firstTimeline(),
          })
          records.push({ effectId: e.id, kind: 'evento', refId: ev.id })
          break
        }
        case 'evento': {
          const ev = await createEvent(campaignId, {
            title: e.title, summary: e.summary, body: '', category: 'historia',
            start: { year: today.year, month: today.month, day: today.day }, end: null,
            wiki_entry_id: null, published: false, timeline_id: await firstTimeline(),
          })
          records.push({ effectId: e.id, kind: 'evento', refId: ev.id })
          break
        }
        case 'relacao': {
          if (e.op === 'criar') {
            const l = await addWikiLink(campaignId, e.fromId, e.toId, e.relation)
            records.push({ effectId: e.id, kind: 'link', refId: l.id })
          } else {
            const found = world.links.filter((l) => sameLink(l, e))
            if (found.length === 0) throw new Error('Essa ligação não existe mais na Wiki.')
            for (const l of found) {
              await removeWikiLink(l.id)
              records.push({ effectId: e.id, kind: 'link-removido', prev: { fromId: l.from_id, toId: l.to_id, relation: l.relation } })
            }
          }
          break
        }
        case 'revelar': {
          if (e.target === 'wiki') {
            const prev = world.entries.find((x) => x.id === e.refId)
            await updateWikiEntry(e.refId, { published: true })
            records.push({ effectId: e.id, kind: 'revelado', refId: e.refId, prev: { published: prev?.published ?? false, relation: 'wiki' } })
          } else {
            const prev = world.events.find((x) => x.id === e.refId)
            await setEventsPublished([e.refId], true)
            records.push({ effectId: e.id, kind: 'revelado', refId: e.refId, prev: { published: prev?.published ?? false, relation: 'evento' } })
          }
          break
        }
        case 'avancar': {
          const next = addDays(cfg, today, e.days)
          cfg = await saveCalendar(campaignId, { ...cfg, today: next })
          records.push({ effectId: e.id, kind: 'calendario', prev: { today } })
          today = next
          break
        }
      }
    }
  } catch (err) {
    return { records, error: err instanceof Error ? err.message : 'Não foi possível aplicar.' }
  }
  return { records, error: null }
}

/** Desfaz o que os registros dizem que foi feito (do último pro primeiro). Devolve o que não deu pra desfazer. */
export async function undoRecords(campaignId: string, records: AppliedRecord[]): Promise<string[]> {
  const failed: string[] = []
  for (const r of [...records].reverse()) {
    try {
      switch (r.kind) {
        case 'evento': if (r.refId) await deleteEvent(r.refId); break
        case 'link': if (r.refId) await removeWikiLink(r.refId); break
        case 'link-removido': if (r.prev?.fromId && r.prev.toId && r.prev.relation) await addWikiLink(campaignId, r.prev.fromId, r.prev.toId, r.prev.relation); break
        case 'revelado':
          if (r.refId && r.prev?.published === false) {
            if (r.prev.relation === 'evento') await setEventsPublished([r.refId], false)
            else await updateWikiEntry(r.refId, { published: false })
          }
          break
        case 'calendario': {
          if (r.prev?.today) { const cfg = await getCalendar(campaignId); await saveCalendar(campaignId, { ...cfg, today: r.prev.today }) }
          break
        }
      }
    } catch (err) {
      failed.push(err instanceof Error ? err.message : 'Algo não pôde ser desfeito.')
    }
  }
  return failed
}
