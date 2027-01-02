import { useState, type FormEvent } from 'react'
import { ConfirmButton } from '../ConfirmButton'
import { Segmented } from '../Segmented'
import { apiFetch } from '../../lib/api'
import { useI18n } from '../../lib/i18n'
import { errorMessage, invalidate } from '../../lib/resource'
import { dateIn, timeIn, zonedToUtcMs } from '../../lib/time'
import type { ClockEvent } from '../../lib/types'

type EntryFormProps = {
  date: string
  defaultTime: string
  event: ClockEvent | null
  timezone: string
  onDone: () => void
}

export function EntryForm({ date, defaultTime, event, timezone, onDone }: EntryFormProps) {
  const { t } = useI18n()
  const originalDate = event ? dateIn(timezone, Date.parse(event.ts_utc)) : date
  const originalTime = event ? timeIn(timezone, Date.parse(event.ts_utc)) : defaultTime
  const [dateValue, setDateValue] = useState(originalDate)
  const [timeValue, setTimeValue] = useState(originalTime)
  const [type, setType] = useState<ClockEvent['type']>(event?.type ?? 'COME')
  const [location, setLocation] = useState<'HOME' | 'OFFICE'>(event?.location ?? 'OFFICE')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const converted = zonedToUtcMs(dateValue, timeValue, timezone)
    if (converted === null) {
      setError(t('calendar.invalidDateTime'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const unchanged = event && dateValue === originalDate && timeValue === originalTime
      const tsUtc = unchanged ? event.ts_utc : new Date(converted).toISOString()
      const body = { type, ts_utc: tsUtc, location: type === 'COME' ? location : null }
      if (event) await apiFetch<ClockEvent>(`/clock/events/${event.id}`, { method: 'PUT', body })
      else await apiFetch<ClockEvent>('/clock/events', { method: 'POST', body: type === 'COME' ? body : { type, ts_utc: tsUtc } })
      await invalidate('/clock/events', '/reports', '/dashboard/today')
      onDone()
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!event) return
    setBusy(true)
    setError(null)
    try {
      await apiFetch<void>(`/clock/events/${event.id}`, { method: 'DELETE' })
      await invalidate('/clock/events', '/reports', '/dashboard/today')
      onDone()
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)}>
      <label className="field">
        <span>{t('calendar.type')}</span>
        <select className="input" value={type} onChange={(e) => setType(e.target.value as ClockEvent['type'])}>
          <option value="COME">{t('event.COME')}</option>
          <option value="GO">{t('event.GO')}</option>
          <option value="BREAK_START">{t('event.BREAK_START')}</option>
          <option value="BREAK_END">{t('event.BREAK_END')}</option>
        </select>
      </label>
      <div className="pair">
        <label className="field">
          <span>{t('calendar.date')}</span>
          <input className="input" type="date" required value={dateValue} onChange={(e) => setDateValue(e.target.value)} />
        </label>
        <label className="field">
          <span>{t('calendar.time')}</span>
          <input className="input" type="time" step={60} required value={timeValue} onChange={(e) => setTimeValue(e.target.value)} />
        </label>
      </div>
      {type === 'COME' ? (
        <Segmented
          label={t('calendar.location')}
          value={location}
          options={[
            { value: 'OFFICE', label: t('common.office') },
            { value: 'HOME', label: t('common.home') },
          ]}
          onChange={setLocation}
        />
      ) : null}
      {error ? <p className="message error" role="alert">{error}</p> : null}
      <button type="submit" className="button main block" disabled={busy}>{t('common.save')}</button>
      {event ? <ConfirmButton label={t('calendar.deleteEntry')} disabled={busy} onConfirm={() => void remove()} /> : null}
    </form>
  )
}
