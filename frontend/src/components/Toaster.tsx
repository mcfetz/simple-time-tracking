import { AnimatePresence, motion } from 'motion/react'
import { useSyncExternalStore } from 'react'
import { BOUNCE } from '../lib/motion'
import { getToast, subscribeToast } from '../lib/toast'

export function Toaster() {
  const toast = useSyncExternalStore(subscribeToast, getToast)
  return (
    <div role="status">
      <AnimatePresence mode="wait">
        {toast ? (
          <motion.div
            key={toast.id}
            className="toast"
            initial={{ opacity: 0, y: -24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: BOUNCE }}
            exit={{ opacity: 0, y: -12, transition: { duration: 0.16 } }}
          >
            {toast.text}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
