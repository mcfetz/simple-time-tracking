import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { errorMessage } from '../lib/resource'
import './auth.css'

export function RegisterPage() {
  const auth = useAuth()
  const { t } = useI18n()
  const nav = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await auth.register(email, password)
      nav('/')
    } catch (err) {
      setError(errorMessage(err, 'errors.generic'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.register.title')}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          {t('auth.email')}
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" required />
        </label>
        <label className="field">
          {t('auth.register.password')}
          <input className="input" value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" required minLength={8} />
        </label>
        {error ? <p className="message error" role="alert">{t(error)}</p> : null}
        <button type="submit" className="button main block" disabled={loading}>
          {loading ? t('common.loading') : t('auth.register.submit')}
        </button>
      </form>
      <p className="authLinks">{t('auth.register.hasAccount')} <Link to="/login">{t('auth.register.toLogin')}</Link></p>
    </AuthLayout>
  )
}
