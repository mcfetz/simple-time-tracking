import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { deleteDayNote, upsertDayNote } from '../lib/notes'
import { errorMessage, invalidate } from '../lib/resource'

type NoteEditorProps = {
  date: string
  label: string
  initial: string
  onDone: () => void
}

export function NoteEditor({ date, label, initial, onDone }: NoteEditorProps) {
  const { t } = useI18n()
  const [value, setValue] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const latest = useRef(initial)
  const stored = useRef(initial)
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<Promise<void>>(Promise.resolve())

  function save(): Promise<void> {
    window.clearTimeout(timer.current)
    pending.current = pending.current
      .catch(() => undefined)
      .then(async () => {
        const content = latest.current
        if (content.trim() === stored.current.trim()) return
        if (content.trim()) await upsertDayNote(date, content)
        else await deleteDayNote(date)
        stored.current = content
        await invalidate(`/notes/${date}`, '/reports')
      })
    return pending.current
  }

  useEffect(
    () => () => {
      save().catch(() => undefined)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  async function finish() {
    setError(null)
    setSaving(true)
    try {
      await save()
      onDone()
    } catch (e) {
      setError(t(errorMessage(e, 'errors.generic')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="form">
      <textarea
        className="input"
        aria-label={label}
        placeholder={t('today.notePlaceholder')}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          latest.current = e.target.value
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => {
            save().catch((err) => setError(t(errorMessage(err, 'errors.generic'))))
          }, 800)
        }}
      />
      {error ? (
        <p className="message error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="button" className="button main block" disabled={saving} onClick={() => void finish()}>
        {t('common.done')}
      </button>
    </div>
  )
}
