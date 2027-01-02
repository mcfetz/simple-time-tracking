import { AnimatePresence, motion } from 'motion/react'
import { useRef } from 'react'
import { GLIDE } from '../../lib/motion'
import { clockDuration, formatDate, isWeekend, shiftDays, weekdayIndex } from '../../lib/time'
import type { Lang } from '../../lib/i18n'
import type { ReportDay } from '../../lib/types'

type MonthGridProps = {
  month: string
  days: ReportDay[]
  targetMinutes: number
  today: string
  lang: Lang
  direction: number
  weekdays: string[]
  t: (key: string, values?: Record<string, string | number>) => string
  onSelect: (date: string) => void
  onNavigate: (direction: number) => void
}

export function MonthGrid(props: MonthGridProps) {
  const dragged = useRef(false)
  const first = `${props.month}-01`
  const start = shiftDays(first, -weekdayIndex(first))
  const byDate = new Map(props.days.map((day) => [day.date_local, day]))
  const cells = Array.from({ length: 42 }, (_, index) => shiftDays(start, index))

  return (
    <div className="calendarGridFrame">
      <div className="calendarWeekdays" aria-hidden="true">
        {props.weekdays.map((day) => <span key={day}>{day}</span>)}
      </div>
      <AnimatePresence initial={false} custom={props.direction} mode="popLayout">
        <motion.div
          key={props.month}
          className="calendarGrid"
          custom={props.direction}
          variants={{
            enter: (direction: number) => ({ x: `${direction * 35}%`, opacity: 0 }),
            center: { x: 0, opacity: 1 },
            exit: (direction: number) => ({ x: `${direction * -35}%`, opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={GLIDE}
          drag="x"
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.12}
          onPointerDownCapture={() => {
            dragged.current = false
          }}
          onDragStart={() => {
            dragged.current = true
          }}
          onClickCapture={(e) => {
            if (dragged.current) e.stopPropagation()
          }}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > 55 || Math.abs(info.velocity.x) > 450) {
              props.onNavigate(info.offset.x < 0 ? 1 : -1)
            }
          }}
        >
          {cells.map((date) => {
            if (date.slice(0, 7) !== props.month) return <span className="calendarEmpty" key={date} />
            const day = byDate.get(date)
            const absence = day?.absence
            const fullDate = formatDate(date, props.lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
            const label = absence
              ? props.t('calendar.absenceAria', { date: fullDate, reason: absence.reason.name })
              : day && date <= props.today
                ? props.t('calendar.workedAria', { date: fullDate, time: clockDuration(day.worked_minutes) })
                : props.t('calendar.dateAria', { date: fullDate })
            const progress = absence ? 1 : Math.min(1, (day?.worked_minutes ?? 0) / Math.max(1, props.targetMinutes))
            return (
              <button
                type="button"
                className={`calendarDay${isWeekend(date) ? ' weekend' : ''}`}
                key={date}
                aria-label={label}
                onClick={() => props.onSelect(date)}
              >
                <span className={`calendarNumber${date === props.today ? ' today' : ''}`}>{Number(date.slice(-2))}</span>
                <span className={`calendarBar${absence ? ' absence' : ''}`}>
                  {day && (absence || (date <= props.today && day.worked_minutes > 0)) ? (
                    <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: progress }} transition={GLIDE} />
                  ) : null}
                </span>
                {day?.has_note ? <span className="calendarNoteDot" /> : null}
              </button>
            )
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
