import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { apiFetch, type ApiError } from './api'

type Entry = { data?: unknown; error?: string }

const PERSIST_KEY = 'stt_resources_v1'
const TODAY = '/dashboard/today'
const EMPTY: Entry = {}

const entries = new Map<string, Entry>(readPersisted())
const requests = new Map<string, number>()
const mounted = new Map<string, number>()
const listeners = new Set<() => void>()
let generation = 0

function readPersisted(): [string, Entry][] {
  try {
    const raw = localStorage.getItem(PERSIST_KEY)
    if (!raw) return []
    return Object.entries(JSON.parse(raw) as Record<string, unknown>).map(([path, data]) => [path, { data }])
  } catch {
    return []
  }
}

function persist() {
  const status = entries.get(TODAY)?.data as { date_local: string } | undefined
  if (!status) return
  const events = `/clock/events?start_local=${status.date_local}&`
  const keep = [...entries].filter(([path, entry]) => entry.data && (path === TODAY || path.startsWith(events)))
  try {
    localStorage.setItem(PERSIST_KEY, JSON.stringify(Object.fromEntries(keep.map(([path, entry]) => [path, entry.data]))))
  } catch {
    return
  }
}

function set(path: string, entry: Entry) {
  entries.set(path, entry)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function errorMessage(e: unknown, fallback: string): string {
  return (e as Partial<ApiError> | null)?.message || fallback
}

export function isNetworkError(e: unknown): boolean {
  return typeof (e as Partial<ApiError> | null)?.status !== 'number'
}

export async function loadResource(path: string): Promise<void> {
  const startedIn = generation
  const id = (requests.get(path) ?? 0) + 1
  requests.set(path, id)
  const isCurrent = () => startedIn === generation && requests.get(path) === id
  try {
    const data = await apiFetch<unknown>(path)
    if (!isCurrent()) return
    set(path, { data })
    persist()
  } catch (e) {
    if (isCurrent()) set(path, { ...entries.get(path), error: errorMessage(e, 'errors.generic') })
  }
}

export async function invalidate(...prefixes: string[]): Promise<void> {
  const matches = (path: string) => prefixes.some((p) => path.startsWith(p))
  for (const path of [...entries.keys()]) {
    if (matches(path) && !mounted.has(path)) entries.delete(path)
  }
  await Promise.all([...mounted.keys()].filter(matches).map(loadResource))
}

export function clearResources() {
  generation += 1
  entries.clear()
  try {
    localStorage.removeItem(PERSIST_KEY)
  } catch {
    return
  }
}

export function useResource<T>(path: string | null): { data: T | undefined; error: string | undefined; reload: () => Promise<void> } {
  const entry = useSyncExternalStore(subscribe, () => (path ? entries.get(path) : undefined) ?? EMPTY)

  useEffect(() => {
    if (!path) return
    mounted.set(path, (mounted.get(path) ?? 0) + 1)
    void loadResource(path)
    return () => {
      const left = (mounted.get(path) ?? 1) - 1
      if (left > 0) mounted.set(path, left)
      else mounted.delete(path)
    }
  }, [path])

  const reload = useCallback(async () => {
    if (path) await loadResource(path)
  }, [path])

  return { data: entry.data as T | undefined, error: entry.error, reload }
}
