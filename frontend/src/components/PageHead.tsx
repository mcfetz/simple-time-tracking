import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { BOUNCE } from '../lib/motion'
import { IconBack, IconSettings } from './icons'

type PageHeadProps = {
  title: string
  subtitle?: string
  action?: ReactNode
}

export function PageHead({ title, subtitle, action }: PageHeadProps) {
  const { t } = useI18n()
  const navigate = useNavigate()
  return (
    <header className="head">
      <div className="headTitle">
        <h1 className="ellipsis">{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action}
      <motion.button
        type="button"
        className="iconButton"
        aria-label={t('nav.settings')}
        whileTap={{ rotate: 60, scale: 0.9 }}
        transition={BOUNCE}
        onClick={() => navigate('/settings')}
      >
        <IconSettings />
      </motion.button>
    </header>
  )
}

export function SubPageHead({ title }: { title: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  return (
    <header className="head">
      <button
        type="button"
        className="iconButton"
        aria-label={t('common.back')}
        onClick={() => void (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1))}
      >
        <IconBack />
      </button>
      <h1 className="headTitle ellipsis">{title}</h1>
    </header>
  )
}
