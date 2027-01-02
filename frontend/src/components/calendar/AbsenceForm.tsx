import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { ConfirmButton } from '../ConfirmButton'
import { apiFetch } from '../../lib/api'
import { useI18n } from '../../lib/i18n'
import { errorMessage, invalidate, useResource } from '../../lib/resource'
import type { Absence, AbsenceReason } from '../../lib/types'

type AbsenceFormProps = {
  date: string
  absence: Absence | null
  managing: boolean
  onManagingChange: (managing: boolean) => void
  onDone: (deleted: boolean) => void
}

export function AbsenceForm({ date, absence, managing, onManagingChange, onDone }: AbsenceFormProps) {
  const { t } = useI18n()
  const reasons = useResource<AbsenceReason[]>('/absences/reasons')
  const [start, setStart] = useState(absence?.start_date ?? date)
  const [end, setEnd] = useState(absence?.end_date ?? date)
  const [reasonId, setReasonId] = useState<number | null>(absence?.reason.id ?? null)
  const [newReason, setNewReason] = useState(false)
  const [newReasonName, setNewReasonName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function createReason() {
    const name = newReasonName.trim()
    if (!name) return
    setBusy(true)
    setError(null)
    try {
      const created = await apiFetch<AbsenceReason>('/absences/reasons', { method: 'POST', body: { name } })
      await invalidate('/absences/reasons')
      setReasonId(created.id)
      setNewReasonName('')
      setNewReason(false)
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (reasonId === null) return
    setBusy(true)
    setError(null)
    try {
      const body = { start_date: start, end_date: end, reason_id: reasonId }
      if (absence) await apiFetch<Absence>(`/absences/${absence.id}`, { method: 'PUT', body })
      else await apiFetch<Absence>('/absences', { method: 'POST', body })
      await invalidate('/absences', '/reports', '/dashboard/today')
      onDone(false)
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!absence) return
    setBusy(true)
    setError(null)
    try {
      await apiFetch<void>(`/absences/${absence.id}`, { method: 'DELETE' })
      await invalidate('/absences', '/reports', '/dashboard/today')
      onDone(true)
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
      setBusy(false)
    }
  }

  if (managing) {
    return (
      <ReasonManager
        reasons={reasons.data ?? []}
        busy={busy}
        error={error}
        setBusy={setBusy}
        setError={setError}
        onDeleted={(id) => {
          if (reasonId === id) setReasonId(null)
        }}
      />
    )
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)}>
      <div className="pair">
        <label className="field">
          <span>{t('calendar.start')}</span>
          <input className="input" type="date" required value={start} onChange={(e) => {
            const next = e.target.value
            setStart(next)
            if (next > end) setEnd(next)
          }} />
        </label>
        <label className="field">
          <span>{t('calendar.end')}</span>
          <input className="input" type="date" min={start} required value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      <fieldset className="reasonField">
        <legend>{t('calendar.reason')}</legend>
        <div className="choiceChips">
          {(reasons.data ?? []).map((reason) => (
            <button type="button" key={reason.id} aria-pressed={reason.id === reasonId} onClick={() => setReasonId(reason.id)}>
              {reason.name}
            </button>
          ))}
          <button type="button" aria-pressed={newReason} onClick={() => setNewReason(!newReason)}>{t('calendar.newReason')}</button>
        </div>
      </fieldset>
      {newReason ? (
        <div className="inlineReason">
          <input
            className="input"
            aria-label={t('calendar.reasonName')}
            value={newReasonName}
            onChange={(e) => setNewReasonName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void createReason()
              }
            }}
          />
          <button type="button" className="textButton" disabled={!newReasonName.trim() || busy} onClick={() => void createReason()}>
            {t('calendar.createReason')}
          </button>
        </div>
      ) : null}
      <button type="button" className="textButton manageReasons" onClick={() => onManagingChange(true)}>{t('calendar.manageReasons')}</button>
      {error || reasons.error ? <p className="message error" role="alert">{error ?? t(reasons.error ?? 'errors.generic')}</p> : null}
      <button type="submit" className="button main block" disabled={busy || reasonId === null}>{t('common.save')}</button>
      {absence ? <ConfirmButton label={t('calendar.deleteAbsence')} disabled={busy} onConfirm={() => void remove()} /> : null}
    </form>
  )
}

type ReasonManagerProps = {
  reasons: AbsenceReason[]
  busy: boolean
  error: string | null
  setBusy: (busy: boolean) => void
  setError: (error: string | null) => void
  onDeleted: (id: number) => void
}

function ReasonManager({ reasons, busy, error, setBusy, setError, onDeleted }: ReasonManagerProps) {
  const { t } = useI18n()

  async function rename(reason: AbsenceReason, name: string) {
    const clean = name.trim()
    if (!clean || clean === reason.name) return
    setBusy(true)
    setError(null)
    try {
      await apiFetch<AbsenceReason>(`/absences/reasons/${reason.id}`, { method: 'PUT', body: { name: clean } })
      await invalidate('/absences/reasons', '/absences')
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: number) {
    setBusy(true)
    setError(null)
    try {
      await apiFetch<void>(`/absences/reasons/${id}`, { method: 'DELETE' })
      await invalidate('/absences/reasons')
      onDeleted(id)
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
    } finally {
      setBusy(false)
    }
  }

  function submitOnEnter(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    e.currentTarget.blur()
  }

  return (
    <div className="form reasonManager">
      <div className="rows">
        {reasons.map((reason) => (
          <div className="row reasonRow" key={reason.id}>
            <input
              className="input"
              aria-label={t('calendar.reasonName')}
              defaultValue={reason.name}
              disabled={busy}
              onBlur={(e) => void rename(reason, e.target.value)}
              onKeyDown={submitOnEnter}
            />
            <ConfirmButton label={t('common.delete')} confirmLabel={t('calendar.deleteReason')} disabled={busy} onConfirm={() => void remove(reason.id)} />
          </div>
        ))}
      </div>
      {reasons.length === 0 ? <p className="muted">{t('calendar.noReasons')}</p> : null}
      {error ? <p className="message error" role="alert">{error}</p> : null}
    </div>
  )
}
