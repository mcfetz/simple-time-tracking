import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmButton } from '../components/ConfirmButton'
import { SubPageHead } from '../components/PageHead'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { SwapText } from '../components/SwapText'
import { Switch } from '../components/Switch'
import { apiFetch } from '../lib/api'
import { useAuth } from '../lib/auth'
import { geoEnabled, geoSupported, locate, setGeoEnabled } from '../lib/geo'
import { useI18n, type Lang } from '../lib/i18n'
import {
  ensurePushPermission,
  getCurrentPushSubscription,
  isPushSupported,
  repairPushSubscription,
  subscribeToPush,
  unsubscribeFromPush,
} from '../lib/push'
import { errorMessage, invalidate, useResource } from '../lib/resource'
import { clockDuration, formatDate } from '../lib/time'
import { toast } from '../lib/toast'
import type { UserSettings, WebhookToken } from '../lib/types'
import './settings.css'

type SheetName = 'daily' | 'home' | 'overtime' | 'workPush' | 'breakPush' | 'webhook' | 'delete' | null

function parseMinuteList(raw: string): number[] {
  const values = raw
    .split(',')
    .map((value) => Math.floor(Number(value.trim())))
    .filter((value) => Number.isFinite(value) && value > 0)
  return [...new Set(values)].sort((a, b) => a - b)
}

function withTimeout<T>(promise: Promise<T>, milliseconds = 4200): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => {
      window.setTimeout(() => reject(new Error('errors.pushNoServiceWorker')), milliseconds)
    }),
  ])
}

export function SettingsPage() {
  const i18n = useI18n()
  const { t } = i18n
  const auth = useAuth()
  const navigate = useNavigate()
  const resource = useResource<UserSettings>('/settings/me')
  const settings = resource.data
  const [sheet, setSheet] = useState<SheetName>(null)
  const [sheetError, setSheetError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [percentage, setPercentage] = useState('')
  const [date, setDate] = useState('')
  const [minuteList, setMinuteList] = useState('')
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [locationEnabled, setLocationEnabled] = useState(() => geoEnabled())
  const [webhook, setWebhook] = useState<WebhookToken | null>(null)
  const [webhookLoading, setWebhookLoading] = useState(false)
  const [webhookOffset, setWebhookOffset] = useState('')

  useEffect(() => {
    let active = true
    async function inspectPush() {
      if (!isPushSupported()) return false
      await withTimeout(repairPushSubscription(i18n.lang)).catch(() => false)
      const subscription = await withTimeout(getCurrentPushSubscription()).catch(() => null)
      return Boolean(subscription)
    }
    void inspectPush().then((enabled) => {
      if (active) setPushEnabled(enabled)
    })
    return () => {
      active = false
    }
  }, [i18n.lang])

  function closeSheet() {
    setSheet(null)
    setSheetError(null)
  }

  function openEditor(name: Exclude<SheetName, 'webhook' | 'delete' | null>) {
    if (!settings) return
    setSheetError(null)
    if (name === 'daily') {
      setHours(String(Math.floor(settings.daily_target_minutes / 60)))
      setMinutes(String(settings.daily_target_minutes % 60))
    } else if (name === 'home') {
      setPercentage(String(Math.round(settings.home_office_target_ratio * 100)))
    } else if (name === 'overtime') {
      setDate(settings.overtime_start_date ?? '')
    } else {
      setMinuteList((name === 'workPush' ? settings.push_work_minutes : settings.push_break_minutes)?.join(', ') ?? '')
    }
    setSheet(name)
  }

  async function saveSettings(change: Partial<UserSettings>) {
    if (!settings || busy) return
    setBusy(true)
    setSheetError(null)
    try {
      await apiFetch<UserSettings>('/settings/me', {
        method: 'PUT',
        body: {
          daily_target_minutes: settings.daily_target_minutes,
          home_office_target_ratio: settings.home_office_target_ratio,
          overtime_start_date: settings.overtime_start_date ?? null,
          push_work_minutes: settings.push_work_minutes ?? [],
          push_break_minutes: settings.push_break_minutes ?? [],
          ...change,
        },
      })
      closeSheet()
      await invalidate('/settings/me', '/dashboard/today', '/reports')
      toast(t('common.saved'))
    } catch (error) {
      setSheetError(errorMessage(error, 'errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  async function submitEditor(event: FormEvent) {
    event.preventDefault()
    if (sheet === 'daily') {
      const total = Math.max(0, Math.min(24 * 60, Math.floor(Number(hours) || 0) * 60 + Math.floor(Number(minutes) || 0)))
      await saveSettings({ daily_target_minutes: total })
    } else if (sheet === 'home') {
      await saveSettings({ home_office_target_ratio: Math.max(0, Math.min(100, Number(percentage) || 0)) / 100 })
    } else if (sheet === 'overtime') {
      await saveSettings({ overtime_start_date: date || null })
    } else if (sheet === 'workPush') {
      await saveSettings({ push_work_minutes: parseMinuteList(minuteList) })
    } else if (sheet === 'breakPush') {
      await saveSettings({ push_break_minutes: parseMinuteList(minuteList) })
    }
  }

  async function togglePush(enabled: boolean) {
    if (pushBusy) return
    if (!isPushSupported()) {
      toast(t('errors.pushNotSupported'))
      return
    }
    setPushBusy(true)
    try {
      if (enabled) {
        const permission = await ensurePushPermission()
        if (permission !== 'granted') throw new Error('errors.pushPermissionDenied')
        await subscribeToPush(i18n.lang)
      } else {
        await withTimeout(unsubscribeFromPush())
      }
      setPushEnabled(enabled)
    } catch (error) {
      toast(t(errorMessage(error, 'errors.generic')))
    } finally {
      setPushBusy(false)
    }
  }

  async function testPush() {
    try {
      const subscription = await withTimeout(getCurrentPushSubscription())
      if (!subscription) {
        setPushEnabled(false)
        return
      }
      await apiFetch('/push/test', { method: 'POST', body: { endpoint: subscription.endpoint } })
      toast(t('settings.pushTestSent'))
    } catch (error) {
      toast(t(errorMessage(error, 'errors.generic')))
    }
  }

  async function toggleLocation(enabled: boolean) {
    if (!enabled) {
      setGeoEnabled(false)
      setLocationEnabled(false)
      return
    }
    if (!geoSupported()) {
      toast(t('settings.locationUnsupported'))
      return
    }
    const position = await locate()
    if (!position) {
      setGeoEnabled(false)
      setLocationEnabled(false)
      toast(t('settings.locationDenied'))
      return
    }
    setGeoEnabled(true)
    setLocationEnabled(true)
  }

  async function openWebhook() {
    setSheet('webhook')
    setSheetError(null)
    setWebhookLoading(true)
    try {
      setWebhook(await apiFetch<WebhookToken>('/webhooks/token'))
    } catch (error) {
      if ((error as { status?: number }).status === 404) setWebhook(null)
      else setSheetError(errorMessage(error, 'errors.generic'))
    } finally {
      setWebhookLoading(false)
    }
  }

  async function generateWebhook() {
    setWebhookLoading(true)
    setSheetError(null)
    try {
      setWebhook(await apiFetch<WebhookToken>('/webhooks/token', { method: 'POST' }))
    } catch (error) {
      setSheetError(errorMessage(error, 'errors.generic'))
    } finally {
      setWebhookLoading(false)
    }
  }

  async function deleteWebhook() {
    setWebhookLoading(true)
    setSheetError(null)
    try {
      await apiFetch('/webhooks/token', { method: 'DELETE' })
      setWebhook(null)
    } catch (error) {
      setSheetError(errorMessage(error, 'errors.generic'))
    } finally {
      setWebhookLoading(false)
    }
  }

  async function deleteAccount() {
    if (busy) return
    setBusy(true)
    setSheetError(null)
    try {
      await apiFetch('/settings/me', { method: 'DELETE' })
      await auth.logout().catch(() => undefined)
      navigate('/login')
    } catch (error) {
      setSheetError(errorMessage(error, 'errors.generic'))
      setBusy(false)
    }
  }

  async function logout() {
    await auth.logout().catch(() => undefined)
    navigate('/login')
  }

  const minuteText = (values: number[] | null | undefined) => (values?.length ? `${values.join(', ')} min` : t('settings.notSet'))
  const email = auth.state.status === 'authenticated' ? auth.state.user.email : ''

  return (
    <div className="page settings">
      <SubPageHead title={t('nav.settings')} />

      {resource.error && !settings ? <p className="message error settingsMessage" role="alert">{t(resource.error)}</p> : null}
      {!settings ? null : (
        <>
          <section className="section">
            <h2>{t('settings.workTime')}</h2>
            <div className="rows">
              <button type="button" className="row" onClick={() => openEditor('daily')}><span>{t('settings.dailyTarget')}</span><span className="num">{clockDuration(settings.daily_target_minutes)}</span></button>
              <button type="button" className="row" onClick={() => openEditor('home')}><span>{t('settings.homeOfficeTarget')}</span><span className="num">{Math.round(settings.home_office_target_ratio * 100)} %</span></button>
              <button type="button" className="row" onClick={() => openEditor('overtime')}><span>{t('settings.overtimeStart')}</span><span>{settings.overtime_start_date ? formatDate(settings.overtime_start_date, i18n.lang, { day: 'numeric', month: 'short', year: 'numeric' }) : t('settings.notSet')}</span></button>
            </div>
          </section>

          <section className="section">
            <h2>{t('settings.notifications')}</h2>
            <div className="rows">
              <div className="row"><span>{t('settings.push')}</span><Switch label={t('settings.push')} checked={pushEnabled} disabled={pushBusy} onChange={(enabled) => void togglePush(enabled)} /></div>
              {pushEnabled ? <div className="row"><span>{t('settings.pushTestDescription')}</span><button type="button" className="textButton" onClick={() => void testPush()}>{t('settings.pushTest')}</button></div> : null}
              <button type="button" className="row" onClick={() => openEditor('workPush')}><span>{t('settings.pushWorkMinutes')}</span><span>{minuteText(settings.push_work_minutes)}</span></button>
              <button type="button" className="row" onClick={() => openEditor('breakPush')}><span>{t('settings.pushBreakMinutes')}</span><span>{minuteText(settings.push_break_minutes)}</span></button>
            </div>
          </section>

          <section className="section">
            <h2>{t('settings.location')}</h2>
            <div className="row"><span>{t('settings.saveLocation')}</span><Switch label={t('settings.saveLocation')} checked={locationEnabled} onChange={(enabled) => void toggleLocation(enabled)} /></div>
          </section>

          <section className="section">
            <h2>{t('settings.language')}</h2>
            <Segmented<Lang>
              label={t('settings.language')}
              value={i18n.lang}
              options={[{ value: 'de', label: t('settings.german') }, { value: 'en', label: t('settings.english') }]}
              onChange={i18n.setLang}
            />
          </section>

          <section className="section">
            <h2>{t('settings.automation')}</h2>
            <button type="button" className="row" onClick={() => void openWebhook()}><span>{t('settings.webhooks')}</span></button>
          </section>

          <section className="section settingsAccount">
            <h2>{t('settings.account')}</h2>
            <div className="rows">
              <div className="row"><span>{t('settings.email')}</span><span className="ellipsis">{email}</span></div>
              <button type="button" className="row" onClick={() => void logout()}><span>{t('settings.logout')}</span></button>
              <button type="button" className="row dangerRow" onClick={() => setSheet('delete')}><span>{t('settings.deleteAccount')}</span></button>
            </div>
          </section>
        </>
      )}

      <Sheet open={sheet !== null && !['webhook', 'delete'].includes(sheet)} title={editorTitle(sheet, t)} onClose={closeSheet}>
        <form className="form" onSubmit={(event) => void submitEditor(event)}>
          {sheet === 'daily' ? (
            <div className="pair">
              <label className="field">{t('settings.hours')}<input className="input num" type="number" min="0" max="24" inputMode="numeric" value={hours} onChange={(event) => setHours(event.target.value)} /></label>
              <label className="field">{t('settings.minutes')}<input className="input num" type="number" min="0" max="59" inputMode="numeric" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
            </div>
          ) : sheet === 'home' ? (
            <label className="field">{t('settings.percent')}<input className="input num" type="number" min="0" max="100" inputMode="numeric" value={percentage} onChange={(event) => setPercentage(event.target.value)} /></label>
          ) : sheet === 'overtime' ? (
            <label className="field">{t('settings.overtimeStart')}<input className="input" type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
          ) : (
            <label className="field">{t('settings.minuteList')}<input className="input num" placeholder={t('settings.minuteListHint')} value={minuteList} onChange={(event) => setMinuteList(event.target.value)} /></label>
          )}
          {sheetError ? <p className="message error" role="alert">{t(sheetError)}</p> : null}
          <button type="submit" className="button main block" disabled={busy}>{busy ? t('common.loading') : t('common.save')}</button>
        </form>
      </Sheet>

      <Sheet open={sheet === 'webhook'} title={t('settings.webhooks')} onClose={closeSheet}>
        <WebhookContent
          webhook={webhook}
          loading={webhookLoading}
          error={sheetError}
          offset={webhookOffset}
          onOffset={setWebhookOffset}
          onGenerate={() => void generateWebhook()}
          onDelete={() => void deleteWebhook()}
        />
      </Sheet>

      <Sheet open={sheet === 'delete'} title={t('settings.deleteAccount')} onClose={closeSheet}>
        <div className="deleteAccountSheet">
          <p>{t('settings.deleteAccountExplanation')}</p>
          {sheetError ? <p className="message error" role="alert">{t(sheetError)}</p> : null}
          <ConfirmButton label={t('settings.deleteAccount')} disabled={busy} onConfirm={() => void deleteAccount()} />
        </div>
      </Sheet>
    </div>
  )
}

function editorTitle(sheet: SheetName, t: (key: string) => string): string {
  if (sheet === 'daily') return t('settings.dailyTarget')
  if (sheet === 'home') return t('settings.homeOfficeTarget')
  if (sheet === 'overtime') return t('settings.overtimeStart')
  if (sheet === 'workPush') return t('settings.pushWorkMinutes')
  if (sheet === 'breakPush') return t('settings.pushBreakMinutes')
  return ''
}

function WebhookContent({
  webhook,
  loading,
  error,
  offset,
  onOffset,
  onGenerate,
  onDelete,
}: {
  webhook: WebhookToken | null
  loading: boolean
  error: string | null
  offset: string
  onOffset: (value: string) => void
  onGenerate: () => void
  onDelete: () => void
}) {
  const { t } = useI18n()
  const [copied, setCopied] = useState<string | null>(null)

  async function copy(label: string, url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(label)
    } catch {
      setCopied(null)
      window.getSelection()?.selectAllChildren(document.getElementById(`webhook-${label}`) ?? document.body)
    }
  }

  const numericOffset = offset.trim() ? Number(offset) || 0 : null
  const comeSuffix = numericOffset !== null && numericOffset !== 0 ? `&offset=${numericOffset}` : ''
  const goSuffix = numericOffset !== null && numericOffset !== 0 ? `?offset=${numericOffset}` : ''
  const base = window.location.origin
  const urls = webhook ? [
    [t('settings.webhookComeOffice'), `${base}/api/webhooks/${webhook.token}/come?location=OFFICE${comeSuffix}`],
    [t('settings.webhookComeHome'), `${base}/api/webhooks/${webhook.token}/come?location=HOME${comeSuffix}`],
    [t('settings.webhookGo'), `${base}/api/webhooks/${webhook.token}/go${goSuffix}`],
  ] : []

  return (
    <div className="webhookSheet">
      <p className="muted">{t('settings.webhookDescription')}</p>
      {error ? <p className="message error" role="alert">{t(error)}</p> : null}
      {loading ? <p className="muted">{t('common.loading')}</p> : webhook ? (
        <>
          <label className="field">{t('settings.webhookOffset')}<input className="input num" type="number" placeholder={t('settings.webhookOffsetHint')} value={offset} onChange={(event) => onOffset(event.target.value)} /></label>
          <div className="rows webhookUrls">
            {urls.map(([label, url]) => (
              <div className="row" key={label}>
                <div>
                  <p>{label}</p>
                  <p id={`webhook-${label}`} className="webhookUrl">{url}</p>
                </div>
                <button type="button" className="textButton" onClick={() => void copy(label, url)}>
                  <SwapText id={copied === label ? 'copied' : 'copy'}>{t(copied === label ? 'settings.webhookCopied' : 'settings.copy')}</SwapText>
                </button>
              </div>
            ))}
          </div>
          <ConfirmButton label={t('settings.webhookRegenerate')} confirmLabel={t('settings.webhookRegenerateConfirm')} onConfirm={onGenerate} />
          <ConfirmButton label={t('settings.webhookDelete')} onConfirm={onDelete} />
        </>
      ) : (
        <>
          <p>{t('settings.webhookNone')}</p>
          <button type="button" className="button main block" onClick={onGenerate}>{t('settings.webhookCreate')}</button>
        </>
      )}
    </div>
  )
}
