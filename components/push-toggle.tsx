'use client'

import { useEffect, useState } from 'react'
import { subscribePushAction, unsubscribePushAction } from '@/app/actions/push'
import { Button } from './ui/button'
import { Alert } from './ui/display'
import { Icon } from './ui/icons'

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/** تفعيل إشعارات الموبايل لهذا الجهاز. `saved` هو الجهاز المسجل لهذا الحساب. */
export function PushToggle({ publicKey, saved }: { publicKey: string; saved: string | null }) {
  const [state, setState] = useState<'loading' | 'unsupported' | 'off' | 'on'>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return setState('unsupported')
    navigator.serviceWorker.getRegistration()
      .then((r) => r?.pushManager.getSubscription())
      .then((s) => setState(s && s.endpoint === saved ? 'on' : 'off'))
      .catch(() => setState('off'))
  }, [saved])

  async function toggle() {
    setBusy(true)
    setError('')
    try {
      if (state === 'on') {
        const registration = await navigator.serviceWorker.ready
        await (await registration.pushManager.getSubscription())?.unsubscribe()
        await unsubscribePushAction()
        setState('off')
        return
      }
      if ((await Notification.requestPermission()) !== 'granted') {
        setError('الإشعارات مرفوضة لهذا الموقع. اسمح بها من إعدادات المتصفح ثم حاول مرة أخرى.')
        return
      }
      const registration = await navigator.serviceWorker.ready
      // اشتراك قديم بمفتاح مختلف يمنع الاشتراك الجديد
      await (await registration.pushManager.getSubscription())?.unsubscribe()
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) })
      const result = await subscribePushAction(subscription.endpoint)
      if (result.error) setError(result.error)
      else setState('on')
    } catch {
      setError('تعذّر تفعيل الإشعارات على هذا الجهاز.')
    } finally {
      setBusy(false)
    }
  }

  if (state === 'loading') return null
  return (
    <div className="space-y-2 rounded-2xl border border-brand-100 bg-white p-4">
      <p className="flex items-center gap-2 font-bold"><Icon name="bell" className="size-5" />إشعارات الموبايل</p>
      {state === 'unsupported' ? (
        <p className="text-sm text-muted">متصفحك لا يدعمها. على آيفون: أضف الموقع إلى الشاشة الرئيسية ثم افتحه من هناك.</p>
      ) : (
        <>
          <p className="text-sm text-muted">{state === 'on' ? 'مفعلة على هذا الجهاز.' : 'يصلك الطلب والعرض والرسالة حتى والموقع مقفول.'}</p>
          <Button onClick={toggle} busy={busy} variant={state === 'on' ? 'outline' : undefined}>{state === 'on' ? 'إيقاف على هذا الجهاز' : 'فعّل الإشعارات'}</Button>
        </>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  )
}
