import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { IconBack, IconForward } from '../components/icons'
import { PageHead } from '../components/PageHead'
import { MonthlyBalanceChart } from '../components/reports/MonthlyBalanceChart'
import { WeekChart } from '../components/reports/WeekChart'
import { Segmented } from '../components/Segmented'
import { useAuth } from '../lib/auth'
import { balance } from '../lib/day'
import { useI18n } from '../lib/i18n'
import { GLIDE } from '../lib/motion'
import { useResource } from '../lib/resource'
import { clockDuration, dateIn, formatDate, formatDayRange, formatMonth, shiftDays, shiftMonth, signed, weekStart } from '../lib/time'
import type { DailyStatusResponse, MonthReport, MonthlyBalancesResponse, ReportDay, WeekReport } from '../lib/types'
import { useNow } from '../lib/useNow'
import './reports.css'

type Period = 'week' | 'month'

export function ReportsPage() {
  const auth = useAuth()
  const { t, lang } = useI18n()
  const timezone = auth.state.status === 'authenticated' ? auth.state.user.timezone : 'UTC'
  const now = useNow(60_000)
  const today = dateIn(timezone, now)
  const currentWeek = weekStart(today)
  const currentMonth = today.slice(0, 7)
  const [period, setPeriod] = useState<Period>('week')
  const [week, setWeek] = useState(currentWeek)
  const [month, setMonth] = useState(currentMonth)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [direction, setDirection] = useState(0)
  const status = useResource<DailyStatusResponse>('/dashboard/today')
  const alltime = useResource<MonthReport>('/reports/alltime')
  const weekReport = useResource<WeekReport>(`/reports/week?start=${week}`)
  const monthReport = useResource<MonthReport>(`/reports/month?month=${month}`)
  const monthly = useResource<MonthlyBalancesResponse>('/reports/monthly-balances')
  const target = status.data?.target_minutes ?? 0
  const alltimeBalance = alltime.data && status.data
    ? balance(alltime.data.days, {
        todayLocal: today,
        startLocal: status.data.overtime_start_date,
        targetMinutes: status.data.target_minutes,
      }).balance
    : null
  const days = weekReport.data?.days ?? []
  const fallbackDay = days.find((day) => day.date_local === today) ?? [...days].reverse().find((day) => day.worked_minutes > 0) ?? days.at(-1)
  const day = days.find((item) => item.date_local === selectedDay) ?? fallbackDay
  const computedMonth = monthReport.data && status.data
    ? balance(monthReport.data.days, {
        todayLocal: today,
        startLocal: status.data.overtime_start_date,
        targetMinutes: status.data.target_minutes,
      })
    : null

  function changePeriod(next: Period) {
    setDirection(next === 'month' ? 1 : -1)
    setPeriod(next)
  }

  function move(delta: number) {
    setDirection(delta)
    if (period === 'week') setWeek((value) => shiftDays(value, delta * 7))
    else setMonth((value) => shiftMonth(value, delta))
  }

  const periodLabel = period === 'week'
    ? formatDayRange(week, shiftDays(week, 6), lang)
    : formatMonth(month, lang)
  const nextDisabled = period === 'week' ? shiftDays(week, 7) > currentWeek : shiftMonth(month, 1) > currentMonth

  return (
    <div className="page reports">
      <PageHead title={t('nav.reports')} />

      <section className="reportBalance">
        <span>{t('reports.totalBalance')}</span>
        <strong className="num">{alltimeBalance === null ? '\u00a0' : signed(alltimeBalance)}</strong>
      </section>

      <section className="reportPeriod">
        <Segmented
          label={t('reports.periodType')}
          value={period}
          options={[
            { value: 'week', label: t('reports.week') },
            { value: 'month', label: t('reports.month') },
          ]}
          onChange={changePeriod}
        />
        <div className="periodNav">
          <button type="button" className="iconButton" aria-label={t('reports.previous')} onClick={() => move(-1)}>
            <IconBack />
          </button>
          <strong>{periodLabel}</strong>
          <button type="button" className="iconButton" aria-label={t('reports.next')} disabled={nextDisabled} onClick={() => move(1)}>
            <IconForward />
          </button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${period}-${period === 'week' ? week : month}`}
            className="periodContent"
            initial={{ opacity: 0, x: direction * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -18 }}
            transition={GLIDE}
          >
            {period === 'week' ? (
              <WeekReportContent
                report={weekReport.data}
                error={weekReport.error}
                target={target}
                day={day}
                onSelect={setSelectedDay}
                onRetry={() => void weekReport.reload()}
              />
            ) : (
              <MonthReportContent report={monthReport.data} computed={computedMonth} error={monthReport.error} onRetry={() => void monthReport.reload()} />
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      <section className="section reportHistory">
        <h2>{t('reports.last12Months')}</h2>
        {monthly.error ? (
          <LoadError message={monthly.error} onRetry={() => void monthly.reload()} />
        ) : monthly.data ? (
          <MonthlyBalanceChart points={monthly.data.points} />
        ) : (
          <div className="reportLoading" />
        )}
      </section>
    </div>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <div className="reportError">
      <p className="message error" role="alert">{t(message)}</p>
      <button type="button" className="textButton" onClick={onRetry}>{t('common.retry')}</button>
    </div>
  )
}

function WeekReportContent({
  report,
  error,
  target,
  day,
  onSelect,
  onRetry,
}: {
  report: WeekReport | undefined
  error: string | undefined
  target: number
  day: ReportDay | undefined
  onSelect: (date: string) => void
  onRetry: () => void
}) {
  const { t, lang } = useI18n()
  if (error) return <LoadError message={error} onRetry={onRetry} />
  if (!report || !day) return <div className="reportLoading" />
  const warnings = [
    !day.break_compliant_total && day.required_break_minutes > 0 ? t('reports.warningBreak') : null,
    day.max_daily_work_exceeded ? t('reports.warningOver10h') : null,
    day.rest_period_violation ? t('reports.warningRest11h') : null,
  ].filter((value): value is string => value !== null)
  return (
    <>
      <WeekChart days={report.days} targetMinutes={target} selected={day.date_local} onSelect={onSelect} />
      <div className="dayDetails">
        <strong>{formatDate(day.date_local, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
        {day.absence ? (
          <span>{day.absence.reason.name}</span>
        ) : (
          <>
            <span>{t('reports.worked')} <span className="num">{clockDuration(day.worked_minutes)}</span></span>
            <span>{t('reports.break')} <span className="num">{clockDuration(day.break_minutes)}</span></span>
          </>
        )}
      </div>
      {warnings.length > 0 ? <div className="reportWarnings">{warnings.map((warning) => <p key={warning}>{warning}</p>)}</div> : null}
      <div className="rows reportRows">
        <div className="row"><span>{t('reports.weekWorked')}</span><strong className="num">{clockDuration(report.total_worked_minutes)}</strong></div>
        <div className="row"><span>{t('reports.weekBreak')}</span><strong className="num">{clockDuration(report.total_break_minutes)}</strong></div>
      </div>
    </>
  )
}

function MonthReportContent({
  report,
  computed,
  error,
  onRetry,
}: {
  report: MonthReport | undefined
  computed: ReturnType<typeof balance> | null
  error: string | undefined
  onRetry: () => void
}) {
  const { t } = useI18n()
  if (error) return <LoadError message={error} onRetry={onRetry} />
  if (!report || !computed) return <div className="reportLoading" />
  const ratio = Math.round(report.home_office_ratio * 100)
  const target = Math.round(report.home_office_target_ratio * 100)
  return (
    <div className="rows reportRows monthRows">
      <div className="row"><span>{t('reports.expected')}</span><strong className="num">{clockDuration(computed.expected)}</strong></div>
      <div className="row"><span>{t('reports.worked')}</span><strong className="num">{clockDuration(computed.worked)}</strong></div>
      <div className="row"><span>{t('reports.balance')}</span><strong className="num">{signed(computed.balance)}</strong></div>
      <div className="row homeOfficeRow">
        <span>{t('reports.homeOffice')}</span>
        <span>
          <strong>{t('reports.homeDays', { home: report.home_office_days, days: report.worked_days })}</strong>
          <small>{t('reports.homePercent', { percent: ratio, target })}</small>
          <span className="ratioBar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, ratio)}%` }} />
            <i style={{ left: `${Math.min(100, target)}%` }} />
          </span>
        </span>
      </div>
    </div>
  )
}
