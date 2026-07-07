import type {
  ParsedMessage,
  RenderItem,
  MessageItem,
  DaySeparatorItem,
  YearSeparatorItem,
  SilenceSeparatorItem,
  SystemEventItem,
} from '../../types'
import { format, differenceInMinutes, differenceInHours, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'

// ─── Config ───────────────────────────────────────────────────────────────────

/**
 * Maximum minutes between consecutive messages from the same sender
 * before we break the visual group.
 */
const GROUP_BREAK_MINUTES = 7

/**
 * Silence threshold: how many hours of no messages before we show a
 * "silence separator". Expressed as a fraction of the total conversation span.
 */
const SILENCE_HOURS_MIN = 12

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(date: Date): string {
  const now = new Date()
  const diffDays = differenceInDays(now, date)

  if (diffDays === 0) return 'Hoy'
  if (diffDays === 1) return 'Ayer'

  return format(date, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })
}

function formatSilence(hours: number): string {
  if (hours < 24) return `${Math.round(hours)} horas sin mensajes`
  const days = Math.round(hours / 24)
  if (days === 1) return '1 día sin mensajes'
  if (days < 7) return `${days} días sin mensajes`
  const weeks = Math.round(days / 7)
  if (weeks === 1) return '1 semana sin mensajes'
  return `${weeks} semanas sin mensajes`
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function isSameYear(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
}

// ─── Main Engine ──────────────────────────────────────────────────────────────

export interface ChronologyResult {
  renderItems: RenderItem[]
  /** Map from message.id → index in renderItems */
  messageToRenderIndex: Map<string, number>
  /** Sparse index: ISO date string → first renderItem index for that day */
  dateIndex: Map<string, number>
}

export function buildRenderItems(messages: ParsedMessage[]): ChronologyResult {
  const renderItems: RenderItem[] = []
  const messageToRenderIndex = new Map<string, number>()
  const dateIndex = new Map<string, number>()

  if (messages.length === 0) {
    return { renderItems, messageToRenderIndex, dateIndex }
  }

  let prevDate: Date | null = null
  let prevSender: string | null = null
  let prevTimestamp: Date | null = null
  let prevYear: number | null = null

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i]
    const ts = msg.timestamp

    // Year separator (more prominent than day separator)
    if (prevYear !== null && ts.getFullYear() !== prevYear) {
      const sep: YearSeparatorItem = {
        kind: 'year_separator',
        id: `year_${ts.getFullYear()}_${i}`,
        date: ts,
        label: String(ts.getFullYear()),
      }
      renderItems.push(sep)
    }

    // Day separator
    if (prevDate === null || !isSameDay(prevDate, ts)) {
      const dateKey = format(ts, 'yyyy-MM-dd')
      const sep: DaySeparatorItem = {
        kind: 'day_separator',
        id: `day_${dateKey}_${i}`,
        date: ts,
        label: formatDate(ts),
      }
      dateIndex.set(dateKey, renderItems.length)
      renderItems.push(sep)
    }

    // Silence separator (only between actual messages, not at year/day boundaries)
    if (
      prevTimestamp !== null &&
      prevDate !== null &&
      isSameDay(prevDate, ts) // only within same day to avoid noise
    ) {
      const gapHours = differenceInHours(ts, prevTimestamp)
      if (gapHours >= SILENCE_HOURS_MIN) {
        const sil: SilenceSeparatorItem = {
          kind: 'silence_separator',
          id: `silence_${i}`,
          durationLabel: formatSilence(gapHours),
        }
        renderItems.push(sil)
        // Reset grouping
        prevSender = null
      }
    }

    // System events get their own item type
    if (msg.isSystem || msg.sender === null) {
      const sysItem: SystemEventItem = {
        kind: 'system_event',
        id: `sys_${msg.id}`,
        message: msg,
      }
      messageToRenderIndex.set(msg.id, renderItems.length)
      renderItems.push(sysItem)
      prevSender = null // break message grouping after system event
    } else {
      // Determine grouping
      const sameGroup =
        prevSender === msg.sender &&
        prevTimestamp !== null &&
        differenceInMinutes(ts, prevTimestamp) < GROUP_BREAK_MINUTES

      const isGroupStart = !sameGroup

      // Look ahead to determine isGroupEnd
      const nextMsg = messages[i + 1]
      const isGroupEnd =
        !nextMsg ||
        nextMsg.isSystem ||
        nextMsg.sender !== msg.sender ||
        differenceInMinutes(nextMsg.timestamp, ts) >= GROUP_BREAK_MINUTES

      const msgItem: MessageItem = {
        kind: 'message',
        id: `msg_${msg.id}`,
        message: msg,
        isGroupStart,
        isGroupEnd,
        showSenderLabel: isGroupStart,
      }

      messageToRenderIndex.set(msg.id, renderItems.length)
      renderItems.push(msgItem)
    }

    prevDate = ts
    prevSender = msg.sender
    prevTimestamp = ts
    prevYear = ts.getFullYear()
  }

  return { renderItems, messageToRenderIndex, dateIndex }
}

// ─── Sparse Timeline Index ────────────────────────────────────────────────────

export interface TimelineMark {
  label: string
  dateKey: string
  renderIndex: number
}

/** Build a sparse list of month anchors for the timeline navigation strip */
export function buildTimelineMarks(dateIndex: Map<string, number>): TimelineMark[] {
  const marks: TimelineMark[] = []
  const seenMonths = new Set<string>()

  for (const [dateKey, renderIndex] of dateIndex.entries()) {
    const [year, month] = dateKey.split('-')
    const monthKey = `${year}-${month}`
    if (!seenMonths.has(monthKey)) {
      seenMonths.add(monthKey)
      const date = new Date(parseInt(year), parseInt(month) - 1, 1)
      marks.push({
        label: format(date, "MMM yyyy", { locale: es }),
        dateKey,
        renderIndex,
      })
    }
  }

  return marks
}
