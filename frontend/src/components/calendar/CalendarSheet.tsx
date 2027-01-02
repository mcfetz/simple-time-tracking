import { useState } from 'react'
import { NoteEditor } from '../NoteEditor'
import { Sheet } from '../Sheet'
import { AbsenceForm } from './AbsenceForm'
import { EntryForm } from './EntryForm'
import { useI18n } from '../../lib/i18n'
import { useResource } from '../../lib/resource'
import { clockDuration, dateIn, formatDate, formatDayRange, shiftDays, timeIn } from '../../lib/time'
import type { Absence, ClockEvent, DayNote, ReportDay } from '../../lib/types'

type Mode = 'overview' | 'entry' | 'note' | 'absence'

type CalendarSheetProps = {
  open: boolean
  date: string
  day: ReportDay | undefined
  absence: Absence | null
  timezone: string
  today: string
  dayContext: boolean
  onClose: () => void
}

export function CalendarSheet({ open, date, day, absence, timezone, today, dayContext, onClose }: CalendarSheetProps) {
  const { t, lang } = useI18n()
  const [mode, setMode] = useState<Mode>(dayContext ? 'overview' : 'absence')
  const [event, setEvent] = useState<ClockEvent | null>(null)
  const [defaultTime, setDefaultTime] = useState('08:00')
  const [managingReasons, setManagingReasons] = useState(false)
  const eventsPath = dayContext ? `/clock/events?start_local=${date}&end_local_exclusive=${shiftDays(date, 1)}` : null
  const events = useResource<ClockEvent[]>(eventsPath)
  const note = useResource<DayNote | null>(dayContext ? `/notes/${date}` : null)
  const latest = useResource<ClockEvent[]>(dayContext ? '/clock/events?limit=1' : null)
  const sortedEvents = [...(events.data ?? [])].sort((a, b) => Date.parse(a.ts_utc) - Date.parse(b.ts_utc))
  const activeAbsence = day?.absence ?? absence
  const fullDate = formatDate(date, lang, { day: 'numeric', month: 'long' })
  const dayTitle = t('calendar.dayTitle', {
    weekday: formatDate(date, lang, { weekday: 'long' }),
    date: fullDate,
  })
  const title = managingReasons
    ? t('calendar.manageReasonsTitle')
    : mode === 'entry'
      ? t(event ? 'calendar.editEntry' : 'calendar.newEntry')
      : mode === 'note'
        ? t('calendar.noteTitle')
        : mode === 'absence'
          ? t(activeAbsence ? 'calendar.editAbsence' : 'calendar.newAbsence')
          : dayTitle

  function back() {
    if (managingReasons) {
      setManagingReasons(false)
      return
    }
    setMode('overview')
  }

  function addEntry() {
    setEvent(null)
    setDefaultTime(date === today ? timeIn(timezone, Date.now()) : '08:00')
    setMode('entry')
  }

  const latestDate = latest.data?.[0] ? dateIn(timezone, Date.parse(latest.data[0].ts_utc)) : null
  const canAddEntry = latest.data !== undefined && date <= today && date >= shiftDays(today, -7) && (!latestDate || date >= latestDate)
  const entryRestricted = latest.data !== undefined && date <= today && !canAddEntry
  const canAddAbsence = events.data !== undefined && sortedEvents.length === 0 && !activeAbsence
  const onBack = managingReasons || (dayContext && mode !== 'overview') ? back : undefined

  return (
    <Sheet open={open} title={title} onClose={onClose} onBack={onBack}>
      {mode === 'overview' ? (
        <DayOverview
          date={date}
          day={day}
          absence={activeAbsence}
          events={sortedEvents}
          note={note.data}
          timezone={timezone}
          today={today}
          loadingError={events.error ?? latest.error ?? note.error}
          canAddEntry={canAddEntry}
          entryRestricted={entryRestricted}
          canAddAbsence={canAddAbsence}
          onEntry={(next) => {
            setEvent(next)
            setDefaultTime(timeIn(timezone, Date.parse(next.ts_utc)))
            setMode('entry')
          }}
          onNote={() => setMode('note')}
          onAbsence={() => setMode('absence')}
          onAddEntry={addEntry}
        />
      ) : mode === 'entry' ? (
        <EntryForm key={event?.id ?? 'new'} date={date} defaultTime={defaultTime} event={event} timezone={timezone} onDone={() => setMode('overview')} />
      ) : mode === 'note' ? (
        <NoteEditor date={date} label={t('calendar.noteTitle')} initial={note.data?.content ?? ''} onDone={() => setMode('overview')} />
      ) : (
        <AbsenceForm
          date={date}
          absence={activeAbsence}
          managing={managingReasons}
          onManagingChange={setManagingReasons}
          onDone={() => {
            if (dayContext) setMode('overview')
            else onClose()
          }}
        />
      )}
    </Sheet>
  )
}

type DayOverviewProps = {
  date: string
  day: ReportDay | undefined
  absence: Absence | null
  events: ClockEvent[]
  note: DayNote | null | undefined
  timezone: string
  today: string
  loadingError: string | undefined
  canAddEntry: boolean
  entryRestricted: boolean
  canAddAbsence: boolean
  onEntry: (event: ClockEvent) => void
  onNote: () => void
  onAbsence: () => void
  onAddEntry: () => void
}

function DayOverview(props: DayOverviewProps) {
  const { t, lang } = useI18n()
  const warnings: string[] = []
  if (props.day && props.day.worked_minutes > 0 && !props.day.break_compliant_total) warnings.push(t('calendar.shortBreak'))
  if (props.day?.max_daily_work_exceeded) warnings.push(t('calendar.over10h'))
  if (props.day?.rest_period_violation) warnings.push(t('calendar.rest11h'))
  if (props.day?.has_open_interval && props.date < props.today) warnings.push(t('calendar.notClockedOut'))

  return (
    <div className="dayOverview">
      <div className="dayWorked">
        <strong className="num">{clockDuration(props.day?.worked_minutes ?? 0)}</strong>
        <span className="muted">{t('calendar.break', { time: clockDuration(props.day?.break_minutes ?? 0) })}</span>
      </div>
      {warnings.length > 0 ? <div className="dayWarnings">{warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
      {props.loadingError ? <p className="message error" role="alert">{t(props.loadingError)}</p> : null}
      <div className="rows dayRows">
        {props.events.map((event) => (
          <button type="button" className="row" key={event.id} onClick={() => props.onEntry(event)}>
            <span className="eventMain">
              <span className="num">{timeIn(props.timezone, Date.parse(event.ts_utc))}</span>
              <span>{t(`event.${event.type}`)}</span>
            </span>
            <span>
              {event.location ? t(event.location === 'HOME' ? 'common.home' : 'common.office') : null}
              {event.source === 'webhook' ? <small>{t('calendar.webhook')}</small> : null}
            </span>
          </button>
        ))}
        <button type="button" className="row" disabled={props.note === undefined} onClick={props.onNote}>
          <span>{t('calendar.note')}</span>
          <span className="ellipsis">{props.note === undefined ? '' : props.note?.content.trim() || t('common.add')}</span>
        </button>
        {props.absence ? (
          <button type="button" className="row" onClick={props.onAbsence}>
            <span>{props.absence.reason.name}</span>
            <span>{formatDayRange(props.absence.start_date, props.absence.end_date, lang)}</span>
          </button>
        ) : null}
      </div>
      <div className="dayActions">
        {!props.absence && props.canAddEntry ? (
          <button type="button" className="button main block" onClick={props.onAddEntry}>{t('calendar.addEntry')}</button>
        ) : !props.absence && props.entryRestricted ? (
          <p className="muted small">{t('calendar.entryLimit')}</p>
        ) : null}
        {props.canAddAbsence ? <button type="button" className="button block" onClick={props.onAbsence}>{t('calendar.addAbsence')}</button> : null}
      </div>
    </div>
  )
}
