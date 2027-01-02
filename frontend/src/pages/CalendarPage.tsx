import { useState } from 'react'
import './calendar.css'
import { CalendarSheet } from '../components/calendar/CalendarSheet'
import { MonthGrid } from '../components/calendar/MonthGrid'
import { IconBack, IconForward } from '../components/icons'
import { PageHead } from '../components/PageHead'
import { useAuth } from '../lib/auth'
import { balance } from '../lib/day'
import { useI18n } from '../lib/i18n'
import { useResource } from '../lib/resource'
import { clockDuration, dateIn, formatDayRange, formatMonth, shiftMonth, signed } from '../lib/time'
import type { Absence, DailyStatusResponse, MonthReport } from '../lib/types'
import { useNow } from '../lib/useNow'

type SheetState = {
  id: number
  open: boolean
  date: string
  dayContext: boolean
  absenceId: number | null
}

export function CalendarPage() {
  const auth = useAuth()
  const { t, lang } = useI18n()
  const timezone = auth.state.status === 'authenticated' ? auth.state.user.timezone : 'UTC'
  const today = dateIn(timezone, useNow(60_000))
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [direction, setDirection] = useState(0)
  const [showOlder, setShowOlder] = useState(false)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const report = useResource<MonthReport>(`/reports/month?month=${month}`)
  const status = useResource<DailyStatusResponse>('/dashboard/today')
  const absences = useResource<Absence[]>('/absences')
  const target = status.data?.target_minutes ?? 0
  const monthDays = report.data?.days ?? []
  const totals = balance(monthDays, {
    todayLocal: today,
    startLocal: status.data?.overtime_start_date,
    targetMinutes: target,
  })
  const currentAbsences = [...(absences.data ?? [])]
    .filter((absence) => absence.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
  const olderAbsences = [...(absences.data ?? [])]
    .filter((absence) => absence.end_date < today)
    .sort((a, b) => b.end_date.localeCompare(a.end_date))
  const visibleAbsences = showOlder ? [...currentAbsences, ...olderAbsences] : currentAbsences
  const currentMonth = today.slice(0, 7)

  function navigate(delta: number) {
    setDirection(delta)
    setMonth((value) => shiftMonth(value, delta))
  }

  function showSheet(next: Omit<SheetState, 'id' | 'open'>) {
    setSheet((previous) => ({ ...next, id: (previous?.id ?? 0) + 1, open: true }))
  }

  function openDay(date: string) {
    const absence = (absences.data ?? []).find((item) => item.start_date <= date && item.end_date >= date)
    showSheet({ date, dayContext: true, absenceId: absence?.id ?? null })
  }

  function openAbsence(absence?: Absence) {
    showSheet({ date: absence?.start_date ?? today, dayContext: false, absenceId: absence?.id ?? null })
  }

  const selectedAbsence = sheet
    ? (absences.data ?? []).find((absence) => absence.id === sheet.absenceId) ?? null
    : null
  const selectedDay = sheet?.dayContext ? monthDays.find((day) => day.date_local === sheet.date) : undefined

  return (
    <div className="page calendarPage">
      <PageHead
        title={t('nav.calendar')}
        action={
          month !== currentMonth ? (
            <button
              type="button"
              className="textButton"
              onClick={() => {
                setDirection(month < currentMonth ? 1 : -1)
                setMonth(currentMonth)
              }}
            >
              {t('calendar.today')}
            </button>
          ) : null
        }
      />
      <div className="calendarNav">
        <button type="button" className="iconButton" aria-label={t('calendar.previousMonth')} onClick={() => navigate(-1)}>
          <IconBack />
        </button>
        <strong aria-live="polite">{formatMonth(month, lang)}</strong>
        <button type="button" className="iconButton" aria-label={t('calendar.nextMonth')} onClick={() => navigate(1)}>
          <IconForward />
        </button>
      </div>
      {report.error || status.error ? (
        <div className="calendarLoadError">
          <p className="message error" role="alert">{t(report.error ?? status.error ?? 'errors.generic')}</p>
          <button type="button" className="textButton" onClick={() => void Promise.all([report.reload(), status.reload()])}>{t('common.retry')}</button>
        </div>
      ) : null}
      <MonthGrid
        month={month}
        days={monthDays}
        targetMinutes={target}
        today={today}
        lang={lang}
        direction={direction}
        weekdays={t('calendar.weekdays').split(',')}
        t={t}
        onSelect={openDay}
        onNavigate={navigate}
      />
      <div className="calendarTotals rows">
        <div className="row">
          <span>{t('calendar.monthBalance')}</span>
          <strong className="num">{report.data && status.data ? signed(totals.balance) : ''}</strong>
        </div>
        <div className="row">
          <span>{t('calendar.worked')}</span>
          <strong className="num">{report.data ? clockDuration(report.data.total_worked_minutes) : ''}</strong>
        </div>
      </div>
      <section className="section absenceSection">
        <h2>{t('calendar.absences')}</h2>
        {absences.error ? <p className="message error" role="alert">{t(absences.error)}</p> : null}
        <div className="rows">
          {visibleAbsences.map((absence) => (
            <button type="button" className="row" key={absence.id} onClick={() => openAbsence(absence)}>
              <span className="ellipsis">{absence.reason.name}</span>
              <span className="num">{formatDayRange(absence.start_date, absence.end_date, lang)}</span>
            </button>
          ))}
        </div>
        {visibleAbsences.length === 0 ? <p className="muted calendarEmptyText">{t('calendar.noAbsences')}</p> : null}
        {!showOlder && olderAbsences.length > 0 ? (
          <button type="button" className="textButton olderButton" onClick={() => setShowOlder(true)}>{t('calendar.showOlder')}</button>
        ) : null}
        <button type="button" className="button main block addAbsence" onClick={() => openAbsence()}>{t('calendar.addAbsence')}</button>
      </section>
      {sheet ? (
        <CalendarSheet
          key={sheet.id}
          open={sheet.open}
          date={sheet.date}
          day={selectedDay}
          absence={selectedAbsence}
          timezone={timezone}
          today={today}
          dayContext={sheet.dayContext}
          onClose={() => setSheet({ ...sheet, open: false })}
        />
      ) : null}
    </div>
  )
}
