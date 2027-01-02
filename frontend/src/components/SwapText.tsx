import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

export function SwapText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={id}
        className="swap"
        initial={{ opacity: 0, y: 9 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } }}
        exit={{ opacity: 0, y: -9, transition: { duration: 0.12 } }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  )
}
