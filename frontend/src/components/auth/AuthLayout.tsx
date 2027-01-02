import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useI18n } from '../../lib/i18n'
import { GLIDE } from '../../lib/motion'

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="page authPage">
      <motion.main
        className="authLayout"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={GLIDE}
      >
        <header className="authBrand">
          <h1>{t('app.name.short')}</h1>
          <p>{t('app.name.long')}</p>
        </header>
        <h2>{title}</h2>
        {children}
      </motion.main>
    </div>
  )
}
