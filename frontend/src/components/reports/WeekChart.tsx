import { motion } from 'motion/react'
import { useI18n } from '../../lib/i18n'
import { GLIDE } from '../../lib/motion'
import { clockDuration, formatDate, isWeekend } from '../../lib/time'
import type { ReportDay } from '../../lib/types'

type WeekChartProps = {
  days: ReportDay[]
  targetMinutes: number
  selected: string
  onSelect: (date: string) => void
}

export function WeekChart({ days, targetMinutes, selected, onSelect }: WeekChartProps) {
  const { t, lang } = useI18n()
  const maximum = Math.max(targetMinutes, ...days.map((day) => day.worked_minutes), 1)
  const targetPosition = 100 - (targetMinutes / maximum) * 100

  return (
    <div className="weekChart" role="group" aria-label={t('reports.weekChart')}>
      {days.map((day) => {
        const height = ((day.absence ? Math.max(targetMinutes, day.worked_minutes) : day.worked_minutes) / maximum) * 100
        const hasTarget = targetMinutes > 0 && !day.absence && !isWeekend(day.date_local)
        const weekday = formatDate(day.date_local, lang, { weekday: 'short' })
        return (
          <button
            key={day.date_local}
            type="button"
            className={day.date_local === selected ? 'selected' : ''}
            aria-pressed={day.date_local === selected}
            aria-label={t(day.absence ? 'reports.dayAwayAria' : 'reports.dayAria', {
              day: formatDate(day.date_local, lang, { weekday: 'long', day: 'numeric', month: 'long' }),
              worked: clockDuration(day.worked_minutes),
              reason: day.absence?.reason.name ?? '',
            })}
            onClick={() => onSelect(day.date_local)}
          >
            <span className="weekBarArea">
              {hasTarget ? <span className="weekTarget" style={{ top: `${targetPosition}%` }} /> : null}
              <motion.span
                className={`weekBar${day.absence ? ' away' : ''}`}
                initial={{ height: 0 }}
                animate={{ height: `${height}%` }}
                transition={GLIDE}
              />
            </span>
            <span>{weekday.slice(0, 1)}</span>
          </button>
        )
      })}
    </div>
  )
}
