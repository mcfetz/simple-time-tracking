import type { ClockEvent, ReportDay } from './types'
import { isWeekend } from './time'

export type DayEvent = Pick<ClockEvent, 'type' | 'location'> & { ms: number }

export type DayState = 'OFF' | 'WORKING' | 'BREAK'

export type Segment = { kind: 'work' | 'break' | 'gap'; from: number; to: number }

export type DayModel = {
  state: DayState
  location: 'HOME' | 'OFFICE' | null
  segments: Segment[]
  workedSeconds: number
  breakSeconds: number
  missingBreakSeconds: number
  rawSeconds: number
  firstMs: number | null
  lastMs: number | null
}

export function requiredBreakMinutes(workedMinutes: number): number {
  if (workedMinutes > 9 * 60) return 45
  if (workedMinutes > 6 * 60) return 30
  return 0
}

export function toDayEvents(events: ClockEvent[]): DayEvent[] {
  return events.map((e) => ({ type: e.type, location: e.location, ms: Date.parse(e.ts_utc) }))
}

export function buildDay(input: DayEvent[], nowMs: number): DayModel {
  const events = [...input].sort((a, b) => a.ms - b.ms)
  const segments: Segment[] = []
  let state: DayState = 'OFF'
  let location: DayModel['location'] = null
  let openedAt = 0

  const close = (to: number) => {
    if (state === 'OFF') return
    segments.push({ kind: state === 'WORKING' ? 'work' : 'break', from: openedAt, to: Math.max(openedAt, to) })
  }

  events.forEach((event, i) => {
    const previous = events[i - 1]
    const continues = event.type === 'GO' || event.type === 'BREAK_START' || (event.type === 'BREAK_END' && state === 'BREAK')
    if (continues) close(event.ms)
    if (event.type === 'COME') {
      location = event.location
      if (previous?.type === 'GO') segments.push({ kind: 'gap', from: previous.ms, to: event.ms })
    }
    state = event.type === 'GO' ? 'OFF' : event.type === 'BREAK_START' ? 'BREAK' : 'WORKING'
    openedAt = event.ms
  })
  close(nowMs)

  const sum = (test: (s: Segment) => boolean) =>
    Math.floor(segments.filter(test).reduce((total, s) => total + (s.to - s.from), 0) / 1000)
  const rawSeconds = sum((s) => s.kind === 'work')
  const breakSeconds = sum((s) => s.kind !== 'work')
  const required = requiredBreakMinutes(Math.floor(rawSeconds / 60)) * 60
  const missingBreakSeconds = Math.max(0, required - breakSeconds)

  return {
    state,
    location,
    segments,
    rawSeconds,
    breakSeconds,
    missingBreakSeconds,
    workedSeconds: Math.max(0, rawSeconds - missingBreakSeconds),
    firstMs: events[0]?.ms ?? null,
    lastMs: events.at(-1)?.ms ?? null,
  }
}

export function finishTime(day: DayModel, targetMinutes: number, nowMs: number): number | null {
  const target = targetMinutes * 60
  if (day.workedSeconds >= target) return null
  const openWork = Math.max(0, target - day.rawSeconds)
  const openBreak = Math.max(0, requiredBreakMinutes(targetMinutes) * 60 - day.breakSeconds)
  return nowMs + (openWork + openBreak) * 1000
}

export function isCounted(day: ReportDay, todayLocal: string, startLocal: string | null | undefined): boolean {
  if (day.date_local > todayLocal) return false
  if (startLocal && day.date_local < startLocal) return false
  return !day.absence
}

export function expectedMinutes(day: ReportDay, targetMinutes: number): number {
  return day.absence || isWeekend(day.date_local) ? 0 : targetMinutes
}

export function balance(
  days: ReportDay[],
  options: { todayLocal: string; startLocal?: string | null; targetMinutes: number },
): { expected: number; worked: number; balance: number } {
  let expected = 0
  let worked = 0
  for (const day of days) {
    if (!isCounted(day, options.todayLocal, options.startLocal)) continue
    expected += expectedMinutes(day, options.targetMinutes)
    worked += day.worked_minutes
  }
  return { expected, worked, balance: worked - expected }
}
