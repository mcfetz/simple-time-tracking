import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { errorMessage } from '../lib/resource'
import './auth.css'

export function LoginPage() {
  const auth = useAuth()
  const { t } = useI18n()
  const nav = useNavigate()

  const [flash] = useState<string | null>(() => {
    try {
      const msg = sessionStorage.getItem('tt_flash')
      if (msg) sessionStorage.removeItem('tt_flash')
      return msg
    } catch {
      return null
    }
  })

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await auth.login(email, password)
      nav('/')
    } catch (err) {
      setError(errorMessage(err, 'errors.generic'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.login.title')}>
      {flash ? <p className="message authFlash">{t(flash)}</p> : null}
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          {t('auth.email')}
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" required />
        </label>
        <label className="field">
          {t('auth.password')}
          <input className="input" value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" required />
        </label>
        {error ? <p className="message error" role="alert">{t(error)}</p> : null}
        <button type="submit" className="button main block" disabled={loading}>
          {loading ? t('common.loading') : t('auth.login.submit')}
        </button>
      </form>
      <div className="authLinks">
        <p>{t('auth.login.noAccount')} <Link to="/register">{t('auth.login.register')}</Link></p>
        <Link to="/forgot-password">{t('auth.login.forgotPassword')}</Link>
      </div>
    </AuthLayout>
  )
}
