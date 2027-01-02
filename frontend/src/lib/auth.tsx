import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiFetch, getAccessToken, resetAuthExpiredSignal, setAccessToken } from './api'
import type { Lang } from './i18n'
import { clearResources } from './resource'
import type { AuthResponse } from './types'

const USER_CACHE_KEY = 'tt_user_cache_v1'
const LANG_KEY = 'stt_lang_v1'

type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: AuthResponse['user'] }

type AuthContextValue = {
  state: AuthState
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function getStoredItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function setStoredItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage unavailable (private mode) - cache write is best effort
  }
}

function removeStoredItem(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // storage unavailable - nothing to remove
  }
}

function setSessionItem(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // storage unavailable - flash message is best effort
  }
}

export function AuthProvider(props: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  function markExpiredAndLogout() {
    const lang = (getStoredItem(LANG_KEY) as Lang | null) || 'en'
    setSessionItem(
      'tt_flash',
      lang === 'de' ? 'Session abgelaufen. Bitte erneut anmelden.' : 'Session expired. Please sign in again.',
    )
    removeStoredItem(USER_CACHE_KEY)
    clearResources()
    setAccessToken(null)
    setState({ status: 'anonymous' })
  }

  async function refresh() {
    try {
      const existing = getAccessToken()
      if (existing) {
        try {
          const me = await apiFetch<AuthResponse['user']>('/auth/me', { method: 'GET', retryOn401: false })
          resetAuthExpiredSignal()
          setStoredItem(USER_CACHE_KEY, JSON.stringify(me))
          setState({ status: 'authenticated', user: me })
          return
        } catch {
          // cached token rejected - fall through to a cookie refresh
        }
      }

      const data = await apiFetch<AuthResponse>('/auth/refresh', { method: 'POST', retryOn401: false })
      resetAuthExpiredSignal()
      setAccessToken(data.token.access_token)
      setStoredItem(USER_CACHE_KEY, JSON.stringify(data.user))
      setState({ status: 'authenticated', user: data.user })
    } catch (e) {
      if ((e as { status?: number })?.status === 401) {
        markExpiredAndLogout()
        return
      }
      const cached = getStoredItem(USER_CACHE_KEY)
      if (cached) {
        try {
          const user = JSON.parse(cached) as AuthResponse['user']
          setState({ status: 'authenticated', user })
          return
        } catch {
          removeStoredItem(USER_CACHE_KEY)
        }
      }

      setAccessToken(null)
      setState({ status: 'anonymous' })
    }
  }

  async function login(email: string, password: string) {
    const data = await apiFetch<AuthResponse>('/auth/login', { method: 'POST', body: { email, password }, retryOn401: false })
    resetAuthExpiredSignal()
    setAccessToken(data.token.access_token)
    setStoredItem(USER_CACHE_KEY, JSON.stringify(data.user))
    setState({ status: 'authenticated', user: data.user })
  }

  async function register(email: string, password: string) {
    const data = await apiFetch<AuthResponse>('/auth/register', { method: 'POST', body: { email, password }, retryOn401: false })
    resetAuthExpiredSignal()
    setAccessToken(data.token.access_token)
    setStoredItem(USER_CACHE_KEY, JSON.stringify(data.user))
    setState({ status: 'authenticated', user: data.user })
  }

  async function logout() {
    try {
      await apiFetch<void>('/auth/logout', { method: 'POST', retryOn401: false })
    } finally {
      removeStoredItem(USER_CACHE_KEY)
      clearResources()
      setAccessToken(null)
      setState({ status: 'anonymous' })
    }
  }

  useEffect(() => {
    refresh().catch(() => {
      setAccessToken(null)
      setState({ status: 'anonymous' })
    })
  }, [])

  useEffect(() => {
    const onExpired = () => {
      markExpiredAndLogout()
    }
    window.addEventListener('tt:auth-expired', onExpired)
    return () => window.removeEventListener('tt:auth-expired', onExpired)
  }, [])

  useEffect(() => {
    const onOnline = () => {
      refresh().catch(() => undefined)
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ state, login, register, logout, refresh }),
    [state],
  )

  return <AuthContext.Provider value={value}>{props.children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider missing')
  return ctx
}
