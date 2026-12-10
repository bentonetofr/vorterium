import { supabase } from '../../shared/lib/supabase'
import { listWikiEntries } from '../wiki/wikiService'
import type { WikiEntry } from '../wiki/wikiPure'
import {
  EVENT_BODY_MAX, EVENT_SUMMARY_MAX, EVENT_TITLE_MAX, calendarProblem, defaultCalendar, normalizeCalendar,
  type CalendarConfig, type PartialDate, type TimelineEvent,
} from './chroniclePure'

// ────────────────────────────────────────────────────────
// Calendário e Cronos: conversa com o banco. O mestre escreve; o jogador só
// recebe os eventos que estiverem "visíveis" (regra do banco, não da tela).
// ────────────────────────────────────────────────────────

const MIGRATION_HINT = 'Não foi possível acessar o Calendário e o Cronos. Confira se a migration 20240252 já rodou.'

export async function getCalendar(campaignId: string): Promise<CalendarConfig> {
  const { data, error } = await supabase
    .from('campaign_calendars')
    .select('config')
    .eq('campaign_id', campaignId)
    .maybeSingle()
  if (error) throw new Error(MIGRATION_HINT)
  return data ? normalizeCalendar((data as { config: unknown }).config) : defaultCalendar()
}

export async function saveCalendar(campaignId: string, cfg: CalendarConfig): Promise<CalendarConfig> {
  const clean = normalizeCalendar(cfg)
  const problem = calendarProblem(clean)
  if (problem) throw new Error(problem)
  const { error } = await supabase
    .from('campaign_calendars')
    .upsert({ campaign_id: campaignId, config: clean }, { onConflict: 'campaign_id' })
  if (error) throw new Error('Não foi possível salvar o calendário.')
  return clean
}

export async function listEvents(campaignId: string): Promise<TimelineEvent[]> {
  const { data, error } = await supabase
    .from('campaign_timeline_events')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('year', { ascending: true })
    .limit(3100)
  if (error) throw new Error(MIGRATION_HINT)
  return (data ?? []) as TimelineEvent[]
}

/** Entradas da Wiki (pra ligar a um evento). Se a Wiki não estiver disponível, segue sem. */
export async function listWikiForEvents(campaignId: string): Promise<WikiEntry[]> {
  try { return await listWikiEntries(campaignId) } catch { return [] }
}

export interface EventInput {
  title: string
  summary: string
  body: string
  category: string
  start: PartialDate
  end: PartialDate | null
  wiki_entry_id: string | null
  published: boolean
}

function toRow(input: EventInput) {
  const title = input.title.trim()
  if (!title) throw new Error('O evento precisa de um nome.')
  if (title.length > EVENT_TITLE_MAX) throw new Error(`O nome pode ter até ${EVENT_TITLE_MAX} letras.`)
  if (input.summary.length > EVENT_SUMMARY_MAX) throw new Error(`O resumo pode ter até ${EVENT_SUMMARY_MAX} letras.`)
  if (input.body.length > EVENT_BODY_MAX) throw new Error('O texto ficou grande demais.')
  const month = input.start.month || null
  return {
    title,
    summary: input.summary.trim(),
    body: input.body,
    category: input.category,
    year: input.start.year,
    month,
    day: month ? input.start.day || null : null,
    end_year: input.end ? input.end.year : null,
    end_month: input.end ? input.end.month || null : null,
    end_day: input.end && input.end.month ? input.end.day || null : null,
    wiki_entry_id: input.wiki_entry_id,
    published: input.published,
  }
}

export async function createEvent(campaignId: string, input: EventInput): Promise<TimelineEvent> {
  const { data, error } = await supabase
    .from('campaign_timeline_events')
    .insert({ campaign_id: campaignId, ...toRow(input) })
    .select('*')
    .single()
  if (error) throw new Error(error.message?.includes('limite') ? 'O Cronos chegou ao limite de eventos.' : 'Não foi possível criar o evento.')
  return data as TimelineEvent
}

export async function updateEvent(id: string, input: EventInput): Promise<TimelineEvent> {
  const { data, error } = await supabase
    .from('campaign_timeline_events')
    .update(toRow(input))
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error('Não foi possível salvar o evento.')
  return data as TimelineEvent
}

export async function deleteEvent(id: string): Promise<void> {
  const { error } = await supabase.from('campaign_timeline_events').delete().eq('id', id)
  if (error) throw new Error('Não foi possível apagar o evento.')
}

export async function setEventsPublished(ids: string[], published: boolean): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase.from('campaign_timeline_events').update({ published }).in('id', ids)
  if (error) throw new Error('Não foi possível mudar a visibilidade.')
}
