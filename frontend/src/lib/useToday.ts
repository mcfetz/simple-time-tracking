import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from './api'
import { buildDay, toDayEvents, type DayEvent } from './day'
import { geoEnabled, locate } from './geo'
import {
  clearRejectedEvents,
  enqueueClockEvent,
  flushClockEventQueue,
  getQueuedEvents,
  getRejectedEvents,
  subscribeQueueCount,
  type RejectedClockEvent,
} from './offlineQueue'
import { invalidate, isNetworkError, useResource } from './resource'
import { dateIn, shiftDays } from './time'
import type { ClockEvent, CreateClockEventRequest, DailyStatusResponse, DayNote, MonthReport } from './types'
import { useNow } from './useNow'

const LIVE = ['/dashboard/today', '/clock/events', '/reports']

export type BookingResult = { queued: boolean; withoutLocation: boolean }

export function useToday(timezone: string) {
  const now = useNow()
  const date = dateIn(timezone, now)

  const status = useResource<DailyStatusResponse>('/dashboard/today')
  const events = useResource<ClockEvent[]>(`/clock/events?start_local=${date}&end_local_exclusive=${shiftDays(date, 1)}`)
  const month = useResource<MonthReport>('/reports/month')
  const note = useResource<DayNote | null>(`/notes/${date}`)

  const [queued, setQueued] = useState<DayEvent[]>([])
  const [rejected, setRejected] = useState<RejectedClockEvent[]>(() => getRejectedEvents())
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(
    () =>
      subscribeQueueCount(() => {
        void getQueuedEvents().then((items) => {
          setQueued(items.map((e) => ({ type: e.type, location: e.location ?? null, ms: Date.parse(e.ts_utc) })))
          setRejected(getRejectedEvents())
        })
      }),
    [],
  )

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void invalidate(...LIVE)
    }
    const onConnection = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) void flushClockEventQueue().then(refresh)
    }
    const id = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', onConnection)
    window.addEventListener('offline', onConnection)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', onConnection)
      window.removeEventListener('offline', onConnection)
    }
  }, [date])

  const loadedEvents = events.data
  const dayEvents = useMemo(
    () => [...toDayEvents(loadedEvents ?? []), ...queued.filter((e) => dateIn(timezone, e.ms) === date)],
    [loadedEvents, queued, timezone, date],
  )
  const day = useMemo(() => buildDay(dayEvents, now), [dayEvents, now])

  const offlineStart = !online && events.error !== undefined
  const currentStatus = status.data?.date_local === date ? status.data : undefined

  async function book(type: CreateClockEventRequest['type'], location?: 'HOME' | 'OFFICE'): Promise<BookingResult> {
    const tappedAt = new Date().toISOString()
    const event: CreateClockEventRequest = { type, location, client_event_id: crypto.randomUUID() }
    let withoutLocation = false
    if (type === 'COME' && geoEnabled()) {
      const geo = await locate()
      if (geo) event.geo = geo
      else withoutLocation = true
    }
    if (queued.length > 0) {
      await flushClockEventQueue()
      if ((await getQueuedEvents()).length > 0) {
        await enqueueClockEvent({ ...event, ts_utc: tappedAt })
        return { queued: true, withoutLocation }
      }
    }
    try {
      await apiFetch('/clock/events', { method: 'POST', body: event })
    } catch (e) {
      if (!isNetworkError(e)) throw e
      await enqueueClockEvent({ ...event, ts_utc: tappedAt })
      return { queued: true, withoutLocation }
    }
    await invalidate(...LIVE)
    return { queued: false, withoutLocation }
  }

  async function sync() {
    await flushClockEventQueue()
    await invalidate(...LIVE)
  }

  function dismissRejected() {
    clearRejectedEvents()
    setRejected([])
  }

  return {
    now,
    date,
    day,
    status: currentStatus,
    targetMinutes: status.data?.target_minutes,
    ready: status.data !== undefined && (loadedEvents !== undefined || offlineStart),
    error: status.error ?? events.error,
    reload: () => invalidate(...LIVE),
    month: month.data,
    note: note.data,
    noteLoaded: note.data !== undefined,
    online,
    queuedCount: queued.length,
    rejected,
    book,
    sync,
    dismissRejected,
  }
}
