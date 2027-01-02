import { AnimatePresence, motion, usePresenceData } from 'motion/react'
import { useState, type ComponentType, type ReactNode } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { GLIDE, SPRING } from '../lib/motion'
import { IconCalendar, IconReports, IconToday } from './icons'
import { Toaster } from './Toaster'

const TABS: { to: string; label: string; icon: ComponentType }[] = [
  { to: '/', label: 'nav.today', icon: IconToday },
  { to: '/calendar', label: 'nav.calendar', icon: IconCalendar },
  { to: '/reports', label: 'nav.reports', icon: IconReports },
]

const ORDER = [...TABS.map((tab) => tab.to), '/settings']

function View({ children }: { children: ReactNode }) {
  const direction = (usePresenceData() as number | undefined) ?? 1
  return (
    <motion.div
      className="view"
      initial={{ x: `${direction * 100}%`, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: `${direction * -100}%`, opacity: 0 }}
      transition={GLIDE}
    >
      {children}
    </motion.div>
  )
}

export function AppShell() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const outlet = useOutlet()
  const index = ORDER.indexOf(pathname)
  const [position, setPosition] = useState({ index, direction: 1 })

  if (position.index !== index) {
    setPosition({ index, direction: index > position.index ? 1 : -1 })
  }

  return (
    <div className="app">
      <main className="views">
        <AnimatePresence initial={false} custom={position.direction}>
          <View key={pathname}>{outlet}</View>
        </AnimatePresence>
      </main>
      <Toaster />
      <nav className="tabBar" aria-label={t('nav.label')}>
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            {pathname === tab.to ? <motion.span className="tabMark" layoutId="tabMark" transition={SPRING} /> : null}
            <motion.span
              style={{ display: 'grid' }}
              animate={{ scale: pathname === tab.to ? 1.08 : 1 }}
              whileTap={{ scale: 0.88 }}
              transition={SPRING}
            >
              <tab.icon />
            </motion.span>
            {t(tab.label)}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
