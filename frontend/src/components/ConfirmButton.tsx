import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { SwapText } from './SwapText'

type ConfirmButtonProps = {
  label: string
  confirmLabel?: string
  disabled?: boolean
  onConfirm: () => void
}

export function ConfirmButton({ label, confirmLabel, disabled, onConfirm }: ConfirmButtonProps) {
  const { t } = useI18n()
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 3500)
    return () => window.clearTimeout(id)
  }, [armed])

  return (
    <button
      type="button"
      className={`button block danger${armed ? ' armed' : ''}`}
      disabled={disabled}
      onClick={() => {
        if (armed) onConfirm()
        setArmed(!armed)
      }}
    >
      <SwapText id={armed ? 'armed' : 'idle'}>{armed ? (confirmLabel ?? t('common.deleteConfirm')) : label}</SwapText>
    </button>
  )
}
