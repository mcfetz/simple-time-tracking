import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../lib/i18n'
import { SHEET } from '../lib/motion'
import { IconBack } from './icons'

type SheetProps = {
  open: boolean
  title: string
  onClose: () => void
  onBack?: () => void
  children: ReactNode
}

export function Sheet({ open, ...props }: SheetProps) {
  return <AnimatePresence>{open ? <SheetLayer {...props} /> : null}</AnimatePresence>
}

function SheetLayer({ title, onClose, onBack, children }: Omit<SheetProps, 'open'>) {
  const { t } = useI18n()
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  const [height, setHeight] = useState<number | 'auto'>('auto')
  const [keyboard, setKeyboard] = useState(0)

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (!el.open) el.showModal()
    panel.current?.focus({ preventScroll: true })
    return () => el.close()
  }, [])

  useEffect(() => {
    const el = content.current
    if (!el) return
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const measure = () => setKeyboard(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop))
    viewport.addEventListener('resize', measure)
    viewport.addEventListener('scroll', measure)
    return () => {
      viewport.removeEventListener('resize', measure)
      viewport.removeEventListener('scroll', measure)
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className="sheetLayer"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <motion.div
        className="scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        onClick={onClose}
      />
      <motion.div
        ref={panel}
        className="sheet"
        tabIndex={-1}
        style={{ bottom: keyboard }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={SHEET}
        drag="y"
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 500) onClose()
        }}
      >
        <div className="sheetGrab" onPointerDown={(e) => controls.start(e)}>
          <div className="sheetTitle">
            {onBack ? (
              <button
                type="button"
                className="iconButton"
                aria-label={t('common.back')}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onBack}
              >
                <IconBack />
              </button>
            ) : null}
            <h2 id={titleId}>{title}</h2>
          </div>
        </div>
        <motion.div className="sheetBody" initial={false} animate={{ height }} transition={SHEET}>
          <div ref={content} className="sheetContent">
            {children}
          </div>
        </motion.div>
      </motion.div>
    </dialog>
  )
}
