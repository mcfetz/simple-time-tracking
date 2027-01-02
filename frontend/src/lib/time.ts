import type { Lang } from './i18n'

const pad = (n: number) => String(n).padStart(2, '0')

function locale(lang: Lang): string {
  return lang === 'de' ? 'de-DE' : 'en-US'
}

function zonedParts(ms: number, tz: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(ms)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return { y: get('year'), mo: get('month'), d: get('day'), h: get('hour'), mi: get('minute'), s: get('second') }
}

function isoToUtcDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function utcDateToIso(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function dateIn(tz: string, ms: number): string {
  const p = zonedParts(ms, tz)
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}`
}

export function timeIn(tz: string, ms: number): string {
  const p = zonedParts(ms, tz)
  return `${pad(p.h)}:${pad(p.mi)}`
}

export function zonedToUtcMs(dateLocal: string, time: string, tz: string): number | null {
  const wall = Date.parse(`${dateLocal}T${time}:00Z`)
  if (Number.isNaN(wall)) return null
  const offset = (ms: number) => {
    const p = zonedParts(ms, tz)
    return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - ms
  }
  const guess = wall - offset(wall)
  return wall - offset(guess)
}

export function shiftDays(iso: string, days: number): string {
  const d = isoToUtcDate(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return utcDateToIso(d)
}

export function shiftMonth(month: string, delta: number): string {
  const d = isoToUtcDate(`${month}-01`)
  d.setUTCMonth(d.getUTCMonth() + delta)
  return utcDateToIso(d).slice(0, 7)
}

export function weekdayIndex(iso: string): number {
  return (isoToUtcDate(iso).getUTCDay() + 6) % 7
}

export function isWeekend(iso: string): boolean {
  return weekdayIndex(iso) > 4
}

export function weekStart(iso: string): string {
  return shiftDays(iso, -weekdayIndex(iso))
}

export function formatDate(iso: string, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale(lang), { ...options, timeZone: 'UTC' }).format(isoToUtcDate(iso))
}

export function formatMonth(month: string, lang: Lang, withYear = true): string {
  return formatDate(`${month}-01`, lang, withYear ? { month: 'long', year: 'numeric' } : { month: 'long' })
}

export function formatDayRange(start: string, end: string, lang: Lang): string {
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
  if (start === end) return formatDate(start, lang, options)
  return `${formatDate(start, lang, options)} – ${formatDate(end, lang, options)}`
}

export function clockDuration(minutes: number): string {
  const abs = Math.abs(Math.trunc(minutes))
  return `${Math.floor(abs / 60)}:${pad(abs % 60)}`
}

export function longDuration(minutes: number): string {
  const abs = Math.abs(Math.trunc(minutes))
  const h = Math.floor(abs / 60)
  const m = abs % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

export function signed(minutes: number, format: (minutes: number) => string = longDuration): string {
  const sign = minutes > 0 ? '+' : minutes < 0 ? '−' : ''
  return `${sign}${format(minutes)}`
}
