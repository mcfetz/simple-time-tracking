import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

const pad = (n: number) => String(n).padStart(2, '0')

function Digit({ value }: { value: string }) {
  return (
    <span className="digit">
      <span>{value}</span>
      <AnimatePresence initial={false}>
        <motion.span
          key={value}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Digits({ text }: { text: string }) {
  return [...text].map((digit, i) => <Digit key={text.length - i} value={digit} />)
}

export function RollingTime({ seconds }: { seconds: number }) {
  const hours = String(Math.floor(seconds / 3600))
  const minutes = pad(Math.floor(seconds / 60) % 60)
  return (
    <div className="ringTime" role="img" aria-label={`${hours}:${minutes}`}>
      <span aria-hidden="true">
        <Digits text={hours} />:<Digits text={minutes} />
      </span>
      <span className="ringSeconds" aria-hidden="true">
        <Digits text={pad(seconds % 60)} />
      </span>
    </div>
  )
}

type RingProps = {
  state: 'OFF' | 'WORKING' | 'BREAK' | 'AWAY'
  progress: number
  children: ReactNode
}

export function Ring({ state, progress, children }: RingProps) {
  const filled = Math.min(1, Math.max(0, progress))
  return (
    <div className="ring" data-state={state}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle className="ringDisc" cx="100" cy="100" r="94" />
        <motion.circle
          className="ringArc"
          cx="100"
          cy="100"
          r="94"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: filled, opacity: filled > 0 ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 60, damping: 13 }}
        />
      </svg>
      <div className="ringInner">{children}</div>
    </div>
  )
}
