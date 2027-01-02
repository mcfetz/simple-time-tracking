import { motion } from 'motion/react'
import { useState } from 'react'
import { useI18n } from '../../lib/i18n'
import { GLIDE } from '../../lib/motion'
import { formatDate, signed } from '../../lib/time'
import type { MonthlyBalancePoint } from '../../lib/types'

export function MonthlyBalanceChart({ points }: { points: MonthlyBalancePoint[] }) {
  const { t, lang } = useI18n()
  const visible = points.slice(-12)
  const [picked, setPicked] = useState<string | null>(null)
  const selected = visible.find((point) => point.month === picked) ?? visible.at(-1)
  const barMax = Math.max(1, ...visible.map((point) => Math.abs(point.balance_minutes)))
  const cumulative = visible.map((point) => point.cumulative_balance_minutes)
  const cumulativeMin = Math.min(0, ...cumulative)
  const cumulativeMax = Math.max(0, ...cumulative)
  const cumulativeSpan = Math.max(1, cumulativeMax - cumulativeMin)
  const line = visible
    .map((point, index) => {
      const x = ((index + 0.5) / visible.length) * 100
      const y = 96 - ((point.cumulative_balance_minutes - cumulativeMin) / cumulativeSpan) * 92
      return `${x},${y}`
    })
    .join(' ')

  if (!selected) return <p className="muted">{t('reports.noMonths')}</p>

  return (
    <div className="balanceChart">
      <div className="balanceSelection" aria-live="polite">
        <strong>{formatDate(`${selected.month}-01`, lang, { month: 'long', year: 'numeric' })}</strong>
        <span>
          {t('reports.monthlyBalance')} <span className="num">{signed(selected.balance_minutes)}</span>
        </span>
        <span>
          {t('reports.cumulativeBalance')} <span className="num">{signed(selected.cumulative_balance_minutes)}</span>
        </span>
      </div>
      <div className="balancePlot">
        <div className="balanceZero" />
        <svg className="balanceLine" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={line} />
        </svg>
        <div className="balanceColumns">
          {visible.map((point) => {
            const height = (Math.abs(point.balance_minutes) / barMax) * 46
            const positive = point.balance_minutes >= 0
            const month = formatDate(`${point.month}-01`, lang, { month: 'short' })
            return (
              <button
                key={point.month}
                type="button"
                className={point.month === selected.month ? 'selected' : ''}
                aria-pressed={point.month === selected.month}
                aria-label={t('reports.monthAria', {
                  month: formatDate(`${point.month}-01`, lang, { month: 'long', year: 'numeric' }),
                  balance: signed(point.balance_minutes),
                  cumulative: signed(point.cumulative_balance_minutes),
                })}
                onClick={() => setPicked(point.month)}
              >
                <span className="balanceArea">
                  <motion.span
                    className={`balanceBar ${positive ? 'positive' : 'negative'}`}
                    initial={{ height: 0 }}
                    animate={{ height: `${height}%` }}
                    transition={GLIDE}
                  />
                </span>
                <span className="balanceMonth">{month.slice(0, 1)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
