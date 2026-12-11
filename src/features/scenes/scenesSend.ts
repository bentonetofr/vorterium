import { createEvent, getCalendar, listTimelines } from '../chronicle/chronicleService'
import type { TimelineEvent } from '../chronicle/chroniclePure'
import { createWikiEntry, updateWikiEntry } from '../wiki/wikiService'
import type { WikiEntry } from '../wiki/wikiPure'
import { splitConsequence } from './scenesPure'

// ────────────────────────────────────────────────────────
// Mandar uma consequência da cena pro resto do site. Tudo nasce escondido dos
// jogadores (o mestre revisa e libera na Cronos ou na Wiki).
// ────────────────────────────────────────────────────────

/** Evento na Cronos, na data de "hoje" do calendário do mundo, na primeira linha do tempo. */
export async function sendToCronos(campaignId: string, text: string): Promise<TimelineEvent> {
  const { title, summary } = splitConsequence(text)
  if (!title) throw new Error('A anotação está vazia.')
  const [cal, timelines] = await Promise.all([getCalendar(campaignId), listTimelines(campaignId).catch(() => [])])
  return createEvent(campaignId, {
    title, summary, body: '', category: 'historia',
    start: { year: cal.today.year, month: cal.today.month, day: cal.today.day },
    end: null, wiki_entry_id: null, published: false,
    timeline_id: timelines[0]?.id,
  })
}

/** Entrada do tipo Evento na Wiki, com o resumo da anotação. */
export async function sendToWiki(campaignId: string, text: string): Promise<WikiEntry> {
  const { title, summary } = splitConsequence(text)
  if (!title) throw new Error('A anotação está vazia.')
  const entry = await createWikiEntry(campaignId, 'evento', title)
  if (summary) return updateWikiEntry(entry.id, { summary, published: false })
  return entry
}
