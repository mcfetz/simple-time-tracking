import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { apiFetch } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { errorMessage } from '../lib/resource'
import './auth.css'

export function ForgotPasswordPage() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setDone(false)
    setLoading(true)
    try {
      await apiFetch('/auth/password-reset/request', {
        method: 'POST',
        body: { email },
        retryOn401: false,
      })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err, 'errors.generic'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.reset.request.title')}>
      <p className="authHint">{t('auth.reset.request.hint')}</p>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          {t('auth.email')}
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" required />
        </label>
        {error ? <p className="message error" role="alert">{t(error)}</p> : null}
        {done ? <p className="message" role="status">{t('auth.reset.request.done')}</p> : null}
        <button type="submit" className="button main block" disabled={loading}>
          {loading ? t('common.loading') : t('auth.reset.request.submit')}
        </button>
      </form>
      <p className="authLinks"><Link to="/login">{t('auth.register.toLogin')}</Link></p>
    </AuthLayout>
  )
}
