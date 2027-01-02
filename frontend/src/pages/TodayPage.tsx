import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import './today.css'
import { IconHome, IconOffice } from '../components/icons'
import { NoteEditor } from '../components/NoteEditor'
import { PageHead } from '../components/PageHead'
import { Ring, RollingTime } from '../components/Ring'
import { Sheet } from '../components/Sheet'
import { SwapText } from '../components/SwapText'
import { useAuth } from '../lib/auth'
import { balance, finishTime, type DayModel } from '../lib/day'
import { useI18n } from '../lib/i18n'
import { BOUNCE } from '../lib/motion'
import { errorMessage } from '../lib/resource'
import { clockDuration, dateIn, formatDate, longDuration, signed, timeIn } from '../lib/time'
import { toast } from '../lib/toast'
import type { CreateClockEventRequest } from '../lib/types'
import { useToday } from '../lib/useToday'

type Action = {
  id: string
  label: ReactNode
  main: boolean
  type: CreateClockEventRequest['type']
  location?: 'HOME' | 'OFFICE'
}

function Timeline({ day, endMs, timezone }: { day: DayModel; endMs: number; timezone: string }) {
  const { t } = useI18n()
  if (day.firstMs === null) {
    return (
      <div className="timeline">
        <div className="track" />
        <div className="marks">
          <span>{t('today.noEntries')}</span>
        </div>
      </div>
    )
  }

  const start = day.firstMs
  const span = Math.max(1, endMs - start)
  const percent = (ms: number) => ((ms - start) / span) * 100
  const lastBreak = day.segments.filter((s) => s.kind !== 'work').at(-1)
  const breakCenter = lastBreak ? Math.min(72, Math.max(28, percent((lastBreak.from + lastBreak.to) / 2))) : 0

  return (
    <div className="timeline" role="group" aria-label={t('today.timeline')}>
      <div className="track">
        {day.segments
          .filter((s) => s.kind !== 'gap')
          .map((s) => (
            <span
              key={s.from}
              className={s.kind}
              style={{ left: `${percent(s.from)}%`, width: `${percent(s.to) - percent(s.from)}%` }}
            />
          ))}
      </div>
      <div className="marks">
        <span>{timeIn(timezone, start)}</span>
        {lastBreak ? (
          <span className="center" style={{ left: `${breakCenter}%` }}>
            {t('today.breakTotal', { time: longDuration(day.breakSeconds / 60) })}
          </span>
        ) : null}
        <span className="end">{timeIn(timezone, endMs)}</span>
      </div>
    </div>
  )
}

export function TodayPage() {
  const auth = useAuth()
  const { t, lang } = useI18n()
  const timezone = auth.state.status === 'authenticated' ? auth.state.user.timezone : 'UTC'
  const today = useToday(timezone)
  const { day, now, date, status } = today
  const [noteOpen, setNoteOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const weekday = formatDate(date, lang, { weekday: 'long' })
  const dayLabel = formatDate(date, lang, { day: 'numeric', month: 'long' })

  if (!today.ready || today.targetMinutes === undefined) {
    return (
      <div className="page today">
        <PageHead title={weekday} subtitle={dayLabel} />
        <div className="todayHero">
          {today.error ? (
            <>
              <p className="message">{t(today.error)}</p>
              <button type="button" className="button" onClick={() => void today.reload()}>
                {t('common.retry')}
              </button>
            </>
          ) : (
            <Ring state="OFF" progress={0}>
              <span className="srOnly">{t('common.loading')}</span>
            </Ring>
          )}
        </div>
      </div>
    )
  }

  const target = today.targetMinutes
  const started = day.firstMs !== null
  const absence = status?.absence ?? null
  const finish = finishTime(day, target, now)
  const reached = started && finish === null
  const finishToday = finish !== null && dateIn(timezone, finish) === date
  const timelineEnd = day.state === 'OFF' ? (day.lastMs ?? now) : Math.max(now, finishToday ? finish : now)

  const place = !started
    ? t('today.notIn')
    : day.state === 'BREAK'
      ? t('today.break')
      : day.state === 'OFF'
        ? t('today.out')
        : t(day.location === 'HOME' ? 'common.home' : 'common.office')

  const headline = !started
    ? t('today.where')
    : day.state === 'OFF'
      ? t('today.worked', { time: timeIn(timezone, day.lastMs ?? now) })
      : reached
        ? t('today.reached')
        : finishToday
          ? t('today.finish', { time: timeIn(timezone, finish) })
          : t('today.finishTomorrow')

  const actions: [Action, Action] =
    day.state === 'WORKING'
      ? [
          { id: 'pause', label: t('today.pause'), main: false, type: 'BREAK_START' },
          { id: 'leave', label: t('today.leave'), main: true, type: 'GO' },
        ]
      : day.state === 'BREAK'
        ? [
            { id: 'resume', label: t('today.resume'), main: true, type: 'BREAK_END' },
            { id: 'leave', label: t('today.leave'), main: false, type: 'GO' },
          ]
        : [
            {
              id: 'office',
              label: (
                <>
                  <IconOffice />
                  {t('common.office')}
                </>
              ),
              main: true,
              type: 'COME',
              location: 'OFFICE',
            },
            {
              id: 'home',
              label: (
                <>
                  <IconHome />
                  {t('common.home')}
                </>
              ),
              main: false,
              type: 'COME',
              location: 'HOME',
            },
          ]

  async function press(action: Action) {
    if (busy) return
    setBusy(true)
    try {
      const result = await today.book(action.type, action.location)
      if (result.queued) toast(t('today.savedOffline'))
      else if (result.withoutLocation) toast(t('today.noLocation'))
    } catch (e) {
      toast(t(errorMessage(e, 'errors.generic')))
    } finally {
      window.setTimeout(() => setBusy(false), 450)
    }
  }

  const monthBalance = today.month
    ? balance(today.month.days, { todayLocal: date, startLocal: status?.overtime_start_date, targetMinutes: target }).balance
    : null

  const notices: string[] = []
  if (day.missingBreakSeconds > 0) {
    notices.push(t('today.missingBreak', { time: longDuration(Math.ceil(day.missingBreakSeconds / 60)) }))
  }
  if (day.workedSeconds > 10 * 3600) notices.push(t('today.over10h'))
  if (status?.rest_period_violation) notices.push(t('today.rest11h'))
  if (!today.online) notices.push(t('today.offline'))

  return (
    <div className="page today">
      <PageHead title={weekday} subtitle={dayLabel} />

      <div className="todayHero">
        {absence ? (
          <>
            <Ring state="AWAY" progress={1}>
              <span className="ringAway">{absence.reason.name}</span>
            </Ring>
            <div className="todayEnd">
              {absence.end_date > date
                ? t('today.absent', { date: formatDate(absence.end_date, lang, { day: 'numeric', month: 'long' }) })
                : t('today.absentToday')}
            </div>
          </>
        ) : (
          <>
            <Ring state={day.state} progress={target > 0 ? day.workedSeconds / (target * 60) : 1}>
              <SwapText id={place}>{place}</SwapText>
              <RollingTime seconds={day.workedSeconds} />
              <span>{t('today.ofTarget', { time: clockDuration(target) })}</span>
            </Ring>
            <div className="todayEnd">
              <SwapText id={headline}>{headline}</SwapText>
            </div>
          </>
        )}
      </div>

      {notices.length > 0 || today.queuedCount > 0 || today.rejected.length > 0 ? (
        <div className="notices">
          {notices.map((notice) => (
            <p key={notice}>{notice}</p>
          ))}
          {today.queuedCount > 0 ? (
            <p>
              {t('today.queued', { count: today.queuedCount })}
              {today.online ? (
                <button type="button" onClick={() => void today.sync()}>
                  {t('today.sync')}
                </button>
              ) : null}
            </p>
          ) : null}
          {today.rejected.map((event) => (
            <p key={event.ts_utc}>
              {t('today.rejected', {
                event: t(`event.${event.type}`),
                time: timeIn(timezone, Date.parse(event.ts_utc)),
                reason: t(event.message),
              })}
            </p>
          ))}
          {today.rejected.length > 0 ? (
            <p>
              <button type="button" onClick={today.dismissRejected}>
                {t('common.close')}
              </button>
            </p>
          ) : null}
        </div>
      ) : null}

      {absence ? null : <Timeline day={day} endMs={timelineEnd} timezone={timezone} />}

      <div className="todayRows rows">
        <button type="button" className="row" disabled={!today.noteLoaded} onClick={() => setNoteOpen(true)}>
          <span>{t('today.note')}</span>
          <span className="ellipsis">{today.noteLoaded ? today.note?.content.trim() || t('common.add') : ''}</span>
        </button>
        <div className="row">
          <span>{t('today.balance', { month: formatDate(date, lang, { month: 'long' }) })}</span>
          <span>{monthBalance === null ? null : <strong className="num">{signed(monthBalance)}</strong>}</span>
        </div>
      </div>

      {absence ? null : (
        <div className="todayActions">
          {actions.map((action, slot) => (
            <motion.button
              key={slot}
              type="button"
              className={`button${action.main ? ' main' : ''}`}
              aria-disabled={busy}
              initial={false}
              animate={{ flexGrow: action.main && day.state !== 'OFF' ? 1.7 : 1 }}
              whileTap={{ scale: 0.955 }}
              transition={BOUNCE}
              onClick={() => void press(action)}
            >
              <SwapText id={action.id}>{action.label}</SwapText>
            </motion.button>
          ))}
        </div>
      )}

      <Sheet open={noteOpen} title={t('today.noteTitle')} onClose={() => setNoteOpen(false)}>
        <NoteEditor
          date={date}
          label={t('today.noteTitle')}
          initial={today.note?.content ?? ''}
          onDone={() => setNoteOpen(false)}
        />
      </Sheet>
    </div>
  )
}
