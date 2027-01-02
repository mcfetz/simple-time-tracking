import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as auth from './strings/auth'
import * as calendar from './strings/calendar'
import * as core from './strings/core'
import * as reports from './strings/reports'
import * as settings from './strings/settings'
import * as today from './strings/today'

export type Lang = 'en' | 'de'

const STORAGE_KEY = 'stt_lang_v1'

type Dict = Record<string, string>

const EN: Dict = { ...auth.EN, ...calendar.EN, ...core.EN, ...reports.EN, ...settings.EN, ...today.EN }
const DE: Dict = { ...auth.DE, ...calendar.DE, ...core.DE, ...reports.DE, ...settings.DE, ...today.DE }

function detectInitialLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'de' || stored === 'en') return stored
  } catch {
    // storage unavailable - fall back to browser language
  }

  const navLang = (navigator.language || 'en').toLowerCase()
  const initial: Lang = navLang.startsWith('de') ? 'de' : 'en'

  try {
    localStorage.setItem(STORAGE_KEY, initial)
  } catch {
    // storage unavailable - language is not persisted
  }

  return initial
}

type I18nContextValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: string, values?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider(props: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectInitialLang())

  const dict = lang === 'de' ? DE : EN

  const t = useMemo(() => {
    return (key: string, values?: Record<string, string | number>) => {
      const text = dict[key] ?? key
      return values ? text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match)) : text
    }
  }, [dict])

  const setLang = (next: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // storage unavailable - language is not persisted
    }
    setLangState(next)
  }

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo<I18nContextValue>(() => ({ lang, setLang, t }), [lang, t])
  return <I18nContext.Provider value={value}>{props.children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('I18nProvider missing')
  return ctx
}
