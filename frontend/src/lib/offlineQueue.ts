import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { apiFetch } from './api'
import type { ClockEvent, CreateClockEventRequest } from './types'

type QueuedClockEvent = {
  id: string
  created_at_ms: number
  payload: CreateClockEventRequest & { ts_utc: string }
}

type QueueListener = (count: number) => void

interface TimeTrackingDB extends DBSchema {
  clock_event_queue: {
    key: string
    value: QueuedClockEvent
    indexes: { 'by-created': number }
  }
}

const listeners = new Set<QueueListener>()
let dbPromise: Promise<IDBPDatabase<TimeTrackingDB> | null> | null = null

function getDb(): Promise<IDBPDatabase<TimeTrackingDB> | null> {
  if (!dbPromise) {
    dbPromise = openDB<TimeTrackingDB>('time-tracking', 1, {
      upgrade(db) {
        const hasStore = db.objectStoreNames.contains('clock_event_queue')
        if (!hasStore) {
          const store = db.createObjectStore('clock_event_queue', { keyPath: 'id' })
          store.createIndex('by-created', 'created_at_ms')
        }
      },
    }).catch(() => null)
  }

  return dbPromise
}

async function emitCount() {
  const db = await getDb()
  const count = db ? await db.count('clock_event_queue') : 0
  for (const l of listeners) l(count)
}

export function subscribeQueueCount(listener: QueueListener) {
  listeners.add(listener)
  emitCount().catch(() => undefined)
  return () => {
    listeners.delete(listener)
  }
}

export async function getQueuedEvents(): Promise<QueuedClockEvent['payload'][]> {
  const db = await getDb()
  if (!db) return []
  const items = await db.getAllFromIndex('clock_event_queue', 'by-created')
  return items.map((item) => item.payload)
}

export async function enqueueClockEvent(payload: CreateClockEventRequest): Promise<void> {
  const db = await getDb()
  if (!db) throw new Error('errors.offlineNoStorage')

  const id = payload.client_event_id ?? crypto.randomUUID()

  const entry: QueuedClockEvent = {
    id,
    created_at_ms: Date.now(),
    payload: {
      ...payload,
      client_event_id: id,
      ts_utc: payload.ts_utc ?? new Date().toISOString(),
    },
  }
  await db.put('clock_event_queue', entry)
  await emitCount()
}

export type RejectedClockEvent = { type: CreateClockEventRequest['type']; ts_utc: string; message: string }

const REJECTED_KEY = 'stt_rejected_events_v1'

export function getRejectedEvents(): RejectedClockEvent[] {
  try {
    return JSON.parse(localStorage.getItem(REJECTED_KEY) ?? '[]') as RejectedClockEvent[]
  } catch {
    return []
  }
}

export function clearRejectedEvents() {
  try {
    localStorage.removeItem(REJECTED_KEY)
  } catch {
    return
  }
}

function rememberRejected(event: RejectedClockEvent) {
  localStorage.setItem(REJECTED_KEY, JSON.stringify([...getRejectedEvents(), event]))
}

function isPermanentRejection(status: number | undefined): boolean {
  return status === 400 || status === 404 || status === 409 || status === 422
}

async function alreadyStored(clientEventId: string): Promise<boolean> {
  const events = await apiFetch<ClockEvent[]>('/clock/events?limit=200')
  return events.some((e) => e.client_event_id === clientEventId)
}

let flushPromise: Promise<{ sent: number; remaining: number }> | null = null

export function flushClockEventQueue(): Promise<{ sent: number; remaining: number }> {
  flushPromise ??= flushQueue().finally(() => {
    flushPromise = null
  })
  return flushPromise
}

async function flushQueue(): Promise<{ sent: number; remaining: number }> {
  const db = await getDb()
  if (!db) return { sent: 0, remaining: 0 }

  let sent = 0
  const items = await db.getAllFromIndex('clock_event_queue', 'by-created')

  for (const item of items) {
    try {
      await apiFetch('/clock/events', { method: 'POST', body: item.payload })
      sent += 1
    } catch (e) {
      const { status, message } = e as { status?: number; message?: string }
      if (!isPermanentRejection(status)) break
      try {
        if (await alreadyStored(item.id)) sent += 1
        else rememberRejected({ type: item.payload.type, ts_utc: item.payload.ts_utc, message: message ?? '' })
      } catch {
        break
      }
    }
    await db.delete('clock_event_queue', item.id)
  }

  const remaining = await db.count('clock_event_queue')
  await emitCount()
  return { sent, remaining }
}

export function installAutoFlush() {
  const onOnline = () => {
    flushClockEventQueue().catch(() => undefined)
  }

  window.addEventListener('online', onOnline)
  flushClockEventQueue().catch(() => undefined)

  return () => {
    window.removeEventListener('online', onOnline)
  }
}
