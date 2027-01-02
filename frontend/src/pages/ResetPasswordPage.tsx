import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { apiFetch } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { errorMessage } from '../lib/resource'
import './auth.css'

export function ResetPasswordPage() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') || ''

  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setDone(false)
    setLoading(true)
    try {
      if (!token) {
        setError(t('auth.reset.confirm.missingToken'))
        return
      }
      await apiFetch('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token, new_password: password },
        retryOn401: false,
      })
      setDone(true)
      sessionStorage.setItem('tt_flash', t('auth.reset.confirm.done'))
      nav('/login')
    } catch (err) {
      setError(errorMessage(err, 'errors.generic'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.reset.confirm.title')}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          {t('auth.reset.confirm.password')}
          <input className="input" value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" required minLength={8} />
        </label>
        {error ? <p className="message error" role="alert">{t(error)}</p> : null}
        {done ? <p className="message" role="status">{t('auth.reset.confirm.done')}</p> : null}
        <button type="submit" className="button main block" disabled={loading}>
          {loading ? t('common.loading') : t('auth.reset.confirm.submit')}
        </button>
      </form>
      <p className="authLinks"><Link to="/login">{t('auth.register.toLogin')}</Link></p>
    </AuthLayout>
  )
}
